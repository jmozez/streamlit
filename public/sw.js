/**
 * Production Service Worker for Streamlit Audio App
 *
 * Cache strategies:
 *  1. ONNX model (cache-first, 7-day TTL)    — huggingface.co *.onnx
 *  2. Static assets (stale-while-revalidate) — /_next/static/*
 *  3. App pages (network-first, 5s timeout)  — HTML navigation requests
 *  4. API routes (network-only)              — /api/*
 *
 * No Workbox — plain Service Worker API only.
 */

const CACHE_VERSION = 'v1';

const CACHES = {
  models: `streamlit-models-${CACHE_VERSION}`,
  static: `streamlit-static-${CACHE_VERSION}`,
  pages: `streamlit-pages-${CACHE_VERSION}`,
};

/** All cache names we own in this version. Used during activate to prune old caches. */
const KNOWN_CACHES = Object.values(CACHES);

/** App-shell pages to pre-cache on install. */
const PRECACHE_URLS = ['/', '/home', '/dashboard'];

/** 7 days in milliseconds — max age for a cached ONNX model entry. */
const MODEL_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// ============================================================
// Install — pre-cache app shell, skip waiting
// ============================================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHES.pages);

      // Best-effort pre-cache; a failed shell fetch should not block SW install.
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { credentials: 'same-origin' });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Offline during install — skip silently.
          }
        })
      );

      // Activate this SW immediately rather than waiting for all tabs to close.
      self.skipWaiting();
    })()
  );
});

// ============================================================
// Activate — prune stale caches, claim all clients
// ============================================================
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const existingCacheNames = await caches.keys();

      await Promise.all(
        existingCacheNames
          .filter((name) => !KNOWN_CACHES.includes(name))
          .map((name) => caches.delete(name))
      );

      // Take control of already-open pages without requiring a reload.
      await self.clients.claim();
    })()
  );
});

// ============================================================
// Fetch — route to appropriate strategy
// ============================================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET. Skip POST / PUT / DELETE — they must hit the network.
  if (request.method !== 'GET') return;

  // Skip browser-extension requests entirely.
  if (url.protocol === 'chrome-extension:' || url.protocol === 'browser-extension:') return;

  // ── Strategy 4: API routes — network-only ──────────────────
  if (url.pathname.startsWith('/api/')) {
    // Let the browser handle it natively (no respondWith → falls through to network).
    return;
  }

  // ── Strategy 1: ONNX model — cache-first (7-day TTL) ───────
  if (url.hostname === 'huggingface.co' && url.pathname.endsWith('.onnx')) {
    event.respondWith(cacheFirstModel(request));
    return;
  }

  // ── Strategy 2: Next.js static assets — stale-while-revalidate
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(staleWhileRevalidateStatic(request));
    return;
  }

  // ── Strategy 3: HTML pages — network-first (5s timeout) ────
  // Only intercept same-origin navigation requests (HTML documents).
  if (url.origin === self.location.origin && request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirstPage(request));
    return;
  }
});

// ============================================================
// Strategy implementations
// ============================================================

/**
 * Cache-first with a 7-day TTL for the large ONNX model.
 *
 * We store a `sw-cached-at` response header in the cache entry so we can
 * evict stale entries without a separate metadata store.
 */
async function cacheFirstModel(request) {
  const cache = await caches.open(CACHES.models);
  const cached = await cache.match(request);

  if (cached) {
    // Check TTL via the timestamp header we inject on the way in.
    const cachedAt = Number(cached.headers.get('x-sw-cached-at') || 0);
    const age = Date.now() - cachedAt;

    if (age < MODEL_MAX_AGE_MS) {
      // Still fresh — serve from cache.
      return cached;
    }

    // Stale — fall through to re-fetch and update the cache.
    await cache.delete(request);
  }

  try {
    const networkResponse = await fetch(request, { mode: 'cors' });

    // Only cache successful, non-opaque responses.
    if (networkResponse.status === 200) {
      // Clone the response and inject a timestamp header before storing.
      const headers = new Headers(networkResponse.headers);
      headers.set('x-sw-cached-at', String(Date.now()));

      const timestampedResponse = new Response(await networkResponse.clone().arrayBuffer(), {
        status: networkResponse.status,
        statusText: networkResponse.statusText,
        headers,
      });

      await cache.put(request, timestampedResponse);
    }

    return networkResponse;
  } catch (err) {
    // Network unavailable — return stale cache entry if one still exists
    // (e.g. TTL expired but we're offline — stale is still better than nothing).
    const staleEntry = await cache.match(request);
    if (staleEntry) return staleEntry;
    throw err;
  }
}

/**
 * Stale-while-revalidate for Next.js static chunks.
 *
 * Returns the cached response instantly (if available), then updates the
 * cache in the background so the next request gets the fresh version.
 */
async function staleWhileRevalidateStatic(request) {
  const cache = await caches.open(CACHES.static);
  const cached = await cache.match(request);

  // Kick off a background network request regardless.
  const networkFetch = fetch(request)
    .then((response) => {
      if (response.status === 200) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  // Return cached immediately if available, else wait for network.
  return cached || (await networkFetch) || new Response('Service Unavailable', { status: 503 });
}

/**
 * Network-first with a 5-second timeout for HTML pages.
 *
 * Falls back to the cache, then to /home as a last resort.
 */
async function networkFirstPage(request) {
  const cache = await caches.open(CACHES.pages);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const networkResponse = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);

    // Cache the fresh page for future offline use.
    if (networkResponse.status === 200) {
      await cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch {
    // Network timed out or is unreachable — serve from cache.
    const cached = await cache.match(request);
    if (cached) return cached;

    // Fall back to the /home shell if the exact page isn't cached.
    const homeFallback = await cache.match('/home');
    if (homeFallback) return homeFallback;

    const rootFallback = await cache.match('/');
    if (rootFallback) return rootFallback;

    return new Response('You are offline and this page has not been cached yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// ============================================================
// Message handling
// ============================================================
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data?.type === 'CLEAR_CACHE') {
    // Delete all caches owned by this SW.
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
  }
});

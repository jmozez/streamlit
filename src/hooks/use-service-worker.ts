'use client';

import { useEffect } from 'react';

/**
 * Service Worker Registration Hook
 *
 * Registers the service worker for offline support.
 * Critical for fieldwork in PNG with unreliable connectivity.
 */
export function useServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) {
      // Service workers not supported — skip silently.
      return;
    }

    // Only register in production
    if (process.env.NODE_ENV === 'development') {
      // Service worker disabled in development.
      return;
    }

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        // Handle updates
        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;

          installingWorker.onstatechange = () => {
            if (installingWorker.state === 'installed') {
              if (navigator.serviceWorker.controller) {
                // New version available — notify the app so it can prompt the user.
                window.dispatchEvent(new CustomEvent('swUpdate', {
                  detail: { registration }
                }));
              }
              // else: first install — content is now cached for offline use.
            }
          };
        };
      } catch {
        // Registration failed — app continues to work without SW.
      }
    };

    // Register after page load
    if (document.readyState === 'complete') {
      registerSW();
    } else {
      window.addEventListener('load', registerSW);
      return () => window.removeEventListener('load', registerSW);
    }
  }, []);
}

/**
 * Skip waiting and activate new service worker
 */
export function activateNewServiceWorker() {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  }
}

/**
 * Clear service worker cache
 */
export async function clearServiceWorkerCache() {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
  }

  // Also clear caches directly
  if ('caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  }
}

/**
 * Proactively caches the Demucs ONNX model so repeat visits load it instantly.
 *
 * This is best-effort: errors are swallowed so a failed pre-warm never blocks
 * the rest of the app. The service worker will serve the model from
 * `streamlit-models-v1` on the next request if the cache prime succeeded.
 */
export async function preloadOnnxModel(): Promise<void> {
  const MODEL_URL =
    'https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx';

  if ('caches' in window) {
    const cache = await caches.open('streamlit-models-v1');
    const cached = await cache.match(MODEL_URL);
    if (!cached) {
      // Trigger a background fetch to prime the cache via the service worker.
      fetch(MODEL_URL, { mode: 'cors' })
        .then((response) => {
          if (response.ok) cache.put(MODEL_URL, response.clone());
        })
        .catch(() => {}); // Silent — preloading is best-effort.
    }
  }
}

export default useServiceWorker;

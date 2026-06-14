'use client';

/**
 * Stem Store — persists separation results to IndexedDB
 * TODO: migrate into workflowStore during Phase 2 refactoring
 */

import { get, set, del } from 'idb-keyval';

export interface PersistedStem {
  name?: string;
  instrument: string;
  /** Object URLs are session-scoped; this field is cleared before saving. */
  url: string;
  /** Blobs are not structured-clone-safe in all IDB implementations; omit when saving. */
  blob?: Blob;
  duration?: number;
  [key: string]: unknown;
}

export interface PersistedSeparationResult {
  id: string;
  fileName: string;
  fileSize?: number;
  timestamp?: number;
  stems: PersistedStem[];
  [key: string]: unknown;
}

/** Per-file key so results from different files do not overwrite each other. */
const fileKey = (fileName: string) => `streamlit-stem-results:${fileName}`;
const INDEX_KEY = 'streamlit-stem-index';

export async function loadStemResults(fileName?: string): Promise<PersistedSeparationResult[]> {
  if (fileName) {
    const result = await get<PersistedSeparationResult>(fileKey(fileName));
    return result ? [result] : [];
  }
  // Load all indexed results
  const index = (await get<string[]>(INDEX_KEY)) ?? [];
  const results = await Promise.all(
    index.map((name) => get<PersistedSeparationResult>(fileKey(name)))
  );
  return results.filter((r): r is PersistedSeparationResult => r !== undefined);
}

export async function saveStemResults(results: PersistedSeparationResult[]): Promise<void> {
  const names: string[] = [];
  await Promise.all(
    results.map(async (result) => {
      names.push(result.fileName);
      // Strip session-scoped object URLs and non-serialisable Blobs before saving
      const sanitised: PersistedSeparationResult = {
        ...result,
        stems: result.stems.map(({ blob: _blob, url: _url, ...rest }) => ({
          ...rest,
          url: '', // will be recreated from blob on next load
        })),
      };
      await set(fileKey(result.fileName), sanitised);
    })
  );
  await set(INDEX_KEY, names);
}

export async function clearStemResults(): Promise<void> {
  const index = (await get<string[]>(INDEX_KEY)) ?? [];
  await Promise.all(index.map((name) => del(fileKey(name))));
  await del(INDEX_KEY);
}

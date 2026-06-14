// No 'use client' — this is a plain module
// Session-scoped registry for File objects. Avoids storing large binary data
// in Zustand/IndexedDB while still making files accessible across page navigation
// within the same browser session.

const registry = new Map<string, File>();

export function registerFile(id: string, file: File): void {
  registry.set(id, file);
}

export function getRegisteredFile(id: string): File | undefined {
  return registry.get(id);
}

export function unregisterFile(id: string): void {
  registry.delete(id);
}

export function getRegisteredFiles(): File[] {
  return Array.from(registry.values());
}

export function isRegistered(id: string): boolean {
  return registry.has(id);
}

export function clearRegistry(): void {
  registry.clear();
}

export function getRegistrySize(): number {
  return registry.size;
}

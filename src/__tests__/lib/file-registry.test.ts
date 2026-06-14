import { describe, it, expect, beforeEach } from 'vitest';
import {
  registerFile,
  getRegisteredFile,
  unregisterFile,
  clearRegistry,
  isRegistered,
  getRegistrySize,
  getRegisteredFiles,
} from '@/lib/file-registry';

function makeFile(name = 'test.wav', content = 'audio data'): File {
  return new File([content], name, { type: 'audio/wav' });
}

describe('file-registry', () => {
  beforeEach(() => {
    clearRegistry();
  });

  describe('registerFile / getRegisteredFile', () => {
    it('registers a file and retrieves it by id', () => {
      const file = makeFile('song.wav');
      registerFile('id-1', file);
      const retrieved = getRegisteredFile('id-1');
      expect(retrieved).toBe(file);
    });

    it('returns undefined for an unregistered id', () => {
      const retrieved = getRegisteredFile('does-not-exist');
      expect(retrieved).toBeUndefined();
    });

    it('overwriting same id replaces the previous file', () => {
      const file1 = makeFile('first.wav');
      const file2 = makeFile('second.wav');
      registerFile('id-dup', file1);
      registerFile('id-dup', file2);
      expect(getRegisteredFile('id-dup')).toBe(file2);
    });
  });

  describe('unregisterFile', () => {
    it('removes a registered file', () => {
      const file = makeFile('remove-me.wav');
      registerFile('id-rm', file);
      unregisterFile('id-rm');
      expect(getRegisteredFile('id-rm')).toBeUndefined();
    });

    it('does not throw when unregistering a non-existent id', () => {
      expect(() => unregisterFile('ghost-id')).not.toThrow();
    });
  });

  describe('isRegistered', () => {
    it('returns true for a registered id', () => {
      registerFile('id-check', makeFile());
      expect(isRegistered('id-check')).toBe(true);
    });

    it('returns false for an unregistered id', () => {
      expect(isRegistered('id-unknown')).toBe(false);
    });

    it('returns false after the file has been unregistered', () => {
      registerFile('id-gone', makeFile());
      unregisterFile('id-gone');
      expect(isRegistered('id-gone')).toBe(false);
    });
  });

  describe('clearRegistry', () => {
    it('removes all entries', () => {
      registerFile('a', makeFile('a.wav'));
      registerFile('b', makeFile('b.wav'));
      registerFile('c', makeFile('c.wav'));
      clearRegistry();
      expect(getRegistrySize()).toBe(0);
    });

    it('getRegisteredFile returns undefined after clear', () => {
      registerFile('x', makeFile());
      clearRegistry();
      expect(getRegisteredFile('x')).toBeUndefined();
    });
  });

  describe('getRegistrySize', () => {
    it('returns 0 for an empty registry', () => {
      expect(getRegistrySize()).toBe(0);
    });

    it('increments as files are registered', () => {
      registerFile('s1', makeFile('s1.wav'));
      expect(getRegistrySize()).toBe(1);
      registerFile('s2', makeFile('s2.wav'));
      expect(getRegistrySize()).toBe(2);
    });

    it('decrements after unregistering', () => {
      registerFile('d1', makeFile());
      registerFile('d2', makeFile());
      unregisterFile('d1');
      expect(getRegistrySize()).toBe(1);
    });

    it('does not change size when overwriting same id', () => {
      registerFile('ow', makeFile('original.wav'));
      registerFile('ow', makeFile('replacement.wav'));
      expect(getRegistrySize()).toBe(1);
    });
  });

  describe('getRegisteredFiles', () => {
    it('returns all registered files', () => {
      const f1 = makeFile('one.wav');
      const f2 = makeFile('two.wav');
      registerFile('r1', f1);
      registerFile('r2', f2);
      const all = getRegisteredFiles();
      expect(all).toContain(f1);
      expect(all).toContain(f2);
      expect(all).toHaveLength(2);
    });

    it('returns an empty array when registry is empty', () => {
      expect(getRegisteredFiles()).toEqual([]);
    });
  });
});

/**
 * Shared File Store
 *
 * Persists uploaded files and transcription results across page navigation.
 * Files uploaded on Dashboard are automatically available on ALL processing pages:
 * - Transcription
 * - Stem Separation
 * - Audio Analysis
 * - Batch Processing
 *
 * Notes from transcription can be sent to Note Editor.
 */

import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { clientLogger } from '@/lib/logger';

// IndexedDB storage adapter for Zustand
const storage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    // console.log(name, 'has been retrieved');
    return (await get(name)) || null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    // console.log(name, 'with value', value, 'has been saved');
    await set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    // console.log(name, 'has been deleted');
    await del(name);
  },
};

// Simple note type for sharing between pages
export interface SharedNote {
  midi: number;
  name: string;
  octave: number;
  frequency: number;
  startTime: number;
  duration: number;
  velocity: number;
  confidence: number;
}

export type FileStatus =
  | 'uploaded'
  | 'processing'
  | 'stems_extracted'
  | 'transcribed'
  | 'analyzed'
  | 'exported'
  | 'error';

// Audio file metadata for sharing (File objects can't be persisted)
export interface SharedAudioFile {
  id: string;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  // Audio data stored as base64 for persistence
  audioDataUrl?: string;
  // Workflow lifecycle
  status: FileStatus;
  progress: number; // 0-100
  stepTimestamps: {
    uploaded: number;
    stemsExtracted?: number;
    transcribed?: number;
    analyzed?: number;
    exported?: number;
  };
  error?: string;
}

interface FileStoreState {
  // ===== Pending files for processing =====
  pendingFiles: File[];
  setPendingFiles: (files: File[]) => void;
  clearPendingFiles: () => void;

  // ===== Shared audio files across pages =====
  // These persist across page navigation
  sharedAudioFiles: SharedAudioFile[];
  setSharedAudioFiles: (files: SharedAudioFile[]) => void;
  addSharedAudioFile: (file: SharedAudioFile) => void;
  removeSharedAudioFile: (fileName: string) => void;
  clearSharedAudioFiles: () => void;

  // ===== Unified add action =====
  // Call this to upload files - handles both session state and persistence
  addFiles: (files: File[]) => Promise<void>;

  // ===== Local Folder Connection (File System Access API) =====
  directoryHandle: FileSystemDirectoryHandle | null;
  connectLocalFolder: () => Promise<void>;
  localFiles: File[]; // Files read from the handle

  // ===== Actual File objects (session only, not persisted) =====
  activeFiles: File[];
  setActiveFiles: (files: File[]) => void;
  clearActiveFiles: () => void;

  // ===== Processing state =====
  isProcessing: boolean;
  setIsProcessing: (processing: boolean) => void;

  // ===== Last processed file name =====
  lastProcessedFileName: string | null;
  setLastProcessedFileName: (name: string | null) => void;

  // ===== Notes to send to Note Editor =====
  pianoRollNotes: SharedNote[];
  setPianoRollNotes: (notes: SharedNote[]) => void;
  clearPianoRollNotes: () => void;
  hasPendingPianoRollNotes: boolean;

  // ===== Transcription results for other pages =====
  hasTranscriptionResults: boolean;
  setHasTranscriptionResults: (has: boolean) => void;

  // ===== File lifecycle updates =====
  updateFileStatus: (id: string, status: FileStatus, progress?: number) => void;
  updateFileStep: (id: string, step: 'stemsExtracted' | 'transcribed' | 'analyzed' | 'exported') => void;
  setFileError: (id: string, error: string) => void;
  removeFile: (id: string) => void;

}

export const useFileStore = create<FileStoreState>()(
  persist(
    (set, get) => ({
      // ===== Pending files (temporary, cleared after loading) =====
      pendingFiles: [],
      setPendingFiles: (files) => {
        set({ pendingFiles: files });
        // Also set as active files so they persist during navigation
        set({ activeFiles: files });
      },
      clearPendingFiles: () => set({ pendingFiles: [] }),

      // ===== Shared audio files (persisted metadata) =====
      sharedAudioFiles: [],
      setSharedAudioFiles: (files) => set({ sharedAudioFiles: files }),
      addSharedAudioFile: (file) => set((state) => ({
        sharedAudioFiles: [...state.sharedAudioFiles.filter(f => f.name !== file.name), file]
      })),
      removeSharedAudioFile: (fileName) => set((state) => ({
        sharedAudioFiles: state.sharedAudioFiles.filter(f => f.name !== fileName)
      })),
      clearSharedAudioFiles: () => set({ sharedAudioFiles: [] }),

      // ===== Unified add action implementation =====
      addFiles: async (files: File[]) => {
        set({ pendingFiles: files, activeFiles: files });

        // Register File objects in the session registry (no base64)
        const { registerFile } = await import('@/lib/file-registry');

        const sharedFiles: SharedAudioFile[] = files.map(file => {
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          registerFile(id, file);
          return {
            id,
            name: file.name,
            type: file.type,
            size: file.size,
            lastModified: file.lastModified,
            // No audioDataUrl — file lives in the registry
            status: 'uploaded' as FileStatus,
            progress: 0,
            stepTimestamps: { uploaded: Date.now() },
          };
        });

        set((state) => {
          const merged = [...state.sharedAudioFiles];
          sharedFiles.forEach(file => {
            const idx = merged.findIndex(f => f.name === file.name);
            if (idx >= 0) merged[idx] = file;
            else merged.push(file);
          });
          return { sharedAudioFiles: merged };
        });
      },

      // ===== Local Folder Connection Implementation =====
      directoryHandle: null,
      localFiles: [],
      // Returns true if the File System Access API is available (Chrome/Edge),
      // false if the caller should fall back to <input webkitdirectory>.
      connectLocalFolder: async () => {
        if (!('showDirectoryPicker' in window)) {
          throw new DOMException('showDirectoryPicker is not supported in this browser', 'NotSupportedError');
        }
        try {
          // @ts-ignore - File System Access API types might be missing in some envs
          const handle = await window.showDirectoryPicker();
          const files: File[] = [];

          // @ts-ignore
          for await (const entry of handle.values()) {
            if (entry.kind === 'file') {
              const file = await entry.getFile();
              if (file.type.startsWith('audio/')) {
                files.push(file);
              }
            }
          }

          set({ directoryHandle: handle, localFiles: files });

          if (files.length > 0) {
            await get().addFiles(files);
          }

        } catch (err) {
          if ((err as Error).name !== 'AbortError') {
            clientLogger.error('Failed to connect folder', err);
            throw err;
          }
        }
      },


      // ===== Active File objects (session memory, not persisted) =====
      activeFiles: [],
      setActiveFiles: (files) => set({ activeFiles: files }),
      clearActiveFiles: () => set({ activeFiles: [] }),

      // ===== Processing state =====
      isProcessing: false,
      setIsProcessing: (processing) => set({ isProcessing: processing }),

      // ===== Results =====
      lastProcessedFileName: null,
      setLastProcessedFileName: (name) => set({ lastProcessedFileName: name }),

      // ===== Note Editor notes =====
      pianoRollNotes: [],
      setPianoRollNotes: (notes) => {
        // console.log('💾 SAVING notes to store:', notes.length);
        set({ pianoRollNotes: notes, hasPendingPianoRollNotes: notes.length > 0 });
      },
      clearPianoRollNotes: () => {
        set({ pianoRollNotes: [], hasPendingPianoRollNotes: false });
      },
      hasPendingPianoRollNotes: false,

      // ===== Transcription results tracking =====
      hasTranscriptionResults: false,
      setHasTranscriptionResults: (has) => set({ hasTranscriptionResults: has }),

      // ===== File lifecycle tracking =====
      updateFileStatus: (id, status, progress) => set((state) => ({
        sharedAudioFiles: state.sharedAudioFiles.map((f) =>
          f.id === id
            ? { ...f, status, progress: progress ?? f.progress }
            : f
        ),
      })),

      updateFileStep: (id, step) => set((state) => {
        const statusMap: Record<typeof step, FileStatus> = {
          stemsExtracted: 'stems_extracted',
          transcribed: 'transcribed',
          analyzed: 'analyzed',
          exported: 'exported',
        };
        return {
          sharedAudioFiles: state.sharedAudioFiles.map((f) =>
            f.id === id
              ? {
                  ...f,
                  status: statusMap[step],
                  progress: 100,
                  stepTimestamps: {
                    ...f.stepTimestamps,
                    [step]: Date.now(),
                  },
                }
              : f
          ),
        };
      }),

      setFileError: (id, error) => set((state) => ({
        sharedAudioFiles: state.sharedAudioFiles.map((f) =>
          f.id === id ? { ...f, status: 'error', error } : f
        ),
      })),

      removeFile: (id) => set((state) => ({
        sharedAudioFiles: state.sharedAudioFiles.filter((f) => f.id !== id),
      })),

      // fileStats is intentionally omitted from state — use the useFileStats hook below
    }),
    {
      name: 'file-store',
      storage: createJSONStorage(() => storage),
      partialize: (state) => ({
        pianoRollNotes: state.pianoRollNotes,
        lastProcessedFileName: state.lastProcessedFileName,
        hasPendingPianoRollNotes: state.hasPendingPianoRollNotes,
        // Strip audio data before persisting to avoid IndexedDB quota exhaustion.
        // File metadata (name, size, status) is kept; the actual bytes are not.
        sharedAudioFiles: state.sharedAudioFiles.map(({ audioDataUrl: _, ...rest }) => rest),
        hasTranscriptionResults: state.hasTranscriptionResults,
      }),
    }
  )
);

/**
 * Convert File to SharedAudioFile with base64 data URL
 * This allows persisting audio data across page navigation
 */
export async function fileToSharedAudioFile(file: File): Promise<SharedAudioFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        name: file.name,
        type: file.type,
        size: file.size,
        lastModified: file.lastModified,
        audioDataUrl: reader.result as string,
        status: 'uploaded',
        progress: 0,
        stepTimestamps: { uploaded: Date.now() },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Convert SharedAudioFile back to File object.
 * Checks the session registry first; falls back to base64 for persisted files.
 */
export async function sharedAudioFileToFile(sharedFile: SharedAudioFile): Promise<File | null> {
  const { getRegisteredFile } = await import('@/lib/file-registry');
  const registered = getRegisteredFile(sharedFile.id);
  if (registered) return registered;

  if (!sharedFile.audioDataUrl) return null;

  try {
    const response = await fetch(sharedFile.audioDataUrl);
    const blob = await response.blob();
    return new File([blob], sharedFile.name, {
      type: sharedFile.type,
      lastModified: sharedFile.lastModified,
    });
  } catch (error) {
    clientLogger.error('Failed to convert shared audio file', error);
    return null;
  }
}

type RawNote = {
  midi?: number;
  pitch?: number;
  name?: string;
  pitchName?: string;
  octave?: number;
  frequency?: number;
  startTime?: number;
  duration?: number;
  velocity?: number;
  confidence?: number;
};

/**
 * Reactive selector hook for file statistics.
 * Replaces the non-reactive getter that was embedded in Zustand state.
 */
export function useFileStats() {
  return useFileStore((state) => {
    const files = state.sharedAudioFiles;
    return {
      total: files.length,
      uploaded: files.filter((f) => f.status === 'uploaded').length,
      stemsExtracted: files.filter((f) => f.status === 'stems_extracted').length,
      transcribed: files.filter((f) => f.status === 'transcribed').length,
      analyzed: files.filter((f) => f.status === 'analyzed').length,
      exported: files.filter((f) => f.status === 'exported').length,
      error: files.filter((f) => f.status === 'error').length,
    };
  });
}

// Helper function to convert notes to the format expected by Note Editor
export function convertToSharedNotes(notes: RawNote[]): SharedNote[] {
  return notes.map(note => {
    const midi = note.midi ?? note.pitch ?? 60;
    return {
      midi,
      name: note.name ?? note.pitchName ?? 'C4',
      octave: note.octave ?? Math.floor(midi / 12) - 1,
      frequency: note.frequency ?? 440 * Math.pow(2, (midi - 69) / 12),
      startTime: note.startTime ?? 0,
      duration: note.duration ?? 0.25,
      velocity: note.velocity ?? 100,
      confidence: note.confidence ?? 1,
    };
  });
}

// Shared message protocol between demucs.worker.ts and demucs-service.ts
// Both files import from here to ensure they stay in sync.

export type QualityMode = 'fast' | 'balanced' | 'quality';

// ============================================================
// Messages sent TO the worker
// ============================================================

export interface SeparateMessage {
  type: 'separate';
  callId: string;
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  qualityMode: QualityMode;
}

export interface PreloadMessage {
  type: 'preload';
}

export type WorkerInboundMessage = SeparateMessage | PreloadMessage;

// ============================================================
// Messages sent FROM the worker
// ============================================================

export interface ProgressResponse {
  type: 'progress';
  callId?: string;
  stage: 'loading' | 'downloading' | 'initializing' | 'processing' | 'complete' | 'error';
  percent: number;
  message: string;
}

export interface StemData {
  left: Float32Array;
  right: Float32Array;
}

export interface SeparationResult {
  drums: StemData;
  bass: StemData;
  vocals: StemData;
  other: StemData;
}

export interface CompleteResponse {
  type: 'complete';
  callId: string;
  sampleRate: number;
  result: SeparationResult;
}

export interface ErrorResponse {
  type: 'error';
  callId?: string;
  message: string;
}

export type WorkerOutboundMessage = ProgressResponse | CompleteResponse | ErrorResponse;

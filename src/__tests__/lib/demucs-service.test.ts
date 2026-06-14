import { describe, it, expect } from 'vitest';
import { audioBufferToWavBlob } from '@/lib/demucs-service';

function makeAudioBuffer(
  samples: number,
  channels = 1,
  sampleRate = 44100,
  fill: number | ((ch: number, i: number) => number) = 0
): AudioBuffer {
  const buf = new AudioBuffer({ numberOfChannels: channels, length: samples, sampleRate });
  for (let ch = 0; ch < channels; ch++) {
    const data = buf.getChannelData(ch);
    if (typeof fill === 'function') {
      for (let i = 0; i < samples; i++) {
        data[i] = fill(ch, i);
      }
    } else {
      data.fill(fill);
    }
  }
  return buf;
}

describe('audioBufferToWavBlob', () => {
  it('returns a Blob with MIME type audio/wav', () => {
    const buf = makeAudioBuffer(100);
    const blob = audioBufferToWavBlob(buf);
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('audio/wav');
  });

  it('blob size is 44-byte header + (length × channels × 2) for mono', () => {
    const samples = 1000;
    const channels = 1;
    const buf = makeAudioBuffer(samples, channels);
    const blob = audioBufferToWavBlob(buf);
    const expectedSize = 44 + samples * channels * 2;
    expect(blob.size).toBe(expectedSize);
  });

  it('blob size is 44-byte header + (length × channels × 2) for stereo', () => {
    const samples = 512;
    const channels = 2;
    const buf = makeAudioBuffer(samples, channels);
    const blob = audioBufferToWavBlob(buf);
    const expectedSize = 44 + samples * channels * 2;
    expect(blob.size).toBe(expectedSize);
  });

  it('handles mono audio (1 channel) without error', () => {
    const buf = makeAudioBuffer(256, 1, 44100, 0.5);
    expect(() => audioBufferToWavBlob(buf)).not.toThrow();
  });

  it('handles stereo audio (2 channels) without error', () => {
    const buf = makeAudioBuffer(256, 2, 44100, 0.5);
    expect(() => audioBufferToWavBlob(buf)).not.toThrow();
  });

  it('clamps values above 1.0 without throwing', () => {
    const buf = makeAudioBuffer(100, 1, 44100, 2.0); // out-of-range high
    expect(() => audioBufferToWavBlob(buf)).not.toThrow();
    const blob = audioBufferToWavBlob(buf);
    expect(blob.size).toBe(44 + 100 * 1 * 2);
  });

  it('clamps values below -1.0 without throwing', () => {
    const buf = makeAudioBuffer(100, 1, 44100, -2.0); // out-of-range low
    expect(() => audioBufferToWavBlob(buf)).not.toThrow();
    const blob = audioBufferToWavBlob(buf);
    expect(blob.size).toBe(44 + 100 * 1 * 2);
  });

  it('handles an empty (zero-length) buffer', () => {
    const buf = makeAudioBuffer(0, 1, 44100);
    const blob = audioBufferToWavBlob(buf);
    expect(blob.size).toBe(44); // only header
    expect(blob.type).toBe('audio/wav');
  });

  it('written WAV data contains correct 16-bit signed PCM when sample is 1.0', async () => {
    // A single sample at full positive scale should produce 0x7FFF in the data section
    const buf = makeAudioBuffer(1, 1, 44100, 1.0);
    const blob = audioBufferToWavBlob(buf);
    const arrayBuf = await blob.arrayBuffer();
    const view = new DataView(arrayBuf);
    // Data starts at byte 44; PCM is little-endian int16
    const sample = view.getInt16(44, true);
    expect(sample).toBe(0x7FFF);
  });

  it('written WAV data contains correct 16-bit signed PCM when sample is -1.0', async () => {
    // A single sample at full negative scale should produce -0x8000
    const buf = makeAudioBuffer(1, 1, 44100, -1.0);
    const blob = audioBufferToWavBlob(buf);
    const arrayBuf = await blob.arrayBuffer();
    const view = new DataView(arrayBuf);
    const sample = view.getInt16(44, true);
    expect(sample).toBe(-0x8000);
  });
});

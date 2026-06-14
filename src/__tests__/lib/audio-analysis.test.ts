import { describe, it, expect } from 'vitest';
import { calculateAmplitudeEnvelope, detectFrequencyPeaks } from '@/lib/audio-analysis';

function makeAudioBuffer(
  samples: number,
  sampleRate = 44100,
  fill: number | ((i: number) => number) = 0,
  channels = 1
): AudioBuffer {
  const buf = new AudioBuffer({ numberOfChannels: channels, length: samples, sampleRate });
  for (let ch = 0; ch < channels; ch++) {
    const data = buf.getChannelData(ch);
    if (typeof fill === 'function') {
      for (let i = 0; i < samples; i++) {
        data[i] = fill(i);
      }
    } else {
      data.fill(fill);
    }
  }
  return buf;
}

describe('calculateAmplitudeEnvelope', () => {
  it('returns an array of length equal to points for normal audio (1000 samples, 1000 points)', () => {
    const buf = makeAudioBuffer(1000, 44100, 0.5);
    const envelope = calculateAmplitudeEnvelope(buf, 1000);
    expect(envelope).toHaveLength(1000);
  });

  it('returns a shorter array (not points) when audio has fewer samples than points', () => {
    // 10 samples, but requesting 1000 points — should clamp to audio length
    const buf = makeAudioBuffer(10, 44100, 0.5);
    const envelope = calculateAmplitudeEnvelope(buf, 1000);
    // actualPoints = min(1000, 10) = 10
    expect(envelope).toHaveLength(10);
  });

  it('contains no NaN values when audio is shorter than the requested point count', () => {
    const buf = makeAudioBuffer(5, 44100, 0.8);
    const envelope = calculateAmplitudeEnvelope(buf, 1000);
    for (const val of envelope) {
      expect(val).not.toBeNaN();
    }
  });

  it('returns all zeros for silent audio', () => {
    const buf = makeAudioBuffer(1000, 44100, 0);
    const envelope = calculateAmplitudeEnvelope(buf, 100);
    for (const val of envelope) {
      expect(val).toBe(0);
    }
  });

  it('returns values in the range [0, 1] (normalised)', () => {
    const buf = makeAudioBuffer(2000, 44100, (i) => Math.sin(i / 100));
    const envelope = calculateAmplitudeEnvelope(buf, 200);
    for (const val of envelope) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(1);
    }
  });

  it('returns array of length equal to points when audio is longer than points', () => {
    const buf = makeAudioBuffer(88200, 44100, 0.3); // 2 seconds
    const envelope = calculateAmplitudeEnvelope(buf, 500);
    expect(envelope).toHaveLength(500);
  });

  it('uses a default of 1000 points when points argument is omitted', () => {
    const buf = makeAudioBuffer(44100, 44100, 0.5);
    const envelope = calculateAmplitudeEnvelope(buf);
    expect(envelope).toHaveLength(1000);
  });

  it('handles single-sample audio without throwing', () => {
    const buf = makeAudioBuffer(1, 44100, 1.0);
    expect(() => calculateAmplitudeEnvelope(buf, 1000)).not.toThrow();
    const envelope = calculateAmplitudeEnvelope(buf, 1000);
    expect(envelope).toHaveLength(1);
    expect(envelope[0]).toBe(1); // single non-zero sample normalises to 1
  });
});

describe('detectFrequencyPeaks', () => {
  it('returns peaks sorted by amplitude in descending order', () => {
    // Craft a spectrum with clear peaks at indices 5, 20, 35
    const spectrum = new Array(64).fill(0);
    spectrum[5] = 0.9;
    spectrum[20] = 0.5;
    spectrum[35] = 0.7;
    // neighbours must be lower for peak detection
    spectrum[4] = 0.1;
    spectrum[6] = 0.1;
    spectrum[19] = 0.1;
    spectrum[21] = 0.1;
    spectrum[34] = 0.1;
    spectrum[36] = 0.1;

    const peaks = detectFrequencyPeaks(spectrum, 128, 44100, 10);
    expect(peaks.length).toBeGreaterThan(0);
    // Should be sorted descending by amplitude
    for (let i = 1; i < peaks.length; i++) {
      expect(peaks[i - 1].amplitude).toBeGreaterThanOrEqual(peaks[i].amplitude);
    }
  });

  it('returns at most maxPeaks peaks', () => {
    // Build a spectrum with many peaks
    const spectrum = new Array(200).fill(0);
    for (let i = 2; i < 180; i += 4) {
      spectrum[i] = 0.9;
      spectrum[i - 1] = 0.05;
      spectrum[i + 1] = 0.05;
    }
    const peaks = detectFrequencyPeaks(spectrum, 512, 44100, 5);
    expect(peaks.length).toBeLessThanOrEqual(5);
  });

  it('ignores peaks below the 0.1 amplitude threshold', () => {
    const spectrum = new Array(32).fill(0);
    // This peak is below the 0.1 threshold
    spectrum[10] = 0.05;
    spectrum[9] = 0;
    spectrum[11] = 0;

    const peaks = detectFrequencyPeaks(spectrum, 64, 44100, 10);
    expect(peaks).toHaveLength(0);
  });

  it('returns correct frequency values for detected peaks', () => {
    const fftSize = 2048;
    const sampleRate = 44100;
    // bin i -> frequency = i * sampleRate / fftSize
    const spectrum = new Array(fftSize / 2).fill(0);
    const peakBin = 100;
    spectrum[peakBin] = 0.95;
    spectrum[peakBin - 1] = 0.05;
    spectrum[peakBin + 1] = 0.05;

    const peaks = detectFrequencyPeaks(spectrum, fftSize, sampleRate, 1);
    expect(peaks).toHaveLength(1);
    const expectedHz = peakBin * sampleRate / fftSize;
    expect(peaks[0].frequency).toBeCloseTo(expectedHz, 1);
  });

  it('returns an empty array for a flat (non-peaking) spectrum', () => {
    const spectrum = new Array(64).fill(0.5);
    const peaks = detectFrequencyPeaks(spectrum, 128, 44100, 10);
    expect(peaks).toHaveLength(0);
  });
});

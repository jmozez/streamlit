import { describe, it, expect } from 'vitest';
import { convertToSharedNotes } from '@/lib/file-store';

describe('convertToSharedNotes', () => {
  it('converts raw notes with a midi field correctly', () => {
    const rawNotes = [{ midi: 69, name: 'A4', octave: 4, frequency: 440, startTime: 0, duration: 0.5, velocity: 100, confidence: 0.9 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result).toHaveLength(1);
    expect(result[0].midi).toBe(69);
    expect(result[0].name).toBe('A4');
    expect(result[0].octave).toBe(4);
    expect(result[0].frequency).toBe(440);
  });

  it('falls back to pitch when midi is missing', () => {
    const rawNotes = [{ pitch: 72 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].midi).toBe(72);
  });

  it('falls back to MIDI 60 when both midi and pitch are missing', () => {
    const rawNotes = [{}];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].midi).toBe(60);
  });

  it('computes frequency from midi using 440 * 2^((midi - 69) / 12)', () => {
    const rawNotes = [{ midi: 69 }]; // A4 — expected 440 Hz
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].frequency).toBeCloseTo(440, 5);
  });

  it('computes frequency for MIDI 60 (C4 ≈ 261.63 Hz)', () => {
    const rawNotes = [{ midi: 60 }];
    const result = convertToSharedNotes(rawNotes);
    const expected = 440 * Math.pow(2, (60 - 69) / 12);
    expect(result[0].frequency).toBeCloseTo(expected, 5);
  });

  it('does not overwrite an explicit frequency field', () => {
    const rawNotes = [{ midi: 69, frequency: 442 }]; // slightly out-of-tune A4
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].frequency).toBe(442);
  });

  it('sets default startTime to 0 when missing', () => {
    const rawNotes = [{ midi: 60 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].startTime).toBe(0);
  });

  it('sets default duration to 0.25 when missing', () => {
    const rawNotes = [{ midi: 60 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].duration).toBe(0.25);
  });

  it('sets default velocity to 100 when missing', () => {
    const rawNotes = [{ midi: 60 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].velocity).toBe(100);
  });

  it('sets default confidence to 1 when missing', () => {
    const rawNotes = [{ midi: 60 }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].confidence).toBe(1);
  });

  it('sets default name to C4 when name and pitchName are missing', () => {
    const rawNotes = [{}];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].name).toBe('C4');
  });

  it('falls back to pitchName when name is missing', () => {
    const rawNotes = [{ midi: 69, pitchName: 'A4' }];
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].name).toBe('A4');
  });

  it('computes octave from midi when octave is missing: floor(midi/12) - 1', () => {
    const rawNotes = [{ midi: 60 }]; // C4: floor(60/12) - 1 = 5 - 1 = 4
    const result = convertToSharedNotes(rawNotes);
    expect(result[0].octave).toBe(4);
  });

  it('handles an empty array', () => {
    expect(convertToSharedNotes([])).toEqual([]);
  });

  it('handles a batch of multiple notes', () => {
    const rawNotes = [
      { midi: 60 },
      { midi: 64 },
      { midi: 67 },
    ];
    const result = convertToSharedNotes(rawNotes);
    expect(result).toHaveLength(3);
    expect(result.map(n => n.midi)).toEqual([60, 64, 67]);
  });
});

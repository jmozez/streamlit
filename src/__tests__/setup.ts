import '@testing-library/jest-dom';

// Polyfill AudioBuffer for jsdom
class MockAudioBuffer {
  numberOfChannels: number;
  length: number;
  sampleRate: number;
  duration: number;
  private channels: Float32Array[];

  constructor(options: { numberOfChannels: number; length: number; sampleRate: number }) {
    this.numberOfChannels = options.numberOfChannels;
    this.length = options.length;
    this.sampleRate = options.sampleRate;
    this.duration = options.length / options.sampleRate;
    this.channels = Array.from({ length: options.numberOfChannels }, () => new Float32Array(options.length));
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel];
  }

  copyToChannel(source: Float32Array, channel: number): void {
    this.channels[channel].set(source);
  }

  copyFromChannel(destination: Float32Array, channel: number): void {
    destination.set(this.channels[channel]);
  }
}

global.AudioBuffer = MockAudioBuffer as any;

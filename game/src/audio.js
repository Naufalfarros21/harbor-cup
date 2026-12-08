// All sound is synthesized with WebAudio: short oscillator bleeps and a
// filtered-noise cheer. No audio files are loaded, so the game stays
// fully offline. Everything here is safe to call before any user gesture:
// the context is created lazily and every call is guarded.

export class SoundFX {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  /** Create the AudioContext on first use (browsers require a gesture). */
  ensureContext() {
    if (this.context) return this.context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
    } catch {
      this.context = null;
    }
    return this.context;
  }

  /** A short tone that slides from one frequency to another. */
  tone(freqFrom, freqTo, duration, type, volume) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') {
      if (ctx) ctx.resume().catch(() => {});
      if (!ctx || ctx.state === 'suspended') return;
    }
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  /** A burst of filtered noise, used for the crowd cheer. */
  noise(duration, volume) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const length = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  /** Ball kicked: a low thump. */
  kick(power) {
    this.tone(150, 55, 0.09, 'sine', 0.25 + 0.35 * power);
  }

  /** Pass made: a short soft tick. */
  pass() {
    this.tone(520, 380, 0.06, 'triangle', 0.16);
  }

  /** Referee whistle: two quick blasts, or one long one. */
  whistle(long) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(2350, 2250, long ? 0.7 : 0.16, 'square', 0.1);
    if (!long) setTimeout(() => this.tone(2350, 2250, 0.16, 'square', 0.1), 190);
  }

  /** Goal scored: rising arpeggio plus a crowd cheer. */
  goalCheer() {
    this.noise(1.4, 0.5);
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, freq, 0.18, 'triangle', 0.22), i * 110);
    });
  }

  /** Menu click: a tiny blip. */
  click() {
    this.tone(700, 900, 0.05, 'sine', 0.12);
  }
}

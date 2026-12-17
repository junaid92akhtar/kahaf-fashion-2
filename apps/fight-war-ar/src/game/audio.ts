// Procedural Web Audio sound effects — no external assets, created after a user gesture.
export type Sfx = 'fire' | 'fireHeavy' | 'reload' | 'hit' | 'headshot' | 'defeat' | 'wave' | 'complete' | 'ui' | 'hurt' | 'empty' | 'enemyFire';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.7;
  private muted = false;
  supported = typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);

  unlock() {
    if (!this.supported) return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.apply();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch (e) {
      console.warn('Audio unavailable', e);
      this.supported = false;
    }
  }

  setVolume(v: number, muted: boolean) {
    this.volume = v;
    this.muted = muted;
    this.apply();
  }
  private apply() {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  private burst(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'lowpass', delay = 0) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  private tone(freq: number, dur: number, gain: number, type: OscillatorType = 'square', delay = 0, endFreq?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    const t = ctx.currentTime + delay;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  play(s: Sfx) {
    if (!this.ctx || !this.master || this.muted) return;
    switch (s) {
      case 'fire': this.burst(0.18, 2200, 0.7, 0.9); this.tone(140, 0.12, 0.5, 'sine', 0, 50); break;
      case 'fireHeavy': this.burst(0.35, 1400, 0.7, 1); this.tone(90, 0.25, 0.7, 'sine', 0, 35); break;
      case 'enemyFire': this.burst(0.12, 900, 0.6, 0.25); break;
      case 'empty': this.tone(900, 0.04, 0.2, 'square'); break;
      case 'reload':
        this.burst(0.05, 3000, 4, 0.5, 'bandpass', 0);
        this.burst(0.05, 2500, 4, 0.5, 'bandpass', 0.45);
        this.burst(0.07, 1800, 3, 0.6, 'bandpass', 0.9);
        break;
      case 'hit': this.tone(1400, 0.06, 0.25, 'triangle'); break;
      case 'headshot': this.tone(1800, 0.05, 0.3, 'triangle'); this.tone(2400, 0.08, 0.25, 'triangle', 0.05); break;
      case 'defeat': this.tone(300, 0.35, 0.3, 'sawtooth', 0, 70); break;
      case 'hurt': this.tone(110, 0.2, 0.5, 'sawtooth', 0, 60); this.burst(0.15, 400, 1, 0.4); break;
      case 'wave': [440, 554, 659].forEach((f, i) => this.tone(f, 0.18, 0.2, 'square', i * 0.12)); break;
      case 'complete': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 0.22, 'triangle', i * 0.13)); break;
      case 'ui': this.tone(660, 0.05, 0.12, 'sine'); break;
    }
  }
}

export const audio = new AudioEngine();

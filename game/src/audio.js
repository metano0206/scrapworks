// Scrapworks — all sound is synthesised with WebAudio, no audio files.
// One clear job: short effects (snap, thud, rocket hiss, fanfare) and a
// mute switch. Nothing plays before the player's first gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rocketNodes = null;
  }

  // Call from the first pointer or key gesture; browsers block audio before it.
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopRocket();
    return this.muted;
  }

  _noiseBuffer(seconds = 1) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _burst(filterFreq, duration, gain) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(duration + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  _tone(freqFrom, freqTo, duration, gain, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  snap() {
    // A wooden beam breaking: a woody crack plus a low knock.
    this._burst(1800, 0.09, 0.5);
    this._tone(220, 70, 0.14, 0.35, 'triangle');
  }

  thud(strength = 0.5) {
    this._burst(300, 0.12, 0.25 * strength + 0.1);
    this._tone(120, 45, 0.16, 0.3 * strength + 0.1, 'sine');
  }

  click() {
    this._tone(660, 520, 0.05, 0.12, 'square');
  }

  build() {
    this._tone(440, 660, 0.07, 0.15, 'triangle');
  }

  startRocket() {
    if (!this.ctx || this.muted || this.rocketNodes) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(2);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.15);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start();
    this.rocketNodes = { src, g };
  }

  stopRocket() {
    if (!this.rocketNodes || !this.ctx) return;
    const { src, g } = this.rocketNodes;
    try {
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.15);
      src.stop(this.ctx.currentTime + 0.2);
    } catch {
      // Already stopped.
    }
    this.rocketNodes = null;
  }

  fanfare() {
    // Four rising notes for reaching the flag.
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      setTimeout(() => this._tone(f, f, 0.22, 0.22, 'triangle'), i * 110);
    });
  }
}

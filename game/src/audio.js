// audio.js — every sound synthesized with WebAudio: engine hum that follows
// speed, countdown beeps, pickups, boosts, bubble pops and a harbour jig.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // A little two-oscillator engine, always running, pitched by speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(62 + speedRatio * 210, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(360 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, t, 0.1);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.12, freq = 900, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  countdown(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.16, null, i * 0.07)); }
  boost() { this.noise(0.45, 0.16, 1400); this.tone(220, 0.45, 'sawtooth', 0.07, 660); }
  driftBoost(loud) { if (loud) this.boost(); }
  sugar() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.15, null, i * 0.08)); }
  shield() { this.tone(520, 0.3, 'sine', 0.14, 780); }
  shieldPop() { this.noise(0.18, 0.18, 2200); this.tone(900, 0.16, 'sine', 0.12, 300); }
  bubbleShot() { this.tone(700, 0.22, 'sine', 0.14, 1500); }
  spin() { this.tone(600, 0.55, 'triangle', 0.16, 140); this.noise(0.3, 0.08, 700); }
  bump() { this.noise(0.12, 0.14, 300); }
  thud() { this.tone(90, 0.2, 'sine', 0.22, 50); this.noise(0.14, 0.12, 240); }
  lap(final) {
    const notes = final ? [784, 988, 1175, 1568] : [659, 880];
    notes.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.16, null, i * 0.11));
  }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.18, null, i * 0.16));
  }

  // A bouncy harbour jig: bass on the beat, a plucked melody over the top.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [131, 131, 175, 131, 147, 147, 196, 147, 131, 131, 175, 131, 165, 147, 131, 98];
    const lead = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 587, 659, 784, 0, 0, 0,
                  440, 0, 523, 587, 0, 523, 494, 0, 523, 659, 587, 523, 0, 0, 0, 0];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const s = this.step++;
      if (s % 2 === 0) this.tone(bass[(s / 2) % bass.length], 0.22, 'triangle', 0.10);
      const note = lead[s % lead.length];
      if (note) this.tone(note, 0.18, 'square', 0.035);
    }, 168);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

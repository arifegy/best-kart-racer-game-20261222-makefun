// Procedural WebAudio: engine hum, cheerful harbor loop, and race SFX.
// Everything is synthesized — no audio files, no network.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.noteIdx = 0; this.nextNote = 0; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned oscillators through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 620;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    this.nextNote = this.ctx.currentTime + 0.1;
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
  tone(freq, dur = 0.16, type = 'sine', vol = 0.22, slideTo = null, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur = 0.25, vol = 0.2, freq = 900) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  update(speedRatio, racing) {
    if (!this.ctx) return;
    const f = 62 + Math.abs(speedRatio) * 168;
    this.engineOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(f * 0.5 + 3, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speedRatio) * 0.05 : 0, this.ctx.currentTime, 0.09);
    this.music();
  }
  music() { // breezy major-key loop: melody + soft bass, scheduled ahead
    if (!this.ctx || this.muted) return;
    const melody = [523, 587, 659, 784, 659, 587, 523, 587, 440, 523, 587, 659, 587, 523, 440, 392,
                    523, 587, 659, 784, 880, 784, 659, 587, 659, 587, 523, 587, 440, 392, 440, 523];
    const bass = [131, 98, 110, 98];
    while (this.nextNote < this.ctx.currentTime + 0.24) {
      const when = Math.max(0, this.nextNote - this.ctx.currentTime);
      this.tone(melody[this.noteIdx % melody.length], 0.21, 'triangle', 0.075, null, when);
      if (this.noteIdx % 8 === 0) this.tone(bass[(this.noteIdx / 8) % 4], 1.5, 'sine', 0.11, null, when);
      if (this.noteIdx % 4 === 2) this.noise(0.05, 0.018, 5200);
      this.noteIdx++; this.nextNote += 0.215;
    }
  }
  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.55 : 0.2, 'square', 0.16); }
  pickup() { this.tone(784, 0.12, 'sine', 0.2); this.tone(1175, 0.18, 'sine', 0.2, null, 0.08); }
  boost() { this.noise(0.5, 0.16, 1400); this.tone(320, 0.45, 'sawtooth', 0.08, 920); }
  shieldUp() { this.tone(520, 0.3, 'sine', 0.16, 980); }
  shieldPop() { this.tone(980, 0.25, 'sine', 0.18, 420); this.noise(0.18, 0.1, 2400); }
  drop() { this.tone(300, 0.14, 'triangle', 0.16, 180); }
  gull() { this.tone(1450, 0.16, 'sawtooth', 0.07, 1900); this.tone(1600, 0.14, 'sawtooth', 0.06, 1200, 0.14); }
  spinHit() { this.noise(0.4, 0.22, 700); this.tone(660, 0.5, 'square', 0.12, 140); }
  thud() { this.noise(0.12, 0.14, 260); }
  lap() { this.tone(659, 0.14, 'triangle', 0.18); this.tone(988, 0.22, 'triangle', 0.18, null, 0.11); }
  finish() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.2, null, i * 0.15)); }
}

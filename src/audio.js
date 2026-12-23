// A small music box, wind, birds and crickets, all synthesised, so nothing has to be downloaded.
export class Sound {
  constructor() { this.on = true; this.night = 0; }
  start() {
    if (this.ctx) return this.ctx.resume(); const c = (this.ctx = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(c.destination);
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let q = 0; q < 2; q++) { const d = ir.getChannelData(q); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.35; this.rev.connect(wet).connect(this.out);
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.98 + (Math.random() * 2 - 1) * 0.02; nd[i] = b * 6; }
    this.noise = nb; const w = c.createBufferSource(); w.buffer = nb; w.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = c.createGain(); g.gain.value = 0.05; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.025; lfo.connect(lg).connect(g.gain); lfo.start(); w.connect(f).connect(g).connect(this.out); w.start();
    this.next = c.currentTime + 0.8; this.step = 0; this.timer = setInterval(() => this.tick(), 200);
  }
  tone(f, t, len, vol, type = 'sine', bend = 1) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(t); o.stop(t + len + 0.05); }
  tick() {
    const c = this.ctx, chords = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], scale = [0, 2, 4, 7, 9, 12, 14, 16, 19], hz = (n) => 261.63 * Math.pow(2, n / 12);
    while (this.next < c.currentTime + 0.5) {
      const s = this.step++, ch = chords[Math.floor(s / 8) % 4], t = this.next;
      if (s % 8 === 0) { this.tone(hz(ch[0] - 12), t, 3.4, 0.05); this.tone(hz(ch[2] - 12), t, 3.2, 0.03); }
      if (s % 2 === 0) this.tone(hz(ch[(s / 2) % 4]), t, 1.6, 0.028);
      if (s % 32 < 26 && Math.random() < 0.46) { const n = scale[Math.floor(Math.random() * 9)] + 12; this.tone(hz(n), t, 1.9, 0.045); this.tone(hz(n) * 3, t, 0.5, 0.006); }
      if (Math.random() < 0.05) { if (this.night > 0.5) for (let i = 0; i < 5; i++) this.tone(4300, t + i * 0.055, 0.04, 0.006); else { const f = 2300 + Math.random() * 1500; for (let i = 0; i < 3; i++) this.tone(f * (1 + i * 0.06), t + i * 0.12, 0.1, 0.008, 'sine', 1.25); } }
      this.next += 0.42;
    }
  }
  pet(kind) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; if (kind === 'cat') { this.tone(620, t, 0.35, 0.05, 'triangle', 1.35); this.tone(830, t + 0.22, 0.32, 0.04, 'triangle', 0.7); for (let i = 0; i < 26; i++) this.tone(52, t + 0.6 + i * 0.045, 0.04, 0.06, 'triangle'); } else if (kind === 'dog') { this.tone(420, t, 0.13, 0.08, 'triangle', 0.6); this.tone(440, t + 0.22, 0.13, 0.08, 'triangle', 0.6); } else if (kind === 'horse') { this.tone(700, t, 0.7, 0.03, 'sawtooth', 0.5); } else { this.tone(1500, t, 0.12, 0.03, 'sine', 1.5); this.tone(1900, t + 0.14, 0.14, 0.03, 'sine', 0.8); } }
  toggle() { this.on = !this.on; if (this.out) this.out.gain.linearRampToValueAtTime(this.on ? 0.8 : 0, this.ctx.currentTime + 0.3); return this.on; }
}

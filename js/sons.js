// Tous les sons sont fabriqués par le navigateur.
const Sons = {
  c: null, on: false,
  activer(v = true) { if (!this.c) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.c = new C(); this.m = this.c.createGain(); this.m.connect(this.c.destination); this.fond(); } this.on = v; this.c.resume(); this.m.gain.setTargetAtTime(v ? 1 : 0, this.c.currentTime, .3); },
  bruit(d) { const b = this.c.createBuffer(1, this.c.sampleRate * d, this.c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = this.c.createBufferSource(); s.buffer = b; return s; },
  g(v) { const g = this.c.createGain(); g.gain.value = v; g.connect(this.m); return g; },
  f(t, q, Q = 1) { const n = this.c.createBiquadFilter(); n.type = t; n.frequency.value = q; n.Q.value = Q; return n; },
  fond() {
    const s = this.bruit(8), f = this.f('bandpass', 340, .9), o = this.c.createOscillator(), og = this.c.createGain(); this.vent = this.g(.05); s.loop = true; o.frequency.value = .06; og.gain.value = 190; o.connect(og).connect(f.frequency); s.connect(f).connect(this.vent); s.start(); o.start();
    this.nappe = this.g(0); [55, 55.4, 82.6].forEach(q => { const n = this.c.createOscillator(); n.type = 'sawtooth'; n.frequency.value = q; const l = this.f('lowpass', 180); n.connect(l).connect(this.nappe); n.start(); });
  },
  tension(v) { if (this.c) this.nappe.gain.setTargetAtTime(v * .09, this.c.currentTime, 2); },
  souffle(v) { if (this.c) this.vent.gain.setTargetAtTime(v, this.c.currentTime, 1.2); },
  note(q, t, d, v, type = 'sine', q2) { const o = this.c.createOscillator(), g = this.g(0), a = this.c.currentTime + t; o.type = type; o.frequency.setValueAtTime(q, a); if (q2) o.frequency.exponentialRampToValueAtTime(q2, a + d); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .02); g.gain.exponentialRampToValueAtTime(.0005, a + d); o.connect(g); o.start(a); o.stop(a + d + .05); },
  coup(t, v = .8) { this.note(95, t, .35, v, 'sine', 42); const s = this.bruit(.06), g = this.g(0), a = this.c.currentTime + t; g.gain.setValueAtTime(v * .35, a); g.gain.exponentialRampToValueAtTime(.001, a + .06); s.connect(this.f('lowpass', 900)).connect(g); s.start(a); },
  jouer(n) {
    if (!this.on || !this.c) return;
    if (n === 'lecture') { this.note(1400, 0, .06, .08); this.note(700, .08, .12, .07); }
    if (n === 'refus') this.note(150, 0, .35, .15, 'square', 90);
    if (n === 'ouvert') [440, 660, 990].forEach((q, i) => this.note(q, i * .11, .5, .1));
    if (n === 'cloche') [1, 2.4, 3.9].forEach((k, i) => this.note(196 * k, 0, 5 - i, .16 / (i + 1)));
    if (n === 'alarme') for (let i = 0; i < 9; i++) { this.note(880, i * .7, .3, .12, 'square'); this.note(660, i * .7 + .33, .3, .12, 'square'); }
    if (n === 'coupure') this.note(220, 0, 2.6, .25, 'sawtooth', 24);
    if (n === 'coups') [0, .75, 1.5].forEach(t => this.coup(t));
    if (n === 'coeur') for (let i = 0; i < 8; i++) { this.coup(i * 1.15, .3); this.coup(i * 1.15 + .22, .18); }
    if (n === 'radio') { const s = this.bruit(2.2), g = this.g(.07); g.gain.linearRampToValueAtTime(0, this.c.currentTime + 2.2); s.connect(this.f('bandpass', 1900, .7)).connect(g); s.start(); this.note(1050, .1, .12, .1); }
    if (n === 'rafale') { const s = this.bruit(7), f = this.f('bandpass', 260, 1.1), g = this.g(0), a = this.c.currentTime; f.frequency.linearRampToValueAtTime(1100, a + 1.6); f.frequency.linearRampToValueAtTime(300, a + 7); g.gain.linearRampToValueAtTime(.5, a + .8); g.gain.linearRampToValueAtTime(0, a + 7); s.connect(f).connect(g); s.start(); }
  },
};

// =====================================================================
//  MÚSICA ORIGINAL de fantasía épica, generada en el navegador (Web Audio).
//  Cuerdas, arpa, flauta, bajo y tambores tipo taiko.
//  Dos ánimos: 'menu' (tranquilo, tipo ciudad) y 'battle' (pelea, con tambores).
//  No usa archivos de audio: no pesa nada y no tiene derechos de autor.
// =====================================================================

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// Progresión en Re menor (8 compases): Dm Bb F C | Dm Gm Bb A
const PROG = [
  { root: 38, q: 'm' }, { root: 34, q: 'M' }, { root: 41, q: 'M' }, { root: 36, q: 'M' },
  { root: 38, q: 'm' }, { root: 43, q: 'm' }, { root: 34, q: 'M' }, { root: 45, q: 'M' },
];
// Melodía principal: [semitonos desde Re4, duración en tiempos]
const MELODY = [
  [[7, 2], [3, 1], [5, 1]],
  [[3, 3], [0, 1]],
  [[10, 2], [8, 1], [7, 1]],
  [[7, 2], [5, 2]],
  [[12, 2], [10, 1], [12, 1]],
  [[8, 2], [7, 1], [5, 1]],
  [[5, 1], [7, 1], [8, 1], [10, 1]],
  [[11, 2], [7, 2]],
];

const Music = {
  ctx: null, on: true, mode: 'menu', bar: 0, nextTime: 0, timer: null,
  BPM: { menu: 72, battle: 104 },

  init() {
    try { this.on = localStorage.getItem('emp-music') !== '0'; } catch (_) {}
    // Los navegadores solo dejan sonar audio después de que tocás algo
    addEventListener('pointerdown', () => this.start());
    addEventListener('keydown', () => this.start());
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  },
  // Prepara el audio (lo usan también los efectos de sonido) y arranca la música si está prendida
  start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.build(new AC());
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    if (this.on && !this.timer) {
      this.mbus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.mbus.gain.setValueAtTime(1, this.ctx.currentTime);
      this.nextTime = this.ctx.currentTime + 0.15;
      this.timer = setInterval(() => this.schedule(), 100);
    }
  },
  stopMusic() {
    clearInterval(this.timer); this.timer = null;
    if (this.ctx) this.mbus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  },
  // Arma la cadena de sonido: todo pasa por una reverb tipo "salón de castillo"
  build(ctx) {
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.42; this.master.connect(ctx.destination);
    this.mbus = ctx.createGain(); this.mbus.connect(this.master);           // solo la música
    const verb = ctx.createConvolver(); verb.buffer = this.impulse(3);
    const wet = ctx.createGain(); wet.gain.value = 0.5; verb.connect(wet); wet.connect(this.mbus);
    this.bus = ctx.createGain(); this.bus.connect(this.mbus); this.bus.connect(verb);
    this.drums = ctx.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.mbus);
    const dv = ctx.createGain(); dv.gain.value = 0.25; this.drums.connect(dv); dv.connect(verb);
  },
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem('emp-music', this.on ? '1' : '0'); } catch (_) {}
    if (this.on) this.start(); else this.stopMusic();
    return this.on;
  },
  setMode(m) { this.mode = m; },
  impulse(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return b;
  },
  schedule() {
    while (this.nextTime < this.ctx.currentTime + 0.6) {
      this.playBar(this.bar, this.nextTime, this.mode);
      this.nextTime += 4 * 60 / this.BPM[this.mode];
      this.bar = (this.bar + 1) % PROG.length;
    }
  },

  // ---------- Un compás ----------
  playBar(i, t, mode) {
    const beat = 60 / this.BPM[mode], battle = mode === 'battle', C = PROG[i];
    const third = C.q === 'm' ? 3 : 4;
    let base = C.root + 24; if (base > 64) base -= 12;
    const pad = [base, base + third, base + 7];
    // Cuerdas
    for (const n of pad) this.strings(mtof(n), t, beat * 4, battle ? 0.045 : 0.05, battle);
    this.strings(mtof(base + 12), t, beat * 4, 0.025, battle);
    // Bajo
    this.bass(mtof(C.root), t, beat * 4);
    if (!battle) {
      // Arpa: arpegio subiendo y bajando
      const arp = [pad[0], pad[1], pad[2], pad[0] + 12, pad[1] + 12, pad[0] + 12, pad[2], pad[1]];
      arp.forEach((n, k) => this.pluck(mtof(n + 12), t + k * beat / 2, k === 0 ? 0.09 : 0.06));
      // Tambor suave al principio de cada dos compases
      if (i % 2 === 0) this.taiko(t, 0.35);
      this.taiko(t + beat * 2, 0.15);
    } else {
      // Cuerdas cortas y rápidas (tensión de pelea)
      for (let k = 0; k < 8; k++) this.stacc(mtof(C.root + (k % 2 ? 19 : 12)), t + k * beat / 2);
      // Tambores de guerra
      const hits = [[0, 0.9], [1, 0.5], [2, 0.75], [2.5, 0.4], [3, 0.6], [3.5, 0.45]];
      for (const [b, v] of hits) this.taiko(t + b * beat, v);
      if (i % 4 === 3) for (let k = 0; k < 4; k++) this.snare(t + (3 + k / 4) * beat, 0.05 + k * 0.02);
    }
    // Melodía de flauta (en la pelea, solo la segunda mitad del tema)
    if (!battle || i >= 4) {
      let pos = 0;
      for (const [semi, len] of MELODY[i]) {
        this.flute(mtof(62 + semi + (battle ? 12 : 0)), t + pos * beat, len * beat, battle ? 0.06 : 0.08);
        pos += len;
      }
    }
  },

  // ---------- Instrumentos ----------
  env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  },
  strings(f, t, dur, vol, bright) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = bright ? 1900 : 1300; lp.Q.value = 0.7;
    g.connect(this.bus); lp.connect(g);
    for (const det of [-8, 8]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 1.2);
    }
    this.env(g, t, 0.5, vol, Math.max(0, dur - 0.5), 1.0);
  },
  bass(f, t, dur) {
    const c = this.ctx, g = c.createGain();
    g.connect(this.bus);
    for (const [type, v] of [['sine', 1], ['triangle', 0.35]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; og.gain.value = v;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.6);
    }
    this.env(g, t, 0.06, 0.16, dur - 0.3, 0.6);
  },
  pluck(f, t, vol) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2;
    const g2 = c.createGain(); g2.gain.value = 0.3;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
  },
  flute(f, t, dur, vol) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
    const lfo = c.createOscillator(), lg = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f;
    lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(9, t + Math.min(0.5, dur));
    lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
    const g2 = c.createGain(); g2.gain.value = 0.25;
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(this.bus);
    this.env(g, t, 0.07, vol, Math.max(0, dur - 0.2), 0.35);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + 0.5); }
  },
  stacc(f, t) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 1100;
    o.connect(lp); lp.connect(g); g.connect(this.bus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.start(t); o.stop(t + 0.2);
  },
  noise(t, dur) {
    const c = this.ctx, len = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; s.start(t); return s;
  },
  taiko(t, vol) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.3);
    o.connect(g); g.connect(this.drums);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.6, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.start(t); o.stop(t + 0.75);
    // golpe del parche
    const n = this.noise(t, 0.1), bp = c.createBiquadFilter(), ng = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 220; bp.Q.value = 1.2;
    n.connect(bp); bp.connect(ng); ng.connect(this.drums);
    ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  },
  snare(t, vol) {
    const c = this.ctx, n = this.noise(t, 0.15), hp = c.createBiquadFilter(), g = c.createGain();
    hp.type = 'highpass'; hp.frequency.value = 1500;
    n.connect(hp); hp.connect(g); g.connect(this.drums);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  },
};

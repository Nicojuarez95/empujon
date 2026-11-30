// =====================================================================
//  EFECTOS DE SONIDO, generados en el navegador (igual que la música).
//  Usa el mismo audio que music.js. Los sonidos de los demás jugadores
//  suenan más bajo cuanto más lejos están.
// =====================================================================

const Sfx = {
  on: true, bus: null,

  init() { try { this.on = localStorage.getItem('emp-sfx') !== '0'; } catch (_) {} },
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem('emp-sfx', this.on ? '1' : '0'); } catch (_) {}
    return this.on;
  },
  ready() {
    const c = Music.ctx;
    if (!this.on || !c || c.state !== 'running') return null;
    if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = 1.3; this.bus.connect(Music.master); }
    return c;
  },
  play(name, vol = 1) {
    const c = this.ready(); if (!c || vol < 0.03 || !this[name]) return;
    this[name](c, c.currentTime + 0.01, vol);
  },
  // Sonido de un efecto del juego, según qué tan lejos pasó de mí
  fromFx(f, me) {
    const [ty, x, y, extra] = f;
    const d = me ? Math.hypot(x - me.x, y - me.y) : 0;
    const vol = Math.max(0, 1 - d / 1000);
    const name = { 0: 'quake', 1: 'shadow', 2: 'hit', 4: 'pickup' + (extra | 0), 5: 'dash', 7: ['fire', 'arrow', 'axe'][extra | 0], 8: 'fall', 9: 'flap',
                   10: 'warn', 11: 'hit', 12: 'hurt', 13: 'mobdie', 14: 'ultcast', 15: 'spin', 16: 'arrow', 17: 'meteor', 18: 'heal', 19: 'door', 20: 'cbuff' }[ty];
    if (ty === 11) return this.play(name, vol * 0.5);
    if (name) this.play(name, vol);
  },

  // ---------- Bloques básicos ----------
  tone(c, t, { f, to, type = 'sine', dur = 0.2, vol = 0.2, attack = 0.005 }) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(c, t, { dur = 0.2, vol = 0.2, type = 'bandpass', f = 1000, to, q = 1, attack = 0.005 }) {
    const len = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(t); s.stop(t + dur + 0.05);
  },
  notes(c, t, list, { type = 'triangle', step = 0.07, dur = 0.25, vol = 0.15 } = {}) {
    list.forEach((f, i) => this.tone(c, t + i * step, { f, type, dur, vol }));
  },

  // ---------- Habilidades ----------
  dash(c, t, v)   { this.noise(c, t, { dur: 0.28, vol: 0.5 * v, f: 500, to: 2600, q: 0.8, attack: 0.03 }); },
  quake(c, t, v)  {
    this.tone(c, t, { f: 110, to: 32, dur: 0.7, vol: 0.32 * v });
    this.noise(c, t, { dur: 0.6, vol: 0.25 * v, type: 'lowpass', f: 600, to: 80, attack: 0.01 });
  },
  shadow(c, t, v) {
    this.tone(c, t, { f: 260, to: 1600, type: 'sine', dur: 0.22, vol: 0.18 * v });
    this.tone(c, t + 0.05, { f: 1200, to: 2400, type: 'triangle', dur: 0.18, vol: 0.08 * v });
  },
  fire(c, t, v)   {
    this.noise(c, t, { dur: 0.45, vol: 0.3 * v, type: 'lowpass', f: 2400, to: 300, attack: 0.02 });
    this.tone(c, t, { f: 220, to: 90, type: 'sawtooth', dur: 0.3, vol: 0.06 * v });
  },
  arrow(c, t, v)  {
    this.tone(c, t, { f: 820, to: 380, type: 'triangle', dur: 0.15, vol: 0.2 * v });
    this.noise(c, t + 0.02, { dur: 0.2, vol: 0.12 * v, f: 3000, to: 1200, q: 2 });
  },
  axe(c, t, v)    {
    this.noise(c, t, { dur: 0.35, vol: 0.7 * v, f: 300, to: 1100, q: 1.5, attack: 0.03 });
    this.tone(c, t, { f: 1250, type: 'square', dur: 0.08, vol: 0.1 * v });
  },
  flap(c, t, v)   { for (let k = 0; k < 3; k++) this.noise(c, t + k * 0.12, { dur: 0.1, vol: 0.25 * v, type: 'lowpass', f: 900, attack: 0.02 }); },
  hit(c, t, v)    {
    this.noise(c, t, { dur: 0.1, vol: 0.4 * v, f: 1400, q: 0.8 });
    this.tone(c, t, { f: 200, to: 70, type: 'square', dur: 0.12, vol: 0.12 * v });
  },
  fall(c, t, v)   {
    this.tone(c, t, { f: 700, to: 90, type: 'triangle', dur: 0.8, vol: 0.2 * v });
    this.noise(c, t + 0.6, { dur: 0.7, vol: 0.22 * v, type: 'highpass', f: 2500, attack: 0.05 }); // chisporroteo de la lava
  },

  // ---------- Definitivas, poción, puertas ----------
  ultcast(c, t, v) { this.notes(c, t, [392, 523, 659, 784], { type: 'sawtooth', step: 0.05, dur: 0.3, vol: 0.08 * v }); },
  spin(c, t, v)    { this.noise(c, t, { dur: 0.25, vol: 0.25 * v, f: 400, to: 1600, q: 1.2, attack: 0.05 }); },
  meteor(c, t, v)  {
    this.tone(c, t, { f: 80, to: 25, dur: 1.0, vol: 0.4 * v });
    this.noise(c, t, { dur: 0.9, vol: 0.4 * v, type: 'lowpass', f: 1200, to: 60, attack: 0.01 });
  },
  cbuff(c, t, v)   {
    this.notes(c, t, [440, 554, 659, 880], { type: 'triangle', step: 0.06, dur: 0.5, vol: 0.12 * v });
    this.tone(c, t, { f: 220, to: 440, type: 'sine', dur: 0.6, vol: 0.12 * v });
  },
  heal(c, t, v)    { this.notes(c, t, [523, 659, 784, 1047], { type: 'sine', step: 0.07, dur: 0.4, vol: 0.12 * v }); },
  door(c, t, v)    { this.tone(c, t, { f: 120, to: 240, type: 'sawtooth', dur: 0.6, vol: 0.1 * v }); this.notes(c, t + 0.3, [523, 784], { step: 0.12, vol: 0.1 * v }); },

  // ---------- Monstruos ----------
  hurt(c, t, v)   {
    this.tone(c, t, { f: 160, to: 60, type: 'sawtooth', dur: 0.22, vol: 0.18 * v });
    this.noise(c, t, { dur: 0.15, vol: 0.25 * v, type: 'lowpass', f: 900 });
  },
  mobdie(c, t, v) {
    this.tone(c, t, { f: 420, to: 70, type: 'triangle', dur: 0.45, vol: 0.18 * v });
    this.noise(c, t + 0.05, { dur: 0.4, vol: 0.15 * v, f: 700, to: 200, q: 0.7 });
  },
  warn(c, t, v)   { for (let k = 0; k < 3; k++) this.tone(c, t + k * 0.3, { f: 300 + k * 120, type: 'square', dur: 0.2, vol: 0.1 * v }); },

  // ---------- Potenciadores ----------
  pickup0(c, t, v) { this.notes(c, t, [880, 1175, 1568, 2093], { step: 0.05, vol: 0.14 * v }); },             // ⚡ velocidad
  pickup1(c, t, v) {                                                                                              // 💪 fuerza
    this.tone(c, t, { f: 90, to: 180, type: 'sawtooth', dur: 0.35, vol: 0.2 * v });
    this.notes(c, t + 0.1, [392, 523, 784], { type: 'square', step: 0.08, vol: 0.12 * v });
  },
  pickup2(c, t, v) { this.notes(c, t, [1047, 1568, 1047, 1568], { type: 'sine', step: 0.06, vol: 0.12 * v }); }, // 🔄 recarga
  pickup3(c, t, v) {                                                                                              // 🛡️ escudo
    this.tone(c, t, { f: 660, type: 'sine', dur: 0.9, vol: 0.14 * v });
    this.tone(c, t, { f: 990, type: 'sine', dur: 0.7, vol: 0.08 * v });
    this.tone(c, t + 0.08, { f: 1320, type: 'triangle', dur: 0.5, vol: 0.05 * v });
  },

  // ---------- Momentos de la partida ----------
  beep(c, t, v)    { this.tone(c, t, { f: 660, type: 'square', dur: 0.15, vol: 0.16 * v }); },
  go(c, t, v)      { this.notes(c, t, [660, 990], { type: 'square', step: 0.09, dur: 0.35, vol: 0.15 * v }); },
  ko(c, t, v)      { this.notes(c, t, [523, 659, 784, 1047], { type: 'square', step: 0.07, dur: 0.3, vol: 0.14 * v }); },
  win(c, t, v)     {
    [[523, 659, 784], [587, 740, 880], [784, 988, 1175]].forEach((ch, i) =>
      ch.forEach(f => this.tone(c, t + i * 0.18, { f, type: 'sawtooth', dur: i === 2 ? 0.9 : 0.2, vol: 0.08 * v, attack: 0.02 })));
  },
  levelup(c, t, v) { this.notes(c, t, [784, 988, 1175, 1568, 1976, 2349], { type: 'triangle', step: 0.06, dur: 0.4, vol: 0.12 * v }); },
};

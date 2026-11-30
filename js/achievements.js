// =====================================================================
//  LOGROS: metas para ir completando. Cada uno da experiencia (y monedas).
//  Con cuenta se guardan en la nube (api/progress.js); como invitado, en este celular.
//  Para agregar uno: sumalo a ACHIEVEMENTS con la estadística que mira.
// =====================================================================

const ACHIEVEMENTS = [
  { id: 'k50',    e: '🗡️', n: 'Primeros pasos',         d: 'Derrotá 50 monstruos',              stat: 'kills',    goal: 50,   xp: 300 },
  { id: 'k500',   e: '⚔️', n: 'Cazador',                d: 'Derrotá 500 monstruos',             stat: 'kills',    goal: 500,  xp: 2000 },
  { id: 'k2000',  e: '💀', n: 'Exterminador',           d: 'Derrotá 2000 monstruos',            stat: 'kills',    goal: 2000, xp: 7000 },
  { id: 'slime',  e: '🟢', n: 'Pesadilla de los slimes', d: 'Derrotá 100 slimes',               stat: 'kill_slime', goal: 100, xp: 500 },
  { id: 'b1',     e: '👑', n: 'Matajefes',              d: 'Derrotá a tu primer jefe',          stat: 'bosses',   goal: 1,    xp: 400 },
  { id: 'b25',    e: '🏆', n: 'Leyenda de los jefes',   d: 'Derrotá 25 jefes',                  stat: 'bosses',   goal: 25,   xp: 5000 },
  { id: 'ev1',    e: '🚨', n: 'Cazador de colosos',     d: 'Derrotá al Coloso Ancestral de un evento', stat: 'events', goal: 1, xp: 1500 },
  { id: 'd1',     e: '🌀', n: 'Explorador',             d: 'Completá una mazmorra',             stat: 'dungeons', goal: 1,    xp: 600 },
  { id: 'dall',   e: '🗝️', n: 'Señor de las mazmorras', d: 'Completá las 10 mazmorras distintas', stat: 'dmask',  goal: 10,   xp: 50000 },
  { id: 'd5',     e: '🔑', n: 'Explorador veterano',     d: 'Completá 5 mazmorras distintas',  stat: 'dmask',    goal: 5,    xp: 8000 },
  { id: 'ruins',  e: '🏚️', n: 'Hasta el fin del mundo', d: 'Llegá a la Ciudad en ruinas (con nivel 26 o más)',       stat: 'ruins',    goal: 1,    xp: 1000 },
  { id: 'q10',    e: '📜', n: 'Mano derecha del Capitán', d: 'Cobrá 10 misiones',               stat: 'quests',   goal: 10,   xp: 1500 },
  { id: 'lv10',   e: '⭐', n: 'Aventurero',             d: 'Llegá a nivel 10',                  stat: 'level',    goal: 10,   xp: 500 },
  { id: 'lv20',   e: '🌟', n: 'Veterano',               d: 'Llegá a nivel 20',                  stat: 'level',    goal: 20,   xp: 2500 },
  { id: 'lv30',   e: '💫', n: 'Héroe',                  d: 'Llegá a nivel 30',                  stat: 'level',    goal: 30,   xp: 10000 },
  { id: 'lv50',   e: '🔥', n: 'Campeón',                d: 'Llegá a nivel 50',                  stat: 'level',    goal: 50,   xp: 30000 },
  { id: 'lv80',   e: '👼', n: 'Semidiós',               d: 'Llegá a nivel 80',                  stat: 'level',    goal: 80,   xp: 80000 },
  { id: 'lv100',  e: '🌌', n: 'Leyenda eterna',         d: 'Llegá a nivel 100',                 stat: 'level',    goal: 100,  xp: 150000 },
  { id: 'far',    e: '🌴', n: 'Tierras lejanas',        d: 'Llegá a la Selva Esmeralda (con nivel 31 o más)',        stat: 'farzone',  goal: 7,    xp: 5000 },
  { id: 'abyss',  e: '🌀', n: 'Al borde del mundo',     d: 'Llegá al Abismo del Caos (con nivel 91 o más)',          stat: 'farzone',  goal: 13,   xp: 40000 },
  { id: 'myth',   e: '🔴', n: 'Mítico',                 d: 'Conseguí un objeto Mítico',         stat: 'maxTier',  goal: 4,    xp: 3000 },
  { id: 'divine', e: '💠', n: 'Divino',                 d: 'Conseguí un objeto Divino',         stat: 'maxTier',  goal: 5,    xp: 20000 },
  { id: 'ances',  e: '✨', n: 'Ancestral',              d: 'Conseguí un objeto Ancestral',      stat: 'maxTier',  goal: 6,    xp: 60000 },
  { id: 'setanc', e: '👑', n: 'Set Ancestral completo', d: 'Equipá las 4 piezas Ancestrales',   stat: 'setTier',  goal: 6,    xp: 100000 },
  { id: 'up7',    e: '✨', n: 'Brillo propio',          d: 'Mejorá un objeto a +7',             stat: 'maxPlus',  goal: 7,    xp: 500 },
  { id: 'up10',   e: '🔆', n: 'Herrero experto',        d: 'Mejorá un objeto a +10',            stat: 'maxPlus',  goal: 10,   xp: 1500 },
  { id: 'up15',   e: '🌈', n: 'Obra maestra',           d: 'Mejorá un objeto a +15',            stat: 'maxPlus',  goal: 15,   xp: 8000 },
  { id: 'w10',    e: '🥇', n: 'Rey de la arena',        d: 'Ganá 10 rondas en la Arena',        stat: 'wins',     goal: 10,   xp: 800 },
  { id: 'ko50',   e: '💥', n: 'Empujador serial',       d: 'Hacé 50 KOs en la Arena',           stat: 'kos',      goal: 50,   xp: 1000 },
  { id: 'party',  e: '👥', n: 'Trabajo en equipo',      d: 'Armá o unite a un grupo',           stat: 'party',    goal: 1,    xp: 200 },
];

const Ach = {
  stats: {}, got: {}, loadedKey: null,
  key() { return 'emp-ach:' + (Account.user ? Account.user.username.toLowerCase() : 'invitado'); },
  // Con cuenta se guardan en la nube (iguales en el celu y en la compu); como invitado, en este celular.
  load() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(this.key()) || '{}'); } catch (_) {}
    this.loadedKey = this.key();
    this.stats = { ...(d.stats || {}) }; this.got = { ...(d.got || {}) };
    const c = Account.user && Account.user.ach;
    if (c) {   // junta lo de la nube con lo que haya en este celular (no se pierde nada)
      for (const k in c.stats || {}) this.stats[k] = Math.max(this.stats[k] || 0, c.stats[k]);
      for (const k in c.got || {}) this.got[k] = this.got[k] || c.got[k];
    }
    this.bump('level', Profile.level, true, true);
    Inventory.checkAch();
    this.save();
  },
  data() { return { stats: this.stats, got: this.got }; },
  save() {
    try { localStorage.setItem(this.key(), JSON.stringify(this.data())); } catch (_) {}
    if (Account.user) { Account.user.ach = this.data(); Account.saveSettings(); }
  },
  // Suma (o guarda el máximo) de una estadística y revisa si se cumplió algún logro
  bump(stat, v = 1, max = false, quiet = false) {
    if (this.loadedKey !== this.key()) return;   // todavía no se cargaron los de esta cuenta
    const old = this.stats[stat] || 0;
    this.stats[stat] = max ? Math.max(old, v) : old + v;
    if (this.stats[stat] === old) return;
    for (const A of ACHIEVEMENTS) {
      if (A.stat !== stat || this.got[A.id] || this.stats[stat] < A.goal) continue;
      this.got[A.id] = Date.now();
      if (quiet) continue;   // al cargar no festejamos lo viejo
      setTimeout(() => {
        UI.toast(`🏅 ¡Logro! ${A.e} ${A.n} · +${A.xp} XP`, 'level'); Sfx.play('win');
        UI.gainXp(A.xp, 'ach');
      }, 600);
    }
    this.save();
  },
  // Mazmorras distintas completadas (se guardan como bits)
  dungeon(i) {
    this.bump('dungeons');
    const mask = (this.stats.dbits || 0) | (1 << i); this.stats.dbits = mask;
    let n = 0; for (let k = 0; k < 16; k++) if (mask & (1 << k)) n++;
    this.bump('dmask', n, true);
  },
  count() { return ACHIEVEMENTS.filter(A => this.got[A.id]).length; },
  open() {
    Panel.open(`🏅 Logros (${this.count()}/${ACHIEVEMENTS.length})`, b => {
      b.append(Panel.el('p', 'inote', 'Cada logro te da experiencia y monedas. ' + (Account.user ? `☁️ Se guardan en la nube con tu cuenta ${Account.user.username}: los ves igual en el celu y en la compu.`
                                                                                      : 'Como invitado se guardan solo en este celular: creá una cuenta para tenerlos en la nube.')));
      for (const A of ACHIEVEMENTS) {
        const done = !!this.got[A.id], have = Math.min(A.goal, this.stats[A.stat] || 0);
        const row = Panel.el('div', 'qrow' + (done ? ' achdone' : ''));
        row.append(Panel.el('b', '', `${done ? '✅' : A.e} ${A.n}`), Panel.el('small', '', `${A.d} · +${A.xp} XP` + (done ? '' : ` · ${have}/${A.goal}`)));
        if (!done) { const bar = Panel.el('div', 'achbar'), f = Panel.el('i'); f.style.width = Math.round(have / A.goal * 100) + '%'; bar.append(f); row.append(bar); }
        b.append(row);
      }
    });
  },
};

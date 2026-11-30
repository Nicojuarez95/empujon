// =====================================================================
//  MUNDO ABIERTO (modo Aventura): zonas, monstruos, jefes y fórmulas.
//  La decoración se genera con una semilla fija: todos ven el mismo mundo
//  sin mandarlo por la red. Para agregar un monstruo o una zona, sumalo acá.
// =====================================================================

const WORLD = {
  R: 8400,                 // radio del mundo (afuera hay lava)
  TOWN_R: 360,             // pueblo: zona segura que cura
  VIEW: 1700,              // distancia a la que te llegan monstruos por la red
  SEED: 20261130,

  ZONES: [
    { id: 'town',    n: 'Pueblo',   e: '🏘️', r0: 0,    r1: 360,  lv: [0, 0],   tex: 'cobble', safe: true },
    { id: 'forest',  n: 'Bosque',   e: '🌲', r0: 360,  r1: 1800, lv: [1, 5],   tex: 'grass',    mobs: ['slime', 'wolf'],          count: 40, boss: 'slimeKing' },
    { id: 'swamp',   n: 'Pantano',  e: '🍄', r0: 1800, r1: 3200, lv: [6, 10],  tex: 'swamp',    mobs: ['spider', 'skeleton'],     count: 40, boss: 'boneLord' },
    { id: 'desert',  n: 'Desierto', e: '🏜️', r0: 3200, r1: 4600, lv: [11, 15], tex: 'sand',     mobs: ['scorpion', 'sandGolem'],  count: 38, boss: 'bigScorpion' },
    { id: 'volcano', n: 'Volcán',   e: '🌋', r0: 4600, r1: 6000, lv: [16, 20], tex: 'volcanic', mobs: ['demon', 'lavaGolem'],     count: 36, boss: 'lavaDragon' },
    { id: 'tundra',  n: 'Tundra helada',   e: '❄️', r0: 6000, r1: 7200, lv: [21, 25], tex: 'snow',  mobs: ['iceWolf', 'yeti', 'iceArcher'],   count: 40, boss: 'frostGiant' },
    { id: 'ruins',   n: 'Ciudad en ruinas', e: '🏚️', r0: 7200, r1: 8400, lv: [26, 30], tex: 'ruins', mobs: ['wraith', 'fallenKnight'],         count: 40, boss: 'fallenKing' },
  ],

  // hp/dmg/xp son multiplicadores sobre la fórmula base por nivel
  MOBS: {
    slime:      { n: 'Slime',              model: 'slime',    color: '#5fd35f', size: 16, hp: 0.8, dmg: 0.6, xp: 0.8, speed: 150, atkCd: 1.2, aggro: 260 },
    wolf:       { n: 'Lobo',               model: 'wolf',     color: '#8d8d8d', size: 18, hp: 1.0, dmg: 1.0, xp: 1.0, speed: 270, atkCd: 1.0, aggro: 340 },
    spider:     { n: 'Araña',              model: 'spider',   color: '#4b3a5a', size: 18, hp: 0.9, dmg: 1.1, xp: 1.0, speed: 250, atkCd: 0.9, aggro: 320 },
    skeleton:   { n: 'Esqueleto arquero',  model: 'skeleton', color: '#e8e2d0', size: 16, hp: 0.8, dmg: 0.9, xp: 1.1, speed: 170, atkCd: 1.8, aggro: 420,
                  ranged: { shot: 3, range: 360, keep: 220 } },
    scorpion:   { n: 'Escorpión',          model: 'scorpion', color: '#c9862f', size: 20, hp: 1.1, dmg: 1.2, xp: 1.1, speed: 230, atkCd: 1.0, aggro: 330 },
    sandGolem:  { n: 'Gólem de arena',     model: 'golem',    color: '#d8b86a', size: 26, hp: 1.8, dmg: 1.4, xp: 1.4, speed: 130, atkCd: 1.6, aggro: 280, mass: 3 },
    demon:      { n: 'Demonio',            model: 'demon',    color: '#c0262d', size: 20, hp: 1.1, dmg: 1.3, xp: 1.3, speed: 250, atkCd: 1.6, aggro: 400,
                  ranged: { shot: 4, range: 330, keep: 200 } },
    lavaGolem:  { n: 'Gólem de lava',      model: 'golem',    color: '#3a2a2a', glow: '#ff5a00', size: 28, hp: 2.0, dmg: 1.6, xp: 1.6, speed: 130, atkCd: 1.6, aggro: 280, mass: 3 },
    iceWolf:    { n: 'Lobo de hielo',      model: 'wolf',     color: '#d8ecff', size: 19, hp: 1.0, dmg: 1.1, xp: 1.1, speed: 285, atkCd: 0.9, aggro: 360 },
    yeti:       { n: 'Yeti',               model: 'golem',    color: '#eef6ff', glow: '#7ad0ff', size: 28, hp: 2.0, dmg: 1.5, xp: 1.5, speed: 150, atkCd: 1.5, aggro: 300, mass: 3 },
    iceArcher:  { n: 'Arquero de hielo',   model: 'skeleton', color: '#9fd3ff', size: 17, hp: 0.9, dmg: 1.0, xp: 1.2, speed: 180, atkCd: 1.6, aggro: 440,
                  ranged: { shot: 5, range: 380, keep: 230 } },
    wraith:     { n: 'Espectro',           model: 'demon',    color: '#6a4c93', glow: '#b48cff', size: 20, hp: 1.1, dmg: 1.4, xp: 1.4, speed: 260, atkCd: 1.5, aggro: 420,
                  ranged: { shot: 4, range: 340, keep: 200 } },
    fallenKnight:{ n: 'Caballero caído',   model: 'golem',    color: '#4a4f5c', glow: '#ffd43b', size: 24, hp: 1.7, dmg: 1.6, xp: 1.6, speed: 200, atkCd: 1.2, aggro: 330, mass: 2.5 },
    // Jefes: uno por zona, nivel fijo, ataques especiales
    slimeKing:  { n: 'Rey Slime',            model: 'slime',    color: '#2fbf6f', size: 50, hp: 0.8, dmg: 0.8, xp: 1, speed: 120, atkCd: 1.4, aggro: 480, boss: true, lv: 6,  mass: 6, slam: true },
    boneLord:   { n: 'Señor de los Huesos',  model: 'skeleton', color: '#f2ecda', size: 42, hp: 0.9, dmg: 0.9, xp: 1, speed: 140, atkCd: 1.2, aggro: 520, boss: true, lv: 11, mass: 6, volley: 3,
                  ranged: { shot: 3, range: 420, keep: 150 } },
    bigScorpion:{ n: 'Escorpión Emperador',  model: 'scorpion', color: '#e0a030', size: 50, hp: 1.0, dmg: 1.0, xp: 1, speed: 170, atkCd: 1.1, aggro: 500, boss: true, lv: 16, mass: 7, slam: true },
    frostGiant: { n: 'Gigante de Escarcha',  model: 'golem',    color: '#bfe0ff', glow: '#4dc3ff', size: 64, hp: 1.1, dmg: 1.0, xp: 1, speed: 140, atkCd: 1.4, aggro: 560, boss: true, lv: 26, mass: 9, slam: true, volley: 3,
                  ranged: { shot: 5, range: 420, keep: 150 } },
    fallenKing: { n: 'Rey Caído',            model: 'skeleton', color: '#2a2a33', glow: '#ffd43b', size: 58, hp: 1.2, dmg: 1.05, xp: 1, speed: 160, atkCd: 1.1, aggro: 580, boss: true, lv: 32, mass: 9, slam: true, volley: 5,
                  ranged: { shot: 4, range: 430, keep: 150 } },
    // Jefe de evento: aparece cada tanto en una zona al azar (nivel según los jugadores)
    colossus:   { n: 'Coloso Ancestral',     model: 'golem',    color: '#7a5cff', glow: '#ff3bff', size: 82, hp: 2.4, dmg: 1.0, xp: 2, speed: 130, atkCd: 1.4, aggro: 650, boss: true, lv: 10, mass: 12, slam: true, volley: 5,
                  ranged: { shot: 4, range: 440, keep: 160 }, event: true },
    lavaDragon: { n: 'Dragón de Lava',       model: 'dragon',   color: '#b3261e', glow: '#ff7a00', size: 60, hp: 1.1, dmg: 1.0, xp: 1, speed: 150, atkCd: 1.3, aggro: 560, boss: true, lv: 22, mass: 8, slam: true, volley: 4,
                  ranged: { shot: 4, range: 420, keep: 160 } },
  },

  // ---------- Fórmulas ----------
  mobHp(T, lv) { return Math.round(T.hp * (20 + 14 * lv) * (T.boss ? 14 : 1)); },
  mobDmg(T, lv) { return T.dmg * (5 + 2.5 * lv) * (T.boss ? 1.8 : 1); },
  mobXp(T, lv) { return Math.round(T.xp * (6 + 4 * lv) * (T.boss ? 10 : 1)); },
  playerMaxHp(lv, gs) { return Math.round((100 + 12 * (lv - 1)) * gs.mass); },
  playerDmg(lv, gs, mult) { return (10 + 3 * (lv - 1)) * gs.knock * mult; },
  // Menos XP si el monstruo es mucho más débil que vos; un poco más si es más fuerte
  xpMult(mobLv, pLv) { return mobLv < pLv - 5 ? 0.2 : Math.max(0.2, Math.min(1.5, 1 + (mobLv - pLv) * 0.1)); },

  zoneIndex(x, y) {
    const d = Math.hypot(x, y);
    for (let i = 0; i < this.ZONES.length; i++) if (d < this.ZONES[i].r1) return i;
    return this.ZONES.length - 1;
  },

  // ---------- Generación con semilla (igual en todos los celulares) ----------
  rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  // Dónde aparece cada monstruo y cada jefe
  spawns() {
    const r = this.rng(this.SEED), out = [];
    this.ZONES.forEach((Z, zi) => {
      if (!Z.mobs) return;
      for (let k = 0; k < Z.count; k++) {
        const a = r() * Math.PI * 2, d = Z.r0 + 90 + r() * (Z.r1 - Z.r0 - 180);
        const type = Z.mobs[Math.floor(r() * Z.mobs.length)];
        out.push({ type, zone: zi, x: Math.cos(a) * d, y: Math.sin(a) * d, lv: Z.lv[0] + Math.floor(r() * (Z.lv[1] - Z.lv[0] + 1)) });
      }
      const a = (zi * 90 + 45) * Math.PI / 180, d = (Z.r0 + Z.r1) / 2;
      out.push({ type: Z.boss, zone: zi, x: Math.cos(a) * d, y: Math.sin(a) * d, lv: this.MOBS[Z.boss].lv, boss: true });
    });
    return out;
  },
  // Decoración: árboles, rocas, cactus, casas...
  decor() {
    const r = this.rng(this.SEED + 1), D = { tree: [], pine: [], dead: [], mush: [], rock: [], cactus: [], lavapool: [], house: [], bones: [], icepine: [], ice: [], pillar: [], rubble: [] };
    const lairs = this.spawns().filter(s => s.boss);   // las guaridas de los jefes quedan despejadas
    const scatter = (list, zi, n, size) => {
      const Z = this.ZONES[zi];
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, d = Z.r0 + 40 + r() * (Z.r1 - Z.r0 - 80), x = Math.cos(a) * d, y = Math.sin(a) * d;
        const s = size[0] + r() * (size[1] - size[0]), rot = r() * Math.PI * 2;
        if (lairs.some(L => Math.hypot(L.x - x, L.y - y) < 240)) continue;
        list.push({ x, y, s, rot });
      }
    };
    scatter(D.tree, 1, 320, [0.8, 1.5]); scatter(D.pine, 1, 240, [0.9, 1.7]); scatter(D.rock, 1, 80, [0.5, 1.1]);
    scatter(D.dead, 2, 240, [0.8, 1.4]); scatter(D.mush, 2, 280, [0.6, 1.8]); scatter(D.rock, 2, 80, [0.6, 1.2]);
    scatter(D.cactus, 3, 280, [0.7, 1.5]); scatter(D.rock, 3, 180, [0.7, 1.8]); scatter(D.bones, 3, 100, [0.8, 1.3]);
    scatter(D.rock, 4, 240, [0.8, 2.2]); scatter(D.lavapool, 4, 100, [0.8, 1.8]); scatter(D.dead, 4, 80, [0.8, 1.2]);
    scatter(D.icepine, 5, 300, [0.9, 1.7]); scatter(D.ice, 5, 160, [0.6, 1.6]);
    scatter(D.pillar, 6, 200, [0.7, 1.4]); scatter(D.rubble, 6, 220, [0.6, 1.5]); scatter(D.dead, 6, 120, [0.8, 1.3]); scatter(D.bones, 6, 80, [0.8, 1.3]);
    for (let k = 0; k < 9; k++) {           // casas del pueblo, en círculo alrededor de la plaza
      const a = k / 9 * Math.PI * 2 + 0.3, d = 230;
      D.house.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.9 + r() * 0.3, rot: -a + Math.PI / 2 });
    }
    return D;
  },
};
WORLD.MOB_IDS = Object.keys(WORLD.MOBS);

// Personajes del pueblo: te acercás y aparece el botón para hablar
WORLD.NPCS = [
  { id: 'shop',    n: 'Mercader',            e: '🛒', x: -85, y: 60,   act: 'Tienda' },
  { id: 'quests',  n: 'Capitán',             e: '📜', x: 85,  y: 60,   act: 'Misiones' },
  { id: 'portal',  n: 'Portal', e: '🌀', x: 0,   y: -105, act: 'Portal: viajar y mazmorras' },
];
WORLD.NPC_RANGE = 90;
// Viaje rápido: el Portal te lleva a la entrada de cada zona (si tenés el nivel)
WORLD.travelSpot = zi => { const Z = WORLD.ZONES[zi], a = (zi * 90 + 225) * Math.PI / 180, d = Z.r0 + 160; return { x: Math.cos(a) * d, y: Math.sin(a) * d }; };
WORLD.inDungeon = x => x > 15000;

// Mazmorras: 3 salas en fila (oleada, élites, jefe), lejos del mundo
const DUNGEON = {
  O: { x: 20000, y: 0 }, ROOM_R: 380, GAP: 1000, ROOMS: 3, CORR: 70,
  LIST: [
    { n: 'Cripta Olvidada',        e: '⚰️', lv: 5,  zone: 2, mobs: ['skeleton', 'spider', 'slime'],     boss: 'boneLord',    bossLv: 9,  floor: '#3d3547' },
    { n: 'Fortaleza del Desierto', e: '🏰', lv: 12, zone: 3, mobs: ['scorpion', 'sandGolem', 'skeleton'], boss: 'bigScorpion', bossLv: 16, floor: '#6b5a3a' },
    { n: 'Abismo de Fuego',        e: '🔥', lv: 18, zone: 4, mobs: ['demon', 'lavaGolem'],               boss: 'lavaDragon',  bossLv: 23, floor: '#3a2224' },
    { n: 'Ciudadela Helada',       e: '🧊', lv: 23, zone: 5, mobs: ['iceWolf', 'yeti', 'iceArcher'],     boss: 'frostGiant',  bossLv: 28, floor: '#5a7590' },
    { n: 'Trono del Rey Caído',    e: '👑', lv: 28, zone: 6, mobs: ['wraith', 'fallenKnight'],           boss: 'fallenKing',  bossLv: 34, floor: '#2a2533' },
  ],
  room(k) { return { x: this.O.x + k * this.GAP, y: this.O.y }; },
  entry() { return { x: this.O.x - this.ROOM_R + 90, y: this.O.y }; },
  // ¿Se puede pisar acá? (salas y pasillos; afuera es el vacío)
  walkable(x, y) {
    for (let k = 0; k < this.ROOMS; k++) { const c = this.room(k); if (Math.hypot(x - c.x, y - c.y) < this.ROOM_R) return true; }
    for (let k = 0; k < this.ROOMS - 1; k++) {
      const a = this.room(k).x + this.ROOM_R - 30, b = this.room(k + 1).x - this.ROOM_R + 30;
      if (x > a && x < b && Math.abs(y - this.O.y) < this.CORR) return true;
    }
    return false;
  },
};

// Misiones del Capitán (se repiten). kill = tipo de monstruo; dungeon = completar una mazmorra.
const QUESTS = [
  { id: 'q1',  n: 'Limpieza de slimes',        lv: 1,  kill: 'slime',       count: 8,  xp: 120 },
  { id: 'q2',  n: 'Aullidos en el bosque',     lv: 3,  kill: 'wolf',        count: 6,  xp: 220 },
  { id: 'q3',  n: '¡Abajo el Rey Slime!',      lv: 5,  kill: 'slimeKing',   count: 1,  xp: 600,  chest: true },
  { id: 'q13', n: 'Explorador de mazmorras',   lv: 5,  dungeon: true,       count: 1,  xp: 900,  chest: true },
  { id: 'q4',  n: 'Telarañas',                 lv: 6,  kill: 'spider',      count: 8,  xp: 420 },
  { id: 'q5',  n: 'Huesos que caminan',        lv: 7,  kill: 'skeleton',    count: 8,  xp: 480 },
  { id: 'q6',  n: 'El Señor de los Huesos',    lv: 10, kill: 'boneLord',    count: 1,  xp: 1300, chest: true },
  { id: 'q7',  n: 'Plaga de escorpiones',      lv: 11, kill: 'scorpion',    count: 10, xp: 800 },
  { id: 'q8',  n: 'Gigantes de arena',         lv: 12, kill: 'sandGolem',   count: 6,  xp: 900 },
  { id: 'q9',  n: 'El Emperador del desierto', lv: 15, kill: 'bigScorpion', count: 1,  xp: 2000, chest: true },
  { id: 'q10', n: 'Cazador de demonios',       lv: 16, kill: 'demon',       count: 10, xp: 1300 },
  { id: 'q11', n: 'Corazón de lava',           lv: 17, kill: 'lavaGolem',   count: 6,  xp: 1400 },
  { id: 'q12', n: '¡Matá al Dragón de Lava!',  lv: 20, kill: 'lavaDragon',  count: 1,  xp: 3500, chest: true },
  { id: 'q14', n: 'Colmillos de escarcha',     lv: 21, kill: 'iceWolf',     count: 10, xp: 2200 },
  { id: 'q15', n: 'La leyenda del Yeti',       lv: 22, kill: 'yeti',        count: 6,  xp: 2500 },
  { id: 'q16', n: 'Flechas congeladas',        lv: 23, kill: 'iceArcher',   count: 8,  xp: 2600 },
  { id: 'q17', n: 'El Gigante de Escarcha',    lv: 25, kill: 'frostGiant',  count: 1,  xp: 6000, chest: true },
  { id: 'q18', n: 'Almas en pena',             lv: 26, kill: 'wraith',      count: 10, xp: 3400 },
  { id: 'q19', n: 'Honor perdido',             lv: 27, kill: 'fallenKnight',count: 8,  xp: 3800 },
  { id: 'q20', n: '¡Abajo el Rey Caído!',      lv: 30, kill: 'fallenKing',  count: 1,  xp: 9000, chest: true },
  { id: 'q21', n: 'Cazador de colosos',        lv: 8,  kill: 'colossus',    count: 1,  xp: 2500, chest: true },
];

// Tienda del Mercader
const SHOP = [
  { id: 'potion',    e: '🧪', n: 'Poción de vida',   d: 'Cura 40% de tu vida. Usala con el botón 🧪 (o la tecla H).', price: 30 },
  { id: 'chest',     e: '🎁', n: 'Cofre misterioso', d: 'Un objeto al azar, con buena suerte.',                     price: 250 },
  { id: 'goldchest', e: '👑', n: 'Cofre dorado',     d: 'Un objeto Raro o mejor, garantizado.',                     price: 900 },
  { id: 'gem',       e: '💎', n: 'Joya del Alma',    d: 'Hace falta una para cada mejora desde +7. También salen de jefes y mazmorras.', price: 1500 },
];

// =====================================================================
//  MUNDO ABIERTO (modo Aventura): zonas, monstruos, jefes y fórmulas.
//  La decoración se genera con una semilla fija: todos ven el mismo mundo
//  sin mandarlo por la red. Para agregar un monstruo o una zona, sumalo acá.
// =====================================================================

const WORLD = {
  R: 16800,                // radio del mundo (afuera hay lava)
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
    // Tierras lejanas (nivel 31 a 100): cada zona es 10 niveles. Lo mejor del juego cae del 81 en adelante.
    { id: 'jungle',   n: 'Selva Esmeralda',      e: '🌴', r0: 8400,  r1: 9600,  lv: [31, 40],  tex: 'jungle',   mobs: ['venomSpider', 'treant', 'jungleCat'],   count: 60, boss: 'serpentQueen' },
    { id: 'canyon',   n: 'Cañón Rojo',           e: '🏜️', r0: 9600,  r1: 10800, lv: [41, 50],  tex: 'canyon',   mobs: ['redScorpion', 'rockOgre', 'raider'],    count: 60, boss: 'rockTitan' },
    { id: 'shadow',   n: 'Bosque Sombrío',       e: '🌑', r0: 10800, r1: 12000, lv: [51, 60],  tex: 'shadow',   mobs: ['shadowWolf', 'darkMage', 'ghoul'],      count: 60, boss: 'lich' },
    { id: 'crystal',  n: 'Valle de Cristal',     e: '💠', r0: 12000, r1: 13200, lv: [61, 70],  tex: 'crystal',  mobs: ['crystalSlime', 'crystalGolem', 'prism'], count: 60, boss: 'crystalDragon' },
    { id: 'obsidian', n: 'Tierras de Obsidiana', e: '🌋', r0: 13200, r1: 14400, lv: [71, 80],  tex: 'obsidian', mobs: ['magmaHound', 'fireDemon', 'obsGolem'],  count: 60, boss: 'magmaLord' },
    { id: 'heaven',   n: 'Reino Celestial',      e: '☁️', r0: 14400, r1: 15600, lv: [81, 90],  tex: 'heaven',   mobs: ['angelKnight', 'skyArcher', 'seraph'],   count: 60, boss: 'fallenArchangel' },
    { id: 'chaos',    n: 'Abismo del Caos',      e: '🌀', r0: 15600, r1: 16800, lv: [91, 100], tex: 'chaos',    mobs: ['chaosDemon', 'voidGolem', 'voidWisp'],  count: 60, boss: 'chaosGod' },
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
    // ---------- Tierras lejanas (31–100) ----------
    venomSpider:  { n: 'Araña venenosa',     model: 'spider',   color: '#2f9e44', glow: '#8cff66', size: 20, hp: 1.0, dmg: 1.2, xp: 1.1, speed: 270, atkCd: 0.9, aggro: 340 },
    treant:       { n: 'Treant',             model: 'golem',    color: '#5c3d1e', glow: '#69db7c', size: 30, hp: 2.1, dmg: 1.5, xp: 1.5, speed: 120, atkCd: 1.6, aggro: 280, mass: 3.5 },
    jungleCat:    { n: 'Pantera',            model: 'wolf',     color: '#1e1e24', glow: '#ffe14d', size: 19, hp: 1.0, dmg: 1.3, xp: 1.2, speed: 310, atkCd: 0.8, aggro: 380 },
    redScorpion:  { n: 'Escorpión carmesí',  model: 'scorpion', color: '#c92a2a', size: 22, hp: 1.2, dmg: 1.3, xp: 1.2, speed: 240, atkCd: 1.0, aggro: 340 },
    rockOgre:     { n: 'Ogro de roca',       model: 'golem',    color: '#9c6644', size: 30, hp: 2.2, dmg: 1.6, xp: 1.6, speed: 140, atkCd: 1.6, aggro: 300, mass: 3.5 },
    raider:       { n: 'Saqueador',          model: 'skeleton', color: '#d9a066', size: 17, hp: 0.9, dmg: 1.1, xp: 1.2, speed: 190, atkCd: 1.5, aggro: 440, ranged: { shot: 3, range: 380, keep: 220 } },
    shadowWolf:   { n: 'Lobo sombrío',       model: 'wolf',     color: '#3b2a52', glow: '#b48cff', size: 20, hp: 1.1, dmg: 1.3, xp: 1.2, speed: 300, atkCd: 0.9, aggro: 380 },
    darkMage:     { n: 'Hechicero oscuro',   model: 'demon',    color: '#2b1d3a', glow: '#da77f2', size: 19, hp: 0.9, dmg: 1.3, xp: 1.3, speed: 200, atkCd: 1.5, aggro: 440, ranged: { shot: 4, range: 370, keep: 220 } },
    ghoul:        { n: 'Necrófago',          model: 'skeleton', color: '#7a8f6a', size: 19, hp: 1.2, dmg: 1.4, xp: 1.3, speed: 230, atkCd: 1.0, aggro: 340 },
    crystalSlime: { n: 'Slime de cristal',   model: 'slime',    color: '#66d9ff', glow: '#b8f2ff', size: 20, hp: 1.1, dmg: 1.1, xp: 1.1, speed: 170, atkCd: 1.1, aggro: 300 },
    crystalGolem: { n: 'Gólem de cristal',   model: 'golem',    color: '#8ce8ff', glow: '#00e5ff', size: 30, hp: 2.3, dmg: 1.6, xp: 1.7, speed: 140, atkCd: 1.6, aggro: 300, mass: 4 },
    prism:        { n: 'Prisma vivo',        model: 'demon',    color: '#c0f0ff', glow: '#ff8cf0', size: 18, hp: 1.0, dmg: 1.4, xp: 1.4, speed: 220, atkCd: 1.4, aggro: 430, ranged: { shot: 5, range: 380, keep: 220 } },
    magmaHound:   { n: 'Sabueso de magma',   model: 'wolf',     color: '#3a1a12', glow: '#ff6a00', size: 21, hp: 1.2, dmg: 1.4, xp: 1.3, speed: 300, atkCd: 0.9, aggro: 380 },
    fireDemon:    { n: 'Demonio ígneo',      model: 'demon',    color: '#8a1010', glow: '#ff3d00', size: 22, hp: 1.2, dmg: 1.5, xp: 1.5, speed: 240, atkCd: 1.4, aggro: 430, ranged: { shot: 4, range: 370, keep: 210 } },
    obsGolem:     { n: 'Gólem de obsidiana', model: 'golem',    color: '#1a1418', glow: '#ff5a00', size: 32, hp: 2.5, dmg: 1.7, xp: 1.8, speed: 140, atkCd: 1.6, aggro: 300, mass: 4.5 },
    angelKnight:  { n: 'Caballero alado',    model: 'golem',    color: '#f8f4e6', glow: '#ffd43b', size: 26, hp: 2.0, dmg: 1.6, xp: 1.7, speed: 220, atkCd: 1.2, aggro: 360, mass: 3 },
    skyArcher:    { n: 'Arquero celestial',  model: 'skeleton', color: '#fff3bf', glow: '#ffd43b', size: 18, hp: 1.0, dmg: 1.4, xp: 1.4, speed: 210, atkCd: 1.3, aggro: 460, ranged: { shot: 1, range: 400, keep: 230 } },
    seraph:       { n: 'Serafín',            model: 'dragon',   color: '#ffffff', glow: '#ffe066', size: 24, hp: 1.4, dmg: 1.5, xp: 1.6, speed: 260, atkCd: 1.2, aggro: 420 },
    chaosDemon:   { n: 'Demonio del caos',   model: 'demon',    color: '#14001f', glow: '#ff00ea', size: 24, hp: 1.4, dmg: 1.7, xp: 1.7, speed: 260, atkCd: 1.3, aggro: 450, ranged: { shot: 4, range: 380, keep: 210 } },
    voidGolem:    { n: 'Gólem del vacío',    model: 'golem',    color: '#0b0b12', glow: '#7a5cff', size: 34, hp: 2.7, dmg: 1.8, xp: 1.9, speed: 150, atkCd: 1.5, aggro: 320, mass: 5 },
    voidWisp:     { n: 'Fuego fatuo',        model: 'slime',    color: '#5a00b3', glow: '#d0a0ff', size: 16, hp: 0.9, dmg: 1.5, xp: 1.4, speed: 330, atkCd: 0.8, aggro: 400 },
    // Jefes de las tierras lejanas
    serpentQueen:    { n: 'Reina Serpiente',     model: 'dragon',   color: '#2b8a3e', glow: '#8cff66', size: 62, hp: 1.2, dmg: 1.05, xp: 1, speed: 160, atkCd: 1.2, aggro: 600, boss: true, lv: 42, mass: 10, slam: true, volley: 4, ranged: { shot: 4, range: 430, keep: 150 } },
    rockTitan:       { n: 'Titán de Roca',       model: 'golem',    color: '#8a5a3c', glow: '#ffa94d', size: 72, hp: 1.3, dmg: 1.05, xp: 1, speed: 130, atkCd: 1.4, aggro: 600, boss: true, lv: 52, mass: 12, slam: true },
    lich:            { n: 'Lich',                model: 'skeleton', color: '#1d1430', glow: '#da77f2', size: 60, hp: 1.25, dmg: 1.1, xp: 1, speed: 150, atkCd: 1.1, aggro: 620, boss: true, lv: 62, mass: 10, slam: true, volley: 6, ranged: { shot: 4, range: 440, keep: 160 } },
    crystalDragon:   { n: 'Dragón de Cristal',   model: 'dragon',   color: '#8ce8ff', glow: '#00e5ff', size: 68, hp: 1.3, dmg: 1.1, xp: 1, speed: 160, atkCd: 1.2, aggro: 620, boss: true, lv: 72, mass: 12, slam: true, volley: 5, ranged: { shot: 5, range: 440, keep: 160 } },
    magmaLord:       { n: 'Señor del Magma',     model: 'demon',    color: '#5a0f0f', glow: '#ff6a00', size: 70, hp: 1.35, dmg: 1.15, xp: 1, speed: 150, atkCd: 1.2, aggro: 620, boss: true, lv: 82, mass: 12, slam: true, volley: 6, ranged: { shot: 4, range: 450, keep: 160 } },
    fallenArchangel: { n: 'Arcángel Caído',      model: 'dragon',   color: '#f8f4e6', glow: '#ffd43b', size: 70, hp: 1.4, dmg: 1.15, xp: 1, speed: 170, atkCd: 1.1, aggro: 640, boss: true, lv: 92, mass: 12, slam: true, volley: 7, ranged: { shot: 1, range: 460, keep: 160 } },
    chaosGod:        { n: 'Dios del Caos',       model: 'dragon',   color: '#14001f', glow: '#ff00ea', size: 86, hp: 1.6, dmg: 1.2, xp: 1, speed: 160, atkCd: 1.1, aggro: 680, boss: true, lv: 105, mass: 15, slam: true, volley: 8, ranged: { shot: 4, range: 470, keep: 170 } },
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
    const r = this.rng(this.SEED + 1), D = { tree: [], pine: [], dead: [], mush: [], rock: [], cactus: [], lavapool: [], house: [], bones: [], icepine: [], ice: [], pillar: [], rubble: [],
               palm: [], redrock: [], shadowtree: [], crystal: [], obsrock: [], cloud: [], chaosspike: [] };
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
    scatter(D.palm, 7, 700, [0.9, 1.7]); scatter(D.tree, 7, 300, [1.2, 2]); scatter(D.mush, 7, 150, [0.8, 1.6]);
    scatter(D.redrock, 8, 700, [0.8, 2.4]); scatter(D.cactus, 8, 200, [0.8, 1.4]); scatter(D.bones, 8, 150, [0.8, 1.3]);
    scatter(D.shadowtree, 9, 800, [0.9, 1.7]); scatter(D.mush, 9, 200, [0.6, 1.4]); scatter(D.bones, 9, 120, [0.8, 1.3]);
    scatter(D.crystal, 10, 700, [0.6, 2]); scatter(D.ice, 10, 200, [0.6, 1.4]);
    scatter(D.obsrock, 11, 600, [0.8, 2.4]); scatter(D.lavapool, 11, 250, [0.8, 1.8]);
    scatter(D.cloud, 12, 600, [0.8, 1.8]); scatter(D.pillar, 12, 250, [0.8, 1.4]);
    scatter(D.chaosspike, 13, 700, [0.7, 2]); scatter(D.obsrock, 13, 250, [0.8, 1.8]);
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
WORLD.inDungeon = x => x > 30000;

// Mazmorras: 3 salas en fila (oleada, élites, jefe), lejos del mundo
const DUNGEON = {
  O: { x: 40000, y: 0 }, ROOM_R: 380, GAP: 1000, ROOMS: 3, CORR: 70,
  LIST: [
    { n: 'Cripta Olvidada',        e: '⚰️', lv: 5,  zone: 2, mobs: ['skeleton', 'spider', 'slime'],     boss: 'boneLord',    bossLv: 9,  floor: '#3d3547' },
    { n: 'Fortaleza del Desierto', e: '🏰', lv: 12, zone: 3, mobs: ['scorpion', 'sandGolem', 'skeleton'], boss: 'bigScorpion', bossLv: 16, floor: '#6b5a3a' },
    { n: 'Abismo de Fuego',        e: '🔥', lv: 18, zone: 4, mobs: ['demon', 'lavaGolem'],               boss: 'lavaDragon',  bossLv: 23, floor: '#3a2224' },
    { n: 'Ciudadela Helada',       e: '🧊', lv: 23, zone: 5, mobs: ['iceWolf', 'yeti', 'iceArcher'],     boss: 'frostGiant',  bossLv: 28, floor: '#5a7590' },
    { n: 'Trono del Rey Caído',    e: '👑', lv: 28, zone: 6, mobs: ['wraith', 'fallenKnight'],           boss: 'fallenKing',  bossLv: 34, floor: '#2a2533' },
    { n: 'Templo de la Serpiente', e: '🐍', lv: 38, zone: 7,  mobs: ['venomSpider', 'treant', 'jungleCat'],  boss: 'serpentQueen',    bossLv: 45,  floor: '#2f4a2a' },
    { n: 'Cripta del Lich',        e: '💀', lv: 58, zone: 9,  mobs: ['shadowWolf', 'darkMage', 'ghoul'],     boss: 'lich',            bossLv: 65,  floor: '#2b2238' },
    { n: 'Forja de Obsidiana',     e: '⚒️', lv: 78, zone: 11, mobs: ['magmaHound', 'fireDemon', 'obsGolem'], boss: 'magmaLord',       bossLv: 85,  floor: '#2a1410' },
    { n: 'Puertas del Cielo',      e: '👼', lv: 86, zone: 12, mobs: ['angelKnight', 'skyArcher', 'seraph'],  boss: 'fallenArchangel', bossLv: 94,  floor: '#c9c3b0' },
    { n: 'Corazón del Caos',       e: '🌌', lv: 95, zone: 13, mobs: ['chaosDemon', 'voidGolem', 'voidWisp'], boss: 'chaosGod',        bossLv: 108, floor: '#1a0f26' },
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
// Misiones de las tierras lejanas (se arman solas: una por monstruo y una por jefe de cada zona)
WORLD.ZONES.slice(7).forEach((Z, k) => {
  Z.mobs.forEach((id, j) => {
    const T = WORLD.MOBS[id], lv = Z.lv[0] + j * 3;
    QUESTS.push({ id: `z${k + 7}m${j}`, n: `Cazá ${T.n.toLowerCase()}s`, lv, kill: id, count: 10, xp: Math.round(WORLD.mobXp(T, lv + 2) * 12) });
  });
  const B = WORLD.MOBS[Z.boss];
  QUESTS.push({ id: `z${k + 7}b`, n: `¡Derrotá al ${B.n}!`, lv: Z.lv[1], kill: Z.boss, count: 1, xp: Math.round(WORLD.mobXp(B, B.lv) * 1.5), chest: true });
});

// Tienda del Mercader
const SHOP = [
  { id: 'potion',    e: '🧪', n: 'Poción de vida',   d: 'Cura 40% de tu vida. Usala con el botón 🧪 (o la tecla H).', price: 30 },
  { id: 'chest',     e: '🎁', n: 'Cofre misterioso', d: 'Un objeto al azar, con buena suerte.',                     price: 250 },
  { id: 'goldchest', e: '👑', n: 'Cofre dorado',     d: 'Un objeto Raro o mejor, garantizado.',                     price: 900 },
  { id: 'gem',       e: '💎', n: 'Joya del Alma',    d: 'Hace falta una para cada mejora desde +7. También salen de jefes y mazmorras.', price: 1500 },
];

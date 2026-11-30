// =====================================================================
//  OBJETOS (tipo MU): tiers, mejoras +0 a +15, botín y estadísticas.
//  Este archivo lo usan el juego (navegador) y el servidor (api/items.js),
//  así las reglas son exactamente las mismas en los dos lados.
// =====================================================================
(function (root) {
  // Nombre de cada tier según el género del objeto: m (el arco), f (la espada), fp (las botas)
  const TIERS = [
    { n: 'Común',      g: { m: 'Común', f: 'Común', fp: 'Comunes' },                color: '#c9c9c9', mult: 1 },
    { n: 'Raro',       g: { m: 'Raro', f: 'Rara', fp: 'Raras' },                     color: '#4dabff', mult: 1.35 },
    { n: 'Épico',      g: { m: 'Épico', f: 'Épica', fp: 'Épicas' },                  color: '#b06bff', mult: 1.75 },
    { n: 'Legendario', g: { m: 'Legendario', f: 'Legendaria', fp: 'Legendarias' },   color: '#ffb02e', mult: 2.25 },
    { n: 'Mítico',     g: { m: 'Mítico', f: 'Mítica', fp: 'Míticas' },               color: '#ff3b6b', mult: 3 },
    // Solo en las tierras lejanas: Divino desde el nivel 61, Ancestral (lo mejor del juego) desde el 81
    { n: 'Divino',     g: { m: 'Divino', f: 'Divina', fp: 'Divinas' },               color: '#00e5ff', mult: 4 },
    { n: 'Ancestral',  g: { m: 'Ancestral', f: 'Ancestral', fp: 'Ancestrales' },     color: '#fff1a8', mult: 5.2 },
  ];
  // Cada tipo de objeto mejora una estadística
  const SLOTS = {
    weapon: { n: 'Arma',     stat: 'knock', base: 0.05, label: 'de empuje', weight: 1,
              bases: [{ n: 'Espada', e: '🗡️', g: 'f' }, { n: 'Báculo', e: '🪄', g: 'm' }, { n: 'Arco', e: '🏹', g: 'm' }, { n: 'Hacha', e: '🪓', g: 'f' }] },
    armor:  { n: 'Armadura', stat: 'mass',  base: 0.05, label: 'de peso', weight: 1,
              bases: [{ n: 'Coraza', e: '🛡️', g: 'f' }, { n: 'Túnica', e: '👘', g: 'f' }, { n: 'Cota de malla', e: '🦺', g: 'f' }] },
    boots:  { n: 'Botas',    stat: 'speed', base: 0.04, label: 'de velocidad', weight: 1,
              bases: [{ n: 'Botas', e: '👢', g: 'fp' }, { n: 'Sandalias', e: '🩴', g: 'fp' }] },
    ring:   { n: 'Anillo',   stat: 'cdr',   base: 0.03, label: 'menos de recarga', weight: 1,
              bases: [{ n: 'Anillo', e: '💍', g: 'm' }, { n: 'Amuleto', e: '📿', g: 'm' }] },
    // Alas: te dejan volar sobre la lava. Cuanto mejor el tier y la mejora, más tiempo y más rápido.
    wings:  { n: 'Alas',     stat: 'fly',   label: 'de vuelo', weight: 0.6,
              bases: [{ n: 'Alas de ángel', e: '🪽', g: 'fp', fly: 1.2, speed: 1.15 },
                      { n: 'Alas de dragón', e: '🐉', g: 'fp', fly: 1.6, speed: 1.1 },
                      { n: 'Alas de hada', e: '🦋', g: 'fp', fly: 1.0, speed: 1.4 }] },
  };
  const SLOT_IDS = Object.keys(SLOTS);
  // Vuelo de unas alas: segundos y multiplicador de velocidad
  function flyStats(it) {
    const B = SLOTS.wings.bases[it.b];
    return { fly: Math.min(3.5, B.fly * (1 + 0.2 * it.t) * (1 + 0.04 * it.p)), flySpeed: B.speed + 0.04 * it.t + 0.01 * it.p };
  }
  const MAX_PLUS = 15, MAX_ITEMS = 40;
  const DROP = [60, 26, 10, 3.5, 0.5, 0.12, 0.02];      // probabilidad base de cada tier (%)
  // Probabilidad de pasar de +p a +p+1. Si falla desde +7, baja un nivel.
  const CHANCE = [100, 100, 100, 100, 100, 100, 60, 50, 45, 40, 35, 30, 25, 20, 15];

  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));
  const bonus = it => SLOTS[it.s].base * TIERS[it.t].mult * (1 + 0.12 * it.p);

  function clean(it, slot) {
    if (!it || !SLOTS[it.s] || (slot && it.s !== slot)) return null;
    return { s: it.s, b: clampI(it.b, 0, SLOTS[it.s].bases.length - 1), t: clampI(it.t, 0, TIERS.length - 1), p: clampI(it.p, 0, MAX_PLUS) };
  }
  // Tira un objeto al azar. luck > 0 sube la chance de tiers altos. cap = tier máximo posible, min = mínimo.
  function roll(luck = 0, rnd = Math.random, cap = 4, min = 0) {
    const ws = SLOT_IDS.map(k => SLOTS[k].weight), wt = ws.reduce((a, b) => a + b, 0);
    let rs = rnd() * wt, si = 0;
    while (si < ws.length - 1 && rs >= ws[si]) { rs -= ws[si]; si++; }
    const s = SLOT_IDS[si];
    const w = DROP.map((x, i) => i > cap || i < min ? 0 : i ? x * (1 + luck * i) : x), tot = w.reduce((a, b) => a + b, 0);
    let r = rnd() * tot, t = 0;
    while (t < w.length - 1 && (r >= w[t] || !w[t])) { r -= w[t]; t++; }
    const p = rnd() < 0.25 ? 1 + Math.floor(rnd() * 3) : 0;
    return { s, b: Math.floor(rnd() * SLOTS[s].bases.length), t, p };
  }
  // Botín de monstruos según la zona (1 a 13). Cuanto más lejos, mejores objetos:
  // hasta Épico en el bosque y el pantano, Mítico desde el volcán, Divino desde el nivel 61 y Ancestral desde el 81.
  function zoneCap(zone) { return zone >= 12 ? 6 : zone >= 10 ? 5 : zone >= 4 ? 4 : zone >= 3 ? 3 : 2; }
  function zoneRoll(zone, boss, rnd = Math.random) {
    const cap = zoneCap(zone), min = zone >= 12 ? (boss ? 4 : 2) : zone >= 10 ? (boss ? 3 : 1) : zone >= 7 ? (boss ? 2 : 1) : 0;
    const it = roll(0.15 * zone + (boss ? 1.5 : 0), rnd, cap, min);
    // Chance extra de lo mejor en las zonas altas (para que entre el nivel 80 y 90 se pueda tener todo Ancestral)
    const r = rnd();
    if (cap >= 6 && r < (boss ? 0.12 : 0.012)) it.t = 6;
    else if (cap >= 5 && r < (boss ? 0.35 : 0.05)) it.t = Math.max(it.t, 5);
    return it;
  }
  const upgradeCost = it => 40 * (it.p + 1) * (it.t + 1);
  const sellValue = it => 15 * (it.t + 1) * (it.p + 1);
  function upgrade(it, rnd = Math.random) {
    const ok = rnd() * 100 < CHANCE[it.p];
    if (ok) it.p++; else if (it.p >= 7) it.p--;
    return ok;
  }
  const name = it => { const B = SLOTS[it.s].bases[it.b]; return `${B.n} ${TIERS[it.t].g[B.g]}` + (it.p ? ` +${it.p}` : ''); };
  const emoji = it => SLOTS[it.s].bases[it.b].e;
  const statText = it => {
    if (it.s === 'wings') { const f = flyStats(it); return `Volás ${f.fly.toFixed(1).replace('.', ',')} s, ${Math.round((f.flySpeed - 1) * 100)}% más rápido`; }
    return `+${Math.round(bonus(it) * 100)}% ${SLOTS[it.s].label}`;
  };
  // Bonos totales de lo equipado (con topes para que no se rompa el juego)
  function gearStats(gear) {
    const out = { knock: 1, mass: 1, speed: 1, cdr: 1, fly: 0, flySpeed: 1 };
    for (const s of SLOT_IDS) {
      const it = gear && gear[s]; if (!it) continue;
      if (s === 'wings') { Object.assign(out, flyStats(it)); continue; }
      const v = bonus(it), st = SLOTS[s].stat;
      if (st === 'cdr') out.cdr = Math.max(0.5, 1 - v); else out[st] = 1 + Math.min(v, 1);
    }
    const sb = setBonus(gear);
    if (sb) { out.knock *= 1 + sb.pct; out.mass *= 1 + sb.pct; out.speed *= 1 + Math.min(0.25, sb.pct / 2); if (sb.pieces === 4) out.cdr = Math.max(0.45, out.cdr * (1 - Math.min(0.2, sb.pct / 2))); }
    return out;
  }
  // Sets: con 3 o 4 piezas (arma, armadura, botas, anillo) del mismo tier o mejor, bonus extra a todo
  const SET_SLOTS = ['weapon', 'armor', 'boots', 'ring'];
  const SET_NAMES = ['', 'Set del Explorador', 'Set del Campeón', 'Set del Dragón', 'Set de los Dioses', 'Set Divino', 'Set Ancestral'];
  function setBonus(gear) {
    const ts = SET_SLOTS.map(s => gear && gear[s] ? gear[s].t : -1).sort((a, b) => b - a);
    const t4 = ts[3], t3 = ts[2];
    if (t4 >= 1) return { tier: t4, pieces: 4, pct: 0.08 * t4, name: SET_NAMES[t4] };
    if (t3 >= 1) return { tier: t3, pieces: 3, pct: 0.04 * t3, name: SET_NAMES[t3] };
    return null;
  }
  // Mejorar a +7 o más pide una 💎 Joya del Alma
  const needsGem = it => it.p >= 6;
  // Nivel de brillo: 0 nada, 1 desde +4, 2 desde +7, 3 desde +10, 4 desde +13
  const glow = p => p >= 13 ? 4 : p >= 10 ? 3 : p >= 7 ? 2 : p >= 4 ? 1 : 0;

  root.ItemsCore = { TIERS, SLOTS, SLOT_IDS, MAX_PLUS, MAX_ITEMS, CHANCE, clampI, bonus, flyStats, clean, roll,
                     upgradeCost, sellValue, upgrade, name, emoji, statText, gearStats, glow, setBonus, needsGem, SET_NAMES, zoneCap, zoneRoll };
})(typeof window !== 'undefined' ? window : globalThis);

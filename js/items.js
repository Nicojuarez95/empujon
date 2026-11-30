// =====================================================================
//  OBJETOS (tipo MU): tiers, mejoras +0 a +15, botín y estadísticas.
//  Este archivo lo usan el juego (navegador) y el servidor (api/items.js),
//  así las reglas son exactamente las mismas en los dos lados.
// =====================================================================
(function (root) {
  const TIERS = [
    { n: 'Común',      color: '#c9c9c9', mult: 1 },
    { n: 'Raro',       color: '#4dabff', mult: 1.35 },
    { n: 'Épico',      color: '#b06bff', mult: 1.75 },
    { n: 'Legendario', color: '#ffb02e', mult: 2.25 },
    { n: 'Mítico',     color: '#ff3b6b', mult: 3 },
  ];
  // Cada tipo de objeto mejora una estadística
  const SLOTS = {
    weapon: { n: 'Arma',     stat: 'knock', base: 0.05, label: 'de empuje',
              bases: [{ n: 'Espada', e: '🗡️' }, { n: 'Báculo', e: '🪄' }, { n: 'Arco', e: '🏹' }, { n: 'Hacha', e: '🪓' }] },
    armor:  { n: 'Armadura', stat: 'mass',  base: 0.05, label: 'de peso',
              bases: [{ n: 'Coraza', e: '🛡️' }, { n: 'Túnica', e: '👘' }, { n: 'Cota', e: '🦺' }] },
    boots:  { n: 'Botas',    stat: 'speed', base: 0.04, label: 'de velocidad',
              bases: [{ n: 'Botas', e: '👢' }, { n: 'Sandalias', e: '🩴' }] },
    ring:   { n: 'Anillo',   stat: 'cdr',   base: 0.03, label: 'menos de recarga',
              bases: [{ n: 'Anillo', e: '💍' }, { n: 'Amuleto', e: '📿' }] },
  };
  const SLOT_IDS = Object.keys(SLOTS);
  const MAX_PLUS = 15, MAX_ITEMS = 40;
  const DROP = [60, 26, 10, 3.5, 0.5];                  // probabilidad de cada tier (%)
  // Probabilidad de pasar de +p a +p+1. Si falla desde +7, baja un nivel.
  const CHANCE = [100, 100, 100, 100, 100, 100, 60, 50, 45, 40, 35, 30, 25, 20, 15];

  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));
  const bonus = it => SLOTS[it.s].base * TIERS[it.t].mult * (1 + 0.12 * it.p);

  function clean(it, slot) {
    if (!it || !SLOTS[it.s] || (slot && it.s !== slot)) return null;
    return { s: it.s, b: clampI(it.b, 0, SLOTS[it.s].bases.length - 1), t: clampI(it.t, 0, TIERS.length - 1), p: clampI(it.p, 0, MAX_PLUS) };
  }
  // Tira un objeto al azar. luck > 0 sube la chance de tiers altos.
  function roll(luck = 0, rnd = Math.random) {
    const s = SLOT_IDS[Math.floor(rnd() * SLOT_IDS.length)];
    const w = DROP.map((x, i) => i ? x * (1 + luck * i) : x), tot = w.reduce((a, b) => a + b, 0);
    let r = rnd() * tot, t = 0;
    while (t < w.length - 1 && r >= w[t]) { r -= w[t]; t++; }
    const p = rnd() < 0.25 ? 1 + Math.floor(rnd() * 3) : 0;
    return { s, b: Math.floor(rnd() * SLOTS[s].bases.length), t, p };
  }
  const upgradeCost = it => 40 * (it.p + 1) * (it.t + 1);
  const sellValue = it => 15 * (it.t + 1) * (it.p + 1);
  function upgrade(it, rnd = Math.random) {
    const ok = rnd() * 100 < CHANCE[it.p];
    if (ok) it.p++; else if (it.p >= 7) it.p--;
    return ok;
  }
  const name = it => `${SLOTS[it.s].bases[it.b].n} ${TIERS[it.t].n}` + (it.p ? ` +${it.p}` : '');
  const emoji = it => SLOTS[it.s].bases[it.b].e;
  const statText = it => `+${Math.round(bonus(it) * 100)}% ${SLOTS[it.s].label}`;
  // Bonos totales de lo equipado (con topes para que no se rompa el juego)
  function gearStats(gear) {
    const out = { knock: 1, mass: 1, speed: 1, cdr: 1 };
    for (const s of SLOT_IDS) {
      const it = gear && gear[s]; if (!it) continue;
      const v = bonus(it), st = SLOTS[s].stat;
      if (st === 'cdr') out.cdr = Math.max(0.6, 1 - v); else out[st] = 1 + Math.min(v, 0.6);
    }
    return out;
  }
  // Nivel de brillo: 0 nada, 1 desde +4, 2 desde +7, 3 desde +10, 4 desde +13
  const glow = p => p >= 13 ? 4 : p >= 10 ? 3 : p >= 7 ? 2 : p >= 4 ? 1 : 0;

  root.ItemsCore = { TIERS, SLOTS, SLOT_IDS, MAX_PLUS, MAX_ITEMS, CHANCE, clampI, bonus, clean, roll,
                     upgradeCost, sellValue, upgrade, name, emoji, statText, gearStats, glow };
})(typeof window !== 'undefined' ? window : globalThis);

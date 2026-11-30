// POST /api/items { action, id?, won?, kos? }
//   loot    → botín al terminar una ronda (el servidor tira el dado)
//   equip / unequip / upgrade / sell → manejar el inventario
import { route, readBody, ensureSchema, sql, tx, userIdFrom, loadItems, clampInt, weekId, lastWeekTop, HttpError } from './_lib.js';
import '../js/items.js';
const IC = globalThis.ItemsCore;
const LOOT_COOLDOWN = 35; // segundos mínimos entre botines (una ronda dura más que eso)

export default route(['POST'], async req => {
  const pid = await userIdFrom(req);
  const b = readBody(req);
  await ensureSchema();
  const out = {};

  if (b.action === 'loot') {
    const kos = clampInt(b.kos, 0, 7), won = !!b.won;
    const ok = await sql`update empujon_players set last_loot = now()
      where id = ${pid} and (last_loot is null or last_loot < now() - make_interval(secs => ${LOOT_COOLDOWN}))
      returning id`;
    if (!ok.length) out.reason = 'cooldown';
    else if (Math.random() < (won ? 1 : Math.min(0.9, 0.45 + 0.15 * kos))) {
      const it = IC.roll((won ? 0.6 : 0) + 0.2 * kos);
      const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
      if (n >= IC.MAX_ITEMS) {          // inventario lleno: se vende solo
        out.soldFull = IC.sellValue(it);
        await sql`update empujon_players set gold = gold + ${out.soldFull} where id = ${pid}`;
      } else {
        const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`;
        it.id = Number(row.id);
      }
      out.item = it;
    }
  } else if (b.action === 'pveloot') {
    // Botín de monstruos (modo Aventura). Límite: uno cada 12 s, y de jefe uno cada 80 s.
    const zone = clampInt(b.zone, 1, 13), boss = !!b.boss;
    const ok = boss
      ? await sql`update empujon_players set last_boss = now() where id = ${pid} and (last_boss is null or last_boss < now() - interval '80 seconds') returning id`
      : await sql`update empujon_players set last_pve = now() where id = ${pid} and (last_pve is null or last_pve < now() - interval '12 seconds') returning id`;
    if (!ok.length) out.reason = 'cooldown';
    else {
      // El servidor revisa que la zona corresponda al nivel del jugador (no podés pedir botín de una zona que no alcanzás)
      const [me] = await sql`select xp from empujon_players where id = ${pid}`;
      const it = IC.zoneRoll(Math.min(zone, maxZoneFor(me ? me.xp : 0)), boss);
      const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
      if (n >= IC.MAX_ITEMS) { out.soldFull = IC.sellValue(it); await sql`update empujon_players set gold = gold + ${out.soldFull} where id = ${pid}`; }
      else { const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`; it.id = Number(row.id); }
      out.item = it;
      // Los jefes a veces sueltan una 💎 Joya del Alma
      if (boss && Math.random() < 0.4) { await sql`update empujon_players set gems = least(gems + 1, 999) where id = ${pid}`; out.gemDrop = 1; }
    }
  } else if (b.action === 'dungeongem') {
    // Recompensa por completar una mazmorra: joyas (una vez cada 2 minutos)
    const n = 1 + clampInt(b.d, 0, 4) >= 3 ? 3 : 2;
    const ok = await sql`update empujon_players set last_dgem = now(), gems = least(gems + ${n}, 999)
      where id = ${pid} and (last_dgem is null or last_dgem < now() - interval '2 minutes') returning id`;
    out.gemDrop = ok.length ? n : 0;
  } else if (b.action === 'weeklyprize') {
    // Premio para el top 3 de la semana pasada: cofre dorado, 3 joyas y 500 monedas (una vez)
    const w = weekId() - 1, top = await lastWeekTop(w);
    const pos = top.findIndex(r => Number(r.id) === pid);
    if (pos < 0) throw new HttpError(400, 'No quedaste en el top 3 de la semana pasada');
    const ok = await sql`update empujon_players set prize_week = ${w}, gems = least(gems + 3, 999), gold = gold + 500
      where id = ${pid} and prize_week < ${w} returning id`;
    if (!ok.length) throw new HttpError(400, 'Ya cobraste el premio de esta semana');
    const it = IC.roll(2.5); it.t = Math.max(2, it.t);
    const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
    if (n < IC.MAX_ITEMS) { const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`; it.id = Number(row.id); }
    out.item = it; out.place = pos + 1;
  } else if (b.action === 'list') {
    // solo devuelve el inventario (ver abajo)
  } else if (b.action === 'buy') {
    // Tienda del Mercader (precios iguales a SHOP en js/world.js)
    const PRICES = { potion: 30, chest: 250, goldchest: 900, gem: 1500 }, price = PRICES[b.what];
    if (!price) throw new HttpError(400, 'Eso no se vende');
    if (b.what === 'potion') {
      const ok = await sql`update empujon_players set gold = gold - ${price}, potions = potions + 1 where id = ${pid} and gold >= ${price} and potions < 20 returning id`;
      if (!ok.length) throw new HttpError(400, 'No te alcanza (o ya tenés 20 pociones)');
    } else if (b.what === 'gem') {
      const ok = await sql`update empujon_players set gold = gold - ${price}, gems = gems + 1 where id = ${pid} and gold >= ${price} and gems < 999 returning id`;
      if (!ok.length) throw new HttpError(400, 'No te alcanzan las monedas');
    } else {
      const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
      if (n >= IC.MAX_ITEMS) throw new HttpError(400, 'Tenés el inventario lleno');
      const ok = await sql`update empujon_players set gold = gold - ${price} where id = ${pid} and gold >= ${price} returning id`;
      if (!ok.length) throw new HttpError(400, 'No te alcanzan las monedas');
      const it = IC.roll(b.what === 'goldchest' ? 2 : 0.6); if (b.what === 'goldchest') it.t = Math.max(1, it.t);
      const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`;
      out.item = { ...it, id: Number(row.id) };
    }
  } else if (b.action === 'usepotion') {
    const ok = await sql`update empujon_players set potions = potions - 1 where id = ${pid} and potions > 0 returning id`;
    if (!ok.length) throw new HttpError(400, 'No tenés pociones');
  } else if (b.action === 'questchest') {
    // Cofre de misión de jefe/mazmorra: uno cada 3 minutos (mejor cuanto más alta la misión)
    const qlv = clampInt(b.lv, 1, 100);
    const ok = await sql`update empujon_players set last_quest = now() where id = ${pid} and (last_quest is null or last_quest < now() - interval '3 minutes') returning id`;
    if (!ok.length) out.reason = 'cooldown';
    else {
      const [me] = await sql`select xp from empujon_players where id = ${pid}`;
      const z = Math.min(maxZoneFor(me ? me.xp : 0), qlv >= 81 ? 12 : qlv >= 61 ? 10 : qlv >= 31 ? 7 : 4);
      const it = z >= 7 ? IC.zoneRoll(z, true) : IC.roll(1.2);
      const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
      if (n >= IC.MAX_ITEMS) { out.soldFull = IC.sellValue(it); await sql`update empujon_players set gold = gold + ${out.soldFull} where id = ${pid}`; }
      else { const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`; it.id = Number(row.id); }
      out.item = it;
    }
  } else if (b.action === 'tradeoffer') {
    // Comercio, paso 1: el que propone deja registrada la oferta (qué da y qué pide)
    const ids = a => (Array.isArray(a) ? a : []).slice(0, 10).map(x => clampInt(x, 1, Number.MAX_SAFE_INTEGER));
    const [to] = await sql`select id from empujon_players where lower(username) = lower(${String(b.to || '')})`;
    if (!to || Number(to.id) === pid) throw new HttpError(400, 'No encontré a ese jugador');
    const give = ids(b.giveIds), get = ids(b.getIds), giveGold = clampInt(b.giveGold, 0, 1e7), getGold = clampInt(b.getGold, 0, 1e7);
    await checkOwns(pid, give, giveGold);
    const [row] = await sql`insert into empujon_trades (from_id, to_id, give_ids, give_gold, get_ids, get_gold)
      values (${pid}, ${to.id}, ${give}::bigint[], ${giveGold}, ${get}::bigint[], ${getGold}) returning id`;
    out.tradeId = Number(row.id);
  } else if (b.action === 'tradeaccept') {
    // Comercio, paso 2: el otro acepta y el servidor intercambia todo de una vez
    const [t] = await sql`select * from empujon_trades where id = ${clampInt(b.id, 1, Number.MAX_SAFE_INTEGER)} and to_id = ${pid} and created_at > now() - interval '3 minutes'`;
    if (!t) throw new HttpError(400, 'La oferta ya no existe');
    const from = Number(t.from_id), give = t.give_ids.map(Number), get = t.get_ids.map(Number);
    await checkOwns(from, give, t.give_gold);
    await checkOwns(pid, get, t.get_gold);
    const [{ n: nf }] = await sql`select count(*)::int as n from empujon_items where player_id = ${from}`;
    const [{ n: nt }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
    if (nf - give.length + get.length > IC.MAX_ITEMS || nt - get.length + give.length > IC.MAX_ITEMS) throw new HttpError(400, 'A alguien no le entra en el inventario');
    await tx([
      sql`update empujon_items set player_id = ${pid}, equipped = false where id = any(${give}::bigint[])`,
      sql`update empujon_items set player_id = ${from}, equipped = false where id = any(${get}::bigint[])`,
      sql`update empujon_players set gold = gold - ${t.give_gold} + ${t.get_gold} where id = ${from}`,
      sql`update empujon_players set gold = gold - ${t.get_gold} + ${t.give_gold} where id = ${pid}`,
      sql`delete from empujon_trades where id = ${t.id}`,
    ]);
    out.traded = true;
  } else if (b.action === 'starter') {
    // Regalo único: quien ya era nivel 3+ (cuando las alas eran por nivel) recibe Alas de ángel Comunes
    const ok = await sql`update empujon_players set starter_wings = true
      where id = ${pid} and starter_wings = false and xp >= 300
        and not exists (select 1 from empujon_items where player_id = ${pid} and slot = 'wings')
      returning id`;
    if (ok.length) {
      await sql`insert into empujon_items (player_id, slot, base, tier, plus, equipped) values (${pid}, 'wings', 0, 0, 0, true)`;
      out.item = { s: 'wings', b: 0, t: 0, p: 0 };
    }
  } else {
    const id = clampInt(b.id, 1, Number.MAX_SAFE_INTEGER);
    const [row] = await sql`select id, slot, base, tier, plus, equipped from empujon_items where id = ${id} and player_id = ${pid}`;
    if (!row) throw new HttpError(404, 'Ese objeto no existe');
    const it = { s: row.slot, b: row.base, t: row.tier, p: row.plus };
    if (b.action === 'equip') {
      await sql`update empujon_items set equipped = false where player_id = ${pid} and slot = ${row.slot}`;
      await sql`update empujon_items set equipped = true where id = ${id}`;
    } else if (b.action === 'unequip') {
      await sql`update empujon_items set equipped = false where id = ${id}`;
    } else if (b.action === 'upgrade') {
      if (it.p >= IC.MAX_PLUS) throw new HttpError(400, 'Ya está al máximo (+15)');
      const cost = IC.upgradeCost(it), gem = IC.needsGem(it) ? 1 : 0;
      const paid = await sql`update empujon_players set gold = gold - ${cost}, gems = gems - ${gem} where id = ${pid} and gold >= ${cost} and gems >= ${gem} returning gold`;
      if (!paid.length) throw new HttpError(400, gem ? 'Necesitás monedas y una 💎 Joya del Alma' : 'No te alcanzan las monedas');
      out.success = IC.upgrade(it);
      await sql`update empujon_items set plus = ${it.p} where id = ${id}`;
      out.item = { ...it, id };
    } else if (b.action === 'sell') {
      if (row.equipped) throw new HttpError(400, 'Quitátelo antes de venderlo');
      await sql`delete from empujon_items where id = ${id}`;
      await sql`update empujon_players set gold = gold + ${IC.sellValue(it)} where id = ${pid}`;
    } else throw new HttpError(400, 'Acción desconocida');
  }
  const [p] = await sql`select gold, potions, gems from empujon_players where id = ${pid}`;
  return { ...out, gold: p.gold, potions: p.potions, gems: p.gems, items: await loadItems(pid) };
});

// Zona más lejana que corresponde al nivel del jugador (para no dar botín de zonas que no alcanza)
function maxZoneFor(xp) {
  const lv = globalThis.levelFromXpApi(xp);
  let z = 1; for (const [min, zone] of [[6, 2], [11, 3], [16, 4], [21, 5], [26, 6], [31, 7], [41, 8], [51, 9], [61, 10], [71, 11], [81, 12], [91, 13]]) if (lv >= min - 2) z = zone;
  return z;
}
globalThis.levelFromXpApi = xp => {
  const need = l => Math.round(50 * l * (l - 1) * (1 + Math.max(0, l - 30) / 35));   // igual que xpForLevel en js/config.js
  let l = 1; while (l < 100 && xp >= need(l + 1)) l++; return l;
};
// ¿El jugador tiene esos objetos (sin equipar) y esas monedas?
async function checkOwns(pid, ids, gold) {
  if (ids.length) {
    const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid} and equipped = false and id = any(${ids}::bigint[])`;
    if (n !== new Set(ids).size) throw new HttpError(400, 'Algún objeto ya no está disponible (¿lo equiparon o vendieron?)');
  }
  if (gold) {
    const [{ g }] = await sql`select gold as g from empujon_players where id = ${pid}`;
    if (g < gold) throw new HttpError(400, 'No alcanzan las monedas para el intercambio');
  }
}

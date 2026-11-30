// POST /api/items { action, id?, won?, kos? }
//   loot    → botín al terminar una ronda (el servidor tira el dado)
//   equip / unequip / upgrade / sell → manejar el inventario
import { route, readBody, ensureSchema, sql, userIdFrom, loadItems, clampInt, HttpError } from './_lib.js';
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
    const zone = clampInt(b.zone, 1, 4), boss = !!b.boss;
    const ok = boss
      ? await sql`update empujon_players set last_boss = now() where id = ${pid} and (last_boss is null or last_boss < now() - interval '80 seconds') returning id`
      : await sql`update empujon_players set last_pve = now() where id = ${pid} and (last_pve is null or last_pve < now() - interval '12 seconds') returning id`;
    if (!ok.length) out.reason = 'cooldown';
    else {
      const it = IC.roll(0.15 * zone + (boss ? 1.5 : 0));
      const [{ n }] = await sql`select count(*)::int as n from empujon_items where player_id = ${pid}`;
      if (n >= IC.MAX_ITEMS) { out.soldFull = IC.sellValue(it); await sql`update empujon_players set gold = gold + ${out.soldFull} where id = ${pid}`; }
      else { const [row] = await sql`insert into empujon_items (player_id, slot, base, tier, plus) values (${pid}, ${it.s}, ${it.b}, ${it.t}, ${it.p}) returning id`; it.id = Number(row.id); }
      out.item = it;
    }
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
      const cost = IC.upgradeCost(it);
      const paid = await sql`update empujon_players set gold = gold - ${cost} where id = ${pid} and gold >= ${cost} returning gold`;
      if (!paid.length) throw new HttpError(400, 'No te alcanzan las monedas');
      out.success = IC.upgrade(it);
      await sql`update empujon_items set plus = ${it.p} where id = ${id}`;
      out.item = { ...it, id };
    } else if (b.action === 'sell') {
      if (row.equipped) throw new HttpError(400, 'Quitátelo antes de venderlo');
      await sql`delete from empujon_items where id = ${id}`;
      await sql`update empujon_players set gold = gold + ${IC.sellValue(it)} where id = ${pid}`;
    } else throw new HttpError(400, 'Acción desconocida');
  }
  const [p] = await sql`select gold from empujon_players where id = ${pid}`;
  return { ...out, gold: p.gold, items: await loadItems(pid) };
});

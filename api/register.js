// POST /api/register { username, password, xp?, cls?, eq? } → crea la cuenta
import bcrypt from 'bcryptjs';
import { route, readBody, ensureSchema, sql, makeToken, publicProfile, loadItems, cleanEq, clampInt, newRecoveryCode, cleanAch, cleanQuests, HttpError } from './_lib.js';
import '../js/items.js';
const IC = globalThis.ItemsCore;

const MAX_IMPORT_XP = 20000; // progreso de invitado que se puede traer al crear la cuenta

export default route(['POST'], async req => {
  const b = readBody(req);
  const username = String(b.username || '').trim();
  const password = String(b.password || '');
  if (!/^[A-Za-z0-9_]{3,12}$/.test(username)) throw new HttpError(400, 'El usuario tiene que tener de 3 a 12 letras, números o _');
  if (password.length < 6 || password.length > 72) throw new HttpError(400, 'La contraseña tiene que tener al menos 6 caracteres');
  await ensureSchema();
  const hash = await bcrypt.hash(password, 10);
  const rows = await sql`
    insert into empujon_players (username, pass_hash, xp, cls, eq)
    values (${username}, ${hash}, ${clampInt(b.xp, 0, MAX_IMPORT_XP)}, ${clampInt(b.cls, 0, 20)}, ${JSON.stringify(cleanEq(b.eq))}::jsonb)
    on conflict do nothing
    returning *`;
  if (!rows.length) throw new HttpError(409, 'Ese usuario ya existe, elegí otro');
  const id = rows[0].id;
  // Se trae los objetos y monedas que tenía como invitado
  const gold = clampInt(b.gold, 0, 5000);
  if (gold) await sql`update empujon_players set gold = ${gold} where id = ${id}`;
  // Logros y misiones que tenía como invitado
  const ach = cleanAch(b.ach), quests = cleanQuests(b.quests);
  await sql`update empujon_players set ach = ${JSON.stringify(ach)}::jsonb, quests = ${JSON.stringify(quests)}::jsonb where id = ${id}`;
  const gems = clampInt(b.gems, 0, 20);
  if (gems) await sql`update empujon_players set gems = ${gems} where id = ${id}`;
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, IC.MAX_ITEMS);
  const worn = new Set();
  for (const raw of items) {
    const it = IC.clean(raw); if (!it) continue;
    const e = !!raw.e && !worn.has(it.s); if (e) worn.add(it.s);
    await sql`insert into empujon_items (player_id, slot, base, tier, plus, equipped) values (${id}, ${it.s}, ${it.b}, ${it.t}, ${it.p}, ${e})`;
  }
  // Código de recuperación: se muestra una sola vez; sirve para poner otra contraseña si te la olvidás
  const recovery = newRecoveryCode();
  await sql`update empujon_players set recovery_hash = ${await bcrypt.hash(recovery, 10)} where id = ${id}`;
  return { token: await makeToken(id), profile: { ...publicProfile(rows[0]), gold, gems, ach, quests, hasRecovery: true }, items: await loadItems(id), recovery };
});

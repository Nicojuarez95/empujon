// POST /api/login { username, password } → entra a la cuenta
import bcrypt from 'bcryptjs';
import { route, readBody, ensureSchema, sql, makeToken, publicProfile, loadItems, HttpError } from './_lib.js';

export default route(['POST'], async req => {
  const b = readBody(req);
  const username = String(b.username || '').trim();
  const password = String(b.password || '');
  await ensureSchema();
  const rows = await sql`select * from empujon_players where lower(username) = lower(${username})`;
  const ok = rows.length && await bcrypt.compare(password, rows[0].pass_hash);
  if (!ok) throw new HttpError(401, 'Usuario o contraseña incorrectos');
  return { token: await makeToken(rows[0].id), profile: publicProfile(rows[0]), items: await loadItems(rows[0].id) };
});

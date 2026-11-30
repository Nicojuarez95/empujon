// GET /api/me → perfil de la cuenta con la que entraste
import { route, ensureSchema, sql, userIdFrom, publicProfile, loadItems, HttpError } from './_lib.js';

export default route(['GET'], async req => {
  const id = await userIdFrom(req);
  await ensureSchema();
  const rows = await sql`select * from empujon_players where id = ${id}`;
  if (!rows.length) throw new HttpError(401, 'La cuenta no existe');
  return { profile: publicProfile(rows[0]), items: await loadItems(id) };
});

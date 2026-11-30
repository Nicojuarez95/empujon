// POST /api/progress { xp, wins, kos, games, cls, eq } → suma lo ganado y guarda clase/equipo
// Los valores son lo ganado desde el último guardado; se limitan para evitar trampas groseras.
import { route, readBody, ensureSchema, sql, userIdFrom, publicProfile, cleanEq, clampInt, weekId, HttpError } from './_lib.js';

export default route(['POST'], async req => {
  const id = await userIdFrom(req);
  const b = readBody(req);
  await ensureSchema();
  const w = weekId(), x = clampInt(b.xp, 0, 5000);
  const rows = await sql`
    update empujon_players set
      prev_week_id = case when week_id = ${w} then prev_week_id else week_id end,
      prev_week_xp = case when week_id = ${w} then prev_week_xp else week_xp end,
      week_xp = case when week_id = ${w} then week_xp + ${x} else ${x} end,
      week_id = ${w},
      xp = xp + ${clampInt(b.xp, 0, 5000)},
      gold = gold + ${Math.floor(clampInt(b.xp, 0, 5000) / 2)},
      wins = wins + ${clampInt(b.wins, 0, 5)},
      kos = kos + ${clampInt(b.kos, 0, 30)},
      games = games + ${clampInt(b.games, 0, 5)},
      cls = ${clampInt(b.cls, 0, 20)},
      eq = ${JSON.stringify(cleanEq(b.eq))}::jsonb,
      updated_at = now()
    where id = ${id}
    returning *`;
  if (!rows.length) throw new HttpError(401, 'La cuenta no existe');
  return { profile: publicProfile(rows[0]) };
});

// GET /api/ranking → los 20 jugadores con más experiencia
// GET /api/ranking?week=1 → los 20 con más experiencia esta semana, y el top 3 de la semana pasada
import { route, ensureSchema, sql, weekId, lastWeekTop } from './_lib.js';

export default route(['GET'], async (req, res) => {
  await ensureSchema();
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
  const week = String(req.url || '').includes('week=1') || (req.query && req.query.week);
  if (week) {
    const w = weekId();
    const rows = await sql`select username, xp, week_xp from empujon_players where week_id = ${w} and week_xp > 0
                           order by week_xp desc, id asc limit 20`;
    const last = await lastWeekTop(w - 1);
    // segundos que faltan para que termine la semana
    const ends = Math.round(((w + 1) * 7 * 86400 + 4 * 86400 + 3 * 3600) - Date.now() / 1000);
    return { top: rows, last: last.map(r => ({ username: r.username, pts: r.pts })), ends };
  }
  const rows = await sql`
    select username, xp, wins, kos, games from empujon_players
    order by xp desc, wins desc, id asc limit 20`;
  return { top: rows };
});

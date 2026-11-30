// GET /api/ranking → los 20 jugadores con más experiencia
import { route, ensureSchema, sql } from './_lib.js';

export default route(['GET'], async (req, res) => {
  await ensureSchema();
  const rows = await sql`
    select username, xp, wins, kos, games from empujon_players
    order by xp desc, wins desc, id asc limit 20`;
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
  return { top: rows };
});

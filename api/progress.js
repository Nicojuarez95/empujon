// POST /api/progress { xp, wins, kos, games, cls, eq } → suma lo ganado y guarda clase/equipo
// Los valores son lo ganado desde el último guardado; se limitan para evitar trampas groseras.
import { route, readBody, ensureSchema, sql, userIdFrom, publicProfile, cleanEq, clampInt, weekId, cleanAch, cleanQuests, HttpError } from './_lib.js';

export default route(['POST'], async req => {
  const id = await userIdFrom(req);
  const b = readBody(req);
  await ensureSchema();
  const w = weekId(), x = clampInt(b.xp, 0, 60000);
  // Logros: se juntan con lo que ya hay en la nube (si jugás en dos dispositivos no se pierde nada)
  let ach = null, quests = null;
  if (b.ach || b.quests) {
    const [cur] = await sql`select ach, quests from empujon_players where id = ${id}`;
    if (!cur) throw new HttpError(401, 'La cuenta no existe');
    if (b.ach) {
      const a = cleanAch(b.ach), c = cleanAch(cur.ach);
      for (const k in c.stats) a.stats[k] = Math.max(a.stats[k] || 0, c.stats[k]);
      for (const k in c.got) a.got[k] = a.got[k] || c.got[k];
      ach = a;
    }
    if (b.quests) {
      const q = cleanQuests(b.quests), c = cleanQuests(cur.quests);
      for (const k in c.done) q.done[k] = Math.max(q.done[k] || 0, c.done[k]);   // las cobradas nunca bajan
      quests = q;
    }
  }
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
      ach = case when ${!!ach} then ${JSON.stringify(ach || {})}::jsonb else ach end,
      quests = case when ${!!quests} then ${JSON.stringify(quests || {})}::jsonb else quests end,
      updated_at = now()
    where id = ${id}
    returning *`;
  if (!rows.length) throw new HttpError(401, 'La cuenta no existe');
  return { profile: publicProfile(rows[0]) };
});

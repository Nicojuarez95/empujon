// =====================================================================
//  Utilidades compartidas de la API (funciones de Vercel).
//  Los archivos que empiezan con "_" no son rutas públicas.
// =====================================================================
import { neon } from '@neondatabase/serverless';
import { SignJWT, jwtVerify } from 'jose';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------- Base de datos (Neon) ----------
let _sql = null, ready = null;
export function setSqlForTests(fn) { _sql = fn; ready = null; }
// Varias consultas juntas: todas o ninguna (transacción de Neon). En pruebas locales, una tras otra.
export async function tx(queries) {
  if (_sql && _sql.transaction) return _sql.transaction(queries);
  const out = []; for (const q of queries) out.push(await q); return out;
}
export function sql(strings, ...values) {
  if (!_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new HttpError(503, 'La base de datos todavía no está configurada');
    _sql = neon(url);
  }
  return _sql(strings, ...values);
}
// Crea la tabla la primera vez que se usa (no hace falta correr migraciones a mano)
export async function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`create table if not exists empujon_players (
        id bigserial primary key,
        username text not null,
        pass_hash text not null,
        xp integer not null default 0,
        wins integer not null default 0,
        kos integer not null default 0,
        games integer not null default 0,
        cls smallint not null default 0,
        eq jsonb not null default '{}'::jsonb,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )`;
      await sql`create unique index if not exists empujon_players_username on empujon_players (lower(username))`;
      await sql`create index if not exists empujon_players_xp on empujon_players (xp desc)`;
      // Objetos e inventario
      await sql`alter table empujon_players add column if not exists gold integer not null default 0`;
      await sql`alter table empujon_players add column if not exists last_loot timestamptz`;
      await sql`create table if not exists empujon_items (
        id bigserial primary key,
        player_id bigint not null references empujon_players(id) on delete cascade,
        slot text not null,
        base smallint not null,
        tier smallint not null,
        plus smallint not null default 0,
        equipped boolean not null default false,
        created_at timestamptz not null default now()
      )`;
      await sql`create index if not exists empujon_items_player on empujon_items (player_id)`;
      await sql`alter table empujon_players add column if not exists starter_wings boolean not null default false`;
      await sql`alter table empujon_players add column if not exists last_pve timestamptz`;
      await sql`alter table empujon_players add column if not exists last_boss timestamptz`;
      // Tienda, misiones y comercio
      await sql`alter table empujon_players add column if not exists potions integer not null default 0`;
      await sql`alter table empujon_players add column if not exists last_quest timestamptz`;
      // Joyas, recuperación de cuenta y ranking semanal
      await sql`alter table empujon_players add column if not exists gems integer not null default 0`;
      await sql`alter table empujon_players add column if not exists last_dgem timestamptz`;
      await sql`alter table empujon_players add column if not exists recovery_hash text`;
      await sql`alter table empujon_players add column if not exists recover_at timestamptz`;
      await sql`alter table empujon_players add column if not exists week_id integer not null default 0`;
      await sql`alter table empujon_players add column if not exists week_xp integer not null default 0`;
      await sql`alter table empujon_players add column if not exists prev_week_id integer not null default 0`;
      await sql`alter table empujon_players add column if not exists prev_week_xp integer not null default 0`;
      await sql`alter table empujon_players add column if not exists prize_week integer not null default 0`;
      // Logros y misiones (para tenerlos igual en todos los dispositivos)
      await sql`alter table empujon_players add column if not exists ach jsonb not null default '{}'::jsonb`;
      await sql`alter table empujon_players add column if not exists quests jsonb not null default '{}'::jsonb`;
      await sql`create table if not exists empujon_trades (
        id bigserial primary key,
        from_id bigint not null references empujon_players(id) on delete cascade,
        to_id bigint not null references empujon_players(id) on delete cascade,
        give_ids bigint[] not null default '{}', give_gold integer not null default 0,
        get_ids bigint[] not null default '{}', get_gold integer not null default 0,
        created_at timestamptz not null default now()
      )`;
    })();
  }
  try { await ready; } catch (e) { ready = null; throw e; }
}

// ---------- Sesiones (token firmado, dura 1 año) ----------
const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new HttpError(503, 'Falta configurar AUTH_SECRET');
  return new TextEncoder().encode(s);
};
export async function makeToken(id) {
  return new SignJWT({ sub: String(id) }).setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt().setExpirationTime('365d').sign(key());
}
export async function userIdFrom(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw new HttpError(401, 'Iniciá sesión');
  try {
    const { payload } = await jwtVerify(token, key());
    return Number(payload.sub);
  } catch {
    throw new HttpError(401, 'La sesión venció, volvé a entrar');
  }
}

// ---------- Ayudas ----------
export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body;
}
const SLOTS = ['back', 'charm', 'hat', 'pet'];
export function cleanEq(eq) {
  const out = {};
  for (const s of SLOTS) if (eq && typeof eq[s] === 'string' && eq[s].length <= 20) out[s] = eq[s];
  return out;
}
export const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));
// Lo que se le muestra al jugador (nunca la contraseña)
export const publicProfile = r => ({ username: r.username, xp: r.xp, wins: r.wins, kos: r.kos, games: r.games, cls: r.cls, eq: r.eq || {}, gold: r.gold || 0,
                                     potions: r.potions || 0, gems: r.gems || 0, hasRecovery: !!r.recovery_hash, ach: r.ach || {}, quests: r.quests || {} });
// Limpia un objeto { clave: número } (logros y misiones): pocas claves, cortas, números enteros
function cleanMap(m, maxKeys, maxVal) {
  const out = {};
  if (!m || typeof m !== 'object') return out;
  for (const k of Object.keys(m).slice(0, maxKeys)) {
    if (!/^[A-Za-z0-9_]{1,30}$/.test(k)) continue;
    const v = Math.trunc(Number(m[k]) || 0); if (v > 0 || v === 0) out[k] = Math.max(0, Math.min(maxVal, v));
  }
  return out;
}
export const cleanAch = a => ({ stats: cleanMap(a && a.stats, 120, 1e9), got: cleanMap(a && a.got, 120, 1e13) });
export const cleanQuests = q => ({ active: cleanMap(q && q.active, 5, 1000), done: cleanMap(q && q.done, 60, 1e6) });
// Semana del ranking: empieza el lunes a las 00:00 (hora de Argentina, UTC-3)
export const weekId = (t = Date.now()) => Math.floor((t / 1000 - 4 * 86400 - 3 * 3600) / (7 * 86400));
// Puntos de la semana anterior de cada jugador (para el premio del top 3)
export const lastWeekTop = async w => sql`
  select id, username, case when week_id = ${w} then week_xp when prev_week_id = ${w} then prev_week_xp else 0 end as pts
  from empujon_players
  where (week_id = ${w} and week_xp > 0) or (prev_week_id = ${w} and prev_week_xp > 0)
  order by pts desc, id asc limit 3`;
// Código de recuperación: 10 letras y números fáciles de leer (sin 0/O ni 1/I)
export function newRecoveryCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  const r = new Uint32Array(10); globalThis.crypto.getRandomValues(r);
  for (const x of r) s += a[x % a.length];
  return s.slice(0, 5) + '-' + s.slice(5);
}
// Inventario del jugador, en el formato que usa el juego
export async function loadItems(playerId) {
  const rows = await sql`select id, slot, base, tier, plus, equipped from empujon_items where player_id = ${playerId} order by tier desc, plus desc, id`;
  return rows.map(r => ({ id: Number(r.id), s: r.slot, b: r.base, t: r.tier, p: r.plus, e: r.equipped }));
}

// Envuelve cada ruta: métodos permitidos, JSON y manejo de errores
export function route(methods, fn) {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method)) throw new HttpError(405, 'Método no permitido');
      const out = await fn(req, res);
      res.status(200).json(out);
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      res.status(status).json({ error: status === 500 ? 'Error del servidor' : e.message });
    }
  };
}

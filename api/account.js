// POST /api/account { action, ... } → manejo de la cuenta
//   changepass { old, password }      → cambia la contraseña (hay que haber entrado)
//   newcode    { password }           → genera un código de recuperación nuevo (el anterior deja de servir)
//   recover    { username, code, password } → pone una contraseña nueva usando el código de recuperación
import bcrypt from 'bcryptjs';
import { route, readBody, ensureSchema, sql, userIdFrom, makeToken, publicProfile, loadItems, newRecoveryCode, HttpError } from './_lib.js';

const checkPass = p => {
  if (typeof p !== 'string' || p.length < 6 || p.length > 72) throw new HttpError(400, 'La contraseña nueva tiene que tener al menos 6 caracteres');
  return p;
};
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{5})(.{5})$/, '$1-$2');

export default route(['POST'], async req => {
  const b = readBody(req);
  await ensureSchema();

  if (b.action === 'recover') {
    const username = String(b.username || '').trim(), password = checkPass(b.password);
    // Un intento cada 5 segundos por cuenta, para que no se pueda adivinar el código probando
    const rows = await sql`update empujon_players set recover_at = now()
      where lower(username) = lower(${username}) and (recover_at is null or recover_at < now() - interval '5 seconds')
      returning id, recovery_hash`;
    if (!rows.length) throw new HttpError(429, 'Esperá unos segundos y probá de nuevo');
    const r = rows[0];
    if (!r.recovery_hash || !await bcrypt.compare(normCode(b.code), r.recovery_hash)) throw new HttpError(401, 'El usuario o el código no coinciden');
    const code = newRecoveryCode();   // el código se usa una vez: te damos uno nuevo
    await sql`update empujon_players set pass_hash = ${await bcrypt.hash(password, 10)}, recovery_hash = ${await bcrypt.hash(code, 10)} where id = ${r.id}`;
    const [p] = await sql`select * from empujon_players where id = ${r.id}`;
    return { token: await makeToken(r.id), profile: publicProfile(p), items: await loadItems(r.id), recovery: code };
  }

  const id = await userIdFrom(req);
  const [row] = await sql`select pass_hash from empujon_players where id = ${id}`;
  if (!row) throw new HttpError(401, 'La cuenta no existe');
  if (b.action === 'changepass') {
    const password = checkPass(b.password);
    if (!await bcrypt.compare(String(b.old || ''), row.pass_hash)) throw new HttpError(401, 'La contraseña actual no es correcta');
    await sql`update empujon_players set pass_hash = ${await bcrypt.hash(password, 10)} where id = ${id}`;
    return { ok: true };
  }
  if (b.action === 'newcode') {
    if (!await bcrypt.compare(String(b.password || ''), row.pass_hash)) throw new HttpError(401, 'La contraseña no es correcta');
    const code = newRecoveryCode();
    await sql`update empujon_players set recovery_hash = ${await bcrypt.hash(code, 10)} where id = ${id}`;
    return { recovery: code };
  }
  throw new HttpError(400, 'Acción desconocida');
});

// =====================================================================
//  CUENTAS: crear cuenta, entrar, guardar el progreso en la nube y ranking.
//  Sin cuenta se juega como invitado (el progreso queda en este celular).
// =====================================================================

const Account = {
  token: null, user: null,
  pending: { xp: 0, wins: 0, kos: 0, games: 0 }, timer: null, saving: false,

  get available() { return location.protocol.startsWith('http'); },

  async api(path, body) {
    const r = await fetch('/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      keepalive: !!body,
    });
    let d = {}; try { d = await r.json(); } catch (_) {}
    if (!r.ok) { const e = new Error(d.error || 'No se pudo conectar con el servidor'); e.status = r.status; throw e; }
    return d;
  },

  async init() {
    try { this.token = localStorage.getItem('emp-token'); } catch (_) {}
    if (!this.token || !this.available) return;
    try { const d = await this.api('me'); this.apply(d.profile, d.items); }
    catch (e) { if (e.status === 401) this.logout(); }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); });
  },
  setToken(t) { this.token = t; try { localStorage.setItem('emp-token', t); } catch (_) {} },
  apply(profile, items) {
    this.user = profile;
    Profile.useAccount(profile);
    Inventory.fromServer(items || [], profile.gold || 0, profile.potions || 0, profile.gems || 0);
    Ach.load();
    if (!profile.hasRecovery) setTimeout(() => UI.toast('🔑 Tu cuenta no tiene código de recuperación: generalo en 🔑 Cuenta por si te olvidás la contraseña'), 2500);
    Inventory.checkStarter();
    Quests.load();
    UI.refreshMenu();
  },

  async register(username, password) {
    const local = Profile.guestData(), inv = Inventory.guestData();
    const d = await this.api('register', { username, password, xp: local.xp, cls: local.cls, eq: local.eq, items: inv.items, gold: inv.gold, gems: inv.gems,
                                           ach: Ach.data(), quests: Quests.data() });
    this.setToken(d.token); this.apply(d.profile, d.items);
    if (d.recovery) AccountUI.showCode(d.recovery, true);
    try { localStorage.removeItem('emp-inv'); } catch (_) {}   // los objetos ya están en la cuenta
  },
  async login(username, password) {
    const d = await this.api('login', { username, password });
    this.setToken(d.token); this.apply(d.profile, d.items);
  },
  logout() {
    this.flush();
    this.token = null; this.user = null;
    try { localStorage.removeItem('emp-token'); } catch (_) {}
    Profile.useLocal(); Inventory.loadLocal(); Quests.load(); Ach.load(); UI.refreshMenu();
  },

  // Lo ganado en la partida se junta y se guarda cada pocos segundos
  record(n, why) {
    if (!this.user) return;
    this.pending.xp += n;
    if (why === 'win') this.pending.wins++;
    if (why === 'ko') this.pending.kos++;
    if (why === 'round') this.pending.games++;
    this.schedule(why === 'round' ? 300 : 4000);
  },
  saveSettings() { if (this.user) this.schedule(800); },
  schedule(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); },
  async flush() {
    clearTimeout(this.timer); this.timer = null;
    if (!this.user || !this.token || this.saving) return;
    const send = this.pending;
    this.pending = { xp: 0, wins: 0, kos: 0, games: 0 };
    this.saving = true;
    try {
      const d = await this.api('progress', { ...send, cls: Profile.data.cls, eq: Profile.data.eq, ach: Ach.data(), quests: Quests.data() });
      this.user = d.profile;
      Inventory.fromServer(null, d.profile.gold + Math.floor(this.pending.xp / 2));
      UI.cloudStatus('☁️ Guardado');
    } catch (e) {
      // Si falla, se reintenta más tarde con lo acumulado
      for (const k in send) this.pending[k] += send[k];
      UI.cloudStatus('⚠️ Sin conexión, se reintenta');
      if (e.status === 401) this.logout(); else this.schedule(10000);
    } finally { this.saving = false; }
  },

  async ranking() { return (await this.api('ranking')).top; },
  async weekly() { return this.api('ranking?week=1'); },
};

// ---------- Pantallas de la cuenta: cambiar contraseña, código de recuperación, recuperar ----------
const AccountUI = {
  field(b, id, ph, type = 'password') {
    const i = Panel.el('input'); i.id = id; i.type = type; i.placeholder = ph; i.autocomplete = 'off'; b.append(i); return i;
  },
  note(b) { const m = Panel.el('p', 'dwarn', ''); b.append(m); return m; },
  // Muestra el código de recuperación (una sola vez)
  showCode(code, fresh) {
    Panel.open('🔑 Código de recuperación', b => {
      b.append(Panel.el('p', '', fresh ? '¡Cuenta creada! Guardá este código: si un día te olvidás la contraseña, con él ponés una nueva.'
                                       : 'Este es tu código nuevo. El anterior ya no sirve.'));
      const c = Panel.el('div', 'rcode', code); b.append(c);
      b.append(Panel.el('p', 'inote', 'Sacale captura o anotalo. Por seguridad no se puede volver a ver: si lo perdés, generá otro desde 🔑 Cuenta.'));
      const acts = Panel.el('div', 'drow');
      const cp = Panel.btn('📋 Copiar', 'sec', () => {
        navigator.clipboard.writeText(code).then(() => { cp.textContent = '¡Copiado!'; }, () => { cp.textContent = 'Copialo a mano'; });
      });
      acts.append(cp, Panel.btn('Ya lo guardé', '', () => Panel.close()));
      b.append(acts);
    });
  },
  // Con la cuenta abierta: cambiar contraseña y generar código
  open() {
    Panel.open('🔑 Cuenta', b => {
      b.append(Panel.el('b', '', 'Cambiar contraseña'));
      const old = this.field(b, 'accOld', 'Contraseña actual'), nw = this.field(b, 'accNew', 'Contraseña nueva (6 o más)');
      const m1 = this.note(b);
      b.append(Panel.btn('Cambiar contraseña', '', async () => {
        m1.textContent = 'Guardando...';
        try { await Account.api('account', { action: 'changepass', old: old.value, password: nw.value }); m1.textContent = '✅ Listo, ya cambiaste la contraseña'; old.value = nw.value = ''; }
        catch (e) { m1.textContent = '⚠️ ' + e.message; }
      }));
      b.append(Panel.el('b', '', 'Código de recuperación'));
      b.append(Panel.el('p', 'inote', 'Sirve para poner una contraseña nueva si te la olvidás. Si generás uno nuevo, el anterior deja de servir.'));
      const pw = this.field(b, 'accPw2', 'Tu contraseña'), m2 = this.note(b);
      b.append(Panel.btn('Generar código nuevo', 'sec', async () => {
        try { const d = await Account.api('account', { action: 'newcode', password: pw.value }); Account.user.hasRecovery = true; this.showCode(d.recovery); }
        catch (e) { m2.textContent = '⚠️ ' + e.message; }
      }));
    });
  },
  // Sin entrar: recuperar con el código
  recover() {
    Panel.open('🔑 Recuperar cuenta', b => {
      b.append(Panel.el('p', 'inote', 'Escribí tu usuario, el código de recuperación que te dio el juego y una contraseña nueva.'));
      const u = this.field(b, 'recUser', 'Usuario', 'text'), c = this.field(b, 'recCode', 'Código (ej. ABCDE-12345)', 'text'), p = this.field(b, 'recPass', 'Contraseña nueva');
      u.value = $('accUser').value; c.style.textTransform = 'uppercase';
      const m = this.note(b);
      b.append(Panel.btn('Poner contraseña nueva', '', async () => {
        m.textContent = 'Revisando...';
        try {
          const d = await Account.api('account', { action: 'recover', username: u.value.trim(), code: c.value, password: p.value });
          Account.setToken(d.token); Account.apply(d.profile, d.items);
          this.showCode(d.recovery);
          UI.status(`¡Listo, ${d.profile.username}! Ya tenés contraseña nueva.`);
        } catch (e) { m.textContent = '⚠️ ' + e.message; }
      }));
      b.append(Panel.el('p', 'inote', '¿No tenés el código? Pedile al dueño del juego que te la reinicie.'));
    });
  },
};

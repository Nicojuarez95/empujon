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
    Inventory.fromServer(items || [], profile.gold || 0, profile.potions || 0);
    Inventory.checkStarter();
    Quests.load();
    UI.refreshMenu();
  },

  async register(username, password) {
    const local = Profile.guestData(), inv = Inventory.guestData();
    const d = await this.api('register', { username, password, xp: local.xp, cls: local.cls, eq: local.eq, items: inv.items, gold: inv.gold });
    this.setToken(d.token); this.apply(d.profile, d.items);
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
    Profile.useLocal(); Inventory.loadLocal(); Quests.load(); UI.refreshMenu();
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
      const d = await this.api('progress', { ...send, cls: Profile.data.cls, eq: Profile.data.eq });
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
};

// Perfil del jugador: nombre, clase, experiencia y equipo.
// Como invitado se guarda en este celular; con cuenta, en la nube (ver account.js).
const DEFAULT_PROFILE = () => ({ name: '', cls: 0, xp: 0, eq: { back: 'none', charm: 'none', hat: 'none' } });

const Profile = {
  data: DEFAULT_PROFILE(),
  account: false,

  load() { this.data = this.guestData(); },
  // Progreso de invitado guardado en este celular
  guestData() {
    const data = DEFAULT_PROFILE();
    try {
      const d = JSON.parse(localStorage.getItem('emp-profile') || 'null');
      if (d) return { ...data, ...d, eq: { ...data.eq, ...(d.eq || {}) } };
      data.name = localStorage.getItem('emp-name') || '';        // versiones anteriores
      data.cls = +(localStorage.getItem('emp-class') || 0) % CLASSES.length;
    } catch (_) {}
    return data;
  },
  useAccount(p) {
    this.account = true;
    this.data = { name: p.username, cls: (p.cls || 0) % CLASSES.length, xp: p.xp, eq: { ...DEFAULT_PROFILE().eq, ...(p.eq || {}) } };
  },
  useLocal() { this.account = false; this.load(); },
  save() {
    if (this.account) { Account.saveSettings(); return; }
    try { localStorage.setItem('emp-profile', JSON.stringify(this.data)); } catch (_) {}
  },

  get level() { return levelFromXp(this.data.xp); },
  // Devuelve el nivel nuevo si subió, o 0
  addXp(n) {
    const before = this.level;
    this.data.xp += n;
    if (!this.account) this.save();
    return this.level > before ? this.level : 0;
  },
  item(slot) {
    const it = ITEMS[slot].find(i => i.id === this.data.eq[slot]);
    return it && it.lv <= this.level ? it : ITEMS[slot][0];
  },
  unlockedAt(lv) {
    const out = [];
    for (const slot in ITEMS) for (const it of ITEMS[slot]) if (it.lv === lv) out.push(it);
    return out;
  },
  joinInfo() {
    const eq = {}; for (const slot in ITEMS) eq[slot] = this.item(slot).id;
    return { n: this.data.name || 'Jugador', c: this.data.cls, lv: this.level, eq, gear: Inventory.gear() };
  },
};

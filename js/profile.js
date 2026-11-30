// Perfil del jugador guardado en este celular: nombre, clase, experiencia y equipo.
const Profile = {
  data: { name: '', cls: 0, xp: 0, eq: { back: 'none', charm: 'none', hat: 'none' } },

  load() {
    try {
      const d = JSON.parse(localStorage.getItem('emp-profile') || 'null');
      if (d) this.data = { ...this.data, ...d, eq: { ...this.data.eq, ...(d.eq || {}) } };
      else { // datos de versiones anteriores
        this.data.name = localStorage.getItem('emp-name') || '';
        this.data.cls = +(localStorage.getItem('emp-class') || 0) % CLASSES.length;
      }
    } catch (_) {}
  },
  save() { try { localStorage.setItem('emp-profile', JSON.stringify(this.data)); } catch (_) {} },

  get level() { return levelFromXp(this.data.xp); },
  // Devuelve el nivel nuevo si subió, o 0
  addXp(n) {
    const before = this.level;
    this.data.xp += n; this.save();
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
    return { n: this.data.name || 'Jugador', c: this.data.cls, lv: this.level, eq };
  },
};

// =====================================================================
//  INVENTARIO: objetos, monedas, botín de cada ronda y mejoras.
//  Con cuenta todo lo decide el servidor (api/items.js); como invitado
//  se guarda en este celular con las mismas reglas (js/items.js).
// =====================================================================

const Inventory = {
  items: [], gold: 0, potions: 0, gems: 0, dgemT: 0, nextId: 1, potT: 0, sel: null, roundKos: 0, roundWon: false, roundTimer: null,

  get remote() { return !!Account.user; },

  // ---------- Datos ----------
  loadLocal() {
    let d = null; try { d = JSON.parse(localStorage.getItem('emp-inv') || 'null'); } catch (_) {}
    this.items = (d && d.items || []).map(x => ({ ...ItemsCore.clean(x), id: x.id, e: !!x.e })).filter(x => x.s);
    this.gold = d && d.gold || 0;
    this.potions = d && d.potions || 0;
    this.gems = d && d.gems || 0;
    this.nextId = Math.max(1, ...this.items.map(x => x.id + 1));
    // Regalo único para quien ya tenía nivel 3+ cuando las alas eran por nivel
    if (!(d && d.starter) && Profile.level >= 3 && !this.items.some(x => x.s === 'wings')) {
      this.items.push({ s: 'wings', b: 0, t: 0, p: 0, id: this.nextId++, e: true });
      this.starterToast();
    }
    this.starter = true; this.saveLocal();
    this.refresh();
  },
  starterToast() { setTimeout(() => UI.toast('🪽 ¡Regalo! Alas de ángel Comunes (ahora las alas son objetos con tier y mejora)', 'level'), 800); },
  async checkStarter() {
    if (!this.remote || Profile.level < 3 || this.items.some(x => x.s === 'wings')) return;
    try { const d = await Account.api('items', { action: 'starter' }); if (d.item) this.starterToast(); this.fromServer(d.items, d.gold, d.potions, d.gems); } catch (_) {}
  },
  saveLocal() {
    if (this.remote) return;
    try { localStorage.setItem('emp-inv', JSON.stringify({ items: this.items, gold: this.gold, potions: this.potions, gems: this.gems, starter: this.starter })); } catch (_) {}
  },
  // Logros de objetos: mejor tier conseguido y set equipado
  checkAch() {
    if (typeof Ach === 'undefined') return;
    const best = this.items.reduce((m, x) => Math.max(m, x.t), -1);
    if (best >= 0) Ach.bump('maxTier', best, true);
    const sb = ItemsCore.setBonus(this.gear());
    if (sb && sb.pieces === 4) Ach.bump('setTier', sb.tier, true);
  },
  fromServer(items, gold, potions, gems) {
    if (items) this.items = items;
    if (typeof gems === 'number') this.gems = gems;
    if (typeof gold === 'number') this.gold = gold;
    if (typeof potions === 'number') this.potions = potions;
    this.refresh(); this.sendGear();
  },
  guestData() { this.loadLocal(); return { items: this.items, gold: this.gold, gems: this.gems }; },
  // Objetos equipados, para mandarle al anfitrión
  gear() {
    const g = {};
    for (const it of this.items) if (it.e) g[it.s] = { s: it.s, b: it.b, t: it.t, p: it.p };
    return g;
  },
  sendGear() { if (S.peer && (S.isHost || S.joined)) Net.sendCtl({ t: 'gear', gear: this.gear() }); },
  addGold(n) {
    this.gold += n;
    if (!this.remote) this.saveLocal();
    this.refresh();
  },

  // ---------- Botín al terminar la ronda ----------
  onXp(n, why, extra = {}) {
    this.addGold(Math.floor(n / 2));
    if (why === 'kill' || why === 'boss') this.pveLoot(extra.zone | 0, why === 'boss');
    if (why === 'ko') this.roundKos++;
    if (why === 'win') this.roundWon = true;
    if (why === 'round') {          // llega primero; esperamos un toque por si también ganaste
      clearTimeout(this.roundTimer);
      this.roundTimer = setTimeout(() => this.loot(), 600);
    }
  },
  // ---------- Tienda, pociones y cofres de misión ----------
  async buy(id) {
    const P = SHOP.find(x => x.id === id); if (!P) return;
    let item = null;
    if (this.remote) {
      const d = await Account.api('items', { action: 'buy', what: id });
      item = d.item; this.fromServer(d.items, d.gold, d.potions, d.gems);
    } else {
      if (this.gold < P.price) throw new Error('No te alcanzan las monedas');
      if (id === 'potion') { if (this.potions >= 20) throw new Error('Ya tenés 20 pociones'); this.potions++; }
      else if (id === 'gem') this.gems++;
      else {
        if (this.items.length >= ItemsCore.MAX_ITEMS) throw new Error('Tenés el inventario lleno');
        item = ItemsCore.roll(id === 'goldchest' ? 2 : 0.6); if (id === 'goldchest') item.t = Math.max(1, item.t);
        this.items.push({ ...item, id: this.nextId++, e: false });
      }
      this.gold -= P.price; this.saveLocal(); this.refresh();
    }
    if (id === 'gem') { UI.toast('💎 ¡Compraste una Joya del Alma!', 'buff', '#7ad0ff'); Sfx.play('pickup3'); return; }
    if (item) { UI.toast(`${P.e} ¡Salió ${ItemsCore.emoji(item)} ${ItemsCore.name(item)}!`, 'buff', ItemsCore.TIERS[item.t].color); Sfx.play(item.t >= 2 ? 'win' : 'pickup3'); }
    else Sfx.play('pickup2');
  },
  async usePotion() {
    if (this.potions <= 0 || performance.now() < this.potT || S.view.mode !== 'adventure') return;
    this.potT = performance.now() + 3000;
    if (this.remote) { try { const d = await Account.api('items', { action: 'usepotion' }); this.potions = d.potions; } catch (_) { return; } }
    else { this.potions--; this.saveLocal(); }
    Net.sendCtl({ t: 'heal' }); this.refresh();
  },
  async questChest(lv = 1) {
    let item = null;
    if (this.remote) { try { const d = await Account.api('items', { action: 'questchest', lv }); item = d.item; this.fromServer(d.items, d.gold, d.potions, d.gems); } catch (_) { return; } }
    else {
      const z = lv >= 81 ? 12 : lv >= 61 ? 10 : lv >= 31 ? 7 : 4;
      item = z >= 7 ? ItemsCore.zoneRoll(z, true) : ItemsCore.roll(1.2);
      if (this.items.length < ItemsCore.MAX_ITEMS) this.items.push({ ...item, id: this.nextId++, e: false }); else this.gold += ItemsCore.sellValue(item);
      this.saveLocal(); this.refresh();
    }
    if (item) UI.toast(`🎁 Cofre de misión: ${ItemsCore.emoji(item)} ${ItemsCore.name(item)}`, 'buff', ItemsCore.TIERS[item.t].color);
  },
  // Joyas por completar una mazmorra
  async dungeonGems(d) {
    let n = 0;
    if (this.remote) { try { const r = await Account.api('items', { action: 'dungeongem', d }); n = r.gemDrop || 0; this.gems = r.gems ?? this.gems; } catch (_) { return; } }
    else if (performance.now() > this.dgemT) { n = d >= 2 ? 3 : 2; this.gems += n; this.dgemT = performance.now() + 120000; this.saveLocal(); }
    this.refresh();
    if (n) setTimeout(() => UI.toast(`💎 +${n} Joyas del Alma por la mazmorra`, 'buff', '#7ad0ff'), 1500);
  },
  async reload() { if (this.remote) { const d = await Account.api('items', { action: 'list' }); this.fromServer(d.items, d.gold, d.potions, d.gems); } },

  // Botín de monstruos: 10% (+2% por zona); los jefes siempre sueltan algo bueno
  async pveLoot(zone, boss) {
    if (!boss && Math.random() > Math.min(0.3, 0.1 + 0.02 * zone)) return;
    let item = null, soldFull = 0;
    let gem = 0;
    if (this.remote) {
      try { const d = await Account.api('items', { action: 'pveloot', zone, boss }); item = d.item; soldFull = d.soldFull || 0; gem = d.gemDrop ? 1 : 0; this.fromServer(d.items, d.gold, d.potions, d.gems); }
      catch (_) { return; }
    } else {
      if (boss && Math.random() < 0.4) { gem = 1; this.gems++; }
      item = ItemsCore.zoneRoll(zone, boss);
      if (this.items.length >= ItemsCore.MAX_ITEMS) { soldFull = ItemsCore.sellValue(item); this.gold += soldFull; }
      else this.items.push({ ...item, id: this.nextId++, e: false });
      this.saveLocal(); this.refresh();
    }
    if (gem) setTimeout(() => UI.toast('💎 ¡El jefe soltó una Joya del Alma!', 'buff', '#7ad0ff'), 700);
    if (!item) return;
    UI.toast(`🎁 ${boss ? '¡Botín de jefe!' : '¡Botín!'} ${ItemsCore.emoji(item)} ${ItemsCore.name(item)}` + (soldFull ? ` (inventario lleno: +${soldFull} 🪙)` : ''), 'buff', ItemsCore.TIERS[item.t].color);
    Sfx.play(item.t >= 2 ? 'win' : 'pickup3');
  },
  async loot() {
    const won = this.roundWon, kos = this.roundKos;
    this.roundWon = false; this.roundKos = 0;
    let item = null, soldFull = 0;
    if (this.remote) {
      try { const d = await Account.api('items', { action: 'loot', won, kos }); item = d.item; soldFull = d.soldFull || 0; this.fromServer(d.items, d.gold, d.potions, d.gems); }
      catch (_) { return; }
    } else if (Math.random() < (won ? 1 : Math.min(0.9, 0.45 + 0.15 * kos))) {
      item = ItemsCore.roll((won ? 0.6 : 0) + 0.2 * kos);
      if (this.items.length >= ItemsCore.MAX_ITEMS) { soldFull = ItemsCore.sellValue(item); this.gold += soldFull; }
      else this.items.push({ ...item, id: this.nextId++, e: false });
      this.saveLocal(); this.refresh();
    }
    if (!item) return;
    const T = ItemsCore.TIERS[item.t];
    UI.toast(`🎁 ¡Botín! ${ItemsCore.emoji(item)} ${ItemsCore.name(item)}` + (soldFull ? ` (inventario lleno: +${soldFull} 🪙)` : ''), 'buff', T.color);
    Sfx.play(item.t >= 2 ? 'win' : 'pickup3');
  },

  // ---------- Acciones ----------
  async act(action, id) {
    const it = this.items.find(x => x.id === id); if (!it) return;
    let success = null;
    if (this.remote) {
      try {
        const d = await Account.api('items', { action, id });
        success = d.success ?? null; this.fromServer(d.items, d.gold, d.potions, d.gems);
      } catch (e) { this.msg('⚠️ ' + e.message); return; }
    } else {
      if (action === 'equip') { for (const x of this.items) if (x.s === it.s) x.e = false; it.e = true; }
      else if (action === 'unequip') it.e = false;
      else if (action === 'sell') {
        if (it.e) return this.msg('⚠️ Quitátelo antes de venderlo');
        this.gold += ItemsCore.sellValue(it); this.items = this.items.filter(x => x !== it); this.sel = null;
      } else if (action === 'upgrade') {
        if (it.p >= ItemsCore.MAX_PLUS) return this.msg('Ya está al máximo (+15)');
        const cost = ItemsCore.upgradeCost(it), gem = ItemsCore.needsGem(it) ? 1 : 0;
        if (this.gold < cost) return this.msg('⚠️ No te alcanzan las monedas');
        if (this.gems < gem) return this.msg('⚠️ Necesitás una 💎 Joya del Alma (salen de jefes y mazmorras, o comprala al Mercader)');
        this.gold -= cost; this.gems -= gem; success = ItemsCore.upgrade(it);
      }
      this.saveLocal(); this.refresh(); this.sendGear();
    }
    if (action === 'sell') { this.sel = null; Sfx.play('pickup2'); }
    if (action === 'equip' || action === 'unequip') Sfx.play('hit', 0.6);
    if (success === true) { Sfx.play('levelup'); this.msg('✨ ¡Mejora exitosa!', true); Ach.bump('maxPlus', it.p, true); }
    if (success === false) { Sfx.play('fall'); this.msg(it.p >= 6 ? '💔 Falló la mejora y bajó un nivel' : '💔 Falló la mejora'); }
    this.render();
  },

  // ---------- Pantalla ----------
  open() { $('inv').hidden = false; this.sel = null; this.render(); },
  close() { $('inv').hidden = true; },
  refresh() {
    this.checkAch();
    $('btnInv').textContent = `🎒 Inventario (${this.items.length}) · 🪙 ${this.gold} · 💎 ${this.gems}`;
    $('flyBtn').style.display = this.gear().wings ? '' : 'none';
    $('potBtn').querySelector('.nm').textContent = `x${this.potions}`;
    if (!$('inv').hidden) this.render();
  },
  msg(t, good) { const m = $('invMsg'); m.textContent = t; m.className = good ? 'good' : ''; },
  card(it, onClick) {
    const b = document.createElement('button');
    const g = ItemsCore.glow(it.p);
    b.className = `it g${g}` + (it.id === this.sel ? ' sel' : '');
    b.style.setProperty('--tc', ItemsCore.TIERS[it.t].color);
    b.innerHTML = `<span class="ie">${ItemsCore.emoji(it)}</span>` + (it.p ? `<span class="ip">+${it.p}</span>` : '') + (it.e ? '<span class="iq">E</span>' : '');
    b.onclick = onClick;
    return b;
  },
  render() {
    $('invGold').textContent = `🪙 ${this.gold} · 💎 ${this.gems}`;
    // Equipado
    const eq = $('invEq'); eq.textContent = '';
    for (const s of ItemsCore.SLOT_IDS) {
      const it = this.items.find(x => x.e && x.s === s);
      const box = document.createElement('div'); box.className = 'eqslot';
      const lab = document.createElement('small'); lab.textContent = ItemsCore.SLOTS[s].n;
      box.append(it ? this.card(it, () => { this.sel = it.id; this.render(); }) : Object.assign(document.createElement('div'), { className: 'it empty', textContent: '—' }), lab);
      eq.append(box);
    }
    // Bonus de set
    const sb = ItemsCore.setBonus(this.gear()), sl = $('invSet');
    sl.className = sb ? 'on' : '';
    sl.textContent = sb ? `✨ ${sb.name} (${sb.pieces} piezas ${ItemsCore.TIERS[sb.tier].n} o mejor): +${Math.round(sb.pct * 100)}% empuje y peso, +${Math.round(sb.pct * 50)}% velocidad` + (sb.pieces === 4 ? ', menos recarga' : '')
                        : '✨ Sets: equipá 3 o 4 piezas (arma, armadura, botas, anillo) Raras o mejores para ganar un bonus extra.';
    if (sb) sl.style.color = ItemsCore.TIERS[sb.tier].color; else sl.style.color = '';
    // Todos los objetos
    const grid = $('invGrid'); grid.textContent = '';
    const list = [...this.items].sort((a, b) => b.t - a.t || b.p - a.p || a.s.localeCompare(b.s));
    if (!list.length) grid.textContent = 'Todavía no tenés objetos. ¡Jugá rondas para conseguir botín!';
    for (const it of list) grid.append(this.card(it, () => { this.sel = it.id; this.msg(''); this.render(); }));
    // Detalle del seleccionado
    const it = this.items.find(x => x.id === this.sel), det = $('invDetail');
    det.hidden = !it; if (!it) return;
    const T = ItemsCore.TIERS[it.t], maxed = it.p >= ItemsCore.MAX_PLUS;
    det.innerHTML = '';
    const h = document.createElement('div'); h.className = 'dname'; h.style.color = T.color;
    h.textContent = `${ItemsCore.emoji(it)} ${ItemsCore.name(it)}`;
    const st = document.createElement('div'); st.className = 'dstat';
    st.textContent = `${ItemsCore.SLOTS[it.s].n} · ${ItemsCore.statText(it)}` + (it.p < ItemsCore.MAX_PLUS ? ` → +${it.p + 1}: ${ItemsCore.statText({ ...it, p: it.p + 1 })}` : '');
    const row = document.createElement('div'); row.className = 'drow';
    const btn = (txt, cls, fn, dis) => { const b = document.createElement('button'); b.textContent = txt; b.className = cls; b.disabled = !!dis; b.onclick = fn; row.append(b); };
    btn(it.e ? 'Quitar' : 'Equipar', 'sec', () => this.act(it.e ? 'unequip' : 'equip', it.id));
    btn(maxed ? 'Máximo +15' : `⬆️ Mejorar · 🪙${ItemsCore.upgradeCost(it)}` + (ItemsCore.needsGem(it) ? ' + 💎1' : '') + ` · ${ItemsCore.CHANCE[it.p]}%`, '', () => this.act('upgrade', it.id), maxed);
    btn(`Vender · 🪙${ItemsCore.sellValue(it)}`, 'sec', () => this.act('sell', it.id), it.e);
    const warn = document.createElement('small'); warn.className = 'dwarn';
    warn.textContent = !maxed && it.p >= 7 ? 'Si falla, baja un nivel.' : !maxed && it.p === 6 ? 'Desde acá la mejora puede fallar.' : '';
    det.append(h, st, row, warn);
  },
  init() {
    this.loadLocal();
    $('btnInv').onclick = () => this.open();
    $('pInv').onclick = () => { UI.pause(false); this.open(); };
    $('invClose').onclick = () => this.close();
    $('inv').onclick = e => { if (e.target.id === 'inv') this.close(); };
  },
};

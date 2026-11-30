// =====================================================================
//  COMERCIO entre jugadores de la misma sala.
//  Los mensajes pasan por el anfitrión (relay). Si los dos tienen cuenta,
//  el intercambio lo hace el servidor (nadie puede estafar); si los dos son
//  invitados, se intercambia directo entre los celulares.
// =====================================================================

const Trade = {
  with: null, name: '', mine: { ids: [], gold: 0 }, theirs: { items: [], gold: 0, user: null }, ready: false, theirReady: false, busy: false,

  send(to, m) { Net.sendCtl({ t: 'relay', to, m }); },
  myUser() { return Account.user ? Account.user.username : null; },
  others() { return S.view.p.filter(p => p.i !== S.myId); },

  // Elegir con quién comerciar
  pick() {
    Panel.open('🤝 Comerciar', b => {
      const list = this.others();
      if (!list.length) b.append(Panel.el('p', 'inote', 'No hay nadie más en la sala.'));
      for (const p of list) b.append(Panel.btn(`${p.n} · Nv ${p.lv}`, 'sec', () => { this.send(p.i, { k: 'req', user: this.myUser() }); this.name = p.n; Panel.open('🤝 Comerciar', bb => bb.append(Panel.el('p', 'inote', `Esperando que ${p.n} acepte…`))); }));
    });
  },
  start(id, name) {
    this.with = id; this.name = name; this.mine = { ids: [], gold: 0 }; this.theirs = { items: [], gold: 0, user: null };
    this.ready = this.theirReady = this.busy = false;
    this.sendOffer(); this.open();
  },
  sendOffer() {
    const items = this.mine.ids.map(id => Inventory.items.find(x => x.id === id)).filter(Boolean).map(x => ({ id: x.id, s: x.s, b: x.b, t: x.t, p: x.p }));
    this.send(this.with, { k: 'offer', items, gold: this.mine.gold, user: this.myUser() });
  },
  change() { this.ready = this.theirReady = false; this.sendOffer(); this.send(this.with, { k: 'ready', v: false }); Panel.refresh(); },
  cancel(silent) { if (this.with && !silent) this.send(this.with, { k: 'cancel' }); this.with = null; Panel.close(); },

  // Mensajes del otro jugador
  onMsg(from, name, m) {
    if (m.k === 'req') {
      if (this.with) return this.send(from, { k: 'busy' });
      Panel.open('🤝 Pedido de comercio', b => {
        b.append(Panel.el('p', '', `${name} quiere comerciar con vos.`));
        const row = Panel.el('div', 'drow');
        row.append(Panel.btn('Aceptar', '', () => { this.send(from, { k: 'accept', user: this.myUser() }); this.start(from, name); }),
                   Panel.btn('Rechazar', 'sec', () => { this.send(from, { k: 'reject' }); Panel.close(); }));
        b.append(row);
      });
      Sfx.play('beep');
    } else if (m.k === 'accept') this.start(from, name);
    else if (m.k === 'reject' || m.k === 'busy') { UI.toast(m.k === 'busy' ? `${name} está ocupado` : `${name} no quiso comerciar`); Panel.close(); }
    else if (from !== this.with) return;
    else if (m.k === 'offer') { this.theirs = { items: (m.items || []).slice(0, 10), gold: m.gold | 0, user: m.user || null }; this.ready = this.theirReady = false; Panel.refresh(); }
    else if (m.k === 'ready') { this.theirReady = !!m.v; Panel.refresh(); this.tryExec(); }
    else if (m.k === 'cancel') { UI.toast(`${name} canceló el comercio`); this.with = null; Panel.close(); }
    else if (m.k === 'exec') this.execRemote(m);
    else if (m.k === 'done') this.finish();
    else if (m.k === 'fail') { UI.toast('⚠️ ' + (m.msg || 'No se pudo comerciar')); this.busy = false; this.ready = this.theirReady = false; Panel.refresh(); }
  },

  // Cuando los dos marcan "Listo", el que pidió el comercio lo ejecuta
  iAmLeader() { return S.myId < this.with; },
  async tryExec() {
    if (!this.ready || !this.theirReady || this.busy || !this.iAmLeader()) return;
    this.busy = true;
    const both = !!this.myUser() && !!this.theirs.user, none = !this.myUser() && !this.theirs.user;
    if (!both && !none) return this.fail('Para comerciar, los dos tienen que tener cuenta (o los dos jugar como invitados).');
    if (none) { this.send(this.with, { k: 'exec' }); return this.swapLocal(); }
    try {
      const d = await Account.api('items', { action: 'tradeoffer', to: this.theirs.user, giveIds: this.mine.ids, giveGold: this.mine.gold,
                                             getIds: this.theirs.items.map(x => x.id), getGold: this.theirs.gold });
      this.send(this.with, { k: 'exec', tradeId: d.tradeId });
    } catch (e) { this.fail(e.message); }
  },
  async execRemote(m) {
    if (!m.tradeId) return this.swapLocal(true);
    try { await Account.api('items', { action: 'tradeaccept', id: m.tradeId }); await Inventory.reload(); this.send(this.with, { k: 'done' }); this.finish(); }
    catch (e) { this.fail(e.message); }
  },
  async finish() { await Inventory.reload(); Inventory.sendGear(); UI.toast(`🤝 ¡Comercio con ${this.name} hecho!`, 'level'); Sfx.play('win'); this.with = null; Panel.close(); },
  fail(msg) { this.send(this.with, { k: 'fail', msg }); UI.toast('⚠️ ' + msg); this.busy = false; this.ready = this.theirReady = false; Panel.refresh(); },
  // Entre invitados: cada celular saca lo que da y agrega lo que recibe
  swapLocal(fromRemote) {
    const give = new Set(this.mine.ids);
    Inventory.items = Inventory.items.filter(x => !give.has(x.id));
    Inventory.gold = Math.max(0, Inventory.gold - this.mine.gold) + this.theirs.gold;
    for (const raw of this.theirs.items) { const it = ItemsCore.clean(raw); if (it && Inventory.items.length < ItemsCore.MAX_ITEMS) Inventory.items.push({ ...it, id: Inventory.nextId++, e: false }); }
    Inventory.saveLocal(); Inventory.refresh(); Inventory.sendGear();
    UI.toast(`🤝 ¡Comercio con ${this.name} hecho!`, 'level'); Sfx.play('win'); this.with = null; Panel.close();
  },

  // Ventana del comercio
  open() {
    Panel.open(`🤝 Comercio con ${this.name}`, b => {
      if (!this.with) return;
      const cols = Panel.el('div', 'tcols');
      // Mi oferta
      const mine = Panel.el('div', 'tcol'); mine.append(Panel.el('b', '', 'Vos das'));
      const grid = Panel.el('div', 'inv-grid');
      for (const it of Inventory.items.filter(x => !x.e)) {
        const c = Inventory.card(it, () => {
          const i = this.mine.ids.indexOf(it.id);
          if (i >= 0) this.mine.ids.splice(i, 1); else if (this.mine.ids.length < 10) this.mine.ids.push(it.id);
          this.change();
        });
        if (this.mine.ids.includes(it.id)) c.classList.add('sel');
        grid.append(c);
      }
      if (!grid.children.length) grid.append(Panel.el('small', 'inote', 'No tenés objetos sin equipar.'));
      const gold = Panel.el('input'); gold.type = 'number'; gold.min = 0; gold.max = Inventory.gold; gold.value = this.mine.gold; gold.placeholder = '🪙 monedas';
      gold.onchange = () => { this.mine.gold = Math.max(0, Math.min(Inventory.gold, gold.value | 0)); this.change(); };
      mine.append(grid, Panel.el('small', '', `🪙 Monedas (tenés ${Inventory.gold}):`), gold);
      // Su oferta
      const theirs = Panel.el('div', 'tcol'); theirs.append(Panel.el('b', '', `${this.name} da`));
      const tg = Panel.el('div', 'inv-grid');
      for (const it of this.theirs.items) { const c = Inventory.card(it, () => {}); c.title = ItemsCore.name(it); tg.append(c); }
      if (!this.theirs.items.length) tg.append(Panel.el('small', 'inote', 'Todavía nada'));
      theirs.append(tg, Panel.el('div', 'tgold', `🪙 ${this.theirs.gold}`));
      for (const it of this.theirs.items) theirs.append(Panel.el('small', 'tline', `${ItemsCore.emoji(it)} ${ItemsCore.name(it)} · ${ItemsCore.statText(it)}`));
      cols.append(mine, theirs); b.append(cols);
      b.append(Panel.el('p', 'inote', `${this.ready ? '✅ Vos estás listo' : '⏳ Vos no confirmaste'} · ${this.theirReady ? `✅ ${this.name} está listo` : `⏳ ${this.name} no confirmó`}`));
      const row = Panel.el('div', 'drow');
      row.append(Panel.btn(this.ready ? 'Esperando…' : '✔ Listo', '', () => { this.ready = true; this.send(this.with, { k: 'ready', v: true }); Panel.refresh(); this.tryExec(); }, this.ready || this.busy),
                 Panel.btn('Cancelar', 'sec', () => this.cancel()));
      b.append(row);
    });
  },
};

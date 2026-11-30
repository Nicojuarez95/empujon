// =====================================================================
//  PUEBLO: personajes con los que hablás (Mercader, Capitán, Portal),
//  misiones, tienda y elección de mazmorra. También el panel genérico.
// =====================================================================

// ---------- Panel genérico (ventana con título y contenido) ----------
const Panel = {
  render: null,
  open(title, render) { $('panelTitle').textContent = title; this.render = render; $('panel').hidden = false; this.refresh(); },
  refresh() { if ($('panel').hidden || !this.render) return; const b = $('panelBody'); b.textContent = ''; this.render(b); },
  close() { $('panel').hidden = true; this.render = null; },
  el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; },
  btn(text, cls, fn, disabled) { const b = this.el('button', cls, text); b.onclick = fn; b.disabled = !!disabled; return b; },
};

// ---------- Misiones ----------
const Quests = {
  active: {}, done: {},
  key() { return 'emp-quests:' + (Account.user ? Account.user.username.toLowerCase() : 'invitado'); },
  // Con cuenta, las misiones se guardan en la nube; como invitado, en este celular
  load() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(this.key()) || '{}'); } catch (_) {}
    const c = Account.user && Account.user.quests;
    // la nube manda; si la nube está vacía (cuenta de antes), se usa lo de este celular
    const src = c && (Object.keys(c.active || {}).length || Object.keys(c.done || {}).length) ? c : d;
    this.active = { ...(src.active || {}) }; this.done = { ...(src.done || {}) };
    if (c) for (const k in d.done || {}) this.done[k] = Math.max(this.done[k] || 0, d.done[k]);
    this.track();
    if (Account.user && src === d && (Object.keys(this.active).length || Object.keys(this.done).length)) this.save();
  },
  data() { return { active: this.active, done: this.done }; },
  save() {
    try { localStorage.setItem(this.key(), JSON.stringify(this.data())); } catch (_) {}
    if (Account.user) { Account.user.quests = this.data(); Account.saveSettings(); }
    this.track();
  },
  accept(q) {
    if (Object.keys(this.active).length >= 3) return UI.toast('Podés tener hasta 3 misiones a la vez');
    this.active[q.id] = 0; this.save(); Sfx.play('pickup2'); Panel.refresh();
  },
  drop(q) { delete this.active[q.id]; this.save(); Panel.refresh(); },
  progress(match) {
    let changed = false;
    for (const id in this.active) {
      const q = QUESTS.find(x => x.id === id); if (!q || this.active[id] >= q.count || !match(q)) continue;
      this.active[id]++; changed = true;
      if (this.active[id] >= q.count) { UI.toast(`📜 ¡Misión cumplida: ${q.n}! Volvé al Capitán`, 'level'); Sfx.play('ko'); }
    }
    if (changed) this.save();
  },
  onKill(type) { this.progress(q => q.kill === type); },
  onDungeon() { this.progress(q => q.dungeon); },
  async claim(q) {
    delete this.active[q.id]; this.done[q.id] = (this.done[q.id] || 0) + 1; this.save();
    UI.gainXp(q.xp, 'quest'); Ach.bump('quests');
    UI.toast(`📜 Recompensa: +${q.xp} XP y ${Math.floor(q.xp / 2)} 🪙`, 'level');
    if (q.chest) await Inventory.questChest(q.lv);
    Panel.refresh();
  },
  // Lista chiquita de misiones activas debajo del minimapa
  track() {
    const t = $('qtrack'); if (!t) return;
    t.textContent = '';
    for (const id in this.active) {
      const q = QUESTS.find(x => x.id === id); if (!q) continue;
      const d = Panel.el('div', this.active[id] >= q.count ? 'ok' : '', `📜 ${q.n}: ${Math.min(this.active[id], q.count)}/${q.count}`);
      t.append(d);
    }
  },
  panel(b) {
    const lv = Profile.level;
    b.append(Panel.el('p', 'inote', 'Aceptá hasta 3 misiones. Cuando las cumplas, volvé a hablar conmigo para cobrar. Se pueden repetir.'));
    for (const q of QUESTS) {
      const row = Panel.el('div', 'qrow'), prog = this.active[q.id], has = prog !== undefined, complete = has && prog >= q.count;
      const what = q.kill ? `Derrotá ${q.count} × ${WORLD.MOBS[q.kill].n}` : 'Completá una mazmorra';
      row.append(Panel.el('b', '', `${complete ? '✅' : has ? '⏳' : lv < q.lv ? '🔒' : '📜'} ${q.n}`),
                 Panel.el('small', '', `${what} · Nv ${q.lv}+ · ${q.xp} XP${q.chest ? ' + 🎁 cofre' : ''}` + (has ? ` · ${Math.min(prog, q.count)}/${q.count}` : '') + (this.done[q.id] ? ` · hecha ${this.done[q.id]}×` : '')));
      const acts = Panel.el('div', 'drow');
      if (complete) acts.append(Panel.btn('🎁 Cobrar recompensa', '', () => this.claim(q)));
      else if (has) acts.append(Panel.btn('Abandonar', 'sec', () => this.drop(q)));
      else acts.append(Panel.btn(lv < q.lv ? `Necesitás nivel ${q.lv}` : 'Aceptar', 'sec', () => this.accept(q), lv < q.lv));
      row.append(acts); b.append(row);
    }
  },
};

// ---------- Tienda ----------
const Shop = {
  panel(b) {
    b.append(Panel.el('p', 'inote', `Tenés 🪙 ${Inventory.gold} y 🧪 ${Inventory.potions} pociones.`));
    for (const P of SHOP) {
      const row = Panel.el('div', 'qrow');
      row.append(Panel.el('b', '', `${P.e} ${P.n} · 🪙 ${P.price}`), Panel.el('small', '', P.d));
      const acts = Panel.el('div', 'drow');
      acts.append(Panel.btn('Comprar', '', async () => {
        try { await Inventory.buy(P.id); } catch (e) { UI.toast('⚠️ ' + e.message); }
        Panel.refresh();
      }, Inventory.gold < P.price));
      row.append(acts); b.append(row);
    }
    b.append(Panel.el('p', 'inote', '¿Querés vender? Desde el 🎒 Inventario podés vender cualquier objeto.'));
  },
};

// ---------- Portal de mazmorras ----------
const Dungeons = {
  panel(b) {
    const lv = Profile.level, dg = S.view.dg;
    if (dg) b.append(Panel.el('p', 'dwarn', `⚔️ Ya hay un grupo en ${DUNGEON.LIST[dg[0]].n} (sala ${Math.min(dg[1] + 1, 3)}/3). Si entrás, te sumás a ellos.`));
    // Viaje rápido a la entrada de cada zona
    b.append(Panel.el('b', '', '🧭 Viaje rápido'));
    b.append(Panel.el('p', 'inote', 'El mundo es grande: el portal te deja en la entrada de cada zona. Para volver, usá 🏠 Volver al pueblo en el menú ☰.'));
    const tr = Panel.el('div', 'drow');
    WORLD.ZONES.forEach((Z, zi) => {
      if (!zi) return;
      tr.append(Panel.btn(lv < Z.lv[0] ? `🔒 ${Z.e} Nv ${Z.lv[0]}` : `${Z.e} ${Z.n}`, 'sec', () => { Net.sendCtl({ t: 'travel', z: zi }); Panel.close(); }, lv < Z.lv[0]));
    });
    b.append(tr);
    b.append(Panel.el('b', '', '⚔️ Mazmorras'));
    b.append(Panel.el('p', 'inote', 'Cada mazmorra tiene 3 salas: una oleada, una sala de élites y el jefe final. Las puertas se abren al limpiar cada sala y los monstruos tardan unos segundos en despertar. Entren juntos: el jefe se hace más fuerte con más jugadores, pero todos reciben la recompensa.'));
    DUNGEON.LIST.forEach((D, i) => {
      const row = Panel.el('div', 'qrow');
      row.append(Panel.el('b', '', `${D.e} ${D.n} · Nv ${D.lv}+`),
                 Panel.el('small', '', `Jefe final: ${WORLD.MOBS[D.boss].n} Nv ${D.bossLv}` + (lv < D.lv ? ' · ⚠️ muy peligrosa para tu nivel' : '')));
      const acts = Panel.el('div', 'drow');
      acts.append(Panel.btn(dg && dg[0] !== i ? 'Hay otra mazmorra en curso' : 'Entrar', '', () => { Net.sendCtl({ t: 'dungeon', d: dg ? dg[0] : i }); Panel.close(); }, dg && dg[0] !== i));
      row.append(acts); b.append(row);
    });
  },
};

// ---------- Hablar con los personajes del pueblo ----------
const Town = {
  near: null,
  update(me) {
    let near = null;
    if (me && me.a && S.view.mode === 'adventure') for (const N of WORLD.NPCS) if (Math.hypot(me.x - N.x, me.y - N.y) < WORLD.NPC_RANGE) near = N;
    if (near !== this.near) {
      this.near = near;
      $('npcBtn').hidden = !near;
      if (near) $('npcBtn').textContent = `${near.e} ${near.act}`;
    }
  },
  talk() {
    const N = this.near; if (!N) return;
    Sfx.play('pickup2');
    if (N.id === 'shop') Panel.open('🛒 Mercader', b => Shop.panel(b));
    else if (N.id === 'quests') Panel.open('📜 Capitán · Misiones', b => Quests.panel(b));
    else Panel.open('🌀 Portal', b => Dungeons.panel(b));
  },
};

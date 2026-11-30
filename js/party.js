// =====================================================================
//  GRUPO (party): invitar a otros jugadores de la sala, aceptar y salir.
//  El anfitrión lleva la cuenta de quién está con quién (sim.js).
//  En el grupo se comparte XP, el progreso de las misiones, los
//  potenciadores que agarran y las mejoras de clase (buffs).
// =====================================================================

const Party = {
  myNo() { const me = S.view.p.find(p => p.i === S.myId); return me ? me.party : 0; },
  isMate(p) { const n = this.myNo(); return !!n && p.i !== S.myId && p.party === n; },

  open() { Panel.open('👥 Grupo', b => this.panel(b)); },
  panel(b) {
    const mine = this.myNo(), others = S.view.p.filter(p => p.i !== S.myId);
    b.append(Panel.el('p', 'inote', 'En grupo (hasta 5) se comparte la experiencia, las misiones, los potenciadores que agarran y las mejoras de clase de cada uno, si están cerca.'));
    if (this.pending) {
      const inv = this.pending, row = Panel.el('div', 'qrow'), acts = Panel.el('div', 'drow');
      row.append(Panel.el('b', '', `📨 ${inv.name} te invitó a su grupo`));
      acts.append(Panel.btn('✅ Aceptar', '', () => { Net.sendCtl({ t: 'pacc', from: inv.from }); this.pending = null; setTimeout(() => Panel.refresh(), 300); }),
                  Panel.btn('Rechazar', 'sec', () => { this.pending = null; Panel.refresh(); }));
      row.append(acts); b.append(row);
    }
    if (mine) {
      const list = S.view.p.filter(p => p.party === mine);
      const row = Panel.el('div', 'qrow');
      row.append(Panel.el('b', '', `👥 Tu grupo (${list.length})`));
      for (const p of list) row.append(Panel.el('small', '', `${CLASSES[p.cl] ? CLASSES[p.cl].e : ''} ${p.n} · Nv ${p.lv}` + (p.i === S.myId ? ' (vos)' : '')));
      const acts = Panel.el('div', 'drow');
      acts.append(Panel.btn('Salir del grupo', 'sec', () => { Net.sendCtl({ t: 'pleave' }); setTimeout(() => Panel.refresh(), 300); }));
      row.append(acts); b.append(row);
    }
    if (!others.length) b.append(Panel.el('p', 'inote', 'Todavía no hay nadie más en la sala. Tocá "Invitar" arriba para pasarle el link a tus amigos.'));
    for (const p of others) {
      if (mine && p.party === mine) continue;
      const row = Panel.el('div', 'qrow');
      row.append(Panel.el('b', '', `${CLASSES[p.cl] ? CLASSES[p.cl].e : ''} ${p.n} · Nv ${p.lv}`),
                 Panel.el('small', '', p.party ? 'Ya está en otro grupo (si acepta, se cambia al tuyo)' : 'Sin grupo'));
      const acts = Panel.el('div', 'drow');
      const btn = Panel.btn('Invitar al grupo', '', () => {
        Net.sendCtl({ t: 'pinv', to: p.i }); btn.textContent = 'Invitación enviada ✓'; btn.disabled = true; Sfx.play('pickup2');
      });
      acts.append(btn); row.append(acts); b.append(row);
    }
  },
  // Alguien me invitó
  invited(from, name) {
    Sfx.play('pickup3');
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
    if (Trade.with || !$('inv').hidden) { UI.toast(`👥 ${name} te invitó a su grupo (abrí ☰ → Grupo)`); this.pending = { from, name }; return; }
    Panel.open('👥 Invitación', b => {
      b.append(Panel.el('p', '', `${name} te invita a su grupo.`));
      const acts = Panel.el('div', 'drow');
      acts.append(Panel.btn('✅ Aceptar', '', () => { Net.sendCtl({ t: 'pacc', from }); Panel.close(); UI.toast(`👥 Te uniste al grupo de ${name}`); }),
                  Panel.btn('Rechazar', 'sec', () => Panel.close()));
      b.append(acts);
    });
  },
  pending: null,
};

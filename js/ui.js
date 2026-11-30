// =====================================================================
//  INTERFAZ: menú (clase, nivel, equipo), botones, controles, avisos.
// =====================================================================

const UI = {
  init() {
    // Clases
    CLASSES.forEach((c, i) => {
      const b = document.createElement('button'); b.className = 'cls'; b.dataset.c = i;
      b.innerHTML = `<span class="ico">${c.e}</span><b>${c.n}</b><small class="sks">💨 Embestir · 💥 Sísmico · ${c.ski} ${c.sk}</small><small>${c.desc}</small><small class="sks2">Nv ${CONFIG.BUFF.lv}: ${c.bfi} ${c.bf} · Nv ${CONFIG.ULT.lv}: ${c.ulti} ${c.ult}</small>`;
      b.onclick = () => { Profile.data.cls = i; Profile.save(); this.refreshMenu(); };
      $('classes').append(b);
    });
    $('name').value = Profile.data.name;
    $('name').addEventListener('input', () => { Profile.data.name = $('name').value.trim().slice(0, 12); });
    this.refreshMenu();

    // Botones
    $('btnHost').onclick = () => Net.host('arena');
    $('btnAdv').onclick = () => Net.host('adventure');
    $('btnJoin').onclick = () => this.tryJoin();
    $('code').addEventListener('keydown', e => { if (e.key === 'Enter') this.tryJoin(); });
    $('btnStart').onclick = () => { Sim.startRound(); $('btnStart').blur(); };
    $('btnVoice').onclick = () => { Voice.toggle(); $('btnVoice').blur(); };
    $('btnCopy').onclick = () => this.invite();
    EMOTES.forEach((em, i) => {
      const b = document.createElement('button'); b.textContent = em;
      b.onclick = () => { Net.sendCtl({ t: 'e', e: i }); this.toggleEmotes(false); };
      $('emoBar').append(b);
    });
    QUICK.forEach((q, i) => {
      const b = document.createElement('button'); b.className = 'qc'; b.textContent = q;
      b.onclick = () => { Net.sendCtl({ t: 'qc', i }); this.toggleEmotes(false); };
      $('emoBar').append(b);
    });
    $('btnEmo').onclick = () => this.toggleEmotes($('emoBar').hidden);
    // Modo de la Arena (lo elige el anfitrión antes de empezar)
    $('btnMode').onclick = () => { Net.sendCtl({ t: 'amode', m: (Sim.arenaMode + 1) % ARENA_MODES.length }); $('btnMode').blur(); };
    $('btnAcct').onclick = () => AccountUI.open();
    $('btnForgot').onclick = () => AccountUI.recover();
    $('btnAch').onclick = $('pAch').onclick = () => { this.pause(false); Ach.open(); };
    $('btnWeek').onclick = () => this.showWeekly();
    const sala = new URLSearchParams(location.search).get('sala');
    if (sala) { $('code').value = sala.toUpperCase(); this.status('Elegí tu clase y tocá "Unirse"'); }

    // Cuenta y ranking
    if (!Account.available) { $('acct').hidden = true; $('btnRank').hidden = true; }
    $('btnLogin').onclick = () => this.doAuth('login');
    $('btnRegister').onclick = () => this.doAuth('register');
    $('accPass').addEventListener('keydown', e => { if (e.key === 'Enter') this.doAuth('login'); });
    $('btnLogout').onclick = () => Account.logout();
    $('btnRank').onclick = () => this.showRanking();
    $('panelClose').onclick = () => { if (Trade.with) Trade.cancel(); else Panel.close(); };
    $('npcBtn').onclick = () => { Town.talk(); $('npcBtn').blur(); };
    $('pTrade').onclick = () => { this.pause(false); Trade.pick(); };
    $('pParty').onclick = () => { this.pause(false); Party.open(); };
    $('pTown').onclick = () => { this.pause(false); Net.sendCtl({ t: 'travel', z: 0 }); };
    $('btnMusicMenu').onclick = $('pMusic').onclick = e => { Music.toggle(); this.musicButtons(); e.target.blur(); };
    $('pSfx').onclick = e => { Sfx.toggle(); this.musicButtons(); Sfx.play('pickup2'); e.target.blur(); };
    // Menú de pausa
    $('btnPause').onclick = () => this.pause(true);
    $('pResume').onclick = () => this.pause(false);
    $('pause').onclick = e => { if (e.target.id === 'pause') this.pause(false); };
    $('pExit').onclick = () => this.exitToMenu();
    addEventListener('keydown', e => { if (e.code === 'Escape' && document.body.classList.contains('playing')) this.pause($('pause').hidden); });
    // Volver a la sala de la que saliste
    let last = null; try { last = sessionStorage.getItem('emp-lastroom'); } catch (_) {}
    if (last && !sala) {
      $('btnRejoin').hidden = false; $('btnRejoin').textContent = `↩️ Volver a la sala ${last}`;
      $('btnRejoin').onclick = () => { $('code').value = last; this.tryJoin(); };
    }

    this.initKeyboard();
    this.initTouch();
    addEventListener('resize', () => this.layout());
    document.addEventListener('contextmenu', e => { if (document.body.classList.contains('playing')) e.preventDefault(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.body.classList.contains('playing')) this.keepAwake(); });
  },

  status(s) { $('status').textContent = s; },
  tryJoin() {
    const code = $('code').value.trim().toUpperCase();
    if (code.length !== 4) return this.status('Escribí el código de 4 letras');
    Net.join(code);
  },

  // ---------- Menú: nivel, clase y equipo ----------
  refreshMenu() {
    const lv = Profile.level, xp = Profile.data.xp;
    $('lvText').textContent = `⭐ Nivel ${lv}`;
    if (lv >= MAX_LEVEL) { $('lvBar').style.width = '100%'; $('lvNext').textContent = 'Nivel máximo'; }
    else {
      const a = xpForLevel(lv), b = xpForLevel(lv + 1);
      $('lvBar').style.width = Math.round((xp - a) / (b - a) * 100) + '%';
      $('lvNext').textContent = `${xp - a} / ${b - a} XP para nivel ${lv + 1}`;
    }
    document.querySelectorAll('.cls').forEach(b => b.classList.toggle('sel', +b.dataset.c === Profile.data.cls));
    const C = CLASSES[Profile.data.cls];
    $('skillBtn').querySelector('.ico').textContent = C.ski;
    $('skillBtn').querySelector('.nm').textContent = C.sk + (lv >= CONFIG.SKILL2_LV ? ' II' : '');
    $('ultBtn').querySelector('.ico').textContent = C.ulti;
    $('ultBtn').querySelector('.nm').textContent = C.ult;
    $('ultBtn').hidden = lv < CONFIG.ULT.lv;
    $('buffBtn').querySelector('.ico').textContent = C.bfi;
    $('buffBtn').querySelector('.nm').textContent = C.bf;
    $('buffBtn').hidden = lv < CONFIG.BUFF.lv;

    const box = $('equip'); box.textContent = '';
    for (const slot in ITEMS) {
      const row = document.createElement('div'); row.className = 'eqrow';
      const lab = document.createElement('div'); lab.className = 'eqlab'; lab.textContent = SLOT_NAMES[slot];
      const chips = document.createElement('div'); chips.className = 'eqchips';
      const cur = Profile.item(slot);
      for (const it of ITEMS[slot]) {
        const b = document.createElement('button'); b.className = 'eq';
        const locked = it.lv > lv;
        b.classList.toggle('sel', it.id === cur.id); b.disabled = locked;
        b.textContent = locked ? `🔒 ${it.e} Nv${it.lv}` : `${it.e} ${it.n}`;
        b.title = it.desc || '';
        b.onclick = () => { Profile.data.eq[slot] = it.id; Profile.save(); this.refreshMenu(); };
        chips.append(b);
      }
      const desc = document.createElement('small'); desc.className = 'eqdesc'; desc.textContent = cur.desc || '';
      row.append(lab, chips, desc); box.append(row);
    }
    const logged = Profile.account;
    $('acctOut').hidden = logged; $('acctIn').hidden = !logged;
    if (logged) $('acctName').textContent = Profile.data.name;
    $('name').hidden = logged;
    if (!logged && document.activeElement !== $('name')) $('name').value = Profile.data.name;
    const hasWings = !!Inventory.gear().wings;
    $('flyBtn').style.display = hasWings ? '' : 'none';
    $('lvChip').textContent = `⭐ Nv ${lv}` + (logged ? ' ☁️' : '');
  },

  // ---------- Experiencia ----------
  xpBuf: 0, xpTimer: null,
  gainXp(n, why, extra = {}) {
    const pet = Profile.item('pet');
    if (pet.xp && why !== 'ach') n = Math.round(n * (1 + pet.xp));   // bonus de la mascota
    if (why === 'kill' || why === 'boss') { Ach.bump('kills'); if (extra.mt) Ach.bump('kill_' + extra.mt); }
    if (why === 'boss') Ach.bump('bosses');
    if (extra.ev) Ach.bump('events');
    if (why === 'win') Ach.bump('wins');
    if (why === 'ko') Ach.bump('kos');
    if (why === 'dungeon') { Ach.dungeon(extra.di | 0); Inventory.dungeonGems(extra.di | 0); }
    Account.record(n, why);
    Inventory.onXp(n, why, extra);
    if (extra.mt) Quests.onKill(extra.mt);
    const up = Profile.addXp(n);
    if (why === 'ko') { this.toast(`💥 ¡KO! +${n} XP`, 'big'); Sfx.play('ko'); }
    else if (why === 'win') { this.toast(`🏆 ¡Ganaste! +${n} XP`, 'big'); Sfx.play('win'); }
    else if (why === 'boss') { this.toast(`👑 ¡Derrotaste a ${extra.mob}! +${n} XP`, 'big'); Sfx.play('win'); }
    else if (why === 'dungeon') { this.toast(`🏆 ¡Completaste ${extra.dn}! +${n} XP`, 'level'); Sfx.play('win'); Quests.onDungeon(); }
    else if (why === 'quest') { /* el aviso lo muestra Quests */ }
    else {
      this.xpBuf += n;
      if (!this.xpTimer) this.xpTimer = setTimeout(() => { this.toast(`+${this.xpBuf} XP`); this.xpBuf = 0; this.xpTimer = null; }, 1200);
    }
    if (up) {
      const un = Profile.unlockedAt(up).map(i => i.e + ' ' + i.n).join(', ');
      this.toast(`⭐ ¡Subiste a nivel ${up}!` + (un ? ` Desbloqueaste: ${un} (equipalo en el menú)` : ''), 'level');
      Net.sendCtl({ t: 'lv', lv: up }); Ach.bump('level', up, true);
      setTimeout(() => Sfx.play('levelup'), 400);
    }
    this.refreshMenu();
  },
  // ---------- Cuenta y ranking ----------
  async doAuth(kind) {
    const u = $('accUser').value.trim(), p = $('accPass').value;
    if (!u || !p) { $('acctMsg').textContent = '⚠️ Escribí usuario y contraseña'; return; }
    $('acctMsg').textContent = kind === 'login' ? 'Entrando...' : 'Creando cuenta...';
    try {
      await Account[kind](u, p);
      $('accPass').value = ''; $('acctMsg').textContent = '';
      this.status(kind === 'register' ? '¡Cuenta creada! Tu progreso ahora se guarda en la nube.' : `¡Hola de nuevo, ${Profile.data.name}!`);
    } catch (e) { $('acctMsg').textContent = '⚠️ ' + e.message; }
  },
  musicButtons() {
    $('btnMusicMenu').textContent = (Music.on ? '🎵 Música: sí' : '🔇 Música: no') + ' · ' + (Sfx.on ? '🔊 Sonidos: sí' : '🔈 Sonidos: no');
    $('pMusic').textContent = Music.on ? '🎵 Música: sí' : '🔇 Música: no';
    $('pSfx').textContent = Sfx.on ? '🔊 Sonidos: sí' : '🔈 Sonidos: no';
  },
  pause(show) {
    $('pause').hidden = !show;
    $('pExit').dataset.sure = ''; $('pExit').textContent = '🏠 Salir al menú principal';
    $('pWarn').textContent = S.isHost ? 'Sos el anfitrión: si salís, la partida se termina para todos.' : 'La partida sigue mientras estás en este menú.';
  },
  exitToMenu() {
    if (S.isHost && Sim.count() > 1 && !$('pExit').dataset.sure) {
      $('pExit').dataset.sure = '1'; $('pExit').textContent = '⚠️ Sí, salir y cerrar la sala'; return;
    }
    try { if (S.isHost) sessionStorage.removeItem('emp-lastroom'); else sessionStorage.setItem('emp-lastroom', S.roomCode); } catch (_) {}
    Account.flush();
    setTimeout(() => { location.href = location.pathname; }, 150);
  },
  cloudStatus(t) { $('cloudState').textContent = t; },
  async showRanking() {
    const panel = $('rankPanel');
    if (!panel.hidden && panel.dataset.k === 'g') { panel.hidden = true; return; }
    panel.hidden = false; panel.dataset.k = 'g'; panel.textContent = 'Cargando...';
    try {
      const top = await Account.ranking();
      panel.textContent = '';
      if (!top.length) panel.textContent = 'Todavía no hay nadie. ¡Creá una cuenta y sé el primero!';
      top.forEach((r, i) => {
        const row = document.createElement('div');
        row.className = 'rk' + (Profile.account && r.username === Profile.data.name ? ' me' : '');
        row.textContent = `${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${r.username} · Nv ${levelFromXp(r.xp)} · 🏆 ${r.wins} · 💥 ${r.kos}`;
        panel.append(row);
      });
    } catch (e) { panel.textContent = '⚠️ ' + e.message; }
  },
  classBuffToast(c, from) {
    const C = CLASSES[c]; if (!C) return;
    this.toast(`${C.bfi} ${C.bf} ${CONFIG.BUFF.dur} s` + (from ? ` (de ${from})` : ''), 'buff', C.bfc);
    this.flash(C.bfc);
  },
  eventAlert(e) {
    const Z = WORLD.ZONES[e.z];
    this.toast(`🚨 ¡EVENTO! Apareció el Coloso Ancestral Nv ${e.lv} en ${Z.e} ${Z.n} · mirá el 🚨 en el minimapa`, 'big');
    this.flash('#b48cff'); Sfx.play('warn');
    if (navigator.vibrate) navigator.vibrate([100, 60, 100, 60, 200]);
  },
  async showWeekly() {
    const panel = $('rankPanel');
    if (!panel.hidden && panel.dataset.k === 'w') { panel.hidden = true; return; }
    panel.hidden = false; panel.dataset.k = 'w'; panel.textContent = 'Cargando...';
    try {
      const d = await Account.weekly();
      panel.textContent = '';
      const h = Math.max(0, d.ends), days = Math.floor(h / 86400), hrs = Math.floor(h % 86400 / 3600);
      panel.append(Object.assign(document.createElement('div'), { className: 'rkh', textContent: `📅 Esta semana · termina en ${days} d ${hrs} h · premio top 3: 👑 cofre dorado, 💎 3 joyas y 🪙 500` }));
      if (!d.top.length) panel.append('Nadie sumó experiencia esta semana todavía. ¡Arrancá vos!');
      d.top.forEach((r, i) => {
        const row = document.createElement('div');
        row.className = 'rk' + (Profile.account && r.username === Profile.data.name ? ' me' : '');
        row.textContent = `${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${r.username} · +${r.week_xp} XP`;
        panel.append(row);
      });
      if (d.last.length) {
        panel.append(Object.assign(document.createElement('div'), { className: 'rkh', textContent: '🏆 Campeones de la semana pasada: ' + d.last.map((r, i) => ['🥇', '🥈', '🥉'][i] + ' ' + r.username).join('  ') }));
        if (Profile.account && d.last.some(r => r.username === Profile.data.name)) {
          const b = document.createElement('button'); b.textContent = '🎁 Cobrar mi premio semanal';
          b.onclick = async () => {
            try {
              const r = await Account.api('items', { action: 'weeklyprize' }); Inventory.fromServer(r.items, r.gold, r.potions, r.gems);
              this.toast(`🏆 ¡Premio del puesto ${r.place}! ${ItemsCore.emoji(r.item)} ${ItemsCore.name(r.item)}, 💎 3 y 🪙 500`, 'level'); Sfx.play('win'); b.remove();
            } catch (e) { b.textContent = '⚠️ ' + e.message; b.disabled = true; }
          };
          panel.append(b);
        }
      }
      if (!Profile.account) panel.append(Object.assign(document.createElement('div'), { className: 'rkh', textContent: 'Creá una cuenta para entrar al ranking semanal.' }));
    } catch (e) { panel.textContent = '⚠️ ' + e.message; }
  },
  buffToast(ty, from) {
    const P = POWERUPS[ty];
    this.toast(`${P.e} ¡${P.n}!` + (P.dur ? ` ${P.dur} s` : ' Todo recargado') + (from ? ` (de ${from})` : ''), 'buff', P.color);
    this.flash(P.color);
    if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
  },
  flash(color) {
    const f = $('flash');
    f.style.boxShadow = `inset 0 0 90px 30px ${color}`;
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  },
  toast(text, kind = '', color) {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
    if (color) t.style.background = color;
    $('toasts').append(t);
    setTimeout(() => t.remove(), kind === 'level' ? 4500 : 2200);
  },

  // ---------- Partida ----------
  enterGame() {
    $('menu').hidden = true; $('game').hidden = false;
    window.scrollTo(0, 0); // el menú es largo: volver arriba para que se vea la barra
    $('roomInfo').innerHTML = 'Sala: <b>' + S.roomCode + '</b>';
    $('btnStart').hidden = !S.isHost;
    document.body.classList.add('playing');
    this.keepAwake(); this.layout();
    requestAnimationFrame(t => this.loop(t));
  },
  layout() {
    const top = ($('hud').getBoundingClientRect().bottom + 4) + 'px';
    $('touch').style.top = top;
    if (document.body.classList.contains('touch')) $('view').style.top = top;
  },
  frameN: 0,
  loop(t) {
    requestAnimationFrame(t2 => this.loop(t2));
    const now = performance.now();
    const { me, follow } = Render.frame(now);
    const v = S.view;
    const adv = v.mode === 'adventure';
    if (adv) this.adventureHud(me);
    else { $('hpbar').hidden = true; }
    $('potBtn').hidden = !adv; $('qtrack').hidden = !adv;
    $('pParty').hidden = !adv; $('pTown').hidden = !adv;
    const showMode = S.isHost && !adv && v.st === 'lobby';
    if ($('btnMode').hidden === showMode) { $('btnMode').hidden = !showMode; this.layout(); }
    if (showMode) { const M = ARENA_MODES[v.am || 0], t = `${M.e} ${M.n}`; if ($('btnMode').textContent !== t) $('btnMode').textContent = t; }
    if (adv && me && me.party && !this.partied) { this.partied = true; Ach.bump('party', 1, true); }
    Town.update(me);
    Music.setMode(adv ? (me && v.mobs.some(m => m[4] > 0 && m[6] !== 3 && Math.hypot(m[2] - me.x, m[3] - me.y) < 500) ? 'battle' : 'menu')
                      : (v.st === 'play' || v.st === 'countdown' ? 'battle' : 'menu'));
    if (v.m !== this.lastMsg) {           // pitidos de la cuenta regresiva
      if (v.st === 'countdown' && /^[123]$/.test(v.m)) Sfx.play('beep');
      else if (v.st === 'play' && this.lastSt === 'countdown') Sfx.play('go');
      this.lastMsg = v.m; this.lastSt = v.st;
    }
    const wake = adv && me && me.a && WORLD.inDungeon(me.x) && v.dg && v.dg[3] > 0 ? `⚔️ Los monstruos despiertan en ${v.dg[3]}` : '';
    $('msg').textContent = v.m || wake || (adv ? (me && !me.a ? `💀 Moriste · revivís en el pueblo en ${me.respawn}` : '')
                                       : (v.st === 'play' && me && !me.a && follow ? '💀 Te caíste · mirando a ' + follow.n : ''));
    if (me) {
      setCd($('dashBtn'), me.d, 'rgba(255,122,61,.92)');
      setCd($('skillBtn'), me.k, '#5b3fd1');
      setCd($('quakeBtn'), me.qk, '#c0392b');
      setCd($('flyBtn'), me.fk, '#2a9d8f');
      setCd($('ultBtn'), me.uk, '#d4a017');
      setCd($('buffBtn'), me.bk, CLASSES[me.cl] ? CLASSES[me.cl].bfc + 'dd' : '#888');
    }
    // Tus potenciadores activos: cartel con el tiempo y borde de la pantalla del color
    const parts = []; let glow = '';
    if (me && me.a) [0, 1, 3].forEach((k, j) => { if (me.bt[j] > 0) { parts.push(`${POWERUPS[k].e} ${me.bt[j]}s`); glow = glow || POWERUPS[k].color; } });
    if (me && me.a) me.cbt.forEach((t, k) => { if (t > 0) { parts.push(`${CLASSES[k].bfi} ${t}s`); glow = glow || CLASSES[k].bfc; } });
    const bt = parts.join('   '), bb = $('buffs');
    if (bb.dataset.t !== bt) { bb.dataset.t = bt; bb.textContent = bt; bb.hidden = !bt; }
    $('glow').style.boxShadow = glow ? `inset 0 0 ${45 + Math.sin(now / 140) * 15}px ${10 + Math.sin(now / 140) * 4}px ${glow}` : 'none';
    if (++this.frameN % 6 === 0) this.drawMini();
    if (this.frameN % 15 === 0) { this.updateBoard(); this.updateFeed(); }
  },
  updateBoard() {
    const b = $('board'); b.textContent = '';
    for (const p of [...S.view.p].sort((a, c) => c.s - a.s)) {
      const chip = document.createElement('div'); chip.className = 'chip';
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = p.c;
      const cl = CLASSES[p.cl] ? CLASSES[p.cl].e + ' ' : '';
      const mate = Party.isMate(p) || (p.i === S.myId && p.party);
      if (p.team >= 0 && S.view.mode !== 'adventure') dot.style.background = p.team ? '#4dabff' : '#ff4d4d';
      const king = S.view.mode !== 'adventure' && ARENA_MODES[S.view.am || 0].id === 'king';
      chip.append(dot, document.createTextNode((mate ? '👥 ' : '') + cl + p.n + (S.view.mode === 'adventure' ? ` · Nv${p.lv}` : ' · ' + p.s) + (king ? ` · 👑${p.hill}s` : '') + (p.a ? '' : ' 💀')));
      if (mate && S.view.mode === 'adventure') {   // vida de tus compañeros de grupo
        chip.classList.add('mate');
        const hb = document.createElement('i'); hb.className = 'mhp'; hb.style.width = Math.max(0, p.hpPct) + '%'; chip.append(hb);
      }
      b.append(chip);
    }
  },
  updateFeed() {
    const f = $('feed'); const txt = S.view.f.join('\n');
    if (f.dataset.t !== txt) { f.dataset.t = txt; f.textContent = ''; for (const line of S.view.f) { const d = document.createElement('div'); d.textContent = line; f.append(d); } }
  },
  // ---------- Aventura ----------
  zoneNow: -1,
  adventureHud(me) {
    $('btnStart').hidden = true;
    if (!me) return;
    $('hpbar').hidden = false;
    $('hpfill').style.width = me.hpPct + '%';
    $('hptext').textContent = `❤️ ${me.hp} / ${me.maxHp}`;
    const inDg = WORLD.inDungeon(me.x), zi = inDg ? 99 : WORLD.zoneIndex(me.x, me.y);
    if (zi !== this.zoneNow) {
      this.zoneNow = zi;
      // Logros de zona: solo si tenés el nivel de la zona (no vale ir corriendo con nivel bajo)
      const ZZ = WORLD.ZONES[zi], okLv = ZZ && (me.lv || 1) >= ZZ.lv[0];
      if (ZZ && ZZ.id === 'ruins' && okLv) Ach.bump('ruins', 1, true);
      if (zi >= 7 && zi < 99 && okLv) Ach.bump('farzone', zi, true);
      const D = inDg && S.view.dg ? DUNGEON.LIST[S.view.dg[0]] : null;
      const Z = inDg ? { e: D ? D.e : '🗝️', n: D ? D.n : 'Mazmorra', lv: [D ? D.lv : 1, D ? D.bossLv : 1] } : WORLD.ZONES[zi], b = $('zoneban'), lv = me.lv || 1;
      b.innerHTML = '';
      b.append(`${Z.e} ${Z.n}`);
      const sm = document.createElement('small');
      sm.textContent = inDg ? 'Limpiá cada sala para abrir la puerta · ¡cuidado con el vacío!'
        : Z.safe ? 'Zona segura · te curás rápido' : `Monstruos Nv ${Z.lv[0]}–${Z.lv[1]}` + (lv < Z.lv[0] - 1 ? ' · ⚠️ ¡Peligroso para tu nivel!' : '');
      b.append(sm);
      b.hidden = true; void b.offsetWidth; b.hidden = false;
      clearTimeout(this.zoneT); this.zoneT = setTimeout(() => { b.hidden = true; }, 3300);
    }
  },
  drawMiniWorld(g, Sz) {
    const me = S.view.p.find(p => p.i === S.myId);
    if (me && WORLD.inDungeon(me.x)) return this.drawMiniDungeon(g, Sz);
    const c = Sz / 2, k = (Sz / 2 - 4) / WORLD.R;
    const cols = ['#8f8a94', '#3f8f3a', '#4a5a33', '#d9b46a', '#3a2a2a', '#dbe8f4', '#4a4552', '#1f5a2a', '#a0522d', '#231a2e', '#5a7f99', '#141014', '#e8e4d6', '#12081c'];
    for (let i = WORLD.ZONES.length - 1; i >= 0; i--) { g.beginPath(); g.arc(c, c, WORLD.ZONES[i].r1 * k, 0, 7); g.fillStyle = cols[i]; g.fill(); }
    for (const b of S.view.bosses) { g.font = '18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = b[2] ? 1 : 0.35; g.fillText('💀', c + b[0] * k, c + b[1] * k); g.globalAlpha = 1; }
    g.fillStyle = '#ff3030';
    for (const m of S.view.mobs) if (m[6] !== 3) g.fillRect(c + m[2] * k - 2, c + m[3] * k - 2, 4, 4);
    if (S.view.ev) { g.font = '22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 200); g.fillText('🚨', c + S.view.ev[0] * k, c + S.view.ev[1] * k); g.globalAlpha = 1; }
    for (const p of S.view.p) {
      if (!p.a) continue;
      g.beginPath(); g.arc(c + p.x * k, c + p.y * k, p.i === S.myId ? 7 : 5, 0, 7); g.fillStyle = p.c; g.fill();
      if (p.i === S.myId) { g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
      else if (Party.isMate(p)) { g.lineWidth = 3; g.strokeStyle = '#69db7c'; g.stroke(); }
    }
  },
  // Minimapa de la mazmorra: las 3 salas en fila
  drawMiniDungeon(g, Sz) {
    const w = DUNGEON.GAP * 2 + DUNGEON.ROOM_R * 2 + 100, k = (Sz - 10) / w, ox = DUNGEON.room(0).x - DUNGEON.ROOM_R - 50, cy = Sz / 2;
    const X = x => 5 + (x - ox) * k, Y = y => cy + (y - DUNGEON.O.y) * k, dg = S.view.dg || [0, 0, 0];
    g.fillStyle = '#4a4058';
    g.fillRect(X(DUNGEON.room(0).x), cy - DUNGEON.CORR * k, (DUNGEON.GAP * 2) * k, DUNGEON.CORR * 2 * k);
    for (let r = 0; r < DUNGEON.ROOMS; r++) {
      const c = DUNGEON.room(r); g.beginPath(); g.arc(X(c.x), cy, DUNGEON.ROOM_R * k, 0, 7);
      g.fillStyle = r < dg[1] || dg[2] ? '#3f6b4a' : '#5a4a6a'; g.fill();
      if (r === 2) { g.font = '16px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(dg[2] ? '🌀' : '💀', X(c.x), cy); }
    }
    g.fillStyle = '#ff3030';
    for (const m of S.view.mobs) if (m[6] !== 3) g.fillRect(X(m[2]) - 2, Y(m[3]) - 2, 4, 4);
    for (const p of S.view.p) {
      if (!p.a || !WORLD.inDungeon(p.x)) continue;
      g.beginPath(); g.arc(X(p.x), Y(p.y), p.i === S.myId ? 6 : 4, 0, 7); g.fillStyle = p.c; g.fill();
      if (p.i === S.myId) { g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
    }
  },
  drawMini() {
    const mini = $('mini'), g = mini.getContext('2d'), Sz = mini.width, c = Sz / 2, k = (Sz / 2 - 6) / CONFIG.MAXR;
    g.clearRect(0, 0, Sz, Sz);
    if (S.view.mode === 'adventure') return this.drawMiniWorld(g, Sz);
    g.beginPath(); g.arc(c, c, Sz / 2 - 2, 0, 7); g.fillStyle = 'rgba(180,50,0,.75)'; g.fill();
    g.beginPath(); g.arc(c, c, S.view.r * k, 0, 7); g.fillStyle = 'rgba(75,69,98,.95)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = '#ffd27a'; g.stroke();
    for (const u of S.view.u) { g.fillStyle = POWERUPS[u[2]].color; g.fillRect(c + u[0] * k - 3, c + u[1] * k - 3, 6, 6); }
    for (const p of S.view.p) {
      if (!p.a) continue;
      g.beginPath(); g.arc(c + p.x * k, c + p.y * k, p.i === S.myId ? 9 : 7, 0, 7);
      g.fillStyle = p.c; g.fill();
      if (p.i === S.myId) { g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    }
  },
  toggleEmotes(show) {
    $('emoBar').hidden = !show; $('btnEmo').classList.toggle('off', !show); $('btnEmo').blur(); this.layout();
  },
  voiceButton(muted) {
    $('btnVoice').textContent = muted ? '🔇 Mute' : '🎙️ Voz ON';
    $('btnVoice').classList.toggle('off', muted);
  },
  invite() {
    $('btnCopy').blur();
    const link = location.origin + location.pathname + '?sala=' + S.roomCode;
    if (!location.protocol.startsWith('http')) return alert('Código de sala: ' + S.roomCode);
    if (navigator.share) { navigator.share({ title: 'Empujón', text: '¡Entrá a mi sala de Empujón!', url: link }).catch(() => {}); return; }
    navigator.clipboard.writeText(link).then(() => { $('btnCopy').textContent = '¡Copiado!'; setTimeout(() => $('btnCopy').textContent = 'Invitar', 1500); });
  },
  keepAwake() { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); },

  // ---------- Teclado ----------
  initKeyboard() {
    const K = S.keys;
    const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
    const PRESS = { Space: 'dash', KeyE: 'sk', KeyK: 'sk', KeyQ: 'sq', KeyL: 'sq', KeyF: 'fl', ShiftLeft: 'fl', KeyR: 'ul', KeyG: 'bf' };
    addEventListener('keydown', e => {
      if (document.activeElement.tagName === 'INPUT') return;
      if (PRESS[e.code]) { e.preventDefault(); if (!e.repeat) { K[PRESS[e.code]]++; Net.sendInput(); } return; }
      if (/^Digit[1-8]$/.test(e.code) && !e.repeat) { Net.sendCtl({ t: 'e', e: +e.code.slice(5) - 1 }); return; }
      if (e.code === 'KeyH' && !e.repeat) { Inventory.usePotion(); return; }
      if (e.code === 'KeyT' && !e.repeat) { Town.talk(); return; }
      if (e.code === 'KeyP' && !e.repeat && S.view.mode === 'adventure') { Party.open(); return; }
      const k = MAP[e.code];
      if (k) { e.preventDefault(); if (!K[k]) { K[k] = 1; Net.sendInput(); } }
    });
    addEventListener('keyup', e => { const k = MAP[e.code]; if (k) { K[k] = 0; Net.sendInput(); } });
    addEventListener('blur', () => { K.up = K.down = K.left = K.right = 0; Net.sendInput(); });
  },

  // ---------- Pantalla táctil ----------
  initTouch() {
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');
    const K = S.keys, stick = { id: null, ox: 0, oy: 0 };
    const zone = $('stickZone'), base = $('stickBase'), knob = $('stickKnob');
    const move = e => {
      let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy), max = 50;
      if (d > max) { dx *= max / d; dy *= max / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      let jx = +(dx / max).toFixed(2), jy = +(dy / max).toFixed(2);
      if (d < 8) jx = jy = 0;
      if (Math.abs(jx - K.jx) + Math.abs(jy - K.jy) > 0.06 || (!jx && !jy && (K.jx || K.jy))) { K.jx = jx; K.jy = jy; Net.sendInput(); }
    };
    zone.addEventListener('pointerdown', e => {
      e.preventDefault(); if (stick.id !== null) return;
      stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY;
      try { zone.setPointerCapture(e.pointerId); } catch (_) {}
      const r = zone.getBoundingClientRect();
      base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px';
      base.style.display = 'block'; $('stickHint').style.display = 'none'; move(e);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === stick.id) move(e); });
    const end = e => { if (e.pointerId !== stick.id) return; stick.id = null; base.style.display = 'none'; K.jx = K.jy = 0; Net.sendInput(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const tap = (el, key) => el.addEventListener('pointerdown', e => {
      e.preventDefault(); K[key]++; Net.sendInput();
      el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 120);
      if (navigator.vibrate) navigator.vibrate(30);
    });
    tap($('dashBtn'), 'dash'); tap($('skillBtn'), 'sk'); tap($('quakeBtn'), 'sq'); tap($('flyBtn'), 'fl'); tap($('ultBtn'), 'ul'); tap($('buffBtn'), 'bf');
    $('potBtn').addEventListener('pointerdown', e => { e.preventDefault(); Inventory.usePotion(); });
  },
};

function setCd(el, frac, color) {
  const pct = Math.round((1 - frac) * 100);
  el.style.background = frac > 0 ? `conic-gradient(${color} ${pct}%, rgba(40,30,55,.9) ${pct}%)` : color;
}

// =====================================================================
//  SIMULACIÓN: física, habilidades, potenciadores, experiencia.
//  Solo la corre el anfitrión; los demás reciben el resultado por la red.
// =====================================================================

const Sim = {
  players: {}, conns: {}, shots: [], pickups: [], pendingFx: [], tickCount: 0, lastMetaStr: '',
  game: { state: 'lobby', r: CONFIG.MAXR, timer: 0, t: 0, msg: 'Practicá: el anfitrión empieza', feed: [] },
  spawnIn: 1, mode: 'arena', ults: [],

  count() { return Object.keys(this.players).length; },

  addPlayer(id, info) {
    const used = Object.values(this.players).map(p => p.color);
    const color = COLORS.find(c => !used.includes(c)) || COLORS[0];
    const lv = Math.max(1, Math.min(MAX_LEVEL, info.lv | 0));
    const eq = {};
    for (const slot in ITEMS) {
      const it = ITEMS[slot].find(i => i.id === (info.eq || {})[slot]);
      eq[slot] = it && it.lv <= lv ? it : ITEMS[slot][0];
    }
    const gear = this.cleanGear(info.gear);
    this.players[id] = {
      id, name: String(info.n || 'Jugador').slice(0, 12), color, cls: (info.c >>> 0) % CLASSES.length, lv, eq,
      gear, gs: ItemsCore.gearStats(gear),
      x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: 1, alive: this.game.state === 'lobby', fall: 0, score: 0,
      cd: 0, kcd: 0, qcd: 0, fcd: 0, ucd: 0, fly: 0, buff: [0, 0, 0, 0], input: {}, last: {},
      emo: -1, emoT: 0, voice: 0, hitBy: null, hitT: -99, aliveT: 0,
    };
  },
  cleanGear(g) {
    const out = {};
    for (const s of ItemsCore.SLOT_IDS) { const it = ItemsCore.clean(g && g[s], s); if (it) out[s] = it; }
    return out;
  },
  removePlayer(id) { delete this.conns[id]; delete this.players[id]; },
  setInput(id, k) { const p = this.players[id]; if (p) p.input = k || {}; },
  handleCtl(id, d) {
    const p = this.players[id]; if (!p) return;
    if (d.t === 'e') { p.emo = (d.e >>> 0) % EMOTES.length; p.emoT = 2.5; }
    else if (d.t === 'v') p.voice = d.v ? 1 : 0;
    else if (d.t === 'lv') p.lv = Math.max(p.lv, Math.min(MAX_LEVEL, d.lv | 0));
    else if (d.t === 'gear') { p.gear = this.cleanGear(d.gear); p.gs = ItemsCore.gearStats(p.gear); }
    else if (d.t === 'heal' && this.mode === 'adventure') PvE.heal(p);
    else if (d.t === 'dungeon' && this.mode === 'adventure' && DUNGEON.LIST[d.d] &&
             Math.hypot(p.x - WORLD.NPCS[2].x, p.y - WORLD.NPCS[2].y) < WORLD.NPC_RANGE + 40) PvE.enterDungeon(p, d.d | 0);
    // Mensajes entre jugadores (comercio): el anfitrión solo los reenvía
    else if (d.t === 'relay' && this.players[d.to]) Net.sendTo(d.to, { t: 'relay', from: id, name: p.name, m: d.m });
  },

  // Estadísticas finales = clase × objetos equipados × potenciadores
  mass(p)  { return CLASSES[p.cls].mass * p.gs.mass * (p.buff[3] > 0 ? 3 : 1); },
  accel(p) { return CLASSES[p.cls].acc * p.gs.speed * (p.buff[0] > 0 ? 1.45 : 1) * (p.fly > 0 ? p.gs.flySpeed : 1); },
  knock(p) { return p.gs.knock * (p.buff[1] > 0 ? 1.6 : 1); },
  cdr(p)   { return p.gs.cdr; },

  placePlayers() {
    const ps = Object.values(this.players);
    ps.forEach((p, i) => {
      const a = i / ps.length * Math.PI * 2;
      p.x = Math.cos(a) * CONFIG.MAXR * 0.55; p.y = Math.sin(a) * CONFIG.MAXR * 0.55;
      p.fx = -Math.cos(a); p.fy = -Math.sin(a);
      p.vx = p.vy = 0; p.alive = true; p.cd = p.kcd = p.qcd = p.fcd = p.fly = p.ucd = 0; p.fall = 0;
      p.buff = [0, 0, 0, 0]; p.hitBy = null; p.aliveT = 0;
    });
    this.shots = [];
  },
  startRound() {
    const g = this.game;
    if (g.state === 'countdown' || g.state === 'play') return;
    g.r = CONFIG.MAXR; this.placePlayers(); this.pickups = []; this.spawnIn = 1.5; this.ults = [];
    g.state = 'countdown'; g.timer = 3; g.feed = [];
  },
  // El juego avanza según el tiempo real, aunque el celu vaya lento
  start() {
    let last = performance.now(), acc = 0;
    setInterval(() => {
      const now = performance.now(); acc += Math.min(0.25, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) { this.tick(); acc -= 1 / 60; }
    }, 1000 / 60);
  },

  award(id, n, why) { if (this.players[id]) Net.sendTo(id, { t: 'xp', n, why }); },
  hit(q, byId) { q.hitBy = byId; q.hitT = this.game.t; },
  feed(txt) { this.game.feed.push({ txt, t: 4 }); if (this.game.feed.length > 4) this.game.feed.shift(); },
  // Efectos (imagen y sonido): 0 sísmico, 1 sombra, 2 impacto, 4 potenciador (extra = cuál), 5 embestida (extra = dirección),
  // 7 disparo (extra = proyectil), 8 cayó a la lava, 9 empezó a volar
  addFx(ty, x, y, extra = 0) { const f = [ty, Math.round(x), Math.round(y), extra]; this.pendingFx.push(f); S.newFx.push(f); },

  shoot(p, ty, off = 0, opt = {}) {
    const D = SHOTS[ty], c = Math.cos(off), s = Math.sin(off);
    const fx = p.fx * c - p.fy * s, fy = p.fx * s + p.fy * c;
    this.shots.push({ x: p.x + fx * 26, y: p.y + fy * 26, vx: fx * D.speed, vy: fy * D.speed,
                      o: p.id, ty, life: D.life, k: this.knock(p), pierce: !!opt.pierce, hits: [] });
    this.addFx(7, p.x, p.y, ty);
  },
  quake(p, ps) {               // 💥 Sísmico: lo tienen todas las clases
    const Q = CONFIG.QUAKE; p.qcd = Q.cd * this.cdr(p);
    if (this.mode === 'adventure') return PvE.quake(p);
    let any = false;
    for (const q of ps) if (q !== p && q.alive && q.fly <= 0) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < Q.radius) {
        const f = (Q.power * (1 - d / Q.radius) + Q.min) * this.knock(p) / this.mass(q);
        q.vx += dx / d * f; q.vy += dy / d * f; this.hit(q, p.id); any = true;
      }
    }
    if (any) this.award(p.id, XP.hit);
    this.addFx(0, p.x, p.y);
  },
  skill(p) {                   // habilidad propia de cada clase (mejora en el nivel 10)
    p.kcd = CLASSES[p.cls].cd * this.cdr(p);
    const up = p.lv >= CONFIG.SKILL2_LV;
    if (p.cls === 0) this.shoot(p, 2, 0, { pierce: up });
    else if (p.cls === 1) { if (up) for (const a of [-0.26, 0, 0.26]) this.shoot(p, 0, a); else this.shoot(p, 0); }
    else if (p.cls === 2) {
      this.addFx(1, p.x, p.y); p.x += p.fx * 180; p.y += p.fy * 180; this.addFx(1, p.x, p.y);
      if (this.mode === 'adventure') PvE.aoe(p, p.x, p.y, up ? 110 : 70, DMG.shadow * (up ? 1.4 : 1), 300);   // aparece golpeando
      else if (up) this.ultHit(p, p.x, p.y, 100, 0, 520);
    }
    else { if (up) for (const a of [-0.17, 0, 0.17]) this.shoot(p, 1, a); else this.shoot(p, 1); }
  },
  // ---------- Habilidad definitiva (nivel 5; mejora en el 15) ----------
  ultCd(p) { return CONFIG.ULT.cd * (p.lv >= CONFIG.ULT.lv2 ? 0.7 : 1) * this.cdr(p); },
  ultimate(p) {
    const big = p.lv >= CONFIG.ULT.lv2 ? 1.25 : 1, ax = p.x + p.fx * 260, ay = p.y + p.fy * 260;
    p.ucd = this.ultCd(p);
    if (p.cls === 0) this.ults.push({ k: 'spin', o: p.id, t: 2.5, tick: 0, r: 115 * big });
    else if (p.cls === 1) { this.ults.push({ k: 'meteor', o: p.id, x: ax, y: ay, t: 0.9, r: 140 * big }); this.addFx(10, ax, ay, Math.round(140 * big)); }
    else if (p.cls === 2) { p.buff[0] = Math.max(p.buff[0], 4 * big); p.buff[1] = Math.max(p.buff[1], 4 * big); p.cd = 0; }
    else this.ults.push({ k: 'rain', o: p.id, x: ax, y: ay, t: 1.8, tick: 0, r: 150 * big });
    this.addFx(14, p.x, p.y, p.cls);
  },
  updateUlts(dt) {
    for (const u of this.ults) {
      const p = this.players[u.o]; u.t -= dt;
      if (!p || !p.alive) { u.t = 0; continue; }
      if (u.k === 'spin') {
        u.tick -= dt;
        if (u.tick <= 0) { u.tick = 0.25; this.ultHit(p, p.x, p.y, u.r, 0.5, 420); this.addFx(15, p.x, p.y, Math.round(u.r)); }
      } else if (u.k === 'rain') {
        u.tick -= dt;
        if (u.tick <= 0) { u.tick = 0.3; this.ultHit(p, u.x, u.y, u.r, 0.7, 260); this.addFx(16, u.x, u.y, Math.round(u.r)); }
      } else if (u.k === 'meteor' && u.t <= 0) { this.ultHit(p, u.x, u.y, u.r, 3, 1100); this.addFx(17, u.x, u.y, Math.round(u.r)); }
    }
    this.ults = this.ults.filter(u => u.t > 0);
  },
  // Golpe en área: en la Aventura daña monstruos; en la Arena empuja jugadores
  ultHit(p, x, y, r, mult, push) {
    if (this.mode === 'adventure') { if (mult) PvE.aoe(p, x, y, r, mult, push); return; }
    for (const q of Object.values(this.players)) {
      if (q === p || !q.alive || q.fly > 0) continue;
      const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < r + CONFIG.PR) { const f = push * this.knock(p) / this.mass(q); q.vx += dx / d * f; q.vy += dy / d * f; this.hit(q, p.id); }
    }
  },
  spawnPickup() {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * this.game.r * 0.85;
    this.pickups.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, ty: Math.floor(Math.random() * POWERUPS.length) });
  },
  applyPickup(p, ty) {
    if (ty === 2) { p.cd = p.kcd = p.qcd = p.fcd = 0; }
    else p.buff[ty] = POWERUPS[ty].dur;
  },

  // Mueve a un jugador según lo que toca (devuelve false si está cayendo a la lava)
  movePlayer(p, dt, frozen, ps) {
    if (p.emoT > 0) { p.emoT -= dt; if (p.emoT <= 0) p.emo = -1; }
    if (!p.alive) { p.fall = Math.max(0, p.fall - dt * 1.5); return false; }
    for (let b = 0; b < 4; b++) if (p.buff[b] > 0) p.buff[b] -= dt;
    const i = p.input || {};
    let ax = (i.right ? 1 : 0) - (i.left ? 1 : 0), ay = (i.down ? 1 : 0) - (i.up ? 1 : 0);
    let l = Math.hypot(ax, ay); if (l) { ax /= l; ay /= l; }
    if (i.jx || i.jy) { ax = i.jx; ay = i.jy; l = Math.hypot(ax, ay); }
    if (l > 0.15) { p.fx = ax / l; p.fy = ay / l; }
    const cdr = this.cdr(p);
    if (!frozen) {
      const acc = this.accel(p);
      p.vx += ax * acc * dt; p.vy += ay * acc * dt;
      if ((i.dash || 0) !== (p.last.dash || 0) && p.cd <= 0) {
        p.vx += p.fx * CONFIG.DASH.power; p.vy += p.fy * CONFIG.DASH.power; p.cd = CONFIG.DASH.cd * cdr;
        this.addFx(5, p.x, p.y, Math.round(Math.atan2(p.fx, p.fy) * 100));
      }
      if ((i.sk || 0) !== (p.last.sk || 0) && p.kcd <= 0) this.skill(p);
      if ((i.sq || 0) !== (p.last.sq || 0) && p.qcd <= 0) this.quake(p, ps);
      if ((i.ul || 0) !== (p.last.ul || 0) && p.ucd <= 0 && p.lv >= CONFIG.ULT.lv) this.ultimate(p);
      if ((i.fl || 0) !== (p.last.fl || 0) && p.fcd <= 0 && p.gs.fly > 0 && p.fly <= 0) {
        p.fly = p.gs.fly; p.fcd = CONFIG.FLY_CD * cdr; this.addFx(9, p.x, p.y);
      }
    }
    p.last = { dash: i.dash || 0, sk: i.sk || 0, sq: i.sq || 0, fl: i.fl || 0, ul: i.ul || 0 };
    p.ucd = Math.max(0, p.ucd - dt);
    p.cd = Math.max(0, p.cd - dt); p.kcd = Math.max(0, p.kcd - dt); p.qcd = Math.max(0, p.qcd - dt);
    p.fcd = Math.max(0, p.fcd - dt); p.fly = Math.max(0, p.fly - dt);
    const f = Math.pow(CONFIG.FRICTION, dt); p.vx *= f; p.vy *= f;
    p.x += p.vx * dt; p.y += p.vy * dt;
    return true;
  },
  // Proyectiles: en la arena empujan jugadores; en la aventura los maneja pve.js
  updateShots(ps, dt) {
    if (this.mode === 'adventure') return PvE.updateShots(ps, dt);
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      for (const q of ps) {
        if (q.id === s.o || !q.alive || q.fly > 0 || s.hits.includes(q.id)) continue;
        if (Math.hypot(q.x - s.x, q.y - s.y) < CONFIG.PR + SHOTS[s.ty].rad * (s.pierce ? 1.3 : 1)) {
          const sp = Math.hypot(s.vx, s.vy) || 1, k = SHOTS[s.ty].knock * s.k / this.mass(q);
          q.vx += s.vx / sp * k; q.vy += s.vy / sp * k; s.hits.push(q.id);
          if (!s.pierce) s.life = 0;
          this.hit(q, s.o); this.award(s.o, XP.hit); this.addFx(2, s.x, s.y); if (!s.pierce) break;
        }
      }
    }
    this.shots = this.shots.filter(s => s.life > 0);

  },
  // Choques entre jugadores (los más pesados se mueven menos)
  collidePlayers(ps, markHits) {
    const PR = CONFIG.PR;
    for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) {
      const p = ps[a], q = ps[b];
      if (!p.alive || !q.alive || p.fly > 0 || q.fly > 0) continue;
      let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d === 0) { dx = 1; dy = 0; d = 1; }
      if (d < PR * 2) {
        const mp = this.mass(p), mq = this.mass(q);
        const nx = dx / d, ny = dy / d, ov = PR * 2 - d;
        p.x -= nx * ov * mq / (mp + mq); p.y -= ny * ov * mq / (mp + mq);
        q.x += nx * ov * mp / (mp + mq); q.y += ny * ov * mp / (mp + mq);
        const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (rv < 0) {
          const j = -(1 + 1.3) * rv / (1 / mp + 1 / mq);
          const kp = this.knock(p), kq = this.knock(q);
          p.vx -= j / mp * nx * kq; p.vy -= j / mp * ny * kq; q.vx += j / mq * nx * kp; q.vy += j / mq * ny * kp;
          if (markHits && rv < -150) { this.hit(p, q.id); this.hit(q, p.id); }
        }
      }
    }

  },

  tick() {
    if (this.mode === 'adventure') return PvE.tick();
    const dt = 1 / 60, g = this.game, ps = Object.values(this.players);

    // --- Estado de la ronda ---
    if (g.state === 'countdown') {
      g.timer -= dt; g.msg = String(Math.ceil(g.timer));
      if (g.timer <= 0) { g.state = 'play'; g.t = 0; g.msg = '¡YA! Buscá a los demás'; }
    } else if (g.state === 'play') {
      g.t += dt;
      g.r = Math.max(CONFIG.MINR, CONFIG.MAXR - Math.max(0, g.t - CONFIG.SHRINK_DELAY) * CONFIG.SHRINK_SPEED);
      g.msg = g.t < 2 ? g.msg : (g.t > CONFIG.SHRINK_DELAY - 0.5 && g.t < CONFIG.SHRINK_DELAY + 2) ? '¡La lava avanza!' : '';
    } else if (g.state === 'end') {
      g.timer -= dt;
      if (g.timer <= 0) { g.state = 'lobby'; g.r = CONFIG.MAXR; g.msg = '¿Otra ronda?'; this.placePlayers(); }
    }
    for (const f of g.feed) f.t -= dt;
    g.feed = g.feed.filter(f => f.t > 0);

    // --- Potenciadores en el mapa ---
    if (g.state === 'play' || g.state === 'lobby') {
      this.spawnIn -= dt;
      if (this.spawnIn <= 0) {
        if (this.pickups.length < Math.min(CONFIG.PICKUP.max, 2 + ps.length)) this.spawnPickup();
        const [a, b] = CONFIG.PICKUP.every; this.spawnIn = a + Math.random() * (b - a);
      }
    }
    this.pickups = this.pickups.filter(u => Math.hypot(u.x, u.y) < g.r - 20);

    // --- Jugadores ---
    const frozen = g.state === 'countdown';
    for (const p of ps) {
      if (!this.movePlayer(p, dt, frozen, ps)) continue;
      if (g.state === 'play') { p.aliveT += dt; if (p.aliveT >= 10) { p.aliveT -= 10; this.award(p.id, XP.survive10); } }
      for (let k = this.pickups.length - 1; k >= 0; k--) {
        const u = this.pickups[k];
        if (Math.hypot(u.x - p.x, u.y - p.y) < CONFIG.PICKUP.radius) {
          this.applyPickup(p, u.ty); this.pickups.splice(k, 1); this.addFx(4, p.x, p.y, u.ty);
          this.award(p.id, XP.pickup); Net.sendTo(p.id, { t: 'buff', ty: u.ty });
        }
      }
    }

    // --- Proyectiles y definitivas ---
    this.updateShots(ps, dt);
    this.updateUlts(dt);

    // --- Choques entre jugadores ---
    this.collidePlayers(ps, true);

    // --- Caídas a la lava ---
    for (const p of ps) {
      if (!p.alive || p.fly > 0 || Math.hypot(p.x, p.y) <= g.r) continue;
      if (g.state !== 'play') { p.x = 0; p.y = 0; p.vx = p.vy = 0; continue; } // en la sala de espera reaparecés
      p.alive = false; p.fall = 1; this.addFx(8, p.x, p.y);
      const killer = p.hitBy && p.hitBy !== p.id && g.t - p.hitT < CONFIG.KO_WINDOW ? this.players[p.hitBy] : null;
      if (killer) { this.award(killer.id, XP.ko, 'ko'); this.feed(`💥 ${killer.name} tiró a ${p.name}`); }
      else this.feed(`🤡 ${p.name} se cayó solo`);
    }
    if (g.state === 'play') {
      const alive = ps.filter(p => p.alive);
      if (ps.length > 1 && alive.length <= 1) {
        g.state = 'end'; g.timer = 4;
        for (const p of ps) this.award(p.id, XP.round, 'round');
        if (alive[0]) { alive[0].score++; this.award(alive[0].id, XP.win, 'win'); g.msg = '¡Ganó ' + alive[0].name + '!'; }
        else g.msg = '¡Empate!';
      } else if (ps.length === 1 && alive.length === 0) {
        g.state = 'end'; g.timer = 3; g.msg = 'Te caíste 😅 (invitá amigos)';
      }
    }

    this.broadcast(ps);
  },

  // Red liviana: datos fijos solo cuando cambian; posiciones 20 veces por segundo
  broadcast(ps) {
    const g = this.game, pct = (v, max) => max > 0 ? Math.round(v / max * 100) : 0;
    const adv = this.mode === 'adventure';
    const dg = adv && PvE.dg ? [PvE.dg.i, PvE.dg.cleared, PvE.dg.done ? 1 : 0] : null;
    const meta = { mode: this.mode, dg, st: g.state, m: g.msg, f: g.feed.map(f => f.txt),
                   p: ps.map(p => [p.id, p.name, p.color, p.score, p.cls, p.emo, p.voice, p.lv, 0, p.eq.hat.id,
                                   // equipo visible para todos: [modelo, tier, +nivel] de cada ranura (tier -1 = nada)
                                   ItemsCore.SLOT_IDS.flatMap(s => p.gear[s] ? [p.gear[s].b, p.gear[s].t, p.gear[s].p] : [0, -1, 0])]) };
    const metaStr = JSON.stringify(meta);
    const q = {
      r: Math.round(g.r),
      p: ps.map(p => {
        const cdr = this.cdr(p);
        let bm = 0; for (let b = 0; b < 4; b++) if (p.buff[b] > 0) bm |= 1 << b;
        return [Math.round(p.x), Math.round(p.y), p.alive ? 1 : 0, Math.round(p.fall * 100),
                pct(p.cd, CONFIG.DASH.cd * cdr), pct(p.kcd, CLASSES[p.cls].cd * cdr), pct(p.qcd, CONFIG.QUAKE.cd * cdr),
                Math.round(Math.atan2(p.fx, p.fy) * 100), p.fly > 0 ? 1 : 0, bm, pct(p.fcd, CONFIG.FLY_CD * cdr),
                Math.ceil(p.buff[0]), Math.ceil(p.buff[1]), Math.ceil(p.buff[3]),
                p.maxHp ? Math.max(0, Math.round(p.hp / p.maxHp * 100)) : 100, Math.ceil(p.respawn || 0), Math.round(p.hp || 0), p.maxHp || 0,
                pct(p.ucd, this.ultCd(p))];
      }),
      s: this.shots.map(s => [Math.round(s.x), Math.round(s.y), s.ty, Math.round(s.vx), Math.round(s.vy)]),
      u: this.pickups.map(u => [Math.round(u.x), Math.round(u.y), u.ty]),
    };
    // En la aventura cada uno recibe solo lo que tiene cerca (monstruos, disparos, efectos)
    const near = (x, y) => a => Math.abs(a[0] - x) < WORLD.VIEW && Math.abs(a[1] - y) < WORLD.VIEW;
    if (adv) {
      const me = this.players[S.myId] || { x: 0, y: 0 };
      q.m = PvE.mobsNear(me.x, me.y); q.b = PvE.bosses();
    }
    S.view = Net.buildView(meta, q); S.viewTime = performance.now();
    if (metaStr !== this.lastMetaStr) { this.lastMetaStr = metaStr; Voice.sync(meta.p); }
    if (++this.tickCount % CONFIG.NET_EVERY === 0) {
      const fx = this.pendingFx; this.pendingFx = [];
      for (const c of Object.values(this.conns)) if (c.open) {
        if (c.lastMeta !== metaStr) { c.send({ t: 'm', ...meta }); c.lastMeta = metaStr; }
        if (adv) {
          const p = this.players[c.peer] || { x: 0, y: 0 }, ok = near(p.x, p.y);
          c.send({ t: 'q', ...q, m: PvE.mobsNear(p.x, p.y), s: q.s.filter(ok), fx: fx.filter(f => ok([f[1], f[2]])) });
        } else c.send({ t: 'q', ...q, fx });
      }
    }
  },
};

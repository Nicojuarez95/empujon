// =====================================================================
//  MODO AVENTURA (PvE): simulación del mundo abierto en el celular anfitrión.
//  Monstruos con inteligencia, jefes con ataques especiales, vida, daño,
//  muerte y recompensas. Usa las partes comunes de sim.js (movimiento, etc.).
// =====================================================================

// Multiplicador de daño de cada habilidad
const DMG = { dash: 1.0, quake: 1.3, shadow: 1.2, shot: [1.6, 1.0, 1.8] }; // shot: fuego, flecha, hacha

const PvE = {
  mobs: [], nextId: 1, time: 0, dg: null, event: null, eventT: 240,

  init() {
    this.mobs = WORLD.spawns().map(s => this.makeMob(s)); Sim.pickups = [];
    Sim.game.state = 'play'; Sim.game.r = WORLD.R; Sim.game.msg = '';
  },
  makeMob(s) {
    const T = WORLD.MOBS[s.type], hp = WORLD.mobHp(T, s.lv);
    return { id: this.nextId++, type: s.type, ti: WORLD.MOB_IDS.indexOf(s.type), T, lv: s.lv, zone: s.zone, boss: !!s.boss,
             x: s.x, y: s.y, hx: s.x, hy: s.y, vx: 0, vy: 0, ang: 0, hp, maxHp: hp, dead: false, respawn: 0,
             target: null, atkCd: 1, anim: 0, animT: 0, wx: s.x, wy: s.y, wanderT: 0, returning: false,
             spec: 4, slamT: 0, slamR: 0, contrib: {} };
  },

  // ---------- Jugadores ----------
  townSpot() { const a = Math.random() * Math.PI * 2, d = Math.random() * 120; return [Math.cos(a) * d, Math.sin(a) * d]; },
  ensure(p) {
    const max = Math.round(WORLD.playerMaxHp(p.lv, p.gs) * (p.cb[0] > 0 ? 1.3 : 1));   // 💖 Vida Interior
    if (p.maxHp !== max) { p.hp = p.maxHp ? p.hp / p.maxHp * max : max; p.maxHp = max; }
    if (p.respawn === undefined) { p.respawn = 0; p.alive = true; [p.x, p.y] = this.townSpot(); p.lastHurt = -99; p.dashHit = -1; }
  },
  hurtPlayer(p, dmg, kx, ky, by) {
    if (!p.alive || p.fly > 0 || WORLD.zoneIndex(p.x, p.y) === 0 || (p.invT || 0) > this.time) return;
    if (p.buff[3] > 0) dmg *= 0.35;                    // 🛡️ escudo
    if (p.cb[1] > 0) dmg *= 0.6;                       // 🔮 Barrera de Alma
    p.hp -= dmg; p.lastHurt = this.time;
    p.vx += kx / Sim.mass(p); p.vy += ky / Sim.mass(p);
    Sim.addFx(12, p.x, p.y, Math.round(dmg));
    if (p.hp <= 0) this.die(p, by);
  },
  die(p, by, how) {
    p.alive = false; p.fall = 1; p.hp = 0; p.respawn = 4; p.vx = p.vy = 0;
    Sim.addFx(8, p.x, p.y);
    Sim.feed(by ? `💀 ${p.name} cayó ante ${by}` : how ? `${p.name} ${how}` : `🔥 ${p.name} se cayó a la lava`);
  },
  heal(p) {                     // 🧪 poción: cura 40% (una cada 3 s)
    if (!p.alive || (p.potT || 0) > this.time) return;
    p.potT = this.time + 3; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
    Sim.addFx(18, p.x, p.y);
  },

  // ---------- Mazmorras ----------
  enterDungeon(p, d) {
    if (!p.alive) return;
    if (!this.dg) this.dg = { i: d, cleared: 0, spawned: -1, done: false, emptyT: 0, wake: 0 };
    const e = DUNGEON.entry(); p.x = e.x + (Math.random() - 0.5) * 60; p.y = e.y + (Math.random() - 0.5) * 60; p.vx = p.vy = 0;
    p.invT = this.time + CONFIG.DUNGEON_WAIT;          // unos segundos sin recibir daño al entrar
    Sim.addFx(1, p.x, p.y);
    Sim.feed(`🌀 ${p.name} entró a ${DUNGEON.LIST[this.dg.i].n}`);
  },
  spawnRoom(k) {
    const D = DUNGEON.LIST[this.dg.i], c = DUNGEON.room(k), inside = Object.values(Sim.players).filter(p => WORLD.inDungeon(p.x)).length;
    const add = (type, lv, boss, elite) => {
      const a = Math.random() * Math.PI * 2, r = boss ? 0 : 120 + Math.random() * 200;
      const m = this.makeMob({ type, zone: D.zone, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, lv, boss });
      m.dungeon = true; m.room = k; m.sleep = CONFIG.DUNGEON_WAIT;   // tardan en despertar: da tiempo a prepararse
      const mult = (boss ? 0.7 + 0.3 * inside : 1) * (elite ? 2.2 : 1);   // el jefe escala con el grupo
      m.maxHp = m.hp = Math.round(m.maxHp * mult);
      this.mobs.push(m);
    };
    if (k === 0) for (let n = 0; n < 7; n++) add(D.mobs[n % D.mobs.length], D.lv, false, false);
    else if (k === 1) for (let n = 0; n < 6; n++) add(D.mobs[n % D.mobs.length], D.lv + 2, false, n < 2);
    else add(D.boss, D.bossLv, true, false);
    this.dg.spawned = k; this.dg.wake = this.time + CONFIG.DUNGEON_WAIT;
    Sim.feed(k === 2 ? `👑 ¡Apareció ${WORLD.MOBS[D.boss].n}! Despierta en ${CONFIG.DUNGEON_WAIT} s` : `⚔️ Sala ${k + 1}: ¡prepárense! (${CONFIG.DUNGEON_WAIT} s)`);
  },
  updateDungeon(dt, ps) {
    const dg = this.dg; if (!dg) return;
    const inside = ps.filter(p => WORLD.inDungeon(p.x));
    if (!inside.length) {                                   // si no queda nadie adentro, se reinicia
      dg.emptyT += dt;
      if (dg.emptyT > 15) { this.mobs = this.mobs.filter(m => !m.dungeon); this.dg = null; }
      return;
    }
    dg.emptyT = 0;
    const k = dg.cleared;
    if (k < DUNGEON.ROOMS && dg.spawned < k) {
      const c = DUNGEON.room(k);
      if (inside.some(p => Math.hypot(p.x - c.x, p.y - c.y) < DUNGEON.ROOM_R - 60)) this.spawnRoom(k);
    } else if (k < DUNGEON.ROOMS - 1 && dg.spawned === k && !this.mobs.some(m => m.dungeon && m.room === k && !m.dead)) {
      dg.cleared++; Sim.feed('🚪 ¡Se abrió la puerta a la siguiente sala!'); Sim.addFx(19, DUNGEON.room(k).x + DUNGEON.ROOM_R, DUNGEON.O.y);
    }
    // Puerta cerrada: no se puede pasar al pasillo hasta limpiar la sala
    for (const p of inside) {
      for (let r = dg.cleared; r < DUNGEON.ROOMS - 1; r++) {
        const edge = DUNGEON.room(r).x + DUNGEON.ROOM_R - 40;
        if (p.x > edge && p.x < DUNGEON.room(r + 1).x - DUNGEON.ROOM_R) { p.x = edge; p.vx = Math.min(0, p.vx); }
      }
      // Portal de salida cuando ganaron
      if (dg.done) { const c = DUNGEON.room(2); if (Math.hypot(p.x - c.x, p.y - c.y) < 60) { [p.x, p.y] = this.townSpot(); p.vx = p.vy = 0; Sim.addFx(1, p.x, p.y); } }
    }
  },
  dungeonDone() {
    const dg = this.dg, D = DUNGEON.LIST[dg.i];
    dg.done = true; dg.cleared = DUNGEON.ROOMS;
    Sim.feed(`🏆 ¡Completaron ${D.n}! Entren al portal para volver`);
    for (const p of Object.values(Sim.players)) {
      if (!WORLD.inDungeon(p.x)) continue;
      Net.sendTo(p.id, { t: 'xp', n: Math.round(300 + D.bossLv * 40), why: 'dungeon', zone: D.zone, boss: true, dn: D.n, di: dg.i });
    }
  },

  // ---------- Daño a monstruos ----------
  dmgOf(p, mult) { return WORLD.playerDmg(p.lv, p.gs, mult) * (p.buff[1] > 0 ? 1.5 : 1) * (p.cb[0] > 0 ? 1.1 : 1) * (p.cb[3] > 0 ? 1.3 : 1); },
  hurtMob(m, dmg, byId, kx = 0, ky = 0) {
    if (m.dead) return;
    m.hp -= dmg; m.contrib[byId] = (m.contrib[byId] || 0) + dmg;
    if (!m.returning) m.target = byId;
    const mass = m.T.mass || 1; m.vx += kx / mass; m.vy += ky / mass;
    Sim.addFx(11, m.x, m.y, Math.round(dmg));
    if (m.hp <= 0) this.kill(m, byId);
  },
  kill(m, byId) {
    m.dead = true; m.respawn = m.boss ? 90 : 20; m.slamT = 0;
    if (m.ev) this.eventDone(m, byId);
    Sim.addFx(13, m.x, m.y, m.T.size);
    const xp = WORLD.mobXp(m.T, m.lv);
    // XP para todos los que le pegaron y están cerca (el que lo mató se lleva todo, los demás 60%).
    // El grupo del que lo mató también cobra (y le cuenta para las misiones) si está cerca.
    const got = new Set(Object.keys(m.contrib));
    const killer0 = Sim.players[byId];
    if (killer0) for (const q of Sim.mates(killer0, CONFIG.PARTY_RANGE)) got.add(q.id);
    for (const pid of got) {
      const p = Sim.players[pid]; if (!p || Math.hypot(p.x - m.x, p.y - m.y) > CONFIG.PARTY_RANGE) continue;
      const n = Math.round(xp * WORLD.xpMult(m.lv, p.lv) * (pid === byId ? 1 : p.party && killer0 && p.party === killer0.party ? 0.75 : 0.6));
      Net.sendTo(pid, { t: 'xp', n, why: m.boss ? 'boss' : 'kill', zone: m.zone, boss: m.boss, mob: m.T.n, mt: m.type, ev: !!m.ev });
    }
    m.contrib = {};
    const killer = Sim.players[byId];
    if (m.boss) Sim.feed(`👑 ${killer ? killer.name : 'Alguien'} derrotó a ${m.T.n}`);
    if (m.dungeon && m.boss && this.dg) this.dungeonDone();
  },
  aoe(p, x, y, radius, mult, push) {
    const dmg = this.dmgOf(p, mult);
    for (const m of this.mobs) {
      if (m.dead) continue;
      const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < radius + m.T.size) this.hurtMob(m, dmg, p.id, dx / d * push, dy / d * push);
    }
  },
  quake(p) {                    // 💥 Sísmico: daño en área a los monstruos
    this.aoe(p, p.x, p.y, CONFIG.QUAKE.radius, DMG.quake, 700);
    Sim.addFx(0, p.x, p.y);
  },

  // ---------- Proyectiles ----------
  mobShoot(m, ang) {
    const D = SHOTS[m.T.ranged.shot];
    Sim.shots.push({ x: m.x + Math.sin(ang) * (m.T.size + 6), y: m.y + Math.cos(ang) * (m.T.size + 6),
                     vx: Math.sin(ang) * D.speed, vy: Math.cos(ang) * D.speed, o: 'm' + m.id, mob: m, ty: m.T.ranged.shot, life: D.life,
                     dmg: WORLD.mobDmg(m.T, m.lv) * (m.boss ? 0.6 : 1) });
    Sim.addFx(7, m.x, m.y, m.T.ranged.shot === 4 ? 0 : 1);
  },
  updateShots(ps, dt) {
    for (const s of Sim.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      const sp = Math.hypot(s.vx, s.vy) || 1, R = SHOTS[s.ty].rad;
      if (s.mob) {
        for (const p of ps) {
          if (!p.alive || p.fly > 0 || Math.hypot(p.x - s.x, p.y - s.y) > CONFIG.PR + R) continue;
          this.hurtPlayer(p, s.dmg, s.vx / sp * 300, s.vy / sp * 300, s.mob.T.n); s.life = 0; Sim.addFx(2, s.x, s.y); break;
        }
      } else {
        const p = Sim.players[s.o];
        for (const m of this.mobs) {
          if (m.dead || (s.hits && s.hits.includes(m.id)) || Math.hypot(m.x - s.x, m.y - s.y) > m.T.size + R * (s.pierce ? 1.3 : 1)) continue;
          if (p) this.hurtMob(m, this.dmgOf(p, DMG.shot[s.ty]), p.id, s.vx / sp * 400, s.vy / sp * 400);
          Sim.addFx(2, s.x, s.y);
          if (s.pierce) { s.hits.push(m.id); continue; }   // el hacha mejorada atraviesa
          s.life = 0; break;
        }
      }
    }
    Sim.shots = Sim.shots.filter(s => s.life > 0);
  },

  // ---------- Monstruos ----------
  updateMob(m, dt, ps) {
    if (m.dead) {
      if (m.dungeon || m.ev) return;
      m.respawn -= dt;
      if (m.respawn <= 0) Object.assign(m, { dead: false, hp: m.maxHp, x: m.hx, y: m.hy, vx: 0, vy: 0, target: null, returning: false });
      return;
    }
    const T = m.T;
    if (m.sleep > 0) { m.sleep -= dt; m.anim = 0; return; }   // recién aparecido: todavía no ataca
    m.atkCd -= dt; m.animT -= dt; if (m.animT <= 0) m.anim = 0;
    // ¿Hay alguien cerca? Si no, el monstruo "duerme" (no gasta)
    let near = false;
    for (const p of ps) if (Math.hypot(p.x - m.x, p.y - m.y) < WORLD.VIEW) { near = true; break; }
    if (!near) return;
    // Volver a casa si se alejó demasiado (se cura al volver)
    const fromHome = Math.hypot(m.x - m.hx, m.y - m.hy);
    if (!m.dungeon && !m.ev && fromHome > (m.boss ? 900 : 700)) { m.returning = true; m.target = null; }
    let tx = null, ty = null, speed = T.speed;
    if (m.returning) {
      tx = m.hx; ty = m.hy; speed *= 1.4;
      if (fromHome < 40) { m.returning = false; m.hp = m.maxHp; }
    } else {
      // Objetivo: el que le pegó o el más cercano que entre en su radio
      let tgt = Sim.players[m.target];
      if (!tgt || !tgt.alive || WORLD.zoneIndex(tgt.x, tgt.y) === 0 || Math.hypot(tgt.x - m.x, tgt.y - m.y) > T.aggro * 1.8) {
        tgt = null; let best = T.aggro;
        for (const p of ps) {
          if (!p.alive || WORLD.zoneIndex(p.x, p.y) === 0) continue;
          const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < best) { best = d; tgt = p; }
        }
        m.target = tgt ? tgt.id : null;
      }
      if (tgt) {
        const dx = tgt.x - m.x, dy = tgt.y - m.y, d = Math.hypot(dx, dy) || 1;
        m.ang = Math.atan2(dx, dy);
        if (T.ranged) {
          if (d > T.ranged.range) { tx = tgt.x; ty = tgt.y; }
          else if (d < T.ranged.keep) { tx = m.x - dx; ty = m.y - dy; }
          if (d < T.ranged.range + 60 && m.atkCd <= 0) { this.mobShoot(m, m.ang); m.atkCd = T.atkCd; m.anim = 2; m.animT = 0.3; }
        } else {
          tx = tgt.x; ty = tgt.y;
        }
        // Golpe cuerpo a cuerpo
        if (d < CONFIG.PR + T.size + 10 && m.atkCd <= 0 && !T.ranged) {
          this.hurtPlayer(tgt, WORLD.mobDmg(T, m.lv), dx / d * 380, dy / d * 380, T.n);
          m.atkCd = T.atkCd; m.anim = 2; m.animT = 0.3;
        }
        // Ataques especiales de los jefes
        if (m.boss) this.bossSpecial(m, dt, ps, tgt);
      } else {
        // Pasear cerca de su lugar
        m.wanderT -= dt;
        if (m.wanderT <= 0) { const a = Math.random() * Math.PI * 2, r = Math.random() * 140; m.wx = m.hx + Math.cos(a) * r; m.wy = m.hy + Math.sin(a) * r; m.wanderT = 2 + Math.random() * 4; }
        tx = m.wx; ty = m.wy; speed *= 0.35;
      }
    }
    if (m.slamT > 0) speed = 0;                          // quieto mientras carga el golpe
    if (tx !== null) {
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      if (d > 6) { m.vx += (dx / d * speed - m.vx) * Math.min(1, dt * 6); m.vy += (dy / d * speed - m.vy) * Math.min(1, dt * 6); if (!m.target) m.ang = Math.atan2(dx, dy); if (m.anim === 0) m.anim = 1; }
    }
    m.vx *= Math.pow(0.2, dt); m.vy *= Math.pow(0.2, dt);
    m.x += m.vx * dt; m.y += m.vy * dt;
    // En la mazmorra se quedan en su sala
    if (m.dungeon) {
      const c = DUNGEON.room(m.room), dx = m.x - c.x, dy = m.y - c.y, d = Math.hypot(dx, dy) || 1, max = DUNGEON.ROOM_R - m.T.size;
      if (d > max) { m.x = c.x + dx / d * max; m.y = c.y + dy / d * max; }
      return;
    }
    // No entran al pueblo ni se caen a la lava
    const r = Math.hypot(m.x, m.y) || 1;
    if (r < WORLD.TOWN_R + 40) { m.x *= (WORLD.TOWN_R + 40) / r; m.y *= (WORLD.TOWN_R + 40) / r; }
    if (r > WORLD.R - 60) { m.x *= (WORLD.R - 60) / r; m.y *= (WORLD.R - 60) / r; }
  },
  bossSpecial(m, dt, ps, tgt) {
    const T = m.T;
    if (m.slamT > 0) {                                   // golpe que avisó antes de caer
      m.slamT -= dt;
      if (m.slamT <= 0) {
        Sim.addFx(0, m.x, m.y);
        for (const p of ps) {
          const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
          if (d < m.slamR) this.hurtPlayer(p, WORLD.mobDmg(T, m.lv) * 1.6, dx / d * 900, dy / d * 900, T.n);
        }
      }
      return;
    }
    m.spec -= dt;
    if (m.spec > 0) return;
    m.spec = 5 + Math.random() * 2;
    if (T.slam && (!T.volley || Math.random() < 0.5)) {
      m.slamR = T.size * 3.6; m.slamT = 1.2; m.anim = 4; m.animT = 1.2;
      Sim.addFx(10, m.x, m.y, Math.round(m.slamR));       // círculo rojo de aviso
    } else if (T.volley) {
      const n = 6 + T.volley * 2;
      for (let k = 0; k < n; k++) this.mobShoot(m, k / n * Math.PI * 2);
      m.anim = 2; m.animT = 0.5;
    }
  },

  // ---------- Un paso de la simulación ----------
  tick() {
    const dt = 1 / 60, g = Sim.game, ps = Object.values(Sim.players);
    this.time += dt;
    g.state = 'play'; g.r = WORLD.R;
    for (const f of g.feed) f.t -= dt;
    g.feed = g.feed.filter(f => f.t > 0);

    for (const p of ps) {
      this.ensure(p);
      if (!Sim.movePlayer(p, dt, false, ps)) {
        p.respawn -= dt;
        if (p.respawn <= 0) { p.alive = true; p.fall = 0; p.hp = p.maxHp; [p.x, p.y] = this.townSpot(); p.vx = p.vy = 0; }
        continue;
      }
      const zi = WORLD.zoneIndex(p.x, p.y);
      // Curarse: rápido en el pueblo, despacio fuera de combate
      if (zi === 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25 * dt);
      else if (this.time - p.lastHurt > 5) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt);
      if (p.cb[3] > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.015 * dt);   // 🍃 Bendición Élfica: cura de a poco
      // Potenciadores del mapa
      for (let k = Sim.pickups.length - 1; k >= 0; k--) {
        const u = Sim.pickups[k];
        if (Math.hypot(u.x - p.x, u.y - p.y) < CONFIG.PICKUP.radius + 6) { Sim.pickups.splice(k, 1); Sim.grantPickup(p, u.ty); }
      }
      // Embestida: daña al monstruo que choca (una vez por embestida)
      const dashing = p.cd > CONFIG.DASH.cd * Sim.cdr(p) - 0.35;
      if (dashing && p.dashHit !== p.lastDashT) for (const m of this.mobs) {
        if (m.dead || Math.hypot(m.x - p.x, m.y - p.y) > CONFIG.PR + m.T.size + 4) continue;
        this.hurtMob(m, this.dmgOf(p, DMG.dash), p.id, p.vx * 0.8, p.vy * 0.8); p.dashHit = p.lastDashT; break;
      }
      if (!dashing) p.lastDashT = this.time;
      if (WORLD.inDungeon(p.x)) {               // mazmorra: afuera de las salas es el vacío
        if (p.fly <= 0 && !DUNGEON.walkable(p.x, p.y)) this.die(p, null, '🕳️ se cayó al vacío');
      } else if (p.fly <= 0 && Math.hypot(p.x, p.y) > WORLD.R) this.die(p, null);
    }
    this.updatePickups(dt, ps);
    this.updateEvent(dt, ps);
    for (const m of this.mobs) this.updateMob(m, dt, ps);
    this.updateShots(ps, dt);
    Sim.updateUlts(dt);
    this.updateDungeon(dt, ps);
    Sim.collidePlayers(ps, false);
    // Monstruos y jugadores no se atraviesan
    for (const m of this.mobs) {
      if (m.dead) continue;
      for (const p of ps) {
        if (!p.alive || p.fly > 0) continue;
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1, min = CONFIG.PR + m.T.size;
        if (d < min) { const ov = min - d, mm = m.T.mass || 1, mp = Sim.mass(p); p.x += dx / d * ov * mm / (mm + mp); p.y += dy / d * ov * mm / (mm + mp); m.x -= dx / d * ov * mp / (mm + mp); m.y -= dy / d * ov * mp / (mm + mp); }
      }
    }
    Sim.broadcast(ps);
  },

  // ---------- Evento de mundo: cada 5–7 minutos aparece el Coloso Ancestral en una zona con jugadores ----------
  updateEvent(dt, ps) {
    const E = this.event;
    if (E) {
      E.life -= dt;
      if (E.dead || E.life <= 0) {
        if (!E.dead) Sim.feed(`🌫️ El ${E.T.n} se fue... ¡la próxima será!`);
        this.mobs = this.mobs.filter(m => m !== E); this.event = null; this.eventT = 300 + Math.random() * 120;
      }
      return;
    }
    this.eventT -= dt; if (this.eventT > 0) return;
    const out = ps.filter(p => p.alive && !WORLD.inDungeon(p.x) && WORLD.zoneIndex(p.x, p.y) > 0);
    if (!out.length) { this.eventT = 45; return; }
    const who = out[Math.floor(Math.random() * out.length)], zi = WORLD.zoneIndex(who.x, who.y), Z = WORLD.ZONES[zi];
    const avg = ps.reduce((a, p) => a + p.lv, 0) / ps.length, lv = Math.max(Z.lv[0] + 2, Math.min(105, Math.round(avg + 3)));
    const a = Math.random() * Math.PI * 2, d = Z.r0 + 150 + Math.random() * (Z.r1 - Z.r0 - 300);
    const m = this.makeMob({ type: 'colossus', zone: zi, x: Math.cos(a) * d, y: Math.sin(a) * d, lv, boss: true });
    m.maxHp = m.hp = Math.round(m.maxHp * (0.6 + 0.4 * ps.length));   // más fuerte con más jugadores
    m.ev = true; m.life = 300; this.mobs.push(m); this.event = m;
    Sim.feed(`🚨 ¡EVENTO! Apareció el ${m.T.n} Nv ${lv} en ${Z.e} ${Z.n}`);
    for (const p of ps) Net.sendTo(p.id, { t: 'event', z: zi, lv, x: Math.round(m.x), y: Math.round(m.y) });
  },
  eventDone(m, byId) {
    const k = Sim.players[byId];
    Sim.feed(`🏆 ¡${k ? k.name : 'Alguien'} y compañía derrotaron al ${m.T.n}!`);
  },

  // ---------- Potenciadores en el mundo: aparecen cerca de los jugadores que están afuera del pueblo ----------
  pickT: 2,
  updatePickups(dt, ps) {
    const A = CONFIG.ADV_PICKUPS;
    for (const u of Sim.pickups) u.life -= dt;
    // se van si nadie está cerca o si pasó mucho tiempo
    Sim.pickups = Sim.pickups.filter(u => u.life > 0 && ps.some(p => Math.hypot(p.x - u.x, p.y - u.y) < 2500));
    this.pickT -= dt; if (this.pickT > 0) return;
    this.pickT = A.every[0] + Math.random() * (A.every[1] - A.every[0]);
    const out = ps.filter(p => p.alive && WORLD.zoneIndex(p.x, p.y) > 0 || p.alive && WORLD.inDungeon(p.x));
    if (!out.length || Sim.pickups.length >= A.max) return;
    const p = out[Math.floor(Math.random() * out.length)];
    if (Sim.pickups.filter(u => Math.hypot(u.x - p.x, u.y - p.y) < 900).length >= A.per) return;
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2, d = 200 + Math.random() * 450, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const ok = WORLD.inDungeon(p.x) ? DUNGEON.walkable(x, y) && DUNGEON.walkable(x + 30, y) && DUNGEON.walkable(x - 30, y)
                                      : WORLD.zoneIndex(x, y) > 0 && Math.hypot(x, y) < WORLD.R - 100;
      if (ok) { Sim.pickups.push({ x, y, ty: Math.floor(Math.random() * POWERUPS.length), life: A.life }); return; }
    }
  },

  // Monstruos cerca de una posición, en formato compacto para la red
  mobsNear(x, y) {
    const out = [];
    for (const m of this.mobs) {
      if (Math.abs(m.x - x) > WORLD.VIEW || Math.abs(m.y - y) > WORLD.VIEW) continue;
      out.push([m.id, m.ti, Math.round(m.x), Math.round(m.y), m.dead ? 0 : Math.max(1, Math.round(m.hp / m.maxHp * 100)), m.lv,
                m.dead ? 3 : m.anim, Math.round(m.ang * 100)]);
    }
    return out;
  },
  // Para el minimapa: dónde están los jefes vivos
  bosses() { return this.mobs.filter(m => m.boss && !m.dungeon && !m.ev).map(m => [Math.round(m.hx), Math.round(m.hy), m.dead ? 0 : 1]); },
};

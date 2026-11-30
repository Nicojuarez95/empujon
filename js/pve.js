// =====================================================================
//  MODO AVENTURA (PvE): simulación del mundo abierto en el celular anfitrión.
//  Monstruos con inteligencia, jefes con ataques especiales, vida, daño,
//  muerte y recompensas. Usa las partes comunes de sim.js (movimiento, etc.).
// =====================================================================

// Multiplicador de daño de cada habilidad
const DMG = { dash: 1.0, quake: 1.3, shadow: 1.2, shot: [1.6, 1.0, 1.8] }; // shot: fuego, flecha, hacha

const PvE = {
  mobs: [], nextId: 1, time: 0,

  init() {
    this.mobs = WORLD.spawns().map(s => this.makeMob(s));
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
    const max = WORLD.playerMaxHp(p.lv, p.gs);
    if (p.maxHp !== max) { p.hp = p.maxHp ? p.hp / p.maxHp * max : max; p.maxHp = max; }
    if (p.respawn === undefined) { p.respawn = 0; p.alive = true; [p.x, p.y] = this.townSpot(); p.lastHurt = -99; p.dashHit = -1; }
  },
  hurtPlayer(p, dmg, kx, ky, by) {
    if (!p.alive || p.fly > 0 || WORLD.zoneIndex(p.x, p.y) === 0) return;
    if (p.buff[3] > 0) dmg *= 0.35;                    // 🛡️ escudo
    p.hp -= dmg; p.lastHurt = this.time;
    p.vx += kx / Sim.mass(p); p.vy += ky / Sim.mass(p);
    Sim.addFx(12, p.x, p.y, Math.round(dmg));
    if (p.hp <= 0) this.die(p, by);
  },
  die(p, by) {
    p.alive = false; p.fall = 1; p.hp = 0; p.respawn = 4; p.vx = p.vy = 0;
    Sim.addFx(8, p.x, p.y);
    Sim.feed(by ? `💀 ${p.name} cayó ante ${by}` : `🔥 ${p.name} se cayó a la lava`);
  },

  // ---------- Daño a monstruos ----------
  dmgOf(p, mult) { return WORLD.playerDmg(p.lv, p.gs, mult) * (p.buff[1] > 0 ? 1.5 : 1); },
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
    Sim.addFx(13, m.x, m.y, m.T.size);
    const xp = WORLD.mobXp(m.T, m.lv);
    // XP para todos los que le pegaron y están cerca (el que lo mató se lleva todo, los demás 60%)
    for (const pid in m.contrib) {
      const p = Sim.players[pid]; if (!p || Math.hypot(p.x - m.x, p.y - m.y) > 1200) continue;
      const n = Math.round(xp * WORLD.xpMult(m.lv, p.lv) * (pid === byId ? 1 : 0.6));
      Net.sendTo(pid, { t: 'xp', n, why: m.boss ? 'boss' : 'kill', zone: m.zone, boss: m.boss, mob: m.T.n });
    }
    m.contrib = {};
    const killer = Sim.players[byId];
    if (m.boss) Sim.feed(`👑 ${killer ? killer.name : 'Alguien'} derrotó a ${m.T.n}`);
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
          if (m.dead || Math.hypot(m.x - s.x, m.y - s.y) > m.T.size + R) continue;
          if (p) this.hurtMob(m, this.dmgOf(p, DMG.shot[s.ty]), p.id, s.vx / sp * 400, s.vy / sp * 400);
          s.life = 0; Sim.addFx(2, s.x, s.y); break;
        }
      }
    }
    Sim.shots = Sim.shots.filter(s => s.life > 0);
  },

  // ---------- Monstruos ----------
  updateMob(m, dt, ps) {
    if (m.dead) {
      m.respawn -= dt;
      if (m.respawn <= 0) Object.assign(m, { dead: false, hp: m.maxHp, x: m.hx, y: m.hy, vx: 0, vy: 0, target: null, returning: false });
      return;
    }
    const T = m.T;
    m.atkCd -= dt; m.animT -= dt; if (m.animT <= 0) m.anim = 0;
    // ¿Hay alguien cerca? Si no, el monstruo "duerme" (no gasta)
    let near = false;
    for (const p of ps) if (Math.hypot(p.x - m.x, p.y - m.y) < WORLD.VIEW) { near = true; break; }
    if (!near) return;
    // Volver a casa si se alejó demasiado (se cura al volver)
    const fromHome = Math.hypot(m.x - m.hx, m.y - m.hy);
    if (fromHome > (m.boss ? 900 : 700)) { m.returning = true; m.target = null; }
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
      // Embestida: daña al monstruo que choca (una vez por embestida)
      const dashing = p.cd > CONFIG.DASH.cd * Sim.cdr(p) - 0.35;
      if (dashing && p.dashHit !== p.lastDashT) for (const m of this.mobs) {
        if (m.dead || Math.hypot(m.x - p.x, m.y - p.y) > CONFIG.PR + m.T.size + 4) continue;
        this.hurtMob(m, this.dmgOf(p, DMG.dash), p.id, p.vx * 0.8, p.vy * 0.8); p.dashHit = p.lastDashT; break;
      }
      if (!dashing) p.lastDashT = this.time;
      if (p.fly <= 0 && Math.hypot(p.x, p.y) > WORLD.R) this.die(p, null);
    }
    for (const m of this.mobs) this.updateMob(m, dt, ps);
    this.updateShots(ps, dt);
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
  bosses() { return this.mobs.filter(m => m.boss).map(m => [Math.round(m.hx), Math.round(m.hy), m.dead ? 0 : 1]); },
};

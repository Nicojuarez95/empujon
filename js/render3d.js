// =====================================================================
//  MUNDO 3D (three.js): plataforma, lava, personajes, alas, efectos.
// =====================================================================

const Render = {
  init() {
    const PR = CONFIG.PR, MAXR = CONFIG.MAXR;
    this.viewEl = $('view');
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    r.domElement.className = 'gl';
    this.viewEl.prepend(r.domElement);
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color('#1a0603');
    scene.fog = new THREE.Fog('#2a0a04', 1100, 2600);
    this.camera = new THREE.PerspectiveCamera(50, 1, 10, 5000);
    scene.add(new THREE.HemisphereLight('#fff1e0', '#ff5a1a', 0.85));
    const sun = new THREE.DirectionalLight('#ffffff', 0.75); sun.position.set(300, 800, 200); scene.add(sun);

    // Lava
    this.lavaTex = canvasTex(128, (g, s) => {
      g.fillStyle = '#d93a00'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * s, y = Math.random() * s, rr = 4 + Math.random() * 16;
        const gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, i % 3 ? '#ffb02e' : '#fff07a'); gr.addColorStop(1, 'rgba(255,90,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
      }
    }, 40);
    const lavaTexBig = this.lavaTex.clone(); lavaTexBig.repeat.set(160, 160); lavaTexBig.needsUpdate = true; this.lavaTexBig = lavaTexBig;
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.MeshBasicMaterial({ map: lavaTexBig }));
    // Todo lo de la Arena va en un grupo, para ocultarlo en el modo Aventura
    const arena = this.arenaGroup = new THREE.Group(); scene.add(arena);
    lava.rotation.x = -Math.PI / 2; lava.position.y = -8; scene.add(lava);

    // Plataforma de baldosas
    const tileTex = canvasTex(128, (g, s) => {
      g.fillStyle = '#4b4562'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
      g.strokeStyle = '#2f2a40'; g.lineWidth = 6; g.strokeRect(0, 0, s, s);
      g.lineWidth = 3; g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s / 2); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.moveTo(s / 4, s / 2); g.lineTo(s / 4, s); g.stroke();
    }, Math.round(MAXR / 40));
    const platform = new THREE.Mesh(new THREE.CircleGeometry(MAXR, 128), new THREE.MeshLambertMaterial({ map: tileTex }));
    platform.rotation.x = -Math.PI / 2; arena.add(platform);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(MAXR, MAXR * 0.96, 40, 128, 1, true), new THREE.MeshLambertMaterial({ color: '#2d2638' }));
    side.position.y = -20; arena.add(side);
    for (const rad of [80, MAXR * 0.5]) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(rad - 8, rad, 64), new THREE.MeshBasicMaterial({ color: '#6b5f8a' }));
      mark.rotation.x = -Math.PI / 2; mark.position.y = 0.3; arena.add(mark);
    }
    // La lava que va comiendo la plataforma
    this.lavaCover = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: this.lavaTex }));
    this.lavaCover.rotation.x = -Math.PI / 2; this.lavaCover.position.y = 0.6; arena.add(this.lavaCover);
    this.rim = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
    this.rim.rotation.x = -Math.PI / 2; this.rim.position.y = 0.8; arena.add(this.rim);
    this.ringR = -1;
    // Rocas de decoración
    const rockMat = new THREE.MeshLambertMaterial({ color: '#2a1f22' });
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, d = MAXR + 180 + Math.random() * 1100, s = 20 + Math.random() * 70;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.position.set(Math.cos(a) * d, -8 + s * 0.3, Math.sin(a) * d); rock.rotation.set(Math.random(), Math.random(), 0);
      arena.add(rock);
    }

    // Textura de brillo (degradado radial) para los objetos que brillan
    this.glowTex = canvasTex(64, (g, s) => {
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    });
    this.pmeshes = {};
    this.shadowGeo = new THREE.CircleGeometry(PR, 24);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35 });
    this.shotPools = SHOTS.map(() => []);
    this.pickPool = [];
    this.effects = [];
    this.camPos = new THREE.Vector3(0, 700, 600); this.camLook = new THREE.Vector3();
    this.lastW = 0; this.lastH = 0; this.lastNow = performance.now();
  },

  updateRing(r) {
    if (Math.abs(r - this.ringR) < 0.5) return; this.ringR = r;
    this.lavaCover.geometry.dispose(); this.rim.geometry.dispose();
    this.lavaCover.geometry = new THREE.RingGeometry(r, CONFIG.MAXR + 120, 128);
    this.rim.geometry = new THREE.RingGeometry(r - 6, r + 1, 128);
    this.lavaCover.visible = r < CONFIG.MAXR - 1;
  },

  // ---------- Personajes ----------
  makePlayer(p) {
    const PR = CONFIG.PR, g = new THREE.Group(), body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(PR * 0.72, PR, 30, 16), new THREE.MeshLambertMaterial({ color: new THREE.Color(p.c) }));
    torso.position.y = 15; body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(11.5, 16, 12), mat('#ffd9b3'));
    head.position.y = 39; body.add(head);
    const eyeM = new THREE.MeshBasicMaterial({ color: '#111' });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), eyeM); e.position.set(s * 4.2, 41, 10); body.add(e); }
    // Equipo visible: cada objeto se dibuja con su forma y el color de su tier
    const gear = parseGear(p.gear);
    addClassGear(body, p.cl, !!gear.weapon);
    addHat(body, p.hat, p.cl);
    const armorMats = gear.armor ? addArmor(body, gear.armor) : [];
    if (gear.boots) addBoots(body, gear.boots);
    if (gear.ring) addRing(body, gear.ring);
    const weaponTip = gear.weapon ? addWeapon(body, gear.weapon) : null;
    const wings = gear.wings ? addWings(body, gear.wings) : null;
    g.add(body);
    // Mascota: flota al lado tuyo
    const PET = p.pet && p.pet !== 'none' ? ITEMS.pet.find(x => x.id === p.pet) : null;
    const pet = PET ? textSprite(PET.e, 64, 0.4) : null;
    if (pet) { pet.position.set(-30, 32, -18); g.add(pet); }
    // Arena por equipos: anillo rojo o azul en el piso
    if (p.team >= 0) {
      const tr = new THREE.Mesh(new THREE.RingGeometry(PR + 11, PR + 17, 32), new THREE.MeshBasicMaterial({ color: p.team ? '#4dabff' : '#ff4d4d' }));
      tr.rotation.x = -Math.PI / 2; tr.position.y = 1.1; g.add(tr);
    }
    const sh = new THREE.Mesh(this.shadowGeo, this.shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.9; g.add(sh);
    if (p.i === S.myId) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(PR + 5, PR + 9, 32), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 1; g.add(ring);
    }
    const aura = new THREE.Mesh(new THREE.TorusGeometry(PR + 12, 2.5, 6, 32), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8 }));
    aura.rotation.x = Math.PI / 2; aura.position.y = 20; aura.visible = false; g.add(aura);
    const shield = new THREE.Mesh(new THREE.SphereGeometry(36, 20, 14),
      new THREE.MeshBasicMaterial({ color: '#9b8cff', transparent: true, opacity: 0.25, depthWrite: false }));
    shield.position.y = 24; shield.visible = false; g.add(shield);
    this.scene.add(g);
    return { g, body, torso, sh, aura, shield, wings, weaponTip, armorMats, gear, pet, x: p.x, y: p.y, name: null, nameKey: '', emo: null, emoKey: -1,
             buffSpr: null, buffKey: '', trailT: 0, key: playerKey(p), lift: 0, gearKey: '', gfx: null };
  },
  removePlayer(id) {
    const m = this.pmeshes[id]; if (!m) return;
    disposeSprite(m.name); disposeSprite(m.emo); disposeSprite(m.buffSpr); this.clearGearFx(m);
    this.scene.remove(m.g);
    m.g.traverse(o => { if (o.geometry && o.geometry !== this.shadowGeo) o.geometry.dispose(); });
    delete this.pmeshes[id];
  },

  // ---------- Brillo de los objetos (tipo MU) ----------
  // gear = [tier, +nivel] de arma, armadura, botas y anillo (tier -1 = nada)
  clearGearFx(m) {
    if (!m.gfx) return;
    for (const o of m.gfx.objs) { if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); o.material.dispose(); }
    m.gfx = null;
  },
  glowSprite(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1); return s;
  },
  gearFx(m, gear, now) {
    const key = gear.join(',');
    if (key !== m.gearKey) {
      m.gearKey = key; this.clearGearFx(m);
      const { weapon, armor, boots, ring, wings } = m.gear;
      const all = [weapon, armor, boots, ring, wings].filter(Boolean);
      const best = all.sort((a, b) => b.p - a.p || b.t - a.t)[0];
      const fx = m.gfx = { objs: [], orbit: [], armor: null };
      // Arma: bola de luz en la mano, más grande cuanto más mejorada
      if (weapon && weapon.g) {
        const s = this.glowSprite(weapon.color, 14 + weapon.g * 12);
        (m.weaponTip || m.body).add(s); fx.objs.push(s); fx.weapon = s;
      }
      if (armor && armor.g) fx.armor = { color: armor.color, k: 0.15 + 0.15 * armor.g };
      // Alas desde +4: puntas brillantes
      if (wings && wings.g && m.wings) for (const w of m.wings) {
        const s = this.glowSprite(wings.color, 10 + wings.g * 7); s.position.set(44, 24, 1); w.children[0].add(s); fx.objs.push(s);
      }
      // Botas desde +7: luces en los pies
      if (boots && boots.g >= 2) for (const x of [-7, 7]) {
        const s = this.glowSprite(boots.color, 10 + boots.g * 4); s.position.set(x, 3, 0); m.body.add(s); fx.objs.push(s);
      }
      // Anillo desde +4: chispa en la otra mano
      if (ring && ring.g) { const s = this.glowSprite(ring.color, 8 + ring.g * 5); s.position.set(-CONFIG.PR - 2, 18, 6); m.body.add(s); fx.objs.push(s); }
      if (best && best.g >= 2) {      // +7: aura en el piso
        const r = new THREE.Mesh(new THREE.RingGeometry(CONFIG.PR + 2, CONFIG.PR + 16, 40),
          new THREE.MeshBasicMaterial({ color: best.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        r.rotation.x = -Math.PI / 2; r.position.y = 1.2; m.g.add(r); fx.objs.push(r); fx.ring = r;
      }
      if (best && best.g >= 3) {      // +10: partículas girando
        const n = best.g >= 4 ? 8 : 4;
        for (let k = 0; k < n; k++) { const s = this.glowSprite(best.color, 12); m.g.add(s); fx.objs.push(s); fx.orbit.push(s); }
      }
      if (best && best.g >= 4) {      // +13: columna de luz arcoíris
        const c = new THREE.Mesh(new THREE.CylinderGeometry(CONFIG.PR + 6, CONFIG.PR + 14, 150, 24, 1, true),
          new THREE.MeshBasicMaterial({ color: best.color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        c.position.y = 75; m.g.add(c); fx.objs.push(c); fx.pillar = c; fx.rainbow = true;
      }
      fx.best = best;
    }
    const fx = m.gfx;
    if (fx.weapon) { const k = 1 + Math.sin(now / 180) * 0.15; fx.weapon.material.opacity = 0.75 + Math.sin(now / 130) * 0.25; fx.weapon.scale.setScalar(fx.weapon.userData.s || (fx.weapon.userData.s = fx.weapon.scale.x)); fx.weapon.scale.multiplyScalar(k); }
    if (fx.ring) { fx.ring.material.opacity = 0.4 + Math.sin(now / 200) * 0.2; fx.ring.rotation.z = now / 900; }
    fx.orbit.forEach((s, k) => {
      const a = now / 500 + k / fx.orbit.length * Math.PI * 2;
      s.position.set(Math.cos(a) * 34, 18 + Math.sin(now / 300 + k) * 14, Math.sin(a) * 34);
      if (fx.rainbow) s.material.color.setHSL((now / 2000 + k / fx.orbit.length) % 1, 1, 0.6);
    });
    if (fx.pillar) { fx.pillar.material.color.setHSL((now / 3000) % 1, 1, 0.55); fx.pillar.material.opacity = 0.12 + Math.sin(now / 250) * 0.05; }
    return fx;
  },

  // ---------- Proyectiles, potenciadores y efectos ----------
  makeShot(ty) {
    const g = new THREE.Group();
    if (ty === 0) {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(11, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffb02e' })));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(19, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff6a00', transparent: true, opacity: 0.35 })));
    } else if (ty === 1) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 6), mat('#f1e3c0')); shaft.rotation.x = Math.PI / 2; g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(3.5, 8, 6), mat('#cfd3d8')); tip.rotation.x = Math.PI / 2; tip.position.z = 20; g.add(tip);
    } else if (ty === 3) {     // flecha de hueso (monstruos)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 30, 6), mat('#e8e2d0')); shaft.rotation.x = Math.PI / 2; g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(4, 9, 6), new THREE.MeshBasicMaterial({ color: '#7b2cbf' })); tip.rotation.x = Math.PI / 2; tip.position.z = 18; g.add(tip);
    } else if (ty === 5) {     // esquirla de hielo (monstruos)
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), new THREE.MeshBasicMaterial({ color: '#bfeaff' })); c.scale.set(0.7, 0.7, 1.8); g.add(c);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(16, 12, 8), new THREE.MeshBasicMaterial({ color: '#4dc3ff', transparent: true, opacity: 0.3 })));
    } else if (ty === 4) {     // bola de fuego oscura (monstruos)
      g.add(new THREE.Mesh(new THREE.SphereGeometry(12, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff3d00' })));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(21, 14, 10), new THREE.MeshBasicMaterial({ color: '#5a0000', transparent: true, opacity: 0.45 })));
    } else {
      const spin = new THREE.Group();
      spin.add(new THREE.Mesh(new THREE.BoxGeometry(3, 3, 34), mat('#7a4a22')));
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2, 18, 14), mat('#c9ccd1')); blade.position.set(0, 6, 12); spin.add(blade);
      g.add(spin); g.userData.spin = spin;
    }
    this.scene.add(g); return g;
  },
  makePickup() {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 160, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 80; g.add(beam);
    const base = new THREE.Mesh(new THREE.RingGeometry(16, 22, 24), new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide }));
    base.rotation.x = -Math.PI / 2; base.position.y = 1; g.add(base);
    g.userData = { beam, base, icon: null, ty: -1 };
    this.scene.add(g); return g;
  },
  // Efectos: 0 sísmico, 1 sombra, 2 impacto, 4 potenciador, 5 embestida, 6 estela de velocidad
  spawnFx(ty, x, y, extra = 0) {
    const add = geo => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.scene.add(m); return m; };
    const flat = m => { m.rotation.x = -Math.PI / 2; return m; };
    let parts, dur = 0.35, upd;
    if (ty === 7) return;         // disparo: solo sonido (el proyectil ya se ve)
    if (ty === 8) {               // salpicadura de lava
      const m = flat(add(new THREE.RingGeometry(0.7, 1, 40))); m.material.color.set('#ff7a00'); m.position.set(x, 2, y);
      const b = add(new THREE.SphereGeometry(1, 12, 8)); b.material.color.set('#ffd24d'); b.position.set(x, 10, y);
      parts = [m, b]; dur = 0.6;
      upd = u => { m.scale.setScalar(10 + 60 * u); m.material.opacity = 1 - u; b.scale.setScalar(18 * (1 - u) + 2); b.position.y = 10 + 50 * Math.sin(u * Math.PI); b.material.opacity = 1 - u; };
    } else if (ty === 9) {        // aletazo al empezar a volar
      const m = flat(add(new THREE.RingGeometry(0.8, 1, 32))); m.material.color.set('#e8f4ff'); m.position.set(x, 3, y);
      parts = [m]; dur = 0.4; upd = u => { m.scale.setScalar(15 + 50 * u); m.material.opacity = 0.8 * (1 - u); };
    } else if (ty === 0) {
      const m = flat(add(new THREE.RingGeometry(0.82, 1, 48))); m.material.color.set('#ffe8a3'); m.position.set(x, 3, y);
      parts = [m]; dur = 0.45; upd = u => { m.scale.setScalar(20 + CONFIG.QUAKE.radius * 0.9 * u); m.material.opacity = 1 - u; };
    } else if (ty === 1) {
      const m = add(new THREE.SphereGeometry(1, 16, 12)); m.material.color.set('#7b4dff'); m.position.set(x, 22, y);
      parts = [m]; upd = u => { m.scale.setScalar(26 * (1 - u) + 6); m.material.opacity = 1 - u; };
    } else if (ty === 2) {
      const m = add(new THREE.SphereGeometry(1, 12, 8)); m.material.color.set('#fff3b0'); m.position.set(x, 22, y);
      parts = [m]; upd = u => { m.scale.setScalar(10 + 30 * u); m.material.opacity = 1 - u; };
    } else if (ty === 4) {        // agarró un potenciador: anillo, columna de luz e ícono que sube
      const P = POWERUPS[extra] || POWERUPS[0];
      const ring = flat(add(new THREE.RingGeometry(0.8, 1, 48))); ring.material.color.set(P.color); ring.position.set(x, 2, y);
      const col = add(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true)); col.material.color.set(P.color); col.position.set(x, 0, y);
      const icon = textSprite(P.e, 96, 0.6); icon.position.set(x, 40, y); this.scene.add(icon);
      parts = [ring, col, icon]; dur = 0.9;
      upd = u => {
        ring.scale.setScalar(15 + 120 * u); ring.material.opacity = 1 - u;
        const w = 28 * (1 - u) + 4, h = 240 * Math.min(1, u * 3);
        col.scale.set(w, h, w); col.position.y = h / 2; col.material.opacity = 0.6 * (1 - u);
        icon.position.y = 40 + 100 * u; icon.material.opacity = 1 - u * u;
      };
    } else if (ty === 5) {        // embestida: ráfaga detrás del jugador
      const ang = extra / 100;
      const m = flat(add(new THREE.RingGeometry(0.6, 1, 32))); m.material.color.set('#ffffff');
      m.position.set(x - Math.sin(ang) * 20, 2, y - Math.cos(ang) * 20);
      parts = [m]; dur = 0.3; upd = u => { m.scale.setScalar(10 + 45 * u); m.material.opacity = 0.85 * (1 - u); };
    } else if (ty === 10) {       // aviso de golpe de jefe: círculo rojo que se llena
      const ring = flat(add(new THREE.RingGeometry(0.94, 1, 64))); ring.material.color.set('#ff2020'); ring.position.set(x, 2.5, y); ring.scale.setScalar(extra);
      const fill = flat(add(new THREE.CircleGeometry(1, 64))); fill.material.color.set('#ff2020'); fill.position.set(x, 2, y);
      parts = [ring, fill]; dur = 1.2;
      upd = u => { fill.scale.setScalar(extra * u); fill.material.opacity = 0.25 + 0.2 * u; ring.material.opacity = 0.9; };
    } else if (ty === 11 || ty === 12) {   // números de daño (blanco: a monstruos; rojo: a vos)
      const s = textSprite((ty === 12 ? '-' : '') + extra, ty === 12 ? 44 : 40, 0.5);
      s.material.color.set(ty === 12 ? '#ff5050' : '#ffe38a');
      const ox = (Math.random() - 0.5) * 30; s.position.set(x + ox, 70, y); this.scene.add(s);
      parts = [s]; dur = 0.8;
      upd = u => { s.position.y = 70 + 50 * u; s.material.opacity = 1 - u * u; };
    } else if (ty === 13) {       // monstruo derrotado: nube que se expande
      const m = add(new THREE.SphereGeometry(1, 14, 10)); m.material.color.set('#d9d0ff'); m.position.set(x, extra, y);
      const r = flat(add(new THREE.RingGeometry(0.8, 1, 40))); r.material.color.set('#ffffff'); r.position.set(x, 2, y);
      parts = [m, r]; dur = 0.6;
      upd = u => { m.scale.setScalar(extra * (0.6 + 1.2 * u)); m.material.opacity = 0.7 * (1 - u); r.scale.setScalar(extra * (1 + 2 * u)); r.material.opacity = 1 - u; };
    } else if (ty === 14 || ty === 18 || ty === 19) {   // lanzar definitiva / poción / puerta abierta: destello
      const color = ty === 18 ? '#69db7c' : ty === 19 ? '#ff3050' : ['#c9ccd1', '#ff7a00', '#ffe14d', '#69db7c'][extra] || '#fff';
      const m = add(new THREE.SphereGeometry(1, 16, 12)); m.material.color.set(color); m.position.set(x, 25, y);
      const r = flat(add(new THREE.RingGeometry(0.85, 1, 40))); r.material.color.set(color); r.position.set(x, 2, y);
      parts = [m, r]; dur = 0.6;
      upd = u => { m.scale.setScalar(20 + 30 * u); m.material.opacity = 0.6 * (1 - u); r.scale.setScalar(20 + 90 * u); r.material.opacity = 1 - u; };
    } else if (ty === 20) {       // mejora de clase: espiral de luz del color de la clase y su ícono
      const C = CLASSES[extra] || CLASSES[0];
      const col = add(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true)); col.material.color.set(C.bfc); col.position.set(x, 0, y);
      const r = flat(add(new THREE.RingGeometry(0.8, 1, 48))); r.material.color.set(C.bfc); r.position.set(x, 3, y);
      const icon = textSprite(C.bfi, 96, 0.6); icon.position.set(x, 60, y); this.scene.add(icon);
      parts = [col, r, icon]; dur = 1.0;
      upd = u => {
        const w = 34 - 10 * u, h = 160 * Math.min(1, u * 2.5); col.scale.set(w, h, w); col.position.y = h / 2; col.material.opacity = 0.45 * (1 - u);
        r.scale.setScalar(60 * (1 - u) + 20); r.material.opacity = 1 - u; icon.position.y = 60 + 80 * u; icon.material.opacity = 1 - u * u;
      };
    } else if (ty === 15) {       // torbellino: anillo que gira
      const r = flat(add(new THREE.RingGeometry(0.75, 1, 40, 1, 0, Math.PI * 1.5))); r.material.color.set('#e8eef7'); r.position.set(x, 12, y);
      parts = [r]; dur = 0.3; upd = u => { r.scale.setScalar(extra); r.rotation.z = u * 6; r.material.opacity = 0.8 * (1 - u); };
    } else if (ty === 16) {       // lluvia de flechas: flechas que caen
      const arrows = [];
      for (let k = 0; k < 7; k++) {
        const a = Math.random() * Math.PI * 2, d = Math.random() * extra;
        const m = add(new THREE.CylinderGeometry(1.2, 1.2, 30, 5)); m.material.color.set('#f1e3c0');
        m.position.set(x + Math.cos(a) * d, 200, y + Math.sin(a) * d); arrows.push(m);
      }
      const area = flat(add(new THREE.CircleGeometry(1, 40))); area.material.color.set('#69db7c'); area.position.set(x, 1.5, y); area.scale.setScalar(extra);
      parts = [...arrows, area]; dur = 0.35;
      upd = u => { for (const m of arrows) m.position.y = 200 - 200 * u; area.material.opacity = 0.25 * (1 - u); };
    } else if (ty === 17) {       // meteoro: explosión enorme
      const m = add(new THREE.SphereGeometry(1, 20, 14)); m.material.color.set('#ff7a00'); m.position.set(x, 10, y);
      const r = flat(add(new THREE.RingGeometry(0.85, 1, 48))); r.material.color.set('#ffe14d'); r.position.set(x, 2, y);
      parts = [m, r]; dur = 0.7;
      upd = u => { m.scale.setScalar(extra * (0.3 + 0.9 * u)); m.material.opacity = 0.85 * (1 - u); r.scale.setScalar(extra * (0.5 + 1.2 * u)); r.material.opacity = 1 - u; };
    } else {                      // estela de velocidad
      const m = flat(add(new THREE.CircleGeometry(1, 20))); m.material.color.set('#ffe14d'); m.position.set(x, 1.5, y);
      parts = [m]; dur = 0.4; upd = u => { m.scale.setScalar(CONFIG.PR * (1 - u * 0.6)); m.material.opacity = 0.5 * (1 - u); };
    }
    upd(0);
    this.effects.push({ parts, t: performance.now(), dur, upd });
  },

  // ---------- Dibujar un cuadro ----------
  frame(now) {
    const view = S.view, dt = Math.min(0.05, (now - this.lastNow) / 1000); this.lastNow = now;
    const rect = this.viewEl.getBoundingClientRect();
    if (rect.width !== this.lastW || rect.height !== this.lastH) {
      this.lastW = rect.width; this.lastH = rect.height;
      this.renderer.setSize(this.lastW, this.lastH, false);
      this.camera.aspect = this.lastW / Math.max(1, this.lastH); this.camera.updateProjectionMatrix();
    }
    this.lavaTex.offset.x = now / 60000; this.lavaTex.offset.y = now / 90000;
    this.lavaTexBig.offset.copy(this.lavaTex.offset);
    const adv = view.mode === 'adventure';
    if (adv) RenderWorld.show(this, now, dt); else { RenderWorld.hide(this); this.updateRing(view.r); }
    // Rey de la colina: círculo dorado en el medio
    if (!this.hill) {
      this.hill = new THREE.Mesh(new THREE.RingGeometry(Sim.HILL_R - 8, Sim.HILL_R, 64), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.8 }));
      this.hillFill = new THREE.Mesh(new THREE.CircleGeometry(Sim.HILL_R, 64), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.12 }));
      for (const h of [this.hill, this.hillFill]) { h.rotation.x = -Math.PI / 2; h.position.y = 2; this.arenaGroup.add(h); }
    }
    this.hill.visible = this.hillFill.visible = !adv && ARENA_MODES[view.am || 0].id === 'king';
    if (this.hill.visible) this.hillFill.material.opacity = 0.1 + Math.sin(now / 300) * 0.05;

    // Jugadores
    const seen = new Set();
    let me = null, follow = null;
    for (const p of view.p) {
      seen.add(p.i);
      let m = this.pmeshes[p.i];
      const key = playerKey(p);
      if (m && m.key !== key) { this.removePlayer(p.i); m = null; }
      if (!m) m = this.pmeshes[p.i] = this.makePlayer(p);
      if (Math.hypot(p.x - m.x, p.y - m.y) > 100) { m.x = p.x; m.y = p.y; } // teletransporte: saltar directo
      const a = 1 - Math.pow(0.0005, dt); m.x += (p.x - m.x) * a; m.y += (p.y - m.y) * a;
      m.lift += ((p.fly ? 45 : 0) - m.lift) * (1 - Math.pow(0.002, dt));
      const s = p.a ? 1 : p.f;
      m.g.visible = s > 0.02;
      const y = p.a ? m.lift + (p.fly ? Math.sin(now / 150) * 5 : 0) : -(1 - p.f) * 45;
      m.g.position.set(m.x, y, m.y);
      m.sh.position.y = 0.9 - y; m.sh.scale.setScalar(1 - Math.min(0.5, m.lift / 100));
      m.body.rotation.y = p.ang;
      if (m.wings) {
        const flap = p.fly ? Math.sin(now / 55) * 0.7 : Math.sin(now / 500) * 0.12;
        m.wings[0].rotation.y = 0.5 + flap; m.wings[1].rotation.y = -0.5 - flap;
      }
      // Potenciadores: aura, brillo, escudo, estela e íconos sobre la cabeza
      const bm = p.a ? p.bm : 0, speed = bm & 1, power = bm & 2, shield = bm & 8;
      m.body.scale.setScalar(Math.max(0.02, s) * (power ? 1.2 : 1));
      const first = speed ? 0 : power ? 1 : shield ? 3 : -1;
      const cbm = p.a ? p.cbm || 0 : 0, cbList = [0, 1, 2, 3].filter(k => cbm & (1 << k));
      m.aura.visible = first >= 0 || cbList.length > 0;
      if (m.aura.visible) {   // potenciador o mejora de clase (si hay varias, va alternando el color)
        const cbCol = cbList.length ? CLASSES[cbList[Math.floor(now / 700) % cbList.length]].bfc : null;
        m.aura.material.color.set(first >= 0 ? POWERUPS[first].color : cbCol); m.aura.rotation.z = now / 200;
        m.aura.scale.setScalar(1 + Math.sin(now / 120) * 0.15);
      }
      m.shield.visible = !!shield;
      if (shield) { m.shield.material.opacity = 0.22 + Math.sin(now / 150) * 0.08; m.shield.scale.setScalar(1 + Math.sin(now / 200) * 0.05); }
      const gfx = this.gearFx(m, p.gear || [], now);
      const bodyMats = [m.torso.material, ...m.armorMats];
      if (power || speed) {
        for (const mm of bodyMats) { mm.emissive.set(power ? '#ff2020' : '#b38f00'); mm.emissiveIntensity = 0.55 + Math.sin(now / 90) * 0.3; }
      } else {
        m.torso.material.emissive.set('#000000');
        for (const mm of m.armorMats) {   // la armadura mejorada late con el color de su tier
          mm.emissive.set(mm.userData.tc);
          mm.emissiveIntensity = gfx.armor ? gfx.armor.k * (0.75 + 0.25 * Math.sin(now / 250)) : mm.userData.base;
        }
      }
      if (speed && now - m.trailT > 55) { m.trailT = now; this.spawnFx(6, m.x, m.y); }
      const buffKey = [0, 1, 3].filter(k => bm & (1 << k)).map(k => POWERUPS[k].e).join('') + cbList.map(k => CLASSES[k].bfi).join('');
      if (buffKey !== m.buffKey) {
        disposeSprite(m.buffSpr); m.buffSpr = null; m.buffKey = buffKey;
        if (buffKey) { m.buffSpr = textSprite(buffKey, 56, 0.45); m.g.add(m.buffSpr); }
      }
      if (m.buffSpr) m.buffSpr.position.y = 110 + Math.sin(now / 200) * 4;
      const nameKey = `Nv${p.lv || 1} ${p.n}` + (p.v ? ' 🎙️' : '');
      if (nameKey !== m.nameKey) { disposeSprite(m.name); m.name = textSprite(nameKey, 40, 0.45); m.name.position.y = 86; m.g.add(m.name); m.nameKey = nameKey; }
      if (p.e !== m.emoKey) {
        disposeSprite(m.emo); m.emo = null; m.emoKey = p.e;
        if (p.e >= 0) {
          const phrase = p.e >= EMOTES.length;   // frase rápida o emoticón
          m.emo = textSprite(phrase ? '💬 ' + QUICK[p.e - EMOTES.length] : EMOTES[p.e], phrase ? 36 : 72, 0.5); m.emo.position.y = phrase ? 128 : 142; m.g.add(m.emo);
        }
      }
      if (m.pet) { m.pet.position.x = -30 + Math.sin(now / 700) * 6; m.pet.position.y = 32 + Math.sin(now / 260) * 5; }
      if (p.i === S.myId) me = p;
      if (p.a && !follow) follow = p;
    }
    for (const id in this.pmeshes) if (!seen.has(id)) this.removePlayer(id);

    // Proyectiles (se extrapolan entre actualizaciones para que se vean fluidos)
    const ex = Math.min(0.12, (now - S.viewTime) / 1000), used = SHOTS.map(() => 0);
    for (const s of view.s) {
      const pool = this.shotPools[s[2]]; if (!pool) continue;
      const g = pool[used[s[2]]] || (pool[used[s[2]]] = this.makeShot(s[2])); used[s[2]]++;
      g.visible = true; g.position.set(s[0] + s[3] * ex, 24, s[1] + s[4] * ex);
      g.rotation.y = Math.atan2(s[3], s[4]);
      if (g.userData.spin) g.userData.spin.rotation.x = now / 60;
    }
    this.shotPools.forEach((pool, ty) => { for (let k = used[ty]; k < pool.length; k++) pool[k].visible = false; });

    // Potenciadores
    view.u.forEach((u, k) => {
      const g = this.pickPool[k] || (this.pickPool[k] = this.makePickup());
      const d = g.userData;
      if (d.ty !== u[2]) {
        d.ty = u[2]; disposeSprite(d.icon);
        d.icon = textSprite(POWERUPS[u[2]].e, 72, 0.5); g.add(d.icon);
        d.beam.material.color.set(POWERUPS[u[2]].color); d.base.material.color.set(POWERUPS[u[2]].color);
      }
      g.visible = true; g.position.set(u[0], 0, u[1]);
      d.icon.position.y = 30 + Math.sin(now / 250 + k) * 6;
    });
    for (let k = view.u.length; k < this.pickPool.length; k++) this.pickPool[k].visible = false;

    // Efectos
    while (S.newFx.length) { const f = S.newFx.shift(); Sfx.fromFx(f, me); this.spawnFx(f[0], f[1], f[2], f[3]); }
    for (let k = this.effects.length - 1; k >= 0; k--) {
      const ef = this.effects[k], u = (now - ef.t) / 1000 / ef.dur;
      if (u >= 1) {
        for (const m of ef.parts) {
          this.scene.remove(m);
          if (m.isSprite) { m.material.map.dispose(); m.material.dispose(); } else { m.geometry.dispose(); m.material.dispose(); }
        }
        this.effects.splice(k, 1); continue;
      }
      ef.upd(u);
    }

    // Cámara: te sigue a vos (o a alguien vivo si te caíste)
    const target = me && me.a ? this.pmeshes[me.i] : follow ? this.pmeshes[follow.i] : null;
    const tx = target ? target.x : 0, tz = target ? target.y : 0;
    const off = this.camera.aspect < 1 ? [0, 640, 450] : [0, 490, 380];
    const ca = 1 - Math.pow(0.02, dt);
    const cp = this.camPos, cl = this.camLook;
    if (Math.hypot(tx - cl.x, tz - cl.z) > 800) { cl.x = tx; cl.z = tz; cp.set(tx + off[0], off[1], tz + off[2]); }   // viaje largo: la cámara salta
    cp.x += (tx + off[0] - cp.x) * ca; cp.y += (off[1] - cp.y) * ca; cp.z += (tz + off[2] - cp.z) * ca;
    cl.x += (tx - cl.x) * ca; cl.z += (tz - cl.z) * ca;
    this.camera.position.copy(cp); this.camera.lookAt(cl.x, 0, cl.z);
    this.renderer.render(this.scene, this.camera);
    return { me, follow };
  },
};

// ---------- Utilidades de modelado ----------
function mat(c) { return new THREE.MeshLambertMaterial({ color: c }); }
function canvasTex(size, paint, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
function textSprite(text, px, scale) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `bold ${px}px system-ui`;
  const w = Math.ceil(g.measureText(text).width) + 20; c.width = w; c.height = px + 20;
  g.font = `bold ${px}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, w / 2, c.height / 2);
  g.fillStyle = '#fff'; g.fillText(text, w / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(w * scale, c.height * scale, 1); s.renderOrder = 10;
  return s;
}
function disposeSprite(s) { if (!s) return; if (s.parent) s.parent.remove(s); s.material.map.dispose(); s.material.dispose(); }
function addPart(g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
}
function addClassGear(g, cls, hasWeapon) {
  const PR = CONFIG.PR;
  // El sombrero/casco de la clase siempre se ve; el arma de la clase solo si no tenés un arma equipada
  if (cls === 0) {        // Guerrero: casco y escudo (en la otra mano)
    addPart(g, new THREE.SphereGeometry(12.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#9aa3ad'), 0, 40, 0);
    addPart(g, new THREE.BoxGeometry(3, 10, 2), mat('#9aa3ad'), 0, 50, 0);
    addPart(g, new THREE.CylinderGeometry(13, 13, 3, 20), mat('#8a5a2b'), -PR - 2, 20, 4, 0, 0, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(5, 5, 3.4, 12), mat('#c9ccd1'), -PR - 2.2, 20, 4, 0, 0, Math.PI / 2);
  } else if (cls === 1) { // Mago: sombrero y bastón
    addPart(g, new THREE.ConeGeometry(14, 30, 16), mat('#5b3fd1'), 0, 60, 0, -0.15);
    addPart(g, new THREE.CylinderGeometry(17, 17, 2, 20), mat('#5b3fd1'), 0, 46, 0);
    if (!hasWeapon) {
      addPart(g, new THREE.CylinderGeometry(1.6, 1.6, 50, 8), mat('#7a4a22'), -PR - 3, 26, 6);
      addPart(g, new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: '#7df9ff' }), -PR - 3, 53, 6);
    }
  } else if (cls === 2) { // Pícaro: capucha y dagas
    addPart(g, new THREE.ConeGeometry(13.5, 22, 16), mat('#2b2b36'), 0, 50, -2, -0.25);
    if (!hasWeapon) for (const s of [-1, 1]) addPart(g, new THREE.BoxGeometry(2, 2, 16), mat('#d9dde3'), s * (PR + 2), 18, 10);
  } else {                // Arquero: gorro y arco
    addPart(g, new THREE.ConeGeometry(12, 16, 16), mat('#3f8f3a'), 0, 50, 0, 0, 0, 0.35);
    if (!hasWeapon) addPart(g, new THREE.TorusGeometry(16, 1.6, 6, 20, Math.PI), mat('#8a5a2b'), -PR - 3, 24, 4, 0, Math.PI / 2, Math.PI / 2);
  }
}
function addHat(g, hat, cls) {
  const top = cls === 1 ? 78 : 58;
  if (hat === 'horns') {
    for (const s of [-1, 1]) addPart(g, new THREE.ConeGeometry(3.5, 14, 10), mat('#c0262d'), s * 8, 52, 0, 0, 0, -s * 0.5);
  } else if (hat === 'halo') {
    addPart(g, new THREE.TorusGeometry(10, 1.8, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffe680' }), 0, top + 6, 0, Math.PI / 2);
  } else if (hat === 'crown') {
    const gold = new THREE.MeshLambertMaterial({ color: '#ffc928', emissive: '#5a3c00' });
    addPart(g, new THREE.CylinderGeometry(10, 10, 7, 16, 1, true), gold, 0, top, 0);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; addPart(g, new THREE.ConeGeometry(2.6, 7, 6), gold, Math.cos(a) * 9, top + 6, Math.sin(a) * 9); }
  } else if (hat === 'icecrown' || hat === 'firecrown' || hat === 'starcrown' || hat === 'chaoscrown') {
    const c = { icecrown: '#bfeaff', firecrown: '#ff6a00', starcrown: '#ffe14d', chaoscrown: '#ff00ea' }[hat];
    const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 });
    addPart(g, new THREE.TorusGeometry(10, 2, 6, 20), m, 0, top, 0, Math.PI / 2);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; addPart(g, new THREE.ConeGeometry(2.4, 10 + (k % 2) * 6, 5), m, Math.cos(a) * 9, top + 7, Math.sin(a) * 9); }
  }
}
// ---------- Objetos equipados (se ven en el personaje) ----------
// gear viene por la red como [modelo, tier, +nivel] de cada ranura (tier -1 = nada)
function parseGear(arr) {
  const out = {};
  ItemsCore.SLOT_IDS.forEach((s, k) => {
    const t = arr ? arr[k * 3 + 1] : -1;
    if (t >= 0) out[s] = { b: arr[k * 3], t, p: arr[k * 3 + 2], color: ItemsCore.TIERS[t].color, g: ItemsCore.glow(arr[k * 3 + 2]) };
  });
  return out;
}
function playerKey(p) { return [p.cl, p.c, p.hat, p.pet, p.team, (p.gear || []).join(',')].join('|'); }
// Material del color del tier; brilla un poco más cuanto más mejorado
function tierMat(it, extra = 0) {
  const c = new THREE.Color(it.color);
  const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.12 + 0.1 * it.g + extra });
  m.userData = { tc: it.color, base: m.emissiveIntensity };
  return m;
}
const WOOD = () => mat('#6b4423');
function addWeapon(g, it) {
  const hand = new THREE.Group(); hand.position.set(CONFIG.PR + 3, 18, 8); g.add(hand);
  const m = tierMat(it), tip = new THREE.Object3D();
  if (it.b === 0) {        // Espada
    addPart(hand, new THREE.BoxGeometry(3, 32, 1.4), m, 0, 20, 0);
    addPart(hand, new THREE.ConeGeometry(2.1, 6, 4), m, 0, 39, 0, 0, Math.PI / 4);
    addPart(hand, new THREE.BoxGeometry(12, 2.4, 3.5), mat('#5a4a2a'), 0, 3.5, 0);
    addPart(hand, new THREE.CylinderGeometry(1.4, 1.4, 8, 8), WOOD(), 0, -1.5, 0);
    tip.position.set(0, 30, 0);
  } else if (it.b === 1) { // Báculo
    addPart(hand, new THREE.CylinderGeometry(1.7, 1.7, 56, 8), WOOD(), 0, 10, 0);
    addPart(hand, new THREE.TorusGeometry(5, 1.2, 6, 16), m, 0, 40, 0);
    addPart(hand, new THREE.SphereGeometry(4.5, 14, 10), m, 0, 40, 0);
    tip.position.set(0, 40, 0);
  } else if (it.b === 2) { // Arco
    addPart(hand, new THREE.TorusGeometry(18, 1.9, 6, 20, Math.PI), m, 0, 12, 0, 0, Math.PI / 2, Math.PI / 2);
    addPart(hand, new THREE.CylinderGeometry(0.45, 0.45, 36, 4), mat('#f2f2f2'), 0, 12, 0);
    tip.position.set(0, 12, 18);
  } else {                 // Hacha
    addPart(hand, new THREE.CylinderGeometry(1.6, 1.6, 40, 8), WOOD(), 0, 12, 0);
    addPart(hand, new THREE.BoxGeometry(2.2, 16, 13), m, 0, 26, 6);
    addPart(hand, new THREE.CylinderGeometry(8, 8, 2.3, 16, 1, false, 0, Math.PI), m, 0, 26, 12.5, 0, 0, Math.PI / 2);
    tip.position.set(0, 26, 10);
  }
  hand.add(tip);
  return tip;
}
function addArmor(g, it) {
  const PR = CONFIG.PR, m = tierMat(it), mats = [m];
  if (it.b === 0) {        // Coraza: pecho de metal con hombreras
    addPart(g, new THREE.CylinderGeometry(PR * 0.8, PR * 0.98, 19, 16), m, 0, 21, 0);
    for (const s of [-1, 1]) addPart(g, new THREE.SphereGeometry(6.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, s * PR * 0.78, 28.5, 0);
    addPart(g, new THREE.BoxGeometry(5, 12, 2), m, 0, 22, PR * 0.86);
  } else if (it.b === 1) { // Túnica: larga hasta el piso, con cinturón
    addPart(g, new THREE.CylinderGeometry(PR * 0.78, PR * 1.18, 31, 16), m, 0, 15.5, 0);
    addPart(g, new THREE.CylinderGeometry(PR * 0.92, PR * 0.92, 3, 16), mat('#3b2a1a'), 0, 17, 0);
    const hood = tierMat(it); mats.push(hood);
    addPart(g, new THREE.TorusGeometry(9, 2.6, 8, 16), hood, 0, 31, -1, Math.PI / 2);
  } else {                 // Cota de malla: anillos con cinturón
    addPart(g, new THREE.CylinderGeometry(PR * 0.8, PR * 1.04, 24, 16), m, 0, 17, 0);
    const dark = tierMat(it, -0.1); dark.color.multiplyScalar(0.6); mats.push(dark);
    for (const y of [10, 16, 22]) addPart(g, new THREE.TorusGeometry(PR * 0.9 - (y - 10) * 0.12, 0.8, 4, 24), dark, 0, y, 0, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(PR * 1.0, PR * 1.0, 3, 16), mat('#4a3a2a'), 0, 7, 0);
  }
  return mats;
}
function addBoots(g, it) {
  const m = tierMat(it), z = CONFIG.PR - 4;
  for (const s of [-1, 1]) {
    if (it.b === 0) {      // Botas
      addPart(g, new THREE.BoxGeometry(8, 9, 12), m, s * 7, 4.5, z);
      addPart(g, new THREE.BoxGeometry(9, 2.5, 9), m, s * 7, 9.5, z - 2);
    } else {               // Sandalias
      addPart(g, new THREE.BoxGeometry(8, 2.5, 13), m, s * 7, 1.3, z + 0.5);
      addPart(g, new THREE.BoxGeometry(8.4, 1.5, 2), m, s * 7, 4, z + 2);
    }
  }
}
function addRing(g, it) {
  const m = tierMat(it, 0.2);
  if (it.b === 0) {        // Anillo en la otra mano, con piedra
    addPart(g, new THREE.TorusGeometry(3.2, 1.1, 6, 12), mat('#d4af37'), -CONFIG.PR - 2, 14, 9, 0, Math.PI / 2);
    addPart(g, new THREE.OctahedronGeometry(2.6), m, -CONFIG.PR - 2, 17, 9);
  } else {                 // Amuleto colgando en el pecho
    addPart(g, new THREE.TorusGeometry(8.5, 0.6, 4, 20), mat('#d4af37'), 0, 30, 2, Math.PI / 2 - 0.35);
    addPart(g, new THREE.OctahedronGeometry(3.6), m, 0, 25, CONFIG.PR * 0.78);
  }
}
// Alas: la forma depende del modelo (ángel, dragón, hada); el tamaño y el color, del tier
function addWings(g, it) {
  const shape = new THREE.Shape();
  if (it.b === 1) {        // dragón: membrana con puntas
    shape.moveTo(0, 0); shape.lineTo(14, 26); shape.lineTo(54, 34); shape.lineTo(48, 18); shape.lineTo(40, 22);
    shape.lineTo(36, 8); shape.lineTo(28, 14); shape.lineTo(24, 0); shape.lineTo(14, 6); shape.lineTo(0, 0);
  } else if (it.b === 2) { // hada: dos lóbulos redondeados
    shape.moveTo(0, 2); shape.bezierCurveTo(10, 40, 50, 44, 46, 18); shape.bezierCurveTo(44, 8, 30, 6, 18, 4);
    shape.bezierCurveTo(40, -2, 44, -22, 26, -20); shape.bezierCurveTo(14, -18, 4, -8, 0, 2);
  } else {                 // ángel: plumas
    shape.moveTo(0, 0); shape.quadraticCurveTo(18, 32, 52, 30); shape.lineTo(45, 20); shape.lineTo(50, 12);
    shape.lineTo(38, 8); shape.lineTo(42, 0); shape.lineTo(24, -2); shape.quadraticCurveTo(10, -6, 0, 0);
  }
  const geo = new THREE.ShapeGeometry(shape);
  const c = new THREE.Color(it.color);
  if (it.b === 0) c.lerp(new THREE.Color('#ffffff'), 0.55);
  if (it.b === 1) c.lerp(new THREE.Color('#000000'), 0.35);
  const m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: new THREE.Color(it.color),
    emissiveIntensity: 0.15 + 0.12 * it.g, transparent: it.b === 2, opacity: it.b === 2 ? 0.78 : 1 });
  const size = 0.8 + 0.18 * it.t;          // Común 0,8 → Mítico 1,5
  const wings = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 4, 26, -CONFIG.PR * 0.7);
    const w = new THREE.Mesh(geo, m); w.scale.set(s * size, size, 1); pivot.add(w);
    g.add(pivot); wings.push(pivot);
  }
  return wings;
}

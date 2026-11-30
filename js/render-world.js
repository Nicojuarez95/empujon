// =====================================================================
//  MUNDO ABIERTO EN 3D: terreno con texturas por zona, decoración,
//  pueblo, guaridas de jefes y modelos de los monstruos.
// =====================================================================

// Textura simple: color de fondo, puntitos de varios tonos y unas vetas
function speckle(g, s, base, dots, vein) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 700; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
  g.strokeStyle = vein; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
}

const RenderWorld = {
  built: false, group: null, mobs: {},

  hide(R) { if (this.group) this.group.visible = false; R.arenaGroup.visible = true; this.clearMobs(); },
  show(R, now, dt) {
    if (!this.built) this.build(R);
    this.group.visible = true; R.arenaGroup.visible = false;
    this.updateMobs(R, now, dt);
    for (const f of this.fires) f.scale.y = 1 + Math.sin(now / 120 + f.position.x) * 0.15;
    this.updateTown(now);
    this.updateDungeon(now);
    this.lavaPoolTex.offset.x = now / 20000;
  },

  // ---------- Texturas pintadas con código ----------
  tex(kind) {
    const paint = {
      cobble: (g, s) => {
        g.fillStyle = '#6f6a73'; g.fillRect(0, 0, s, s);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
          const ox = (y % 2) * 16, l = 90 + Math.random() * 40;
          g.fillStyle = `rgb(${l},${l - 6},${l + 4})`; g.beginPath();
          g.ellipse(x * 32 + 16 + ox, y * 32 + 16, 14, 13, 0, 0, 7); g.fill();
        }
      },
      grass: (g, s) => {
        g.fillStyle = '#3f8f3a'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 900; i++) { const l = Math.random(); g.fillStyle = l < 0.5 ? '#4fa646' : l < 0.85 ? '#367d31' : '#6cbf4f'; g.fillRect(Math.random() * s, Math.random() * s, 2, 4); }
        for (let i = 0; i < 6; i++) { g.fillStyle = ['#ffe14d', '#ff8fb1', '#ffffff'][i % 3]; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 2, 0, 7); g.fill(); }
      },
      swamp: (g, s) => {
        g.fillStyle = '#3d4a2c'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(40,70,60,.85)'; g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, 10 + Math.random() * 20, 6 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill(); }
        for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() < 0.5 ? '#4a5a33' : '#2f3a24'; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
      },
      sand: (g, s) => {
        g.fillStyle = '#d9b46a'; g.fillRect(0, 0, s, s);
        g.strokeStyle = 'rgba(160,120,60,.35)'; g.lineWidth = 3;
        for (let y = 10; y < s; y += 22) { g.beginPath(); for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin(x / 12 + y) * 4); g.stroke(); }
        for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() < 0.5 ? '#e6c47e' : '#c49d55'; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
      },
      volcanic: (g, s) => {
        g.fillStyle = '#2b2326'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() < 0.5 ? '#3a3034' : '#1e181a'; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
        g.strokeStyle = '#ff5a00'; g.lineWidth = 2; g.shadowColor = '#ff8a00'; g.shadowBlur = 6;
        for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
      },
      snow: (g, s) => {
        g.fillStyle = '#e4eef7'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 600; i++) { g.fillStyle = Math.random() < 0.5 ? '#f6fbff' : '#cddbea'; g.fillRect(Math.random() * s, Math.random() * s, 3, 2); }
        for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(150,200,240,.45)'; g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, 14 + Math.random() * 16, 6 + Math.random() * 8, Math.random() * 3, 0, 7); g.fill(); }
      },
      ruins: (g, s) => {
        g.fillStyle = '#4a4552'; g.fillRect(0, 0, s, s);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
          if (Math.random() < 0.25) continue;
          const l = 70 + Math.random() * 30; g.fillStyle = `rgb(${l},${l - 4},${l + 8})`; g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
        }
        g.strokeStyle = 'rgba(20,15,25,.6)'; g.lineWidth = 2;
        for (let i = 0; i < 4; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
        for (let i = 0; i < 40; i++) { g.fillStyle = '#5f7a3a'; g.fillRect(Math.random() * s, Math.random() * s, 2, 3); }
      },
      // Tierras lejanas: piso de un color con manchas y vetas
      jungle:   (g, s) => speckle(g, s, '#1f5a2a', ['#2b7a35', '#164420', '#3f9a3a'], 'rgba(20,60,30,.6)'),
      canyon:   (g, s) => speckle(g, s, '#a0522d', ['#b8653a', '#8a4422', '#c97a4a'], 'rgba(90,40,20,.5)'),
      shadow:   (g, s) => speckle(g, s, '#231a2e', ['#2f2340', '#1a1322', '#3b2a52'], 'rgba(180,140,255,.25)'),
      crystal:  (g, s) => speckle(g, s, '#5a7f99', ['#7fb3cc', '#4a6a80', '#b8f2ff'], 'rgba(0,229,255,.45)'),
      obsidian: (g, s) => speckle(g, s, '#141014', ['#1e181c', '#0c0a0c', '#2a2026'], 'rgba(255,90,0,.7)'),
      heaven:   (g, s) => speckle(g, s, '#b9ad86', ['#cfc39b', '#a39670', '#e6d9a8'], 'rgba(255,212,59,.6)'),
      chaos:    (g, s) => speckle(g, s, '#12081c', ['#1e0d2e', '#0a0410', '#3a0a4a'], 'rgba(255,0,234,.55)'),
    }[kind];
    return canvasTex(128, paint);
  },

  build(R) {
    this.built = true;
    const g = this.group = new THREE.Group(); R.scene.add(g);
    // Terreno: un anillo por zona con su textura repetida
    for (const Z of WORLD.ZONES) {
      const geo = Z.r0 ? new THREE.RingGeometry(Z.r0, Z.r1, 128, 1) : new THREE.CircleGeometry(Z.r1, 64);
      const t = this.tex(Z.tex); t.wrapS = t.wrapT = THREE.RepeatWrapping; const rep = Z.r1 * 2 / 110; t.repeat.set(rep, rep);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t }));
      m.rotation.x = -Math.PI / 2; g.add(m);
      if (Z.r0) {   // borde entre zonas
        const edge = new THREE.Mesh(new THREE.RingGeometry(Z.r0 - 4, Z.r0 + 4, 128), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.2 }));
        edge.rotation.x = -Math.PI / 2; edge.position.y = 0.4; g.add(edge);
      }
    }
    const side = new THREE.Mesh(new THREE.CylinderGeometry(WORLD.R, WORLD.R * 0.98, 40, 160, 1, true), new THREE.MeshLambertMaterial({ color: '#2d2638' }));
    side.position.y = -20; g.add(side);
    // Decoración (InstancedMesh: muchos objetos iguales, muy liviano)
    const D = WORLD.decor();
    const inst = (list, parts) => {
      for (const [geo, material, oy, sx, sy] of parts) {
        const im = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
        list.forEach((d, k) => { o.position.set(d.x, oy * d.s, d.y); o.rotation.set(0, d.rot, 0); o.scale.set(d.s * (sx || 1), d.s * (sy || 1), d.s * (sx || 1)); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
        g.add(im);
      }
    };
    const L = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    inst(D.tree, [[new THREE.CylinderGeometry(5, 7, 40, 6), L('#6b4423'), 20], [new THREE.IcosahedronGeometry(30, 0), L('#2f8a3a'), 58]]);
    inst(D.pine, [[new THREE.CylinderGeometry(4, 5, 24, 6), L('#5a3a1e'), 12], [new THREE.ConeGeometry(26, 60, 7), L('#1f6b3a'), 50]]);
    inst(D.dead, [[new THREE.CylinderGeometry(3, 6, 54, 5), L('#4a3b30'), 27], [new THREE.CylinderGeometry(2, 3, 26, 4), L('#4a3b30'), 46, 1, 1]]);
    inst(D.mush, [[new THREE.CylinderGeometry(5, 7, 26, 7), L('#e8dcc8'), 13], [new THREE.SphereGeometry(22, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), L('#a23bb5'), 24]]);
    inst(D.rock, [[new THREE.DodecahedronGeometry(22, 0), L('#7a7470'), 10, 1, 0.7]]);
    inst(D.cactus, [[new THREE.CylinderGeometry(7, 8, 56, 7), L('#3f8f4a'), 28], [new THREE.CylinderGeometry(4, 4, 22, 6), L('#3f8f4a'), 34, 1, 1]]);
    inst(D.bones, [[new THREE.TorusGeometry(14, 2.5, 4, 10, Math.PI), L('#efe6d2'), 8]]);
    inst(D.icepine, [[new THREE.CylinderGeometry(4, 5, 24, 6), L('#5a3a1e'), 12], [new THREE.ConeGeometry(26, 60, 7), L('#e9f4ff'), 50]]);
    inst(D.ice, [[new THREE.OctahedronGeometry(20, 0), new THREE.MeshLambertMaterial({ color: '#9fd8ff', emissive: '#1d5a80', emissiveIntensity: 0.4, transparent: true, opacity: 0.85, flatShading: true }), 16, 0.7, 1.6]]);
    inst(D.pillar, [[new THREE.CylinderGeometry(9, 10, 70, 8), L('#8a8494'), 35], [new THREE.BoxGeometry(26, 8, 26), L('#77707f'), 72]]);
    inst(D.rubble, [[new THREE.BoxGeometry(30, 14, 22), L('#6c6675'), 7]]);
    const G = (c, e, k = 0.5) => new THREE.MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: k, flatShading: true });
    inst(D.palm, [[new THREE.CylinderGeometry(4, 6, 70, 6), L('#7a5230'), 35], [new THREE.ConeGeometry(40, 18, 6), L('#2f9e44'), 72]]);
    inst(D.redrock, [[new THREE.CylinderGeometry(18, 26, 60, 6), L('#b4552d'), 30]]);
    inst(D.shadowtree, [[new THREE.CylinderGeometry(4, 7, 60, 5), L('#241a2e'), 30], [new THREE.IcosahedronGeometry(26, 0), G('#3b2a52', '#7a3cff', 0.25), 66]]);
    inst(D.crystal, [[new THREE.OctahedronGeometry(22, 0), G('#8ce8ff', '#00b8d4', 0.6), 26, 0.6, 2]]);
    inst(D.obsrock, [[new THREE.DodecahedronGeometry(24, 0), G('#1a1418', '#ff4500', 0.25), 12, 1, 0.8]]);
    inst(D.cloud, [[new THREE.SphereGeometry(30, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), 14, 1.4, 0.6]]);
    inst(D.chaosspike, [[new THREE.ConeGeometry(12, 80, 5), G('#2a0a3a', '#ff00ea', 0.45), 40]]);
    // Pozos de lava del volcán
    this.lavaPoolTex = R.lavaTex.clone(); this.lavaPoolTex.repeat.set(2, 2); this.lavaPoolTex.needsUpdate = true;
    inst(D.lavapool, [[new THREE.CircleGeometry(40, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.lavaPoolTex }), 0.6]]);
    // Pueblo: casas, fuente y faroles
    this.fires = [];
    for (const h of D.house) {
      const house = new THREE.Group();
      addPart(house, new THREE.BoxGeometry(70, 46, 60), L('#d9c7a1'), 0, 23, 0);
      addPart(house, new THREE.ConeGeometry(56, 34, 4), L('#a23b2a'), 0, 63, 0, 0, Math.PI / 4);
      addPart(house, new THREE.BoxGeometry(16, 26, 2), L('#5a3a1e'), 0, 13, 31);
      for (const s of [-1, 1]) addPart(house, new THREE.BoxGeometry(12, 12, 2), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), s * 22, 28, 31);
      house.position.set(h.x, 0, h.y); house.rotation.y = h.rot; house.scale.setScalar(h.s); g.add(house);
    }
    const fountain = new THREE.Group();
    addPart(fountain, new THREE.CylinderGeometry(60, 64, 14, 24), L('#8f8a94'), 0, 7, 0);
    addPart(fountain, new THREE.CylinderGeometry(54, 54, 2, 24), new THREE.MeshBasicMaterial({ color: '#4dabff' }), 0, 14, 0);
    addPart(fountain, new THREE.CylinderGeometry(6, 8, 40, 8), L('#8f8a94'), 0, 30, 0);
    addPart(fountain, new THREE.SphereGeometry(10, 12, 8), new THREE.MeshBasicMaterial({ color: '#9fd8ff' }), 0, 52, 0);
    g.add(fountain);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, x = Math.cos(a) * 140, y = Math.sin(a) * 140;
      addPart(g, new THREE.CylinderGeometry(2.5, 3, 50, 6), L('#3b3b3b'), x, 25, y);
      const f = addPart(g, new THREE.ConeGeometry(6, 14, 6), new THREE.MeshBasicMaterial({ color: '#ffb02e' }), x, 57, y);
      this.fires.push(f);
    }
    this.buildNpcs(g);
    this.buildDungeon(g);
    // Guaridas de jefes: círculo de piedras y antorchas
    for (const s of WORLD.spawns().filter(s => s.boss)) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(150, 170, 48), new THREE.MeshBasicMaterial({ color: '#2a1020', transparent: true, opacity: 0.5 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.5, s.y); g.add(ring);
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2, x = s.x + Math.cos(a) * 190, y = s.y + Math.sin(a) * 190;
        addPart(g, new THREE.BoxGeometry(18, 46 + (k % 3) * 12, 14), L('#55505a'), x, 25, y, 0, a);
        if (k % 2 === 0) { const f = addPart(g, new THREE.ConeGeometry(7, 18, 6), new THREE.MeshBasicMaterial({ color: '#ff5a00' }), x, 66 + (k % 3) * 12, y); this.fires.push(f); }
      }
    }
  },

  // ---------- Personajes del pueblo y portal ----------
  buildNpcs(g) {
    const L = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    this.npcMarks = [];
    for (const N of WORLD.NPCS) {
      const n = new THREE.Group(); n.position.set(N.x, 0, N.y);
      if (N.id === 'portal') {
        const ring = addPart(n, new THREE.TorusGeometry(42, 6, 10, 40), new THREE.MeshBasicMaterial({ color: '#9b5cff' }), 0, 52, 0);
        const disc = addPart(n, new THREE.CircleGeometry(38, 40), new THREE.MeshBasicMaterial({ color: '#5a2bbf', transparent: true, opacity: 0.75, side: THREE.DoubleSide }), 0, 52, 0);
        addPart(n, new THREE.CylinderGeometry(50, 56, 8, 24), L('#55505a'), 0, 4, 0);
        this.portal = { ring, disc };
      } else {
        const shop = N.id === 'shop';
        addPart(n, new THREE.CylinderGeometry(12, 17, 32, 12), L(shop ? '#7a4a22' : '#3a5a8a'), 0, 16, 0);
        addPart(n, new THREE.SphereGeometry(11, 14, 10), L('#ffd9b3'), 0, 40, 0);
        for (const s of [-1, 1]) addPart(n, new THREE.SphereGeometry(1.8, 6, 5), new THREE.MeshBasicMaterial({ color: '#111' }), s * 4, 42, 9.5);
        if (shop) {   // mercader: sombrero y puesto con cajones
          addPart(n, new THREE.CylinderGeometry(17, 17, 2, 16), L('#c9a44a'), 0, 50, 0); addPart(n, new THREE.CylinderGeometry(8, 10, 12, 12), L('#c9a44a'), 0, 56, 0);
          addPart(n, new THREE.BoxGeometry(70, 4, 30), L('#8a5a2b'), 0, 26, 30); for (const x of [-30, 30]) addPart(n, new THREE.BoxGeometry(4, 26, 4), L('#5a3a1e'), x, 13, 30);
          for (const [x, c] of [[-18, '#ff5252'], [0, '#69db7c'], [18, '#4dabff']]) addPart(n, new THREE.CylinderGeometry(4, 5, 10, 8), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }), x, 33, 30);
        } else {      // capitán: casco y bandera
          addPart(n, new THREE.SphereGeometry(12.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), L('#9aa3ad'), 0, 41, 0);
          addPart(n, new THREE.CylinderGeometry(1.5, 1.5, 80, 6), L('#5a3a1e'), 26, 40, 0);
          addPart(n, new THREE.BoxGeometry(2, 22, 32), L('#c0262d'), 26, 68, 16);
        }
      }
      const label = textSprite(`${N.e} ${N.n}`, 34, 0.42); label.position.y = N.id === 'portal' ? 112 : 84; n.add(label);
      if (N.id === 'quests') { const m = textSprite('❗', 60, 0.5); m.position.y = 108; n.add(m); this.npcMarks.push(m); }
      g.add(n);
    }
  },
  updateTown(now) {
    if (this.portal) { this.portal.ring.rotation.z = now / 400; this.portal.disc.material.opacity = 0.6 + Math.sin(now / 200) * 0.2; }
    for (const m of this.npcMarks) m.position.y = 108 + Math.sin(now / 250) * 6;
  },
  // ---------- Mazmorras: salas flotando en el vacío ----------
  buildDungeon(g) {
    const L = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const floorTex = canvasTex(128, (c, s) => {
      c.fillStyle = '#3b3442'; c.fillRect(0, 0, s, s);
      c.strokeStyle = '#231e29'; c.lineWidth = 4;
      for (let y = 0; y < s; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); for (let x = (y / 32 % 2) * 32; x < s; x += 64) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 32); c.stroke(); } }
      for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; c.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
    }, 8);
    const floor = new THREE.MeshLambertMaterial({ map: floorTex });
    this.barriers = []; this.dgFires = [];
    for (let k = 0; k < DUNGEON.ROOMS; k++) {
      const c = DUNGEON.room(k);
      const f = addPart(g, new THREE.CylinderGeometry(DUNGEON.ROOM_R, DUNGEON.ROOM_R * 0.92, 30, 48), floor, c.x, -15, c.y);
      for (let p = 0; p < 10; p++) {          // columnas alrededor
        const a = p / 10 * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.95) continue;   // dejar libre la entrada y la salida
        const x = c.x + Math.cos(a) * (DUNGEON.ROOM_R - 30), y = c.y + Math.sin(a) * (DUNGEON.ROOM_R - 30);
        addPart(g, new THREE.CylinderGeometry(14, 16, 110, 8), L('#4a4252'), x, 55, y);
        if (p % 2) { const fire = addPart(g, new THREE.ConeGeometry(7, 18, 6), new THREE.MeshBasicMaterial({ color: '#b46bff' }), x, 120, y); this.fires.push(fire); }
      }
      if (k < DUNGEON.ROOMS - 1) {             // pasillo y puerta mágica
        const a = c.x + DUNGEON.ROOM_R - 30, b = DUNGEON.room(k + 1).x - DUNGEON.ROOM_R + 30;
        addPart(g, new THREE.BoxGeometry(b - a, 20, DUNGEON.CORR * 2), floor, (a + b) / 2, -10, c.y);
        const bar = addPart(g, new THREE.BoxGeometry(6, 120, DUNGEON.CORR * 2), new THREE.MeshBasicMaterial({ color: '#ff3050', transparent: true, opacity: 0.45 }), c.x + DUNGEON.ROOM_R - 40, 60, c.y);
        this.barriers.push(bar);
      }
    }
    const exitC = DUNGEON.room(2);
    this.exitPortal = addPart(g, new THREE.TorusGeometry(48, 7, 10, 40), new THREE.MeshBasicMaterial({ color: '#69db7c' }), exitC.x, 60, exitC.y);
    this.exitPortal.visible = false;
    const lbl = textSprite('🌀 Volver al pueblo', 34, 0.42); lbl.position.set(exitC.x, 130, exitC.y); g.add(lbl); this.exitLabel = lbl; lbl.visible = false;
  },
  updateDungeon(now) {
    const dg = S.view.dg;
    this.barriers.forEach((b, k) => { b.visible = !dg || k >= dg[1]; b.material.opacity = 0.35 + Math.sin(now / 200) * 0.15; });
    const done = !!(dg && dg[2]); this.exitPortal.visible = this.exitLabel.visible = done;
    if (done) this.exitPortal.rotation.y = now / 500;
  },

  // ---------- Monstruos ----------
  makeMob(ti) {
    const T = WORLD.MOBS[WORLD.MOB_IDS[ti]], g = new THREE.Group(), body = new THREE.Group(), S0 = T.size / 18;
    const c = new THREE.Color(T.color), M = col => new THREE.MeshLambertMaterial({ color: col, flatShading: true });
    const skin = M(c), dark = M(c.clone().multiplyScalar(0.6));
    if (T.glow) { skin.emissive = new THREE.Color(T.glow); skin.emissiveIntensity = 0.35; }
    const eyes = (y, z, sep, r = 2.6, color = '#111') => { for (const s of [-1, 1]) addPart(body, new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color }), s * sep, y, z); };
    switch (T.model) {
      case 'slime':
        addPart(body, new THREE.SphereGeometry(18, 16, 12), new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.85 }), 0, 14, 0).scale.set(1, 0.8, 1);
        eyes(18, 14, 6, 3.2); break;
      case 'wolf':
        addPart(body, new THREE.BoxGeometry(16, 16, 32), skin, 0, 18, 0);
        addPart(body, new THREE.BoxGeometry(14, 13, 14), skin, 0, 24, 20);
        addPart(body, new THREE.BoxGeometry(8, 7, 8), dark, 0, 21, 29);
        for (const s of [-1, 1]) { addPart(body, new THREE.ConeGeometry(3, 8, 4), dark, s * 5, 34, 18); for (const z of [-10, 10]) addPart(body, new THREE.BoxGeometry(4, 12, 4), dark, s * 6, 6, z); }
        addPart(body, new THREE.BoxGeometry(4, 4, 14), dark, 0, 24, -20, 0.6);
        eyes(27, 27, 4, 1.8, '#ffdd00'); break;
      case 'spider':
        addPart(body, new THREE.SphereGeometry(14, 12, 10), skin, 0, 16, -4);
        addPart(body, new THREE.SphereGeometry(9, 10, 8), dark, 0, 14, 12);
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) addPart(body, new THREE.CylinderGeometry(1.4, 1.4, 28, 5), dark, s * 16, 12, -8 + k * 6, 0, 0, s * 1.1);
        eyes(17, 20, 3, 2, '#ff2020'); break;
      case 'skeleton':
        addPart(body, new THREE.CylinderGeometry(4, 4, 22, 6), skin, 0, 20, 0);
        for (let k = 0; k < 3; k++) addPart(body, new THREE.TorusGeometry(7, 1.4, 4, 10), skin, 0, 22 + k * 5, 0, Math.PI / 2);
        addPart(body, new THREE.SphereGeometry(8, 10, 8), skin, 0, 40, 0);
        for (const s of [-1, 1]) addPart(body, new THREE.CylinderGeometry(1.6, 1.6, 20, 5), skin, s * 4, 6, 0);
        addPart(body, new THREE.TorusGeometry(13, 1.4, 5, 16, Math.PI), M('#4a3b30'), 12, 26, 6, 0, Math.PI / 2, Math.PI / 2);
        eyes(41, 7, 3, 2, '#7b2cbf'); break;
      case 'scorpion':
        addPart(body, new THREE.BoxGeometry(22, 9, 26), skin, 0, 9, 0);
        for (let k = 0; k < 4; k++) addPart(body, new THREE.SphereGeometry(5 - k * 0.6, 8, 6), skin, 0, 14 + k * 8, -14 - k * 3 + (k > 2 ? 6 : 0));
        addPart(body, new THREE.ConeGeometry(3, 10, 6), dark, 0, 44, -12, -0.6);
        for (const s of [-1, 1]) { addPart(body, new THREE.BoxGeometry(6, 6, 14), dark, s * 14, 9, 18); for (let k = 0; k < 3; k++) addPart(body, new THREE.CylinderGeometry(1.2, 1.2, 16, 4), dark, s * 14, 5, -6 + k * 7, 0, 0, s * 1.2); }
        eyes(13, 14, 4, 1.8); break;
      case 'golem':
        addPart(body, new THREE.BoxGeometry(28, 26, 20), skin, 0, 24, 0);
        addPart(body, new THREE.BoxGeometry(16, 14, 14), skin, 0, 44, 0);
        for (const s of [-1, 1]) { addPart(body, new THREE.BoxGeometry(9, 24, 9), dark, s * 20, 22, 0); addPart(body, new THREE.BoxGeometry(9, 12, 9), dark, s * 8, 6, 0); }
        eyes(46, 7.5, 4, 2.2, T.glow || '#00e5ff'); break;
      case 'demon':
        addPart(body, new THREE.CylinderGeometry(10, 14, 30, 7), skin, 0, 16, 0);
        addPart(body, new THREE.SphereGeometry(10, 10, 8), skin, 0, 38, 0);
        for (const s of [-1, 1]) { addPart(body, new THREE.ConeGeometry(2.5, 12, 5), M('#2a1a1a'), s * 6, 50, 0, 0, 0, -s * 0.4); addPart(body, new THREE.ConeGeometry(12, 26, 3), dark, s * 18, 30, -8, 0, 0, s * 1.2); }
        eyes(40, 8, 3.5, 2.2, '#ffe14d'); break;
      case 'dragon':
        addPart(body, new THREE.SphereGeometry(16, 12, 10), skin, 0, 20, 0).scale.set(1, 0.9, 1.6);
        addPart(body, new THREE.BoxGeometry(10, 10, 18), skin, 0, 30, 26);
        addPart(body, new THREE.BoxGeometry(8, 6, 10), dark, 0, 27, 37);
        for (const s of [-1, 1]) {
          addPart(body, new THREE.ConeGeometry(2, 10, 5), M('#2a1a1a'), s * 4, 38, 24, -0.6);
          const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.lineTo(34, 20); wing.lineTo(30, 4); wing.lineTo(22, 8); wing.lineTo(18, -4); wing.lineTo(0, 0);
          const w = addPart(body, new THREE.ShapeGeometry(wing), new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(0.7), side: THREE.DoubleSide, emissive: new THREE.Color(T.glow || '#000'), emissiveIntensity: 0.3 }), s * 8, 28, 0);
          w.scale.x = s; w.rotation.y = s * 0.3;
        }
        for (let k = 0; k < 4; k++) addPart(body, new THREE.SphereGeometry(6 - k, 8, 6), skin, 0, 18 - k * 2, -22 - k * 9);
        eyes(33, 34, 4, 2, '#ffe14d'); break;
    }
    body.scale.setScalar(S0); g.add(body);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(T.size * 1.1, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.8; g.add(sh);
    if (T.boss) {   // los jefes tienen corona y un aura
      const crown = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#ffc928', emissive: '#7a5500' });
      addPart(crown, new THREE.CylinderGeometry(9, 9, 6, 12, 1, true), gold, 0, 0, 0);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; addPart(crown, new THREE.ConeGeometry(2.2, 7, 5), gold, Math.cos(a) * 8, 5, Math.sin(a) * 8); }
      crown.position.y = T.size * 2.3 + 10; g.add(crown);
      const aura = new THREE.Mesh(new THREE.RingGeometry(T.size * 1.2, T.size * 1.45, 40), new THREE.MeshBasicMaterial({ color: '#ff2050', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      aura.rotation.x = -Math.PI / 2; aura.position.y = 1.2; g.add(aura); g.userData.aura = aura;
    }
    // Barra de vida (fondo + relleno que se achica desde la izquierda)
    const W = T.boss ? 120 : 46, top = T.size * 2.3 + (T.boss ? 28 : 12);
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#000000', depthTest: false, transparent: true, opacity: 0.6 }));
    bg.scale.set(W + 4, T.boss ? 10 : 7, 1); bg.position.y = top; bg.renderOrder = 9;
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: T.boss ? '#ff2050' : '#e53935', depthTest: false }));
    fill.center.set(0, 0.5); fill.scale.set(W, T.boss ? 7 : 5, 1); fill.position.set(-W / 2, top, 0); fill.renderOrder = 10;
    g.add(bg, fill);
    this.R.scene.add(g);
    return { g, body, fill, W, top, T, x: 0, y: 0, name: null, nameKey: '', ti };
  },
  clearMobs() { for (const id in this.mobs) this.removeMob(id); },
  removeMob(id) {
    const m = this.mobs[id]; if (!m) return;
    disposeSprite(m.name); this.R.scene.remove(m.g);
    m.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.isSprite) o.material.dispose(); });
    delete this.mobs[id];
  },
  updateMobs(R, now, dt) {
    this.R = R;
    const seen = new Set();
    for (const a of S.view.mobs) {
      const [id, ti, x, y, hp, lv, anim, ang] = a; seen.add(id);
      let m = this.mobs[id];
      if (!m) { m = this.mobs[id] = this.makeMob(ti); m.x = x; m.y = y; }
      if (Math.hypot(x - m.x, y - m.y) > 200) { m.x = x; m.y = y; }
      const k = 1 - Math.pow(0.0005, dt); m.x += (x - m.x) * k; m.y += (y - m.y) * k;
      m.g.visible = anim !== 3;                 // 3 = muerto (esperando reaparecer)
      m.g.position.set(m.x, 0, m.y);
      m.body.rotation.y = ang / 100;
      // Animación: rebote al caminar, estocada al atacar, se infla al cargar el golpe de jefe
      const s = m.T.size / 18;
      if (m.T.model === 'slime') m.body.scale.set(s * (1 + Math.sin(now / 120) * 0.08), s * (1 - Math.sin(now / 120) * 0.08), s);
      m.body.position.y = anim === 1 ? Math.abs(Math.sin(now / 90)) * 4 : 0;
      m.body.position.z = anim === 2 ? 6 : 0;
      if (anim === 4) m.body.scale.setScalar(s * (1 + Math.sin(now / 50) * 0.08));
      else if (m.T.model !== 'slime') m.body.scale.setScalar(s);
      if (m.g.userData.aura) { m.g.userData.aura.rotation.z = now / 600; m.g.userData.aura.material.opacity = 0.4 + Math.sin(now / 200) * 0.2; }
      m.fill.scale.x = m.W * hp / 100;
      const nameKey = `${m.T.boss ? '👑 ' : ''}${m.T.n} Nv${lv}`;
      if (nameKey !== m.nameKey) {
        disposeSprite(m.name); m.nameKey = nameKey;
        m.name = textSprite(nameKey, m.T.boss ? 40 : 30, m.T.boss ? 0.5 : 0.4); m.name.position.y = m.top + (m.T.boss ? 16 : 11); m.g.add(m.name);
      }
    }
    for (const id in this.mobs) if (!seen.has(+id)) this.removeMob(id);
  },
};

// =====================================================================
//  RED: conexión entre celulares (PeerJS + servidor TURN para datos móviles)
//  El anfitrión corre la simulación (sim.js) y manda el estado a los demás.
// =====================================================================

const TURN_APP = 'empujon_juego';
const TURN_KEY = '9b42d9c21099022f7e84821ef3c021cfa084';

const Net = {
  iceServers: null,

  async ice() {
    if (this.iceServers) return this.iceServers;
    try {
      const ac = new AbortController(); setTimeout(() => ac.abort(), 5000);
      const r = await fetch(`https://${TURN_APP}.metered.live/api/v1/turn/credentials?apiKey=${TURN_KEY}`, { signal: ac.signal });
      this.iceServers = await r.json();
    } catch (e) { console.warn('No se pudo obtener TURN', e); }
    if (!Array.isArray(this.iceServers) || !this.iceServers.length) this.iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    return this.iceServers;
  },

  async makePeer(id) {
    const p = new Peer(id, { config: { iceServers: await this.ice() } });
    // Si el celu sale a otra app (ej. WhatsApp) se puede cortar la señal: reconectamos solos
    p.on('disconnected', () => setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1000));
    p.on('call', c => Voice.onIncomingCall(c));
    return p;
  },

  // ---------- Mensajes de este celular hacia el anfitrión ----------
  sendInput() {
    if (S.isHost) Sim.setInput(S.myId, { ...S.keys });
    else if (S.hostConn && S.hostConn.open) S.hostConn.send({ t: 'in', k: { ...S.keys } });
  },
  sendCtl(msg) {
    if (S.isHost) Sim.handleCtl(S.myId, msg);
    else if (S.hostConn && S.hostConn.open) S.hostConn.send(msg);
  },
  // Anfitrión → un jugador puntual (ej. experiencia ganada)
  sendTo(id, msg) {
    if (id === S.myId) this.onPrivate(msg);
    else { const c = Sim.conns[id]; if (c && c.open) c.send(msg); }
  },
  onPrivate(msg) {
    if (msg.t === 'xp') UI.gainXp(msg.n, msg.why, msg);
    else if (msg.t === 'buff') UI.buffToast(msg.ty, msg.from);
    else if (msg.t === 'cbuff') UI.classBuffToast(msg.c, msg.from);
    else if (msg.t === 'pinv') Party.invited(msg.from, msg.name);
    else if (msg.t === 'note') UI.toast(msg.m);
    else if (msg.t === 'event') UI.eventAlert(msg);
    else if (msg.t === 'relay') Trade.onMsg(msg.from, msg.name, msg.m || {});
  },

  // ---------- Crear sala (anfitrión) ----------
  async host(mode = 'arena') {
    Profile.save();
    Sim.mode = mode;
    S.roomCode = randCode(); UI.status('Creando sala...');
    S.peer = await this.makePeer(CONFIG.PREFIX + S.roomCode);
    S.peer.on('open', id => {
      if (S.isHost) return; // reconexión: ya estaba jugando
      S.isHost = true; S.myId = id;
      Sim.addPlayer(id, Profile.joinInfo());
      if (mode === 'adventure') PvE.init(); else Sim.placePlayers();
      UI.enterGame(); Sim.start();
    });
    S.peer.on('connection', c => {
      c.on('data', d => {
        if (d.t === 'join') {
          if (Sim.count() >= CONFIG.MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
          Sim.conns[c.peer] = c; Sim.addPlayer(c.peer, d);
          if (Sim.mode === 'arena' && Sim.game.state === 'lobby') Sim.placePlayers();
          c.send({ t: 'welcome' });
        } else if (d.t === 'in') Sim.setInput(c.peer, d.k);
        else Sim.handleCtl(c.peer, d);
      });
      c.on('close', () => Sim.removePlayer(c.peer));
    });
    S.peer.on('error', e => {
      if (e.type === 'unavailable-id' && !S.isHost) { S.peer.destroy(); this.host(); }
      else if (!S.isHost && !['network', 'server-error', 'socket-error'].includes(e.type)) UI.status('Error: ' + e.type);
    });
  },

  // ---------- Unirse a una sala ----------
  async join(code) {
    S.roomCode = code;
    Profile.save();
    if (S.peer) S.peer.destroy();
    UI.status('Conectando...');
    S.peer = await this.makePeer();
    setTimeout(() => { if (!S.joined) UI.status('No se pudo conectar con la sala. Revisá el código, que el anfitrión tenga el juego abierto en pantalla, y probá de nuevo.'); }, 15000);
    S.peer.on('open', id => {
      if (S.hostConn) return; // reconexión al servidor de señal: la partida sigue
      S.myId = id;
      S.hostConn = S.peer.connect(CONFIG.PREFIX + code);
      S.hostConn.on('open', () => S.hostConn.send({ t: 'join', ...Profile.joinInfo() }));
      S.hostConn.on('data', d => {
        if (d.t === 'welcome') { S.joined = true; UI.enterGame(); }
        else if (d.t === 'm') { S.lastMeta = d; Voice.sync(d.p); }
        else if (d.t === 'q' && S.lastMeta) {
          S.view = Net.buildView(S.lastMeta, d); S.viewTime = performance.now();
          for (const f of d.fx || []) S.newFx.push(f);
        }
        else if (d.t === 'full') UI.status('La sala está llena (máx. ' + CONFIG.MAX_PLAYERS + ')');
        else this.onPrivate(d);
      });
      S.hostConn.on('close', () => { if (!S.joined) return; alert('Se cortó la conexión con el anfitrión'); location.reload(); });
    });
    S.peer.on('error', e => {
      if (e.type === 'peer-unavailable') UI.status('No existe una sala con ese código');
      else if (!['network', 'server-error', 'socket-error'].includes(e.type)) UI.status('Error: ' + e.type);
    });
  },

  // Arma lo que se dibuja a partir de los datos fijos (meta) y las posiciones (q)
  buildView(meta, q) {
    return {
      mode: meta.mode || 'arena', dg: meta.dg || null, ev: meta.ev || null, am: meta.am || 0, st: meta.st, m: meta.m, f: meta.f || [], r: q.r, s: q.s || [], u: q.u || [], mobs: q.m || [], bosses: q.b || [],
      p: meta.p.map((m, k) => {
        const z = q.p[k] || [];
        return { i: m[0], n: m[1], c: m[2], s: m[3], cl: m[4], e: m[5], v: m[6], lv: m[7], back: m[8], hat: m[9], gear: m[10] || [],
                 x: z[0] || 0, y: z[1] || 0, a: z[2], f: (z[3] || 0) / 100, d: (z[4] || 0) / 100, k: (z[5] || 0) / 100,
                 qk: (z[6] || 0) / 100, ang: (z[7] || 0) / 100, fly: z[8], bm: z[9] || 0, fk: (z[10] || 0) / 100,
                 bt: [z[11] || 0, z[12] || 0, z[13] || 0], // segundos que le quedan a ⚡ 💪 🛡️
                 hpPct: z[14] ?? 100, respawn: z[15] || 0, hp: z[16] || 0, maxHp: z[17] || 0, uk: (z[18] || 0) / 100,
                 party: m[8] || 0, pet: m[11] || 'none', team: m[12] ?? -1, hill: z[25] || 0, cbm: z[19] || 0, bk: (z[20] || 0) / 100, cbt: [z[21] || 0, z[22] || 0, z[23] || 0, z[24] || 0] };
      }),
    };
  },
};

function randCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = '';
  for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.peer && !S.peer.destroyed && S.peer.disconnected) S.peer.reconnect();
});

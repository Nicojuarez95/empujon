// Estado compartido entre módulos (lo que ve este celular).
const S = {
  peer: null, isHost: false, myId: null, roomCode: '', joined: false, hostConn: null,
  view: { st: 'lobby', r: CONFIG.MAXR, m: '', f: [], p: [], s: [], u: [] },
  viewTime: 0, lastMeta: null, newFx: [],
  keys: { up: 0, down: 0, left: 0, right: 0, dash: 0, sk: 0, sq: 0, fl: 0, ul: 0, bf: 0, jx: 0, jy: 0 },
};
const $ = id => document.getElementById(id);

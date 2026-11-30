// =====================================================================
//  CHAT DE VOZ: cada uno se conecta directo con los demás que activaron la voz.
// =====================================================================

const Voice = {
  stream: null, on: false, muted: false, calls: {}, lastList: null,
  // Calidad baja para gastar menos datos
  lowBitrate: sdp => sdp.replace(/(a=fmtp:111 [^\r\n]*)/g, '$1;maxaveragebitrate=16000'),

  async toggle() {
    if (!this.on) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) { alert('No se pudo usar el micrófono. Dale permiso a Chrome para usarlo y probá de nuevo.'); return; }
      this.on = true; this.muted = false; Net.sendCtl({ t: 'v', v: 1 });
      if (this.lastList) this.sync(this.lastList);
    } else {
      this.muted = !this.muted; this.stream.getAudioTracks().forEach(t => t.enabled = !this.muted);
    }
    UI.voiceButton(this.muted);
  },
  sync(metaP) {
    this.lastList = metaP;
    if (!this.on || !S.peer) return;
    const ids = new Set(metaP.filter(m => m[6]).map(m => m[0]));
    for (const id of ids) {
      if (id === S.myId || this.calls[id]) continue;
      // El de id "menor" llama, así no hay llamadas dobles
      if (S.myId < id) this.setup(id, S.peer.call(id, this.stream, { sdpTransform: this.lowBitrate }));
    }
    for (const id in this.calls) if (!ids.has(id)) { this.calls[id].close(); this.dropAudio(id); delete this.calls[id]; }
  },
  onIncomingCall(c) {
    if (!this.on) { c.close(); return; }
    if (this.calls[c.peer]) this.calls[c.peer].close();
    c.answer(this.stream, { sdpTransform: this.lowBitrate });
    this.setup(c.peer, c);
  },
  setup(id, c) {
    if (!c) return;
    this.calls[id] = c;
    c.on('stream', s => {
      let a = document.getElementById('au-' + id);
      if (!a) { a = document.createElement('audio'); a.id = 'au-' + id; a.autoplay = true; a.playsInline = true; document.body.append(a); }
      a.srcObject = s; a.play().catch(() => {});
    });
    const end = () => { if (this.calls[id] === c) { delete this.calls[id]; this.dropAudio(id); } };
    c.on('close', end); c.on('error', end);
  },
  dropAudio(id) { const a = document.getElementById('au-' + id); if (a) a.remove(); },
};
setInterval(() => { if (Voice.on && Voice.lastList) Voice.sync(Voice.lastList); }, 3000);

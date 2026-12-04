'use client';
/* =====================================================================================
   Βίντεο/ήχος αίθουσας: δίκτυο «mesh» WebRTC (κάθε συμμετέχων συνδέεται απευθείας με κάθε άλλον).
   - Σταθερά transceivers ήχου/εικόνας από την αρχή → μικρόφωνο, κάμερα και κοινή χρήση οθόνης αλλάζουν με
     replaceTrack, χωρίς νέα διαπραγμάτευση.
   - Ξεκινά πάντα ο συμμετέχων με το μεγαλύτερο id (καμία «σύγκρουση» προσφορών).
   - Trickle ICE, επανεκκίνηση ICE αν χαθεί η σύνδεση, TURN από τον διακομιστή για δύσκολα δίκτυα.
   ===================================================================================== */
export class Mesh {
  constructor({ me, ice, signal, onRemote, onState }) {
    this.me = me; this.ice = ice || [{ urls: 'stun:stun.l.google.com:19302' }]; this.signal = signal; this.onRemote = onRemote; this.onState = onState;
    this.peers = new Map(); this.audio = null; this.video = null; this.closed = false;
  }
  /** Ενημέρωση της λίστας παρόντων: σύνδεση με τους νέους, αποσύνδεση από όσους έφυγαν. */
  sync(ids) {
    if (this.closed || this.ready === false) return;
    const want = new Set(ids.filter((x) => x !== this.me));
    for (const id of [...this.peers.keys()]) if (!want.has(id)) this.drop(id);
    for (const id of want) if (!this.peers.has(id) && this.me > id) this.call(id);
    this.tune();
  }
  peer(id) {
    let p = this.peers.get(id); if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: this.ice, bundlePolicy: 'max-bundle' });
    p = { id, pc, stream: new MediaStream(), queue: [], out: [], t: null, restartT: null, state: 'new' };
    pc.onicecandidate = (e) => { if (!e.candidate) return; p.out.push(e.candidate.toJSON()); clearTimeout(p.t); p.t = setTimeout(() => { const c = p.out.splice(0, 40); if (c.length) this.signal(id, 'ice', { c }); }, 90); };
    pc.ontrack = (e) => { const s = p.stream; s.getTracks().filter((t) => t.kind === e.track.kind).forEach((t) => s.removeTrack(t)); s.addTrack(e.track); e.track.onunmute = () => this.onRemote(id, s); this.onRemote(id, s); };
    pc.onconnectionstatechange = () => {
      p.state = pc.connectionState; this.onState?.(id, p.state);
      if (p.state === 'failed' && this.me > id) this.restart(id);
      if (p.state === 'disconnected') { clearTimeout(p.restartT); p.restartT = setTimeout(() => { if (pc.connectionState === 'disconnected' && this.me > id) this.restart(id); }, 4000); }
    };
    this.peers.set(id, p);
    p.watch = setInterval(() => { if (this.closed) return; const st = pc.connectionState; if (st === 'connected') { p.tries = 0; return; } p.age = (p.age || 0) + 1; if (p.age >= 10 && this.me > id && (p.tries || 0) < 6) { p.age = 0; p.tries = (p.tries || 0) + 1; this.restart(id); } }, 1000);
    return p;
  }
  async call(id, restart = false) {
    const p = this.peer(id), pc = p.pc;
    try {
      if (!pc.getTransceivers().length) { pc.addTransceiver(this.audio || 'audio', { direction: 'sendrecv' }); pc.addTransceiver(this.video || 'video', { direction: 'sendrecv' }); }
      await this.attach(p);
      const offer = await pc.createOffer(restart ? { iceRestart: true } : undefined); await pc.setLocalDescription(offer);
      this.signal(id, 'offer', { sdp: pc.localDescription.sdp });
    } catch (e) { console.warn('rtc offer', e); }
  }
  restart(id) { const p = this.peers.get(id); if (!p || this.closed) return; this.call(id, true); }
  async attach(p) {
    for (const t of p.pc.getTransceivers()) {
      const kind = t.receiver.track?.kind; if (!kind) continue;
      if (t.direction !== 'sendrecv') t.direction = 'sendrecv';
      const want = kind === 'audio' ? this.audio : this.video;
      if (t.sender.track !== want) { try { await t.sender.replaceTrack(want); } catch {} }
    }
  }
  /** Σήματα από τους άλλους. */
  async onSignal(from, kind, data) {
    if (this.closed) return;
    if (kind === 'bye') { this.drop(from); return; }
    if (kind === 'hello') { this.drop(from); if (this.me > from) this.call(from); return; }
    const p = this.peer(from), pc = p.pc;
    try {
      if (kind === 'offer') {
        if (pc.signalingState !== 'stable') { try { await pc.setLocalDescription({ type: 'rollback' }); } catch {} }
        await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
        await this.attach(p);
        const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
        this.signal(from, 'answer', { sdp: pc.localDescription.sdp });
        this.flush(p);
      } else if (kind === 'answer') {
        if (pc.signalingState === 'have-local-offer') { await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp }); this.flush(p); }
      } else if (kind === 'ice') {
        for (const c of data.c || []) { if (pc.remoteDescription) { try { await pc.addIceCandidate(c); } catch {} } else p.queue.push(c); }
      } else if (kind === 'hello') {
        // ο άλλος μπήκε ξανά (π.χ. ανανέωσε τη σελίδα): καθαρή σύνδεση από την αρχή
        this.drop(from); if (this.me > from) this.call(from);
      }
    } catch (e) { console.warn('rtc', kind, e); }
  }
  async flush(p) { const q = p.queue.splice(0); for (const c of q) { try { await p.pc.addIceCandidate(c); } catch {} } }
  drop(id) { const p = this.peers.get(id); if (!p) return; clearInterval(p.watch); clearTimeout(p.t); clearTimeout(p.restartT); try { p.pc.close(); } catch {} this.peers.delete(id); this.onRemote(id, null); }
  /** Αλλαγή του τι στέλνουμε (μικρόφωνο, κάμερα ή οθόνη) σε όλους. */
  async setTracks({ audio, video }) {
    if (audio !== undefined) this.audio = audio; if (video !== undefined) this.video = video;
    await Promise.all([...this.peers.values()].map((p) => this.attach(p)));
    this.tune();
  }
  /** Όσο περισσότεροι, τόσο χαμηλότερη ποιότητα εικόνας ανά σύνδεση (για να αντέχει το δίκτυο). */
  tune(screen = this.screen) {
    const n = this.peers.size, max = screen ? 1500000 : n <= 2 ? 1200000 : n <= 4 ? 700000 : n <= 7 ? 400000 : 250000;
    for (const p of this.peers.values()) for (const s of p.pc.getSenders()) {
      if (s.track?.kind !== 'video') continue;
      try { const prm = s.getParameters(); if (!prm.encodings?.length) prm.encodings = [{}]; prm.encodings[0].maxBitrate = max; if (!screen && n > 4) prm.encodings[0].scaleResolutionDownBy = 2; else delete prm.encodings[0].scaleResolutionDownBy; s.setParameters(prm).catch(() => {}); } catch {}
    }
  }
  stats() { return [...this.peers.values()].map((p) => ({ id: p.id, state: p.pc.connectionState })); }
  close() { this.closed = true; for (const id of [...this.peers.keys()]) { this.signal(id, 'bye', {}); this.drop(id); } }
}

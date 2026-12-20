/* =====================================================================================
   Εφέ φόντου του Wrapped σε <canvas>: ισοϋψείς (τοπογραφικός χάρτης), υδρόγειος από κομμάτια,
   αύρα, κύματα ήχου. Όλα «αναπνέουν» με την ενέργεια της μουσικής (0..1) και ακολουθούν το δάχτυλο.
   ===================================================================================== */

/* ---- γρήγορος θόρυβος (value noise) ---- */
const P = new Uint8Array(512);
{ let s = 1337; const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
  const a = P[P[X] + Y] / 255, b = P[P[X + 1] + Y] / 255, c = P[P[X] + Y + 1] / 255, d = P[P[X + 1] + Y + 1] / 255;
  const u = fade(xf), v = fade(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => vnoise(x, y) * 0.65 + vnoise(x * 2.1 + 7.3, y * 2.1 - 3.1) * 0.35;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };

/** Ζωγραφίζει ένα καρέ. o = { fx, pal:{bg,fg,a,b}, t (δευτ.), age (δευτ. από την αρχή της σκηνής), energy, beat, px, py (0..1), touch } */
export function drawFx(ctx, w, h, o) {
  ctx.clearRect(0, 0, w, h);
  if (o.fx === 'iris') iris(ctx, w, h, o);
  else if (o.fx === 'contour') contour(ctx, w, h, o);
  else if (o.fx === 'globe') globe(ctx, w, h, o);
  else if (o.fx === 'aura') aura(ctx, w, h, o);
  else if (o.fx === 'rings') rings(ctx, w, h, o);
}

/* ---------- κύματα φωτός (η υπογραφή του Wrapped): ιριδίζουσες καμπύλες, πάνω και κάτω, με λάμψη ---------- */
function iris(ctx, w, h, o) {
  const c = o.pal.c || o.pal.b, e = o.energy, cxs = ((o.px ?? 0.5) - 0.5) * 0.3;
  // μωβ λάμψη στο κέντρο
  const R = Math.max(w, h) * 0.75, gl = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R);
  gl.addColorStop(0, rgba(c, 0.30 + e * 0.2)); gl.addColorStop(0.5, rgba(c, 0.10)); gl.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h);
  const N = 5, steps = 72, age = Math.min(1, o.age / 1.3), open = 1 - Math.pow(1 - age, 3);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, rgba(c, 0)); grad.addColorStop(0.16, rgba(c, 0.85)); grad.addColorStop(0.36, rgba(o.pal.b, 0.9));
  grad.addColorStop(0.47, rgba(o.pal.a, 1)); grad.addColorStop(0.5, rgba('#FFF6B8', 1)); grad.addColorStop(0.53, rgba(o.pal.a, 1));
  grad.addColorStop(0.66, rgba(c, 0.9)); grad.addColorStop(0.86, rgba(o.pal.b, 0.8)); grad.addColorStop(1, rgba(o.pal.b, 0));
  ctx.save();
  ctx.shadowColor = rgba(o.pal.a, 0.9); ctx.shadowBlur = Math.min(w, h) * (0.025 + e * 0.04);
  for (const top of [true, false]) for (let i = 0; i < N; i++) {
    // κάθε «κορδέλα» κρέμεται από την άκρη και βουτάει προς τη μέση, πιο βαθιά στο κέντρο (σαν φακός)
    const D = h * (0.07 + i * 0.045) * open * (1 + e * 0.55 + Math.sin(o.t * 2.4 + i * 0.9) * 0.05);
    const th = h * (0.012 + (N - i) * 0.004) * (1 + e * 1.1);
    const pw = 1.6 + i * 0.35;
    const y = (u, k) => { const env = Math.pow(Math.max(0, 1 - Math.pow((u - cxs) / 1.05, 2)), pw); const wob = (vnoise(u * 2.6 + i * 4.1, o.t * 0.45 + i) - 0.5) * h * 0.018 * env; const d = (D + k) * env + wob; return top ? d : h - d; };
    ctx.beginPath();
    for (let s2 = 0; s2 <= steps; s2++) { const u = (s2 / steps) * 2 - 1, x = (u * 0.5 + 0.5) * w; s2 ? ctx.lineTo(x, y(u, 0)) : ctx.moveTo(x, y(u, 0)); }
    for (let s2 = steps; s2 >= 0; s2--) { const u = (s2 / steps) * 2 - 1, x = (u * 0.5 + 0.5) * w; ctx.lineTo(x, y(u, th)); }
    ctx.closePath();
    ctx.globalAlpha = (1 - i * 0.14) * (0.8 + e * 0.2);
    ctx.fillStyle = grad; ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

/* ---------- ισοϋψείς: marching squares πάνω σε κινούμενο θόρυβο ---------- */
function contour(ctx, w, h, o) {
  const cell = Math.max(10, Math.round(Math.min(w, h) / 46)), cols = Math.ceil(w / cell) + 1, rows = Math.ceil(h / cell) + 1;
  const F = new Float32Array(cols * rows), sc = 2.6 / Math.min(w, h), t = o.t * 0.11, e = o.energy;
  const cx = w * (o.px ?? 0.5), cy = h * (o.py ?? 0.5), R = Math.min(w, h) * 0.55;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cell, y = j * cell;
    let v = fbm(x * sc + t, y * sc - t * 0.7);
    const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
    v += Math.exp(-d2 * 2.2) * (0.18 + o.touch * 0.35 + e * 0.22);   // «λόφος» κάτω από το δάχτυλο, φουσκώνει με τον ήχο
    F[j * cols + i] = v;
  }
  const levels = 9, off = (o.t * 0.035 + e * 0.06) % (1 / levels);
  const cols3 = [o.pal.a, o.pal.fg, o.pal.b];
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let L = 0; L < levels; L++) {
    const iso = 0.2 + (L / levels) + off;
    ctx.beginPath();
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = F[j * cols + i], b = F[j * cols + i + 1], c = F[(j + 1) * cols + i + 1], d = F[(j + 1) * cols + i];
      const k = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const x = i * cell, y = j * cell;
      const tA = [x + cell * (iso - a) / (b - a), y], tB = [x + cell, y + cell * (iso - b) / (c - b)], tC = [x + cell * (iso - d) / (c - d), y + cell], tD = [x, y + cell * (iso - a) / (d - a)];
      const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      switch (k) {
        case 1: case 14: seg(tC, tD); break; case 2: case 13: seg(tB, tC); break; case 3: case 12: seg(tB, tD); break;
        case 4: case 11: seg(tA, tB); break; case 5: seg(tA, tD); seg(tB, tC); break; case 6: case 9: seg(tA, tC); break;
        case 7: case 8: seg(tA, tD); break; case 10: seg(tA, tB); seg(tC, tD); break; default: break;
      }
    }
    ctx.strokeStyle = rgba(cols3[L % 3], L % 3 === 1 ? 0.28 : 0.85);
    ctx.lineWidth = (L % 3 === 1 ? 1.4 : 2.6) * (1 + e * 0.9) * (Math.min(w, h) / 420);
    ctx.stroke();
  }
}

/* ---------- υδρόγειος: κομμάτια-ισοϋψείς που ενώνονται σε κύκλο και πάλλονται ---------- */
function globe(ctx, w, h, o) {
  const cx = w / 2 + ((o.px ?? 0.5) - 0.5) * w * 0.08, cy = h * 0.5 + ((o.py ?? 0.5) - 0.5) * h * 0.06;
  const R = Math.min(w, h) * 0.42 * (1 + o.energy * 0.08 + Math.sin(o.t * 2.2) * 0.012);
  const k = Math.min(1, o.age / 1.6), ease = 1 - Math.pow(1 - k, 4);    // συναρμολόγηση στην αρχή της σκηνής
  const N = 9, cols = [o.pal.a, o.pal.b, o.pal.c || o.pal.fg];
  for (let i = 0; i < N; i++) {
    const r0 = R * (1 - i / N), r1 = R * (1 - (i + 1) / N) + 1, pieces = 3 + (i % 2);
    for (let p = 0; p < pieces; p++) {
      const a0 = (p / pieces) * Math.PI * 2 + i * 0.7 + o.t * (i % 2 ? 0.05 : -0.04), a1 = a0 + (Math.PI * 2) / pieces;
      const mid = (a0 + a1) / 2, spread = (1 - ease) * Math.min(w, h) * (0.25 + i * 0.05);
      const ox = Math.cos(mid) * spread, oy = Math.sin(mid) * spread, rot = (1 - ease) * (p % 2 ? 0.6 : -0.6);
      ctx.save(); ctx.translate(cx + ox, cy + oy); ctx.rotate(rot);
      ctx.beginPath();
      const steps = 40;
      for (let s = 0; s <= steps; s++) { const a = a0 + (a1 - a0) * (s / steps), wob = 1 + (vnoise(Math.cos(a) * 2 + i, Math.sin(a) * 2 + o.t * 0.4) - 0.5) * 0.12 * (1 + o.energy); const x = Math.cos(a) * r0 * wob, y = Math.sin(a) * r0 * wob; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      for (let s = steps; s >= 0; s--) { const a = a0 + (a1 - a0) * (s / steps), wob = 1 + (vnoise(Math.cos(a) * 2 + i + 1, Math.sin(a) * 2 + o.t * 0.4) - 0.5) * 0.12 * (1 + o.energy); ctx.lineTo(Math.cos(a) * r1 * wob, Math.sin(a) * r1 * wob); }
      ctx.closePath();
      ctx.fillStyle = rgba(cols[(i + p) % 3], i % 3 === 2 ? 0.14 : 0.92 - i * 0.05);
      ctx.fill();
      ctx.restore();
    }
  }
  // λεπτές ισοϋψείς πάνω από τον κόσμο
  ctx.strokeStyle = rgba(o.pal.fg, 0.35); ctx.lineWidth = Math.max(1, Math.min(w, h) / 380);
  for (let i = 1; i < 5; i++) { ctx.beginPath(); for (let s = 0; s <= 90; s++) { const a = (s / 90) * Math.PI * 2, rr = R * (0.18 + i * 0.2) * (1 + (vnoise(Math.cos(a) * 3 + i * 5, Math.sin(a) * 3 + o.t * 0.5) - 0.5) * 0.25) * ease; const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
}

/* ---------- αύρα: θολά χρώματα σε μικρό καμβά, μεγεθυμένα (φυσικό blur) ---------- */
let auraC = null;
function aura(ctx, w, h, o) {
  if (typeof document === 'undefined') return;
  if (!auraC) { auraC = document.createElement('canvas'); auraC.width = 48; auraC.height = 84; }
  const g = auraC.getContext('2d'), W = auraC.width, H = auraC.height;
  g.clearRect(0, 0, W, H);
  const blobs = [[o.pal.a, 0], [o.pal.b, 1], [o.pal.c || o.pal.fg, 2], [o.pal.a, 3], [o.pal.b, 4]];
  for (const [c, i] of blobs) {
    const x = (0.5 + Math.sin(o.t * (0.21 + i * 0.05) + i * 2) * 0.38 + ((o.px ?? 0.5) - 0.5) * 0.3) * W;
    const y = (0.5 + Math.cos(o.t * (0.17 + i * 0.04) + i) * 0.36 + ((o.py ?? 0.5) - 0.5) * 0.3) * H;
    const r = (0.42 + 0.12 * Math.sin(o.t * 0.5 + i) + o.energy * 0.25) * W;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(c, i === 2 ? 0.35 : 0.85)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = 0.85 + o.energy * 0.15; ctx.drawImage(auraC, 0, 0, w, h); ctx.globalAlpha = 1;
}

/* ---------- κύματα ήχου: δαχτυλίδια σε κάθε χτύπο ---------- */
const ringsState = { list: [], last: 0, lastBeat: 0 };
function rings(ctx, w, h, o) {
  const S = ringsState, now = o.t;
  if (o.age < 0.05) { S.list = []; S.last = now - 1; }
  if ((o.beat && now - S.lastBeat > 0.18) || now - S.last > 0.75) { S.list.push({ t0: now, x: o.px ?? 0.5, y: o.py ?? 0.5, c: S.list.length % 3 }); S.last = now; if (o.beat) S.lastBeat = now; }
  S.list = S.list.filter((r) => now - r.t0 < 3.2);
  const M = Math.hypot(w, h), cols = [o.pal.a, o.pal.b, o.pal.c || o.pal.fg];
  for (const r of S.list) {
    const k = (now - r.t0) / 3.2, rad = M * 0.62 * (1 - Math.pow(1 - k, 2.2));
    ctx.beginPath();
    for (let s = 0; s <= 120; s++) { const a = (s / 120) * Math.PI * 2, wob = 1 + (vnoise(Math.cos(a) * 2.5 + r.t0, Math.sin(a) * 2.5) - 0.5) * 0.14; const x = r.x * w + Math.cos(a) * rad * wob, y = r.y * h + Math.sin(a) * rad * wob; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath();
    ctx.lineWidth = Math.min(w, h) * (0.05 * (1 - k) + 0.006) * (1 + o.energy * 0.6);
    ctx.strokeStyle = rgba(cols[r.c], 0.9 * (1 - k));
    ctx.stroke();
  }
}

/** Θόρυβος για τον κόκκο (CSS), μία φορά. */
export function grainDataUrl() {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c.toDataURL('image/png');
}

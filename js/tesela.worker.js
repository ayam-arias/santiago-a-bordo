/* Santiago a Bordo · GeoIAN · construye la geometría de una tesela de 1 km fuera del hilo principal */
import { Earcut } from './earcut.js';
const T = 1000, N = 32, P = T / N;
let base = '', excl = [], paquetes = new Map();

async function bytes(url, o, n) {
  const k = url;
  if (paquetes.has(k)) return (await paquetes.get(k)).slice(o, o + n);
  const r = await fetch(url, { headers: { Range: `bytes=${o}-${o + n - 1}` } });
  if (r.status === 206) return new Uint8Array(await r.arrayBuffer());
  if (!r.ok) throw new Error('HTTP ' + r.status);
  // servidor sin soporte de rangos (por ejemplo, python -m http.server): se guarda el paquete completo
  const p = r.arrayBuffer().then(b => new Uint8Array(b)); paquetes.set(k, p);
  if (paquetes.size > 5) paquetes.delete(paquetes.keys().next().value);
  return (await p).slice(o, o + n);
}
async function abre(b) {
  const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(s).text());
}
const rnd = s => { let t = (s + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function coords(d) { const n = d.length / 2, o = new Float32Array(d.length); let x = 0, y = 0; for (let i = 0; i < n; i++) { x += d[2 * i]; y += d[2 * i + 1]; o[2 * i] = x / 10; o[2 * i + 1] = y / 10; } return o; }

class Mesh {
  constructor(cap) { this.p = new Float32Array(cap * 3); this.n = new Int8Array(cap * 4); this.c = new Uint8Array(cap * 4); this.u = new Float32Array(cap * 2); this.i = new Uint32Array(cap * 2); this.v = 0; this.k = 0; }
  cabe(m) { if ((this.v + m) * 3 > this.p.length) { const f = (a, C) => { const b = new C(a.length * 2); b.set(a); return b; }; this.p = f(this.p, Float32Array); this.n = f(this.n, Int8Array); this.c = f(this.c, Uint8Array); this.u = f(this.u, Float32Array); } if (this.k + m * 3 > this.i.length) { const b = new Uint32Array(this.i.length * 2 + m * 3); b.set(this.i); this.i = b; } }
  vert(x, y, z, nx, ny, nz, c, k, u, w) { const v = this.v++; this.p[v * 3] = x; this.p[v * 3 + 1] = y; this.p[v * 3 + 2] = z; this.n[v * 4] = nx * 127; this.n[v * 4 + 1] = ny * 127; this.n[v * 4 + 2] = nz * 127; this.c[v * 4] = c[0]; this.c[v * 4 + 1] = c[1]; this.c[v * 4 + 2] = c[2]; this.c[v * 4 + 3] = k; this.u[v * 2] = u; this.u[v * 2 + 1] = w; return v; }
  tri(a, b, c) { this.i[this.k++] = a; this.i[this.k++] = b; this.i[this.k++] = c; }
  fin() { return { p: this.p.slice(0, this.v * 3), n: this.n.slice(0, this.v * 4), c: this.c.slice(0, this.v * 4), u: this.u.slice(0, this.v * 2), i: this.i.slice(0, this.k) }; }
}
// ---------------- paletas (representativas, no medidas)
const MURO = { casa: [[214, 202, 180], [226, 216, 198], [198, 178, 150], [178, 122, 96], [206, 190, 170], [232, 226, 214], [186, 150, 118], [204, 176, 128]],
  alto: [[206, 200, 190], [222, 214, 200], [190, 178, 162], [172, 118, 92], [214, 206, 196], [180, 176, 172], [196, 160, 128]],
  vidrio: [[112, 142, 160], [96, 124, 146], [130, 156, 166], [86, 108, 128], [146, 160, 164]], galpon: [[186, 190, 192], [170, 176, 180], [204, 204, 198], [150, 160, 170]], pub: [[218, 206, 182], [196, 128, 100], [228, 222, 210], [206, 188, 150]] };
const TEJA = [[156, 84, 62], [142, 78, 60], [120, 78, 66], [108, 104, 102], [92, 88, 86], [168, 102, 74], [134, 124, 116]], LOSA = [[150, 146, 140], [168, 164, 156], [132, 130, 128], [178, 174, 168]];
const ANCHO = [3.6, 3.5, 3.4, 3.3, 3.2, 3.1, 2.8, 2.6, 5, 2, 2.2, 3, 4, 3.6, 3, 0];
const SUELO = ['#8a9c60', '#56849c', '#9ba76c', '#71874f', '#6c9e5e', '#bdb3a2', '#8d8d8c', '#83985f', '#a0a565', '#8c8c5c'];

function construye(q, tx, ty, op, cob) {
  const h = new Float32Array(33 * 33); for (let i = 0, a = 0; i < h.length; i++) { a += q.h[i]; h[i] = a / 10; }
  // altura exacta sobre los mismos triángulos de la malla
  const alt = (x, y) => { let u = Math.min(31.9999, Math.max(0, x / P)), v = Math.min(31.9999, Math.max(0, y / P)); const i = u | 0, j = v | 0; u -= i; v -= j; const a = h[j * 33 + i], b = h[j * 33 + i + 1], c = h[(j + 1) * 33 + i], d = h[(j + 1) * 33 + i + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
  const R = op.res, S = R / T, cv = new OffscreenCanvas(R, R), g = cv.getContext('2d', { alpha: false });
  const X = x => x * S, Y = y => R - y * S;
  const traza = c => { g.moveTo(X(c[0]), Y(c[1])); for (let i = 2; i < c.length; i += 2) g.lineTo(X(c[i]), Y(c[i + 1])); };
  // ---- suelo pintado
  const media = h.reduce((a, b) => a + b, 0) / h.length, relieve = Math.max(...h) - Math.min(...h);
  const urbano = Math.min(1, q.b.length / 500);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t | 0);
  g.fillStyle = `rgb(${mix(relieve > 60 ? [146, 138, 100] : [158, 152, 112], [176, 168, 154], urbano)})`; g.fillRect(0, 0, R, R);
  for (let i = 0; i < 700; i++) { const a = rnd(i * 7 + tx * 31 + ty); g.fillStyle = a > .5 ? 'rgba(255,250,230,.05)' : 'rgba(70,64,40,.06)'; const s = 6 + a * 26; g.fillRect(rnd(i + 99) * R, rnd(i * 3 + 5) * R, s, s); }
  const areas = q.g.map(e => ({ c: e[0], n: e[1], a: e.slice(2).map(coords) }));
  const orden = [8, 9, 2, 3, 0, 7, 1, 6, 5, 4]; areas.sort((a, b) => orden.indexOf(a.c) - orden.indexOf(b.c));
  for (const a of areas) { g.fillStyle = SUELO[a.c]; g.beginPath(); a.a.forEach(c => { traza(c); g.closePath(); }); g.fill('evenodd'); if (a.c === 4) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, .5 * S); g.stroke(); } }
  const ed = q.b.map(e => ({ h: e[0] / 10, src: e[1], cl: e[2], n: e[3], a: e.slice(4).map(coords) }));
  const fuera = excl.filter(e => e[0] > tx * T - 90 && e[0] < tx * T + T + 90 && e[1] > ty * T - 90 && e[1] < ty * T + T + 90).map(e => [e[0] - tx * T, e[1] - ty * T, e[2], e[3], e[4], e[5]]);
  const eds = ed.filter(e => { const c = e.a[0]; let mx = 0, my = 0, n = c.length / 2; for (let i = 0; i < n; i++) { mx += c[2 * i]; my += c[2 * i + 1]; } e.x = mx / n; e.y = my / n; return !fuera.some(f => { const x = e.x - f[0], y = e.y - f[1]; if (!f[3]) return Math.hypot(x, y) < f[2]; const c = Math.cos(f[5]), s = Math.sin(f[5]); return Math.abs(x * c + y * s) < f[3] / 2 + 1 && Math.abs(-x * s + y * c) < f[4] / 2 + 1; }); });
  g.fillStyle = '#7f7a70'; g.beginPath(); for (const e of eds) { traza(e.a[0]); g.closePath(); } g.fill();
  const vias = q.r.map(e => ({ c: e[0], l: e[1], f: e[2], v: e[3], ly: e[4], n: e[5], p: coords(e[6]) })).filter(v => !((v.f >> 2) & 1));
  const ancho = v => v.c === 5 ? Math.max(6.2, v.l * 3.1) : v.c === 15 ? 16 : ANCHO[v.c] * (v.c < 6 || v.c === 12 || v.c === 13 ? v.l : 1);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const v of vias) if (v.c === 15) { g.strokeStyle = '#7a6f58'; g.lineWidth = 26 * S; g.beginPath(); traza(v.p); g.stroke(); g.strokeStyle = '#7d8a80'; g.lineWidth = 12 * S; g.stroke(); }
  const PINTA = c => c < 7 || c === 12 || c === 13 ? '#6b6b6d' : c === 7 ? '#77757a' : c === 8 ? '#c2b8a6' : c === 10 ? '#8c4a40' : c === 11 ? '#a39470' : c === 14 ? '#6e655a' : '#b9af9c';
  for (const paso of [0, 1]) for (const v of vias) { if (v.c === 15) continue; const w = ancho(v), calle = v.c < 7 || v.c === 12 || v.c === 13; if (paso === 0 && !calle) continue; g.strokeStyle = paso ? PINTA(v.c) : '#b4ac9e'; g.lineWidth = Math.max(1, (w + (paso ? 0 : 5)) * S); g.beginPath(); traza(v.p); g.stroke(); }
  // máscara para el sombreador: R agua, G oscurecimiento junto a los edificios
  const Q = R / 2, sq = Q / T, k2 = new OffscreenCanvas(Q, Q), gm = k2.getContext('2d', { alpha: false }); gm.fillStyle = '#000'; gm.fillRect(0, 0, Q, Q); const tm = c => { gm.moveTo(c[0] * sq, Q - c[1] * sq); for (let i = 2; i < c.length; i += 2) gm.lineTo(c[i] * sq, Q - c[i + 1] * sq); };
  gm.globalCompositeOperation = 'lighter'; gm.fillStyle = gm.strokeStyle = '#0f0'; gm.shadowColor = '#0f0'; gm.shadowBlur = 7 * sq; gm.beginPath(); for (const e of eds) { tm(e.a[0]); gm.closePath(); } gm.fill(); gm.shadowBlur = 0; gm.shadowColor = 'transparent';
  gm.fillStyle = gm.strokeStyle = '#f00'; gm.lineCap = gm.lineJoin = 'round'; const agua = []; for (const a of areas) if (a.c === 1) { gm.beginPath(); a.a.forEach(c => { tm(c); gm.closePath(); }); gm.fill('evenodd'); const c = a.a[0]; let x = 0, y = 0; for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; } x /= c.length / 2; y /= c.length / 2; if (x > 0 && y > 0 && x < T && y < T) agua.push(x, y, alt(x, y)); }
  for (const v of vias) if (v.c === 15) { gm.lineWidth = Math.max(2, 13 * sq); gm.beginPath(); tm(v.p); gm.stroke(); for (let i = 0; i < v.p.length; i += 2) agua.push(v.p[i], v.p[i + 1], alt(v.p[i], v.p[i + 1])); }
  gm.fillStyle = gm.strokeStyle = '#00f'; for (const v of vias) { if (v.c === 15 || v.c === 11) continue; gm.lineWidth = Math.max(1, (ancho(v) + 5) * sq); gm.beginPath(); tm(v.p); gm.stroke(); } gm.beginPath(); for (const e of eds) { tm(e.a[0]); gm.closePath(); } gm.fill(); for (const a of areas) if (a.c === 4 || a.c === 5) { gm.beginPath(); a.a.forEach(c => { tm(c); gm.closePath(); }); gm.fill('evenodd'); }
  // máscara para no plantar árboles sobre calles ni edificios
  const M = 250, mk = new OffscreenCanvas(M, M).getContext('2d', { willReadFrequently: true }), s2 = M / T; mk.fillStyle = '#000'; mk.fillRect(0, 0, M, M); mk.fillStyle = mk.strokeStyle = '#fff'; mk.lineCap = 'round';
  const tz = c => { mk.moveTo(c[0] * s2, c[1] * s2); for (let i = 2; i < c.length; i += 2) mk.lineTo(c[i] * s2, c[i + 1] * s2); };
  mk.beginPath(); for (const e of eds) { tz(e.a[0]); mk.closePath(); } mk.fill(); for (const a of areas) if (a.c === 1) { mk.beginPath(); a.a.forEach(c => { tz(c); mk.closePath(); }); mk.fill('evenodd'); } for (const v of vias) { if (v.c === 9) continue; mk.lineWidth = Math.max(1, (ancho(v) + 1) * s2); mk.beginPath(); tz(v.p); mk.stroke(); }
  const ms = mk.getImageData(0, 0, M, M).data, libre = (x, y) => x > 1 && y > 1 && x < T - 1 && y < T - 1 && ms[((y * s2 | 0) * M + (x * s2 | 0)) * 4] < 90;

  // ---- malla del suelo
  const sp = new Float32Array(33 * 33 * 3 + 33 * 4 * 3), su = new Float32Array((33 * 33 + 33 * 4) * 2), sn = new Int8Array((33 * 33 + 33 * 4) * 4), si = [];
  for (let j = 0; j < 33; j++) for (let i = 0; i < 33; i++) { const k = j * 33 + i; sp[k * 3] = i * P; sp[k * 3 + 1] = h[k]; sp[k * 3 + 2] = -j * P; su[k * 2] = i / N; su[k * 2 + 1] = j / N; const dx = (h[j * 33 + Math.min(32, i + 1)] - h[j * 33 + Math.max(0, i - 1)]) / (2 * P), dy = (h[Math.min(32, j + 1) * 33 + i] - h[Math.max(0, j - 1) * 33 + i]) / (2 * P), l = 1 / Math.hypot(dx, 1, dy); sn[k * 4] = -dx * l * 127; sn[k * 4 + 1] = l * 127; sn[k * 4 + 2] = dy * l * 127; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * 33 + i, b = a + 1, c = a + 33, d = c + 1; si.push(a, b, c, b, d, c); }
  let kb = 33 * 33; const borde = (f) => { const k0 = kb; for (let i = 0; i < 33; i++) { const k = f(i); sp.set([sp[k * 3], sp[k * 3 + 1] - 14, sp[k * 3 + 2]], kb * 3); su.set([su[k * 2], su[k * 2 + 1]], kb * 2); sn.set(sn.subarray(k * 4, k * 4 + 4), kb * 4); if (i) si.push(f(i - 1), k0 + i - 1, f(i), f(i), k0 + i - 1, k0 + i, f(i - 1), f(i), k0 + i - 1, f(i), k0 + i, k0 + i - 1); kb++; } };
  borde(i => i); borde(i => 32 * 33 + i); borde(i => i * 33); borde(i => i * 33 + 32);

  // ---- edificios
  const B = new Mesh(Math.max(4000, eds.length * 40)), pk = [];
  for (const e of eds) {
    const c = e.a[0], n = c.length / 2; let ar = 0; for (let i = 0, j = n - 1; i < n; j = i++) ar += c[2 * j] * c[2 * i + 1] - c[2 * i] * c[2 * j + 1]; ar = Math.abs(ar) / 2;
    const s = rnd((e.x * 10 | 0) * 7919 + (e.y * 10 | 0)), s3 = rnd((e.y * 10 | 0) * 104729 + (e.x * 7 | 0));
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const a = alt(c[2 * i], c[2 * i + 1]); y0 = Math.min(y0, a); y1 = Math.max(y1, a); }
    const casa = e.cl === 0 || (e.cl === 6 && ar < 230 && e.h < 9), galpon = e.cl === 3 || (e.cl === 6 && ar > 1800 && e.h < 12), vidrio = !casa && e.h > 34 && (e.cl === 2 || (e.cl !== 1 && s > .72)), top = y1 + e.h;
    const pal = casa ? MURO.casa : galpon ? MURO.galpon : vidrio ? MURO.vidrio : e.cl === 4 || e.cl === 5 ? MURO.pub : MURO.alto, m = pal[s * pal.length | 0], f = .92 + s3 * .16, col = m.map(v => Math.min(255, v * f));
    const tipo = galpon ? 1 : casa ? 2 : vidrio ? 4 : e.cl === 2 || (e.cl !== 4 && e.cl !== 5 && s3 > .42 && urbano > .55) ? 5 : 3;              // 0 techo · 1 galpón · 2 casa · 3 edificio · 4 vidrio
    for (const a of e.a) { const k = a.length / 2; let u = 0; for (let i = 0; i < k; i++) { const j = (i + 1) % k, xa = a[2 * i], ya = a[2 * i + 1], xb = a[2 * j], yb = a[2 * j + 1], L = Math.hypot(xb - xa, yb - ya); if (L < .05) continue; const nx = (yb - ya) / L, ny = -(xb - xa) / L; B.cabe(4); const u1 = u + L, v0 = B.vert(xa, y0 - 1.5, -ya, nx, 0, -ny, col, tipo, u, -1.5 - (y1 - y0)); B.vert(xb, y0 - 1.5, -yb, nx, 0, -ny, col, tipo, u1, -1.5 - (y1 - y0)); B.vert(xb, top, -yb, nx, 0, -ny, col, tipo, u1, e.h); B.vert(xa, top, -ya, nx, 0, -ny, col, tipo, u, e.h); B.tri(v0, v0 + 1, v0 + 2); B.tri(v0, v0 + 2, v0 + 3); u = u1 + 1.7; } }
    const placa = (xa, ya, xb, yb, nx, ny, o, y2, gr, c2) => { const ax = xa + nx * o, ay = ya + ny * o, bx = xb + nx * o, by = yb + ny * o; B.cabe(12); let v = B.vert(ax, y2, -ay, nx, 0, -ny, c2, 0, 0, 0); B.vert(bx, y2, -by, nx, 0, -ny, c2, 0, 0, 0); B.vert(bx, y2 + gr, -by, nx, 0, -ny, c2, 0, 0, 0); B.vert(ax, y2 + gr, -ay, nx, 0, -ny, c2, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); v = B.vert(ax, y2 + gr, -ay, 0, 1, 0, c2, 0, 0, 0); B.vert(bx, y2 + gr, -by, 0, 1, 0, c2, 0, 0, 0); B.vert(xb, y2 + gr, -yb, 0, 1, 0, c2, 0, 0, 0); B.vert(xa, y2 + gr, -ya, 0, 1, 0, c2, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); const c3 = c2.map(z => z * .55); v = B.vert(xa, y2, -ya, 0, -1, 0, c3, 0, 0, 0); B.vert(xb, y2, -yb, 0, -1, 0, c3, 0, 0, 0); B.vert(bx, y2, -by, 0, -1, 0, c3, 0, 0, 0); B.vert(ax, y2, -ay, 0, -1, 0, c3, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); };
    if (op.cerca && !galpon && !vidrio) { const cl2 = col.map(z => Math.min(255, z * 1.1)), a = e.a[0], k = a.length / 2, bal = e.cl === 1 || (e.h > 14 && s > .35 && e.cl !== 4), sg = (() => { let q = 0; for (let i = 0, j = k - 1; i < k; j = i++) q += a[2 * j] * a[2 * i + 1] - a[2 * i] * a[2 * j + 1]; return q > 0 ? 1 : -1; })(); for (let i = 0; i < k; i++) { const j = (i + 1) % k, xa = a[2 * i], ya = a[2 * i + 1], xb = a[2 * j], yb = a[2 * j + 1], L = Math.hypot(xb - xa, yb - ya); if (L < 3) continue; const ux = (xb - xa) / L, uy = (yb - ya) / L, nx = uy * sg, ny = -ux * sg, hh = casa ? 0 : 1; if (hh) { placa(xa, ya, xb, yb, nx, ny, .32, top - .55, .8, cl2); if (e.h > 6.5) placa(xa, ya, xb, yb, nx, ny, .22, top - e.h + 4.05, .22, cl2); }
      if (bal && L > 7 && e.h > 9) { const paso = 3.1, nb = Math.floor(L / paso), fin = Math.min(30, Math.floor(e.h / 3)); for (let b = 0; b < nb; b++) { if (((b + (s3 * 7 | 0)) % (s > .6 ? 2 : 3)) !== 0) continue; const p0 = b * paso + .25, p1 = Math.min(L, p0 + (s > .6 ? 2.7 : 2.6)); for (let q = 2; q < fin; q++) { const yb2 = top - e.h + q * 3 + .02; placa(xa + ux * p0, ya + uy * p0, xa + ux * p1, ya + uy * p1, nx, ny, 1.05, yb2, .14, cl2); B.cabe(4); const v = B.v, X0 = xa + ux * p0 + nx * 1.02, Y0 = ya + uy * p0 + ny * 1.02, X1 = xa + ux * p1 + nx * 1.02, Y1 = ya + uy * p1 + ny * 1.02, rc = s3 > .5 ? [70, 78, 84] : [150, 172, 180]; B.vert(X0, yb2 + .14, -Y0, nx, 0, -ny, rc, 0, 0, 0); B.vert(X1, yb2 + .14, -Y1, nx, 0, -ny, rc, 0, 0, 0); B.vert(X1, yb2 + 1.05, -Y1, nx, 0, -ny, rc, 0, 0, 0); B.vert(X0, yb2 + 1.05, -Y0, nx, 0, -ny, rc, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); } } } } }
    const tc = (casa ? TEJA : LOSA)[s3 * (casa ? TEJA : LOSA).length | 0];
    if (casa && n === 4 && e.a.length === 1 && ar < 400) {              // techo a dos aguas
      const q4 = [0, 1, 2, 3].map(i => [c[2 * i], c[2 * i + 1]]), l0 = Math.hypot(q4[1][0] - q4[0][0], q4[1][1] - q4[0][1]), l1 = Math.hypot(q4[2][0] - q4[1][0], q4[2][1] - q4[1][1]); if (l0 < l1) q4.push(q4.shift());
      const w = Math.min(l0, l1), ht = Math.min(2.6, w * .3), md = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ra = md(q4[1], q4[2]), rb = md(q4[3], q4[0]);
      const cara = (P0, P1, P2, P3) => { const ax = P1[0] - P0[0], ay = P1[1] - P0[1], l = Math.hypot(ax, ay) || 1, nx = ay / l, ny = -ax / l, k = 1 / Math.hypot(1, 2 * ht / w), hh = 2 * ht / w * k; B.cabe(4); const v = B.vert(P0[0] + nx * .35, top - .12, -P0[1] - ny * .35, nx * hh, k, -ny * hh, tc, 0, 0, 0); B.vert(P1[0] + nx * .35, top - .12, -P1[1] - ny * .35, nx * hh, k, -ny * hh, tc, 0, 0, 0); B.vert(P2[0], top + ht, -P2[1], nx * hh, k, -ny * hh, tc, 0, 0, 0); B.vert(P3[0], top + ht, -P3[1], nx * hh, k, -ny * hh, tc, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); };
      cara(q4[0], q4[1], ra, rb); cara(q4[2], q4[3], rb, ra);
      for (const [a, b, r] of [[q4[1], q4[2], ra], [q4[3], q4[0], rb]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; B.cabe(3); const v = B.vert(a[0], top, -a[1], nx, 0, -ny, col, 0, 0, 0); B.vert(b[0], top, -b[1], nx, 0, -ny, col, 0, 0, 0); B.vert(r[0], top + ht, -r[1], nx, 0, -ny, col, 0, 0, 0); B.tri(v, v + 1, v + 2); }
    } else {
      const pl = [], hol = []; e.a.forEach((a, k) => { if (k) hol.push(pl.length / 2); for (const v of a) pl.push(v); });
      const tr = Earcut.triangulate(pl, hol, 2), m2 = pl.length / 2; B.cabe(m2 + tr.length); const v0 = B.v; for (let i = 0; i < m2; i++) B.vert(pl[2 * i], top, -pl[2 * i + 1], 0, 1, 0, tc, 0, 0, 0);
      for (let i = 0; i < tr.length; i += 3) { const [a, b, d] = [tr[i], tr[i + 1], tr[i + 2]], cr = (pl[2 * b] - pl[2 * a]) * (pl[2 * d + 1] - pl[2 * a + 1]) - (pl[2 * b + 1] - pl[2 * a + 1]) * (pl[2 * d] - pl[2 * a]); cr > 0 ? B.tri(v0 + a, v0 + b, v0 + d) : B.tri(v0 + a, v0 + d, v0 + b); }
      if (e.h > 15 && ar > 120) {                                       // sala de máquinas
        const z = Math.min(7, Math.sqrt(ar) * .28) / 2, hh = 3.2, x = e.x, y = e.y, cc = [[x - z, y - z], [x + z, y - z], [x + z, y + z], [x - z, y + z]]; let dentro = false; for (let i = 0, j = n - 1; i < n; j = i++) if ((c[2 * i + 1] > y) !== (c[2 * j + 1] > y) && x < (c[2 * j] - c[2 * i]) * (y - c[2 * i + 1]) / (c[2 * j + 1] - c[2 * i + 1]) + c[2 * i]) dentro = !dentro;
        if (dentro) { for (let i = 0; i < 4; i++) { const a = cc[i], b = cc[(i + 1) % 4], nx = Math.sign(b[1] - a[1]), ny = -Math.sign(b[0] - a[0]); B.cabe(4); const v = B.vert(a[0], top, -a[1], nx, 0, -ny, tc, 0, 0, 0); B.vert(b[0], top, -b[1], nx, 0, -ny, tc, 0, 0, 0); B.vert(b[0], top + hh, -b[1], nx, 0, -ny, tc, 0, 0, 0); B.vert(a[0], top + hh, -a[1], nx, 0, -ny, tc, 0, 0, 0); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); } B.cabe(4); const v = B.v; cc.forEach(a => B.vert(a[0], top + hh, -a[1], 0, 1, 0, tc, 0, 0, 0)); B.tri(v, v + 1, v + 2); B.tri(v, v + 2, v + 3); }
      }
    }
    pk.push({ x: e.x, y: e.y, h: e.h, src: e.src, cl: e.cl, n: e.n >= 0 ? q.n[e.n] : '', a: Math.round(ar), p: c });
  }

  // ---- calles (solo cerca del jugador)
  let C = null, arb = [], pal = [];
  if (op.cerca) {
    C = new Mesh(20000);
    const densa = p => { const o = []; for (let i = 0; i < p.length; i += 2) { if (i) { const xa = p[i - 2], ya = p[i - 1], xb = p[i], yb = p[i + 1], L = Math.hypot(xb - xa, yb - ya), k = Math.ceil(L / 9); for (let j = 1; j < k; j++) o.push(xa + (xb - xa) * j / k, ya + (yb - ya) * j / k); } o.push(p[i], p[i + 1]); } return o; };
    const cinta = (p, w, off, lift, col, k = 0) => { const n = p.length / 2; if (n < 2) return; let pv = -1, u = 0; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (i) u += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]); C.cabe(2); const xl = p[2 * i] - dy * (off + w / 2), yl = p[2 * i + 1] + dx * (off + w / 2), xr = p[2 * i] - dy * (off - w / 2), yr = p[2 * i + 1] + dx * (off - w / 2), v = C.vert(xl, alt(xl, yl) + lift, -yl, 0, 1, 0, col, k, u, 1); C.vert(xr, alt(xr, yr) + lift, -yr, 0, 1, 0, col, k, u, 0); if (pv >= 0) { C.cabe(2); C.tri(pv, pv + 1, v); C.tri(v, pv + 1, v + 1); } pv = v; } };
    const disco = (x, y, r, lift, col) => { C.cabe(11); const c = C.vert(x, alt(x, y) + lift, -y, 0, 1, 0, col, 0, 0, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, X1 = x + Math.cos(a) * r, Y1 = y + Math.sin(a) * r; C.vert(X1, alt(X1, Y1) + lift, -Y1, 0, 1, 0, col, 0, 0, 0); } for (let i = 0; i < 10; i++) C.tri(c, c + 1 + i, c + 1 + (i + 1) % 10); };
    const calle = v => v.c < 7 || v.c === 12 || v.c === 13, VER = [178, 172, 160], ASF = [98, 98, 101], HOR = [138, 136, 131], L1 = .05, L2 = .07, L3 = .09;
    for (const v of vias) if (v.c !== 15) v.d = densa(v.p);
    const urb = q.b.length > 120;
    for (const v of vias) if (calle(v) && v.c !== 0 && v.c !== 12 && urb) { const w = ancho(v) + (v.c < 5 ? 6 : 4.4); cinta(v.d, w, 0, L1, VER); disco(v.p[0], v.p[1], w / 2, L1, VER); disco(v.p[v.p.length - 2], v.p[v.p.length - 1], w / 2, L1, VER); }
    for (const v of vias) { if (calle(v) || v.c === 15) continue; if (v.c === 14) { cinta(v.d, 3.4, 0, L2, [112, 102, 92]); cinta(v.d, .14, .72, L3, [170, 170, 174]); cinta(v.d, .14, -.72, L3, [170, 170, 174]); continue; } cinta(v.d, ancho(v), 0, L1, v.c === 7 ? [104, 102, 104] : v.c === 8 ? [192, 182, 166] : v.c === 10 ? [150, 74, 62] : v.c === 11 ? [158, 142, 108] : [188, 178, 160]); }
    for (const v of vias) if (calle(v)) { const w = ancho(v), col = v.c === 5 && v.l < 3 ? HOR.map(z => z - 14) : ASF; cinta(v.d, w, 0, L2, col); disco(v.p[0], v.p[1], w / 2, L2, col); disco(v.p[v.p.length - 2], v.p[v.p.length - 1], w / 2, L2, col); }
    for (const v of vias) if (calle(v) && v.c !== 6) {
      const w = ancho(v), ow = v.f & 3, lw = w / v.l, larga = v.p.length > 3 || Math.hypot(v.p[2] - v.p[0], v.p[3] - v.p[1]) > 18; if (!larga) continue;
      if (!ow && v.l >= 2) { cinta(v.d, .16, .14, L3, [232, 180, 40], v.c > 4 ? 1 : 0); if (v.c <= 4) cinta(v.d, .16, -.14, L3, [232, 180, 40]); }
      for (let i = 1; i < v.l; i++) { const o = -w / 2 + i * lw; if (!ow && Math.abs(o) < .5) continue; cinta(v.d, .14, o, L3, [232, 232, 226], 1); }
      if (v.c < 5) { cinta(v.d, .16, w / 2 - .25, L3, [230, 230, 224]); cinta(v.d, .16, -w / 2 + .25, L3, [230, 230, 224]); }
      if ((v.f >> 4) & 1) cinta(v.d, .2, ow ? -w / 2 + lw : -w / 2 + lw, L3, [236, 180, 30]);
      if (v.c < 5 && urb) { cinta(v.d, .35, w / 2 + .18, .16, [214, 180, 60]); cinta(v.d, .35, -w / 2 - .18, .16, [214, 180, 60]); }
    }
    // pasos de cebra representativos en los cruces: no son un levantamiento de los pasos reales
    if (urb) {
      const nodo = (x, y) => Math.round(x * 2) + ',' + Math.round(y * 2), N = new Map(), paso = v => calle(v) && v.c >= 1 && v.c <= 6 && v.c !== 0, puestos = [];
      for (const v of vias) if (paso(v)) for (let i = 0; i < v.p.length; i += 2) { const k = nodo(v.p[i], v.p[i + 1]), q = N.get(k) || { g: 0, w: 0 }; q.g += (i ? 1 : 0) + (i + 2 < v.p.length ? 1 : 0); q.w = Math.max(q.w, ancho(v)); N.set(k, q); }
      for (const v of vias) { if (!paso(v)) continue; const d = v.d, w = ancho(v), n = d.length / 2, L = [0]; for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(d[2 * i] - d[2 * i - 2], d[2 * i + 1] - d[2 * i - 1]);
        const en = s => { let i = 1; while (i < n - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [d[2 * i - 2] + (d[2 * i] - d[2 * i - 2]) * t, d[2 * i - 1] + (d[2 * i + 1] - d[2 * i - 1]) * t]; };
        for (let i = 0; i < n; i++) { const q = N.get(nodo(d[2 * i], d[2 * i + 1])); if (!q || q.g < 3) continue; for (const sg of [-1, 1]) { const s0 = L[i] + sg * (q.w / 2 + 2.6), s1 = s0 + sg * 3; if (Math.min(s0, s1) < 0 || Math.max(s0, s1) > L[n - 1]) continue; const a = en(Math.min(s0, s1)), b = en(Math.max(s0, s1)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (mx < 0 || my < 0 || mx >= T || my >= T || puestos.some(p => Math.hypot(p[0] - mx, p[1] - my) < 5)) continue; puestos.push([mx, my]);
          const eje = [a[0], a[1], mx, my, b[0], b[1]], m = Math.floor((w - .8) / 1.05); for (let k = 0; k < m; k++) cinta(eje, .55, (k - (m - 1) / 2) * 1.05, L3 + .012, [236, 236, 230]); } } } }
    // árboles: posición de OSM cuando existe; el resto es representativo
    const pon = (x, y, s, osm) => { arb.push(x, alt(x, y), -y, s, osm); };
    for (let i = 0; i < q.t.length; i += 2) { const x = q.t[i] / 10, y = q.t[i + 1] / 10; pon(x, y, .8 + rnd(i * 13 + tx) * .6, 1); }
    let nA = 0; const max = op.arboles;
    for (const v of vias) { if (!(v.c >= 1 && v.c <= 5) || nA > max * .7 || !urb) continue; const o = ancho(v) / 2 + 1.6; let r = 6; for (let i = 0; i + 3 < v.d.length; i += 2) { const dx = v.d[i + 2] - v.d[i], dy = v.d[i + 3] - v.d[i + 1], L = Math.hypot(dx, dy) || 1; r -= L; if (r > 0) continue; r = 11 + rnd(i + v.p[0] * 10) * 14; for (const sg of [1, -1]) { const a = rnd(i * 31 + sg * 7 + v.p[1] * 10); if (a > .62) continue; const x = v.d[i] - dy / L * o * sg, y = v.d[i + 1] + dx / L * o * sg; if (libre(x, y)) { pon(x, y, .55 + a * .8, 0); nA++; } } } }
    for (const a of areas) { if (a.c !== 0 && a.c !== 3 && a.c !== 7) continue; const c = a.a[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < c.length; i += 2) { x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1]); } const n = Math.min(450, (x1 - x0) * (y1 - y0) / (a.c === 3 ? 120 : 260)); for (let k = 0; k < n && nA < max; k++) { const x = x0 + rnd(k * 17 + x0 * 10) * (x1 - x0), y = y0 + rnd(k * 29 + y0 * 10 + 3) * (y1 - y0); let d = false; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if ((c[i + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[i]) * (y - c[i + 1]) / (c[j + 1] - c[i + 1]) + c[i]) d = !d; if (d && libre(x, y)) { pon(x, y, .7 + rnd(k) * .8, 0); nA++; } } }
    // vegetación de cerros y quebradas según la cobertura de suelo (ESA WorldCover): especies y ubicación representativas
    if (cob) { const N1 = Math.round(max * 1.9 * (1 - urbano * .85)); for (let i = 0, n = 0; i < N1 * 4 && n < N1; i++) { const x = rnd(i * 61 + tx * 977) * T, y = rnd(i * 97 + ty * 613 + 5) * T, c = cob[Math.min(19, y / 50 | 0) * 20 + Math.min(19, x / 50 | 0)], r = rnd(i * 13 + 3); if (c !== 10 && c !== 20 && c !== 30) continue; const z = alt(x, y), um = Math.max(0, Math.min(1, .5 - (alt(x, Math.min(999, y + 30)) - z) / 30 * 1.5)); if (z > 2500 || !libre(x, y)) continue; const ar = c === 10 ? r < .72 : c === 20 ? r < .06 + um * .24 : r < .03; if (c === 30 && r > .16 || c === 20 && !ar && r > .75 + um * .2) continue; pon(x, y, ar ? .62 + r * .5 : .34 + rnd(i) * .4, ar ? 2 : 3); n++; } }
    for (let i = 0; i < q.s.length; i += 2) { const x = q.s[i] / 10, y = q.s[i + 1] / 10; let m = null, b = 1e9; for (const v of vias) { if (!calle(v)) continue; for (let j = 0; j + 3 < v.p.length; j += 2) { const d = Math.min(Math.hypot(v.p[j] - x, v.p[j + 1] - y), Math.hypot(v.p[j + 2] - x, v.p[j + 3] - y)); if (d < b) { b = d; const l = Math.hypot(v.p[j + 2] - v.p[j], v.p[j + 3] - v.p[j + 1]) || 1; m = [(v.p[j + 2] - v.p[j]) / l, (v.p[j + 3] - v.p[j + 1]) / l, ancho(v)]; } } } if (!m) continue; const o = m[2] / 2 + 1.1, px = x + m[1] * o, py = y - m[0] * o; pal.push(px, alt(px, py), -py, Math.atan2(m[0], -m[1])); }
  }
  const nv = vias.filter(v => v.n >= 0 && (v.c < 9 || v.c === 12)).map(v => ({ n: q.n[v.n], c: v.c, v: v.v, w: ancho(v), p: v.p }));
  const ar2 = areas.filter(a => a.n >= 0).map(a => ({ n: q.n[a.n], c: a.c, p: a.a[0] }));
  return { suelo: { p: sp, u: su, n: sn, i: new Uint32Array(si) }, b: B.fin(), c: C && C.fin(), arb: new Float32Array(arb), sem: new Float32Array(pal), h, img: cv.transferToImageBitmap(), mk: k2.transferToImageBitmap(), agua: new Float32Array(agua), nat: 1 - Math.min(1, urbano * 2.2), info: pk, vias: nv, areas: ar2 };
}
onmessage = async ev => {
  const m = ev.data; if (m.ini) { base = m.base; excl = m.excl; return; }
  try {
    const q = await abre(await bytes(`${base}c_${Math.floor(m.x / m.PK)}_${Math.floor(m.y / m.PK)}.bin`, m.o, m.n)), r = construye(q, m.x, m.y, m.op, m.cob);
    const tr = [r.img, r.mk, r.agua.buffer, r.h.buffer, r.arb.buffer, r.sem.buffer]; for (const g of [r.suelo, r.b, r.c]) if (g) for (const k in g) tr.push(g[k].buffer);
    postMessage({ k: m.k, r }, tr);
  } catch (e) { postMessage({ k: m.k, e: String(e && e.stack || e) }); }
};

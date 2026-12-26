/* Santiago a Bordo · GeoIAN · red vial y ruta más rápida (A* sobre calles de OpenStreetMap, respeta el sentido) */
import { json } from './mundo.js';
const VMAX = 27;
export class Red {
  async carga() {
    const d = await json('red.json.gz'); this.n = Float64Array.from(d.n); this.e = d.e; this.s = d.s; const N = this.N = d.n.length / 2; this.ad = Array.from({ length: N }, () => []); this.cel = new Map();
    d.e.forEach((e, i) => { const v = Math.max(8, e[4]) / 3.6 * ([1, .95, .8, .75, .7, .5, .3][e[2]] || .6); this.ad[e[0]].push(i, e[1], e[6] / v, 1); if (!e[3]) this.ad[e[1]].push(i, e[0], e[6] / v, 0); const x = (this.n[2 * e[0]] + this.n[2 * e[1]]) / 2, y = (this.n[2 * e[0] + 1] + this.n[2 * e[1] + 1]) / 2, k = (x / 300 | 0) * 4096 + (y / 300 | 0); this.cel.has(k) ? this.cel.get(k).push(i) : this.cel.set(k, [i]); }); return this;
  }
  geo(i, ida) { const e = this.e[i], n = this.n, p = [n[2 * e[0]], n[2 * e[0] + 1], ...e.slice(7), n[2 * e[1]], n[2 * e[1] + 1]]; if (ida) return p; const q = []; for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]); return q; }
  cerca(x, y, r = 300, f) { const o = [], R = Math.ceil(r / 300) + 1, a = x / 300 | 0, b = y / 300 | 0; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const k of this.cel.get((a + i) * 4096 + (b + j)) || []) if (!f || f(this.e[k])) o.push(k); return o; }
  ajusta(x, y, f = e => e[2] <= 5) { let b = 1e9, r = null; for (const R of [350, 1200, 5000]) { for (const i of this.cerca(x, y, R, f)) { const p = this.geo(i, 1); for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (y - p[k + 1]) * dy) / (dx * dx + dy * dy || 1))), qx = p[k] + dx * t, qy = p[k + 1] + dy * t, d = Math.hypot(qx - x, qy - y); if (d < b) { b = d; r = { i, x: qx, y: qy, k, a: Math.atan2(dy, dx), d }; } } } if (r) return r; } return null; }
  // devuelve la polilínea [x,y,...] y los nombres de las calles
  ruta(x0, y0, x1, y1) {
    const A = this.ajusta(x0, y0), B = this.ajusta(x1, y1); if (!A || !B) return null; const ea = this.e[A.i], eb = this.e[B.i], meta = eb[0], N = this.N, n = this.n; const g = new Float64Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1), ida = new Uint8Array(N), ce = new Uint8Array(N); const H = [], F = []; const pon = (k, f) => { let i = H.length; H.push(k); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; H[i] = H[p]; F[i] = F[p]; i = p; } H[i] = k; F[i] = f; }, saca = () => { const k = H[0], u = H.pop(), f = F.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && F[c + 1] < F[c]) c++; if (F[c] >= f) break; H[i] = H[c]; F[i] = F[c]; i = c; } H[i] = u; F[i] = f; } return k; };
    const h = k => Math.hypot(n[2 * k] - x1, n[2 * k + 1] - y1) / VMAX; g[ea[1]] = 0; pon(ea[1], h(ea[1])); if (!ea[3]) { g[ea[0]] = 2; pon(ea[0], h(ea[0]) + 2); }
    while (H.length) { const k = saca(); if (ce[k]) continue; ce[k] = 1; if (k === meta) break; const L = this.ad[k]; for (let q = 0; q < L.length; q += 4) { const m = L[q + 1], c = g[k] + L[q + 2] + 2.5; if (c < g[m]) { g[m] = c; de[m] = k; via[m] = L[q]; ida[m] = L[q + 3]; pon(m, c + h(m)); } } }
    if (g[meta] === Infinity) return null; const es = []; let k = meta; while (de[k] >= 0) { es.push([via[k], ida[k]]); k = de[k]; } es.reverse(); const p = [A.x, A.y], gA = this.geo(A.i, k === ea[1]), kA = k === ea[1] ? A.k : gA.length - 4 - A.k; for (let i = kA + 2; i < gA.length; i++) p.push(gA[i]); for (const [i, d] of es) { const q = this.geo(i, d); for (let j = 2; j < q.length; j++) p.push(q[j]); } const gB = this.geo(B.i, 1); for (let i = 2; i <= B.k + 1; i++) p.push(gB[i]); p.push(B.x, B.y);
    const o = [p[0], p[1]]; for (let i = 2; i < p.length; i += 2) if (Math.hypot(p[i] - o[o.length - 2], p[i + 1] - o[o.length - 1]) > .5) o.push(p[i], p[i + 1]); let l = 0; for (let i = 2; i < o.length; i += 2) l += Math.hypot(o[i] - o[i - 2], o[i + 1] - o[i - 1]); return { p: o, l, t: g[meta] };
  }
}
export class Senda {                                                    // recorrido parametrizado por distancia
  constructor(p) { this.p = p; this.s = [0]; for (let i = 2; i < p.length; i += 2) this.s.push(this.s[this.s.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); this.l = this.s[this.s.length - 1]; this.k = 0; }
  en(d) { d = Math.max(0, Math.min(this.l, d)); const s = this.s; let k = this.k; if (s[k] > d) k = 0; while (k < s.length - 2 && s[k + 1] < d) k++; this.k = k; const t = (d - s[k]) / (s[k + 1] - s[k] || 1), p = this.p; return [p[2 * k] + (p[2 * k + 2] - p[2 * k]) * t, p[2 * k + 1] + (p[2 * k + 3] - p[2 * k + 1]) * t]; }
}

/* Santiago a Bordo · GeoIAN · física de choques con Jolt Physics (Jorrit Rouwe, MIT), versión JoltPhysics.js.
   El manejo del vehículo no cambia: Jolt mueve lo que el vehículo golpea. Si no carga, el juego sigue sin esto. */
import { THREE, une, tinta } from './mundo.js';
const cil = (a, b, h, y = 0, s = 14) => new THREE.CylinderGeometry(a, b, h, s).translate(0, y, 0), caj = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// objetos representativos: [semialtura, forma, masa en kg, geometría centrada]
const TIPO = [
  [.36, ['c', .36, .19], 3, () => une([[caj(.42, .05, .42, 0, -.335), 0xE8772A], [cil(.035, .165, .66, 0), 0xE8772A], [cil(.085, .118, .14, .06), 0xf4f1e8]])],
  [.48, ['c', .48, .29], 14, () => une([[cil(.29, .24, .84, -.06), 0x2f6b4f], [cil(.31, .31, .07, .395), 0x24523d], [cil(.05, .05, .04, .45), 0x1c2a24]])],
  [.5, ['b', .62, .5, .1], 11, () => une([[caj(1.24, .2, .05, 0, .32), 0xE8772A], [caj(1.24, .2, .05, 0, .02), 0xf4f1e8], [caj(.06, 1, .07, -.5), 0x8a8f94], [caj(.06, 1, .07, .5), 0x8a8f94], [caj(.07, .05, .5, -.5, -.475), 0x8a8f94], [caj(.07, .05, .5, .5, -.475), 0x8a8f94]])],
  [.27, ['b', .32, .27, .27], 5, () => une([[caj(.64, .54, .54), 0xb98f5c], [caj(.1, .545, .545), 0xd8c49a]])]];
const az = s => { let t = Math.imul(s ^ (s >>> 15), 2246822519); t = Math.imul(t ^ (t >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
export class Fisica {
  constructor(W) { this.W = W; this.ob = []; this.ch = []; this.max = 40; this.te = new WeakMap(); }
  async carga() {
    if (this.pr) return this.pr; return this.pr = (async () => {
      const J = this.J = await (await import('../lib/jolt-physics.wasm.js')).default(), s = new J.JoltSettings(); s.mMaxBodies = 512; s.mMaxBodyPairs = 2048; s.mMaxContactConstraints = 1024;
      const of = new J.ObjectLayerPairFilterTable(2); of.EnableCollision(0, 1); of.EnableCollision(1, 1); const b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1), bi = new J.BroadPhaseLayerInterfaceTable(2, 2); bi.MapObjectToBroadPhaseLayer(0, b0); bi.MapObjectToBroadPhaseLayer(1, b1); s.mObjectLayerPairFilter = of; s.mBroadPhaseLayerInterface = bi; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bi, 2, of, 2);
      this.jolt = new J.JoltInterface(s); J.destroy(s); this.B = this.jolt.GetPhysicsSystem().GetBodyInterface(); this.v = new J.Vec3(0, 0, 0); this.rv = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1);
      this.fo = TIPO.map(t => { const f = t[1][0] === 'c' ? new J.CylinderShape(t[1][1], t[1][2], .02) : new J.BoxShape(new J.Vec3(t[1][1], t[1][2], t[1][3]), .02); f.AddRef(); return f; });
      const mt = new THREE.MeshLambertMaterial({ vertexColors: true }); mt.onBeforeCompile = s => tinta.piedra(s); this.im = TIPO.map(t => { const m = new THREE.InstancedMesh(t[3](), mt, this.max); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 3; this.W.s.add(m); return m; }); this.ok = true;
    })().catch(e => { console.warn('Física no disponible', e); this.no = true; });
  }
  cuerpo(f, p, q, m, mov, fr = .6, re = .15) { const J = this.J; this.rv.Set(p.x, p.y, p.z); this.q.Set(q.x, q.y, q.z, q.w); const s = new J.BodyCreationSettings(f, this.rv, this.q, mov, mov === J.EMotionType_Static ? 0 : 1); s.mFriction = fr; s.mRestitution = re; if (m) { s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = m; s.mLinearDamping = .12; s.mAngularDamping = .25; } const b = this.B.CreateBody(s); J.destroy(s); this.B.AddBody(b.GetID(), mov === J.EMotionType_Dynamic ? J.EActivation_DontActivate : J.EActivation_Activate); return b; }
  borra(b) { const i = b.GetID(); this.B.RemoveBody(i); this.B.DestroyBody(i); }
  // suelo y muros cercanos como malla fija
  fija(x, y) {
    const J = this.J, W = this.W, T = [], R = 100, P = 10, x0 = Math.round(x / P) * P - R, y0 = Math.round(y / P) * P - R, n = 2 * R / P, H = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H.push(W.alt(x0 + i * P, y0 + j * P) + .06); const v = (i, j) => [x0 + i * P, H[j * (n + 1) + i], -(y0 + j * P)];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) T.push([v(i, j), v(i + 1, j), v(i, j + 1)], [v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)]);
    const vi = new Set(); for (let a = -75; a <= 75; a += 25) for (let b = -75; b <= 75; b += 25) { const t = W.tes(x + a, y + b); if (!t?.re) continue; const tx = t.x * 1000, ty = t.y * 1000; for (const e of t.re.get(((x + a - tx) / 25 | 0) * 1000 + ((y + b - ty) / 25 | 0)) || []) { if (vi.has(e)) continue; vi.add(e); const p = e.p, h = W.alt(tx + p[0], ty + p[1]); for (let i = 0; i < p.length; i += 2) { const k = (i + 2) % p.length, A = [tx + p[i], h - 3, -ty - p[i + 1]], B = [tx + p[k], h - 3, -ty - p[k + 1]], C = [B[0], h + 6, B[2]], D = [A[0], h + 6, A[2]]; if (Math.hypot(A[0] - B[0], A[2] - B[2]) < .05) continue; T.push([A, B, C], [A, C, D], [A, C, B], [A, D, C]); } } }
    const L = new J.TriangleList(); L.resize(T.length); T.forEach((t, i) => { const q = L.at(i); for (let k = 0; k < 3; k++) { const f = q.get_mV(k); f.x = t[k][0]; f.y = t[k][1]; f.z = t[k][2]; } }); const ms = new J.MeshShapeSettings(L), r = ms.Create(); if (r.HasError()) { console.warn('malla física', r.GetError().c_str()); J.destroy(L); return; } const b = this.cuerpo(r.Get(), { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 0, J.EMotionType_Static, .8); J.destroy(ms); J.destroy(L); if (this.su) this.borra(this.su); this.su = b; this.fx = x; this.fy = y;
  }
  // objetos de vereda de una tesela: ubicación representativa, siempre la misma
  siembra(t) {
    let L = this.te.get(t); if (L && L.g === t.g) return L; L = []; L.g = t.g; if (t.cerca && t.info?.length > 100) for (const v of t.vias) { if (v.c < 1 || v.c > 5 || L.length > 700) continue; let s = az((v.p[0] * 10 | 0) + (v.p[1] * 10 | 0) * 4099) * 30; for (let i = 0; i + 3 < v.p.length; i += 2) { const dx = v.p[i + 2] - v.p[i], dy = v.p[i + 3] - v.p[i + 1], l = Math.hypot(dx, dy) || 1; for (; s < l; s += 34) { const r = az((s * 10 | 0) + i * 977 + (v.p[0] * 10 | 0) * 31 + (v.p[1] * 10 | 0)), sg = r > .5 ? 1 : -1, z = az(r * 1e9 | 0); if (z > .62) continue; const k = z < .30 ? 1 : z < .40 ? 3 : z < .5 ? 2 : 0, m = k === 0 ? 5 : k === 3 ? 3 : 1; for (let q = 0; q < m; q++) { const u = s + q * (k === 3 ? .75 : 2.1), o = v.w / 2 + (k === 0 ? .55 : 1.15); if (u > l - 4 || u < 4) continue; L.push({ k, x: t.x * 1000 + v.p[i] + dx / l * u - dy / l * o * sg, y: t.y * 1000 + v.p[i + 1] + dy / l * u + dx / l * o * sg, a: Math.atan2(dy, dx) + (k === 3 ? r * 2 : 0) }); } } s -= l; } } this.te.set(t, L); return L;
  }
  elige(x, y) {
    for (const o of this.ob) o.v = 0; const N = [0, 0, 0, 0], q = []; for (const o of this.ob) { const p = o.b ? o.g : o; if (Math.hypot((p.x ?? o.x) - x, (o.py ?? o.y) - y) < 130) { o.v = 1; N[o.k]++; } }
    for (const t of this.W.t.values()) { if (!t.g || Math.abs(t.x * 1000 + 500 - x) > 600 || Math.abs(t.y * 1000 + 500 - y) > 600) continue; for (const s of this.siembra(t)) if (!s.en && Math.hypot(s.x - x, s.y - y) < 95) q.push(s); }
    this.ob = this.ob.filter(o => { if (!o.v) { this.borra(o.b); o.s.en = 0; } return o.v; }); q.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const Q = new THREE.Quaternion(), ej = new THREE.Vector3(0, 1, 0); for (const s of q) { if (N[s.k] >= this.max) continue; if (this.W.edificio(s.x, s.y)) { s.en = 1; continue; } N[s.k]++; s.en = 1; Q.setFromAxisAngle(ej, s.a); const p = { x: s.x, y: this.W.alt(s.x, s.y) + .07 + TIPO[s.k][0], z: -s.y }; this.ob.push({ s, k: s.k, x: s.x, y: s.y, g: {}, b: this.cuerpo(this.fo[s.k], p, Q, TIPO[s.k][2], this.J.EMotionType_Dynamic, .7, s.k === 0 ? .3 : .12) }); }
  }
  // un auto del tránsito golpeado pasa a ser un cuerpo libre
  suelta(c, M, vx, vz) { const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); M.decompose(p, q, e); p.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(q), .74); this.fA ||= (() => { const f = new this.J.BoxShape(new this.J.Vec3(.84, .66, 1.92), .05); f.AddRef(); return f; })(); const b = this.cuerpo(this.fA, p, q, 1100, this.J.EMotionType_Dynamic, .55, .18); this.B.ActivateBody(b.GetID()); this.v.Set(vx, .4, vz); this.B.SetLinearVelocity(b.GetID(), this.v); c.fis = b; c.ft = 0; }
  matriz(b, h, M) { const p = b.GetPosition(), r = b.GetRotation(); const q = this.tq ||= new THREE.Quaternion(), P = this.tp ||= new THREE.Vector3(), S = this.ts ||= new THREE.Vector3(1, 1, 1); q.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW()); P.set(p.GetX(), p.GetY(), p.GetZ()); const o = this.to ||= new THREE.Vector3(); P.sub(o.set(0, h, 0).applyQuaternion(q)); return M.compose(P, q, S); }
  paso(dt, J, veh, on) {
    if (!this.ok) return; const JO = this.J; this.n = (this.n || 0) + 1; for (const m of this.im) m.visible = on; if (!on) { if (this.yo) { this.borra(this.yo); this.yo = null; } return; }
    if (this.fx == null || Math.hypot(J.x - this.fx, J.y - this.fy) > 32 || (this.n % 90 === 0 && this.W.tes(J.x, J.y)?.g !== this.tg)) { this.tg = this.W.tes(J.x, J.y)?.g; this.fija(J.x, J.y); } if (this.n % 15 === 1) this.elige(J.x, J.y);
    const d = veh.userData.dim, k = veh.userData.nom; if (this.yoK !== k && this.yo) { this.borra(this.yo); this.yo = null; } const h = d[1] < 1 ? .9 : d[1] > 4 ? 1.4 : .62, up = (this.tu ||= new THREE.Vector3()).set(0, h + .12, 0).applyQuaternion(veh.quaternion).add(veh.position); if (!this.yo) { this.yoK = k; const f = new JO.BoxShape(new JO.Vec3(d[0], h, d[1]), .05); this.yo = this.cuerpo(f, up, veh.quaternion, 0, JO.EMotionType_Kinematic, .5); this.ux = up.x; this.uz = up.z; }
    this.rv.Set(up.x, up.y, up.z); this.q.Set(veh.quaternion.x, veh.quaternion.y, veh.quaternion.z, veh.quaternion.w); if (Math.hypot(up.x - this.ux, up.z - this.uz) > 6) this.B.SetPositionAndRotation(this.yo.GetID(), this.rv, this.q, JO.EActivation_Activate); else this.B.MoveKinematic(this.yo.GetID(), this.rv, this.q, Math.max(dt, .008)); this.ux = up.x; this.uz = up.z;
    this.jolt.Step(Math.max(.008, Math.min(dt, .05)), dt > .02 ? 2 : 1);
    const N = [0, 0, 0, 0], M = this.tm ||= new THREE.Matrix4(); for (const o of this.ob) { if (!o.b.IsActive() && o.mt) { this.im[o.k].setMatrixAt(N[o.k]++, o.mt); continue; } o.mt ||= new THREE.Matrix4(); this.matriz(o.b, 0, o.mt); o.x = o.mt.elements[12]; o.y = -o.mt.elements[14]; this.im[o.k].setMatrixAt(N[o.k]++, o.mt); } this.im.forEach((m, i) => { m.count = N[i]; m.instanceMatrix.needsUpdate = true; });
  }
}

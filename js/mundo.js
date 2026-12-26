/* Santiago a Bordo · GeoIAN · mundo 3D: relieve, teselas de ciudad, luz y utilidades de altura */
import * as THREE from '../lib/three.module.min.js';
import { texRuido, matSuelo, matMuro, matCalle, matArbol, matPiedra, matAuto, Post, Espejo, NIVEL } from './efectos.js';
export { THREE };
export const tinta = { piedra: null };                       // sombreador de piedra para las maquetas (lo fija el mundo)
export const DATA = new URL('../data/', import.meta.url).href;
export const movil = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
export const calidad = { v: movil ? 1 : 2 };
export async function json(n) { const r = await fetch(DATA + n); if (!r.ok) throw new Error(n + ' ' + r.status); if (n.endsWith('.gz')) return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); return r.json(); }
const LAT0 = -33.4372, LON0 = -70.6506, RT = 6378137, KK = Math.cos(LAT0 * Math.PI / 180), my = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360));
export const aLL = (x, y) => [LON0 + x / (RT * KK) * 180 / Math.PI, (2 * Math.atan(Math.exp(y / (RT * KK) + my(LAT0))) - Math.PI / 2) * 180 / Math.PI];
export const aXY = (lo, la) => [(lo - LON0) * Math.PI / 180 * RT * KK, (my(la) - my(LAT0)) * RT * KK];

export class Mundo {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .3, 160000); this.s.fog = new THREE.FogExp2(0xbfd3e2, .00006);
    this.sol = new THREE.DirectionalLight(0xffffff, 3); this.sol.castShadow = true; const m = movil ? 1024 : 2048; this.sol.shadow.mapSize.set(m, m); this.sol.shadow.bias = -.0004; this.sol.shadow.normalBias = .4; const c = this.sol.shadow.camera; c.left = c.bottom = -130; c.right = c.top = 130; c.near = 10; c.far = 900; this.s.add(this.sol, this.sol.target);
    this.cielo = new THREE.HemisphereLight(0xcfe4ff, 0x8a7a60, 1.4); this.s.add(this.cielo);
    this.t = new Map(); this.cola = []; this.ocupado = 0; this.U = { uNoche: { value: 0 }, uT: { value: 0 }, uMando: { value: null }, uMandoA: { value: 0 }, uExt: { value: new THREE.Vector4() }, uRu: { value: texRuido() }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uSolC: { value: new THREE.Color() }, uCa: { value: new THREE.Color() }, uCb: { value: new THREE.Color() }, uE: { value: new Array(12).fill(1) }, uFaro: { value: new THREE.Vector4() }, uFaroD: { value: new THREE.Vector3(0, 0, 1) }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefA: { value: 0 } };
    tinta.piedra = s => matPiedra(s, this.U); this.nivel = 'medio'; this.post = new Post(r, this.U);
    this.domo(); this.materiales(); addEventListener('resize', () => this.talla()); this.talla();
  }
  talla() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); if (this.N?.post) this.post.talla(w * this.r.getPixelRatio(), h * this.r.getPixelRatio(), this.N.msaa); else this.post?.suelta(); this.cam.aspect = w / h; this.cam.fov = w < h ? 68 : 56; if (this.corre && w > 760) this.cam.setViewOffset(w, h, -192, 0, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  domo() {
    this.dU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, c: { value: new THREE.Color() }, n: this.U.uNoche, su: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: this.dU, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b,s,c;uniform float n,su;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float t=pow(clamp(v.y,0.,1.),.55);vec3 k=mix(b,a,t);float q=max(dot(v,s),0.);k+=c*(pow(q,900.)*4.+pow(q,24.)*.22+pow(q,4.)*.10);if(v.y>.02){vec2 p=v.xz/(v.y+.12)*1.6;float f=ns(p)*.5+ns(p*2.3)*.28+ns(p*5.1)*.14;k=mix(k,mix(b,vec3(1.),.45)*(1.-n*.85),smoothstep(.5,.85,f)*.55*smoothstep(.02,.25,v.y));k+=n*step(.9975,h(floor(v.xz/(v.y+.2)*190.)))*.7;}if(v.y<0.)k*=mix(1.,.34,su*smoothstep(0.,.15,-v.y));gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
      }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); this.dome.frustumCulled = false; this.dome.renderOrder = 2; this.s.add(this.dome);
  }
  hora(h) {                                                   // 0–24, ambientación (no es un cálculo astronómico)
    this.h = h; const el = Math.sin((h - 6.5) / 14.5 * Math.PI) * 66, az = 0, e = Math.max(el, 4) * Math.PI / 180, A = az * Math.PI / 180;
    const dia = THREE.MathUtils.smoothstep(el, -3, 16), oca = Math.max(0, 1 - Math.abs(el - 4) / 13), noche = 1 - THREE.MathUtils.smoothstep(el, -4, 6);
    // el sol pasa por el norte (hemisferio sur)
    this.dir = new THREE.Vector3(Math.sin(A) * Math.cos(e) * (h < 13 ? 1 : 1), Math.sin(e), -Math.abs(Math.cos(e)) * .6 - .05).normalize(); this.dir.x = Math.cos((h - 6.5) / 14.5 * Math.PI) * Math.cos(e); this.dir.normalize();
    const C = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), top = C(0x070d1e, 0x3f7fc0, dia).lerp(new THREE.Color(0x5b4a8c), oca * .6), hor = C(0x1a2440, 0xc4d8e6, dia).lerp(new THREE.Color(0xf0a070), oca * .72);
    this.dU.a.value.copy(top); this.dU.b.value.copy(hor); this.dU.s.value.copy(this.dir); this.dU.c.value.set(noche > .5 ? 0x8899bb : oca > .3 ? 0xffa050 : 0xfff2d8);
    this.s.fog.color.copy(hor); this.sol.color.copy(C(0x8fa6d8, 0xfff3df, dia)).lerp(new THREE.Color(0xff9a58), oca * .75); this.sol.intensity = .55 + dia * 2.4; this.cielo.intensity = 1.05 + dia * 1.2; this.cielo.color.copy(C(0x51658f, 0xcfe4ff, dia)).lerp(new THREE.Color(0xd8b0d8), oca * .5);
    this.U.uNoche.value = noche; this.r.toneMappingExposure = .82 + noche * .35;
    const U = this.U; U.uSol.value.copy(this.dir); U.uSolC.value.copy(this.sol.color).multiplyScalar(this.sol.intensity * .34); U.uCa.value.copy(top); U.uCb.value.copy(hor); this.entVieja = true;
  }
  materiales() {
    const U = this.U;
    this.mEd = new THREE.MeshLambertMaterial({ vertexColors: true }); this.mEd.onBeforeCompile = s => matMuro(s, U);
    this.mCa = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }); this.mCa.onBeforeCompile = s => matCalle(s, U);
    // árboles
    const tr = new THREE.CylinderGeometry(.13, .2, 3, 5, 1, true).translate(0, 1.5, 0), co = [new THREE.IcosahedronGeometry(1.9, 1).scale(1, .95, 1).translate(0, 4.6, 0), new THREE.IcosahedronGeometry(1.35, 0).translate(.9, 3.9, .4), new THREE.IcosahedronGeometry(1.3, 0).translate(-.7, 5.5, -.5)];
    this.gArb = une([[tr, 0x6a5440], [co[0], 0x7d9a55], [co[1], 0x8ba660], [co[2], 0x718f4c]], true);
    this.gArb2 = une([[new THREE.CylinderGeometry(.13, .2, 3, 3, 1, true).translate(0, 1.5, 0), 0x6a5440], [new THREE.IcosahedronGeometry(2.3, 0).translate(0, 4.6, 0), 0x7f9b57]], true);
    this.mV = new THREE.MeshLambertMaterial({ vertexColors: true }); this.mArb = new THREE.MeshLambertMaterial({ vertexColors: true }); this.mArb.onBeforeCompile = s => matArbol(s, U);
    this.gSem = une([[new THREE.CylinderGeometry(.07, .09, 5.2, 6).translate(0, 2.6, 0), 0x55585c], [new THREE.CylinderGeometry(.05, .05, 3, 5).rotateZ(Math.PI / 2).translate(1.5, 5.1, 0), 0x55585c], [new THREE.BoxGeometry(.34, .95, .28).translate(2.9, 4.75, 0), 0x22252a], [new THREE.BoxGeometry(.3, .85, .24).translate(0, 3, .16), 0x22252a]]);
    this.mLuz = ['#ff3b30', '#ffc02e', '#2fe06a'].map(c => { const m = new THREE.MeshBasicMaterial({ color: c }); m.color.multiplyScalar(2.6); return m; }); this.gLuz = new THREE.SphereGeometry(.12, 8, 6);
  }
  async inicia(idx, hitos, prog) {
    this.idx = idx; this.meta = await json('relieve.json'); const m = this.meta;
    this.rel = new Int16Array(await new Response((await fetch(DATA + 'relieve.bin.gz')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); prog(.4);
    this.U.uExt.value.set(m.x0, m.y0, m.x1, m.y1);
    const n = movil ? 1 : 2; this.wk = Array.from({ length: n }, () => { const w = new Worker(new URL('./tesela.worker.js', import.meta.url), { type: 'module' }); w.postMessage({ ini: 1, base: DATA, excl: hitos }); w.onmessage = e => { w.libre = true; this.ocupado--; this.llega(e.data); }; w.onerror = e => { console.error('constructor de teselas', e.message); w.libre = true; }; w.libre = true; return w; });
    // máscara de teselas cargadas: evita dibujar relieve y volúmenes lejanos encima del detalle
    const mw = this.mw = Math.ceil((m.x1 - m.x0) / 1000) + 1, mh = this.mh = Math.ceil((m.y1 - m.y0) / 1000) + 1; this.mdat = new Uint8Array(mw * mh); this.mtx = new THREE.DataTexture(this.mdat, mw, mh, THREE.RedFormat); this.mtx.needsUpdate = true;
    const Um = { uMask: { value: this.mtx }, uMs: { value: new THREE.Vector4(m.x0, m.y0, mw, mh) } }; this.Um = Um;
    const st = movil ? 3 : 2, nx = Math.floor((m.nx - 1) / st) + 1, ny = Math.floor((m.ny - 1) / st) + 1, p = new Float32Array(nx * ny * 3), u = new Float32Array(nx * ny * 2), ix = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; p[3 * k] = m.x0 + i * st * m.paso; p[3 * k + 1] = this.rel[j * st * m.nx + i * st] * m.f - 3; p[3 * k + 2] = -(m.y0 + j * st * m.paso); u[2 * k] = i * st * m.paso / (m.x1 - m.x0); u[2 * k + 1] = j * st * m.paso / (m.y1 - m.y0); }
    let q = 0; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; ix[q++] = a; ix[q++] = a + 1; ix[q++] = a + nx; ix[q++] = a + 1; ix[q++] = a + nx + 1; ix[q++] = a + nx; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeVertexNormals();
    const tx = await new THREE.TextureLoader().loadAsync(DATA + 'base.jpg'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; prog(.7);
    const mm = new THREE.MeshLambertMaterial({ map: tx }); mm.onBeforeCompile = s => { matSuelo(s, this.U); Object.assign(s.uniforms, Um); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask;uniform vec4 uMs;').replace('#include <clipping_planes_fragment>', 'if(texture2D(uMask,(vec2(vP.x,-vP.z)-uMs.xy)/1000./uMs.zw).r>.5)discard;'); };
    this.reg = new THREE.Mesh(g, mm); this.reg.renderOrder = 0; this.s.add(this.reg);
    // volúmenes lejanos (celdas de 100 m, altura modelada)
    const b0 = await json('bloques.json'), b = []; for (let i = 0; i < b0.length; i += 4) if (b0[i + 3] >= 7) b.push(b0[i], b0[i + 1], b0[i + 2], b0[i + 3]); const nb = b.length / 4, bg = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), im = new THREE.InstancedMesh(bg, new THREE.MeshLambertMaterial(), nb), M = new THREE.Matrix4(), col = new THREE.Color();
    im.material.onBeforeCompile = s => { matPiedra(s, this.U); Object.assign(s.uniforms, Um); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask;uniform vec4 uMs;').replace('#include <project_vertex>', 'vec3 ce=instanceMatrix[3].xyz;if(texture2D(uMask,(vec2(ce.x,-ce.z)-uMs.xy)/1000./uMs.zw).r>.5)transformed*=0.;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'if(uNoche>0.&&aN.y<.6){vec2 z=floor(pq/vec2(4.2,3.1));totalEmissiveRadiance+=vec3(1.,.68,.36)*step(.74,fract(sin(dot(z,vec2(127.1,311.7)))*43758.5))*uNoche*.55;}'); };
    for (let i = 0; i < nb; i++) { const x = b[4 * i] * 100 + 50, y = b[4 * i + 1] * 100 + 50, a = b[4 * i + 2], h = b[4 * i + 3], l = Math.sqrt(Math.min(a, 70) * 100); M.makeScale(l, h + 3, l); M.setPosition(x, this.altR(x, y) - 3, -y); im.setMatrixAt(i, M); const t = (i * 2654435761 >>> 0) / 4294967296; col.setHSL(.08 + t * .03, h > 25 ? .08 : .2, .34 + t * .12); im.setColorAt(i, col); } im.frustumCulled = false; this.blo = im; this.s.add(im); this.listo = true; prog(1);
  }
  altR(x, y) { const m = this.meta, u = Math.min(m.nx - 1.001, Math.max(0, (x - m.x0) / m.paso)), v = Math.min(m.ny - 1.001, Math.max(0, (y - m.y0) / m.paso)), i = u | 0, j = v | 0, a = u - i, b = v - j, r = this.rel, k = j * m.nx + i; return ((r[k] * (1 - a) + r[k + 1] * a) * (1 - b) + (r[k + m.nx] * (1 - a) + r[k + m.nx + 1] * a) * b) * m.f; }
  tes(x, y) { return this.t.get(Math.floor(x / 1000) + ',' + Math.floor(y / 1000)); }
  alt(x, y) {
    const t = this.tes(x, y); if (!t || !t.h) return this.altR(x, y); const P = 31.25, h = t.h; let u = Math.min(31.9999, (x - t.x * 1000) / P), v = Math.min(31.9999, (y - t.y * 1000) / P); const i = u | 0, j = v | 0; u -= i; v -= j; const a = h[j * 33 + i], b = h[j * 33 + i + 1], c = h[(j + 1) * 33 + i], d = h[(j + 1) * 33 + i + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  // pide las teselas alrededor de (x, y). rad = radio en teselas; cerca = radio con calles y árboles en 3D
  pide(x, y, rad, cerca) {
    const cx = Math.floor(x / 1000), cy = Math.floor(y / 1000), fx = x / 1000 - cx, fy = y / 1000 - cy, ll = `${cx},${cy},${rad},${cerca},${fx > .5 | 0}${fy > .5 | 0}`; if (ll === this.ult) return; this.ult = ll; const quiere = new Map();
    if (rad > 0) for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { const k = `${cx + i},${cy + j}`; if (!this.idx.t[k]) continue; const d = Math.hypot(i + .5 - fx, j + .5 - fy); if (d > rad + .75) continue; quiere.set(k, { k, x: cx + i, y: cy + j, d, cerca: d < cerca + .2 }); }
    for (const [k, t] of this.t) { const w = quiere.get(k); if (!w) this.quita(k); else if (w.cerca && !t.cerca && t.g) { t.recarga = true; } }
    this.cola = [...quiere.values()].filter(w => { const t = this.t.get(w.k); return !t || (t.g && w.cerca && !t.cerca); }).sort((a, b) => a.d - b.d); this.sigue();
  }
  sigue() { for (const w of this.wk) { if (!w.libre || !this.cola.length) continue; const c = this.cola.shift(); if (this.t.get(c.k)?.pend) continue; let t = this.t.get(c.k); if (!t) { t = { x: c.x, y: c.y }; this.t.set(c.k, t); } t.pend = c; const [o, n] = this.idx.t[c.k]; w.libre = false; this.ocupado++; w.postMessage({ k: c.k, x: c.x, y: c.y, o, n, PK: this.idx.PK, op: { cerca: c.cerca, res: movil ? 512 : 1024, arboles: movil ? 500 : 1300 } }); } }
  llega(m) {
    const t = this.t.get(m.k); if (m.e) console.error('tesela', m.k, m.e);
    if (!t || !t.pend || m.e) { if (t) { t.pend = null; if (m.e) t.g ||= new THREE.Group(); } this.sigue(); return; }
    const c = t.pend, r = m.r; t.pend = null; if (t.g) this.suelta(t); const G = t.g = new THREE.Group(); G.position.set(t.x * 1000, 0, -t.y * 1000); G.updateMatrixWorld();
    const geo = (o, muro) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(o.n, 4, true)); if (muro) { g.setAttribute('color', new THREE.BufferAttribute(o.c, 4, true)); g.setAttribute('muro', new THREE.BufferAttribute(o.u, 2)); } else g.setAttribute('uv', new THREE.BufferAttribute(o.u, 2)); g.setIndex(new THREE.BufferAttribute(o.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
    const tx = new THREE.Texture(r.img); tx.colorSpace = THREE.SRGBColorSpace; tx.flipY = false; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.needsUpdate = true; for (let i = 1; i < r.suelo.u.length; i += 2) r.suelo.u[i] = 1 - r.suelo.u[i];
    const ms = new THREE.MeshLambertMaterial({ map: tx }); const mk = t.mk = new THREE.Texture(r.mk); mk.flipY = false; mk.generateMipmaps = true; mk.minFilter = THREE.LinearMipmapLinearFilter; mk.needsUpdate = true; t.agua = r.agua; ms.onBeforeCompile = s => matSuelo(s, this.U, mk); ms.customProgramCacheKey = () => 'suelo'; const su = new THREE.Mesh(geo(r.suelo), ms); su.receiveShadow = true; su.renderOrder = 0; G.add(su);
    if (r.b.i.length) { const e = new THREE.Mesh(geo(r.b, 1), this.mEd); e.castShadow = e.receiveShadow = true; e.renderOrder = -3; /* primero lo que tapa: así no se pinta el suelo oculto */ G.add(e); t.ed = e; }
    if (r.c && r.c.i.length) { const e = new THREE.Mesh(geo(r.c, 1), this.mCa); e.receiveShadow = true; e.renderOrder = 1; G.add(e); }
    if (r.arb.length) {                                       // árboles en cuadras de 250 m: detalle y sombra solo cerca
      const q = Array.from({ length: 16 }, () => []), o = r.arb; for (let i = 0; i < o.length; i += 5) q[Math.min(3, Math.max(0, o[i] / 250 | 0)) * 4 + Math.min(3, Math.max(0, -o[i + 2] / 250 | 0))].push(i); t.arb = [];
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ej = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), P = new THREE.Vector3(), S = new THREE.Vector3();
      q.forEach((L, k) => { if (!L.length) return; const a = new THREE.InstancedMesh(this.gArb2, this.mArb, L.length); L.forEach((i, n) => { const s = o[i + 3], u = (i / 5 * 2654435761 >>> 0) / 4294967296; M.compose(P.set(o[i], o[i + 1] - .1, o[i + 2]), Q.setFromAxisAngle(ej, u * 6.28), S.set(s * (.72 + u * .26), s * (.9 + u * .5), s * (.72 + u * .26))); a.setMatrixAt(n, M); a.setColorAt(n, C.setRGB(.82 + u * .36, .86 + u * .2, .72 + u * .3)); }); a.renderOrder = -2; a.computeBoundingSphere(); a.userData.c = [t.x * 1000 + (k >> 2) * 250 + 125, t.y * 1000 + (k & 3) * 250 + 125]; G.add(a); t.arb.push(a); });
    }
    if (r.sem.length) { const n = r.sem.length / 4, a = new THREE.InstancedMesh(this.gSem, this.mV, n), M = new THREE.Matrix4(), L = this.mLuz.map(m => new THREE.InstancedMesh(this.gLuz, m, n * 2)), V = new THREE.Vector3(); t.luz = L; for (let i = 0; i < n; i++) { const o = r.sem; M.makeRotationY(o[4 * i + 3]); M.setPosition(o[4 * i], o[4 * i + 1], o[4 * i + 2]); a.setMatrixAt(i, M); L.forEach((l, j) => { V.set(2.9, 5.06 - j * .3, .16).applyMatrix4(M); l.setMatrixAt(2 * i, new THREE.Matrix4().setPosition(V)); V.set(0, 3.27 - j * .27, .3).applyMatrix4(M); l.setMatrixAt(2 * i + 1, new THREE.Matrix4().setPosition(V)); }); } a.renderOrder = 3; G.add(a, ...L); }
    t.h = r.h; t.info = r.info; t.vias = r.vias; t.areas = r.areas; t.cerca = c.cerca; this.rejilla(t); this.s.add(G); this.marca(t, 255); this.alCargar?.(t); this.sigue();
  }
  marca(t, v) { const m = this.meta, i = t.x - m.x0 / 1000, j = t.y - m.y0 / 1000; if (i < 0 || j < 0 || i >= this.mw || j >= this.mh) return; this.mdat[j * this.mw + i] = v; this.mtx.needsUpdate = true; }
  suelta(t) { t.mk?.image?.close?.(); t.mk?.dispose(); this.s.remove(t.g); t.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); if (o.material?.map) { o.material.map.image?.close?.(); o.material.map.dispose(); o.material.dispose(); } }); t.g = null; }
  quita(k) { const t = this.t.get(k); if (t.g) { this.suelta(t); this.marca(t, 0); this.alQuitar?.(t); } this.t.delete(k); }
  rejilla(t) { const R = t.re = new Map(); t.info.forEach(e => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < e.p.length; i += 2) { a = Math.min(a, e.p[i]); c = Math.max(c, e.p[i]); b = Math.min(b, e.p[i + 1]); d = Math.max(d, e.p[i + 1]); } for (let i = a / 25 | 0; i <= c / 25; i++) for (let j = b / 25 | 0; j <= d / 25; j++) { const k = i * 1000 + j; R.has(k) ? R.get(k).push(e) : R.set(k, [e]); } }); }
  edificio(x, y) { const t = this.tes(x, y); if (!t?.re) return null; const u = x - t.x * 1000, v = y - t.y * 1000; for (const e of t.re.get((u / 25 | 0) * 1000 + (v / 25 | 0)) || []) if (dentro(e.p, u, v)) return e; return null; }
  // calle más cercana, para el rótulo y para enderezar el vehículo
  calle(x, y, max = 40) { const t = this.tes(x, y); if (!t?.vias) return null; const u = x - t.x * 1000, v = y - t.y * 1000; let b = max, r = null; for (const w of t.vias) for (let i = 0, p = w.p; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], q = Math.max(0, Math.min(1, ((u - p[i]) * dx + (v - p[i + 1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(p[i] + dx * q - u, p[i + 1] + dy * q - v) - w.w / 2 + (w.c > 6 ? 3 : 0); if (d < b) { b = d; r = w; } } return r; }
  sombra(p, r = 130) { const c = this.sol.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.far = 700 + r * 5; c.updateProjectionMatrix(); this.sol.shadow.normalBias = r / 300; } const paso = r / 64; this.sol.target.position.set(Math.round(p.x / paso) * paso, p.y, Math.round(p.z / paso) * paso); this.sol.position.copy(this.sol.target.position).addScaledVector(this.dir, 350 + r * 2); }
  dibuja(dt) {
    if (!this.listo) return;
    this.cu = (this.cu || 0) + 1; const cx = this.cam.position.x, cy = -this.cam.position.z; if (this.cu % 10 === 1) for (const t of this.t.values()) for (const a of t.arb || []) { const d = Math.hypot(a.userData.c[0] - cx, a.userData.c[1] - cy); a.geometry = d < 260 && !movil ? this.gArb : this.gArb2; a.castShadow = d < 330 && !movil; }
    this.r.shadowMap.autoUpdate = false; if (this.cu % 2 === 0 || this.cu < 5) this.r.shadowMap.needsUpdate = true;                 // sombras cada dos cuadros
    this.U.uT.value += dt; const T = this.U.uT.value % 24, f = T < 10 ? 2 : T < 12 ? 1 : 0; if (f !== this.fase) { this.fase = f; } for (const t of this.t.values()) if (t.luz) t.luz.forEach((l, i) => l.visible = i === f);
    const c = this.cam, al = Math.max(1.5, c.position.y - this.altR(c.position.x, -c.position.z)); const nr = Math.min(60, Math.max(.35, al * .02)); if (Math.abs(nr - c.near) / c.near > .1) { c.near = nr; c.updateProjectionMatrix(); } this.s.fog.density = this.niebla ?? THREE.MathUtils.clamp(.00007 - al * 6e-9, .0000045, .00007);
    this.pinta(c, al);
  }
  // nivel: 'alto', 'medio' o 'celular'
  ponNivel(n) { this.nivel = n; this.N = { ...NIVEL[n] }; this.r.setPixelRatio(Math.min(devicePixelRatio, this.N.pr)); this.talla(); this.aplicaEf(); }
  aplicaEf() { const E = this.U.uE.value; this.sol.castShadow = !!E[4] && !this.sinSombra; this.r.shadowMap.needsUpdate = true; this.r.toneMapping = E[11] ? THREE.ACESFilmicToneMapping : THREE.LinearToneMapping; if (this.h != null) this.hora(this.h); }
  // material de carrocería, vidrio y ruedas para el vehículo propio y el tránsito
  matAuto(o, ru, borde) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ru, metalness: 0, envMapIntensity: .55, ...o }); m.onBeforeCompile = s => { matAuto(s, this.U); s.uniforms.uBorde = { value: borde ? 1 : 0 }; }; m.customProgramCacheKey = () => 'auto'; return m; }
  entorno() {                                                 // cielo de la hora elegida como entorno de reflejos
    const ah = performance.now(); if (!this.entVieja || ah - (this.entT || -1e9) < 250) return; this.entVieja = false; this.entT = ah; const p = this.pm ||= new THREE.PMREMGenerator(this.r), e = this.es ||= new THREE.Scene(), d = this.dome; this.dU.su.value = 1; e.add(d); const t = p.fromScene(e, 0, .1, 10); this.s.add(d); this.dU.su.value = 0; this.ent?.dispose(); this.ent = t; this.s.environment = t.texture;
  }
  pinta(c, al) {
    const E = this.U.uE.value, N = this.N, md = this.U.uMandoA.value > .5, post = N.post && !!this.post.rt; this.entorno(); c.updateMatrixWorld(); this.U.uRefA.value = 0;
    if (N.plano && E[6] && !md && al < 500) {                 // reflejo solo si hay agua cerca y a la vista
      if (this.cu % 6 === 1 || !this.agV) { let b = 460, h = null; const x = c.position.x, y = -c.position.z, d = c.getWorldDirection(new THREE.Vector3()); for (const t of this.t.values()) for (let i = 0, a = t.agua || []; i < a.length; i += 3) { const u = t.x * 1000 + a[i] - x, v = t.y * 1000 + a[i + 1] - y, l = Math.hypot(u, v); if (l < b && (l < 90 || u * d.x - v * d.z > 0)) { b = l; h = a[i + 2]; } } this.agH = h; this.agV = true; }
      if (this.agH != null && c.position.y > this.agH + .5) { this.esp ||= new Espejo(this.r, this.U); if (this.cu % 2 === 0 || !this.espOk) { const f = this.s.fog.density; this.esp.dibuja(this.s, c, this.agH); this.s.fog.density = f; this.espOk = true; } this.U.uRefA.value = 1; }
    }
    if (!E[9]) this.s.fog.density = 0;
    if (!post) { this.r.setRenderTarget(null); this.r.render(this.s, c); return; }
    const f = this.s.fog.density; this.s.fog.density = 0; this.post.dibuja(this.s, c, { ao: N.ssao && E[3] && !md && al < 900, bruma: E[9] && !md ? (this.niebla != null ? this.niebla : 5.2e-5) : 0, y0: this.valle ?? 520, bloom: E[10] && !md, rayos: N.rayos && E[9] && !md }); this.s.fog.density = f;
  }
}
export function dentro(c, x, y) { let d = false; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if ((c[i + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[i]) * (y - c[i + 1]) / (c[j + 1] - c[i + 1]) + c[i]) d = !d; return d; }
// une geometrías con color por vértice en una sola
export function une(L, suave) {
  const P = [], N = [], C = [], c = new THREE.Color(); for (const [g0, h] of L) { const g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; c.set(h); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const k = suave ? .72 + .28 * Math.min(1, Math.max(0, n.getY(i) * .5 + .5)) : 1; C.push(c.r * k, c.g * k, c.b * k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}

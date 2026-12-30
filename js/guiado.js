/* Santiago a Bordo · GeoIAN · recorridos patrimoniales automáticos y ambientación nocturna
   Autor: Ian Arias-Carrasco, ORCID 0009-0000-6518-7572. Desarrollado con asistencia de Claude (Anthropic). */
import { THREE, movil } from './mundo.js';
import { Senda } from './ruta.js';

export const RECORRIDOS = [
  { id: 'casco', n: 'Casco histórico', t: 'De la Plaza de Armas a La Moneda', p: ['armas', 'catedral', 'mhn', 'correo', 'casacolorada', 'precolombino', 'congreso', 'moneda'] },
  { id: 'barrios', n: 'Barrios patrimoniales', t: 'París-Londres, Lastarria, Brasil, Yungay y Concha y Toro', p: ['parislondres', 'gam', 'bellasartes', 'brasil', 'yungay', 'conchaytoro', 'cousino'] },
  { id: 'museos', n: 'Museos y memoria', t: 'Arte, historia, ciencia y derechos humanos', p: ['bellasartes', 'mhn', 'precolombino', 'memoria', 'mnhn', 'chascona'] },
  { id: 'templos', n: 'Templos', t: 'De la Catedral al Templo Bahá’í', p: ['catedral', 'sanfrancisco', 'lourdes', 'votivo', 'bahai'] },
  { id: 'naturaleza', n: 'Cerros y parques', t: 'Del Santa Lucía a la cordillera', p: ['santalucia', 'virgen', 'forestal', 'quintanormal', 'bicentenario', 'yeso'] },
  { id: 'pueblos', n: 'Pueblos de la región', t: 'Tradición y oficios fuera del centro', p: ['sanbernardo', 'conchatoro', 'sanjose', 'talagante', 'pomaire', 'melipilla'] }];

const N_FAR = 20, $ = s => document.querySelector(s), ang = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Guiado {
  constructor(c) {
    Object.assign(this, c); this.on = false; this.noche = false; this.luces = []; this.nv = 0;
    const W = this.W, g = new THREE.Group(); g.visible = false; W.s.add(g); this.g = g;
    const poste = new THREE.CylinderGeometry(.07, .11, 3.6, 6).translate(0, 1.8, 0), caja = new THREE.CylinderGeometry(.27, .17, .5, 6).translate(0, 3.85, 0);
    this.iP = new THREE.InstancedMesh(poste, new THREE.MeshLambertMaterial({ color: 0x15191f }), 90); this.iC = new THREE.InstancedMesh(caja, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, 1.15) }), 90);
    const d = document.createElement('canvas'); d.width = d.height = 64; const x = d.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,150,.95)'); r.addColorStop(.18, 'rgba(255,170,80,.38)'); r.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.halo = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(d), size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    for (const m of [this.iP, this.iC, this.halo]) { m.frustumCulled = false; m.renderOrder = 4; g.add(m); }
  }
  // ---------------- elegir
  elige() {
    const { esc } = this, d = this.dlg(`<h2>Recorridos patrimoniales</h2><p>Se recorren solos, con relato. Puedes pausar, saltar paradas o cambiar la vista.</p>${RECORRIDOS.map(r => `<p style="margin-top:14px"><b>${esc(r.n)}</b><br><span class="nota">${esc(r.t)} · ${this.paradas(r).length} paradas</span></p><div class="fila"><button class="bt" data-r="${r.id}" data-v="aire">Ver desde el aire</button><button class="bt s" data-r="${r.id}" data-v="pie">Ir por la calle</button></div>`).join('')}<div class="fila com"><button class="bt" id="rTodos">Ver todos seguidos</button></div><p class="fte">Recorridos propios de este juego, no oficiales. El adoquín mojado, los faroles y la niebla son ambientación: no describen el pavimento ni el alumbrado reales.</p>`);
    d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { d.close(); this.empieza(b.dataset.r, b.dataset.v); }); d.querySelector('#rTodos').onclick = () => { d.close(); this.empieza(RECORRIDOS[0].id, 'aire', true); };
  }
  paradas(r) { return r.p.map(id => this.app.hitos.find(h => h.id === id)).filter(Boolean); }
  empieza(id, vista = 'aire', ciclo = false) {
    const r = RECORRIDOS.find(q => q.id === id) || RECORRIDOS[0]; if (this.on) this.salir(false);
    if (vista === 'pie' && !this.app.red?.n) { this.aviso('Las calles aún se están cargando. Partimos desde el aire.'); vista = 'aire'; }
    this.interno = true; this.entra(vista === 'pie' ? 'caminar' : 'volar'); this.interno = false;
    this.h0 ??= this.app.hora; Object.assign(this, { on: true, r, H: this.paradas(r), vista, ciclo, pausa: false, x: this.x || 1 }); document.body.classList.add('guia'); document.body.classList.toggle('guia-pie', vista === 'pie'); this.tarjeta(); this.barra(); this.ambiente(); this.va(0);
  }
  salir(avisa = true) {
    if (!this.on) return; this.on = false; document.body.classList.remove('guia', 'guia-pie'); $('#tourbar').hidden = true; speechSynthesis?.cancel();
    this.ponNoche(false); this.W.U.uCi.value = 0; this.W.talla(); if (avisa) this.aviso('Recorrido terminado. Ahora exploras a tu ritmo.');
  }
  barra() {
    const b = $('#tourbar'); b.hidden = false; b.innerHTML = `<div class="t"><b id="rN"></b><span id="rS"></span></div><p id="rT"></p><div class="lin"><i></i></div><div class="fila"><button class="bt s" id="rA" aria-label="Parada anterior">‹</button><button class="bt" id="rP">Pausar</button><button class="bt s" id="rD" aria-label="Parada siguiente">›</button><button class="bt s" id="rV"></button><button class="bt s" id="rL">Noche con faroles</button><button class="bt s" id="rX">Velocidad ×1</button><button class="bt s" id="rF">Ficha</button><button class="bt s" id="rQ">Salir</button></div>`;
    $('#rA').onclick = () => this.va(this.i - 1); $('#rD').onclick = () => this.va(this.i + 1); $('#rQ').onclick = () => this.salir();
    $('#rP').onclick = () => { this.pausa = !this.pausa; $('#rP').textContent = this.pausa ? 'Seguir' : 'Pausar'; if (this.pausa) speechSynthesis?.cancel(); };
    $('#rV').textContent = this.vista === 'pie' ? 'Vista: calle' : 'Vista: aire'; $('#rV').onclick = () => { const i = this.i; this.empieza(this.r.id, this.vista === 'pie' ? 'aire' : 'pie', this.ciclo); this.va(i); };
    $('#rL').classList.toggle('on', this.noche); $('#rL').onclick = () => this.ponNoche(!this.noche);
    $('#rX').textContent = 'Velocidad ×' + this.x; $('#rX').onclick = () => { this.x = this.x === 4 ? 1 : this.x * 2; $('#rX').textContent = 'Velocidad ×' + this.x; };
    $('#rF').onclick = () => { this.pausa = true; $('#rP').textContent = 'Seguir'; this.ficha(this.H[this.i]); };
  }
  va(i) {
    if (i >= this.H.length) { if (this.ciclo) { const k = (RECORRIDOS.indexOf(this.r) + 1) % RECORRIDOS.length; return this.empieza(RECORRIDOS[k].id, this.vista, true); } return this.salir(); }
    i = Math.max(0, i); this.i = i; const h = this.H[i], J = this.app.J; this.tarjeta(); this.llego = false; this.t = 0; this.s = null; this.W.ult = '';
    const tx = this.texto(h); this.dura = Math.min(24, Math.max(9, tx.length / 17)); $('#rN').textContent = h.n; $('#rS').textContent = `${this.r.n} · ${i + 1} de ${this.H.length}`; $('#rT').textContent = tx.length <= 170 ? tx : tx.slice(0, 170).replace(/\s+\S*$/, '') + '…'; $('#tourbar .lin i').style.width = (i + 1) / this.H.length * 100 + '%';
    if (this.vista === 'pie') { const o = i ? this.H[i - 1] : { x: h.x - 190, y: h.y - 120 }, q = this.app.red.ruta(o.x, o.y, h.x, h.y); if (q && q.p.length >= 4) { this.s = new Senda(q.p); this.d = Math.max(0, this.s.l - 260); const [x, y] = this.s.en(this.d), [u, v] = this.s.en(this.d + 6); J.x = x; J.y = y; J.a = Math.atan2(v - y, u - x); } else { J.x = h.x - 25; J.y = h.y - 25; J.a = .8; } J.z = null; this.corte = true; this.az = J.a; }
    else { const R = h.v || Math.max(260, (h.h || 20) * 7); this.R = R; this.az = (i * 1.7) % 6.28; this.vuela(h.x, h.y, R, .42, this.az); }
    if (this.vista !== 'pie') this.relata();
  }
  relata() { const h = this.H[this.i]; this.habla(`${h.n}. ${this.tr(this.texto(h))}`); }
  // ---------------- cada cuadro. Devuelve true si mueve a la persona (vista de calle)
  paso(dt) {
    if (this.noche) this.faroles();
    if (this.on && ++this.nv % 15 === 1) this.encuadra();
    if (!this.on) return false; const app = this.app, J = app.J, W = this.W;
    if (this.vista !== 'pie') {
      if (app.modo !== 'volar') return false; if (this.pausa || W.anim) return false; this.t += dt; this.az += dt * .11; Object.assign(app.O, { az: this.az, d: this.R * (1 - Math.min(.16, this.t * .007)) });
    } else {
      let v = 0; const s = this.s;
      if (!this.pausa) { if (s && this.d < s.l - 2) { v = 5.5 * this.x; this.d = Math.min(s.l - 2, this.d + v * dt); const [x, y] = s.en(this.d), [u, w] = s.en(Math.min(s.l, this.d + 9)); if (u !== x || w !== y) J.a += ang(Math.atan2(w - y, u - x) - J.a) * Math.min(1, dt * 2.5); J.x = x + Math.sin(J.a) * 1.4; J.y = y - Math.cos(J.a) * 1.4; } else { if (!this.llego) { this.llego = true; this.t = 0; this.relata(); } this.t += dt; const h = this.H[this.i]; J.a += ang(Math.atan2(h.y - J.y, h.x - J.x) - J.a) * Math.min(1, dt * 1.2); } }
      J.v = v; J.cam = J.a;
    }
    if (!this.pausa && (this.vista !== 'pie' || this.llego) && this.t > this.dura / Math.min(2, this.x) && !(app.voz && speechSynthesis?.speaking && this.t < 45)) this.va(this.i + 1);
    return this.on && this.vista === 'pie';
  }
  // sube el centro de la imagen para que el panel no tape lo que se mira
  encuadra() { const w = innerWidth, h = innerHeight, b = $('#tourbar'); if (w > 760) this.W.cam.clearViewOffset(); else this.W.cam.setViewOffset(w, h, 0, Math.min(h * .24, b.offsetHeight / 2), w, h); }
  // cámara al hombro con un objetivo equivalente a 35 mm
  camara(dt) {
    const J = this.app.J, W = this.W, c = W.cam, vert = innerWidth < innerHeight, fov = vert ? 54.4 : 37.8; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    this.az = this.corte ? J.a : this.az + ang(J.a - this.az) * Math.min(1, dt * 3); const a = this.az, z = J.z ?? W.alt(J.x, J.y), D = 4.4, x = J.x - Math.cos(a) * D + Math.sin(a) * .6, y = J.y - Math.sin(a) * D - Math.cos(a) * .6, q = new THREE.Vector3(x, Math.max(z + 2.15, W.alt(x, y) + 1.2), -y);
    if (this.corte) c.position.copy(q); else c.position.lerp(q, Math.min(1, dt * 8)); this.corte = false;
    const mira = this.llego ? Math.min(14, this.t * 3) : 1.6; c.lookAt(J.x + Math.cos(a) * 14, z + mira, -(J.y + Math.sin(a) * 14));
  }
  // ---------------- ambientación
  ambiente() { this.W.U.uCi.value = this.W.U.uE.value[11] ? 1 : 0; this.ponNoche(this.vista === 'pie'); }
  ponNoche(on) {
    const W = this.W, antes = this.noche; this.noche = on; $('#rL')?.classList.toggle('on', on); this.g.visible = on; W.U.uMoj.value = on ? 1 : 0;
    if (on) { W.hora(21.6); this.ult = null; } else { W.niebla = undefined; W.valle = undefined; W.U.uLam.value.forEach(v => v.w = 0); if (antes) W.hora(this.app.hora); }
  }
  faroles() {
    const W = this.W, md = this.app.modo, c = md === 'volar' || md === 'mando' ? this.app.O : this.app.J, alto = md === 'volar' ? this.app.O.d : 0;
    this.g.visible = alto < 900; W.niebla = alto < 120 ? .0022 : undefined; W.valle = W.alt(c.x, c.y);
    if (!this.ult || Math.hypot(c.x - this.ult[0], c.y - this.ult[1]) > 25) this.planta(c.x, c.y);
    const cam = W.cam.position, L = this.luces; if (!L.length) return; L.sort((a, b) => (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 - (b.x - cam.x) ** 2 - (b.z - cam.z) ** 2);
    W.U.uLam.value.forEach((v, i) => L[i] ? v.set(L[i].x, L[i].y + 3.85, L[i].z, 1) : v.w = 0);
  }
  // un farol cada 24 m, alternando veredas, en las calles cercanas
  planta(x, y) {
    const W = this.W, L = [], hay = new Set(); let tes = 0;
    for (const t of W.t.values()) { if (!t.vias) continue; const ox = t.x * 1000, oy = t.y * 1000; if (Math.abs(ox + 500 - x) > 720 || Math.abs(oy + 500 - y) > 720) continue; tes++;
      for (const w of t.vias) { if (w.c < 1 || w.c > 6) continue; let resto = 8, lado = 1; for (let i = 0, p = w.p; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy) || 1; for (; resto < l; resto += 24) { const u = ox + p[i] + dx * resto / l - dy / l * lado * (w.w / 2 + .9), v = oy + p[i + 1] + dy * resto / l + dx / l * lado * (w.w / 2 + .9); lado = -lado; const d = Math.hypot(u - x, v - y), k = Math.round(u / 11) + ',' + Math.round(v / 11); if (d < 170 && !hay.has(k) && !W.edificio(u, v)) { hay.add(k); L.push({ d, x: u, y: W.alt(u, v), z: -v }); } } resto -= l; } } }
    if (!tes) return; L.sort((a, b) => a.d - b.d); const n = Math.min(movil ? 50 : 90, L.length); this.luces = L.slice(0, n); this.ult = [x, y];
    const M = new THREE.Matrix4(), P = new Float32Array(n * 3); this.luces.forEach((f, i) => { M.makeTranslation(f.x, f.y, f.z); this.iP.setMatrixAt(i, M); this.iC.setMatrixAt(i, M); P.set([f.x, f.y + 3.85, f.z], i * 3); });
    this.iP.count = this.iC.count = n; this.iP.instanceMatrix.needsUpdate = this.iC.instanceMatrix.needsUpdate = true; this.halo.geometry.setAttribute('position', new THREE.BufferAttribute(P, 3));
  }
}

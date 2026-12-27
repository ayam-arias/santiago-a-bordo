/* Santiago a Bordo · GeoIAN · misiones de sellos, memoria por comuna, ranking y opiniones.
   El ranking y las opiniones usan la base de Topoblox (funciones tb_*). Las opiniones se publican solo cuando el autor del juego las aprueba. */
const $ = s => document.querySelector(s);
const idioma = () => window.SABIdioma?.actual || 'es';
const barra = (t, n, de, extra = '') => `<div class="mis${n >= de ? ' ok' : ''}"><span>${t}</span><em>${n} de ${de}</em><u><i style="width:${de ? Math.min(100, n / de * 100) : 0}%"></i></u>${extra}</div>`;
export class Comunidad {
  constructor(c) { Object.assign(this, c); this.tab = 'misiones'; this.recarga(); this.PA.cu.resumen = () => this.resumen(); this.PA.cu.comunidad = this; }
  recarga() { this.vis = this.lee('comunas', {}); this.mia = this.lee('micomuna', ''); }
  resumen() { const S = this.app.sellos, mus = this.PA.H.filter(h => h.mu); return { p_comuna: this.mia || null, p_sellos: this.PA.H.filter(h => S.has(h.id)).length, p_museos: mus.filter(h => S.has(h.id)).length, p_noche: Object.keys(this.PA.noche).length }; }
  // la partida recuerda por qué comunas pasaste conduciendo, caminando o en bus
  paso() {
    const { app } = this; if (!['conducir', 'caminar', 'tour'].includes(app.modo)) return; const c = this.comunaEn(app.J.x, app.J.y); if (!c || c.n === this.ult) return; this.ult = c.n; const v = this.vis[c.n]; const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
    this.vis[c.n] = { d: v?.d || hoy, n: (v?.n || 0) + 1 }; this.graba('comunas', this.vis); this.PA.cu.pronto(); if (!v) this.aviso(`Nueva comuna en tu memoria: ${c.n}`, 3000);
  }
  porComuna() { const S = this.app.sellos, T = {}; for (const h of this.PA.H) { const c = h.com ??= this.comunaEn(h.x, h.y)?.n || ''; if (!c) continue; const q = T[c] ||= { t: 0, n: 0, h: [] }; q.t++; if (S.has(h.id)) q.n++; else q.h.push(h); } return T; }
  abre(tab = this.tab) {
    this.tab = tab; const d = this.dlg(`<h2>Comunidad</h2><div class="fila chips">${[['misiones', 'Misiones'], ['comuna', 'Mi comuna'], ['ranking', 'Ranking'], ['opiniones', 'Opiniones']].map(([k, t]) => `<button class="bt s ${k === tab ? 'on' : ''}" data-t="${k}">${t}</button>`).join('')}</div><div id="com"></div>`);
    d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => this.abre(b.dataset.t)); this['v_' + tab](d.querySelector('#com'), d);
  }
  v_misiones(e, d) {
    const { app, esc } = this, H = this.PA.H, S = app.sellos, hay = L => L.filter(h => S.has(h.id)).length, cats = [...new Set(H.map(h => h.k))], vistas = Object.keys(this.vis).length;
    e.innerHTML = `<p>La misión principal es completar el pasaporte patrimonial. Acércate a cada lugar para ganar su sello.</p>${barra('<b>Completar todos los sellos patrimoniales</b>', hay(H), H.length)}<h3>Misiones por tema</h3>${cats.map(k => { const L = H.filter(h => h.k === k); return barra(esc(k), hay(L), L.length, hay(L) < L.length ? `<button class="lk" data-k="${esc(k)}">Ir al más cercano</button>` : ''); }).join('')}<h3>Otras misiones</h3>${barra('Noche de los museos: sellos dorados', Object.keys(this.PA.noche).length, H.filter(h => h.mu).length)}${barra('Conocer las 52 comunas', vistas, 52)}`;
    e.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const J = app.modo === 'volar' || app.modo === 'portada' ? app.O : app.J, h = H.filter(h => h.k === b.dataset.k && !S.has(h.id)).sort((a, c) => Math.hypot(a.x - J.x, a.y - J.y) - Math.hypot(c.x - J.x, c.y - J.y))[0]; d.close(); if (h) this.ir(h); });
  }
  v_comuna(e, d) {
    const { esc } = this, T = this.porComuna(), L = this.comunas.map(c => c.n).sort((a, b) => a.localeCompare(b, 'es')), m = this.mia, q = T[m], v = this.vis[m], rec = Object.entries(this.vis).sort((a, b) => b[1].n - a[1].n);
    e.innerHTML = `<label class="c">¿Cuál es tu comuna?<select id="mcm"><option value="">Sin elegir</option>${L.map(n => `<option data-no ${n === m ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><p class="nota">Es opcional. Sirve para tu memoria de juego y para sumar al ranking por comunas. No se pide dirección.</p>${m ? `<div class="kp"><div><b>${v ? v.n : 0}</b><span>veces que pasaste por tu comuna</span></div><div><b>${q ? `${q.n}/${q.t}` : '0'}</b><span>sellos de tu comuna</span></div></div><div class="fila"><button class="bt" id="mir">Recorrer mi comuna</button></div>${q?.h.length ? `<h3>Te faltan aquí</h3><ul>${q.h.map(h => `<li><button class="lk" data-h="${h.id}" data-no>${esc(h.n)}</button></li>`).join('')}</ul>` : q ? '<p>Ya tienes todos los sellos de tu comuna.</p>' : '<p>Esta comuna todavía no tiene sellos. ¿Falta un lugar? Cuéntalo en Opiniones.</p>'}` : ''}<h3>Tu memoria de comunas</h3>${rec.length ? rec.map(([n, x]) => `<div class="mis"><span data-no>${esc(n)}</span><em>${T[n] ? `${T[n].n}/${T[n].t} sellos` : 'sin sellos'}</em><small>Primera visita: ${x.d.split('-').reverse().join('-')} · ${x.n} pasadas</small></div>`).join('') : '<p>Todavía no has recorrido ninguna comuna. Sal a conducir o a caminar.</p>'}`;
    e.querySelector('#mcm').onchange = x => { this.mia = x.target.value; this.graba('micomuna', this.mia); this.PA.cu.pronto(); this.abre('comuna'); }; const i = e.querySelector('#mir'); if (i) i.onclick = () => { const c = this.comunas.find(c => c.n === m), p = c.mun || c.c; d.close(); this.ir({ x: p[0], y: p[1], n: m }, true); }; e.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { d.close(); this.ir(this.PA.H.find(h => h.id === b.dataset.h)); });
  }
  async v_ranking(e) {
    const { esc } = this, cu = this.PA.cu, tot = this.PA.H.length; e.innerHTML = '<p>Cargando…</p>';
    try {
      if (cu.s) await cu.sincroniza(); const [R, C] = await Promise.all([cu.rpc('tb_santiago_ranking', { p_limite: 30 }), cu.rpc('tb_santiago_comunas', {})]); if (!e.isConnected) return;
      e.innerHTML = `${cu.s ? '' : '<p class="nota">Para aparecer en el ranking, crea una cuenta con apodo y PIN desde el pasaporte.</p>'}<h3>Jugadores con más sellos</h3>${R?.length ? `<table class="rk"><thead><tr><th>#</th><th>Apodo</th><th>Sellos</th><th>Museos</th><th>Noche</th></tr></thead><tbody>${R.map(r => `<tr${cu.s?.apodo === r.apodo ? ' class="yo"' : ''}><td>${r.puesto}</td><td data-no>${esc(r.apodo)}</td><td>${r.sellos} de ${tot}</td><td>${r.museos}</td><td>${r.noche}</td></tr>`).join('')}</tbody></table>` : '<p>Todavía no hay jugadores en el ranking. Puedes ser el primero.</p>'}<h3>Comunas</h3>${C?.length ? `<table class="rk"><thead><tr><th>Comuna</th><th>Jugadores</th><th>Sellos</th></tr></thead><tbody>${C.map(r => `<tr><td data-no>${esc(r.comuna)}</td><td>${r.jugadores}</td><td>${r.sellos}</td></tr>`).join('')}</tbody></table>` : '<p>Una comuna aparece cuando reúne al menos 3 jugadores.</p>'}<p class="fte">Los avances los informa cada navegador: es un juego, no una certificación.</p>`;
    } catch (x) { e.innerHTML = `<p>${esc(x.message)}</p>`; }
  }
  v_opiniones(e) {
    const { esc } = this, cu = this.PA.cu;
    e.innerHTML = `<form id="op" class="cta"><label>¿Qué te pareció? ¿Qué mejorarías?<textarea name="m" rows="4" maxlength="1000" required></textarea></label><label>Nombre o apodo (opcional)<input name="n" maxlength="40"></label><button class="bt">Enviar opinión</button><span class="msg" role="status"></span><small>No escribas datos personales. Tu mensaje aparecerá aquí cuando sea revisado.</small></form><h3>Lo que dicen</h3><div id="ops"><p>Cargando…</p></div>`;
    const f = e.querySelector('form'); if (cu.s) f.n.value = cu.s.apodo; const ms = t => e.querySelector('.msg').textContent = t;
    f.onsubmit = async q => { q.preventDefault(); const m = f.m.value.trim(); if (m.length < 3) return ms('Escribe al menos 3 caracteres.'); const b = f.querySelector('button'); b.disabled = true; ms('Enviando…'); try { await cu.rpc('tb_comentar', { p_tipo: 'santiago', p_mensaje: m, p_nombre: f.n.value.trim() || null, p_correo: null, p_telefono: null, p_idioma: idioma() }); f.m.value = ''; ms('Gracias. Tu opinión quedó enviada.'); } catch (x) { ms(x.message); } b.disabled = false; };
    cu.rpc('tb_santiago_opiniones', { p_limite: 30 }).then(L => { const o = e.querySelector('#ops'); o.innerHTML = L?.length ? L.map(c => `<blockquote data-no><p>${esc(c.mensaje)}</p><small>${esc(c.nombre || 'Anónimo')} · ${esc(String(c.fecha).slice(0, 10).split('-').reverse().join('-'))}</small></blockquote>`).join('') : '<p>Todavía no hay opiniones publicadas.</p>'; }).catch(x => { const o = e.querySelector('#ops'); if (o) o.innerHTML = `<p>${esc(x.message)}</p>`; });
  }
}

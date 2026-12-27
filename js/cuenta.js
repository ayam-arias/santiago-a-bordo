/* Santiago a Bordo · GeoIAN · cuenta de jugador: la misma de Topoblox (apodo + PIN).
   Usa las funciones tb_* ya existentes en Supabase. La partida guarda claves "geoian.*"; aquí solo se tocan las "geoian.santiago.*".
   La clave de abajo es pública por diseño: las tablas tienen seguridad por filas y el navegador solo puede llamar funciones. */
const URLB = 'https://ailalgbdhenbyfppxzmu.supabase.co/rest/v1/rpc/', KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpbGFsZ2JkaGVuYnlmcHB4em11Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MDM3MjEsImV4cCI6MjExMjQ3OTcyMX0.MRcgENVI14es0ibaHZoawQgfbINm9FLNR4adNPNZF5I';
const KS = 'topoblox.sesion', P = 'geoian.santiago.', NUBE = ['sellos', 'puntos', 'noche', 'fechas', 'comunas', 'micomuna'];
export const CURSOS = ['TPO101 · AIEP', 'TPO103 · AIEP', 'TPO303 · AIEP', 'CTI00335 · Santo Tomás', 'IPLACEX', 'Otro'];
const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, pon = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
export class Cuenta {
  constructor(alCambiar) { this.s = lee(KS); this.cb = alCambiar; this.estado = this.s ? 'pendiente' : 'local'; }
  async rpc(f, a) {
    let r, j = null; try { r = await fetch(URLB + f, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify(a) }); } catch { throw new Error('No hay conexión. Tu avance sigue guardado en este navegador.'); }
    const t = await r.text(); try { j = t ? JSON.parse(t) : null; } catch { /* respuesta sin JSON */ } if (!r.ok) { const m = j?.message || `Error de conexión (${r.status})`; if (/Sesión expirada/.test(m)) { this.s = null; try { localStorage.removeItem(KS); } catch { /* */ } this.estado = 'local'; this.cb?.(); } throw new Error(m); } return j;
  }
  async entra(ap, pin, nuevo, curso) {
    ap = ap.trim(); if (ap.length < 3) throw new Error('Escribe un apodo de al menos 3 caracteres.'); if (!/^\d{4,6}$/.test(pin)) throw new Error('El PIN debe tener entre 4 y 6 números.');
    const r = nuevo ? await this.rpc('tb_registrar', { p_apodo: ap, p_pin: pin, p_curso: curso || null }) : await this.rpc('tb_ingresar', { p_apodo: ap, p_pin: pin }); this.s = { token: r.token, apodo: r.apodo, curso: r.curso || null }; pon(KS, this.s); await this.sincroniza();
  }
  async sale() { const s = this.s; try { await this.sincroniza(); for (const k of [...NUBE, 'de']) localStorage.removeItem(P + k); } catch { /* sin conexión: el avance queda aquí, a nombre de su dueño */ } try { await this.rpc('tb_salir', { p_token: s.token }); } catch { /* la sesión vence sola */ } this.s = null; try { localStorage.removeItem(KS); } catch { /* */ } this.estado = 'local'; this.cb?.(); }
  // en un computador compartido, el avance de una persona no debe mezclarse con el de otra
  dueno() {
    const d = lee(P + 'de'), yo = this.s.apodo; if (d && d !== yo) { const o = {}; for (const k of NUBE) { o[k] = lee(P + k); try { localStorage.removeItem(P + k); } catch { /* */ } } pon('santiago.respaldo.' + d, o); }
    const r = lee('santiago.respaldo.' + yo); if (r) { for (const k of NUBE) if (r[k] != null) pon(P + k, Cuenta.une(k, r[k], lee(P + k))); try { localStorage.removeItem('santiago.respaldo.' + yo); } catch { /* */ } } pon(P + 'de', yo);
  }
  // une lo de la nube con lo de este equipo: nunca se pierde un sello
  static une(k, a, b) { if (k === 'micomuna') return b || a || '';
    if (k === 'comunas') { const o = { ...(a || {}) }; for (const c in b || {}) o[c] = o[c] ? { d: o[c].d < b[c].d ? o[c].d : b[c].d, n: Math.max(o[c].n, b[c].n) } : b[c]; return o; }
    if (k === 'sellos') return [...new Set([...(a || []), ...(b || [])])]; if (k === 'puntos') return Math.max(+a || 0, +b || 0); return { ...(a || {}), ...(b || {}) }; }
  async sincroniza(borra) {
    if (!this.s) return; if (this.curso) { this.otra = true; return this.curso; } this.dueno(); this.curso = (async () => {
      const r = await this.rpc('tb_cargar_partida', { p_token: this.s.token }), est = r?.estado && typeof r.estado === 'object' ? r.estado : {}, ls = est.ls && typeof est.ls === 'object' ? est.ls : {}; let igual = true;
      for (const k of NUBE) { const c = P + k, n = (() => { try { return JSON.parse(ls[c]); } catch { return null; } })(), l = lee(c); if (borra) { if (c in ls) { delete ls[c]; igual = false; } continue; } if (n == null && l == null) continue; const u = Cuenta.une(k, n, l), t = JSON.stringify(u); pon(c, u); if (ls[c] !== t) { ls[c] = t; igual = false; } }
      if (!igual) await this.rpc('tb_guardar_partida', { p_token: this.s.token, p_estado: { ...est, v: est.v || 1, ls, guardado: new Date().toISOString() } }); this.estado = 'nube'; this.cb?.();
      // ranking de Santiago: si falla, la partida ya quedó guardada
      try { if (borra) await this.rpc('tb_santiago_borrar', { p_token: this.s.token }); else if (this.resumen) { this.comunidad?.recarga(); await this.rpc('tb_santiago_publicar', { p_token: this.s.token, ...this.resumen() }); } } catch { /* se reintenta en el próximo guardado */ }
    })().finally(() => { this.curso = null; if (this.otra) { this.otra = false; this.pronto(); } }); return this.curso;
  }
  pronto() { if (!this.s) return; clearTimeout(this.t); this.t = setTimeout(() => this.sincroniza().catch(() => { this.estado = 'pendiente'; }), 2500); }
}

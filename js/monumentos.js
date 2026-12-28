/* Santiago a Bordo · GeoIAN · Monumentos Nacionales: capa oficial, lista por comuna, visitas y rutas para llevar.
   Fuente: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0, datos al 25-07-2024).
   Los sitios de memoria se muestran con respeto: no suman al contador ni suenan como premio. */
import { xy, lonlat, descarga } from './rutas.js';
const CRED = 'Monumentos: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0), datos al 25-07-2024. El punto representa el área protegida: confirme accesos.';

export class Monumentos {
  constructor(o) { this.o = o; this.L = []; this.v = new Set(o.lee('monumentos', [])); }
  async carga(j, o) {
    const punto = e => { const [x, y] = xy(e.lon, e.lat); return { ...e, x, y, t: [e.k, e.d].filter(Boolean).join('. ') }; };
    this.L = j.m.map(punto); this.of = {}; this.inm = o?.capas.inmaterial || []; this.fOf = o?.consultado;
    for (const k of ['museos', 'bibliotecas', 'archivos']) this.of[k] = (o?.capas[k] || []).map(e => punto(k === 'bibliotecas' && !/bibli|centro/i.test(e.n) ? { ...e, n: `Biblioteca ${e.n}` } : e));
  }
  total() { return this.L.filter(e => !e.mem).length; }
  visitados() { return this.L.filter(e => !e.mem && this.v.has(e.n)).length; }

  paso(x, y) {                                                                  // aviso al pasar a menos de 70 m
    for (const e of this.L) {
      if (this.v.has(e.n) || Math.hypot(e.x - x, e.y - y) > 70) continue;
      this.v.add(e.n); this.o.graba('monumentos', [...this.v]);
      if (e.mem) this.o.aviso(`Sitio de memoria: ${e.n}`, 4200);
      else { this.o.aviso(`Monumento Nacional: ${e.n}`, 3600); this.o.son.tono([523, 784], .5, 'sine', .05); }
      return;
    }
  }

  abre(comuna) {
    const { dlg, esc, ir } = this.o;
    const CAPAS = [['monumentos', 'Monumentos Nacionales'], ['museos', 'Museos'], ['bibliotecas', 'Bibliotecas'], ['archivos', 'Archivos'], ['inmaterial', 'Patrimonio inmaterial']];
    const C = [...new Set([...this.L, ...Object.values(this.of).flat()].map(e => e.c).concat(this.inm.flatMap(e => e.c)))].sort((a, b) => a.localeCompare(b, 'es'));
    const d = dlg(`<h2>Patrimonio oficial</h2><label class="c">Capa<select id="mT">${CAPAS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><label class="c">Comuna<select id="mC"><option value="">Todas las comunas</option>${C.map(c => `<option data-no value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><p class="nota" id="mN"></p><div class="fila"><button class="bt s" id="mK">Descargar KML</button></div><div id="mL"></div><p class="fte" id="mF"></p>`);
    const t = d.querySelector('#mT'), s = d.querySelector('#mC'), R = d.querySelector('#mL'), K = d.querySelector('#mK'); if (C.includes(comuna)) s.value = comuna;
    let F = [];
    const pinta = () => {
      const m = t.value === 'monumentos', inm = t.value === 'inmaterial';
      d.querySelector('#mN').textContent = m ? `Visitados: ${this.visitados()} de ${this.total()}. Acércate en el juego para sumar; los sitios de memoria no cuentan como puntaje.` : inm ? 'Tradiciones vivas registradas en cada comuna. No tienen un punto único en el mapa.' : '';
      d.querySelector('#mF').textContent = m ? 'Fuente: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0), datos al 25-07-2024. El punto representa el área protegida: confirma accesos y horarios antes de ir.' : `Fuente: IDE Patrimonio, Servicio Nacional del Patrimonio Cultural, consultado el ${this.fOf}. Confirma accesos y horarios antes de ir.`;
      K.hidden = inm;
      if (inm) { R.innerHTML = this.inm.filter(e => !s.value || e.c.includes(s.value)).map(e => `<details class="rt"><summary><b data-no>${esc(e.n)}</b></summary><p class="nota" data-no>${esc(e.c.join(', '))}</p></details>`).join('') || '<p class="nota">No hay registros en esta comuna.</p>'; return; }
      F = (m ? this.L : this.of[t.value]).filter(e => !s.value || e.c === s.value);
      R.innerHTML = F.map((e, i) => `<details class="rt"><summary><b data-no>${esc(e.n)}</b><br><span class="nota">${esc(e.k)}</span> <span class="nota" data-no>· ${esc(e.c)}${m && this.v.has(e.n) && !e.mem ? ' · ✓' : ''}</span></summary>${e.d ? `<p class="nota" data-no>${esc(e.d)}</p>` : ''}<div class="fila"><button class="bt" data-i="${i}">Ver en el juego</button><a class="bt s" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${lonlat(e).reverse().join(',')}">Abrir en Google Maps</a>${/^https?:/.test(e.w || '') ? `<a class="bt s" target="_blank" rel="noopener" href="${esc(e.w)}">Sitio web</a>` : ''}</div></details>`).join('') || '<p class="nota">No hay registros en esta comuna.</p>';
      R.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const e = F[+b.dataset.i]; d.close(); ir(e.x, e.y, e.n); });
    };
    s.onchange = t.onchange = pinta; pinta();
    K.onclick = () => { const n = CAPAS.find(c => c[0] === t.value)[1]; descarga(`${n}-${s.value || 'region-metropolitana'}`, [{ n: s.value ? `${n}: ${s.value}` : n, p: F }], t.value === 'monumentos' ? CRED : `Fuente: IDE Patrimonio, Servicio Nacional del Patrimonio Cultural, consultado el ${this.fOf}.`); };
  }
}

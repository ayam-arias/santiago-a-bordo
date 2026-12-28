/* Santiago a Bordo · GeoIAN · Monumentos Nacionales: capa oficial, lista por comuna, visitas y rutas para llevar.
   Fuente: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0, datos al 25-07-2024).
   Los sitios de memoria se muestran con respeto: no suman al contador ni suenan como premio. */
import { xy, lonlat, descarga } from './rutas.js';
const CRED = 'Monumentos: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0), datos al 25-07-2024. El punto representa el área protegida: confirme accesos.';

export class Monumentos {
  constructor(o) { this.o = o; this.L = []; this.v = new Set(o.lee('monumentos', [])); }
  async carga(j) { this.L = j.m.map(e => { const [x, y] = xy(e.lon, e.lat); return { ...e, x, y, t: `${e.k}. ${e.d}` }; }); }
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
    const { dlg, esc, ir } = this.o, C = [...new Set(this.L.map(e => e.c))].sort((a, b) => a.localeCompare(b, 'es'));
    const d = dlg(`<h2>Monumentos Nacionales</h2><p class="nota">Visitados: ${this.visitados()} de ${this.total()}. Acércate en el juego para sumar; los sitios de memoria no cuentan como puntaje.</p><label class="c">Comuna<select id="mC"><option value="">Todas las comunas</option>${C.map(c => `<option data-no value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><div class="fila"><button class="bt s" id="mK">Descargar KML</button></div><div id="mL"></div><p class="fte">Fuente: Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0), datos al 25-07-2024. El punto representa el área protegida: confirma accesos y horarios antes de ir.</p>`);
    const s = d.querySelector('#mC'), R = d.querySelector('#mL'); if (C.includes(comuna)) s.value = comuna;
    let F = [];
    const pinta = () => {
      F = this.L.filter(e => !s.value || e.c === s.value);
      R.innerHTML = F.map((e, i) => `<details class="rt"><summary><b data-no>${esc(e.n)}</b><br><span class="nota">${esc(e.k)}</span> <span class="nota" data-no>· ${esc(e.c)}${this.v.has(e.n) && !e.mem ? ' · ✓' : ''}</span></summary><p class="nota" data-no>${esc(e.d)}</p><div class="fila"><button class="bt" data-i="${i}">Ver en el juego</button><a class="bt s" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${lonlat(e).reverse().join(',')}">Abrir en Google Maps</a></div></details>`).join('');
      R.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const e = F[+b.dataset.i]; d.close(); ir(e.x, e.y, e.n); });
    };
    s.onchange = pinta; pinta();
    d.querySelector('#mK').onclick = () => descarga('monumentos-' + (s.value || 'region-metropolitana'), [{ n: s.value ? `Monumentos de ${s.value}` : 'Monumentos Nacionales', p: F }], CRED);
  }
}

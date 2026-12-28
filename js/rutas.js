/* Santiago a Bordo · GeoIAN · rutas para llevar: enlaces de Google Maps y archivo KML (Google Earth y My Maps).
   Los lugares vienen de data/hitos.json y data/museos.json (OpenStreetMap, ODbL). */
const LAT0 = -33.4372, LON0 = -70.6506, R = 6378137, G = Math.PI / 180;      // misma proyección que scripts/pipeline.py
const K = Math.cos(LAT0 * G), Y0 = Math.log(Math.tan(Math.PI / 4 + LAT0 * G / 2));
export const lonlat = h => [+(LON0 + h.x / (R * K) / G).toFixed(6), +((2 * Math.atan(Math.exp(h.y / (R * K) + Y0)) - Math.PI / 2) / G).toFixed(6)];

export const CIRCUITOS = [['Plaza de Armas y casco histórico', 'A pie por el centro fundacional', [-20, -120], 700], ['Quinta Normal y Matucana', 'Ciencia, arte y memoria en el barrio Yungay', [-2800, -500], 750], ['Parque Forestal, Lastarria y Bellavista', 'Arte y casas museo junto al cerro San Cristóbal', [1150, 150], 1000], ['Barrio Brasil, República y Parque O\'Higgins', 'Palacios, música y paleontología', [-1300, -1700], 1500]];

function cercanos(L) {                                                          // orden de caminata: siempre el más cercano
  const q = [...L], r = q.splice(0, 1);
  while (q.length) { const u = r.at(-1); let k = 0; q.forEach((h, i) => { if (Math.hypot(h.x - u.x, h.y - u.y) < Math.hypot(q[k].x - u.x, q[k].y - u.y)) k = i; }); r.push(...q.splice(k, 1)); }
  return r;
}

export function rutas(tours, H) {
  const a = tours.map(t => { const p = t.p.map(id => H.find(h => h.id === id)).filter(Boolean); if (t.cir) p.push(p[0]); return { n: t.n, modo: 'driving', p }; });
  const b = CIRCUITOS.map(c => { const d = h => Math.hypot(h.x - c[2][0], h.y - c[2][1]); return { n: c[0], modo: 'walking', p: cercanos(H.filter(h => h.mu && !h.est && d(h) < c[3]).sort((x, y) => d(x) - d(y))) }; });
  return [...a, ...b].filter(r => r.p.length > 1);
}

// Google Maps admite 3 paradas intermedias en navegadores de celular: la ruta se entrega en tramos de 5 puntos.
export function tramos(r) {
  const out = [], ll = h => lonlat(h).reverse().join(',');
  for (let i = 0; i < r.p.length - 1; i += 4) {
    const s = r.p.slice(i, i + 5), q = new URLSearchParams({ api: 1, origin: ll(s[0]), destination: ll(s.at(-1)), travelmode: r.modo });
    if (s.length > 2) q.set('waypoints', s.slice(1, -1).map(ll).join('|'));
    out.push({ a: i + 1, b: i + s.length, url: `https://www.google.com/maps/dir/?${q}` });
  }
  return out;
}

export const xy = (lon, lat) => [(lon - LON0) * G * R * K, (Math.log(Math.tan(Math.PI / 4 + lat * G / 2)) - Y0) * R * K];

const x = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
export function kml(L, cred = 'Datos: © colaboradores de OpenStreetMap (ODbL). Recorridos educativos, no oficiales: confirme accesos y horarios.') {
  const punto = (h, i) => `<Placemark><name>${i + 1}. ${x(h.n)}</name>${h.t ? `<description>${x(h.t)}</description>` : ''}<Point><coordinates>${lonlat(h).join(',')},0</coordinates></Point></Placemark>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(L.length === 1 ? L[0].n : 'Rutas de Santiago a Bordo')}</name>
<description>Santiago a Bordo, by GeoIAN. ${x(cred)}</description>
${L.map(r => `<Folder><name>${x(r.n)}</name>${(r.modo === 'driving' && r.p[0] === r.p.at(-1) ? r.p.slice(0, -1) : r.p).map(punto).join('\n')}</Folder>`).join('\n')}
</Document></kml>`;
}

export function descarga(nombre, L, cred) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([kml(L, cred)], { type: 'application/vnd.google-earth.kml+xml' }));
  a.href = u; a.download = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.kml';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}

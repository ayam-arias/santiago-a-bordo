"""Santiago a Bordo · GeoIAN · museos, bibliotecas, archivos y patrimonio inmaterial desde la IDE Patrimonio.
Fuente: Servicio Nacional del Patrimonio Cultural. Solo nombre, lugar, tipo y sitio web: nunca personas, correos ni teléfonos."""
import datetime, json, math, re, requests

B = 'https://idepat.patrimoniocultural.gob.cl/server/rest/services/Geodatabase_corporativa'
CAPAS = {'museos': 'Museos', 'inmaterial': 'Elementos_de_Patrimonio_Cultural_Inmaterial', 'bibliotecas': 'Bibliotecas', 'archivos': 'Archivos', 'mundial': 'Puntos_Sitios_de_Patrimonio_Mundial'}
SI = re.compile(r'recinto|nombre|nom_elemen|elemento|comuna|direcci|tipo|categor|[aá]mbito|web|url|p[aá]gina|enlace', re.I)
NO = re.compile(r'correo|mail|fono|tel[eé]f|encargad|director|contacto|rut|responsable|cultor|persona|usuario|user|creator|editor', re.I)
R, LAT0, LON0 = 6378137, -33.4372, -70.6506
K = math.cos(math.radians(LAT0)); Y0 = math.log(math.tan(math.pi / 4 + math.radians(LAT0) / 2))
comunas = json.load(open('data/comunas.json', encoding='utf-8'))['comunas']

def dentro(p, x, y):
    s, j = False, len(p) - 2
    for i in range(0, len(p), 2):
        if (p[i + 1] > y) != (p[j + 1] > y) and x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]: s = not s
        j = i
    return s

def comuna(lon, lat):
    x = math.radians(lon - LON0) * R * K; y = (math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) - Y0) * R * K
    return next((c['n'] for c in comunas if any(dentro(p, x, y) for p in c['p'])), None)

salida = {}
for clave, capa in CAPAS.items():
    r = requests.get(f'{B}/{capa}/FeatureServer/0/query', timeout=60, headers={'User-Agent': 'santiago-a-bordo (GeoIAN)'},
                     params={'where': '1=1', 'outFields': '*', 'outSR': 4326, 'f': 'geojson', 'geometry': '-71.75,-34.35,-69.75,-32.9', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326})
    r.raise_for_status(); F = r.json()['features']
    campos = [k for k in (F[0]['properties'] if F else {}) if SI.search(k) and not NO.search(k)]
    print(capa, len(F), '| campos:', list(F[0]['properties']) if F else [])
    L = []
    for f in F:
        if not f.get('geometry'): continue
        if f['geometry']['type'] != 'Point':                                     # áreas (patrimonio inmaterial): se listan por comuna, sin punto
            if 'Metropolitana' in str(f['properties'].get('region')): L.append({k: ' '.join(str(f['properties'][k]).split()) for k in campos if f['properties'][k]})
            continue
        lon, lat = f['geometry']['coordinates'][:2]; c = comuna(lon, lat)
        if c: L.append(dict(lon=round(lon, 6), lat=round(lat, 6), c=c, p={k: ' '.join(str(f['properties'][k]).split()) for k in campos if f['properties'][k] not in (None, '', ' ')}))
    print('  en la RM:', len(L), L[:2]); salida[clave] = L
def ficha(e):
    p = e['p']; calle = ' '.join(x for x in (p.get('nombre_via'), p.get('num_via')) if x)
    web = next((p[k] for k in ('web', 'web_rmc') if str(p.get(k, '')).startswith('http')), '')
    return dict(n=p.get('nombre') or p.get('recinto') or p.get('tipo_recin', ''), k=p.get('tipo_inst') or p.get('tipo_recin') or p.get('categoria', ''),
                c=e['c'], d=p.get('direccion') or calle, w=web, lon=e['lon'], lat=e['lat'])

for clave in ('museos', 'bibliotecas', 'archivos'):
    salida[clave] = sorted((ficha(e) for e in salida[clave]), key=lambda e: (e['c'], e['n']))
    print(clave, len(salida[clave]), [e['n'] for e in salida[clave]])
inm = {}
for e in salida['inmaterial']: inm.setdefault(e.get('nom_elemen', ''), set()).add(e.get('comuna', ''))
salida['inmaterial'] = [dict(n=n, c=sorted(c)) for n, c in sorted(inm.items()) if n]
salida.pop('mundial')
json.dump(dict(fuente='IDE Patrimonio, Servicio Nacional del Patrimonio Cultural', url=B, consultado=str(datetime.date.today()), capas=salida),
          open('data/patrimonio_oficial.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

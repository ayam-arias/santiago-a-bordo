"""Sondea la IDE Patrimonio y datos.gob.cl: capas, créditos, licencias y registros dentro de la RM."""
import re, requests
from concurrent.futures import ThreadPoolExecutor
H = {'User-Agent': 'santiago-a-bordo (GeoIAN)'}
def pide(u, p=None):
    r = requests.get(u, params=p, timeout=20, headers=H); r.raise_for_status(); return r.json()
RM = dict(geometry='-71.75,-34.35,-69.75,-32.9', geometryType='esriGeometryEnvelope', inSR=4326, spatialRel='esriSpatialRelIntersects')
B = 'https://idepat.patrimoniocultural.gob.cl/server/rest/services'
try:
    raiz = pide(B, {'f': 'json'}); servicios = raiz.get('services', [])
    for c in raiz.get('folders', []):
        try: servicios += pide(f'{B}/{c}', {'f': 'json'}).get('services', [])
        except Exception as e: print('carpeta', c, str(e)[:80])
    CLAVE = re.compile(r'patrimon|monument|museo|memoria|turis|ruta|bibliot|archivo|cultur|inmaterial', re.I)
    print('servicios:', len(servicios), flush=True)
    for s in servicios: print('  ', s['name'], s['type'])
    def mira(s):
        u = f"{B}/{s['name']}/{s['type']}"; t = []
        try:
            j = pide(u, {'f': 'json'}); t.append(f"\n## {s['name']} {s['type']} | {(j.get('copyrightText') or '')[:120]}")
            for c in j.get('layers', [])[:8]:
                try:
                    n = pide(f"{u}/{c['id']}/query", {'where': '1=1', 'returnCountOnly': 'true', 'f': 'json', **RM}).get('count')
                    t.append(f"  {c['id']} {c['name']} | RM: {n}")
                except Exception as e: t.append(f"  {c['id']} {c['name']} {str(e)[:80]}")
        except Exception as e: t.append(f"## {s['name']} {str(e)[:100]}")
        return '\n'.join(t)
    elegidos = [s for s in servicios if s['type'] == 'FeatureServer' and CLAVE.search(s['name'])][:40]
    with ThreadPoolExecutor(8) as ex:
        for t in ex.map(mira, elegidos): print(t, flush=True)
except Exception as e: print('IDE ERROR', str(e)[:200])
for q in ['turismo metropolitana', 'patrimonio metropolitana', 'museos', 'atractivos turisticos', 'rutas patrimoniales', 'ferias libres', 'Gobierno Regional Metropolitano cultura']:
    try:
        print('\n## datos.gob.cl:', q)
        for d in pide('https://datos.gob.cl/api/3/action/package_search', {'q': q, 'rows': 12})['result']['results']:
            print('  ', d['title'][:90], '|', (d.get('organization') or {}).get('title', ''), '|', d.get('license_title'), '|', ' '.join(sorted({r.get('format', '') for r in d['resources']})), '|', d['name'])
    except Exception as e: print('  ERROR', str(e)[:150])

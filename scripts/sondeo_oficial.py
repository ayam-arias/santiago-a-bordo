"""Sondea servicios geográficos oficiales y anota capas, licencias y cantidad de registros en la RM."""
import json, requests
BASES = ['https://arcgis.mma.gob.cl/server/rest/services/DPS-LBP/Patrimonio_Cultural/MapServer',
         'https://ide.patrimoniocultural.gob.cl/server/rest/services', 'https://ide.patrimoniocultural.gob.cl/arcgis/rest/services',
         'https://services1.arcgis.com/PRbPsCbRWXrN5OXD/ArcGIS/rest/services/Monumentos_Chile/FeatureServer',
         'https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services']
HUBS = ['https://www.arcgis.com/sharing/rest/search?f=json&num=40&q=' + q for q in
        ['IDE+Patrimonio+Chile', 'Gobierno+Regional+Metropolitano+Santiago+turismo', 'Gobierno+Regional+Metropolitano+patrimonio',
         'SERNATUR+atractivos+turisticos', 'rutas+patrimoniales+Bienes+Nacionales', 'museos+Chile+Patrimonio+Cultural']]
def pide(u, p=None):
    r = requests.get(u, params=p, timeout=60, headers={'User-Agent': 'santiago-a-bordo (GeoIAN)'}); r.raise_for_status(); return r.json()
for u in BASES:
    try:
        j = pide(u, {'f': 'json'})
        print('\n##', u, '| crédito:', j.get('copyrightText', ''))
        for s in j.get('services', []) + j.get('folders', []): print('  servicio', s if isinstance(s, str) else s['name'] + ' ' + s['type'])
        for c in j.get('layers', []): print('  capa', c['id'], c['name'])
    except Exception as e: print('\n##', u, 'ERROR', str(e)[:150])
for u in HUBS:
    try:
        print('\n## búsqueda', u.split('q=')[1])
        for i in pide(u)['results']:
            if i.get('url'): print('  ', i['title'], '|', i['owner'], '|', i['type'], '|', (i.get('licenseInfo') or 'sin licencia declarada')[:90].replace('\n', ' '), '|', i['url'])
    except Exception as e: print('  ERROR', str(e)[:150])

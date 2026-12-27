#!/usr/bin/env python3
"""Descarga el primer párrafo de Wikipedia para cada hito (CC BY-SA 4.0), con enlace y fecha, en español y, si existe el artículo enlazado, en inglés y portugués."""
import json, re, time, urllib.parse, datetime, requests
H = json.load(open('data/hitos.json', encoding='utf8'))['hitos']; UA = {'User-Agent': 'santiago-a-bordo (https://github.com/ayam-arias/santiago-a-bordo)'}
out = {}; hoy = datetime.date.today().strftime('%d-%m-%Y'); A = 'https://es.wikipedia.org/w/api.php'
def pide(**p): return requests.get(A, params=dict(format='json', formatversion=2, **p), headers=UA, timeout=40).json()
def resume(x):
    t = re.sub(r'\s*\([^()]*\)', '', re.sub(r'\[(\d+|cita[^\]]*)\]|\u200b', '', x)).strip(); t = re.sub(r'\s+', ' ', t); s = ''
    for f in re.split(r'(?<=[.])\s+(?=[A-ZÁÉÍÓÚÑ¿])', t):
        if s and len(s) + len(f) > 380: break
        s += (' ' if s else '') + f
    return s
def otros(i, titulo):
    for lg in ('en', 'pt'):
        try:
            l = pide(action='query', prop='langlinks', lllang=lg, titles=titulo)['query']['pages'][0].get('langlinks')
            if not l: continue
            r = requests.get(f'https://{lg}.wikipedia.org/w/api.php', params=dict(format='json', formatversion=2, action='query', prop='extracts|info', exintro=1, explaintext=1, redirects=1, inprop='url', titles=l[0]['title']), headers=UA, timeout=40).json()['query']['pages'][0]
            t = resume(r.get('extract', ''))
            if len(t) >= 60: out[i]['t_' + lg] = t; out[i]['u_' + lg] = r['fullurl']
        except Exception as e: print('sin versión', lg, i, e)
for h in H:
    if not h.get('w'): continue
    try:
        r = pide(action='query', prop='extracts|pageprops|info|coordinates', exintro=1, explaintext=1, redirects=1, inprop='url', titles=h['w'])['query']['pages'][0]; como = 'título'
        co = (r.get('coordinates') or [{}])[0]; lejos = co.get('lat') is not None and not (-34.4 < co['lat'] < -32.8 and -71.9 < co['lon'] < -69.7)      # homónimo de otro lugar
        if lejos or r.get('missing') or 'disambiguation' in r.get('pageprops', {}) or len(r.get('extract', '')) < 60:
            s = pide(action='query', list='search', srlimit=1, srsearch=h['w'] + ' Santiago de Chile')['query']['search']
            if not s: print('sin artículo', h['id']); continue
            r = pide(action='query', prop='extracts|info|coordinates', exintro=1, explaintext=1, redirects=1, inprop='url', titles=s[0]['title'])['query']['pages'][0]; como = 'búsqueda'
        s = resume(r.get('extract', ''))
        c = (r.get('coordinates') or [{}])[0]; out[h['id']] = dict(t=s, u=r['fullurl'], a=r['title'], f=hoy); otros(h['id'], r['title']); print(h['id'], '|', como, '|', r['title'], '|', c.get('lat'), c.get('lon'), '|', s[:90])
    except Exception as e: print('error', h['id'], e)
    time.sleep(.25)
json.dump(out, open('data/fichas.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)

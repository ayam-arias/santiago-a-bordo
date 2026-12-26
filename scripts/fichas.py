#!/usr/bin/env python3
"""Descarga el primer párrafo de Wikipedia en español para cada hito (CC BY-SA 4.0), con enlace y fecha."""
import json, re, time, urllib.parse, datetime, requests
H = json.load(open('data/hitos.json', encoding='utf8'))['hitos']; UA = {'User-Agent': 'santiago-a-bordo (https://github.com/ayam-arias/santiago-a-bordo)'}
out = {}; hoy = datetime.date.today().strftime('%d-%m-%Y'); A = 'https://es.wikipedia.org/w/api.php'
def pide(**p): return requests.get(A, params=dict(format='json', formatversion=2, **p), headers=UA, timeout=40).json()
for h in H:
    if not h.get('w'): continue
    try:
        r = pide(action='query', prop='extracts|pageprops|info|coordinates', exintro=1, explaintext=1, redirects=1, inprop='url', titles=h['w'])['query']['pages'][0]; como = 'título'
        co = (r.get('coordinates') or [{}])[0]; lejos = co.get('lat') is not None and not (-34.4 < co['lat'] < -32.8 and -71.9 < co['lon'] < -69.7)      # homónimo de otro lugar
        if lejos or r.get('missing') or 'disambiguation' in r.get('pageprops', {}) or len(r.get('extract', '')) < 60:
            s = pide(action='query', list='search', srlimit=1, srsearch=h['w'] + ' Santiago de Chile')['query']['search']
            if not s: print('sin artículo', h['id']); continue
            r = pide(action='query', prop='extracts|info|coordinates', exintro=1, explaintext=1, redirects=1, inprop='url', titles=s[0]['title'])['query']['pages'][0]; como = 'búsqueda'
        t = re.sub(r'\s*\([^()]*\)', '', re.sub(r'\[(\d+|cita[^\]]*)\]|\u200b', '', r.get('extract', ''))).strip(); t = re.sub(r'\s+', ' ', t); fr = re.split(r'(?<=[.])\s+(?=[A-ZÁÉÍÓÚÑ¿])', t); s = ''
        for f in fr:
            if s and len(s) + len(f) > 380: break
            s += (' ' if s else '') + f
        c = (r.get('coordinates') or [{}])[0]; out[h['id']] = dict(t=s, u=r['fullurl'], a=r['title'], f=hoy); print(h['id'], '|', como, '|', r['title'], '|', c.get('lat'), c.get('lon'), '|', s[:90])
    except Exception as e: print('error', h['id'], e)
    time.sleep(.25)
json.dump(out, open('data/fichas.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)

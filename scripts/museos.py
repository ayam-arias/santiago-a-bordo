#!/usr/bin/env python3
"""Arma data/museos.json con los museos publicados en OpenStreetMap (data/nombres.json).
No incluye recintos militares. El estado solo se indica cuando hay una fuente fechada.
Uso: python scripts/museos.py"""
import json, re, unicodedata
N = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
FUERA = r'militar|regimiento|aeronautico|recuperacion patrimonial|altar de la patria|complejo andronico|santuario|ocean pacific|bodega casillero'
MISMO = {'bellasartes': 'nacional de bellas artes', 'mhn': 'museo historico nacional', 'precolombino': 'precolombino', 'casacolorada': 'casa colorada', 'chascona': 'chascona', 'mnhn': 'museo nacional de historia natural', 'mim': 'interactivo mirador', 'memoria': 'memoria y los derechos', 'cousino': 'palacio cousino', 'grimaldi': 'villa grimaldi', 'mui': 'interactivo las condes', 'esculturas': 'parque de las esculturas', 'parislondres': 'londres 38'}
MAQ = {'manuel foster': dict(m='observatorio', h=16, g=200, s=0), 'arte contemporaneo': dict(m='macQuinta', r=30, h=24, g=95, caja=[48, 34]), 'artequin': dict(m='artequin', r=24, h=26, g=5, caja=[36, 30])}
ESTADO = {'mhn': ['Cerrado por obras desde el 2 de agosto de 2026; la restauración tomaría unos tres años. La torre sigue abierta.', 'https://www.cultura.gob.cl/actualidad/museo-historico-nacional-cerrara-temporalmente-para-iniciar-emblematica-ampliacion-y-restauracion-de-su-edificio/', '10-07-2026']}
hitos = {h['id'] for h in json.load(open('data/hitos.json', encoding='utf8'))['hitos']}
O, ya = [], {k: 0 for k in MISMO}
for p in json.load(open('data/nombres.json', encoding='utf8')):
    if p[3] != 'tourism=museum': continue
    n = N(p[2])
    if re.search(FUERA, n): continue
    e = next((k for k, v in MISMO.items() if v in n and k in hitos), None)
    if e: ya[e] = 1; continue
    q = dict(id='m_'+re.sub(r'[^a-z0-9]+', '', n)[:28], n=p[2], x=p[0], y=p[1])
    if len(p) > 4 and p[4]: q['dim'] = p[4]
    for k, v in MAQ.items():
        if k in n: q.update(v)
    O.append(q)
O.sort(key=lambda q: N(q['n'])); assert len({q['id'] for q in O}) == len(O)
json.dump(dict(museos=O, hitos=sorted(k for k in MISMO if k in hitos), estado=ESTADO, fuente='OpenStreetMap (ODbL)'), open('data/museos.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(O), 'museos nuevos y', len([k for k in MISMO if k in hitos]), 'ya incluidos como hitos')

#!/usr/bin/env python3
"""Santiago a Bordo · cadena de datos (GeoIAN).
Descarga datos abiertos y los convierte en paquetes livianos para el navegador.

Fuentes
  - OpenStreetMap (extracto de Chile de Geofabrik), licencia ODbL
  - Overture Maps, tema "buildings" (OSM + Microsoft + Google), licencia ODbL
  - DTPM: GTFS vigente (Metro, buses RED y tren)
  - Terrain Tiles de Mapzen/AWS (SRTM y otros), codificación terrarium
  - INE, Censo 2024: scripts/poblacion.csv

Proyección local: Mercator esférica escalada por cos(lat0); x = este, y = norte, en metros.
El error de escala crece hasta cerca de 1 % en los bordes norte y sur de la región.
"""
import csv, gzip, io, json, math, os, re, subprocess, sys, time, unicodedata, zipfile, datetime
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
import shapely
from shapely import wkb
from shapely.geometry import LineString, Point, Polygon, MultiPolygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw

LAT0, LON0, R = -33.4372, -70.6506, 6378137.0
K = math.cos(math.radians(LAT0))
BB = (-71.75, -34.32, -69.75, -32.90)      # oeste, sur, este, norte
T = 1000                                   # lado de la tesela (m)
PK = 16                                    # teselas por lado de cada paquete
W, OUT = 'trabajo', 'data'
os.makedirs(W, exist_ok=True); os.makedirs(OUT, exist_ok=True)
import urllib3.util.connection as _c; _c.HAS_IPV6 = False       # los servidores de GitHub no tienen IPv6
UA = {'User-Agent': 'santiago-a-bordo (github.com/ayam-arias)'}
log = lambda *a: print(datetime.datetime.now().strftime('%H:%M:%S'), *a, flush=True)

def merc(lat): return np.log(np.tan(np.pi/4 + np.radians(lat)/2))
Y0 = float(merc(LAT0))
def proy(lon, lat):
    return (np.radians(np.asarray(lon, float) - LON0)*R*K, (merc(np.asarray(lat, float)) - Y0)*R*K)
def inv(x, y):
    return (LON0 + np.degrees(x/(R*K)), np.degrees(2*np.arctan(np.exp(y/(R*K) + Y0)) - np.pi/2))
def pgeom(g):
    return shapely.transform(g, lambda c: np.column_stack(proy(c[:, 0], c[:, 1])))
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
def escribe(n, o):
    p = f'{OUT}/{n}'; json.dump(o, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    log(n, os.path.getsize(p)//1024, 'KB')
def baja(url, dst):
    if not os.path.exists(dst):
        with requests.get(url, headers=UA, stream=True, timeout=300) as r:
            r.raise_for_status()
            with open(dst, 'wb') as f:
                for c in r.iter_content(1 << 20): f.write(c)
    log('descargado', dst, os.path.getsize(dst)//1024, 'KB')

FUENTES = {}

# ------------------------------------------------------------------ OSM
def lee_osm():
    import osmium
    # Geofabrik es la fuente principal; los demás son espejos del mismo dato de OpenStreetMap
    urls = ['https://download.geofabrik.de/south-america/chile-latest.osm.pbf',
            'https://download.openstreetmap.fr/extracts/south-america/chile-latest.osm.pbf',
            'https://download.openstreetmap.fr/extracts/south-america/chile.osm.pbf']
    for vuelta in range(4):
        for u in urls:
            if os.path.exists(f'{W}/chile.pbf'): break
            try: baja(u, f'{W}/chile.tmp'); os.rename(f'{W}/chile.tmp', f'{W}/chile.pbf'); FUENTES['osm_url'] = u
            except Exception as e:
                log('sin respuesta', u, str(e)[-160:])
                if os.path.exists(f'{W}/chile.tmp'): os.remove(f'{W}/chile.tmp')
        if os.path.exists(f'{W}/chile.pbf'): break
        time.sleep(45)
    if not os.path.exists(f'{W}/rm.pbf'):
        subprocess.check_call(['osmium', 'extract', '-s', 'smart', '-b', ','.join(map(str, BB)), f'{W}/chile.pbf', '-o', f'{W}/rm.pbf'])
    FUENTES['osm'] = osmium.io.Reader(f'{W}/chile.pbf').header().get('osmosis_replication_timestamp')
    wf = osmium.geom.WKBFactory()
    D = dict(vias=[], areas=[], puntos=[], comunas=[], rel=[])
    KA = ('amenity','leisure','landuse','natural','tourism','historic','shop','railway','place','healthcare','man_made','building','office','waterway','public_transport')
    class H(osmium.SimpleHandler):
        def node(s, n):
            if len(n.tags): 
                t = dict(n.tags)
                if any(k in t for k in KA) or 'highway' in t:
                    D['puntos'].append((n.location.lon, n.location.lat, t))
        def way(s, w):
            t = w.tags
            if ('highway' in t and t.get('area') != 'yes') or t.get('railway') in ('rail','subway','light_rail','funicular') or 'aerialway' in t or t.get('waterway') in ('river','canal','stream'):
                try: D['vias'].append((wf.create_linestring(w), dict(t)))
                except Exception: pass
        def area(s, a):
            t = a.tags
            if t.get('boundary') == 'administrative':
                if t.get('admin_level') in ('4', '8'):
                    try: D['comunas'].append((wf.create_multipolygon(a), dict(t)))
                    except Exception: pass
                return
            if any(k in t for k in KA) or t.get('highway') == 'pedestrian':
                if 'building' in t and not ('name' in t or any(k in t for k in KA if k != 'building')): return
                try: D['areas'].append((wf.create_multipolygon(a), dict(t)))
                except Exception: pass
    H().apply_file(f'{W}/rm.pbf', locations=True)
    log({k: len(v) for k, v in D.items()})
    return D

# ------------------------------------------------------------------ edificios
CLASE = {'house':0,'residential':0,'detached':0,'semidetached_house':0,'terrace':0,'bungalow':0,'apartments':1,'dormitory':1,
 'commercial':2,'office':2,'retail':2,'supermarket':2,'hotel':2,'mall':2,'industrial':3,'warehouse':3,'factory':3,'manufacture':3,'hangar':3,
 'school':4,'university':4,'college':4,'kindergarten':4,'hospital':4,'clinic':4,'public':4,'civic':4,'government':4,'fire_station':4,'library':4,
 'church':5,'chapel':5,'cathedral':5,'temple':5,'religious':5,'mosque':5,'synagogue':5}
def lee_edificios():
    import duckdb
    base = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
    x = requests.get(base + '?list-type=2&prefix=release/&delimiter=/', timeout=60).text
    rel = sorted(re.findall(r'<Prefix>release/([^<]+)/</Prefix>', x))[-1]
    FUENTES['overture'] = rel; log('Overture', rel)
    f = f'{W}/edif.parquet'
    if not os.path.exists(f):
        c = duckdb.connect(); c.execute("INSTALL httpfs;LOAD httpfs;INSTALL spatial;LOAD spatial;SET s3_region='us-west-2'")
        c.execute(f"""COPY (SELECT ST_AsWKB(geometry)::BLOB g, height h, num_floors n, class c, subtype s, names.primary nom, sources[1].dataset d
          FROM read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=buildings/type=building/*',hive_partitioning=1)
          WHERE bbox.xmin>{BB[0]} AND bbox.xmax<{BB[2]} AND bbox.ymin>{BB[1]} AND bbox.ymax<{BB[3]}) TO '{f}' (FORMAT PARQUET)""")
    c = duckdb.connect(); d = c.execute(f"SELECT * FROM '{f}'").fetchnumpy()
    def col(v):
        m = np.ma.getmaskarray(v); a = np.ma.getdata(v).astype(object).copy(); a[m] = None; return a
    d = {k: col(v) for k, v in d.items()}
    g = pgeom(shapely.from_wkb([bytes(b) for b in d['g']]))
    log('edificios', len(g)); return g, d

def anillos(g, tol):
    for p in (g.geoms if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else []):
        yield p
def delta(c, ox, oy, cerrar=True):
    a = np.round((np.asarray(c)[:, :2] - (ox, oy))*10).astype(int)
    if cerrar: a = a[:-1]
    k = np.ones(len(a), bool); k[1:] = np.any(a[1:] != a[:-1], axis=1); a = a[k]
    d = a.copy(); d[1:] = a[1:] - a[:-1]
    return d.ravel().tolist()

# ------------------------------------------------------------------ relieve
class Relieve:
    Z = 12
    def __init__(s):
        n = 2**s.Z; tx = lambda lo: (lo+180)/360*n; ty = lambda la: (1 - merc(la)/math.pi)/2*n
        s.x0, s.x1 = int(tx(BB[0]-.05)), int(tx(BB[2]+.05)); s.y0, s.y1 = int(ty(BB[3]+.05)), int(ty(BB[1]-.05))
        h = np.zeros(((s.y1-s.y0+1)*256, (s.x1-s.x0+1)*256), np.float32)
        def una(p):
            x, y = p
            for i in range(5):
                try:
                    r = requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{s.Z}/{x}/{y}.png', timeout=60); r.raise_for_status()
                    a = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32)
                    h[(y-s.y0)*256:(y-s.y0+1)*256, (x-s.x0)*256:(x-s.x0+1)*256] = a[..., 0]*256 + a[..., 1] + a[..., 2]/256 - 32768; return
                except Exception as e: err = e
            raise err
        with ThreadPoolExecutor(16) as ex: list(ex.map(una, [(x, y) for x in range(s.x0, s.x1+1) for y in range(s.y0, s.y1+1)]))
        malo = h < 0; h[malo] = np.median(h[~malo]) if malo.any() else 0      # celdas sin dato
        # Suaviza el ruido de los edificios en el plano y conserva los cerros
        a, b = gaussian_filter(h, 1.0), gaussian_filter(h, 4.0)
        rel = np.abs(gaussian_filter(h, 1.5) - gaussian_filter(h, 14)); w = np.clip((rel - 9)/14, 0, 1)
        s.h = b*(1-w) + a*w; log('relieve', s.h.shape, s.h.min(), s.h.max())
    def en(s, x, y):
        lo, la = inv(np.asarray(x, float), np.asarray(y, float)); n = 2**s.Z*256
        px = (lo+180)/360*n - s.x0*256 - .5; py = (1 - merc(la)/math.pi)/2*n - s.y0*256 - .5
        return map_coordinates(s.h, [py, px], order=1, mode='nearest')

# ------------------------------------------------------------------ servicios
def categoria(t):
    a, l = t.get('amenity'), t.get('leisure')
    if t.get('military') or t.get('landuse') == 'military': return None     # no se incluyen recintos militares
    if a == 'school': return 'colegio'
    if a in ('kindergarten', 'childcare'): return 'jardin'
    if a in ('university', 'college'): return 'universidad'
    if a == 'hospital': return 'hospital'
    if a == 'clinic' or t.get('healthcare') in ('centre', 'clinic'): return 'salud'
    if a == 'pharmacy': return 'farmacia'
    if a == 'police': return 'policia'
    if a == 'fire_station': return 'bomberos'
    if a == 'townhall': return 'municipio'
    if a == 'library': return 'biblioteca'
    if t.get('tourism') in ('museum', 'gallery'): return 'museo'
    if a in ('theatre', 'cinema', 'arts_centre'): return 'cultura'
    if a == 'marketplace': return 'feria'
    if t.get('shop') in ('supermarket',): return 'supermercado'
    if a == 'fuel': return 'bencina'
    if l in ('stadium', 'sports_centre'): return 'deporte'
    if a == 'charging_station': return 'cargador'
    if t.get('historic') in ('monument', 'memorial', 'building', 'church', 'castle', 'ruins', 'archaeological_site', 'heritage') or 'heritage' in t: return 'patrimonio'
    if t.get('tourism') in ('viewpoint', 'attraction'): return 'mirador'
    return None

VIA = {'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'unclassified':5,'residential':5,'living_street':6,'service':7,'pedestrian':8,'footway':9,'path':9,'steps':9,'cycleway':10,'track':11,
 'motorway_link':12,'trunk_link':12,'primary_link':12,'secondary_link':12,'tertiary_link':12,'busway':13}
DEFP = {0:3,1:3,2:3,3:2,4:2,5:2,6:1,7:1,8:1,9:1,10:1,11:1,12:1,13:2}

def main():
    D = lee_osm()
    # --- comunas
    pob = {r[0]: (r[1], int(r[2])) for r in csv.reader(open('scripts/poblacion.csv', encoding='utf8'))}
    idx = {norm(k).replace('-', '').replace(' ', ''): k for k in pob}
    reg = [shapely.make_valid(pgeom(wkb.loads(g, hex=True))) for g, t in D['comunas'] if t.get('admin_level') == '4' and 'metropolitana' in norm(t.get('name', ''))][0]
    preg = prep(reg); com = {}
    for g, t in D['comunas']:
        if t.get('admin_level') != '8': continue
        k = idx.get(norm(t.get('name', '')).replace('-', '').replace(' ', ''))
        if not k: continue
        q = shapely.make_valid(pgeom(wkb.loads(g, hex=True)))
        if preg.contains(q.representative_point()): com[k] = q
    log('comunas', len(com), 'faltan', set(pob)-set(com))
    nom = sorted(com); CG = [com[n] for n in nom]; ctree = shapely.STRtree(CG)
    def comuna_de(xy):
        xy = np.asarray(xy, float).reshape(-1, 2); r = np.full(len(xy), -1)
        i, j = ctree.query(shapely.points(xy), predicate='intersects'); r[i] = j; return r

    rel = Relieve()
    tes = defaultdict(lambda: dict(b=[], r=[], g=[], t=[], s=[], n=[], ni={}))
    def nombre(q, s):
        if not s: return -1
        if s not in q['ni']: q['ni'][s] = len(q['n']); q['n'].append(s)
        return q['ni'][s]

    # --- edificios
    G, d = lee_edificios()
    cen = shapely.get_coordinates(shapely.centroid(G)); area = shapely.area(G)
    cc = comuna_de(cen); ok = (cc >= 0) & (area > 22)
    G2 = shapely.simplify(G, .35); nb = 0; altsrc = np.zeros((len(nom), 3), int)
    H = np.zeros(len(G)); 
    for i in np.flatnonzero(ok):
        cl = CLASE.get(d['c'][i] or '', None)
        if cl is None: cl = {'residential':0,'commercial':2,'industrial':3,'education':4,'medical':4,'civic':4,'religious':5}.get(d['s'][i] or '', 6)
        h, n = d['h'][i], d['n'][i]; h = float(h) if h is not None else np.nan; n = float(n) if n is not None else np.nan
        if h == h and h > 1.5: src = 2
        elif n == n and n > 0: h, src = n*3.0 + .6, 1
        else:
            a = area[i]; src = 0
            h = {0: 5.6 if a > 90 else 3.4, 1: 15.6, 2: 9.0 if a < 2500 else 12, 3: 8.5, 4: 7.0, 5: 10.0}.get(cl, 3.4 if a < 70 else 4.6 if a < 260 else 6.5 if a < 1200 else 8)
        h = min(h, 320); H[i] = h; altsrc[cc[i], src] += 1
        tx, ty = int(cen[i, 0]//T), int(cen[i, 1]//T); q = tes[tx, ty]
        for p in anillos(G2[i], .35):
            if p.is_empty or p.area < 12: continue
            p = shapely.geometry.polygon.orient(p)
            e = [round(h*10), src, cl, nombre(q, d['nom'][i]), delta(p.exterior.coords, tx*T, ty*T)]
            for hu in p.interiors:
                if Polygon(hu).area > 60: e.append(delta(hu.coords, tx*T, ty*T))
            if len(e[4]) >= 6: q['b'].append(e); nb += 1
    log('edificios escritos', nb)
    # volúmenes lejanos: celdas de 100 m
    cel = defaultdict(lambda: [0, 0, 0])
    for i in np.flatnonzero(ok):
        c = cel[int(cen[i, 0]//100), int(cen[i, 1]//100)]; c[0] += area[i]; c[1] += area[i]*H[i]; c[2] = max(c[2], H[i])
    blo = []
    for (x, y), (a, v, m) in cel.items():
        if a < 350: continue
        blo += [x, y, min(99, round(a/100)), round(v/a*.55 + m*.45)]
    escribe('bloques.json', blo)

    # --- vías
    def trozos(g):
        x0, y0, x1, y1 = g.bounds
        for tx in range(int(x0//T), int(x1//T)+1):
            for ty in range(int(y0//T), int(y1//T)+1):
                yield tx, ty
    nv = 0; ciclo = np.zeros(len(nom)); lineas = dict(riel=[], cable=[], rio=[], ciclo=[]); grafo = []
    for g, t in D['vias']:
        g = pgeom(wkb.loads(g, hex=True)); hw = t.get('highway')
        if not preg.intersects(g): continue
        if hw is None:
            if t.get('railway') in ('rail', 'light_rail') and t.get('service') not in ('yard', 'siding', 'spur'): lineas['riel'].append(g)
            elif t.get('railway') == 'funicular': lineas['cable'].append((g, 'Funicular'))
            elif t.get('aerialway') in ('gondola', 'cable_car'): lineas['cable'].append((g, t.get('name', 'Teleférico')))
            elif t.get('waterway') in ('river', 'canal'): lineas['rio'].append((g, t.get('name', ''), t.get('waterway')))
            if t.get('waterway') != 'river' and t.get('railway') not in ('rail', 'light_rail'): continue
        cv = VIA.get(hw)
        if hw and cv is None: continue
        if hw and (t.get('access') in ('private', 'no') and cv in (7, 9, 11)): continue
        if cv == 9 and t.get('footway') in ('crossing', 'sidewalk'): continue
        if cv == 7 and t.get('service') in ('parking_aisle', 'driveway'): continue
        if hw and (cv == 10 or t.get('cycleway') in ('track', 'lane') or t.get('cycleway:right') in ('track', 'lane') or t.get('cycleway:left') in ('track', 'lane')): lineas['ciclo'].append(g)
        if t.get('railway') in ('rail', 'light_rail'): cv = 14
        if t.get('waterway') == 'river': cv = 15
        tun = 1 if t.get('tunnel') in ('yes', 'building_passage', 'covered') else 0; pue = 1 if t.get('bridge') and t.get('bridge') != 'no' else 0
        ow = 1 if t.get('oneway') in ('yes', '1', 'true') or hw in ('motorway', 'motorway_link') or t.get('junction') in ('roundabout', 'circular') else 2 if t.get('oneway') == '-1' else 0
        try: lan = max(1, min(8, int(float(t.get('lanes', '').split(';')[0]))))
        except Exception: lan = DEFP.get(cv, 1) if not (ow and cv in (5,)) else 1
        bus = 1 if (t.get('busway') or t.get('lanes:psv') or t.get('lanes:bus') or 'bus:lanes' in t or 'busway:right' in t or 'busway:left' in t) else 0
        try: vm = int(re.match(r'\d+', t.get('maxspeed', '')).group())
        except Exception: vm = {0:100,1:80,2:50,3:50,4:50,5:50,6:30,12:50}.get(cv, 30)
        ly = int(t['layer']) if re.fullmatch(r'-?\d', t.get('layer', '')) else 0
        if cv in (0,1,2,3,4,5,6,12,13) and not (tun and g.length > 60): grafo.append((g, cv, ow, vm, t.get('name', '') or t.get('ref', '')))
        gs = shapely.simplify(g, .4); x0, y0, x1, y1 = gs.bounds
        for tx, ty in trozos(gs):
            if x0//T == x1//T and y0//T == y1//T: ps = [gs]
            else:
                c = shapely.clip_by_rect(gs, tx*T, ty*T, tx*T+T, ty*T+T)
                ps = [c] if c.geom_type == 'LineString' else [z for z in getattr(c, 'geoms', []) if z.geom_type == 'LineString']
            for p in ps:
                if p.length < .5: continue
                q = tes[tx, ty]; q['r'].append([cv, lan, ow | tun << 2 | pue << 3 | bus << 4, vm, ly, nombre(q, t.get('name')), delta(p.coords, tx*T, ty*T, False)]); nv += 1
    log('tramos de vía', nv)

    # --- áreas de suelo
    def suelo(t):
        l, u, n = t.get('leisure'), t.get('landuse'), t.get('natural')
        if n == 'water' or t.get('waterway') == 'riverbank' or u in ('reservoir', 'basin'): return 1
        if l in ('park', 'garden', 'nature_reserve', 'dog_park') or u in ('village_green', 'recreation_ground'): return 0
        if u == 'grass' or n == 'grassland' or u == 'greenfield' or l == 'golf_course': return 2
        if u == 'forest' or n == 'wood': return 3
        if l in ('pitch', 'track') : return 4
        if t.get('place') == 'square' or t.get('highway') == 'pedestrian' and t.get('area') != 'no': return 5
        if t.get('amenity') == 'parking': return 6
        if u == 'cemetery': return 7
        if u in ('farmland', 'orchard', 'vineyard', 'meadow', 'plant_nursery'): return 8
        if n in ('scrub', 'heath'): return 9
        return None
    verdes, base_pol = [], []
    for g, t in D['areas']:
        c = suelo(t); u = t.get('landuse')
        if c is None and u not in ('residential', 'commercial', 'industrial', 'retail') : continue
        try: g = shapely.make_valid(pgeom(wkb.loads(g, hex=True)))
        except Exception: continue
        if g.area < 60 or not preg.intersects(g): continue
        base_pol.append((g, 10 if c is None else c))
        if c is None: continue
        if c == 0 and t.get('access') not in ('private', 'no'): verdes.append(g)
        gs = shapely.simplify(g, .8 if g.area < 2e5 else 2.5)
        if c in (8, 9) or (c == 0 and g.area > 3e7): continue            # el relieve lejano ya lo muestra
        pg = prep(gs)
        for tx, ty in trozos(gs):
            b = box(tx*T, ty*T, tx*T+T, ty*T+T)
            if not pg.intersects(b): continue
            z = gs if b.contains(gs) else shapely.make_valid(gs.intersection(b))
            for p in ([z] if z.geom_type == 'Polygon' else [q for q in getattr(z, 'geoms', []) if q.geom_type in ('Polygon',)] + [r for q in getattr(z, 'geoms', []) if q.geom_type == 'MultiPolygon' for r in q.geoms]):
                if p.area < 40: continue
                p = shapely.geometry.polygon.orient(p); q = tes[tx, ty]
                e = [c, nombre(q, t.get('name')), delta(p.exterior.coords, tx*T, ty*T)]
                for hu in p.interiors:
                    if Polygon(hu).area > 40: e.append(delta(hu.coords, tx*T, ty*T))
                if len(e[2]) >= 6: q['g'].append(e)

    # --- puntos
    P = defaultdict(list); nombres = []; arb = 0
    def notable(t): return bool(t.get('name')) and any(k in t for k in ('tourism', 'historic', 'wikidata', 'wikipedia')) or t.get('amenity') in ('townhall', 'theatre', 'university') and t.get('name') or t.get('shop') == 'mall' and t.get('name') or t.get('place') in ('square', 'neighbourhood', 'suburb', 'quarter') and t.get('name') or t.get('natural') == 'peak' and t.get('name') or t.get('leisure') in ('stadium', 'park') and t.get('name') or t.get('railway') == 'station' and t.get('name') or t.get('amenity') == 'place_of_worship' and t.get('name') and 'building' in t
    def registra(x, y, t, dims=None):
        c = categoria(t)
        if c: P[c].append((x, y, t.get('name', '')))
        if notable(t):
            k = next((f'{k}={t[k]}' for k in ('tourism', 'historic', 'amenity', 'leisure', 'place', 'shop', 'natural', 'railway', 'landuse', 'building') if k in t), '')
            nombres.append([round(x), round(y), t['name'], k] + ([dims] if dims else []))
    for lo, la, t in D['puntos']:
        x, y = map(float, proy(lo, la))
        tx, ty = int(x//T), int(y//T)
        if t.get('natural') == 'tree': tes[tx, ty]['t'] += [round((x-tx*T)*10), round((y-ty*T)*10)]; arb += 1
        elif t.get('highway') == 'traffic_signals': tes[tx, ty]['s'] += [round((x-tx*T)*10), round((y-ty*T)*10)]
        elif preg.contains(Point(x, y)): registra(x, y, t)
    log('árboles', arb)
    for g, t in D['areas']:
        if not (categoria(t) or notable(t)): continue
        g = pgeom(wkb.loads(g, hex=True)); c = g.centroid
        if not preg.contains(c): continue
        rr = shapely.minimum_rotated_rectangle(g); dims = None
        if rr.geom_type == 'Polygon':
            a = np.array(rr.exterior.coords); e1, e2 = a[1]-a[0], a[2]-a[1]; l1, l2 = np.hypot(*e1), np.hypot(*e2)
            m = e1 if l1 >= l2 else e2; dims = [round(max(l1, l2)), round(min(l1, l2)), round(math.degrees(math.atan2(m[1], m[0])) % 180)]
        registra(c.x, c.y, t, dims)
    # elimina duplicados (mismo nombre o sin nombre a menos de 60 m)
    serv = {}
    for k, v in P.items():
        v.sort(key=lambda p: not p[2]); arr = []; vis = defaultdict(list)
        for x, y, n in v:
            cx, cy = int(x//150), int(y//150); dup = False
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    for (u, w_, m) in vis[cx+i, cy+j]:
                        dd = math.hypot(u-x, w_-y)
                        if dd < 60 and (not n or norm(m) == norm(n)) or dd < 150 and n and norm(m) == norm(n): dup = True
            if not dup: vis[cx, cy].append((x, y, n)); arr.append((x, y, n))
        serv[k] = arr
    escribe('nombres.json', nombres)

    # --- transporte (GTFS del DTPM)
    transporte = gtfs(comuna_de)
    for k, v in transporte.pop('_serv').items(): serv[k] = v
    escribe('transporte.json', transporte)

    # --- análisis por comuna
    pts = {k: np.array([(a, b) for a, b, *_ in v]).reshape(-1, 2) for k, v in serv.items()}
    sal = {}
    for k, v in serv.items():
        cx = comuna_de(pts[k]); sal[k] = [[round(p[0]), round(p[1]), p[2], int(c)] + list(p[3:]) for p, c in zip(v, cx) if c >= 0]
    escribe('servicios.json', sal); log({k: len(v) for k, v in sal.items()})
    verdes = [g for g in verdes if g.area < 1.2e7]
    vt = shapely.STRtree(verdes); hab = ok & (area > 30) & (area < 6000)
    UMB = dict(colegio=1000, jardin=600, salud=1500, hospital=4000, farmacia=800, policia=2000, bomberos=2500, metro=1000, paradero=400, biblioteca=2000, supermercado=1000, feria=1500)
    cob = {}; ih = np.flatnonzero(hab)
    for k, u in UMB.items():
        if k in pts and len(pts[k]):
            dd, _ = cKDTree(pts[k]).query(cen[ih]); cob[k] = (dd <= u, dd)
    dv = vt.query_nearest(shapely.points(cen[ih]), return_distance=True, all_matches=False); dvv = np.full(len(ih), 1e9); dvv[dv[0][0]] = dv[1]; cob['verde'] = (dvv <= 300, dvv); UMB['verde'] = 300
    uv = unary_union([g.buffer(0) for g in verdes]); uc = unary_union(lineas['ciclo'])
    fichas = []
    for i, n in enumerate(nom):
        g = CG[i]; m = cc[ih] == i; gg = shapely.simplify(g, 25)
        rp = max(gg.geoms, key=lambda q: q.area) if gg.geom_type == 'MultiPolygon' else gg
        ce = cen[ih][m]; centro = np.median(ce, axis=0) if len(ce) else np.array(g.representative_point().coords[0])
        mu = [p for p in sal.get('municipio', []) if p[3] == i and re.search(r'^(ilustre |i\. )?municipalidad', norm(p[2]))]; mu.sort(key=lambda p: math.hypot(p[0]-centro[0], p[1]-centro[1]))
        fichas.append(dict(n=n, prov=pob[n][0], pob=pob[n][1], km2=round(g.area/1e6 * float(1), 1), c=[round(float(v)) for v in centro], mun=mu[0][:3] if mu else None,
            edif=int((ok & (cc == i)).sum()), alt=[int(v) for v in altsrc[i]], verde=round(uv.intersection(g).area/1e4, 1), ciclo=round(uc.intersection(g).length/1000, 1),
            cob={k: round(float(v[0][m].mean()*100), 1) for k, v in cob.items()} if m.any() else {}, med={k: round(float(np.median(v[1][m]))) for k, v in cob.items()} if m.any() else {},
            p=[[round(v) for v in np.asarray(q.exterior.coords)[:-1].ravel()] for q in (gg.geoms if gg.geom_type == 'MultiPolygon' else [gg]) if q.area > 1e4 or q is rp]))
    # área corregida por el factor de escala local
    for f, g in zip(fichas, CG):
        la = inv(0, g.centroid.y)[1]; f['km2'] = round(g.area/1e6 * (math.cos(math.radians(float(la)))/K)**2, 1)
    escribe('comunas.json', dict(umbral=UMB, comunas=fichas))

    # --- líneas de apoyo
    ln = lambda g, tol: [[round(v) for v in np.asarray(q.coords)[:, :2].ravel()] for q in (g.geoms if hasattr(g, 'geoms') else [g]) for q in [shapely.simplify(q, tol)]]
    escribe('lineas.json', dict(ciclo=[p for g in lineas['ciclo'] for p in ln(g, 4)], cable=[[n, ln(g, 2)[0]] for g, n in lineas['cable']],
        rio=[[n, ln(g, 8)[0]] for g, n, w_ in lineas['rio'] if w_ == 'river'], riel=[p for g in lineas['riel'] for p in ln(g, 8)]))
    red(grafo)
    relieve_base(rel, reg, base_pol, D, grafo, lineas, cen[ok], area[ok])
    empaqueta(tes, rel, preg)
    FUENTES['generado'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    escribe('fuentes.json', dict(FUENTES, proy=dict(lat0=LAT0, lon0=LON0, R=R), edificios=nb, tramos=nv, arboles=arb))

def limpia(n): return re.sub(r'\s+(Direcci[oó]n|Dir\.)\s.*$', '', n).strip()

def gtfs(comuna_de):
    out = dict(lineas=[], buses=[], tren=[]); sv = dict(paradero=[], metro=[], tren=[])
    try:
        h = requests.get('https://www.dtpm.cl/index.php/gtfs-vigente', headers=UA, timeout=60, verify=True).text
        u = re.findall(r'[^"\']*GTFS[^"\']*\.zip', h)[0]; u = u if u.startswith('http') else 'https://www.dtpm.cl/' + u.lstrip('/')
        baja(u, f'{W}/gtfs.zip'); FUENTES['gtfs'] = u
    except Exception as e:
        log('SIN GTFS', e); out['_serv'] = {}; return out
    z = zipfile.ZipFile(f'{W}/gtfs.zip'); log(z.namelist())
    rd = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
    stops = {}
    for s in rd('stops.txt'):
        try: x, y = map(float, proy(float(s['stop_lon']), float(s['stop_lat'])))
        except Exception: continue
        stops[s['stop_id']] = (x, y, s.get('stop_name', ''), s.get('stop_code') or s['stop_id'], s.get('parent_station') or '')
    routes = {r['route_id']: r for r in rd('routes.txt')}
    trips, prim = {}, {}
    cal = {c['service_id']: c for c in rd('calendar.txt')} if 'calendar.txt' in z.namelist() else {}
    for t in rd('trips.txt'):
        trips[t['trip_id']] = t
        c = cal.get(t['service_id'], {}); lab = c.get('monday', '1') == '1' or c.get('wednesday', '1') == '1'
        k = (t['route_id'], t.get('direction_id', '0'))
        if k not in prim or (lab and not prim[k][1]): prim[k] = (t['trip_id'], lab)
    # Metro: se elige el viaje con más estaciones (evita recorridos parciales y rutas expresas)
    met = {r for r, v in routes.items() if v['route_type'] in ('1', '2')}; nst = defaultdict(int)
    for s in rd('stop_times.txt'):
        t = trips.get(s['trip_id'])
        if t and t['route_id'] in met: nst[s['trip_id']] += 1
    for tid, n in nst.items():
        t = trips[tid]; k = (t['route_id'], t.get('direction_id', '0'))
        if n > nst.get(prim[k][0], 0): prim[k] = (tid, True)
    usa = {trips[v[0]].get('shape_id') for v in prim.values()}; shp = defaultdict(list)
    for s in rd('shapes.txt'):
        if s['shape_id'] in usa: shp[s['shape_id']].append((int(s['shape_pt_sequence']), float(s['shape_pt_lon']), float(s['shape_pt_lat'])))
    tset = {v[0] for v in prim.values()}; seq = defaultdict(list)
    for s in rd('stop_times.txt'):
        if s['trip_id'] in tset: seq[s['trip_id']].append((int(s['stop_sequence']), s['stop_id']))
    # frecuencia laboral 07:00-09:00 (buses/hora) por ruta y sentido
    fr = defaultdict(list); sec = lambda h: sum(int(a)*b for a, b in zip(h.split(':'), (3600, 60, 1)))
    if 'frequencies.txt' in z.namelist():
        for f in rd('frequencies.txt'):
            t = trips.get(f['trip_id'])
            if not t: continue
            c = cal.get(t['service_id'], {})
            if c and c.get('wednesday') != '1': continue
            a, b = max(sec(f['start_time']), 7*3600), min(sec(f['end_time']), 9*3600)
            if b > a: fr[t['route_id'], t.get('direction_id', '0')].append((b-a)/max(60, int(f['headway_secs'])))
    ps, pf = defaultdict(set), defaultdict(float)
    for (rid, di), (tid, _) in prim.items():
        r, t = routes[rid], trips[tid]; tipo = r['route_type']
        g = [proy(b, c) for _, b, c in sorted(shp.get(t.get('shape_id'), []))]
        st = [x for _, x in sorted(seq[tid]) if x in stops]
        if len(g) < 2: g = [stops[s][:2] for s in st]
        if len(g) < 2: continue
        ls = shapely.simplify(LineString([(float(a), float(b)) for a, b in g]), 6 if tipo in ('1', '2') else 14)
        co = [round(v) for v in np.asarray(ls.coords).ravel()]; f = round(sum(fr[rid, di])/2, 1)
        e = dict(id=r.get('route_short_name') or rid, n=r.get('route_long_name', ''), col=r.get('route_color') or '', d=di, h=t.get('trip_headsign', ''), f=f, p=co)
        if tipo in ('1', '2'):
            e['e'] = [[round(stops[s][0]), round(stops[s][1]), limpia(stops[s][2])] for s in st]; out['lineas' if tipo == '1' else 'tren'].append(e)
        else:
            out['buses'].append(e)
            for s in set(st): ps[s].add(e['id']); pf[s] += f
    for s, rs in ps.items():
        x, y, n, c, _ = stops[s]; sv['paradero'].append((x, y, n if n.startswith(c) else f'{c} · {n}', ' '.join(sorted(rs)), round(pf[s], 1)))
    for cl, k in (('metro', 'lineas'), ('tren', 'tren')):
        vis = {}
        for l in out[k]:
            for x, y, n in l['e']:
                kk = norm(re.sub(r'\s*(andén|anden|l\d.*)$', '', n, flags=re.I)); a = vis.setdefault(kk, [x, y, n, set()]); a[3].add(l['id'])
        sv[cl] = [(a[0], a[1], a[2], ' '.join(sorted(a[3]))) for a in vis.values()]
    log('GTFS', len(out['lineas']), 'metro', len(out['tren']), 'tren', len(out['buses']), 'bus', len(sv['paradero']), 'paraderos', len(sv['metro']), 'estaciones')
    out['_serv'] = {k: v for k, v in sv.items() if v}; return out

def red(grafo):
    """Red vial ruteable: nodos en intersecciones, aristas con su geometría."""
    cnt = defaultdict(int); L = []
    for g, cv, ow, vm, n in grafo:
        c = [tuple(v) for v in np.round(np.asarray(g.coords)[:, :2], 1)]
        if ow == 2: c = c[::-1]; ow = 1
        L.append((c, cv, ow, vm, n))
        for i, p in enumerate(c): cnt[p] += 2 if i in (0, len(c)-1) else 1
    A = []
    for c, cv, ow, vm, n in L:
        a = 0
        for i in range(1, len(c)):
            if i == len(c)-1 or cnt[c[i]] > 1: A.append((c[a:i+1], cv, ow, vm, n)); a = i
    # componente principal
    ids = {}; 
    def nid(p): return ids.setdefault(p, len(ids))
    E = [(nid(c[0]), nid(c[-1]), c, cv, ow, vm, n) for c, cv, ow, vm, n in A]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    N = len(ids); r = [e[0] for e in E] + [e[1] for e in E if not e[4]]; s = [e[1] for e in E] + [e[0] for e in E if not e[4]]
    _, lab = connected_components(coo_matrix((np.ones(len(r)), (r, s)), shape=(N, N)), directed=True, connection='strong')
    m = np.bincount(lab).argmax(); E = [e for e in E if lab[e[0]] == m and lab[e[1]] == m]
    nm, ns, nuevo, nx = {}, [], {}, []
    for e in E:
        for k, p in ((e[0], e[2][0]), (e[1], e[2][-1])):
            if k not in nuevo: nuevo[k] = len(nuevo); nx += [round(p[0]), round(p[1])]
    ed = []
    for a, b, c, cv, ow, vm, n in E:
        if n not in nm: nm[n] = len(ns); ns.append(n)
        q = shapely.simplify(LineString(c), 1.5); mid = np.asarray(q.coords)[1:-1]
        ed.append([nuevo[a], nuevo[b], cv, ow, vm, nm[n], round(LineString(c).length)] + [round(v) for v in mid.ravel()])
    raw = json.dumps(dict(n=nx, e=ed, s=ns), ensure_ascii=False, separators=(',', ':')).encode()
    open(f'{OUT}/red.json.gz', 'wb').write(gzip.compress(raw, 9)); log('red vial', len(nx)//2, 'nodos', len(ed), 'aristas', os.path.getsize(f'{OUT}/red.json.gz')//1024, 'KB')

def relieve_base(rel, reg, pol, D, grafo, lineas, cen, area):
    x0, y0, x1, y1 = [math.floor(v/1000)*1000 for v in reg.bounds]; x0 -= 4000; y0 -= 4000; x1 += 5000; y1 += 5000
    p = 200; nx, ny = (x1-x0)//p + 1, (y1-y0)//p + 1
    X, Y = np.meshgrid(x0 + np.arange(nx)*p, y0 + np.arange(ny)*p); h = rel.en(X.ravel(), Y.ravel()).reshape(ny, nx)
    open(f'{OUT}/relieve.bin.gz', 'wb').write(gzip.compress(np.round(h*2).astype('<i2').tobytes(), 9))
    # mapa base: suelo, sombreado del relieve, manzanas y calles
    w = 4096; s = w/(x1-x0); hh = round((y1-y0)*s); PX = lambda c: [((a-x0)*s, (y1-b)*s) for a, b in np.asarray(c)[:, :2]]
    gx = x0 + (np.arange(w)+.5)/s; gy = y1 - (np.arange(hh)+.5)/s; hz = np.vstack([rel.en(gx, np.full(w, v)) for v in gy])
    alt = np.array([0, 350, 600, 900, 1500, 2300, 3200, 3900, 6500]); col = np.array([[150,152,112],[158,154,116],[160,150,112],[146,136,102],[138,122,98],[142,126,110],[160,150,142],[214,214,218],[246,248,252]], float)
    im = np.stack([np.interp(hz, alt, col[:, i]) for i in range(3)], -1); img = Image.fromarray(im.astype(np.uint8)); dr = ImageDraw.Draw(img)
    C = {0:(124,138,92),1:(74,122,150),2:(140,146,100),3:(104,118,80),4:(108,146,92),5:(190,182,168),6:(150,150,150),7:(116,140,96),8:(142,152,96),9:(132,130,96),10:(176,170,160)}
    for g, c in sorted(pol, key=lambda q: -q[0].area):
        for q in (g.geoms if hasattr(g, 'geoms') else [g]):
            if q.geom_type == 'Polygon' and q.area*s*s > 1.5 and not (q.area > 4e6 and c in (0, 3, 9)): dr.polygon(PX(q.exterior.coords), fill=C[c])
    a = np.asarray(img).astype(np.float32); den = np.zeros((hh, w), np.float32); ix = ((cen[:, 0]-x0)*s).astype(int).clip(0, w-1); iy = ((y1-cen[:, 1])*s).astype(int).clip(0, hh-1)
    np.add.at(den, (iy, ix), area*s*s); den = np.clip(gaussian_filter(den, .7)*1.5, 0, .85)[..., None]; a = a*(1-den) + np.array([186, 176, 164])*den
    gy_, gx_ = np.gradient(gaussian_filter(hz, .8), 1/s); som = np.clip((1 + gx_*.75 + gy_*.75)/np.sqrt(1 + gx_**2 + gy_**2), .45, 1.45)[..., None]
    a = np.clip(a*(.35 + .65*som), 0, 255); img = Image.fromarray(a.astype(np.uint8)); dr = ImageDraw.Draw(img)
    for g, n, k in lineas['rio']:
        if k == 'river': dr.line(PX(g.coords), fill=(92, 132, 152), width=2)
    for lim, cc, an in ((4, (150,146,140), 1), (3, (206,200,188), 1), (2, (228,214,176), 1), (1, (236,196,112), 2), (0, (240,176,84), 2)):
        for g, cv, *_ in grafo:
            if cv == lim: dr.line(PX(g.coords), fill=cc, width=an)
    img.save(f'{OUT}/base.jpg', quality=86, optimize=True, progressive=True)
    escribe('relieve.json', dict(x0=x0, y0=y0, x1=x1, y1=y1, paso=p, nx=nx, ny=ny, f=.5)); log('base.jpg', os.path.getsize(f'{OUT}/base.jpg')//1024, 'KB', img.size)

def empaqueta(tes, rel, preg):
    for f in os.listdir(OUT):
        if f.startswith('c_'): os.remove(f'{OUT}/{f}')
    paq = defaultdict(list); indice = {}
    u = np.arange(33)*T/32
    for (tx, ty), q in tes.items():
        if not (q['b'] or q['r'] or q['g']): continue
        if not preg.intersects(box(tx*T, ty*T, tx*T+T, ty*T+T)): continue
        X, Y = np.meshgrid(tx*T + u, ty*T + u); h = np.round(rel.en(X.ravel(), Y.ravel())*10).astype(int); q.pop('ni')
        h[1:] = np.diff(h); q['h'] = h.tolist(); paq[tx//PK, ty//PK].append((tx, ty, gzip.compress(json.dumps(q, ensure_ascii=False, separators=(',', ':')).encode(), 9)))
    tot = 0
    for (a, b), L in paq.items():
        n = f'c_{a}_{b}.bin'; o = 0
        with open(f'{OUT}/{n}', 'wb') as f:
            for tx, ty, z in L: f.write(z); indice[f'{tx},{ty}'] = [o, len(z)]; o += len(z)
        tot += o
    escribe('indice.json', dict(T=T, PK=PK, t=indice)); log('teselas', len(indice), 'paquetes', len(paq), tot//2**20, 'MB')

if __name__ == '__main__': main()

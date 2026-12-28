"""Santiago a Bordo · GeoIAN · Monumentos Nacionales de la Región Metropolitana.
Fuente: Consejo de Monumentos Nacionales, publicado en Líneas de Base Públicas (MMA), licencia CC0, datos al 25-07-2024."""
import io, json, re, sys, zipfile

MILITAR = re.compile(r'Escuela de Infanter|Aviación Militar|Regimiento|Base Aérea|Escuela Militar', re.I)   # recintos militares: no van al juego
MEMORIA = re.compile(r'Sitio de Memoria|centro (clandestino )?de detención|Campo de Prisioneros|Londres 38|Villa Grimaldi|Nido (18|20)|Víctor Jara|José Domingo Cañas|Patio N°29', re.I)

def limpia(crudos):
    """Solo la RM, sin recintos militares y un punto por nombre (el catastro repite polígonos)."""
    vistos, out = set(), []
    for r in crudos:
        p = r['props']; n = ' '.join(p['nombre'].split()); k = n.lower()
        if 'Metropolitana' not in p['region'] or MILITAR.search(n) or k in vistos: continue
        vistos.add(k)
        e = dict(n=n, k=p['categoria'], c=p['comuna'], d=p['decreto'].split('. Publicado')[0], lon=r['lon'], lat=r['lat'])
        if MEMORIA.search(n): e['mem'] = 1
        out.append(e)
    return sorted(out, key=lambda e: (e['c'], e['n']))

def escribe(crudos):
    m = limpia(crudos); assert m, 'Sin registros: no se escribe el archivo'
    print('monumentos:', len(m), '| sitios de memoria:', sum('mem' in e for e in m))
    json.dump(dict(fuente='Consejo de Monumentos Nacionales, vía Líneas de Base Públicas (MMA)', url=URL, licencia='CC0', datos='25-07-2024', m=m),
              open('data/monumentos.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

URL = 'https://lineasdebasepublicas.mma.gob.cl/datos_abiertos/dataset/e39c3727-7f47-45a6-b363-6ac74b574ad4/resource/fa7a8b24-915a-49f9-917c-d7e74cb76ee3/download/monumentos-nacionales_shapefile.zip'
def descarga():
    import requests, shapefile
    from pyproj import CRS, Transformer
    from shapely import make_valid
    from shapely.geometry import shape
    from shapely.ops import transform
    r = requests.get(URL, timeout=180, headers={'User-Agent': 'santiago-a-bordo (GeoIAN)'}); r.raise_for_status()
    z = zipfile.ZipFile(io.BytesIO(r.content))
    nombres = {n.lower(): n for n in z.namelist()}
    salida = []
    for shp in [n for n in z.namelist() if n.lower().endswith('.shp')]:
        base = shp[:-4]
        parte = lambda e: io.BytesIO(z.read(nombres[(base + e).lower()]))
        enc = parte('.cpg').read().decode().strip() if (base + '.cpg').lower() in nombres else 'utf-8'
        lector = shapefile.Reader(shp=parte('.shp'), shx=parte('.shx'), dbf=parte('.dbf'), encoding=enc, encodingErrors='replace')
        crs = CRS.from_wkt(parte('.prj').read().decode('utf-8', 'replace'))
        a84 = Transformer.from_crs(crs, 4326, always_xy=True).transform
        print(shp, len(lector), crs.name, [f[0] for f in lector.fields[1:]])
        for sr in lector.iterShapeRecords():
            if not sr.shape.points: continue
            p = transform(a84, make_valid(shape(sr.shape.__geo_interface__))).representative_point()
            if not (-71.75 < p.x < -69.75 and -34.35 < p.y < -32.9): continue
            props = {k: str(v).strip() for k, v in sr.record.as_dict().items()}
            if len(salida) < 3: print(props)
            salida.append(dict(capa=base.split('/')[-1], lon=round(p.x, 6), lat=round(p.y, 6), props=props))
    return salida

if __name__ == '__main__':
    if '--limpiar' in sys.argv: escribe(json.load(open('data/monumentos.json', encoding='utf-8'))['m'])
    else: escribe(descarga())

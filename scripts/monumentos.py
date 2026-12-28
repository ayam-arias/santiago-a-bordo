"""Santiago a Bordo · GeoIAN · Monumentos Nacionales de la Región Metropolitana.
Fuente: Consejo de Monumentos Nacionales, publicado en Líneas de Base Públicas (MMA), licencia CC0, datos al 25-07-2024."""
import io, json, zipfile, requests, shapefile
from pyproj import CRS, Transformer
from shapely import make_valid
from shapely.geometry import shape
from shapely.ops import transform

URL = 'https://lineasdebasepublicas.mma.gob.cl/datos_abiertos/dataset/e39c3727-7f47-45a6-b363-6ac74b574ad4/resource/fa7a8b24-915a-49f9-917c-d7e74cb76ee3/download/monumentos-nacionales_shapefile.zip'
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
print('en el recuadro de la RM:', len(salida))
assert salida, 'Sin registros: no se escribe el archivo'
json.dump(dict(fuente='Consejo de Monumentos Nacionales, vía Líneas de Base Públicas (MMA)', url=URL, licencia='CC0', datos='25-07-2024', m=salida),
          open('data/monumentos.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

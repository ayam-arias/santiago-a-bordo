#!/usr/bin/env python3
"""Imagen satelital, cobertura de suelo y relieve fino de la Región Metropolitana.
- Sentinel-2 L2A (Copernicus, ESA), mediana de escenas despejadas de primavera. Catálogo: Earth Search (Element 84), archivos en AWS.
- ESA WorldCover 2021 v200, 10 m (CC BY 4.0).
- Terrain Tiles de AWS, zoom 12.
Salidas en data/: sat.jpg, sat/x_y.jpg (10 m por píxel), cobertura.bin.gz (50 m), relieve100.bin.gz (100 m), imagen.json.
Uso: python scripts/imagen.py"""
import gzip, io, json, math, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, requests
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from PIL import Image
os.environ.update(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='3', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', VSI_CACHE='TRUE')
LAT0, LON0, R = -33.4372, -70.6506, 6378137.0; K = math.cos(math.radians(LAT0)); m = lambda a: math.log(math.tan(math.pi/4 + math.radians(a)/2))
CRS = f'+proj=merc +lon_0={LON0} +k={K} +x_0=0 +y_0={-m(LAT0)*R*K} +a={R} +b={R} +units=m +no_defs'
M = json.load(open('data/relieve.json')); X0, Y0, X1, Y1 = M['x0'], M['y0'], M['x1'], M['y1']
CX0, CY0, N, PASO, LADO = -30720, -35840, 14, 10, 512        # zona de detalle: 14 × 14 cuadros de 5,12 km
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)
lon = lambda x: LON0 + math.degrees(x/(R*K)); lat = lambda y: math.degrees(2*math.atan(math.exp(y/(R*K)+m(LAT0)))-math.pi/2)
INI, FIN = os.environ.get('INI', '2026-10-05'), os.environ.get('FIN', '2026-12-05')

def busca():
    q = dict(collections=['sentinel-2-l2a'], bbox=[lon(X0), lat(Y0), lon(X1), lat(Y1)], datetime=f'{INI}T00:00:00Z/{FIN}T23:59:59Z', limit=200, query={'eo:cloud_cover': {'lt': 25}})
    r = requests.post('https://earth-search.aws.element84.com/v1/search', json=q, timeout=90); r.raise_for_status(); T = {}
    for f in r.json()['features']:
        p = f['properties']; T.setdefault(p.get('grid:code') or f['id'].split('_')[1], []).append((p['eo:cloud_cover'], p['datetime'][:10], f['assets']['visual']['href'], f['assets']['scl']['href']))
    for k in T: T[k].sort(); T[k] = T[k][:6]
    return T
def lee(url, x0, y1, w, h, res, met, n=3):
    for i in range(4):
        try:
            with rasterio.open(url) as s, WarpedVRT(s, crs=CRS, transform=from_origin(x0, y1, res, res), width=w, height=h, resampling=met, nodata=0) as v: return v.read(list(range(1, n+1)))
        except Exception as e: err = e; time.sleep(4*(i+1))
    log('sin leer', url, err); return None
def mosaico(T, x0, y1, w, h, res):
    capas = [np.zeros((h, w, 3), np.uint8) for _ in range(6)]; ok = [np.zeros((h, w), bool) for _ in range(6)]
    def una(a):
        k, i, (cl, f, vis, scl) = a; v = lee(vis, x0, y1, w, h, res, Resampling.average if res > 15 else Resampling.bilinear); s = lee(scl, x0, y1, w, h, res, Resampling.nearest, 1)
        if v is None or s is None: return
        s = s[0]; b = (v.sum(0) > 0) & ~np.isin(s, (0, 1, 3, 8, 9, 10)); u = b & ~ok[i]; capas[i][u] = v.transpose(1, 2, 0)[u]; ok[i] |= u
    trabajos = [(k, i, e) for k in T for i, e in enumerate(T[k])]
    for i in range(6):
        with ThreadPoolExecutor(3) as ex: list(ex.map(una, [t for t in trabajos if t[1] == i]))
        log('capa', i, f'{ok[i].mean():.2f}')
    o = np.zeros((h, w, 3), np.uint8)
    for a in range(0, h, 256):
        c = np.stack([q[a:a+256] for q in capas]).astype(np.float32); c[~np.stack([q[a:a+256] for q in ok])] = np.nan
        import warnings
        with warnings.catch_warnings(): warnings.simplefilter('ignore'); z = np.nanmedian(c, 0)
        o[a:a+256] = np.nan_to_num(z)
    log('sin dato', f'{(o.sum(2) == 0).mean():.4f}'); return o
def realza(a, lim=None):
    f = a.astype(np.float32)/255; f = np.clip(f*1.22, 0, 1)**.86; g = f.mean(2, keepdims=True); return (np.clip(g+(f-g)*1.12, 0, 1)*255).astype(np.uint8)
def rellena(a):
    from scipy.ndimage import distance_transform_edt
    z = a.sum(2) == 0
    if z.any() and not z.all(): i = distance_transform_edt(z, return_distances=False, return_indices=True); a = a[tuple(i)]
    return a

def main():
    T = busca(); log({k: [(e[1], round(e[0], 1)) for e in v] for k, v in T.items()})
    w = 4096; res = (X1-X0)/w; h = round((Y1-Y0)/res); g = realza(rellena(mosaico(T, X0, Y1, w, h, res))); Image.fromarray(g).save('data/sat.jpg', quality=84, optimize=True, progressive=True); log('sat.jpg', g.shape, os.path.getsize('data/sat.jpg')//1024, 'KB')
    n = N*LADO; c = realza(rellena(mosaico(T, CX0, CY0+n*PASO, n, n, PASO))); os.makedirs('data/sat', exist_ok=True); tot = 0
    for j in range(N):
        for i in range(N): p = f'data/sat/{i}_{j}.jpg'; q = n-(j+1)*LADO; Image.fromarray(c[q:q+LADO, i*LADO:(i+1)*LADO]).save(p, quality=80, optimize=True); tot += os.path.getsize(p)
    log('cuadros de 10 m', tot//1024, 'KB')
    # cobertura de suelo a 50 m (clase más frecuente)
    w5, h5 = round((X1-X0)/50), round((Y1-Y0)/50); cob = np.zeros((h5, w5), np.uint8)
    for la in range(math.floor(lat(Y0)/3)*3, math.floor(lat(Y1)/3)*3+1, 3):
        for lo in range(math.floor(lon(X0)/3)*3, math.floor(lon(X1)/3)*3+1, 3):
            u = f"/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{'S' if la < 0 else 'N'}{abs(la):02d}{'W' if lo < 0 else 'E'}{abs(lo):03d}_Map.tif"; v = lee(u, X0, Y1, w5, h5, 50, Resampling.mode, 1)
            if v is not None: cob = np.where(cob == 0, v[0], cob)
    log('cobertura', {int(a): int(b) for a, b in zip(*np.unique(cob, return_counts=True))}); open('data/cobertura.bin.gz', 'wb').write(gzip.compress(cob[::-1].tobytes(), 9, mtime=0))
    # relieve de 100 m
    z = 12; k = 2**z*256; px = lambda lo: (lo+180)/360*k; py = lambda la: (1-math.log(math.tan(math.radians(la))+1/math.cos(math.radians(la)))/math.pi)/2*k
    a, b, d, e = int(px(lon(X0))//256), int(px(lon(X1))//256), int(py(lat(Y1))//256), int(py(lat(Y0))//256); H = np.zeros(((e-d+1)*256, (b-a+1)*256), np.float32); S = requests.Session()
    def baja(t):
        for i in range(5):
            try: r = S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{t[0]}/{t[1]}.png', timeout=40); r.raise_for_status(); q = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB'), np.float32); H[(t[1]-d)*256:(t[1]-d+1)*256, (t[0]-a)*256:(t[0]-a+1)*256] = q[..., 0]*256+q[..., 1]+q[..., 2]/256-32768; return
            except Exception as ex: err = ex; time.sleep(2*(i+1))
        raise RuntimeError(err)
    with ThreadPoolExecutor(12) as ex: list(ex.map(baja, [(x, y) for x in range(a, b+1) for y in range(d, e+1)]))
    from scipy.ndimage import gaussian_filter, map_coordinates
    H = gaussian_filter(H, 1.1); nx, ny = round((X1-X0)/100)+1, round((Y1-Y0)/100)+1; xs = np.array([px(lon(X0+i*100)) for i in range(nx)])-a*256-.5; ys = np.array([py(lat(Y0+j*100)) for j in range(ny)])-d*256-.5
    o = map_coordinates(H, np.meshgrid(ys, xs, indexing='ij'), order=1, mode='nearest'); q = np.round(np.clip(o, 0, 8000)*2).astype(np.int16); dq = np.diff(q, axis=1, prepend=0).astype('<i2'); open('data/relieve100.bin.gz', 'wb').write(gzip.compress(dq.tobytes(), 9, mtime=0))
    json.dump(dict(x0=CX0, y0=CY0, n=N, lado=LADO, paso=PASO, cob=[w5, h5, 50], rel=[nx, ny, 100, .5], escenas=sorted({e[1] for v in T.values() for e in v}), generado=time.strftime('%Y-%m-%d'), fuentes=['Contiene datos modificados de Copernicus Sentinel (2026)', '© ESA WorldCover project 2021, contiene datos modificados de Copernicus Sentinel (2021), CC BY 4.0', 'Terrain Tiles en AWS (SRTM y otros)']), open('data/imagen.json', 'w'), ensure_ascii=False); log('relieve', q.shape, os.path.getsize('data/relieve100.bin.gz')//1024, 'KB')
if __name__ == '__main__': main()

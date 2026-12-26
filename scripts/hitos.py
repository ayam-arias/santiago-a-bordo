#!/usr/bin/env python3
"""Arma data/hitos.json: ubica cada hito en los datos de OpenStreetMap (data/nombres.json).
La coordenada aproximada solo sirve para desambiguar; la posición final es la del dato.
Uso: python scripts/hitos.py"""
import json, math, re, unicodedata
LAT0, LON0, R = -33.4372, -70.6506, 6378137.0; K = math.cos(math.radians(LAT0)); m = lambda a: math.log(math.tan(math.pi/4 + math.radians(a)/2))
P = lambda lo, la: (math.radians(lo-LON0)*R*K, (m(la)-m(LAT0))*R*K)
N = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
D = [(x[0], x[1], N(x[2]), x[2], x[3], x[4] if len(x) > 4 else None) for x in json.load(open('data/nombres.json', encoding='utf8'))]
C, B, S, T, G, U, Q = 'Casco histórico', 'Barrios y cultura', 'Íconos de la ciudad', 'Templos', 'Cerros y naturaleza', 'Universidades y ciencia', 'Comunas y pueblos'
# id, nombre, categoría, patrón, lon, lat, radio de búsqueda (m), artículo de Wikipedia, extras (m maqueta, r radio sin edificios, h altura del rótulo, g giro, o opciones)
H = [
('moneda','Palacio de La Moneda',C,r'palacio de la moneda$',-70.6538,-33.4430,400,'Palacio de La Moneda',dict(h=30)),
('bandera','Bandera Bicentenario',C,r'^bandera bicentenario',-70.6540,-33.4452,350,None,dict(m='bandera',h=70,s=0,t='Mástil y bandera monumental en el eje de la Alameda, frente a la Plaza de la Ciudadanía.')),
('constitucion','Plaza de la Constitución',C,r'plaza de la constitucion',-70.6538,-33.4418,300,'Plaza de la Constitución (Santiago de Chile)',{}),
('armas','Plaza de Armas',C,r'plaza de armas de santiago',-70.6506,-33.4378,300,'Plaza de Armas de Santiago',dict(m='plaza',s=0,g=7,h=16)),
('catedral','Catedral Metropolitana',T,r'catedral metropolitana',-70.6516,-33.4376,300,'Catedral Metropolitana de Santiago de Chile',dict(m='catedral2',r=45,h=52,g=97,dz=39,caja=[46,104])),
('correo','Correo Central',C,r'correo central|correos de chile',-70.6505,-33.4371,250,'Edificio del Correo Central de Santiago',dict(m='correo',r=22,h=30,g=6,caja=[34,50],o=dict(w=33,d=50))),
('mhn','Museo Histórico Nacional',C,r'museo historico nacional',-70.6503,-33.4372,250,'Museo Histórico Nacional (Chile)',dict(m='audiencia',r=18,h=36,g=6,caja=[34,34])),
('portal','Portal Fernández Concha',C,r'portal fernandez concha',-70.6504,-33.4386,250,'Portal Fernández Concha',dict(m='portal',r=44,h=34,g=186,caja=[112,40],t='Edificio con arquería en el costado sur de la Plaza de Armas, levantado en 1871 y remodelado hacia 1930. Su planta baja reúne tiendas y locales de comida. Fuente: Wikipedia, "Portal Fernández Concha".')),
('municipalidad','Municipalidad de Santiago',C,r'ilustre municipalidad de santiago',-70.6502,-33.4370,250,'Palacio Consistorial de Santiago',dict(m='municipalidad',r=20,h=24,g=6,caja=[36,32],e=.9)),
('heroes','Monumento a los Héroes de La Concepción',S,r'heroes de la concepcion',-70.6593,-33.4459,400,None,dict(m='heroes',s=0,h=16,t='Conjunto escultórico en el eje de la Alameda, en el sector de Los Héroes.')),
('toldos','Los toldos azules de Estación Central',B,r'barrio meiggs',-70.6790,-33.4510,900,None,dict(s=0,h=10,xy=[-2638,-1553],t='Comercio callejero bajo toldos azules en el entorno de la estación. Es una escena representativa: entre 2025 y 2026 las municipalidades de Santiago y Estación Central informaron el retiro de cientos de toldos, y el sector ha seguido cambiando. Para conversar: ¿cómo se comparte la vereda entre quienes trabajan, compran y caminan? Fuente: The Clinic, 15-11-2025.')),
('peluqueria','Peluquería Francesa, Barrio Yungay',B,r'peluqueria francesa',-70.6741,-33.4409,500,None,dict(h=14,t='Local tradicional en una esquina del Barrio Yungay, uno de los barrios patrimoniales del poniente de Santiago.')),
('casacolorada','Casa Colorada',C,r'casa colorada',-70.6495,-33.4383,300,'Casa Colorada',dict(m='casaColorada',r=20,h=16,g=186,caja=[30,30])),
('congreso','Ex Congreso Nacional',C,r'(ex|palacio).*congreso',-70.6530,-33.4383,350,'Palacio del ex Congreso Nacional',dict(h=26)),
('precolombino','Museo Chileno de Arte Precolombino',C,r'precolombino',-70.6523,-33.4389,300,'Museo Chileno de Arte Precolombino',dict(m='precolombino',r=24,h=20,g=-84,caja=[44,46])),
('municipal','Teatro Municipal',C,r'teatro municipal de santiago|teatro municipal$|municipal de santiago',-70.6476,-33.4408,300,'Teatro Municipal de Santiago',dict(h=30)),
('sanfrancisco','Iglesia de San Francisco',T,r'iglesia.*san francisco',-70.6474,-33.4435,300,'Iglesia de San Francisco (Santiago de Chile)',dict(m='sanFrancisco',r=34,h=50,g=188,dz=14,e=.92)),
('parislondres','Barrio París-Londres',B,r'paris.{0,3}londres|londres 38',-70.6479,-33.4446,300,'Barrio París-Londres',{}),
('bnacional','Biblioteca Nacional',C,r'biblioteca nacional',-70.6455,-33.4421,350,'Biblioteca Nacional de Chile',dict(h=30)),
('santalucia','Cerro Santa Lucía',G,r'cerro santa lucia',-70.6436,-33.4405,350,'Cerro Santa Lucía',dict(m='castillo',h=30,s=0,g=10,cima=170)),
('mercado','Mercado Central',C,r'mercado central',-70.6505,-33.4341,300,'Mercado Central de Santiago',dict(h=25)),
('mapocho','Centro Cultural Estación Mapocho',C,r'estacion mapocho',-70.6527,-33.4323,350,'Estación Mapocho',dict(m='mapocho',r=62,h=46,g=75,e=1.1)),
('vega','La Vega Central',B,r'vega central',-70.6497,-33.4290,500,'La Vega Central',{}),
('bellasartes','Museo Nacional de Bellas Artes',B,r'museo nacional de bellas artes',-70.6437,-33.4352,350,'Museo Nacional de Bellas Artes (Chile)',dict(m='bellasArtes',r=52,h=32,g=75,mas=[dict(m='bellasArtes',dx=-82,dy=22,g=255,e=.8)])),
('forestal','Parque Forestal',G,r'parque forestal',-70.6420,-33.4355,900,'Parque Forestal (Santiago)',{}),
('gam','Centro Gabriela Mistral (GAM)',B,r'gabriela mistral',-70.6389,-33.4388,350,'Centro Cultural Gabriela Mistral',dict(h=30)),
('uchile','Casa Central de la Universidad de Chile',U,r'casa central.*universidad de chile|universidad de chile.*casa central',-70.6510,-33.4442,400,'Casa Central de la Universidad de Chile',dict(h=28)),
('puc','Casa Central de la Universidad Católica',U,r'casa central.*catolica|pontificia universidad catolica',-70.6402,-33.4415,400,'Casa Central de la Pontificia Universidad Católica de Chile',dict(h=30)),
('entel','Torre Entel',S,r'torre entel',-70.6575,-33.4447,400,'Torre Entel',dict(m='entel',r=14,h=135)),
('telefonica','Torre Telefónica (Torre Movistar)',S,r'torre telefonica|telefonica|movistar',-70.6330,-33.4384,300,'Torre Telefónica Chile',dict(m='telefonica',r=36,h=165,g=22)),
('baquedano','Plaza Baquedano',S,r'plaza baquedano|plaza italia|plaza dignidad',-70.6345,-33.4370,300,'Plaza Baquedano',dict(m='baquedano',s=0,h=22,xy=[1502,29])),
('bellavista','Barrio Bellavista',B,r'patio bellavista|barrio bellavista|^bellavista$',-70.6345,-33.4335,600,'Barrio Bellavista',{}),
('chascona','La Chascona',B,r'chascona',-70.6346,-33.4311,400,'La Chascona',{}),
('funicular','Funicular de Santiago',G,r'zoologico nacional',-70.6340,-33.4300,900,'Funicular de Santiago',{}),
('virgen','Cerro San Cristóbal y santuario de la Inmaculada',G,r'inmaculada concepcion|virgen.*(cerro|cristobal)|cerro san cristobal',-70.6335,-33.4253,600,'Santuario de la Inmaculada Concepción del Cerro San Cristóbal',dict(m='virgen',h=30,s=0,g=340)),
('teleferico','Teleférico, estación Oasis',G,r'oasis',-70.6190,-33.4195,900,'Teleférico Santiago',{}),
('aviacion','Plaza de la Aviación',S,r'plaza (a|de) la aviacion',-70.6240,-33.4315,700,None,dict(t='Plaza con fuente de agua en el eje de Providencia, parada habitual de los recorridos turísticos.')),
('italia','Barrio Italia',B,r'barrio italia',-70.6255,-33.4460,900,'Barrio Italia (Santiago)',{}),
('costanera','Gran Torre Costanera',S,r'gran torre|costanera center',-70.6066,-33.4172,400,'Gran Torre Costanera',dict(m='granTorre',r=34,h=312,g=54)),
('titanium','Titanium La Portada',S,r'edificio titanium',-70.6045,-33.4166,700,'Titanium La Portada',dict(m='titanium',r=26,h=205,g=74)),
('esculturas','Parque de las Esculturas',B,r'parque de las esculturas',-70.6130,-33.4180,900,'Parque de las Esculturas',{}),
('bicentenario','Parque Bicentenario',G,r'parque bicentenario$',-70.6020,-33.4010,1500,'Parque Bicentenario (Vitacura)',{}),
('arauco','Parque Arauco',S,r'parque arauco',-70.5775,-33.4020,900,None,dict(t='Centro comercial en la avenida Presidente Kennedy, Las Condes, junto al parque Araucano. Aquí comienza el recorrido en bus de dos pisos.')),
('mui','Museo Interactivo Las Condes',B,r'museo interactivo las condes',-70.5955,-33.4180,1800,None,dict(t='Museo interactivo de la comuna de Las Condes, cerca del eje Apoquindo y del barrio El Golf.')),
('dominicos','Iglesia y Pueblito de Los Dominicos',B,r'pueblito.*dominicos|los dominicos',-70.5395,-33.4080,1200,'Pueblito Los Dominicos',dict(h=26)),
('bahai',"Templo Bahá'í de Sudamérica",T,r'baha',-70.5086,-33.4722,1500,'Templo bahaí de Sudamérica',dict(m='bahai',r=24,h=40)),
('estadio','Estadio Nacional',S,r'estadio nacional',-70.6106,-33.4645,600,'Estadio Nacional Julio Martínez Prádanos',dict(m='estadio',r=90,h=50,g=83,o=dict(a=140,b=99))),
('monumental','Estadio Monumental',S,r'estadio monumental|david arellano',-70.6059,-33.5065,600,'Estadio Monumental David Arellano',dict(m='estadio',r=80,h=50,g=80,o=dict(a=130,b=108,c=0xd9d6cd))),
('sancarlos','Estadio San Carlos de Apoquindo',S,r'san carlos de apoquindo|claro arena',-70.5005,-33.3950,900,'Claro Arena',dict(m='estadio',r=75,h=50,g=57,o=dict(a=94,b=76,c=0xb9c2cc,techo=1))),
('ohiggins',"Parque O'Higgins y su elipse",S,r"elipse|parque o.?higgins",-70.6605,-33.4640,900,"Parque O'Higgins",{}),
('arena','Santander Arena (ex Movistar Arena)',S,r'santander arena|movistar arena',-70.6625,-33.4627,900,'Movistar Arena (Santiago)',dict(m='arena',r=48,h=38,e=1.1)),
('hipico','Club Hípico de Santiago',B,r'club hipico',-70.6690,-33.4600,1200,'Club Hípico de Santiago',{}),
('cousino','Palacio Cousiño',B,r'palacio cousi',-70.6575,-33.4517,600,'Palacio Cousiño',dict(m='cousino',r=22,h=22,g=100,caja=[34,24])),
('conchaytoro','Barrio Concha y Toro',B,r'barrio concha y toro|concha y toro|plaza libertad de prensa',-70.6690,-33.4460,600,'Barrio Concha y Toro',{}),
('brasil','Barrio Brasil',B,r'plaza brasil|barrio brasil',-70.6655,-33.4400,600,'Barrio Brasil',{}),
('yungay','Barrio Yungay',B,r'plaza yungay|plaza del roto|barrio yungay',-70.6755,-33.4385,800,'Barrio Yungay',{}),
('central','Estación Central',C,r'^estacion central$',-70.6790,-33.4515,450,'Estación Alameda',dict(m='central',r=30,h=36,g=177,dz=77,xy=[-2637,-1666])),
('planetario','Planetario de la Universidad de Santiago',U,r'planetario',-70.6860,-33.4500,900,'Planetario de la Universidad de Santiago de Chile',dict(m='planetario',r=22,h=28)),
('usach','Universidad de Santiago de Chile',U,r'universidad de santiago de chile$|^usach|eao|artes y oficios',-70.6820,-33.4490,900,'Universidad de Santiago de Chile',{}),
('memoria','Museo de la Memoria y los Derechos Humanos',B,r'museo de la memoria',-70.6797,-33.4398,500,'Museo de la Memoria y los Derechos Humanos',dict(m='memoria',r=34,h=26,g=4,caja=[84,18])),
('quintanormal','Parque Quinta Normal',G,r'quinta normal',-70.6830,-33.4410,700,'Parque Quinta Normal',{}),
('mnhn','Museo Nacional de Historia Natural',U,r'historia natural',-70.6815,-33.4423,600,'Museo Nacional de Historia Natural de Chile',dict(m='naturales',r=40,h=30,g=5,caja=[74,34])),
('lourdes','Basílica de Lourdes',T,r'basilica de lourdes',-70.6905,-33.4350,900,'Basílica de Lourdes (Santiago de Chile)',dict(m='basilica',r=32,h=55,g=-88,dz=26)),
('cementerio','Cementerio General',C,r'cementerio general',-70.6480,-33.4120,900,'Cementerio General de Santiago',{}),
('zoo','Zoológico Nacional',G,r'zoologico nacional|buin zoo.*',-70.6325,-33.4310,700,'Zoológico Nacional de Chile',{}),
('mim','Museo Interactivo Mirador',U,r'museo interactivo mirador|\bmim\b',-70.6118,-33.5196,900,'Museo Interactivo Mirador',{}),
('grimaldi','Parque por la Paz Villa Grimaldi',B,r'grimaldi',-70.5420,-33.4640,1200,'Villa Grimaldi',{}),
('nunoa','Plaza Ñuñoa',Q,r'plaza nunoa',-70.5935,-33.4555,900,'Plaza Ñuñoa',{}),
('votivo','Templo Votivo de Maipú',T,r'votivo|basilica.*carmen.*maipu|santuario nacional',-70.7665,-33.5115,1200,'Templo Votivo de Maipú',dict(m='votivo',r=45,h=100,g=90,dz=15)),
('renca','Cerro Renca',G,r'cerro renca',-70.7150,-33.3890,2500,'Cerro Renca',{}),
('chena','Pucará de Chena',G,r'pucara|cerro.*chena',-70.7200,-33.6050,4500,'Pucará de Chena',{}),
('sanbernardo','Plaza de Armas de San Bernardo',Q,r'plaza de armas',-70.7045,-33.5925,900,'San Bernardo (Chile)',{}),
('puentealto','Plaza de Armas de Puente Alto',Q,r'plaza de armas|plaza.*puente alto|manuel rodriguez',-70.5760,-33.6100,900,'Puente Alto',{}),
('conchatoro','Viña Concha y Toro, Pirque',Q,r'concha y toro',-70.5740,-33.6370,3000,'Viña Concha y Toro',{}),
('sanjose','San José de Maipo',Q,r'plaza de armas|plaza.*san jose',-70.3520,-33.6420,1500,'San José de Maipo',{}),
('yeso','Embalse El Yeso',G,r'embalse el yeso|el yeso',-70.0850,-33.6500,9000,'Embalse El Yeso',{}),
('farellones','Farellones',G,r'farellones',-70.3130,-33.3540,4000,'Farellones (Chile)',{}),
('yerbaloca','Santuario de la Naturaleza Yerba Loca',G,r'yerba loca',-70.3000,-33.2800,16000,'Santuario de la naturaleza Yerba Loca',{}),
('plomo','Cerro El Plomo',G,r'cerro (el )?plomo|^el plomo',-70.2140,-33.2370,5000,'Cerro El Plomo',{}),
('buin','Plaza de Armas de Buin',Q,r'plaza de armas',-70.7420,-33.7320,1200,'Buin',{}),
('santarita','Viña Santa Rita, Alto Jahuel',Q,r'santa rita|museo andino',-70.6830,-33.7280,4000,'Viña Santa Rita',{}),
('paine','Plaza de Paine',Q,r'plaza',-70.7410,-33.8080,1200,'Paine',{}),
('talagante','Plaza de Armas de Talagante',Q,r'plaza de armas|plaza',-70.9290,-33.6640,1000,'Talagante',{}),
('islamaipo','Isla de Maipo',Q,r'plaza de armas|plaza',-70.8990,-33.7510,1500,'Isla de Maipo',{}),
('pomaire','Pomaire',Q,r'pomaire',-71.1530,-33.6500,2500,'Pomaire',{}),
('melipilla','Plaza de Armas de Melipilla',Q,r'plaza de armas|plaza',-71.2150,-33.6860,900,'Melipilla',{}),
('curacavi','Plaza de Curacaví',Q,r'plaza presidente balmaceda',-71.1300,-33.4020,3000,'Curacaví',{}),
('colina','Plaza de Colina',Q,r'plaza',-70.6740,-33.2020,1500,'Colina (Chile)',{}),
('tiltil','Tiltil y el monumento a Manuel Rodríguez',Q,r'manuel rodriguez|plaza|til.?til',-70.9270,-33.0850,2500,'Tiltil',{}),
('caren','Laguna Carén',G,r'laguna caren|parque.*caren',-70.8450,-33.4330,5000,'Laguna Carén',{}),
]
BAR = [('Barrio Lastarria',r'lastarria',-70.6385,-33.4375,500),('Bellas Artes',r'^bellas artes$|barrio bellas artes',-70.6440,-33.4365,500),('Barrio Bellavista',r'bellavista',-70.6345,-33.4330,700),('París-Londres',r'paris.{0,3}londres|londres 38',-70.6479,-33.4446,300),('Barrio Yungay',r'yungay',-70.6755,-33.4385,800),('Barrio Brasil',r'brasil',-70.6655,-33.4400,600),('Barrio Concha y Toro',r'concha y toro',-70.6690,-33.4460,600),('Barrio Italia',r'barrio italia',-70.6255,-33.4460,900),('Barrio Dieciocho',r'dieciocho|palacio cousi',-70.6570,-33.4500,700),('Barrio República',r'republica',-70.6680,-33.4500,700),('Barrio Franklin',r'franklin|persa bio|biobio',-70.6440,-33.4740,900),('Barrio Meiggs',r'meiggs',-70.6770,-33.4530,900),('Barrio Patronato',r'patronato',-70.6430,-33.4290,700),('Sanhattan',r'sanhattan|el golf',-70.6000,-33.4160,1200),('Barrio Cívico',r'barrio civico|plaza de la ciudadania',-70.6540,-33.4445,500)]
def busca(pat, lo, la, rad):
    x, y = P(lo, la); c = []
    for d in D:
        q = math.hypot(d[0]-x, d[1]-y)
        if q <= rad and re.search(pat, d[2]): c.append((q - (250 if d[5] else 0) + len(d[2])*2 + (300 if 'place_of_worship' not in d[4] and False else 0), d))
    return min(c, key=lambda v: v[0])[1] if c else None
def cima(x, y, rad):
    # punto más alto del relieve alrededor del hito
    import gzip
    I = json.load(open('data/indice.json')); b = (-1, x, y)
    for tx in range(int((x-rad)//1000), int((x+rad)//1000)+1):
        for ty in range(int((y-rad)//1000), int((y+rad)//1000)+1):
            o, n = I['t'][f'{tx},{ty}']; f = open(f"data/c_{tx//I['PK']}_{ty//I['PK']}.bin", 'rb'); f.seek(o); h = json.loads(gzip.decompress(f.read(n)))['h']; a = 0
            for j in range(33):
                for i in range(33):
                    a += h[j*33+i]; u, v = tx*1000+i*31.25, ty*1000+j*31.25
                    if math.hypot(u-x, v-y) < rad: b = max(b, (a, u, v))
    return round(b[1]), round(b[2])
out, falta = [], []
for i, n, k, pat, lo, la, rad, w, ex in H:
    d = busca(pat, lo, la, rad)
    if not d: falta.append(i); continue
    e = dict(id=i, n=n, k=k, x=d[0], y=d[1]); e.update(ex)
    if 'xy' in e: e['x'], e['y'] = e.pop('xy')
    if 'cima' in e: e['x'], e['y'] = cima(e['x'], e['y'], e.pop('cima'))
    if w: e['w'] = w
    if d[5]: e['dim'] = d[5]
    out.append(e); print(f"{i:14} {d[3][:46]:48} {d[4]:30} {d[5] or ''} {round(math.hypot(d[0]-P(lo,la)[0], d[1]-P(lo,la)[1]))} m")
print('SIN DATO:', falta)
barr = []
for n, pat, lo, la, rad in BAR:
    d = busca(pat, lo, la, rad); x, y = (d[0], d[1]) if d else map(round, P(lo, la)); barr.append(dict(n=n, x=x, y=y)); print(n, '->', d[3] if d else 'centro aproximado')
ids = {e['id'] for e in out}; F = lambda L: [i for i in L if i in ids]
tours = [dict(n='De Parque Arauco al centro', t='Parques, el cerro San Cristóbal, el casco histórico y la torre más alta de la ciudad. Inspirado en el circuito turístico de dos pisos.', cir=1, p=F(['arauco','bicentenario','teleferico','bellavista','armas','constitucion','santalucia','aviacion','costanera','mui'])),
 dict(n='Casco histórico y barrios', t='Del Barrio Cívico a los barrios Brasil, Yungay y Concha y Toro, con la Quinta Normal, Estación Central y el Parque O\'Higgins.', cir=1, p=F(['moneda','congreso','armas','mercado','mapocho','bellasartes','gam','sanfrancisco','entel','brasil','yungay','quintanormal','central','conchaytoro','hipico','ohiggins'])),
 dict(n='De Maipú a la precordillera', t='Templo Votivo, estadios, ciencia y el Templo Bahá\'í: el Gran Santiago de poniente a oriente.', cir=0, p=F(['votivo','central','estadio','monumental','mim','grimaldi','bahai','dominicos']))]
json.dump(dict(hitos=out, barrios=barr, tours=tours), open('data/hitos.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

# Santiago a Bordo · by GeoIAN

Cultura y patrimonio de la Región Metropolitana de Santiago en un gemelo digital jugable. Sirve para recorrer el patrimonio, enseñar geomática y explorar cómo se distribuyen el transporte y los servicios en las 52 comunas.

**Abrir:** https://ayam-arias.github.io/santiago-a-bordo/

![Vista de Santiago a Bordo](assets/captura.jpg)

## Qué hace

| Modo | Para qué sirve |
|---|---|
| Recorridos patrimoniales | Seis recorridos que avanzan solos, con relato: casco histórico, barrios, museos y memoria, templos, cerros y parques, y pueblos. Desde el aire o por la calle. Enlace directo: `?recorrido=casco&vista=pie` |
| Conducir | Calles reales con sentido de tránsito, GPS, tránsito simulado, pasajeros y cuatro vehículos |
| Bus turístico | Tres recorridos en un bus de dos pisos, con audioguía y paradas |
| Sobrevolar | Hitos, barrios históricos, cerros y cordillera |
| Caminar | Recorrido a pie entre peatones, organilleros, vendedores y palomas |
| Santiago desde arriba | Capas de servicios, fichas y comparación de comunas, cobertura, planificador, metro y recorridos RED, descarga en CSV |
| Noche de los museos | Cuatro circuitos nocturnos por museos marcados con haces de luz; cada visita entrega un sello dorado |
| Modo cine | Nueve tomas de cámara, sin interfaz, de la cordillera al centro |
| Comunidad | Misiones de sellos, memoria de tu comuna, ranking y opiniones |
| Patrimonio oficial | Museos, bibliotecas, archivos y patrimonio inmaterial de la IDE Patrimonio, por comuna |
| Monumentos Nacionales | Capa oficial del Consejo de Monumentos Nacionales: lista por comuna, aviso al pasar, Google Maps y KML. Los sitios de memoria no suman puntaje |
| Llevar rutas al celular | Las rutas del bus y de los museos en Google Maps (por tramos) o en KML para Google Earth y My Maps |

**Pasaporte patrimonial.** Reúne 187 lugares, 110 de ellos museos o casas museo publicados en OpenStreetMap. Los sellos son dibujos propios, inspirados en los pasaportes patrimoniales; no son timbres oficiales. Antes de una visita real, confirme horarios y estado de cada museo.

**Cuenta opcional.** Se puede jugar sin cuenta. Con apodo y PIN de 4 a 6 números, la misma cuenta de Topoblox guarda sellos y puntos en la nube. No pide nombre, correo ni dirección. El avance se puede borrar desde el pasaporte.

**Idiomas.** Español, inglés y portugués de Brasil, desde la portada o Ajustes (`?lang=en`, `?lang=pt`). Los nombres de calles, lugares y museos se muestran como en la fuente. Las frases nuevas se agregan en `js/textos.js`.

**Misiones y memoria de comuna.** La misión principal es completar los 187 sellos; también hay misiones por tema. Elegir comuna es opcional: el juego recuerda las comunas visitadas y muestra los sellos que faltan en la tuya.

**Ranking.** Lista a los jugadores con cuenta según sus sellos. Una comuna aparece cuando reúne al menos 3 jugadores. El avance lo informa cada navegador, así que es un juego y no una certificación.

**Opiniones.** Se envían sin cuenta y se muestran solo después de ser aprobadas por el autor (columna `publicar` de la tabla `tb_comentarios`).

## Uso

Abra el enlace. Para usarlo sin publicar, ejecute `python -m http.server` en esta carpeta y abra `http://localhost:8000`. Requiere un navegador actual con WebGL 2.

Controles: WASD o flechas, espacio (freno de mano), H (bocina), C (cámara), V (bajar o subir), R (volver a la calle). En el aire: arrastrar, botón derecho para girar y rueda para acercar. En celular aparecen joystick y pedales.

## Gráficos y física

El juego aplica doce técnicas, cada una con su interruptor en Ajustes: ruido procedural, relieve de superficie, rugosidad, oclusión ambiental, sombras suaves, luz a través de las hojas, reflejo en el agua, cáusticas, filo de luz, bruma del valle, resplandor y color ACES. El botón "Comparar uno por uno" (o `?comparar` en la dirección) las enciende de 0 a 12 con una toma fija para cada una.

| Nivel | Para | Incluye |
|---|---|---|
| Alta | Tarjeta gráfica dedicada | Todo, con reflejo de la ciudad en el agua y oclusión fina |
| Media | Notebook con gráficos integrados | Bruma, resplandor y color; el agua refleja solo el cielo |
| Celular | Teléfonos | Materiales, sombras, niebla simple y color; sin resplandor ni física de choques |

En los recorridos se suma una ambientación nocturna (adoquín mojado, faroles, niebla baja, cámara al hombro con encuadre equivalente a 35 mm y etalonaje de color), con su botón "Noche con faroles". Es representativa: no describe el pavimento ni el alumbrado reales.

El juego elige el nivel según el equipo y lo baja si no llega a 30 cuadros por segundo. Las texturas se generan por código. La luz a través de las hojas, las cáusticas y la bruma son aproximaciones visuales, no simulaciones físicas ni datos de calidad del aire.

El personaje a pie tiene cuerpo redondeado y articulado (caderas, rodillas, hombros y codos); es una figura representativa hecha por código.

Los vehículos tienen carrocería curva y sombra de contacto, y las intersecciones urbanas muestran pasos de cebra representativos (no son un registro de los cruces reales).

Los choques con conos, basureros, vallas, cajas y autos del tránsito usan Jolt Physics. Esos objetos son representativos. El manejo del vehículo no cambió.

## Datos y fuentes

| Dato | Fuente | Fecha |
|---|---|---|
| Calles, áreas verdes, servicios, árboles, límites comunales | OpenStreetMap, extracto de Geofabrik (ODbL) | ver `data/fuentes.json` |
| Huellas de edificios | Overture Maps, con OSM, Microsoft y Google (ODbL) | versión en `data/fuentes.json` |
| Metro, recorridos y paraderos | GTFS del Directorio de Transporte Público Metropolitano | versión en `data/fuentes.json` |
| Población | INE, Censo 2024 | 2024 |
| Relieve | Terrain Tiles en AWS (SRTM y otros) | sin fecha única |
| Imagen de cerros y cordillera | Contiene datos modificados de Copernicus Sentinel (2026), Sentinel-2 a 10 m en la ciudad | octubre y noviembre de 2026; escenas en `data/imagen.json` |
| Vegetación por zona | ESA WorldCover 2021 (CC BY 4.0) | 2021 |
| Monumentos Nacionales | Consejo de Monumentos Nacionales, vía Líneas de Base Públicas del MMA (CC0) | datos al 25-07-2024 |
| Museos, bibliotecas, archivos y patrimonio inmaterial | IDE Patrimonio, Servicio Nacional del Patrimonio Cultural (sin licencia de reutilización declarada en el servicio) | consultado el 28-12-2026 |
| Museos | OpenStreetMap | ver `data/fuentes.json` |
| Textos de hitos | Wikipedia en español, inglés y portugués (CC BY-SA 4.0) | fecha en cada ficha |

Los datos se regeneran con GitHub Actions cada tres meses (`scripts/pipeline.py`, `scripts/hitos.py`, `scripts/museos.py`, `scripts/fichas.py`). La imagen satelital se rehace a pedido (`scripts/imagen.py`).

## Qué es dato y qué es modelo

- **Dato abierto:** planta de los edificios, trazado de calles, servicios, estaciones, paraderos y población.
- **Modelado:** altura de la mayoría de los edificios (estimada por tipo y tamaño; al tocar uno se indica), relieve suavizado en el plano y porcentajes de cobertura en línea recta.
- **Representativo:** colores, ventanas, techos, árboles de vereda, tránsito, trenes, peatones, vendedores, organilleros, palomas y maquetas de hitos y pasos de cebra. La cantidad y ubicación de cada árbol y cada persona no son un registro.
- **Toldos de Estación Central:** escena representativa del comercio callejero, no un conteo ni su ubicación actual. Los municipios de Santiago y Estación Central informaron retiros masivos entre 2025 y 2026.
- **Museos sin maqueta:** un pendón señala la entrada aproximada y el edificio es el de los datos abiertos.
- **Limitaciones:** puentes, túneles y pasos bajo nivel están a ras de suelo. OpenStreetMap es colaborativo y puede tener omisiones. La población de cada comuna se tomó de una tabla que cita al INE; la suma coincide con el total regional (7.400.741). No usar para navegación real, ingeniería ni emergencias.

## Uso de IA

Parte del código y de los textos se desarrolló con asistencia de Claude (Anthropic). El autor es responsable del contenido.

## Cómo citar

Arias-Carrasco, I. (2026). *Santiago a Bordo: gemelo digital jugable de la Región Metropolitana* (Versión 0.7.0) [Software]. GitHub. https://github.com/ayam-arias/santiago-a-bordo

## Referencias

Directorio de Transporte Público Metropolitano. (2026). *GTFS vigente*. https://www.dtpm.cl/index.php/gtfs-vigente

European Space Agency. (2022). *ESA WorldCover 10 m 2021 v200* [Conjunto de datos]. https://doi.org/10.5281/zenodo.7254221

European Space Agency. (2026). *Copernicus Sentinel-2, imágenes de octubre y noviembre de 2026* [Conjunto de datos]. https://dataspace.copernicus.eu/

Instituto Nacional de Estadísticas. (2025). *Censo de Población y Vivienda 2024*. https://censo2024.ine.gob.cl/

OpenStreetMap. (2026). *Colaboradores de OpenStreetMap*. https://www.openstreetmap.org/copyright

Overture Maps Foundation. (2026). *Buildings*. https://docs.overturemaps.org/

Rouwe, J. (2026). *JoltPhysics.js* (Versión 1.1.2) [Software]. GitHub. https://github.com/jrouwe/JoltPhysics.js

three.js authors. (2025). *three.js* (Versión r180) [Software]. GitHub. https://github.com/mrdoob/three.js

**Más del ecosistema GeoIAN:** [Chile 3D](https://ayam-arias.github.io/chile-3d/) · [Topoblox](https://ayam-arias.github.io/topoblox/) · [Los Bronces](https://ayam-arias.github.io/geo-los-bronces/) · [Portafolio](https://ayam-arias.github.io/)

**Autor:** Ian Arias Carrasco · GeoIAN · [GitHub](https://github.com/ayam-arias) · [LinkedIn](https://www.linkedin.com/in/ian-arias/)

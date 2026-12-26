# Santiago a Bordo · by GeoIAN

Gemelo digital jugable de la Región Metropolitana de Santiago. Sirve para recorrer el patrimonio, enseñar geomática y explorar cómo se distribuyen el transporte y los servicios en las 52 comunas.

**Abrir:** https://ayam-arias.github.io/santiago-a-bordo/

![Vista de Santiago a Bordo](assets/captura.jpg)

## Qué hace

| Modo | Para qué sirve |
|---|---|
| Conducir | Calles reales con sentido de tránsito, GPS, tránsito simulado, pasajeros y cuatro vehículos |
| Bus turístico | Tres recorridos en un bus de dos pisos, con audioguía y paradas |
| Sobrevolar | Hitos, barrios históricos, cerros y cordillera |
| Caminar | Recorrido a pie; los hitos visitados entregan un sello del pasaporte patrimonial |
| Puesto de mando | Capas de servicios, fichas y comparación de comunas, cobertura, planificador, metro y recorridos RED, descarga en CSV |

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

El juego elige el nivel según el equipo y lo baja si no llega a 30 cuadros por segundo. Las texturas se generan por código. La luz a través de las hojas, las cáusticas y la bruma son aproximaciones visuales, no simulaciones físicas ni datos de calidad del aire.

Los choques con conos, basureros, vallas, cajas y autos del tránsito usan Jolt Physics. Esos objetos son representativos. El manejo del vehículo no cambió.

## Datos y fuentes

| Dato | Fuente | Fecha |
|---|---|---|
| Calles, áreas verdes, servicios, árboles, límites comunales | OpenStreetMap, extracto de Geofabrik (ODbL) | ver `data/fuentes.json` |
| Huellas de edificios | Overture Maps, con OSM, Microsoft y Google (ODbL) | versión en `data/fuentes.json` |
| Metro, recorridos y paraderos | GTFS del Directorio de Transporte Público Metropolitano | versión en `data/fuentes.json` |
| Población | INE, Censo 2024 | 2024 |
| Relieve | Terrain Tiles en AWS (SRTM y otros) | sin fecha única |
| Textos de hitos | Wikipedia en español (CC BY-SA 4.0) | fecha en cada ficha |

Los datos se regeneran con GitHub Actions cada tres meses (`scripts/pipeline.py`, `scripts/hitos.py`, `scripts/fichas.py`).

## Qué es dato y qué es modelo

- **Dato abierto:** planta de los edificios, trazado de calles, servicios, estaciones, paraderos y población.
- **Modelado:** altura de la mayoría de los edificios (estimada por tipo y tamaño; al tocar uno se indica), relieve suavizado en el plano y porcentajes de cobertura en línea recta.
- **Representativo:** colores, ventanas, techos, árboles de vereda, tránsito, trenes y maquetas de hitos.
- **Limitaciones:** puentes, túneles y pasos bajo nivel están a ras de suelo. OpenStreetMap es colaborativo y puede tener omisiones. La población de cada comuna se tomó de una tabla que cita al INE; la suma coincide con el total regional (7.400.741). No usar para navegación real, ingeniería ni emergencias.

## Uso de IA

Parte del código y de los textos se desarrolló con asistencia de Claude (Anthropic). El autor es responsable del contenido.

## Cómo citar

Arias-Carrasco, I. (2026). *Santiago a Bordo: gemelo digital jugable de la Región Metropolitana* (Versión 0.2.0) [Software]. GitHub. https://github.com/ayam-arias/santiago-a-bordo

## Referencias

Directorio de Transporte Público Metropolitano. (2026). *GTFS vigente*. https://www.dtpm.cl/index.php/gtfs-vigente

Instituto Nacional de Estadísticas. (2025). *Censo de Población y Vivienda 2024*. https://censo2024.ine.gob.cl/

OpenStreetMap. (2026). *Colaboradores de OpenStreetMap*. https://www.openstreetmap.org/copyright

Overture Maps Foundation. (2026). *Buildings*. https://docs.overturemaps.org/

Rouwe, J. (2026). *JoltPhysics.js* (Versión 1.1.2) [Software]. GitHub. https://github.com/jrouwe/JoltPhysics.js

three.js authors. (2025). *three.js* (Versión r180) [Software]. GitHub. https://github.com/mrdoob/three.js

**Más del ecosistema GeoIAN:** [Chile 3D](https://ayam-arias.github.io/chile-3d/) · [Topoblox](https://ayam-arias.github.io/topoblox/) · [Los Bronces](https://ayam-arias.github.io/geo-los-bronces/) · [Portafolio](https://ayam-arias.github.io/)

**Autor:** Ian Arias Carrasco · GeoIAN · [GitHub](https://github.com/ayam-arias) · [LinkedIn](https://www.linkedin.com/in/ian-arias/)

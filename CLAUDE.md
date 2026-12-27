# Reglas de este repositorio (GeoIAN)

Autor: Ian Arias Carrasco, ingeniero en geomensura y cartografía, docente y divulgador. Marca: GeoIAN.

- Escribir en español de Chile, sin voseo, con comillas dobles "". Referencias en APA 7.
- La marca es "GeoIAN"; "GeoIA" es solo la disciplina. En páginas: "Ian Arias Carrasco". En citas y código: "Ian Arias-Carrasco", ORCID 0009-0000-6518-7572.
- LinkedIn: https://www.linkedin.com/in/ian-arias/ (no usar /in/ian-arias-carrasco).
- Proyecto propio: colores de `geoian.css`. Proyecto para IPLACEX, Santo Tomás, AIEP, Aerocursos o Corvus: colores de esa institución.
- Texto azul marino, nunca blanco, sobre naranja o cian. Los colores de datos y simbología no se cambian por estética.
- Todo sitio debe funcionar en un celular de 375 px, sin desplazamiento horizontal y sin botones tapados.
- No agregar ni cambiar licencias sin preguntar.
- No incluir claves privadas, ni datos personales de estudiantes, clientes u otras personas.
- Cada dato técnico lleva fuente. Distinguir lo medido, lo modelado y lo no confirmado.
- Mantener `README.md` y `CITATION.cff` al día; mismo título, versión y fecha en ambos.
- Antes de subir: abrir la página, revisar errores de consola y probar en escritorio y celular.
- Pedir confirmación antes de borrar, reescribir el historial, renombrar o cambiar la visibilidad del repositorio.

## Reglas propias de Santiago a Bordo

- Sitio estático sin compilación: `index.html`, `css/`, `js/` (módulos) y `lib/` (three.js y Jolt Physics) incluida en el repositorio. No usar CDN.
- Los datos de `data/` los genera GitHub Actions (`datos.yml` y `fichas.yml`). No editarlos a mano: cambiar `scripts/`.
- Mantener las claves del navegador que empiezan con `geoian.santiago.`: guardan sellos y puntos de los jugadores.
- No incluir recintos militares ni datos institucionales. La capa "Carabineros y PDI" solo usa lo publicado en OpenStreetMap.
- No usar marcas ni logos de empresas de buses, tiendas o recintos: solo nombres para ubicar.
- Los hitos son maquetas interpretativas y así debe decirlo la interfaz.
- El modo de análisis se llama "Santiago desde arriba"; no usar "puesto de mando" ni otro lenguaje militar en la interfaz.
- Cuenta en `js/cuenta.js`: usa las funciones `tb_*` de Topoblox. No cambiar la base sin permiso ni subir la clave "service_role". La partida solo toca claves `geoian.santiago.*` y conserva las demás.
- Vendedores, toldos y organilleros se muestran con respeto y como representación. Los peatones siempre se apartan: no se puede golpear a nadie.
- Los sellos y la Noche de los museos son inspirados, no oficiales. El estado de un museo solo se indica con fuente y fecha (`scripts/museos.py`).
- Prueba local: `python -m http.server` en esta carpeta y abrir http://localhost:8000.
- Efectos visuales en `js/efectos.js`: cada técnica tiene un interruptor en `uE` y debe poder apagarse. Física en `js/fisica.js`: si Jolt no carga, el juego debe seguir. No cambiar controles ni velocidad al tocar gráficos.
- Idiomas en `js/idioma.js` y `js/textos.js`: toda frase nueva de la interfaz se agrega al diccionario en inglés y portugués.
- Comunidad en `js/comunidad.js` y `sql/santiago.sql`: la comuna es opcional y las opiniones se publican solo si el autor las aprueba.

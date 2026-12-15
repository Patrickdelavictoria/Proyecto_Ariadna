# Chibis de Ariadna: guía de pixel art

Los personajes de los jugadores son **sprites de pixel art de 48 × 48** (estilo 16 bits), vistos **desde arriba en 4 direcciones**, armados **por piezas** (cuerpo, cara, pelo, ropa, armas…) y con **paletas fijas** que elige cada jugador.

- Los jugadores arman su chibi en **Ficha → Chibi**. Si no tienen uno, se sigue usando su retrato.
- Los DM suben piezas nuevas en **Catálogo → Chibi**, sin tocar código.
- Un objeto puede cambiar el chibi al equiparse (campo «Se ve en el chibi al equiparlo»). Ejemplo: las Botas Excalibur.
- Las criaturas comunes siguen usando su imagen. Los **jefes** pueden tener **tiras de animación** en pixel art (sección 10).

Las piezas que vienen ahora son **provisionales** (hechas por código) para que todo funcione mientras llega el arte de verdad.

## 1. Archivos de trabajo

Se generan con `python3 scripts/chibi-plantillas.py CARPETA`:

| Archivo | Para qué sirve |
|---|---|
| plantilla-hoja.psd | La hoja de 288 × 336 con una capa vacía por cada capa del chibi, la cuadrícula, la línea del suelo y una referencia transparente. |
| guia-hoja.png | La hoja ampliada ×4: qué animación y dirección va en cada cuadro, y el orden de capas. |
| paleta-clave.png | Los colores clave de cada canal, para tomarlos con el cuentagotas. |
| plantilla-jefe.psd | Tira de 6 cuadros de 96 × 96 para jefes. |
| ejemplo-capas | Las piezas provisionales: muestran cómo se ve una hoja terminada. |

## 2. La hoja

Cada capa de cada pieza es **una hoja PNG de 288 × 336 px**: **6 columnas × 7 filas** de cuadros de **48 × 48**.

| Fila | Columnas 1–2 | Columnas 3–6 |
|---|---|---|
| 1 | Quieto mirando abajo (2 cuadros) | Caminar abajo (4) |
| 2 | Quieto mirando arriba | Caminar arriba |
| 3 | Quieto mirando a la derecha | Caminar a la derecha |
| 4 | Izquierda: **déjala vacía** (el juego voltea la derecha) | — |
| 5 | Ataque (cuadros 1–4) | Recibe golpe (cuadros 5–6) |
| 6 | Magia (cuadros 1–4) | Esquiva (cuadros 5–6) |
| 7 | Caer (cuadros 1–3; el último se queda) | Victoria (cuadros 4–6) |

- Las filas 5 a 7 son de pelea y van **mirando a la derecha**; para los enemigos el juego las voltea.
- **Los pies tocan la línea roja** (fila de píxeles 45 de cada cuadro) y el cuerpo se centra en la columna 24.
- Velocidades: quieto 2 cuadros por segundo, caminar 8, ataque 10, golpe y esquiva 8, magia 8, caer y victoria 6. Si necesitas otras, se cambian en `media/chibi/kit.json`.

## 3. Reglas de pixel art

- Dibuja **a tamaño real** (48 × 48 por cuadro), con **lápiz de un píxel sin antialias** y borrador duro. El juego amplía ×2, ×3 o ×4 sin suavizar.
- **Silueta primero**: que el personaje se reconozca solo por su forma (pelo, sombrero, arma, orejas). Es lo que le da personalidad a 48 px.
- Contorno de 1 px con el color fijo de contorno (#1a1420). Puede romperse en zonas de luz.
- Proporción chibi: la cabeza ocupa casi la mitad de la altura (unos 18–20 px de los ~38 del cuerpo).
- Al caminar, sube y baja 1 px el torso y la cabeza en los cuadros 2 y 4.
- **Cada capa se exporta como la hoja completa** (288 × 336, fondo transparente), sin recortar ni mover.

## 4. Colores: paletas fijas

El jugador elige una **paleta** para cada canal: **piel, pelo, ojos, ropa principal, ropa secundaria y detalles**. El juego cambia cada **color clave** por el color de la paleta elegida, píxel por píxel.

- Todo lo que el jugador puede recolorear se dibuja **solo con los colores clave** de `paleta-clave.png` (4 tonos por canal, de oscuro a claro; los ojos usan 3).
- **Cualquier otro color se queda tal cual**: metal, oro, madera, el blanco de los ojos, el contorno. Así una pieza puede mezclar partes recoloreables y fijas (por ejemplo, una camisa con botones dorados).
- No uses un color clave «por casualidad» en algo que no debe cambiar.
- Los colores clave y las paletas están en `media/chibi/kit.json`. Si prefieres tu propia paleta base, se puede cambiar antes de dibujar: después habría que redibujar.

## 5. Capas y su orden

De atrás hacia adelante. **El nombre de la capa en Clip Studio debe ser exactamente la clave** (por ejemplo `pelo_atras`), así el PNG exportado se reconoce solo al subirlo.

| # | Capa | Qué se dibuja |
|---|---|---|
| 1 | cola | Cola, detrás del cuerpo |
| 2 | capa_atras | Capa o alas, detrás |
| 3 | pelo_atras | Pelo largo que queda detrás |
| 4 | arma_atras | Arma cuando queda detrás del cuerpo (mirando arriba) |
| 5 | escudo_atras | Escudo detrás del cuerpo |
| 6 | cuerpo | Cuerpo y piel |
| 7 | cara | Ojos y boca |
| 8 | calzado | Calzado |
| 9 | pantalon | Pantalón o falda |
| 10 | camisa | Camisa o armadura |
| 11 | guantes | Guantes |
| 12 | accesorio | Cinturón o collar |
| 13 | orejas | Orejas de raza |
| 14 | pelo | Pelo |
| 15 | lentes | Lentes o máscara |
| 16 | sombrero | Sombrero o casco |
| 17 | cola_frente | Cola, delante (mirando arriba) |
| 18 | capa_frente | Capa o alas, delante (mirando arriba) |
| 19 | escudo | Escudo |
| 20 | arma | Arma |

**Lo que cambia de lado según la dirección** (capa, cola, arma, escudo, pelo largo) tiene dos capas, una detrás y otra delante del cuerpo. En cada fila dibujas los píxeles en la que corresponde: por ejemplo, la capa va en `capa_atras` en las filas de abajo y derecha, y en `capa_frente` en la fila de arriba.

## 6. Ranuras: qué elige el jugador

| Ranura | Capas |
|---|---|
| Cuerpo (obligatoria) | cuerpo |
| Ojos y cara (obligatoria) | cara |
| Pelo | pelo_atras, pelo |
| Orejas | orejas |
| Cola | cola, cola_frente |
| Camisa o torso | camisa |
| Pantalón o falda | pantalon |
| Calzado | calzado |
| Guantes | guantes |
| Accesorio | accesorio |
| Lentes o máscara | lentes |
| Sombrero o casco | sombrero |
| Capa o alas | capa_atras, capa_frente |
| Arma | arma_atras, arma |
| Escudo | escudo_atras, escudo |

Una pieza solo trae las capas que usa (un pelo corto puede traer solo `pelo`).

## 7. Razas que no son humanas

- **Orejas y cola** son ranuras propias (orejas de gato de las Neko’s, cuernos, aletas…). Al subirlas, escribe la raza en «Razas sugeridas» para que les salgan primero a esos jugadores.
- Si una raza necesita **otro cuerpo** (escamas de Wani, piezas de Ex-Machina), es otra pieza de la ranura «Cuerpo». Mantén los pies en el mismo lugar y una silueta parecida, para que la ropa y el pelo sigan encajando.
- Si un cuerpo es muy distinto (mucho más ancho o bajo), dibújale su propia ropa y anótalo en el nombre de la pieza.

## 8. Prueba mínima

Antes de hacer el juego completo, dibuja esto y súbelo para comprobar que todo encaja:

1. Un **cuerpo** (hoja completa).
2. Una **cara** (ojos y boca; en la fila de arriba no se ve).
3. **Dos pelos** distintos.
4. Una **camisa** y un **pantalón**.
5. Un **calzado**.
6. Un **arma**.

Revisa en la vista previa del armador las 4 direcciones al caminar y las animaciones de pelea.

## 9. Exportar desde Clip Studio y subir

1. Crea el lienzo con `plantilla-hoja.psd` (288 × 336, sin antialias).
2. Oculta las capas de guía, referencia y fondo.
3. Exporta cada capa como **PNG de la hoja completa con transparencia**, con su nombre de capa como nombre de archivo (`pelo.png`, `pelo_atras.png`).
   - Si tu versión de Clip Studio exporta capas por lotes, úsala con el nombre de cada capa.
   - Si no, deja visible solo una capa y exporta a PNG con fondo transparente. El nombre del menú puede variar un poco según la versión.
   - **Siempre PNG**: JPG o un WebP con pérdida cambian los colores clave y la paleta deja de funcionar.
4. En Ariadna: **Catálogo → Chibi → Nueva pieza** (solo DM), escribe el nombre, elige la ranura, pulsa **«Subir varios PNG»** y selecciona los PNG: cada archivo se asigna solo a su capa por el nombre. Revisa la vista previa y **Guardar**.

Para que un objeto cambie el chibi: **Catálogo → Objetos → Editar → «Se ve en el chibi al equiparlo»**.

Si prefieres reemplazar las piezas en el servidor: los PNG están en `media/chibi/<pieza>/<capa>.png` y la lista en `media/chibi/kit.json`.

## 10. Jefes: tiras de animación

- Cada animación es **una tira horizontal** de cuadros del mismo tamaño (sugerido **96 × 96**), en PNG transparente y pixel art.
- El jefe **mira a la izquierda** (hacia los jugadores), con **los pies en la parte de abajo** y centrado.
- Animaciones: `quieto` (obligatoria, se repite), `ataque`, `magia`, `golpe`, `esquiva` y `caer`. Las que falten usan `quieto`.
- Se suben en **Catálogo → Bestiario → Editar → «Animación dibujada»**: la tira, cuántos cuadros tiene y cuántos por segundo. «Tamaño» agranda al jefe.

## 11. Lista de revisión de cada pieza

- Hoja completa de 288 × 336, fondo transparente, sin recortar.
- Nombre de archivo igual a la capa.
- Sin antialias; solo colores clave en lo recoloreable.
- Pies en la línea del suelo en todos los cuadros.
- Fila de la izquierda vacía.
- Probada en el armador: 4 direcciones, caminar y animaciones de pelea.

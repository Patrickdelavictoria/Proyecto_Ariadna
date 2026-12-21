# Chibis de Ariadna: guía de pixel art

Cada personaje tiene dos dibujos:

- **Sprite jugable**: pixel art de **48 × 48** (estilo 16 bits), visto **desde arriba en 4 direcciones**, en el formato de hoja de RPG Maker MV/MZ. Se arma **por piezas** (cuerpo, cara, pelo, ropa, armas…) o como **un solo dibujo completo**, y lo recoloreable usa **paletas o tonos libres** que elige cada jugador.
- **Vista**: ilustración de cuerpo completo en pixel art, más grande y detallada, que se ve al abrir **Ficha e inventario**. La sube el DM.

- Los jugadores arman su sprite en **Ficha e inventario → Personaje**. Si no tienen uno, se sigue usando su retrato.
- Los DM suben piezas nuevas en **Catálogo → Chibi**, sin tocar código.
- Un objeto puede cambiar el chibi al equiparse (campo «Se ve en el chibi al equiparlo»). Ejemplo: las Botas Excalibur.
- Las criaturas normales usan las tiras de combate si existen. El arte del DM tiene prioridad. Los **jefes** pueden tener **tiras de animación** en pixel art (sección 11).

Las piezas que vienen ahora son **provisionales** (hechas por código) para que todo funcione mientras llega el arte de verdad.

## 1. Archivos de trabajo

Se generan con `python3 scripts/chibi-plantillas.py CARPETA`:

| Archivo | Para qué sirve |
|---|---|
| plantilla-hoja.psd | La hoja de 144 × 816 (3 × 17 cuadros) con una capa vacía por cada capa del sprite, la cuadrícula, la línea del suelo y una referencia transparente. |
| guia-hoja.png | La hoja ampliada ×4: qué animación y dirección va en cada cuadro, y el orden de capas. |
| paleta-clave.png | Los colores clave de cada canal, para tomarlos con el cuentagotas. |
| plantilla-jefe.psd | Tira de 6 cuadros de 96 × 96 para jefes. |
| ejemplo-capas | Las piezas provisionales: muestran cómo se ve una hoja terminada. |

## 2. La hoja

Cada capa de cada pieza es **una hoja PNG de 3 columnas** de cuadros de **48 × 48**: **144 × 192** con solo las filas de caminar, **144 × 384** con pelea o **144 × 816** con todas las animaciones.

| Fila | Columna 1 | Columna 2 | Columna 3 |
|---|---|---|---|
| 1 | Abajo: paso | Abajo: de pie | Abajo: paso |
| 2 | Izquierda: paso | Izquierda: de pie | Izquierda: paso |
| 3 | Derecha: paso | Derecha: de pie | Derecha: paso |
| 4 | Arriba: paso | Arriba: de pie | Arriba: paso |
| 5 (opcional) | Ataque 1 | Ataque 2 | Ataque 3 |
| 6 (opcional) | Magia 1 | Magia 2 | Magia 3 |
| 7 (opcional) | Recibe golpe (y primer cuadro de caer) | Esquiva | Caído en el suelo |
| 8 (opcional) | Victoria 1 | Victoria 2 | Victoria 3 |
| 9–12 | Reposo | Respiración | Parpadeo |
| 13 | Apuntar | Disparo | Retroceso |
| 14 | Carga | Crítico | Remate |
| 15 | Alzar guardia | Bloqueo | Aguantar |
| 16 | Agacharse | Impulso | Salto |
| 17 | Brillo | Aterrizar | Pose |

- Las filas 1 a 4 son **las mismas que una hoja de un personaje de RPG Maker MV/MZ** (48 × 48, 3 × 4): el juego camina con los cuadros 1-2-3-2 y se queda quieto en el 2. La izquierda **se dibuja** (no se voltea), así los detalles que van de un solo lado quedan bien.
- Las filas 5 a 8 son de pelea, mirando a la derecha; para los enemigos el juego las voltea. **Son opcionales**: si la hoja del cuerpo no las trae, en la pelea el juego usa el cuadro «de pie» mirando a la derecha y lo mueve por código (embestida, salto, destello al recibir golpe y caída de lado).
- **Los pies tocan la línea roja** (fila de píxeles 45 de cada cuadro) y el cuerpo se centra en la columna 24.
- Velocidades: caminar 6 cuadros por segundo, ataque 8, magia 6, victoria 6. Si necesitas otras, se cambian en media/chibi/kit.json.

## 3. Reglas de pixel art

- Dibuja **a tamaño real** (48 × 48 por cuadro), con **lápiz de un píxel sin antialias** y borrador duro. El juego amplía ×2, ×3 o ×4 sin suavizar.
- **Silueta primero**: que el personaje se reconozca solo por su forma (pelo, sombrero, arma, orejas). Es lo que le da personalidad a 48 px.
- Contorno de 1 px con el color fijo de contorno (#1a1420). Puede romperse en zonas de luz.
- Proporción chibi: la cabeza ocupa casi la mitad de la altura (unos 18–20 px de los ~38 del cuerpo).
- Al caminar, en los cuadros de paso el torso y la cabeza bajan 1 px.
- **Cada capa se exporta como la hoja completa** (144 × 192, 144 × 384 o 144 × 816, fondo transparente), sin recortar ni mover.

## 4. Colores: paletas o tonos libres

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
| Ojos y cara | cara |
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

**Sprite completo**: si un personaje se dibuja entero (como un sprite de RPG Maker con todo puesto), súbelo como una sola pieza de la ranura **Cuerpo**, con todo en la capa `cuerpo`, y deja vacías las demás ranuras. Sus colores no cambian con las paletas salvo donde uses colores clave. El equipo que tenga pieza se sigue dibujando encima.

## 7. Razas que no son humanas

- **Orejas y cola** son ranuras propias (orejas de gato de las Neko’s, cuernos, aletas…). Al subirlas, escribe la raza en «Razas sugeridas» para que les salgan primero a esos jugadores.
- Si una raza necesita **otro cuerpo** (escamas de Wani, piezas de Ex-Machina), es otra pieza de la ranura «Cuerpo». Mantén los pies en el mismo lugar y una silueta parecida, para que la ropa y el pelo sigan encajando.
- Si un cuerpo es muy distinto (mucho más ancho o bajo), dibújale su propia ropa y anótalo en el nombre de la pieza.

## 8. Prueba mínima

Antes de hacer el juego completo, dibuja esto y súbelo para comprobar que todo encaja:

1. Un **cuerpo** (las 4 filas de caminar).
2. Una **cara** (ojos y boca; en la fila de arriba no se ve).
3. **Dos pelos** distintos.
4. Una **camisa** y un **pantalón**.
5. Un **calzado**.
6. Un **arma**.

Revisa en la vista previa del armador las 4 direcciones al caminar y las animaciones de pelea.

## 9. Exportar desde Clip Studio y subir

1. Crea el lienzo con `plantilla-hoja.psd` (144 × 816, sin antialias; si solo dibujas las filas de caminar, recórtalo a 144 × 192).
2. Oculta las capas de guía, referencia y fondo.
3. Exporta cada capa como **PNG de la hoja completa con transparencia**, con su nombre de capa como nombre de archivo (`pelo.png`, `pelo_atras.png`).
   - Si tu versión de Clip Studio exporta capas por lotes, úsala con el nombre de cada capa.
   - Si no, deja visible solo una capa y exporta a PNG con fondo transparente. El nombre del menú puede variar un poco según la versión.
   - **Siempre PNG**: JPG o un WebP con pérdida cambian los colores clave y la paleta deja de funcionar.
4. En Ariadna: **Catálogo → Chibi → Nueva pieza** (solo DM), escribe el nombre, elige la ranura, pulsa **«Subir varios PNG»** y selecciona los PNG: cada archivo se asigna solo a su capa por el nombre. Revisa la vista previa y **Guardar**.

Para que un objeto cambie el chibi: **Catálogo → Objetos → Editar → «Se ve en el chibi al equiparlo»**.

Si prefieres reemplazar las piezas en el servidor: los PNG están en `media/chibi/<pieza>/<capa>.png` y la lista en `media/chibi/kit.json`.

## 10. Vista del personaje

- Es la ilustración de cuerpo completo que se ve al abrir **Ficha e inventario**, al lado del sprite jugable animado.
- Tamaño libre, en pixel art (por ejemplo, de 96 a 160 px de alto). El juego la amplía sin suavizar.
- Mejor con **fondo transparente**.
- La sube el DM en la ficha del personaje: **Personaje → Subir vista** (PNG).

## 11. Jefes: tiras de animación

- Cada animación es **una tira horizontal** de cuadros del mismo tamaño (sugerido **96 × 96**), en PNG transparente y pixel art.
- El jefe **mira a la izquierda** (hacia los jugadores), con **los pies en la parte de abajo** y centrado.
- Animaciones: `quieto` (obligatoria, se repite), `ataque`, `magia`, `golpe`, `esquiva` y `caer`. Las que falten usan `quieto`.
- Se suben en **Catálogo → Bestiario → Editar → «Animación dibujada»**: la tira, cuántos cuadros tiene y cuántos por segundo. «Tamaño» agranda al jefe.

### Hojas direccionales de Patrick

Las hojas integradas `enemigo_21_hoja.png` (Viruta, cuadros de 48 px) y `enemigo_1013_hoja.png` (Papa Jhons, 192 px) se guardan en `media/chibi/combate`. El generador las omite y una personalización del DM sigue teniendo prioridad.

Cada fila tiene tres columnas. Las primeras cuatro filas corresponden a frente, izquierda, derecha y espalda. En reposo se usa la columna 0 y al caminar se alternan 1, 0, 2, 0. El jefe usa las filas 5 y 6 para atacar y recibir daño. La magia comparte la primera y la caída usa la segunda con gris al final. La Viruta usa sus pasos y los efectos del combate. La huella la decide el servidor con el radio de la criatura.

## 12. Lista de revisión de cada pieza

- Hoja completa de 144 × 192 (o 144 × 384 con pelea), fondo transparente, sin recortar.
- Nombre de archivo igual a la capa.
- Sin antialias; solo colores clave en lo recoloreable.
- Pies en la línea del suelo en todos los cuadros.
- Las 4 direcciones dibujadas, en el orden abajo, izquierda, derecha, arriba.
- Probada en el armador: 4 direcciones, caminar y animaciones de pelea.

## 13. Sprite y vista de los personajes importados

Las 12 fichas importadas de Maple pueden traer su sprite y su vista desde `lore/apariencias.json` (por id de personaje): al asignar el personaje a una plaza, la ficha los recibe. Hoy están **Dranx** (de Morfeus, raza Tora), **Vincere** (de Patrick, Ex-Machina), **Sakury** (de Sofy) y **Shiro Lin** (de Diana, Buki), cada uno con su sprite (`lore/sprites/<pieza>/cuerpo.png`) y su vista (`media/vistas/<pieza>.png`). Son imágenes de ejemplo: cuando estén las definitivas, se reemplazan esos dos PNG con el mismo nombre (y se copia la hoja a `media/chibi/<pieza>/cuerpo.png`). Para una hoja de ejemplo nueva (3 × 4 sobre fondo liso) y su vista: `python3 scripts/importar-sprite.py PIEZA hoja.png vista.png --gif revision.gif`.

## 14. Invocaciones: torretas, plantas, abejas, ovejas…

Cada invocación tiene su carpeta en `media/invocaciones/`, con su nombre en minúsculas, sin acentos y con guiones. Se dejan ahí los PNG, se reinicia el servidor y listo: **no hay que tocar código**.

| Archivo | Cuándo se ve |
|---|---|
| `quieto.png` (obligatorio) | Siempre; se repite |
| `ataque.png` | Al atacar o disparar |
| `magia.png`, `golpe.png`, `esquiva.png`, `caer.png` | Opcionales; si faltan se usa `quieto` |
| `tiro.png` | Lo que dispara: vuela de la planta a su objetivo |

- Mismas reglas que los jefes (sección 11): tira horizontal, PNG transparente, **mirando a la izquierda** y con los pies abajo. El juego la voltea si el objetivo está a la derecha.
- Tamaño sugerido: **48 × 48** por cuadro (96 × 96 si tiene mucho detalle) y 16 × 16 para `tiro.png`.
- Con cuadros cuadrados no hace falta nada más. Si no lo son, o para cambiar la velocidad o el tamaño, se anota en `media/invocaciones/ajustes.json` (`cuadros`, `fps` y `escala`).
- Al sustituir las tiras, revisa los cuadros en `ajustes.json`.
- Si falta un archivo o está dañado, el juego no falla: se ve un círculo con su inicial y el disparo como una esfera.

### Torretas de Sakury

En `planta-lanzaguisantes` y `lanzadora-de-coles`, `direcciones: 8` activa estas hojas adicionales. El servidor solo necesita los PNG.

El arte se dibujó a mano en Pixelwright, por piezas y en cinco vistas (S, SO, O, NO y N). Las piezas están en `scripts/plantas/`: hojas de la base, tallo, cabeza, ojos, ojos cansados, casco y destello del lanzaguisantes; collar, cabeza de col y ojos de la lanzadora; y los disparos con la cuchara. La lanzadora usa la base, el tallo y el casco del lanzaguisantes con sus colores. `python scripts/plantas.py`, con Pillow, arma desde ahí todas las hojas, los tonos, el tiro y las tiras de respaldo: NE, E y SE salen en espejo, el reposo mueve la cabeza un píxel y el ataque la carga hacia atrás antes de disparar (el brazo de la catapulta en la lanzadora). Para retocar una pieza, edita su PNG y vuelve a ejecutarlo.

- `normal.png`, `soldado.png` (Esteroides) y `marchita.png` (Agotamiento) miden 192 × 768. Cada fila tiene 4 cuadros de 48 × 48. Las filas 1–8 son de reposo y las 9–16 de ataque. Ambas series siguen el orden S, SO, O, NO, N, NE, E y SE.
- Si falta una variante se busca la normal y luego las tiras horizontales originales. El casco tiene prioridad si coinciden ambos estados. La miniatura usa el primer cuadro frontal.
- `tonos.png` tiene tres cuadros de 16 × 16. Se elige por daño final del evento de impacto. Verde para 0–9, ámbar para 10–29 y rojo desde 30. Sin hoja se usa una esfera del mismo tono.
- `tiro.velocidad` se mide en casillas por segundo (12 guisante, 8 col). `tiro.topeMs` limita a 1250 ms el vuelo hasta la casilla más cercana del blanco. A una casilla, incluidas diagonales, se ven esquirlas o un destello con movimiento reducido. Ambos motores usan el mismo dibujo en `arena.over`.
- En reposo se priorizan radio, PV máximos y proximidad entre enemigos visibles vivos. Solo durante el ataque se mira al objetivo real. Esta orientación no elige a quién ataca la IA.

Siguen sin dibujo `arbol-santuario`, `rosal-espinoso`, `monstruo-gastronomico`, `estructura-viviente`, `oveja-explosiva`, `oveja-chef`, `abeja-obrera` y `abeja-guerrera`.

## Taller visual

La manzana sustituye únicamente las ranuras y los canales indicados en la plantilla. En Catálogo → Chibi, dirección puede cambiar las piezas, sugerencias y colores iniciales. Un campo vacío conserva la elección previa. En la ficha, «Volver a la plantilla de mi raza» reinicia el borrador desde el humano base. «Mis colores» conserva cinco combinaciones junto con el sprite. Los colores libres usan #rrggbb o una lista de cuatro tonos. Metal y aura son canales independientes.

La vista de 96 × 96 es una referencia fija. El sprite del mapa se compone por capas de 48 × 48 y usa el mismo dibujante en Canvas y Phaser. Los perfiles comparten geometría, con variaciones para adornos asimétricos. Al quedarse quieto durante dos segundos, el personaje entra en reposo. Si una capa carece de una fila, usa una pose disponible. La subida de nivel se muestra sobre las fichas visibles del mismo mapa durante el evento.

Desde la raíz, con Python 3.10 o posterior, Pillow y Node instalados, ejecuta lo siguiente para regenerar y revisar el arte. Los dos primeros comandos reescriben los recursos del taller. Guarda tus modificaciones de dibujo antes de ejecutarlos.

```sh
python scripts/chibi-taller.py
python scripts/vistas-retro.py
python scripts/revisar-sprites.py control.png hojas
```

Revisa el PNG de control y las hojas exportadas a escala natural. Comprueba ojos, manos, contraste, apoyo de pies, dirección y continuidad. La prueba verifica las 70 muestras de referencia. Las mezclas libres de accesorios aún requieren inspección visual.

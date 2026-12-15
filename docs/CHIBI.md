# Chibis de Ariadna: guía para dibujar y subir piezas

Cada jugador arma su chibi con **piezas** (cuerpo, ojos, pelo, ropa, armas…). El juego las mueve con un esqueleto sencillo (cabeza, cuerpo, brazos, piernas y cola), así que **cada pieza se dibuja una sola vez** y sirve para todos los personajes y todas las animaciones (quieto, caminar, atacar, magia, recibir golpe, esquivar, caer y victoria).

- Los jugadores arman su chibi en **Ficha → Chibi**. Si no tienen uno, se sigue usando su retrato.
- Los DM suben piezas nuevas en **Catálogo → Chibi**, sin tocar código.
- Un objeto puede cambiar el chibi al equiparse (campo «Se ve en el chibi al equiparlo»). Ejemplo: las Botas Excalibur.
- Las criaturas comunes siguen usando su imagen animada. Los **jefes** pueden tener **animaciones dibujadas** (tiras de cuadros; ver el final).

Las piezas que vienen ahora son **provisionales** (formas simples hechas por código) para que todo funcione mientras llega el arte de verdad.

## 1. Archivos de trabajo

En la carpeta de plantillas (se generan con `python3 scripts/chibi-plantillas.py CARPETA`):

| Archivo | Para qué sirve |
|---|---|
| `plantilla-chibi.psd` | Ábrelo en Clip Studio. Tiene una capa vacía con el nombre exacto de cada capa del chibi, la guía del esqueleto y una referencia transparente. |
| `guia-esqueleto.png` | La guía impresa: puntos de giro, suelo y orden de capas. |
| `plantilla-jefe.png` | Tira de 6 cuadros para animaciones de jefes. |
| `ejemplo-capas/` | Las piezas provisionales exportadas: muestran cómo se ve un PNG de capa. |

## 2. Lienzo

- **1024 × 1280 px** (proporción 4:5). También funciona 512 × 640; cualquier tamaño 4:5 se ajusta solo.
- El personaje **mira hacia la derecha** (hacia los enemigos), en tres cuartos.
- **Los pies tocan la línea del suelo** (y = 1240). El cuerpo va centrado en x = 512.
- Proporción chibi: la cabeza es casi la mitad de la altura. Respeta el círculo de la guía para que todas las piezas de cabeza encajen.
- **Cada capa se exporta como PNG del lienzo completo con fondo transparente**, sin recortar ni mover. La posición dentro del lienzo es lo que hace que encaje.

## 3. Esqueleto: puntos de giro

Cada parte gira alrededor de su punto. Dibuja cada parte **como si colgara de ese punto**: el brazo nace en el hombro, la pierna en la cadera, la cabeza se apoya en el cuello. Deja un poco de «carne» extra que quede escondida en la unión, para que no se vea un hueco al girar.

| Hueso | Punto (en 1024 × 1280) | Qué mueve |
|---|---|---|
| raiz | 512, 1240 | Todo el cuerpo (caer, saltar, esquivar) |
| cuerpo | 512, 1000 | Torso, cabeza y brazos (respirar, inclinarse) |
| cabeza | 512, 820 | Cabeza, pelo, cara y sombrero |
| brazo_frente | 448, 856 | El brazo cercano a quien mira, y el arma |
| brazo_atras | 580, 848 | El brazo lejano (detrás del cuerpo), y el escudo |
| pierna_frente | 472, 1000 | Pierna cercana y su calzado |
| pierna_atras | 556, 1000 | Pierna lejana y su calzado |
| cola | 412, 984 | Cola (se mece sola) |

## 4. Capas y su orden

De atrás hacia adelante. **El nombre de la capa en Clip Studio debe ser exactamente la clave** (por ejemplo `pelo_frente`), así el PNG exportado se reconoce solo al subirlo.

| # | Capa | Qué se dibuja | Hueso |
|---|---|---|---|
| 1 | cola | Cola | cola |
| 2 | pelo_atras | Pelo que queda detrás de la cabeza | cabeza |
| 3 | capa | Capa o alas | cuerpo |
| 4 | brazo_atras | Brazo de atrás (piel) | brazo_atras |
| 5 | brazo_atras_ropa | Manga del brazo de atrás | brazo_atras |
| 6 | escudo | Escudo u objeto en la mano de atrás | brazo_atras |
| 7 | brazo_atras_extra | Guante del brazo de atrás | brazo_atras |
| 8 | pierna_atras | Pierna de atrás (piel) | pierna_atras |
| 9 | pierna_atras_ropa | Pantalón de la pierna de atrás | pierna_atras |
| 10 | calzado_atras | Calzado del pie de atrás | pierna_atras |
| 11 | torso | Torso (piel) | cuerpo |
| 12 | pierna_frente | Pierna de enfrente (piel) | pierna_frente |
| 13 | pierna_frente_ropa | Pantalón de la pierna de enfrente | pierna_frente |
| 14 | calzado_frente | Calzado del pie de enfrente | pierna_frente |
| 15 | torso_ropa_abajo | Cadera del pantalón o falda | cuerpo |
| 16 | torso_ropa | Camisa o armadura del torso | cuerpo |
| 17 | torso_extra | Cinturón, collar o accesorio | cuerpo |
| 18 | cabeza | Cabeza y cara (piel) | cabeza |
| 19 | orejas | Orejas de raza | cabeza |
| 20 | ojos | Ojos | cabeza |
| 21 | boca | Boca | cabeza |
| 22 | cara_extra | Lentes, máscara o marcas | cabeza |
| 23 | pelo_frente | Fleco y pelo del frente | cabeza |
| 24 | sombrero | Sombrero, casco o corona | cabeza |
| 25 | arma | Arma en la mano de enfrente | brazo_frente |
| 26 | brazo_frente | Brazo de enfrente (piel) | brazo_frente |
| 27 | brazo_frente_ropa | Manga del brazo de enfrente | brazo_frente |
| 28 | brazo_frente_extra | Guante del brazo de enfrente | brazo_frente |

## 5. Ranuras: qué elige el jugador

Una **pieza** llena una o varias capas de su ranura. Por ejemplo, un pelo trae `pelo_atras` y `pelo_frente`; una camisa trae el torso y las dos mangas.

| Ranura | Capas que puede llenar | Color sugerido |
|---|---|---|
| Cuerpo (obligatoria) | cabeza, torso, brazo_frente, brazo_atras, pierna_frente, pierna_atras | piel |
| Ojos (obligatoria) | ojos | ojos |
| Boca | boca | — |
| Pelo | pelo_atras, pelo_frente | pelo |
| Orejas | orejas | pelo o piel |
| Cola | cola | pelo |
| Camisa o torso | torso_ropa, brazo_frente_ropa, brazo_atras_ropa | ropa |
| Pantalón o falda | torso_ropa_abajo, pierna_frente_ropa, pierna_atras_ropa | ropa2 |
| Calzado | calzado_frente, calzado_atras | extra |
| Guantes | brazo_frente_extra, brazo_atras_extra | extra |
| Accesorio del torso | torso_extra | extra |
| Lentes o máscara | cara_extra | — |
| Sombrero o casco | sombrero | — |
| Capa o alas | capa | ropa |
| Arma | arma | — |
| Escudo | escudo | — |

Una capa puede tener **más de un PNG** (por ejemplo, el iris teñible y el brillo blanco encima, en dos archivos de la misma capa).

## 6. Colores que elige el jugador (teñido)

El jugador escoge seis colores: **piel, pelo, ojos, ropa, ropa2 y extra**. El juego los aplica **multiplicando**:

- Dibuja las partes teñibles **en escala de grises**: el relleno casi blanco (90–95 % de luz) y las sombras en grises medios. El blanco toma el color elegido; el gris, una versión más oscura.
- **Las líneas negras se quedan negras**, así que el lineart puede ir en la misma capa.
- Lo que tiene color fijo (brillos, metal dorado, un emblema) va **en otro PNG de la misma capa** marcado «sin teñir», o en una pieza que no se tiñe.
- Una pieza a todo color (como las Botas Excalibur) se sube «sin teñir» y se ve tal cual.

## 7. Razas que no son humanas

- **Orejas y cola** son ranuras propias: las de gato de las Neko’s, cuernos, aletas… Al subirlas, escribe la raza en «Razas sugeridas» para que les salgan primero a esos jugadores.
- Si una raza necesita **otro cuerpo** (escamas de Wani, piezas de Ex-Machina), es otra pieza de la ranura «Cuerpo». Todos los cuerpos usan **los mismos puntos de giro**, para que la ropa y el pelo sigan encajando.
- Si una raza no puede usar la ropa común (por ejemplo, un cuerpo mucho más ancho), conviene dibujarle su propia ropa y anotarlo en el nombre de la pieza.

## 8. Prueba mínima (lo primero que conviene dibujar)

Antes de hacer el juego completo, dibuja esto y súbelo para comprobar que todo encaja y se mueve bien:

1. Un **cuerpo** (las 6 capas de piel).
2. Unos **ojos** (iris en gris y brillo aparte).
3. Una **boca**.
4. **Dos pelos** distintos (`pelo_atras` y `pelo_frente` cada uno).
5. Una **camisa** (torso y dos mangas) y un **pantalón**.
6. Un **calzado**.
7. Un **arma** (en la mano de enfrente, inclinada hacia atrás y arriba para no tapar la cara).

Revisa en la vista previa del editor que los brazos giren en el hombro sin huecos, que la cabeza no se separe del cuello y que los pies toquen el suelo.

## 9. Exportar desde Clip Studio

1. Oculta las capas de guía, referencia y fondo.
2. Exporta cada capa como **PNG del lienzo completo con transparencia**, con su nombre de capa como nombre de archivo (`pelo_frente.png`).
   - Si tu versión de Clip Studio tiene exportación de capas por lotes, úsala con el nombre de cada capa.
   - Si no, deja visible solo una capa y usa la exportación a PNG con fondo transparente. El nombre del menú puede variar un poco según la versión.
3. Guarda las capas de cada pieza en su propia carpeta (`pelo-coleta/pelo_atras.png`, `pelo-coleta/pelo_frente.png`).

## 10. Subir piezas a Ariadna

1. **Catálogo → Chibi → Nueva pieza** (solo DM).
2. Escribe el nombre y elige la ranura.
3. Pulsa **«Subir varios PNG»** y selecciona todos los PNG de esa pieza: cada archivo se asigna solo a su capa por el nombre.
4. En cada capa elige el **color** (qué color del jugador la tiñe, o «sin teñir»).
5. Revisa la vista previa y **Guardar**. Las piezas originales se pueden reemplazar editándolas, y siempre se puede **restaurar** la versión original.

Para que un objeto cambie el chibi: **Catálogo → Objetos → Editar → «Se ve en el chibi al equiparlo»**, y elige la pieza.

Si prefieres reemplazar las piezas provisionales en el servidor: los PNG están en `media/chibi/<pieza>/<capa>.png` y la lista en `media/chibi/kit.json`.

## 11. Jefes: animaciones dibujadas

Para criaturas especiales que merecen animación cuadro por cuadro:

- Cada animación es **una tira horizontal** de cuadros **del mismo tamaño** (por ejemplo, 512 × 512 cada uno), en PNG transparente.
- El jefe **mira a la izquierda** (hacia los jugadores), con **los pies en la parte de abajo** del cuadro y centrado.
- Animaciones: `quieto` (obligatoria, se repite), `ataque`, `magia`, `golpe`, `esquiva` y `caer`. Las que falten usan `quieto`.
- Sugerencia: quieto 4–6 cuadros a 6–8 por segundo; ataque 6–8 a 12; magia 6 a 10; golpe 3 a 10; esquiva 4 a 10; caer 5 a 8.
- Se suben en **Catálogo → Bestiario → Editar → «Animación dibujada»**: la tira, cuántos cuadros tiene y cuántos por segundo. «Tamaño» agranda al jefe (1,5 = una vez y media).

## 12. Lista de revisión de cada pieza

- [ ] Lienzo 4:5 completo, fondo transparente, sin recortar.
- [ ] Nombre de archivo igual a la capa (`calzado_frente.png`).
- [ ] Partes teñibles en gris claro con líneas oscuras.
- [ ] Cada parte nace en su punto de giro y tiene un poco de margen escondido.
- [ ] Los pies en la línea del suelo.
- [ ] Probada en la vista previa con «Atacar», «Caminar» y «Caer».

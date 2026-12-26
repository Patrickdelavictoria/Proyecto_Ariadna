# Arte 3D

| Para ver y cambiar | Abre | El original |
| --- | --- | --- |
| Personajes | `Ver personajes.bat` | `personajes/<quien>/<quien>.bbmodel` |
| Muebles, puertas y trastos | `Ver muebles.bat` | `piezas/<mueble>.bbmodel` |
| Suelos, paredes y techos | La carpeta `media/3d/superficies` | Esas mismas imágenes |
| Armas, escudo, libros, tableta y caja de cartón | Python: `python3 -B arte3d/objetos/generar.py` | Los guiones de `objetos/` |
| Los demás objetos de la mochila (121, de la entrega de GPT) | Un visor de `.glb` sobre `media/items/3d/<id>.glb` | No está aquí: su proyecto de Blockbench viene en el ZIP de la entrega |
| Qué hay en cada casilla del mapa | Construir, en la web del DM, o Tiled (`docs/TILED.md`) | El plano guardado en la mesa |

El juego lee los `.glb` de `media`, que salen de esos originales. No los edites: se vuelven a escribir. La excepción son los 121 objetos y las 44 piezas de equipo de GPT, que llegaron ya hechos: su `.glb` es lo único que hay en el repositorio.

## Muebles, puertas y trastos

1. Doble clic en `Ver muebles.bat`. Busca el mueble, arrastra para girarlo y pulsa «Abrir en Blockbench».
2. Cambia lo que quieras y guarda con Ctrl+S. El visor se actualiza solo y el mueble pasa al juego: lo ves al volver a abrir Godot, en todos los sitios donde esté puesto.

Si guardas con el visor cerrado, pásalo con `node arte3d/taller/piezas.mjs escritorio`. Una prueba avisa si se olvida.

- Medidas: 16 unidades de Blockbench son un metro y una casilla mide un metro. El suelo es la altura 0 y el frente mira al norte.
- Valen cubos y mallas, sueltos o en grupos, con una sola imagen de hasta 512 × 512. El tope es de 1800 triángulos.
- Una parte cuyo nombre empieza por «luz» brilla. Si empieza por «vidrio», deja ver a través.
- **Uno nuevo:** guárdalo en `piezas/`, pásalo al juego y dile a `godot/Piezas.gd` (función `poner`) qué letra del plano lo lleva. Las letras están en `src/tiles.js`. Una letra sin mueble 3D sigue con su dibujo de la web.
- **Desde el código:** los que hay salen de `taller/oficina.py`, `campamento.py` y `aparatos.py`, con el molde `pieza.py`. `sh arte3d/taller/piezas.sh oficina escritorio` rehace uno. Si lo editaste a mano, se detiene y no lo pisa.
- El sello de la Alianza y las banderas seguidas son una sola pieza, del tamaño de todas sus casillas.

## Suelos, paredes y techos

Son imágenes de 512 × 512 que cubren 2 × 2 metros y se repiten sin que se note el corte. Píntalas en cualquier programa y guarda con el mismo nombre: Godot las lee al abrir. Las manchas grandes, la humedad y los charcos los pone el juego encima.

`sh arte3d/taller/superficies.sh alfombra` rehace una desde el código y pisa lo que hayas pintado en ella.

# Personajes

## Ver y editar

1. Doble clic en `Ver personajes.bat`. Se abre en el navegador. Arrastra para girar, rueda para acercar.
2. Elige a alguien y pulsa «Abrir en Blockbench». También puedes abrir a mano `personajes/alice/alice.bbmodel`.
3. Cambia lo que quieras y guarda con Ctrl+S. El visor se actualiza solo y el modelo pasa al juego: lo ves al volver a abrir Godot.

Si guardas con el visor cerrado, pásalo al juego con `node arte3d/taller/a_glb.mjs alice`. Una prueba avisa si se olvida.

| Quieres cambiar | En Blockbench |
| --- | --- |
| Colores | Pestaña Paint. Están todos en una sola imagen. Si el modelo se ve gris, es la cuadrícula: tecla G. |
| Cara | Se pinta de frente, como un dibujo, en esa misma imagen. |
| Pelo | Cada mechón usa la misma tira pintada, de la raíz a la punta. |
| Forma | Pestaña Edit: elige la pieza y mueve sus vértices. |
| Movimientos | Pestaña Animate. |
| Pieza nueva | Que sea malla (Mesh) y vaya dentro de «esqueleto». Sin pesos, se pega sola a la parte del cuerpo más cercana. |

En Blender sirve el `.glb` para ver y sacar piezas, pero el juego sale del `.bbmodel`.

## Qué hay aquí

- `personajes/<quien>/` — el proyecto de Blockbench y un `.json` con sombras, grosor de línea y velocidad de paso. La lámina de referencia y el `.glb` se quedan en el equipo, fuera del repositorio.
- `piezas/` — un proyecto de Blockbench por mueble.
- `objetos/` — los guiones de las armas y los objetos hechos aquí, e `iconos.gd`, que saca el icono de un objeto fotografiando su modelo (`godot --path godot -s ../arte3d/objetos/iconos.gd`, con ventana).
- `taller/` — el código que los construye, los visores y las herramientas de prueba.
- `../media/3d/` — lo que lee Godot.

## Cómo los encuentra el juego

Por el nombre: «Shiro Lin» usa `media/3d/shiro-lin.glb`. Vale para NPC y para fichas de jugador. Quien no tenga archivo se ve en 2D. En el juego, F10 cambia entre 3D y 2D. El código está en `godot/Gente3D.gd` (quién se ve) y `godot/Personaje3D.gd` (cómo se mueve).

## Lo que cumplen todos

- Hasta 6000 vértices con su ropa de origen, 7200 contando el cuerpo base que esa ropa tapa, y una sola imagen de 1024 × 1024.
- Movimientos `pose`, `reposo`, `caminar`, `correr` y `golpe`. Opcionales: `parpadeo`, `saludo` y `risa`.
- Los que empiezan por `gesto_` son lo suyo de cada quien: `gesto_cafe` de Vincere, `gesto_flor` de Sakury, `gesto_estrella` de Hoshika, `gesto_reloj` de Sebastián y `gesto_poste` de Caldemora. El juego los hace solo cada 14 a 28 segundos si está quieto y sin pelea. Para añadir uno basta con llamarlo así en Blockbench. Si algo tiene que sonar en mitad de uno, se apunta en `SUENA` (`godot/Gente3D.gd`) con su segundo.
- La altura de su ficha, medida hasta la cabeza sin gorra, orejas ni adornos. Alice (1,40 m), Brando (1,95 m), Hoshika (1,60 m) y Sebastián (1,85 m) no la tienen: es un supuesto.

`test/personajes-3d.test.js` lo comprueba.

## Cuerpo y ropa

Cada modelo lleva dos cosas separadas, su cuerpo base y su ropa. Así una prenda se cambia por otra sin romper al personaje.

- **Cuerpo base.** Lo suyo (cabeza, pelo, orejas, manos, cola y lo que usa en sus gestos) más un maniquí liso y sin rasgos. `taller/maniqui.py` lo arma igual para todos, a la medida del esqueleto de cada quien y del color de su piel. Va en trozos: torso, cintura, cadera y, por lado, brazo, antebrazo, muslo, pierna, tobillo y pie. En Blockbench son las piezas `maniqui_…`: no las edites, se rehacen con el modelo.
- **Ropa.** `lore/ropa.json` dice qué piezas del modelo forman cada prenda, en qué casilla del equipo va y qué trozos del cuerpo base tapa del todo. Cada prenda es además un objeto del juego: Común, sin efecto y con su icono en `media/items/ropa`.
- **Piel de una prenda** (`piel` en la tabla). Lo que su dueño enseña con ella y no es tela: el pecho de Brando bajo su abrigo, las piernas bajo una falda. Solo se le ve a él. A otro personaje le pasa la tela, y debajo se le ve su propio cuerpo base.
- **En el juego.** De origen cada quien lleva toda su ropa, sin tenerla en la ficha. Lo que equipa con figura ocupa su casilla y quita de ahí la prenda de origen. Al quitárselo, vuelve. `godot/Personaje3D.gd` cose en una sola malla lo que se ve.
- **Equipo rígido.** Lo que se equipa y no es ropa de nadie (la gabardina, un sombrero, un anillo, la lanza) son piezas sueltas de `media/items/3d/equipo`, de la entrega de GPT. `lore/equipo3d.json` dice dónde va cada una en cada cuerpo: el hueso, su base y su sitio desde ese hueso en reposo. Ahí mismo, `quita` son las casillas de las que además retira la ropa de origen, y `forra` los trozos del cuerpo base que se pintan del color de su tela si nada más los cubre. Un cuerpo nuevo necesita sus filas para enseñar estos objetos. Para verlo sin abrir el juego: `godot --path godot -s ../arte3d/taller/probador.gd -- quien=vincere,alice viste=153@armadura,152@casco manos=97,117 salida=<ruta>.png`.
- **Prendas de otro.** Se ajustan a los huesos de quien las lleva, sin cambiar de talla. Gorros y lentes se ajustan además a su cara. Para eso cada modelo dice dónde tiene los ojos y la coronilla: sale solo de la pieza `cara` y de los huesos `parpado…`, y quien no tiene cara humana lo dice con `cabeza` en la tabla.

Al cambiar la tabla, `node arte3d/taller/a_glb.mjs` rehace los `.glb` y `node arte3d/taller/iconos.mjs` los iconos. Los dos admiten nombres de carpeta para hacer solo esos. En `Ver personajes.bat` se elige «Con su ropa» o «Cuerpo base».

`test/ropa.test.js` y `test/ropa-3d.gd` lo comprueban.

## Hacer uno nuevo

Necesita Blender 5.1 y Node. Cada personaje es un guion en `taller/` que usa las piezas comunes: `personaje.py`, `malla.py`, `partes.py`, `rostro.py`, `cara.py`, `pose.py` y `andar.py`. Los primeros van en dos archivos (`alice.py` y `alice_mueve.py`). Los demás usan además `kit.py`, que ya trae cuerpo, chaqueta, falda, botas, manos, pelo, cadenas, tela pintada y pasos. Para uno nuevo copia `vincere.py`, `sakury.py`, `hoshika.py` o `sebastian.py`, el que más se le parezca.

- `sh taller/haz.sh alice` rehace el proyecto y el `.glb`. Si alguien editó el `.bbmodel` a mano, se detiene y no lo pisa.
- Uno nuevo nace como borrador: su carpeta lleva un `.gitignore` y ni git ni el juego lo ven. Llama a la carpeta como su archivo del juego, por ejemplo `kaien-arashi`. Cuando Patrick lo apruebe: `node taller/a_glb.mjs --aprueba kaien-arashi`.
- Nace con cuerpo y ropa separados. El maniquí se pone solo. Apunta sus prendas en `lore/ropa.json` y haz que cada una tape trozos enteros del cuerpo base. La piel que se ve debe ser el propio maniquí, sin piezas de piel dentro de una prenda. La cabeza va completa bajo un gorro. Llama `cara` a la pieza de su cara y `parpado…` a los huesos de sus párpados.
- Fotos: `mira.mjs` (cualquier ángulo y movimiento), `tira.mjs` (un movimiento en cuadros), `encima.mjs` (la cara encimada con su lámina, con regla) y `patina.mjs` (cuánto resbalan los pies).

## Verlo dentro del juego

`taller/rodaje.gd` maneja Godot desde fuera y saca fotos; las órdenes están al principio del archivo. Con `--borradores` enseña también los que aún no se aprueban. `taller/mesa.mjs` dirige una mesa de prueba con más gente o en pelea.

## Lo que no es nuestro

- `taller/visor/three.min.js` y `GLTFLoader.js`: three.js r147, licencia MIT.
- `taller/base/`: dos cabezas de muestra de VRoid Studio, licencia CC0. De ahí sale el volumen de todas las caras menos la de Brando.

# Mapas con Tiled y arte de piezas

Para quien ayude a hacer niveles sin tocar código, y para quien cambie el arte de suelos y muebles.

## El Lobby de nueve sectores

La demo nueva usa la semilla 1701. Cada sector mide 100 × 100 casillas de un metro de lado. A aumenta al norte y B al este. El campamento queda en A0 B0, los salones con columnas en A1 B0 y los pasillos anómalos en A1 B-1. Los otros seis sectores son interpretaciones editables del entorno.

En una partida existente, entra como DM al Nivel 0 y abre **Construir el nivel → Ampliar el Lobby** sobre el plano de 96 × 64. Descarga primero el paquete para Tiled. Es una copia del plano y sus objetos estáticos. Para respaldar la partida completa usa el respaldo de la mesa.

1. Elige la semilla, pulsa **Vista previa** y revisa los accesos. La periferia cambia con la semilla. El campamento se traslada 102 casillas al este y 118 al sur con las fichas, rótulos, puertas, aparición y exploración.
2. Termina las peleas y el reparto. Confirma **Ampliar a 300 × 300**. Se abren cuatro pasos de tres casillas en el límite del plano original. Si hubo cambios desde la vista previa, repítela.
3. Usa **Ir al sector** para mover la cámara. **Cargar plano oficial** sobre el Lobby ampliado restaura el trazado de semilla 1701 y reinicia la niebla. Importar un TMJ reemplaza el plano. Para conservar la exploración usa la ampliación.

Con visión automática, la mesa recuerda el terreno descubierto. El Lobby grande revela hasta cinco casillas alrededor del jugador y siete sobre una fuente de luz. Cada casilla de bruma atravesada consume dos unidades adicionales de visión. Las paredes cortan la vista. La linterna ilumina lo conocido. Los agujeros desplazan al jugador dentro del nivel sin infligir daño.

## Remodelar A0 B0

En una partida con el Lobby de 300 × 300 usa **Construir el nivel → Remodelar A0 B0**. Antes de confirmar guarda una copia de la mesa. Se sustituye la construcción del sector central, se reinicia su exploración y se trasladan sus fichas. Las personas del sector aparecen junto al sello. Las ruletas abiertas se reúnen en la plaza. Se conservan las fichas y destinos de las dos puertas. El resto del terreno y la exploración exterior se mantienen. Se añaden bandadas de Virutas. La demo nueva ya incluye esta distribución.

Al norte está Jojaro en recepción y al sur Brando en entrenamiento. Al oeste están Noire en alojamiento, Edwin en el mercado y la sala de reunión. Al este están Kairo en el comedor, Lycoris en la clínica y Raegar en administración.

Para comprar, pisa una casilla contigua a la cara del mostrador con icono y abre **Interactuar**. Los mostradores de mercado, comedor y farmacia se pueden colocar también en otros mapas con el constructor. Cada compra agrega una unidad al inventario y queda en el historial de la ficha.

El archivo TMJ contiene el terreno y las fichas estáticas. Las bandadas y las máquinas activas son estado de la partida. Para actualizar una mesa existente utiliza la acción de remodelación.

## Agujeros de desplazamiento

En **Construir el nivel → Agujero · 1–7** toca suelo libre o una pieza de agujero aislada. El servidor sortea el número de casillas y las conecta por lados. Si falta espacio puede quedar más pequeño. No se sustituyen objetos ni se cierran pasos obligados. Cada casilla teletransporta dentro del mismo nivel sin daño.

En los mapas ya guardados puedes ajustar agujeros concretos sin volver a generar el nivel. El pincel normal permite colocar o borrar la pieza 6 manualmente. Tiled guarda una pieza por casilla. El juego forma un solo contorno al dibujar las piezas vecinas visibles. Dos piezas unidas solo por una esquina se ven separadas.

## Herramientas del constructor

Busca una pieza por su nombre. Con el pincel, Alt + clic copia la pieza de la capa activa. El ancho admite 1, 3, 5 o 7 casillas. Los módulos incluyen enfermería, archivo, esquina reforzada y banco de niebla. El generador de cada tema admite una semilla. Previsualizar muestra el resultado sin guardarlo. Generar reemplaza la construcción.

## Hacer un nivel en tu computadora

1. Instala Tiled, que es gratis: https://www.mapeditor.org
2. Quien dirige entra en Mapa → Construir el nivel → **Descargar para Tiled** y te manda el `.zip`. Si el nivel está vacío, sirve igual como plantilla.
3. Descomprime la carpeta y abre `mapa.tmj` con Tiled. No separes los archivos.
4. Pinta con las piezas de «ariadna-piezas»:
   - En la capa **Suelos** van los suelos y las paredes.
   - En la capa **Objetos** van los muebles.
   - Para cambiar el tamaño, usa Mapa → Redimensionar mapa. El máximo es 500 × 500 casillas.
5. En la capa **Detalles** puedes poner puntos con Insertar punto. En «Clase» escribe qué es cada uno:

   | Clase | Qué es | Propiedades |
   | --- | --- | --- |
   | `rotulo` | texto escrito en el suelo (el nombre del punto, hasta 60 letras) | — |
   | `aparicion` | donde aparecen quienes llegan al nivel | — |
   | `puerta` | puerta a otro nivel | `nivel` (número del nivel) y `cerrada` (sí o no) |
   | `personaje` | un NPC que ya exista en la mesa (el nombre del punto) | — |
   | `contenedor` | un cofre o mueble con botín | `clave`: copia una de las que ya vienen |

6. Guarda y manda solo `mapa.tmj`.

## Cargarlo en la mesa (quien dirige)

Mapa → Construir el nivel → **Importar de Tiled** y elige el `.tmj`. También acepta `.tmx`.

- Antes de cambiar nada, dice el tamaño, cuántos rótulos y puertas trae, y qué se dejó fuera. Por ejemplo, avisa de piezas que no son de Ariadna (esas casillas quedan vacías), de puntos sin nombre o fuera del mapa, de puertas a niveles que no existen y de personajes que no están en la mesa.
- Si el nivel ya tenía algo construido, primero descarga una copia de lo que había.
- El mapa importado reemplaza lo construido y queda cubierto de niebla.
- No se puede importar mientras haya una pelea en ese nivel.

Formatos que lee: CSV, base64, base64 con zlib o gzip, mapas infinitos y piezas giradas (el giro se ignora). No lee zstd: en Tiled, cámbialo en Mapa → Propiedades del mapa → Formato de capa → CSV.

## Arte definitivo de las piezas

El dibujo automático se reemplaza poniendo una lámina en `media/piezas.png`. No hace falta tocar código; basta con reiniciar el servidor.

- Es una cuadrícula de 16 columnas. Cada casilla mide 48 × 48 píxeles.
- Las filas 1 a 4 (casillas 0 a 63) son los suelos y las paredes, en el orden `abc…z ABC…Z 0-9`. Es la misma letra del mapa: `a` es la casilla 0, `b` la 1, y así sigue.
- Las filas 5 a 8 (casillas 64 a 127) son los muebles, en el mismo orden de letras.
- Una casilla transparente sigue con el dibujo automático. Se puede cambiar el arte poco a poco.
- La plantilla más cómoda es la `ariadna-piezas.png` del paquete para Tiled: tiene el mismo orden y muestra qué pieza va en cada casilla.
- Hoy cada pieza tiene un solo dibujo. Ni el suelo ni las paredes cambian según las casillas vecinas.

El código está en `public/tiled.js` (importar y exportar), `public/tiles.js` (`pieceArt`, carga de la lámina) y `src/maps.js` (operación `import`). Las pruebas están en `test/mapas.test.js`.

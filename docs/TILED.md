# Mapas con Tiled y arte de piezas

Para quien ayude a hacer niveles sin tocar código, y para quien cambie el arte de suelos y muebles.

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

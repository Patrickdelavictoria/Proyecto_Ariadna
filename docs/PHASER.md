# Phaser en Ariadna

Resumen técnico de la migración gradual a Phaser 4.3.0 (servido localmente). Ábrelo solo si vas a tocar el dibujo del mapa. Lo pendiente está en `docs/PENDIENTES.md`, sección «Gráficos y cinemáticas».

## Estado

Etapas 1 (terreno) y 2 (fichas) terminadas el 15 de diciembre de 2026, más partículas. Canvas sigue siendo el motor predeterminado: el jugador activa Phaser en Esc → Probar Phaser, y recargar, salir del mundo o «Volver al motor original» lo apagan. El cambio de motor es local y no toca la partida. La mesa clásica y la consola del DM siguen solo en Canvas. Hoy Phaser iguala el rendimiento de Canvas (60 cuadros por segundo en las pruebas), no lo mejora.

**Etapa 3 (no empezada):** llevar luz y niebla dentro de Phaser para no subir la textura intermedia entera en cada cuadro. Necesita que Patrick revise la paridad y la apruebe. Antes de hacer Phaser el predeterminado, comparar tiempos de cuadro, memoria y latencia en escritorio y móvil, y pedir su aprobación.

## Cómo está montado

Capas, de abajo arriba: terreno (Phaser), lienzo intermedio con efectos y niebla subido como textura, fichas ordenadas por `y` (Phaser), y el Canvas 2D superior con nombres, ambiente, barras e interacción. Paneles en HTML. La escena se dibuja a la densidad de pantalla con tope de 2560 × 1440 (`MAX_PIXELS`).

| Archivo | Qué hace |
| --- | --- |
| `src/app.js` | Sirve `GET /vendor/phaser.js` solo con sesión. El arranque normal no descarga Phaser. |
| `public/world.js` | `startPilot` importa motor y adaptador; `stopPilot` invalida cargas pendientes y devuelve el control (espera máxima 15 s). |
| `public/stage.js` | `Stage.externalLoop(true)` suspende el ciclo de Canvas. `MapScene.draw(now, terrain, actors)` mantiene cámara, zoom y orden; `tokenViews` calcula las fichas una vez para los dos motores (también las poses de pelea). |
| `public/phaser-terrain.js` | `mountTerrain(Phaser, surface, ready, fail)` devuelve un desmontaje idempotente. Reutiliza los bloques de 16 × 16 de `MapScene.chunk`. |
| `public/phaser-characters.js` | `CharacterLayer`: una imagen por pieza de ficha; textura de 48 × 48 que se repinta solo al cambiar aspecto o fotograma. |
| `public/phaser-particles.js` | `ParticleLayer` en `surface.fx` (solo WebGL). `SOURCES` dice qué suelta cada pieza, `RECIPES` cómo se ve. |
| `test/phaser.test.js` | Entrega autenticada, cámara, bloques, texturas, orden sin duplicados y pérdida de contexto. |

El adaptador recibe `{s, img, W, H, x0, y0, x1, y1}`: `s` es una celda en píxeles CSS y los límites de celdas son inclusivos. Redondea `surface.cam` igual que Canvas y no multipliques el desplazamiento por la densidad de pantalla.

## Lo que no se puede romper

- **Una sola fuente de estado.** Phaser solo lee la vista actual. Red y acciones siguen igual: `/live` con `{type:"watch", place, shape, rev}` y `POST /api`; sin segunda conexión ni pasos repetidos al reconectar.
- **Autoridad del servidor.** `visibleMap` (`src/app.js`) y `mapView` (`src/maps.js`) filtran por plaza y descubrimiento. No cargues planos completos, secretos ni catálogos en Phaser.
- **Recuperación.** Un solo reloj de exploración. Si falla la importación, se agota el tiempo o se pierde el contexto WebGL, la misma `MapScene` vuelve a Canvas sin perder la sesión. Limpia texturas y eventos al cambiar de nivel o plaza; una importación tardía no reactiva el piloto.
- **Cada ficha se pinta una vez, en un solo motor.** Si falta la capa de personajes, Canvas pinta las fichas sobre el terreno de Phaser.

Para comprobar a mano: alternar el motor tres veces, mover a Mira mientras un DM observa desde otro perfil, cortar y recuperar la red, zoom, pantalla completa, 390 × 844 y giro de pantalla.

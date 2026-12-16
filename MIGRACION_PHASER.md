# Ariadna · Migración gradual a Phaser

## Encargo para Claude Code

> Trabaja exclusivamente en la copia local de `desarrollo`. Lee esta guía y examina el código antes de editar. Las etapas 1 y 2 están hechas (ver «Resultado de la etapa 2»). No empieces otra etapa sin que Patrick revise la paridad. Conserva el motor original como predeterminado y el botón para volver. No toques `main` sin aprobación explícita de Patrick. Deja las pruebas, el resultado y los pendientes en este documento. No publiques ni despliegues.

Usa la carpeta local `C:\Users\nidea\Proyecto_Ariadna`. La carpeta antigua `ariadna_base` pertenece a otra versión. **Abrir solo el repositorio de GitHub omite el trabajo local** en el momento de esta entrega. La base inmersiva está en `e0556c4`. El siguiente commit incorpora este documento y Phaser. `main` y la referencia local `origin/desarrollo` estaban en `3d83659`. Verifica el estado actual antes de continuar.

```powershell
Set-Location -LiteralPath 'C:\Users\nidea\Proyecto_Ariadna'
git status -sb
if ((git branch --show-current) -ne 'desarrollo') { throw 'Revisar la rama antes de editar' }
git log -3 --oneline --decorate
git log -1 --oneline -- MIGRACION_PHASER.md
git rev-parse main
git diff --check
```

Conserva cualquier cambio del usuario. Si faltan `public/phaser-terrain.js` o el commit de exploración, localiza la copia correcta antes de editar. Evita `pull`, `reset`, `clean` y cambios de rama para resolver discrepancias. No hagas merge, push, despliegue ni cambios en producción. No incluyas credenciales, sesiones, archivos de datos ni contenido privado de la mesa en un prompt, un commit o un servicio externo.

## Arranque seguro

El proyecto usa Node.js y SQLite. El mínimo indicado en `package.json` es Node 20.12. La entrega se probó con Node 26.15.0. Phaser está fijado en `4.3.0` y se sirve localmente. En una copia nueva usa `npm ci` para instalar el árbol de `package-lock.json`. Si ya están las dependencias, basta con comprobarlas.

```powershell
node -v
npm.cmd ls phaser --depth=0
npm.cmd test
```

En otra terminal de PowerShell, desde la misma carpeta, arranca una demo aislada. `server.js` también carga `.env`, así que define la base temporal antes del arranque.

```powershell
$env:DATABASE_FILE = Join-Path ([IO.Path]::GetTempPath()) ('ariadna-phaser-' + [guid]::NewGuid().ToString() + '/demo.db')
$env:ARIADNA_ENABLE_AI = '0'
$env:ADMIN_EMAIL = 'admin@demo.local'
$env:PORT = '3000'
npm.cmd run dev
```

Abre [la demo local](http://localhost:3000/dev). Si el puerto ya está ocupado, cambia `PORT` y usa ese puerto en la URL. Elige otro perfil de navegador para probar una segunda sesión. Las pestañas normales comparten las cookies de localhost. No uses `dev:reset`. Para conservar el progreso al reiniciar, reutiliza el mismo valor de `DATABASE_FILE`. Los recursos se cargan al arrancar el servidor. Después de editar `public/` reinicia el proceso y recarga el navegador.

## Qué funciona en la etapa 1

1. Entra como **Mira**. Si ves la mesa clásica, pulsa **Entrar al mundo**. Al entrar se usa Canvas 2D.
2. Pulsa **Esc → Probar Phaser**. El indicador superior muestra `Phaser · WebGL` o `Phaser · Canvas` cuando la escena está lista. El estado de la conexión se indica por separado.
3. Usa WASD o las flechas, `I` para el inventario y `E` junto al archivero. El nivel 4 permite caminar y usa una ilustración de fondo.
4. Elige **Menú → Volver al motor original**. Verifica la misma posición y ficha. Vuelve a activar Phaser. Recargar o salir del mundo también desactiva el piloto. El cambio de motor es local y no modifica la partida.
5. En `/dev` prueba **Patrick · jugar con Vincere**. En el Lobby hay terreno por bloques, niebla y otro personaje. La demo inicial incluye una pelea en ese mapa y solo se camina en el turno propio. Prueba el movimiento con Mira.
6. Elige **Patrick · dirigir como DM provisional** para comprobar la consola. Los DM conservan su vista habitual y el editor. El selector del motor está reservado al jugador en el mundo inmersivo.

La primera etapa migró el fondo y el terreno estático, y la segunda las fichas. Phaser dirige el ciclo de dibujo y proyecta la cámara calculada por el juego. Un lienzo intermedio pinta objetos animados, luz, rótulos y niebla, y sube como textura entre el terreno y las fichas. El Canvas 2D superior conserva los nombres, el ambiente y la interacción. Los paneles y las barras siguen en HTML. La mesa clásica y la consola del DM conservan sus motores actuales. Phaser todavía no mejora el rendimiento: hoy lo iguala.

## Dónde continuar

| Archivo | Responsabilidad |
| --- | --- |
| `src/app.js` | Sirve `GET /vendor/phaser.js` tras autenticar, con la licencia del paquete. Carga solo el módulo ESM permitido. `public/` sirve el adaptador. El arranque normal no descarga Phaser. |
| `public/world.js` | `startPilot` importa el motor y el adaptador al elegirlos. `stopPilot` invalida cargas pendientes, desmonta y devuelve el control. `leave` lo llama antes de salir. La espera máxima de inicio es de 15 segundos. |
| `public/stage.js` | `Stage.externalLoop(true)` suspende el ciclo original de esa superficie. `MapScene.draw(now, terrain, actors)` mantiene la cámara, el zoom y el orden de dibujo; sin los dos últimos argumentos recorre el camino original. `tokenViews` calcula las fichas una vez para ambos motores. |
| `public/phaser-terrain.js` | `mountTerrain(Phaser, surface, ready, fail)` devuelve una función de desmontaje idempotente. La escena `Exploracion` controla el reloj. `TerrainLayer` reutiliza el fondo y los bloques visibles de `MapScene.chunk` de 16 × 16 celdas. Reemplaza texturas cuando cambia el lienzo fuente y retira las que salen de pantalla. |
| `public/phaser-characters.js` | `CharacterLayer` (opcional). `under(surface)` entrega el lienzo intermedio y `render(views)` coloca una imagen por pieza de ficha, ordenada por profundidad. Si el módulo no carga, Canvas sigue pintando las fichas sobre el terreno de Phaser. |
| `public/world.css` | `.phaserTerrain` queda detrás del lienzo de la partida. Solo la superficie superior recibe los gestos. Phaser tiene desactivados entrada y audio. |
| `public/chibi.js` | `drawChibi` compone el aspecto y `chibiFrame` elige el fotograma. `lookStamp` y `spriteStamp` indican cuándo hay que volver a pintar un cuadro. |
| `test/phaser.test.js` | Cubre entrega autenticada y diferida, cámara, bloques de borde, descarte de texturas y recuperación del reloj con una pérdida de contexto simulada. |

El adaptador recibe `{s, img, W, H, x0, y0, x1, y1}`. `s` mide una celda en píxeles CSS, `W/H` son las dimensiones del mundo y los límites de celdas son inclusivos. Redondea `surface.cam` igual que Canvas. Mantén alineados terreno, fichas, niebla y `cellAt` durante zoom y cambio de tamaño. Evita multiplicar el desplazamiento por la densidad de pantalla.

## Contratos que deben seguir funcionando

- **Estado y permisos.** `public/app.js` combina las fichas recibidas con `s.same` y reconstruye la geometría de `shapeSame` solo cuando coincide `shape`. `public/live.js` compara plaza, nivel y revisión. Mantén ese flujo. El adaptador gráfico solo lee la vista actual.
- **Red.** El cliente envía `{ type: "watch", place, shape, rev }` por `/live`. `src/live.js` notifica cambios y entrega el mapa filtrado. Las acciones siguen pasando por `POST /api`. Si se corta el socket, continúa la consulta periódica. No crees una segunda conexión ni repitas un movimiento al reconectar.
- **Autoridad.** `visibleMap` en `src/app.js` y `mapView` en `src/maps.js` limitan la información por plaza y descubrimiento. Respeta las celdas `?`, NPC desconocidos y fichas ocultas. El servidor valida movimiento y colisiones. No cargues planos completos, secretos ni catálogos en Phaser. La manzana muestra las cinco opciones del jugador y luego solo su raza.
- **Partida.** Conserva invitaciones, permisos de los 18 jugadores y 3 DM, relevo, auditoría y aprobación humana de propuestas de IA. Esta migración gráfica no requiere cambios en datos ni en autenticación.
- **Recuperación.** Mantén un único reloj de exploración y una sola ruta de entrada. Una importación fallida, el tiempo agotado o la pérdida del contexto deben devolver la misma instancia de `MapScene` al motor original. Limpia texturas, eventos y referencias al cambiar de nivel o de plaza. Una importación tardía no debe reactivar el piloto.

## Resultado de la etapa 2

Hecha el 15 de diciembre de 2026 en `desarrollo`. Canvas sigue siendo el motor predeterminado.

**Cómo quedó.** Orden de las capas: terreno (−1 y 0), efectos y niebla (1), fichas de atrás hacia delante (2 en adelante) y, en el lienzo superior, nombres y ambiente. Pasaron a Phaser todas las fichas, no solo las que tienen `look`: anillos, contenedores, retratos y objetos se intercalan por `y`, así que dejar algunos en Canvas rompería el orden. El cuerpo de un personaje es una textura de 48 × 48 que se repinta solo al cambiar el aspecto o el fotograma. Los halos que laten se repintan por pasos.

**Cambio en el terreno.** La escena de Phaser se dibuja ahora a la densidad de la pantalla; en la etapa 1 era siempre 1. Hacía falta para que las fichas y los rótulos no se vieran borrosos en móvil. Tiene un tope de 2560 × 1440 píxeles (`MAX_PIXELS`): sin él, en 3840 × 2160 reales bajaba a 41 cuadros por segundo.

| Comprobación | Resultado |
| --- | --- |
| `npm test` | 42 pruebas correctas. Dos nuevas: orden, duplicados, texturas y aspecto; y que cada ficha se pinta una sola vez en un solo motor. |
| Canvas antes y después de extraer `tokenViews` | Idéntico, 0 píxeles distintos, en los dos niveles a densidad 1, 1,25 y 2, con y sin fichas solapadas. |
| Canvas frente a Phaser, misma escena congelada | Menos del 0,7 % de píxeles distintos, por muestreo de un píxel en bordes. Mismo orden y posición. |
| Uso en Chrome | Mover, girar, inventario, tres cambios de motor, entrada y salida de fichas, cambio de aspecto, cambio de plaza por el DM, corte de red sin repetir pasos, 390 × 844, giro de pantalla y recarga. El DM ve la misma casilla. |
| Fallos simulados | Sin Phaser vuelve a Canvas con la sesión viva. Sin la capa de personajes queda el terreno en Phaser. La pérdida real de contexto WebGL vuelve a Canvas. |
| Canvas interno de Phaser | Funciona con WebGL desactivado (pendiente de la etapa 1, resuelto). |
| Fluidez (Intel UHD, 1920 × 1080 a densidad 1 y 2, y 390 × 844 a densidad 2) | 60 cuadros por segundo en los dos motores. |

**Pendientes.** Teléfonos y gestos en dispositivos físicos. Mesa con 21 personas reales. Memoria: no se midió. Por encima de 2560 × 1440 píxeles reales, Phaser se ve algo menos nítido que Canvas. La textura intermedia se sube entera en cada cuadro; migrar luz y niebla a Phaser quitaría ese coste y debería ser la siguiente etapa, si Patrick la aprueba.

## Cambio posterior: la pelea ocurre en el mapa

Pedido de Patrick, aparte de la migración. `BattleScene` ya no existe: la pelea usa `MapScene` y `public/battle.js`. Las poses salen de `tokenViews`, así que valen para los dos motores. Con el piloto activo, las casillas y los marcos van en la capa intermedia y las barras, números y proyectiles en el lienzo superior. Se abrió una pelea con Phaser WebGL y se ve igual que en Canvas; no se jugó entera con el piloto. La suite tiene ahora 46 pruebas.

## Partículas, luz y cinemáticas

Pedido de Patrick el 16 de diciembre de 2026. Canvas sigue siendo el motor predeterminado.

- **Partículas** (`public/phaser-particles.js`, solo WebGL). `mountTerrain` crea `ParticleLayer` si el módulo carga y la deja en `surface.fx`; al desmontar vuelve a `null`. Los emisores trabajan en casillas y se escalan con el zoom. `SOURCES` dice qué suelta cada pieza del nivel y `RECIPES` cómo se ve. Solo usa casillas exploradas, con un tope de partículas por segundo. Los golpes llegan desde `arena` con `fx.hit`.
- **Luz** (`public/light.js`, los dos motores). Sustituye a la penumbra circular. Las manchas de las lámparas se calculan una vez por plano; la del jugador, en cada cuadro.
- **Suelo** (`public/ground.js`, los dos motores). Se pinta dentro de los bloques de 16 × 16, salvo el agua.
- **Cinemáticas** (`public/cine.js`, los dos motores). Solo presentación: se saltan con un toque o una tecla y los golpes esperan a que terminen. `cine.view()` lleva la cámara y `cine.offset()` la sacude. Las del DM viven en memoria 20 segundos; no tocan la base de datos.
- **Movimiento reducido:** sin partículas, sacudidas ni recorridos de cámara.

| Escena con 10 o más luces | Cuadros por segundo | Dibujo por cuadro |
| --- | --- | --- |
| Canvas antes | 60 | 1,6 ms |
| Canvas ahora | 60 | 1,7 ms |
| Phaser ahora | 60 | 2,1 ms |
| Móvil simulado, 390 × 844 a densidad 2 | 60 en los dos | 1,8 ms o menos |

Medido en Chrome sin ventana. No se probó en teléfonos reales.

## Estado de entrega · 16 de diciembre de 2026

Punto de parada para seguir en otra sesión desde la rama `desarrollo` del repositorio. Los avisos de arriba sobre el trabajo que solo está en la copia local ya no se aplican: todo está subido.

**Resultado.** Las etapas 1 y 2 están terminadas y Canvas sigue siendo el motor predeterminado. No se empezó la etapa 3 (luz y niebla dentro de Phaser); necesita que Patrick revise la paridad. Después de la etapa 2 se añadieron, para los dos motores salvo las partículas: pelea en el mapa, habilidades de las razas, creación de personaje, luz y suelo procedurales, cinemáticas, diálogos, puertas, e invocaciones con casilla elegida y arte reemplazable.

**Último cambio.** Razas confirmadas de cinco personajes más, y habilidades completas de Shiro Lin, Kitzuri, Blue y Vincere. En pantalla: marcar varios objetivos y confirmar (`public/battle.js`), luz propia del jugador (`globe` en `public/light.js`), y estructuras y «Dormir» en la ficha (`public/sheet.js`).

| Comprobación | Resultado |
| --- | --- |
| `npm test` | 94 pruebas correctas. |
| Navegador, Canvas y Phaser WebGL, 1500 × 1000 | Marcar dos enemigos y lanzar los búhos, acciones del Rakun, registrar una estructura y «Dormir»: bien y sin errores. El dibujo de la Bola de Luz se comprobó forzando su radio, no lanzándola desde la pantalla. |

**Pendientes.** Teléfonos reales, 21 personas a la vez, memoria, Discord real e imagen de Docker. Lo nuevo no se probó en la partida real ni en móvil simulado. Las fichas reales reciben su raza al arrancar el servidor con esta versión.

**Dónde seguir.** 1) La tabla «Razas que aún necesitan atención», empezando por las que juega alguien ahora. 2) Objetos con efecto escrito que no se aplica. 3) Los supuestos por confirmar con la DM. Todo está en `docs/PENDIENTES.md`, sección 2 bis. Ryūzoku espera a que la DM defina sus habilidades por elemento.

## Plan original de la etapa 2 · Personajes en exploración

1. Extrae de `MapScene.draw` el cálculo visual de las fichas en una función compartida. Conserva `this.at`, posición, orientación, escala, aspecto, `mine` y orden por `y`. Comprueba primero que Canvas sigue dibujando lo mismo.
2. Implementa una capa de personajes opcional en un módulo independiente. Empieza por un personaje con `look`. Reutiliza `drawChibi` para preparar los fotogramas en una textura y actualízala solo al cambiar el aspecto o fotograma. Usa el identificador de ficha dentro de la plaza y del nivel actuales. Retira los objetos al desaparecer de la vista autorizada.
3. **Cuida el orden de las capas.** Hoy la niebla está sobre el terreno y debajo de las fichas. Un sprite añadido directamente a la escena inferior quedaría bajo la niebla. Una vía gradual es componer la capa intermedia de efectos y niebla en una textura situada entre el terreno y los personajes. Mide su coste antes de adoptarla. Conserva el orden respecto de objetos, anillos y nombres. Pinta cada ficha una sola vez y mantén la ruta Canvas si faltan recursos.
4. Mantén desactivadas las físicas y entradas adicionales. Usa la interpolación existente entre posiciones aceptadas por el servidor. Prueba ambos niveles, movimiento, cambio de dirección, entradas y salidas de fichas, cambio de plaza, aparición de niebla y regreso a Canvas.
5. Amplía las pruebas para verificar eliminación de texturas, cambio de aspecto, orden y ausencia de duplicados. Registra resultados y pendientes. Detente tras esta etapa para revisar la paridad.

Más adelante se pueden migrar efectos y luces, y valorar un importador de mapas fuera del cliente. Antes de cambiar el motor predeterminado, compara tiempos de cuadro, memoria y latencia en escritorio y móvil y pide la aprobación de Patrick.

## Comprobaciones de entrega

En la primera etapa pasaron **40 pruebas** con `node --test`, incluidas las de mapas, conexión, visibilidad y permisos. En navegador local se comprobó WebGL con Mira y Vincere, cambio de motor en ambos sentidos, recarga, inventario, interacción, redimensionado a 390 × 844 y acceso a la consola del DM. La pérdida de contexto se simuló en una prueba unitaria. Quedan por verificar el renderizador Canvas interno de Phaser, los gestos en dispositivos físicos y el rendimiento con 21 personas reales.

Para cada etapa vuelve a ejecutar `npm test` y `git diff --check`. Compara `git rev-parse main` con el valor de inicio y revisa `git status -sb`. Prueba también lo siguiente antes de habilitar más capas.

- Alternar tres veces el motor, cerrar un panel, volver a la mesa clásica y regresar. Debe quedar un lienzo de exploración en modo original y dos en el piloto, sin pasos dobles.
- Observar desde otra sesión de DM un movimiento de Mira. Desconectar y reconectar, comprobar la posición y verificar que no se ha repetido una acción. Confirmar que abrir inventario o escribir impide mover la ficha.
- Comprobar zoom, pantalla completa, tacto y giro de pantalla. Verificar la misma niebla y los mismos personajes en ambos motores.
- Simular un fallo de carga del módulo en una demo aislada. Confirmar la vuelta a Canvas sin perder la sesión. Si falla la paridad, mantener el piloto opcional y corregir la capa afectada en `desarrollo`.

# Ariadna · Migración gradual a Phaser

## Encargo para Claude Code

> Trabaja exclusivamente en la copia local de `desarrollo`. Lee esta guía y examina el código antes de editar. Continúa solo con la etapa 2, los personajes de la exploración. Conserva el motor original como predeterminado y el botón para volver. No toques `main` sin aprobación explícita de Patrick. Deja las pruebas, el resultado y los pendientes en este documento. No publiques ni despliegues.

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
5. En `/dev` prueba **Patrick · jugar con Vincere**. En el Lobby hay terreno por bloques, niebla y otro personaje. La demo inicial incluye combate y puede impedir caminar. Prueba el movimiento con Mira.
6. Elige **Patrick · dirigir como DM provisional** para comprobar la consola. Los DM conservan su vista habitual y el editor. El selector del motor está reservado al jugador en el mundo inmersivo.

La primera etapa migra el fondo y el terreno estático. Phaser dirige el ciclo de dibujo y proyecta la cámara calculada por el juego. La capa superior de Canvas 2D conserva los objetos animados, la luz, los rótulos, la niebla, las fichas y la interacción. Los paneles y las barras siguen en HTML. El combate, la mesa clásica y la consola del DM conservan sus motores actuales. No se ha medido una mejora de rendimiento.

## Dónde continuar

| Archivo | Responsabilidad |
| --- | --- |
| `src/app.js` | Sirve `GET /vendor/phaser.js` tras autenticar, con la licencia del paquete. Carga solo el módulo ESM permitido. `public/` sirve el adaptador. El arranque normal no descarga Phaser. |
| `public/world.js` | `startPilot` importa el motor y el adaptador al elegirlos. `stopPilot` invalida cargas pendientes, desmonta y devuelve el control. `leave` lo llama antes de salir. La espera máxima de inicio es de 15 segundos. |
| `public/stage.js` | `Stage.externalLoop(true)` suspende el ciclo original de esa superficie. `MapScene.draw(now, terrain)` mantiene la cámara, el zoom y el orden de dibujo. Sin el segundo argumento recorre el camino original. |
| `public/phaser-terrain.js` | `mountTerrain(Phaser, surface, ready, fail)` devuelve una función de desmontaje idempotente. La escena `Exploracion` controla el reloj. `TerrainLayer` reutiliza el fondo y los bloques visibles de `MapScene.chunk` de 16 × 16 celdas. Reemplaza texturas cuando cambia el lienzo fuente y retira las que salen de pantalla. |
| `public/world.css` | `.phaserTerrain` queda detrás del lienzo de la partida. Solo la superficie superior recibe los gestos. Phaser tiene desactivados entrada y audio. |
| `public/chibi.js` | `drawChibi` compone el aspecto y `chibiFrame` elige el fotograma. Son la referencia para la próxima etapa. |
| `test/phaser.test.js` | Cubre entrega autenticada y diferida, cámara, bloques de borde, descarte de texturas y recuperación del reloj con una pérdida de contexto simulada. |

El adaptador recibe `{s, img, W, H, x0, y0, x1, y1}`. `s` mide una celda en píxeles CSS, `W/H` son las dimensiones del mundo y los límites de celdas son inclusivos. Redondea `surface.cam` igual que Canvas. Mantén alineados terreno, fichas, niebla y `cellAt` durante zoom y cambio de tamaño. Evita multiplicar el desplazamiento por la densidad de pantalla.

## Contratos que deben seguir funcionando

- **Estado y permisos.** `public/app.js` combina las fichas recibidas con `s.same` y reconstruye la geometría de `shapeSame` solo cuando coincide `shape`. `public/live.js` compara plaza, nivel y revisión. Mantén ese flujo. El adaptador gráfico solo lee la vista actual.
- **Red.** El cliente envía `{ type: "watch", place, shape, rev }` por `/live`. `src/live.js` notifica cambios y entrega el mapa filtrado. Las acciones siguen pasando por `POST /api`. Si se corta el socket, continúa la consulta periódica. No crees una segunda conexión ni repitas un movimiento al reconectar.
- **Autoridad.** `visibleMap` en `src/app.js` y `mapView` en `src/maps.js` limitan la información por plaza y descubrimiento. Respeta las celdas `?`, NPC desconocidos y fichas ocultas. El servidor valida movimiento y colisiones. No cargues planos completos, secretos ni catálogos en Phaser. La manzana muestra las cinco opciones del jugador y luego solo su raza.
- **Partida.** Conserva invitaciones, permisos de los 18 jugadores y 3 DM, relevo, auditoría y aprobación humana de propuestas de IA. Esta migración gráfica no requiere cambios en datos ni en autenticación.
- **Recuperación.** Mantén un único reloj de exploración y una sola ruta de entrada. Una importación fallida, el tiempo agotado o la pérdida del contexto deben devolver la misma instancia de `MapScene` al motor original. Limpia texturas, eventos y referencias al cambiar de nivel o de plaza. Una importación tardía no debe reactivar el piloto.

## Etapa 2 · Personajes en exploración

1. Extrae de `MapScene.draw` el cálculo visual de las fichas en una función compartida. Conserva `this.at`, posición, orientación, escala, aspecto, `mine` y orden por `y`. Comprueba primero que Canvas sigue dibujando lo mismo.
2. Implementa una capa de personajes opcional en un módulo independiente. Empieza por un personaje con `look`. Reutiliza `drawChibi` para preparar los fotogramas en una textura y actualízala solo al cambiar el aspecto o fotograma. Usa el identificador de ficha dentro de la plaza y del nivel actuales. Retira los objetos al desaparecer de la vista autorizada.
3. **Cuida el orden de las capas.** Hoy la niebla está sobre el terreno y debajo de las fichas. Un sprite añadido directamente a la escena inferior quedaría bajo la niebla. Una vía gradual es componer la capa intermedia de efectos y niebla en una textura situada entre el terreno y los personajes. Mide su coste antes de adoptarla. Conserva el orden respecto de objetos, anillos y nombres. Pinta cada ficha una sola vez y mantén la ruta Canvas si faltan recursos.
4. Mantén desactivadas las físicas y entradas adicionales. Usa la interpolación existente entre posiciones aceptadas por el servidor. Prueba ambos niveles, movimiento, cambio de dirección, entradas y salidas de fichas, cambio de plaza, aparición de niebla y regreso a Canvas.
5. Amplía las pruebas para verificar eliminación de texturas, cambio de aspecto, orden y ausencia de duplicados. Registra resultados y pendientes. Detente tras esta etapa para revisar la paridad.

Más adelante se pueden migrar efectos y luces, valorar un importador de mapas fuera del cliente y abordar el combate por separado. Antes de cambiar el motor predeterminado, compara tiempos de cuadro, memoria y latencia en escritorio y móvil y pide la aprobación de Patrick.

## Comprobaciones de entrega

En la primera etapa pasaron **40 pruebas** con `node --test`, incluidas las de mapas, conexión, visibilidad y permisos. En navegador local se comprobó WebGL con Mira y Vincere, cambio de motor en ambos sentidos, recarga, inventario, interacción, redimensionado a 390 × 844 y acceso a la consola del DM. La pérdida de contexto se simuló en una prueba unitaria. Quedan por verificar el renderizador Canvas interno de Phaser, los gestos en dispositivos físicos y el rendimiento con 21 personas reales.

Para cada etapa vuelve a ejecutar `npm test` y `git diff --check`. Compara `git rev-parse main` con el valor de inicio y revisa `git status -sb`. Prueba también lo siguiente antes de habilitar más capas.

- Alternar tres veces el motor, cerrar un panel, volver a la mesa clásica y regresar. Debe quedar un lienzo de exploración en modo original y dos en el piloto, sin pasos dobles.
- Observar desde otra sesión de DM un movimiento de Mira. Desconectar y reconectar, comprobar la posición y verificar que no se ha repetido una acción. Confirmar que abrir inventario o escribir impide mover la ficha.
- Comprobar zoom, pantalla completa, tacto y giro de pantalla. Verificar la misma niebla y los mismos personajes en ambos motores.
- Simular un fallo de carga del módulo en una demo aislada. Confirmar la vuelta a Canvas sin perder la sesión. Si falla la paridad, mantener el piloto opcional y corregir la capa afectada en `desarrollo`.

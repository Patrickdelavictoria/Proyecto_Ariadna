# Ariadna · contexto para asistentes (GPT, Claude u otro)

Léelo entero antes de tocar nada. `CLAUDE.md` solo apunta aquí: este es el único archivo de contexto que se mantiene.

Ariadna es una mesa de rol web (18 jugadores y 3 DM) ambientada en los Backrooms. Servidor Node + SQLite, cliente en JavaScript sin compilación y acceso con Discord. Dueño: Patrick. La creadora y DM decide las reglas. Se responde y se escribe todo en español.

## Estado actual

Actualizado el 16 de diciembre de 2026. Rama de trabajo: `desarrollo`. `main` está detrás a propósito.

- **Hecho:** exploración inmersiva por casillas, fichas, gachas, contenedores, relaciones con NPC, pelea por turnos dentro del mapa, habilidades de las razas, creación de personaje (solo fichas nuevas), tiradas de supervivencia, luz y suelos procedurales, y cinemáticas.
- **Phaser:** terreno, fichas y partículas. Es opcional; el motor original (Canvas) sigue siendo el predeterminado. Luz, suelos y cinemáticas funcionan en los dos; las partículas, solo con Phaser y WebGL.
- **Diálogos, puertas y caídas:** los NPC conversan con un diálogo que editan los DM; las puertas con destino cruzan solas de nivel; agujeros y puertas tienen su transición. Los textos de los NPC son provisionales.
- **Invocaciones:** quien invoca elige la casilla (hasta 2 de distancia); las torretas disparan sin moverse. Su arte se cambia dejando PNG en `media/invocaciones/` (guía en `docs/CHIBI.md`, sección 14). Las dos plantas de la Ninfa tienen dibujo provisional.
- **Razas:** las 12 fichas importadas tienen raza (Maple sigue como Humano Alterado). Shiro Lin, Kitzuri, Blue y Vincere tienen sus habilidades completas, con supuestos por confirmar. Ryūzoku espera a la DM. **Sigue por:** la tabla «Razas que aún necesitan atención» y luego los objetos con efecto sin aplicar (`docs/PENDIENTES.md`, sección 2 bis).
- **Pruebas:** 94 correctas con `npm test`.
- **Sin probar:** teléfonos reales, 21 personas a la vez, Discord real y la imagen de Docker.
- **Lo más urgente de decidir:** la regla de esquiva alarga mucho las peleas de nivel bajo. Es decisión de la DM, no un error.
- **Todo lo pendiente y los supuestos por confirmar:** `docs/PENDIENTES.md`.

Para ver lo último que cambió: `git log -5 --stat` y `git status -sb`.

## Reglas de trabajo

1. Trabaja en `desarrollo`. No toques `main` ni hagas push, merge o despliegues sin que Patrick lo pida.
2. Conserva los cambios que encuentres sin guardar. Nada de `pull`, `reset`, `clean` ni cambios de rama para resolver diferencias.
3. Commit solo cuando Patrick lo pida.
4. No uses `npm run dev:reset`. No leas ni copies `.env` ni `data/`: contienen credenciales y partidas.
5. No vuelvas a tirar ni reescribas las fichas existentes: la creación de personaje es solo para jugadores nuevos. Sí usan las mismas reglas que los demás (raciales y raíz espiritual).
6. Las reglas las decide la DM. Si una carta no da un valor, elige uno prudente y anótalo en `docs/PENDIENTES.md`.
7. El servidor manda: tira los dados, valida y filtra. Nunca envíes al jugador datos secretos (niebla, planes o estadísticas de enemigos, notas de NPC). En las ruletas solo ve porcentajes.

## Dónde está cada cosa

| Tema | Servidor | Pantalla |
| --- | --- | --- |
| Rutas, permisos y estado que recibe cada quien | `src/app.js`, `src/live.js` | `public/app.js`, `public/live.js` |
| Fichas, niveles, equipo y objetos | `src/rules.js` | `public/sheet.js` |
| Creación y supervivencia | `src/creacion.js` | `public/creacion.js`, `public/sheet.js` |
| Motor de combate (sin base de datos) | `src/motor.js` | — |
| Pelea: guardado, permisos, operaciones | `src/combat.js` | `public/battle.js` (en el mapa), `public/fight.js` (crear, botín) |
| Casillas, alcance y línea de visión | `src/battlefield.js` | `public/battle.js` |
| Arte de las invocaciones y sus disparos | `src/invocaciones.js`, `media/invocaciones/` | `public/battle.js`, `public/stage.js` |
| Habilidades de las razas | `src/raciales.js`, `src/razas/a.js`, `b.js` y `magia.js` (magias comunes) | `public/sheet.js` (estructuras del Rakun) |
| Mapas y niveles | `src/maps.js`, `src/tiles.js`, `src/places.js` | `public/world.js`, `public/stage.js`, `public/map.js`, `public/editor.js` |
| Luz con paredes que la tapan | — | `public/light.js` |
| Detalle del suelo y agua | — | `public/ground.js` |
| Partículas (solo Phaser) | — | `public/phaser-particles.js` |
| Cinemáticas | operación `cine` de `src/maps.js` | `public/cine.js`, estilos en `public/world.css` |
| Diálogos con NPC y su editor | `src/dialogos.js`, `lore/dialogos.json` (solo la primera carga) | `public/talk.js` |
| Puertas entre niveles | `crossDoor` y operación `door` de `src/maps.js` | `public/world.js`, `public/cine.js` |
| Gachas, loot y NPC | `src/gachas.js`, `src/loot.js`, `src/npcs.js` | `public/gacha.js`, `public/npcs.js` |
| Fórmulas, criaturas y objetos | `lore/maple.json`, `src/content.js` (cambios de los DM) | — |

Más detalle: `README.md` (funcionamiento e instalación), `docs/EFECTOS.md` (cómo se escribe una habilidad), `docs/CHIBI.md` (personajes en pixel art), `MIGRACION_PHASER.md` (Phaser).

## Arrancar y comprobar

```powershell
npm.cmd ci      # solo si falta node_modules
npm.cmd test
$env:DATABASE_FILE = Join-Path ([IO.Path]::GetTempPath()) ('ariadna-' + [guid]::NewGuid() + '/demo.db')
$env:ARIADNA_ENABLE_AI = '0'; $env:ADMIN_EMAIL = 'admin@demo.local'; $env:PORT = '3000'
npm.cmd run dev # abre http://localhost:3000/dev y entra sin Discord
```

Usa perfiles de navegador distintos para ser DM y jugador a la vez. Mira es una ficha nueva, útil para probar la creación.

## Trampas conocidas

- `public/` se lee al arrancar: tras editarlo, reinicia el servidor y recarga.
- Los scripts de `public/` son globales y se cargan en el orden de `public/index.html`. Uno nuevo hay que añadirlo ahí.
- Hay archivos con CRLF y otros con LF. Conserva el que tenga cada uno para no ensuciar el diff.
- Las reglas que un DM guarda en Catálogo viven en la base de datos y tapan las de `lore/maple.json`.
- Cada cambio de ficha lleva `rev`. Si llega una revisión vieja, el servidor responde 409: es lo correcto.
- `node --test test/` falla en este equipo. Usa `npm test` o un archivo concreto.

## Al terminar una sesión

1. Ejecuta `npm test` y `git diff --check`.
2. Actualiza «Estado actual» de este archivo: fecha, qué quedó hecho, qué quedó a medias y cuántas pruebas pasan. Sustituye lo viejo; no acumules historial, para eso está git.
3. Marca o añade lo que corresponda en `docs/PENDIENTES.md`.
4. Dile a Patrick qué cambió, qué no probaste y si hay algo sin commit.

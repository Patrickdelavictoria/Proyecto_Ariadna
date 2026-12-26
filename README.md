# Ariadna · Mesa de rol

Mesa de rol compartida para hasta 21 personas: 18 jugadores y 3 directores de juego (DM).
Incluye fichas con inventario, catálogo de 50 razas, tiradas de D20, cola de revisión para
que el DM apruebe cada narración, relevo de partidas entre DM y un registro general de auditoría.
El acceso estándar usa Discord. El modo privado permite usar cuentas locales.

## Prueba de Godot · Bajo los fluorescentes

En Windows instala Node.js 22 o 24 y ten a mano Godot 4.8 estándar. No hace falta navegador para jugar. Abre **Jugar Godot.bat** en la raíz de la copia de desarrollo. La primera ejecución instala las dependencias que falten. Si el lanzador no encuentra Godot selecciona su ejecutable. También puedes arrastrarlo sobre el BAT. El lanzador web anterior sigue disponible.

| Control | Acción |
| --- | --- |
| WASD | Andar hacia donde mira la cámara. Con Mayús, correr |
| Ratón, o ← y → | Girar la cámara. Esc suelta el ratón y un clic lo vuelve a tomar |
| Rueda | Acercar y alejar |
| V | Ver el nivel desde arriba, como en las peleas |
| E | Hablar, abrir, cruzar una puerta o lo que diga el aviso sobre tu personaje. En la misión, 1 y 2 eligen la respuesta |
| F2 | Abre la mesa web en tu navegador, aparte de Godot |
| F3 | Cuadros por segundo y memoria |
| I, C | Inventario y ficha. T y N abren la mesa web |
| P | Turno de combate: objetivo, habilidad y casillas azules |
| F6, F7, F8 | Silenciar, bajar y subir el volumen |
| F9 | Reducir el movimiento: la cámara cambia de encuadre sin viajar |
| F10 | Ver a los personajes en 3D o en 2D |

Para dirigir la partida abre **DM Godot.bat** cuando ya se vea el mapa. El panel del DM se abre en tu navegador.

Es una partida de demostración en memoria. El progreso se pierde al cerrar. Usa una copia de Dranx, sin Discord, claves ni acceso a partidas guardadas. El nivel, movimiento, objetos y virutas usan las reglas de Node. Godot y la mesa web comparten la posición. En Godot avanza la misión. Para comprar o usar lo que Godot aún no muestra usa F2. Vuelve al Lobby antes de retomar la misión. El escenario de la misión presupone el trazado original del campamento.

El mapa se dibuja en Godot con los recursos del proyecto. Las piezas del mapa y los sonidos están ya hechos en `media/godot`. Si cambian `public/tiles.js` o `public/sound.js`, ejecuta `npm --prefix godot install` y `node godot/hornear.mjs` y guarda lo que escribe. Los integrantes de la patrulla usan figuras provisionales. No se incluye un ejecutable exportado.

Los personajes que tienen modelo en `media/3d` se ven en 3D: por ahora Alice, Brando, Dranx, Shiro Lin, Vincere, Sakury, Hoshika, Sebastián y Caldemora. Los demás siguen en 2D. Los modelos se editan en Blockbench y están en `arte3d/`, con su guía en [`arte3d/LEEME.md`](arte3d/LEEME.md).

### Jugar varios en la misma mesa

Abre **Jugar Godot juntos.bat** una vez por cada jugador y elige Vincere, Dranx o Mira. La opción 4 abre el panel del DM en el navegador. Todos comparten mapa, turnos y pelea, y la partida se guarda en `.ariadna/mesa-compartida.db`, dentro de tu carpeta de usuario. La primera vez se abre también una ventana minimizada con el servidor: si la cierras, los clientes avisan y vuelven a entrar solos cuando se abra otra vez. Godot habla directamente con ese servidor por `/api` y `/live`, como la web: no abre Node ni navegador propios. Por ahora entra solo en mesas de este equipo, sin Discord. La misión de llegada sigue solo en **Jugar Godot.bat**.

Para entrar con tu cuenta de Discord en la mesa real, abre la mesa web, ve a Menú → **Vincular Godot** y copia el código. Después abre **Entrar en la mesa con Godot.bat** (o `godot --path godot -- --entrar`), escribe la dirección de la mesa (con `https://`) y pega el código. El código sirve una sola vez durante dos minutos; si vence, pide otro. Godot recuerda la dirección, no el código.

Para arrancar desde el editor, conserva la carpeta completa del repositorio. Ejecuta desde la raíz con Node instalado y Godot en PATH.

```sh
npm ci
godot --path godot
```

También puedes importar `godot/project.godot` y usar F5. Para probar el recorrido automáticamente ejecuta `godot --headless --path godot -- --prueba`. Con una mesa compartida abierta, `godot --path godot -- --prueba --mesa=http://localhost:3010 --como=kael` comprueba la entrada directa, y si hay una pelea de Dranx en el mapa, `--pelea` toca una casilla azul y ataca.

## Inicio privado sin Discord

Instala Node 22 o 24 y ejecuta `npm ci` en la raíz del proyecto. Coloca únicamente `accesos.privados.json` junto a `package.json`, o apunta `PRIVATE_ACCOUNTS_FILE` al archivo fuera del repositorio. El proceso de Node debe poder leerlo. Mantén los TXT y el ZIP fuera de la carpeta del proyecto.

Ejecuta `npm run privada` y abre http://localhost:3000 con la configuración local predeterminada. Si ya configuraste PUBLIC_URL, entra por esa dirección exacta. `npm start` conserva Discord y `npm run dev` conserva los perfiles ficticios de la demo local.

| Usuario | Opciones |
|---|---|
| patrick | Administrar como DM, jugar con Dranx o entrar al laboratorio |
| diana | Dirigir la partida de Dranx |
| lia | Laboratorio individual |
| maple | Laboratorio individual |

Patrick puede reasignar la dirección de Dranx desde Administración. Diana comienza en la plaza 19 y Patrick dirige desde la 20. El jugador ocupa la plaza 2. Vincere permanece en el catálogo como plantilla de prueba. Las copias de personajes del laboratorio son independientes.

La campaña empieza en una base nueva en `data/privada/mesa.db`. Conserva el directorio completo en almacenamiento persistente. El laboratorio de cada cuenta usa memoria temporal y se descarta al cambiar a otro espacio, cerrar sesión, entrar de nuevo con la misma cuenta, vencer la sesión de 12 horas o reiniciar Node. Para cambiar de espacio abre el menú y pulsa **Elegir espacio**. Usa una cuenta por persona.

### Para dar acceso por internet

Usa una sola instancia de Node detrás de un proxy HTTPS con WebSocket para `/live`. Define `PUBLIC_URL` con el origen público exacto, por ejemplo `https://mesa.example.org`. Mantén el puerto interno aislado y limita intentos por IP en el proxy. En Docker monta el JSON como secreto de solo lectura, indica su ruta en `PRIVATE_ACCOUNTS_FILE`, usa `PRIVATE_DATABASE_FILE=/data/privada/mesa.db` en el volumen persistente y arranca con `node server.js --privada`. No sirvas la carpeta del proyecto como archivos estáticos.

Entrega por privado a cada persona solo su TXT y la URL. El JSON contiene verificadores scrypt con sal individual. Para reemplazar las cuatro claves, ejecuta `npm run cuentas -- ../nuevas-claves` con una carpeta nueva, sustituye el JSON e inicia otra vez el proceso. El reinicio invalida todas las sesiones y conserva la campaña.

## Mesa estándar

Este repositorio es la versión para **servidor propio** (Node.js + SQLite) del proyecto que
originalmente corría en Cloudflare Workers + D1. Se conserva la mesa clásica junto a la vista de exploración.

En `desarrollo`, el jugador puede elegir **Menú → Probar Phaser** para dibujar el mapa con Phaser.
El motor original sigue activo al entrar. Cómo está montado y qué falta: [docs/PHASER.md](docs/PHASER.md).

Para continuar el desarrollo con GPT, Claude u otro asistente, empieza por [AGENTS.md](AGENTS.md): resume el estado, las reglas de trabajo y dónde está cada cosa.

## Requisitos

- Node.js 20.12 o superior (se recomienda 22).
- Un dominio con **HTTPS**. Es obligatorio: las cookies de sesión usan el prefijo `__Host-`, que los
  navegadores solo aceptan sobre conexiones seguras (en `localhost` funciona sin HTTPS para pruebas).
- Una aplicación de Discord (gratuita) para el inicio de sesión.

## 1. Crear la aplicación de Discord

1. Entra en <https://discord.com/developers/applications> y crea una aplicación nueva (o reutiliza la existente).
2. En **OAuth2 → Redirects** añade exactamente: `https://TU-DOMINIO/auth/discord/callback`
   (usa el mismo valor de `PUBLIC_URL` más `/auth/discord/callback`).
3. El inicio de sesión usa PKCE y **no necesita client secret**; si Discord te lo pide, activa la opción de
   cliente público (*Public Client*) en la pestaña OAuth2.
4. Copia el **Client ID**.

## 2. Configurar

```bash
cp .env.example .env
```

Edita `.env`:

| Variable | Qué es |
| --- | --- |
| `PUBLIC_URL` | Dirección pública exacta, con `https://` y sin barra final. |
| `DISCORD_CLIENT_ID` | Client ID de la aplicación de Discord. |
| `ADMIN_EMAIL` | Correo **verificado en Discord** de quien administra la mesa. |
| `HOST` / `PORT` | Dónde escucha el servidor (por defecto `127.0.0.1:3000`). |
| `DATABASE_FILE` | Archivo SQLite (por defecto `data/mesa.db`; se crea solo). |
| `ARIADNA_MUNDO` | Opcional: `0` apaga el mundo vivo: acontecimientos al explorar, costumbres de las Virutas y tablón de expediciones (ver [Mundo vivo](docs/MUNDO-VIVO.md)). |
| `OPENAI_API_KEY`, `ARIADNA_MODEL`, `ARIADNA_ENABLE_AI`, `ARIADNA_DAILY_LIMIT` | Opcionales: borradores de narración con OpenAI. Sin ellas se usan plantillas locales. |

## 3. Ejecutar

### Con Node directamente

```bash
npm ci --omit=dev
npm start
```

Para dejarlo como servicio hay un ejemplo de systemd en [`deploy/ariadna.service`](deploy/ariadna.service).

### Con Docker

```bash
docker compose up -d --build
```

La base de datos queda en el volumen `mesa-data`.

### HTTPS con un proxy inverso

El servidor escucha en HTTP local; pon delante un proxy con certificado. Con Caddy basta con
[`deploy/Caddyfile`](deploy/Caddyfile) (cambia el dominio): obtiene y renueva el certificado solo.

## 4. Primer uso

1. Abre `https://TU-DOMINIO/login` («Administración y acceso por correo») e inicia sesión con Discord.
   Tu correo verificado debe coincidir con `ADMIN_EMAIL`.
2. En el panel **Administrar cuentas y grupos**, elige un DM (1, 2 o 3) y pulsa **Asignarme esta plaza**.
3. Crea enlaces de invitación para los jugadores (cada uno sirve una vez y caduca en 7 días).
   Los jugadores los abren, aceptan con Discord y quedan vinculados a su plaza.
4. Los jugadores vuelven a entrar desde `https://TU-DOMINIO/jugador`.

## Datos y copias de seguridad

El estado vive en un archivo SQLite (`data/mesa.db`, más `-wal` y `-shm` mientras corre); las imágenes que suben los DM, en `data/niveles/`, y sus pistas de audio, en `data/sonidos/`.

**Copias automáticas:** el servidor copia la base un minuto después de arrancar y luego cada 24 horas en `data/copias/` (`mesa-AAAA-MM-DD-HH-MM.db`) y guarda las 14 más recientes. También copia ahí los archivos subidos que falten (`data/copias/archivos/`). Se ajusta con `BACKUP_HOURS` (0 las desactiva), `BACKUP_KEEP` y `BACKUP_DIR`. Esas copias están en el mismo disco: si el servidor se pierde, se pierden con él, así que conviene llevar `data/copias/` a otro lugar de vez en cuando (otro disco, la nube).

Para restaurar: detén el servidor, reemplaza `data/mesa.db` por la copia elegida, borra `data/mesa.db-wal` y `data/mesa.db-shm` y vuelve a arrancar.

Para una copia manual consistente con el servidor encendido:

```bash
sqlite3 data/mesa.db ".backup 'copia-$(date +%F).db'"
tar czf archivos-$(date +%F).tgz data/niveles data/sonidos
```

El esquema está en [`db/schema.sql`](db/schema.sql) y se aplica solo al arrancar (es idempotente).
Esta versión empieza con la base vacía; no incluye datos de la mesa original.

## Desarrollo local (modo demostración)

```bash
npm install
npm run dev          # arranca en http://localhost:3000/dev con datos de ejemplo
npm run dev:reset    # igual, pero borra antes los datos de ejemplo
```

Abre <http://localhost:3000/dev> y entra sin pasar por Discord (el acceso con Discord sigue intacto para el servidor real):

- **Patrick · jugar con Vincere**: tu cuenta en la plaza 1, con la ficha de Vincere.
- **Patrick · dirigir como DM provisional**: la misma cuenta en la plaza de DM 1, que dirige a las plazas 1 a 6.
- La cuenta de Patrick también es la de administración, y dentro de la mesa el botón «🎭 Cambiar a…» (abajo a la izquierda) pasa de un papel al otro sin perder nada.
- Kael (Dranx) y Mira son jugadores de prueba para ver la mesa desde otras fichas; se pueden abrir en otra ventana privada a la vez.

La base de ejemplo vive aparte (`data/demo.db`). Este modo solo se activa con `npm run dev`
(`DEV_LOGIN=1`), únicamente en `localhost` y nunca con `NODE_ENV=production`, así que no existe en el
servidor real ni en la imagen de Docker.

## Demo con doble clic para testers y DM (Windows)

Para quien no usa comandos: `npm run paquete:windows` arma `dist/Ariadna-demo-windows.zip` (unos 45 MB) con
Node portátil y las dependencias ya compiladas para Windows de 64 bits. Se manda ese ZIP; la persona lo
descomprime y da doble clic a «Jugar Ariadna». Se abre el mismo modo demostración, con su propia
`data/demo.db` dentro de la carpeta. La guía que va dentro del ZIP está en [`docs/DEMO-WINDOWS.txt`](docs/DEMO-WINDOWS.txt).
El ZIP solo incluye archivos guardados en git, nunca `.env` ni `data/`. Hay que volver a armarlo cuando cambie el juego.

Con Node ya instalado, `npm run demo` (o el doble clic en `Jugar Ariadna.bat` dentro del repositorio)
hace lo mismo: busca un puerto libre desde el 3000 y abre el navegador en `/dev`.

## Mundo y consola en vivo

Con un nivel asignado se abre el mundo, y el jugador juega siempre desde ahí: su menú solo tiene ficha, inventario, narración, relaciones, sonido y pantalla completa (más la prueba de Phaser). Sin nivel ve la mesa clásica hasta que su DM lo traslada. El DM puede alternar con **Menú → Volver a la mesa clásica** y **Consola en vivo**; la preferencia se guarda por plaza en este navegador. La administración de cuentas sigue en la mesa clásica.

| Control | Jugador | DM |
| --- | --- | --- |
| WASD o flechas | Avanzar una casilla | Desplazar el mapa; en modo Mover, mover la ficha seleccionada |
| Arrastrar / rueda | — | Desplazar el mapa / zoom hacia el cursor |
| 1 a 9 | Elegir habilidad en la pelea | Elegir habilidad de quien actúa |
| I / C | Inventario / ficha | Fichas del grupo |
| E | Activar el aviso contextual a una casilla, también se puede tocar | — |
| T | Acción, dado e historial | Cola de revisión |
| L | Encender o apagar la linterna si se tiene | — |
| F / N | Pelea disponible / relaciones | Peleas / relaciones |
| P / R | — | Niveles / registro general |
| Esc | Cerrar ventana o abrir menú | Cerrar ventana o abrir menú |

En móvil también se puede tocar una casilla o mantener pulsada una flecha. Los controles de cámara incluyen zoom, centrado y pantalla completa cuando el navegador lo permite. El sonido empieza tras el primer gesto y respeta las preferencias anteriores.

La consola comienza en **Ver**. Arrastra el mapa, usa la rueda (o pellizca en pantalla táctil) o WASD para recorrerlo sin elegir a nadie; seleccionar a un miembro del grupo lo localiza. En **Mover** también se arrastran las fichas. **Mover**, **Revelar** y **Ocultar** actúan sobre el mapa activo. **Editar escenario** abre el constructor clásico. Examinar un objeto, hablar con un NPC o intentar cruzar una puerta inicia un turno sujeto a tirada y revisión. El DM conserva el control de los traslados. Los contenedores mantienen sus costes y tiradas.

### Transporte y recuperación

- Las escrituras siguen pasando por la API HTTP. El servidor comprueba sesión, plaza, distancia, obstáculos, visibilidad, bloqueos y peleas. Los pasos solicitan solo el mapa de vuelta.
- El servidor Node mantiene un WebSocket en **/live** en el mismo origen. El proxy debe permitir la actualización de conexión y preservar Origin y Cookie. PUBLIC_URL debe coincidir con la dirección del navegador. No se abre otro puerto.
- Los suscriptores reciben el mapa de su nivel con el mismo filtro que HTTP. Los demás cambios emiten un aviso sin datos de la partida y cada cliente pide su propio estado. Hay una reconciliación cada 16 segundos. Sin WebSocket se consulta cada 2 segundos y se intenta reconectar sin repetir acciones.
- El canal vive en un solo proceso Node. Varias instancias requerirían compartir eventos. No hay cambios de esquema. Regenerar dependencias con npm ci antes de iniciar una copia nueva.
- Prueba rápida con npm run dev en dos perfiles de navegador separados. Entra como Mira en uno y como DM provisional en el otro. En el grupo selecciona a Mira y comprueba movimiento y bloqueo. La demostración usa su propia base de datos.

## Niveles del mundo

- Los DM tienen la pestaña **Niveles**: ven todos los niveles, los crean o editan (número, nombre, descripción e imagen) y mueven a sus jugadores entre ellos.
- Cada jugador solo ve el nivel donde está: su imagen, nombre y descripción aparecen en la cabecera de su mesa. El servidor no le envía los demás niveles y la imagen de un nivel (`/nivel/<id>`) solo se sirve a los DM y a quien está en él.
- Los traslados quedan en la actividad de la ficha y en el registro general.
- Las seis imágenes iniciales están en `media/niveles/`. Las que suben los DM se guardan junto a la base de datos, en `data/niveles/` (o `/data/niveles` con Docker), así que entran en la copia de seguridad de esa carpeta.
- Al subir una imagen, el navegador la reduce a 1600 px de ancho; el servidor acepta WebP, PNG o JPG de hasta 4 MB.

## Reglas, personajes y combate (del proyecto de Maple)

El sistema de juego viene de [maplehugs/backrooms-rpg](https://github.com/maplehugs/backrooms-rpg) (reglas del grupo de rol, DM: Gwen):

- **Lore** en `lore/maple.json` (3 MB con imágenes): fórmulas, reglas de combate, 11 criaturas, 47 objetos, recetas y las 12 hojas de personaje del grupo. Se generó una sola vez con `scripts/importar-maple.py`; el material original de Discord (~650 MB) no se copia.
- **Fichas**: 7 estadísticas, valores derivados con las fórmulas del lore (PV, maná, energía, ataque, defensa, esquiva, iniciativa, PA, PM…), 36 casillas de equipo, inventario, habilidades equipables, recetas y dinero. Las fórmulas se evalúan con un intérprete propio (`src/formula.js`), nunca con `eval`.
- **Personajes del grupo**: el DM asigna una hoja importada a una plaza desde la ficha. Las seis hojas sin raza traen como nota la raza que corresponde a su tirada en el catálogo, sin aplicarla.
- **Experiencia**: al llegar a `xpMax` sube de nivel. El bono racial se aplica con el botón «Aplicar bono racial» (las hojas del grupo separan el bono de raza del de nivel).
- **Combate** (`src/combat.js`), en dos modos que el DM elige al crear la pelea:
  - *Táctico*: cada quien actúa en su turno con sus PA; los golpes se reciben con defensa, y quien quedaría a 0 PV puede intentar esquivar una vez por pelea (Usagi, Hebi y Neko's esquivan más).
  - *Declarado*: todos declaran su acción y su preferencia de esquiva; el DM resuelve la ronda y el motor tira los dados en orden de iniciativa.
  - Los enemigos proponen su acción automáticamente y el DM la confirma o la cambia (o activa «Enemigos sin revisión»).
  - Los consumibles que recuperan PV, maná o energía (curitas, barritas, pociones) se usan en el turno como acción «Usar …» sobre uno mismo; cuestan 1 PA con un anillo dimensional equipado y 2 sin él (regla «consumoPA», editable en Catálogo → Reglas) y se descuentan de la ficha al cerrar la pelea.
  - Al terminar se reparte el botín (sorteo entre quienes lo marcan), se da experiencia y se guardan en las fichas los PV, maná y energía finales.
  - Cada ataque o cura de un luchador tira 1d20 (regla «tirada»): con 1 falla y gasta la acción, con 20 duplica el resultado. Los consumibles no tiran.
  - **Habilidades raciales** (`src/raciales.js`, `src/razas/`): las del documento de la DM. Se reciben todas con la raza; cada una se reconoce por su identificador oficial (`RAC-TORA-ACT-001`). Lo que el motor no puede aplicar aparece como nota para el DM.
  - El motor está en `src/motor.js` (índice) y `src/motor/` (sus piezas), sin base de datos. `src/combat.js` guarda la pelea y comprueba permisos.
  - El DM pone el **ambiente** (luna, sol, agua, tormenta…) durante la pelea: varias razas dependen de él. Al crearla puede marcar una emboscada.
  - Cambiar de equipo en el turno propio cuesta 1 PA. Si una habilidad da varios golpes, se pueden recibir o esquivar juntos.
- **Creación de personaje** (`src/creacion.js`, `public/creacion.js`): solo para fichas nuevas. Datos, raíz espiritual, cinco razas para preseleccionar una y siete 3d6 para repartir. El servidor tira y guarda cada paso, y el jugador solo ve porcentajes. Empieza humano, de nivel 0 y con una mochila; toma su raza al comer la Manzana de las Esencias Raciales. El DM puede dar por terminada la creación.
- **Raíz espiritual**: el daño de sus elementos se duplica (con raíz Nula, el daño sin elemento) y las criaturas invocadas de ese elemento son el doble de fuertes. En las fichas anteriores se lee de su texto, por ejemplo «Dual (Fuego, Alquimia)».
- **Supervivencia**: a 0 PV el jugador tira 1d100 (90, 80, 70, 60 y 50). Cada fallo deja una secuela; el quinto es la muerte definitiva y solo conserva los objetos Error404. Sobrevivir deja 10 PV (regla «supervivencia», editable).
  - Los jugadores solo ven las peleas en las que participan, sin las estadísticas ni los planes de los enemigos.
- Formato de efectos y estados: [`docs/EFECTOS.md`](docs/EFECTOS.md).

- **La pelea ocurre en el mapa** (`src/battlefield.js`, `public/battle.js`): la ficha de cada quien es su posición.
  - Cada punto de movimiento (PM) es una casilla. Las paredes frenan el paso y tapan la vista.
  - Golpes y habilidades de vanguardia alcanzan 1 casilla; las demás, 6. Una habilidad o arma puede traer su propio `alcance` en casillas.
  - En su turno el jugador toca una casilla azul para moverse o a un enemigo para atacarlo; si no llega, se acerca con los PM que le queden. El DM puede «Actuar por» un jugador ausente.
  - Con «Pelear aquí» el DM empieza contra los enemigos cercanos del mapa. Con «Preparar pelea» elige jugadores, enemigos presentes y enemigos nuevos. Todos deben estar en el mismo nivel.
  - El botín, su reparto, la experiencia y el cierre funcionan igual que antes. Al cerrar se retiran los enemigos vencidos; si se cancela, los que ya estaban en el mapa se quedan.
  - Las peleas creadas antes de este cambio se terminan con el panel anterior, sin posiciones.

## Mapa y combate visual

Se dibujan en el navegador con canvas (`public/stage.js`); Phaser es opcional.

- **Mapa** (pestaña Mapa): una cuadrícula sobre la imagen de cada nivel del mundo (`src/maps.js`).
  - Cada jugador ve solo el mapa de su nivel y mueve su ficha hasta 6 casillas por movimiento; al avanzar revela lo que lo rodea (visión automática, se puede apagar).
  - El DM revela u oculta zonas arrastrando sobre el mapa, pone enemigos del bestiario y objetos (visibles o escondidos), mueve cualquier ficha, bloquea el movimiento y cambia la cuadrícula.
  - La niebla se filtra en el servidor: un jugador no recibe las fichas que están en zonas sin explorar ni las escondidas.
  - Desde el mapa el DM empieza una pelea con sus jugadores del nivel contra los enemigos visibles.
- **Niveles construidos por casillas** (`src/tiles.js`, `public/tiles.js`): el DM arma cada nivel en la pestaña Mapa → «Construir el nivel».
  - 25 suelos y paredes (alfombra amarilla, oficina, concreto, azulejo, agua, vacío, papel tapiz, ladrillo, cristal, puertas, salida…) y más de 50 objetos de escenario (lámparas, columnas, escritorios, archiveros, máquinas, letrero EXIT…), dibujados en pixel art de 48 × 48 (la resolución de los chibis) por el propio juego; las paredes muestran su cara y su parte de arriba, como en los MMORPG.
  - Herramientas: pincel, rectángulo, cuarto (paredes alrededor y suelo dentro), módulos para estampar (sala, pasillos, cruce, oficina, piscina, salida…; R los gira) y «Guardar módulo», que guarda un trozo construido para todos los DM (tabla `map_modules`).
  - Generador por tema: Nivel 0, oficinas, túneles de concreto, piscinas y exterior con ruinas. Siempre deja todo el suelo conectado y pone una salida lejos de la entrada.
  - Las paredes y algunos objetos no se atraviesan; las paredes y columnas además tapan la vista, así que la niebla solo se abre donde el personaje ve. La ruta de movimiento las rodea (sin cortar esquinas).
  - Lo que no se construye deja ver la imagen del nivel, así que los mapas que ya existían siguen igual.
  - Los jugadores solo reciben la forma del nivel en lo que ya exploraron.
  - El DM también pone NPCs en el mapa (en morado); quien no conoce a un NPC lo ve como «Desconocido».
- **Rótulos y planos oficiales**: el DM pone rótulos de zona («Recepción», «Archivos»…) con la herramienta Rótulo; los jugadores los ven al explorar esa casilla. Un nivel puede tener un plano oficial en `lore/niveles/<número>.json`: su mapa nace con ese plano y el DM puede volver a cargarlo («Cargar plano oficial del nivel»).
  - **Nivel 0, El Lobby** (`scripts/plano-lobby.py`, según el documento maestro del nivel y los relatos del rol): 96 × 64 casillas.
    - Oeste: el Lobby de siempre (salón de columnas, pasillos donde aparecen los recién llegados, oficinas, almacén con cajas y archiveros que se abren, sala de descanso, sillas apiladas, salón vacío y puesto de vigilancia).
    - Este: el enorme campamento principal de la Alianza, con su pabellón, la plaza y la calle del mercado. Tiene los seis distritos del cartel (Comercio y Suministros con la forja, Investigación y Anomalías, Evolución y Adaptación, Entrenamiento y Exploración, Asistencia a Novatos y Logística y Comunicación), carpas de colores, drones y espíritus animales que se mueven, y las puertas a los niveles 4 y 6.
    - Personajes: Brando, Jojaro y Edwin en la entrada; Raegar en el registro; Lycoris, Noire y Kairo en el alojamiento.
    - Sureste: un estacionamiento abandonado. Hay agujeros de desplazamiento: quien cae aparece en otra parte del nivel.
- **Movimiento con teclado y zoom**: los chibis y sprites miden exactamente una casilla. Con W A S D o las flechas tu personaje avanza de casilla en casilla (el DM mueve así la ficha que elija). Los botones Ajustar · 32 · 48 · 64 cambian el tamaño de la casilla; con zoom la cámara sigue a tu personaje y el DM se desplaza con la rueda del ratón.
- **Rendimiento del mapa**: el suelo, las paredes, los objetos y sus luces se dibujan una vez en trozos de 16 × 16 casillas y se reutilizan hasta que cambia el plano o el zoom; la niebla es una imagen de un píxel por casilla estirada con suavizado. En el Lobby completo, un cuadro pasó de unos 57 ms a menos de 1 ms.
- **Combate visual**: embestidas, proyectiles mágicos, números de daño, esquivas, curas y caídas se dibujan sobre el propio mapa. El panel de Peleas conserva el registro, el botín y la creación.

## Relaciones y contenedores de loot

- **Relaciones y conocidos** (`src/npcs.js`): el jugador ve a la gente que conoce agrupada por su relación con ella. Vienen cargados los 20 NPCs del grupo (`lore/npcs.json`, arte en `media/npcs/`). El DM crea y edita NPCs con nombre, raza, título, descripción general, nivel donde suelen estar, imagen y notas secretas. El retrato de un NPC solo se sirve a dirección y a quien lo conoce. Decide qué jugador de su grupo conoce a cada NPC y su relación (Aliado, Amistoso, Neutral, Desconfiado, Hostil o Desconocida, con una nota). Cada jugador solo recibe los NPCs que conoce, sin las notas secretas.
- **Contenedores de loot** (`src/loot.js`, tablas en `lore/loot.json`): Máquina expendedora, Bolsa / Mochila Olvidada, Mochila Dorada, Archivero de Metal de Oficina, Caja de Cartón de Oficina y Caja de Cobre de Oficina.
  - El DM los coloca en el mapa con «Poner contenedor». El jugador que está a una casilla paga el coste (energía, maná o monedas) y tira d100.
  - Resultados: monedas (cobre, plata = 100 C, oro = 10 000 C), objetos del catálogo de la categoría y rareza indicadas (si no hay ninguno, un objeto «por definir» para el DM), mimic (el contenedor se vuelve un enemigo en el mapa), explosión (20 % de la vida máxima a quienes estén a 3 casillas), máquina descompuesta (una semana), maldición o bendición (marca para el DM) y evolución a otro contenedor.
  - Los de una sola apertura quedan «abiertos»; la máquina expendedora se puede usar varias veces.

## Catálogo editable (para los DM)

En **Catálogo** cualquier DM crea, edita y borra **objetos, criaturas, recetas, contenedores de botín y reglas** sin tocar código (`src/content.js`, `public/editor.js`).

- Lo original sigue en `lore/`. Los cambios se guardan en la tabla `content` de la base de datos, encima de lo original: «Restaurar original» deshace cualquier cambio y un original borrado solo se oculta. Por eso **la copia de seguridad de `data/` guarda también el catálogo editado**.
- Todo se valida en el servidor: fórmulas de daño, bonos, efectos y pasivas (formato de `docs/EFECTOS.md`), tablas del d100 completas (del 1 al 100, sin huecos ni repetidos) y reglas (cada fórmula se prueba y avisa si usa una variable que no existe).
- No se puede borrar un objeto que alguien tiene, ni una criatura o un contenedor que está en un mapa.
- Si dos DM editan lo mismo a la vez, el segundo recibe un aviso en vez de pisar los cambios.
- **Con ayuda de una IA:** en «Avanzado (JSON)» el DM copia las instrucciones, se las pasa a ChatGPT o Claude con la ficha o el cartel, pega el JSON que le devuelve y revisa el formulario antes de guardar. Ahí también se editan efectos y pasivas.
- Los objetos con efecto programado (caramelos, cartas, dados) se pueden editar, pero su efecto se conserva.

## Chibis y animaciones de jefes

- **Jugadores en pixel art por piezas** (`src/chibi.js`, `public/chibi.js`): sprites de 48 × 48, vista desde arriba en 4 direcciones (quieto y caminar) y animaciones de pelea (ataque, golpe, magia, esquiva, caer y victoria; si no se dibujan, se animan por código). Cada personaje puede tener además una **vista** (ilustración de cuerpo completo) que el DM sube y se ve en la ficha. Cada jugador arma el suyo en su ficha con piezas y paletas fijas (piel, pelo, ojos, ropa, ropa secundaria y detalles). Sin chibi, se usa el retrato.
- **El equipo se ve**: un objeto con «pieza» cambia el chibi al equiparlo (ejemplo: Botas Excalibur).
- **Piezas**: hojas PNG de 3 columnas de 48 × 48 (filas de caminar en el formato de RPG Maker MV/MZ y filas de pelea opcionales) en `media/chibi/` con `kit.json` (hoja, animaciones, capas, ranuras y paletas). Las actuales son provisionales (`scripts/chibi-provisional.py`). Los DM suben piezas nuevas en Catálogo → Chibi; los PNG se suben sin recomprimir para no alterar los colores clave.
- **Jefes**: una criatura puede tener tiras de animación en pixel art (Catálogo → Bestiario → «Animación dibujada»). Las demás siguen con su imagen.
- Guía para dibujar y plantillas de Clip Studio: `docs/CHIBI.md` y `python3 scripts/chibi-plantillas.py CARPETA`.

## Portada y mochila

La portada usa **Skyboxes** y **Fantasy UI Borders** de Kenney (CC0), convertidos a WebP local en `media/ui`, y los retratos de la mesa. Funciona sin servicios gráficos externos.

En la ficha o con **I**, busca por nombre, categoría o recuperación, ordena por nombre, cantidad o equipo y pulsa **Mosaico** para alternar la vista. Toca el objeto, mantén pulsado o deja el cursor encima para leer sus detalles.

## Sonido

- **Sin archivos de audio en el repositorio**: los efectos (dados, gachas según la rareza del premio, golpes, críticos, esquivas, curas, magia, caídas, pasos, cofres, monedas, mimics, explosiones, subida de nivel, victoria y derrota) y la música de respaldo (ambiente de cada nivel, pelea, jefe y gachas, en estilo chiptune) se generan en el navegador con Web Audio (`public/sound.js`).
- **Pistas propias**: en Catálogo → Sonido el DM sube pistas (MP3, OGG, WAV, M4A, WEBM o FLAC; hasta 20 MB) para la pelea, la pelea contra un jefe (una criatura con animación dibujada), las gachas, la victoria, el ambiente por defecto y el ambiente de cada nivel. Se guardan junto a la base de datos en `data/sonidos/` (fuera de Git) y solo se sirven con sesión (`/sonido/...`, con rangos). Los jugadores solo reciben la pista de su nivel.
- Solo los DM eligen qué música suena. Cada jugador controla lo que oye con el botón 🔊: volumen general, de música y de efectos. También puede silenciar «Cambios de vida, maná y energía». «Elegir qué suena» (silenciar tipos de música y grupos de efectos) y los sonidos de prueba son solo del DM. Se guarda en su navegador. El navegador solo deja sonar audio después del primer clic.

## Gachas y dados

- **Gachas** (`src/gachas.js`): ruletas de premios con su dado (d100 por defecto) y una tabla número → premio. Cada tirada gasta un vale de ese gacha; el DM entrega los vales desde la ficha del jugador. Los jugadores ven las probabilidades calculadas a partir de la tabla y el cartel del gacha.
- **Máquinas en la Alianza**: cada gacha activo tiene su máquina en el pabellón del Nivel 0. Para tirar hay que estar a una casilla (E o tocarla); el servidor lo comprueba. Aparecen y se retiran solas al activar o desactivar el gacha, y el DM puede moverlas.
- Vienen precargados la **Ruleta Especial** y la **Ruleta Rey Mimic — Diciembre** (`lore/gachas.json`).
- Premios con efecto: caramelos de atributo (+1 permanente), Caramelo de Punto Libre (punto para asignar), Caramelo de Nivel (+1 nivel) y Dado de la Segunda Jugada (repite una tirada de gacha, una vez).
- El DM crea, edita, activa y desactiva gachas por temporada o evento, con fechas de inicio y fin y su propio cartel.
- **Historial**: cada jugador ve sus tiradas en la máquina; el DM ve las de su grupo en cada gacha, con totales por jugador, por rareza y los premios más repetidos (tabla `gacha_pulls`).
- **Monedas**: el dinero se guarda en cobre y se muestra en las seis monedas del lore (C, P, O, Pt, E y D; cada una vale 100 de la anterior).
- **Bandeja de dados**: botón flotante del DM para tirar 1–20 dados (d4 a d100) con modificador, en público o en secreto, y para pedir una tirada a sus jugadores. El jugador no tira por su cuenta: el botón le aparece solo cuando su DM le pide una tirada, con los dados que eligió el DM. La tirada la hace el servidor y se muestra animada; el DM ve las de su grupo y los jugadores las suyas y las públicas de su DM. El D20 de cada acción en la mesa, los gachas, los contenedores y las peleas tiran en su propio flujo.

Pendientes de reglas y contenido: [`docs/PENDIENTES.md`](docs/PENDIENTES.md).

## Pruebas

```bash
npm install
npm test
```

La prueba de integración recorre el flujo completo (administración, invitaciones, ficha, raza, turno,
tirada, resolución del DM y auditoría) sin conectarse a Discord.

## Estructura

```
server.js          Servidor HTTP (adapta Node a Request/Response)
src/app.js         Lógica de la mesa: autenticación, API, fichas, turnos, auditoría
src/d1.js          Adaptador SQLite con la interfaz de Cloudflare D1
src/rules.js       Fichas: estadísticas, equipo, inventario, habilidades, recetas
src/formula.js     Intérprete seguro de fórmulas y dados
src/combat.js      Peleas (modo táctico y declarado)
src/raciales.js    Habilidades raciales oficiales, por identificador
src/battlefield.js Posiciones, alcance y pasos de la pelea en el mapa
src/places.js      Niveles del mundo
src/gachas.js      Gachas y bandeja de dados
src/maps.js        Mapas de exploración y niebla
src/loot.js        Contenedores de loot del mapa
src/npcs.js        Personajes del mundo y relación con cada jugador
src/content.js     Catálogo editable por los DM (validación y capa sobre lore/)
src/prompts.js     Instrucciones para convertir fichas en JSON con una IA
src/sound.js       Pistas de audio subidas por los DM y configuración de sonido
src/chibi.js       Chibis en pixel art por piezas, avatar de cada ficha y animaciones de jefes
src/catalog.json   Catálogo de razas
lore/              Lore del grupo importado del proyecto de Maple
media/             Logo (estandarte), niveles iniciales, gachas y modelos 3D (media/3d)
arte3d/            Personajes 3D editables en Blockbench y el taller que los construye
docs/              Pendientes, formato de efectos, chibis y Phaser
db/schema.sql      Esquema de la base de datos
public/            Interfaz web (HTML, CSS y JavaScript sin dependencias)
deploy/            Ejemplos de Caddy y systemd
scripts/           Modo demostración e importación del lore
test/              Pruebas automáticas
```

## Notas de seguridad

- Nunca subas `.env` ni `data/` a Git (ya están en `.gitignore`).
- Las sesiones duran 12 horas y se guardan como hash; las invitaciones son de un solo uso.
- Las peticiones a la API exigen una cabecera propia y comprueban el origen frente a `PUBLIC_URL`.

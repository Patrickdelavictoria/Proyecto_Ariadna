# Ariadna · contexto para asistentes (Claude, Codex, GPT u otro)

Único archivo de contexto que se mantiene; `CLAUDE.md` solo apunta aquí. Léelo antes de tocar nada y abre otros documentos solo cuando la tarea los necesite.

Mesa de rol web en los Backrooms para 18 jugadores y 3 DM. Servidor Node + SQLite (better-sqlite3), cliente JavaScript sin compilación, acceso con Discord. Dueño: Patrick. Las reglas las decide la DM, Diana. Todo se escribe en español.

## Estado actual

Actualizado el 25 de diciembre de 2026. Ramas: `desarrollo` es la rama activa donde se integra el trabajo. `main` es la rama estable: recibe merges desde `desarrollo` vía Pull Request cuando el trabajo está verificado (CI en verde). No se hace push directo a `main`. Todo cambio en `main` entra por PR y debe pasar el CI (`.github/workflows/ci.yml`).

- **Jefes** · Barra superior de amenaza y PV para los jugadores en pelea, pisadas según radio. El tema de Papa Jhons se sintetiza con Web Audio y respeta una pista de jefe elegida por el DM.
- **Interfaz** · Portada común, mochila con orden y mosaico, aviso de proximidad en lugar de la acción fija, pilares y luz cenital. Las barras del mundo se animan y suenan al cambiar. Pruebas en Chromium con ventanas de escritorio y móvil.
- **Mesa privada** · `npm run privada` usa verificadores externos y una base SQLite propia. Diana dirige a Dranx, único jugador. El laboratorio usa una cripta de 30 × 30 y una base en memoria por cuenta. Instrucciones en README. Probado por HTTP local, pendiente verificar interfaz en navegador y proxy HTTPS.
- **Rumbo (junta del 16/12/2026):** la partida actual sigue en Discord; Ariadna será su sucesor. Todos crearán su personaje desde cero: llegan como humanos, eligen su apariencia al terminar el tutorial, y lo demás sale por dados y por la manzana racial. Los 12 personajes de `lore/maple.json` se quedan como fichas para pruebas: en `/dev/razas` se juega con una copia de cualquiera. En la web, una ficha por crear abre la creación y no entra al mundo hasta terminarla; el servidor aún no lo exige (ver PENDIENTES). El DM desbloquea la apariencia tras la creación mediante «Terminar tutorial» mientras se escribe la misión.

- **Hecho:** exploración por casillas, fichas, gachas, dados (el jugador solo tira lo que pide su acción o su DM), contenedores, relaciones y diálogos con NPC, pelea por turnos en el mapa, habilidades de razas (también las 13 que la DM dio por listas, con estados que duran días), creación de personaje (solo fichas nuevas), supervivencia, puertas entre niveles, invocaciones, luz, suelos y cinemáticas.
- **Pelea entre jugadores y NPC compañeros:** hechos (`src/companeros.js`). El jugador pide atacar y el DM acepta; los NPC acompañan si el DM los asigna, se dejan convencer (Carisma) o se contratan.
- **Bestiario:** 27 criaturas. Las 16 nuevas (ids 1001 a 1016, casi todas del Nivel 6) tienen estadísticas, resistencias, botín e imagen; faltan sus objetos, que pasará Patrick, y la mayoría de sus habilidades.
- **Libros:** al leerlos se aprende lo que diga su campo `ensena` (se edita en Catálogo). Solo está definido el de Magia Básica; los demás quedan pendientes para el DM.
- **Laboratorio del 17 de diciembre de 2026.** `npm run efectos` regenera `src/efectos-lab.json` a partir de duelos controlados y pruebas de ficha. Ejecutarlo al cambiar cartas o motor y reiniciar la demo. En `/dev/razas` se ven 163 verificadas, 17 parciales y 14 pendientes. El verde acredita un efecto en las condiciones ensayadas. No garantiza todas las variantes de una carta. Hay seis rivales grandes seleccionables. Los jefes ocupan 3 × 3 casillas (`radio` 1) y los semijefes miden 1,5 × 1,5 (`radio` .25, para las reglas pisan una; usa `huella()` de `src/maps.js`). Solo un jefe de rango S (Amenaza Extrema, hoy Coffe-Kraken) ocupa 9 × 9. La distancia se mide desde el borde. Teclado y pad admiten diagonales y en combate el teclado consume un paso por pulsación.
- **Para buscar fallos por raza:** `npm run razas` hace pelear a jugadores automáticos de las 50 razas (unos 4 minutos); en la demo, `/dev/razas` deja jugar con cualquiera (o con uno de los 12 personajes), y contra otra raza el rival juega solo o lo controlas tú cambiando de lado (`/dev/lado`). Última pasada: 0 fallos.
- **Phaser** es el motor predeterminado del jugador; desde Esc se vuelve a Canvas, y si Phaser falla sigue en Canvas solo. Cómo está montado: `docs/PHASER.md`.
- **Mapas:** hasta 500 × 500 casillas. El servidor manda solo lo que cambió del plano. Se importan y exportan con Tiled, y el arte definitivo de piezas va en `media/piezas.png`, que todavía no existe (`docs/TILED.md`). Los niveles 4 (Oficinas Abandonadas, 144 × 96) y 6 (La Cafetería Infinita, 126 × 51, cuatro diners iguales con neón de los 80) ya tienen plano con paredes, suelo y puerta de vuelta al Nivel 0; se regeneran con `python scripts/plano-nivel4.py` y `plano-nivel6.py`. Piezas nuevas: suelos `y` (mampara) y `z` (damero), paredes con neón `N`, `O` y `P`, y objetos `j` (fotocopiadora), `l` (gabinete), `r` (rocola) y `x` (neón colgante). La capa de objetos ya usa las 62 letras que admite Tiled: una pieza nueva tiene que ir en la capa de suelos o reemplazar otra.
- **Pelea y charla:** el aviso de turno es claro (tuyo, del rival, decide el DM), y los PA y el movimiento se ven como puntos. La charla con NPC guarda el historial y deja escribir otra cosa al DM. PA y movimiento revisados: nunca bajan de 0. Durante la pelea los caídos no ocupan casilla: se pasa y se queda encima; quien se levanta debajo de otro, o queda encima al terminar, pasa a la casilla libre más cercana (`separar` en `src/maps.js`).
- **Mapa:** por ahora solo las Virutas andan solas por él; los Pudercerdos quedan para pruebas de combate. La llegada se prueba en Godot. Falta conectarla con las fichas nuevas de la mesa real.
- **Razas:** Diana terminó ocho documentos (25/12). Tora ya coincide y faltan por programar los cambios de siete: Neko's, Hebi, Mamútida, Gekkō Penguin, Uma, Kōmori e Inu. Qué cambia en cada una: «Documentos de Diana» en `docs/PENDIENTES.md`. De las demás está hecho todo lo que no depende de ella.
- **Sigue por:** lo nuevo de los documentos de Diana, los objetos que sueltan las criaturas nuevas, las respuestas de la junta, la persistencia del tutorial y las pruebas en el servidor real.
- **Diana decide en una junta:** todo lo que debe confirmar está en «Para la junta con Diana» (`docs/PENDIENTES.md`). No se lo preguntes a Patrick suelto; añade ahí lo nuevo.
- **Notas de Diana ya aplicadas:** la esquiva es solo a vida o muerte, todo puede fallar con un 1 y las invocaciones críticas salen el doble de fuertes.
- **Objetos con mecánica propia** completos: pistolagrapadoras, Espada de Micelunara, Escudo de Plástico, Botas Excalibur, Collar Heptaclípso, Tarot XVII y Caja de Galletas. Lo que falta para la 1.0: primera sección de `docs/PENDIENTES.md`.
- **Demo para testers y DM sin conocimientos:** `npm run paquete:windows` arma `dist/Ariadna-demo-windows.zip` con Node portátil y dependencias para Windows x64; se descomprime y se abre «Jugar Ariadna.bat» (usa `scripts/abrir-demo.js`, busca puerto libre y abre el navegador). Guía en `docs/DEMO-WINDOWS.txt`, que va en el ZIP como LEEME. Al cambiar el juego hay que volver a armar el ZIP.
- **Sin probar:** el ZIP de Windows en una Windows real, teléfonos reales, 21 personas a la vez, Discord real, imagen de Docker y abrir los mapas en el programa Tiled. El panel «Raza» de la ficha no se ha visto en un navegador.
- **Inventario y combate**. Ficha y mochila comparten filtros, detalle público por pulsación prolongada o cursor y arte para los 67 objetos. El panel permite despejar el tablero y atacar por nombre. Movimiento resaltado sobre la iluminación en Phaser y Canvas. Tauruzoku valida la energía de embestida por distancia.
- **Exploración**. La vista previa se queda dentro del constructor. Los pasos suenan según el suelo. Las Virutas avanzan cada 1,4 s. La visión automática usa SAB base con borde gradual y memoria compartida. El jugador explora los niveles embaldosados con luz continua sin pintar niebla por casillas. Se conserva la máscara en el editor, planos de imagen, combate, cámaras de cinemáticas y visión manual. Phaser reutiliza bloques y reduce solo la resolución de los efectos de suelo al explorar. Probado en Chromium con Vincere y la semilla 660850 del constructor del Faro.
- **Cripta (21/12)**. Al entrar a otra prueba se retiran los enemigos generados y las invocaciones anteriores, incluidos supervivientes de combates cerrados. Se conserva el plano del DM.
- **Sakury (21/12)**. Esteroides admite una dosis por planta propia invocada y hasta diez por combate. Una planta nueva tiene su propia dosis. Las tiras de respaldo salen de las hojas direccionales. Las dos plantas miran en ocho direcciones, con casco al recibir Esteroides y marchitas durante Agotamiento. El color y el vuelo acompañan al impacto. Se ven los usos y si faltan plantas. Siguen peleando si cae Sakury. Ver `docs/CHIBI.md` §14. Una pelea que juega sola la máquina ya no se traba a los 300 pasos: se para con sus golpes resueltos y la pantalla pide seguir (op `seguir`, en `src/combat.js`).
- **Motor partido (21/12)**. `src/motor.js` quedó como índice y arma `engine()` con 11 piezas en `src/motor/` (base, modificadores, habilidades, vida, efectos, invocar, zonas, turnos, decisiones, usar, recibir) más `comun.js`. Solo se movió código: mismas reglas y mismo resultado que antes con azar fijo. Para un cambio, lee el índice y abre solo la pieza; lo que una pieza usa de otras está en su línea `enlaces(M)`. Rumbo acordado con Patrick: Godot sería solo la pantalla y hablaría con este servidor; el motor no se reescribe en GDScript.
- **Ariadna Core (fase 1, 22/12)**. Auditoría y fases en [docs/ARIADNA-CORE.md](docs/ARIADNA-CORE.md). `evaluate(src, ctx, rolls, azar)` y `engine(f, lore, field, { azar })` aceptan una fuente de dados (`azarDeLista`, `azarDeSemilla` en `src/formula.js`); sin ella, lo de siempre. Siguiente: fase 2, el azar directo del motor, el reloj y los identificadores.
- **`/api` partido (21/12)**. Cada tipo de petición de `/api` (`b.kind`) vive en `src/api/`: fichas (sheet, comprar, loot), mapa (map, place), pelea (fight, companion, attack), catalogo (content, gacha, gachaLog), npc (npc, talk) y turnos (dice y lo demás: act, roll, resolve); `respuestas.js` tiene `json` y `fail`. `handle()` en `src/app.js` sigue haciendo las comprobaciones comunes y la respuesta de estado, y pasa a cada pieza un pedido con lo que necesita (las funciones de app.js y `mundo`, que lee `lore`, `lootTypes`, etc. al usarlos). Solo se movió código. Siguiente paso posible: fichas, acceso y estado de app.js.
- **Godot (22/12)**. `Jugar Godot.bat` inicia Llegada con Dranx en memoria (`godot/servidor.mjs`, sin navegador). F2 abre la mesa web en el navegador del equipo. DM en navegador aparte. Lobby es Node3D. Escenario.gd genera MultiMesh y Sprite3D sobre XZ, 1 m por casilla. La ventana filtrada de Node mide 41 × 29. La luz radial y los muros translúcidos solo presentan lo autorizado.
- **Cliente Godot**. Camera3D ortográfica a 53° y 24°, zoom con rueda, F3 FPS y memoria estática. Predicción de un paso. F6 silencia, F7/F8 volumen. Godot 4.8 Compatibility. Patrick midió 60 FPS fijos con RTX 2050. Faltan gráfica integrada y Android. Sin Chromium (22/12): piezas y sonidos horneados en `media/godot` con `node godot/hornear.mjs` (Node con lienzo y Web Audio, mismas rutinas que `public/`). Rehornear al cambiar `public/tiles.js` o `public/sound.js`. `Mesa.gd` es `remota.mjs` en GDScript, que queda como referencia probada. `Ropa.gd` viste con `/chibi/kit`. `Golpes.gd` anima los `fx` de la pelea. `Tema.gd` y las fuentes de `godot/fuentes` (OFL) dan el aspecto. Shaders: `Figura` (destello y contorno), `Pared` (arte de la web), `Luz` (niebla, viñeta y parpadeo).
- **Rumbo de la pantalla (25/12, Patrick)**. Godot va primero siempre: es el cliente de los jugadores. La web queda solo para los DM: conserva lo que hace, pero no se le suma nada para jugadores. Personajes y NPC van todos en 3D y no se hacen más chibis. El arte de entidades y enemigos está por decidir. Lo que falta llevar a Godot encabeza `docs/PENDIENTES.md`.
- **Personajes 3D (24 y 25/12)**. Patrick quiere a todos los NPC y jugadores en 3D, uno por uno y con su propio cuerpo según su lámina. Aprobados: Alice, Brando, Dranx, Shiro Lin, Vincere, Sakury, Hoshika, Sebastián y Caldemora. Godot usa `media/3d/<nombre>.glb` si existe y si no la figura 2D. F10 cambia. Los cinco últimos hacen lo suyo (`gesto_…`: café, flor, estrella, reloj y poste) cuando están quietos y sin pelea. F9 lo apaga. `Gente3D.gd` decide quién y `Personaje3D.gd` lo mueve. No vuelvas a poner `deterministic` en su AnimationPlayer: al arrancar o parar enseñaba la taza o el reloj guardados. Lo sustituye `completar()`. El original es el `.bbmodel` de `arte3d/personajes`: nunca edites el `.glb`. Uno nuevo parte de las piezas de `arte3d/taller/kit.py`. Guía, tope de vértices y taller en `arte3d/LEEME.md`. Un modelo nuevo es borrador (fuera de git y del juego) hasta que Patrick lo aprueba. En Windows, `Ariadna-3D/personajes` es un enlace a esa carpeta.
- **Pelea en Godot (24/12)**. Como en la web, quien se mueve recorre las casillas, los golpes esperan a que llegue y nadie cae antes de que se vea su golpe (`en_camino` en `Lobby.gd`, `en_suelo` en `Golpes.gd`). Los demás jugadores se mueven al paso que traen (`ritmo_de`).
- **Visitas y regalos (25/12)**. El efecto `visita` mete a un NPC de `lore/npcs.json` en un evento: Node elige la casilla y el gesto, y le da luz propia solo en la vista (`claros` en `src/mundo/vista.js`), nunca en la niebla guardada. `godot/Visita.gd` lo trae andando, le acerca la cámara y lo despide. En un diálogo, `dar:<objeto>` regala una vez por jugador y `pendiente` y `recibido` filtran respuestas. Un NPC con `alta` entra una vez en las mesas que ya existían. La primera es Caldemora, que regala `tenis_no_paso_nada` (`src/objetos.js`): `velocidad` al andar y `ahorro_pa` en pelea.
- **Charla en Godot (25/12)**. La cámara se acerca a los dos, se miran y lo escrito entre asteriscos sale en cursiva (`platica` en `Lobby.gd`, `dicho` en `Panel.gd`).
- **Cine**. Node emite cada guion una vez por ficha. F9 reduce movimiento. Mantener espacio o clic cancela los tweens y devuelve la cámara.
- **Llegada**. Las siete escenas y la variante al abrir la caja usan godot/escenas.mjs. Decorado.gd solo dibuja. La caída es la única animación con AnimationPlayer.
- **Web**. cine.personales recibe los pasos de Node en F2. Conserva cine.play y cine.fall para eventos de la mesa. Evitar controles superpuestos durante una toma.
- **Interacción nativa**. E charla con retrato autorizado y CARAS, I objetos, C ficha. Node filtra opciones. Nunca enviar roles del cliente.
- **Puertas**. E solicita cruzar una puerta visible y adyacente. Node resuelve el destino. Suspender las banderas de Llegada fuera del nivel 0.
- **Combate del jugador**. P abre el turno táctico. Elegir objetivo y habilidad, confirmar, esquivar o terminar. Las casillas azules las ofrece Node. F2 conserva declaraciones, reparto y técnicas con opciones adicionales. La demo tutorial no crea pelea al arrancar. El DM la inicia desde la web.
- **Emociones de los NPC**. Siete expresiones en `CARAS` (`src/dialogos.js` y `public/talk.js`). Tsundere añade gesto y sello en la charla web (`public/world.css`).
- **Godot y JSON**. Los números de JSON llegan como decimales y `5 in [5.0]` es falso: convierte con `int` antes de buscar.
- **Visión (22/12, Patrick)**. El círculo de luz es solo para explorar. En pelea y dentro del campamento de la Alianza (muralla octagonal de A0 B0) la vista es total, en la web y en Godot. El servidor descubre 20 casillas alrededor de cada jugador que pelea y el campamento entero al entrar, y lo descubierto se queda. Lo que el DM oculta sigue oculto. Con visión manual manda el DM. Ver `vistaTotal` y `verPelea` en `src/maps.js` y `src/campamento.js`.
- **Letreros (22/12, Patrick)**. El jugador no ve los rótulos de lugares ni nombres fijos sobre las máquinas. El DM sí, para construir. Los nombres salen al acercarse o pasar el cursor.
- **Escenario**. `umbral` sigue a `doorLeaf` de public/tiles.js. Las hojas dobles giran juntas. Muebles por instancia, sin colisiones locales. Los gestos de Virutas siguen el ánimo de Node.
- **Rango en Godot (22/12)**. El panel de pelea muestra la letra de jefes y semijefes con `godot/Rango.gdshader`, halo y chispas. F9 la deja quieta. Los demás enemigos no llevan letra porque el servidor no publica su rango.
- **Mesa compartida en Godot (22/12)**. `Jugar Godot juntos.bat` abre `godot/compartida.mjs` (servidor de demo en el puerto 3010, base en `~/.ariadna/mesa-compartida.db`) y un cliente por jugador. `godot/remota.mjs` entra como la web, por `/api` y `/live`, y solo recibe lo que ese jugador puede ver. Con `--mesa` Godot entra solo, sin Node ni navegador locales. En una mesa con Discord, Menú → «Vincular Godot» da un código de un solo uso (2 min) y Godot lo canjea en `POST /godot/enlace` por su propia sesión (`src/enlace.js`, `godot/Entrada.gd`, `Entrar en la mesa con Godot.bat`); fuera de este equipo solo por https. La misión de llegada sigue en `Jugar Godot.bat`. Siguiente: botín, pelea declarada y habilidades especiales en Godot.
- **Teléfono (22/12)**. Las reglas para dedo van al final de `public/world.css`. En pelea la fila de acciones queda fija abajo del panel. Probado solo en un teléfono simulado.
- **Mundo vivo, fases 1 a 5 (22/12)**. Director de eventos en `src/mundo/`: acontecimientos que empiezan solos al explorar, sin DM ni IA. Las definiciones son datos (`lore/eventos.json`) y hay once: pasos, apagón, migración de Virutas, mochila, radio, rastros, puerta temporal, teléfono, patrulla, sala alterada y la visita de Caldemora. Un evento nunca modifica el mapa guardado: se pinta encima al servir la vista (`capaDe` en `src/mundo/vista.js`). Solo la migración mueve algo real, las Virutas. A la patrulla se le habla con la ventana de charla de siempre. El historial se poda a los 30 días (`podar`). Calla en pelea, con mapa bloqueado, visión manual o nivel en pausa, y `ARIADNA_MUNDO=0` lo apaga. En `Jugar Godot.bat` no corre. El DM lo dirige solo por `/api`. `npm run mundo` lo simula. Cada fase va en su rama y su PR hacia `desarrollo`, sin tocar `public/`, `godot/` ni el motor de combate. Lo que recibe y puede pedir un cliente está en `docs/CONTRATO-MUNDO.md`, con ejemplos que escribe `npm run contrato` a partir de una mesa real. Al cambiar lo que se envía, ejecútalo. Siguiente: que Diana confirme textos y pagas, y probar el ritmo con jugadores.
- **Tablón de expediciones (22/12)**. `src/expediciones/` ofrece encargos en el campamento, los sigue y los paga una vez. Siete tipos de objetivo y diez plantillas en `lore/expediciones.json`. El tablón se dibuja solo (`tablonEn` en `vista.js`) y se le habla con la ventana de charla de siempre. Se guarda en `expediciones` y `expedicion_gente`. Las fichas `exp-…` solo las recibe quien lleva el encargo. El DM los crea, da por buenos o retira por `/api` (`kind: "expedicion"`).
- **Virutas (22/12)**. `src/ecologia.js` decide el estado de cada bandada (deambular, curiosear, descansar, jugar, huir, seguir, volver, migrar) y guarda su confianza con cada jugador en `mundo_bandadas` y `mundo_confianza`. `src/virutas.js` las mueve. Se conservan cajas, raíz Bestia, cupo por Carisma, evasión y tutorial. Lejos de los jugadores van por turnos, y sin nadie conectado no se mueven. Un sonido de `lore/eventos.json` las asusta o las atrae con `virutas`.
- **Mundo vivo**. `Jugar Godot juntos.bat` abre la mesa y `Jugar Godot.bat` el tutorial. J permite aceptar, cobrar y confirmar la salida de encargos. Avisos con paneo salvo F9, panel, pelea o cine. DM en web. Siete sonidos en public/sound.js.
- **Pruebas**. Pasan 328 con `npm test` y 50 razas sin fallos con `npm run razas`.
- **HTTPS al arrancar (21/12)**. Los dos modos (Discord y privado) pasan por `validarHttps` (`src/https.js`, llamada en `server.js`): con http solo arranca si PUBLIC_URL y HOST son locales (localhost, 127.0.0.1 o [::1]). Docker con HOST=0.0.0.0 necesita PUBLIC_URL con https://.
- **Revisión del 18/12**. El cierre de pelea es repetible (no premia dos veces ni se traba por una plaza liberada), abrir un contenedor reintenta la ficha, la segunda jugada ya no lanza error con el dado como premio, los compañeros vencidos no desaparecen si choca un guardado, remodelar o ampliar el Lobby compara la huella del plano (`plano`) y no el rev. Las Virutas guardan solo fichas y sus pasos no se solapan. Los enemigos lejanos ya no recorren todo el mapa para acercarse. En el cliente: tope de 4096 px para la imagen de conjunto, sin repintar Virutas al saltar y una sola sombra por cuadro. Lo que quedó sin tocar está en `docs/PENDIENTES.md` (Revisión del 18 de diciembre).
- **Agujeros**. A1 B-1 usa tamaños de 1 a 7 casillas conectadas por lado y reproducibles por semilla. La herramienta Agujero · 1–7 del DM usa azar del servidor. Ver `src/agujeros.js`. La pieza 6 dibuja el contorno compartido en el juego.
- **Lobby y constructor**. Las demos nuevas incluyen nueve sectores en 300 × 300. En partidas existentes el DM decide si amplía el núcleo de 96 × 64 desde Construir el nivel. El DM puede elegir Remodelar A0 B0 tras ampliar. La demo ya incluye el campamento octagonal con compras, gacha en la plaza y 45 Virutas. Ver `src/sectores.js`, `src/campamento.js`, `src/virutas.js` y `docs/TILED.md`. Se comprobó el dibujo en Canvas fuera del navegador y el intercambio TMJ con el importador del juego. Falta probar la interfaz en un navegador real.

Todo lo pendiente y los supuestos por confirmar: `docs/PENDIENTES.md`. Lo último que cambió: `git log -5 --stat`.

- **Taller visual del 17/12**. Las 50 plantillas y los 20 NPC iniciales tienen muestras de mapa y vistas retro. El armador admite ocho canales, cinco combinaciones por ficha y hojas de 4, 8 y 17 filas. Revisar las variaciones artísticas con Diana. La guía de reproducción está en `docs/CHIBI.md`.

- **Combate gráfico (17/12)**. Hay 50 hojas raciales de respaldo y 27 criaturas animadas en `media/chibi/combate`. Viruta y Papa Jhons usan las hojas direccionales de Patrick. «Ver tablero» encuadra al jugador y al jefe cercano. Las otras 25 criaturas se regeneran con `python scripts/arte-combate.py` y Pillow. Los sellos de las 194 habilidades comparten efectos por familia. Quedan reglas manuales y la validación visual con Diana.

## Reglas de trabajo

1. Trabaja en `desarrollo`. Patrick autorizó (17/12/2026) hacer commit y push a `desarrollo` siempre que `npm test` y `npm run razas` pasen y no se rompa nada de lo hecho. A `main` solo se llega por PR desde `desarrollo` con el CI en verde. Despliegues al servidor real, solo cuando él lo pida.
2. Conserva los cambios sin guardar que encuentres. Nada de `pull`, `reset`, `clean` ni cambios de rama para resolver diferencias.
3. No uses `npm run dev:reset`. No leas ni copies `.env` ni `data/` (credenciales y partidas). El repositorio es público: nada privado en commits.
4. No vuelvas a tirar ni reescribas fichas existentes; sí aplican las mismas reglas que a todos (raciales y raíz espiritual).
5. Si una carta no da un valor, elige uno prudente y anótalo en `docs/PENDIENTES.md`. No inventes lo que la DM debe decidir.
6. El servidor manda: tira los dados, valida y filtra. Nunca envíes al jugador niebla, planes o estadísticas de enemigos ni notas de NPC. En las ruletas solo ve porcentajes.

## Dónde está cada cosa

| Tema | Servidor | Pantalla |
| --- | --- | --- |
| Rutas, permisos, estado por persona | `src/app.js`, `src/live.js`; cada petición de `/api` en `src/api/` | `public/app.js`, `public/live.js` |
| Fichas, niveles, equipo, objetos | `src/rules.js` | `public/sheet.js` |
| Mecánica propia de cada objeto | `src/objetos.js` | `public/battle.js`, `public/sheet.js` |
| Creación y supervivencia | `src/creacion.js` | `public/creacion.js` |
| Motor de combate (sin base de datos) | `src/motor.js` (índice) y sus piezas en `src/motor/` | — |
| Pelea: guardado y operaciones | `src/combat.js` | `public/battle.js` (mapa), `public/fight.js` (crear, botín) |
| Casillas, alcance, línea de visión | `src/battlefield.js` | `public/battle.js` |
| Invocaciones y su arte | `src/invocaciones.js`, `media/invocaciones/` | `public/battle.js`, `public/stage.js` |
| Razas | `src/raciales.js`, `src/razas/` | `public/sheet.js` |
| Mapas, niveles, puertas, cinemáticas | `src/maps.js`, `src/tiles.js`, `src/places.js` | `public/world.js`, `public/stage.js`, `public/map.js`, `public/editor.js`, `public/cine.js`, `public/tiled.js` |
| Luz, suelo, partículas, Phaser | — | `public/light.js`, `public/ground.js`, `public/phaser-*.js` |
| Diálogos con NPC | `src/dialogos.js`, `lore/dialogos.json` (solo primera carga) | `public/talk.js` |
| NPC que acompañan o pelean, ataques pedidos | `src/companeros.js` | `public/npcs.js`, `public/talk.js` |
| Jugadores automáticos por raza | `scripts/probar-razas.js`, `src/dev.js` | `/dev/razas` |
| Personajes 3D | — | `godot/Gente3D.gd`, `godot/Personaje3D.gd`, `media/3d/`, `arte3d/` |
| Un NPC de visita y lo que regala | `src/mundo/efectos.js` (`visita`), `src/dialogos.js` (`dar:`) | `godot/Visita.gd`, `godot/Panel.gd` |
| Mundo vivo (eventos, ritmo, semilla) | `src/mundo/`, `src/api/mundo.js`, `lore/eventos.json` | `public/mundo.js`, `godot/mundo.mjs` |
| Tablón de expediciones | `src/expediciones/`, `src/api/expediciones.js`, `lore/expediciones.json` | `public/mundo.js`, `godot/Panel.gd` |
| Virutas: estados, confianza y movimiento | `src/ecologia.js`, `src/virutas.js` | — |
| Gachas, dados, loot, NPC | `src/gachas.js`, `src/loot.js`, `src/npcs.js` | `public/gacha.js`, `public/dice.js`, `public/npcs.js` |
| Fórmulas, criaturas, objetos | `lore/maple.json`, `src/content.js` (cambios de los DM) | — |

Guías: `arte3d/LEEME.md` (personajes 3D), `docs/EFECTOS.md` (escribir una habilidad), `docs/MUNDO-VIVO.md` (escribir un evento o un encargo), `docs/CONTRATO-MUNDO.md` (qué recibe y qué pide un cliente del mundo vivo), `docs/CHIBI.md` (pixel art), `docs/PHASER.md`, `docs/TILED.md` (mapas con Tiled y arte de piezas), `docs/SISTEMA-CREACION-PERSONAJES-VISUAL.md` (propuesta del creador de chibis: plantillas por raza, animaciones y colores libres), `README.md` (instalación y funcionamiento, para personas).

## Arrancar y comprobar

```powershell
npm.cmd ci      # solo si falta node_modules
npm.cmd test
$env:DATABASE_FILE = Join-Path ([IO.Path]::GetTempPath()) ('ariadna-' + [guid]::NewGuid() + '/demo.db')
$env:ARIADNA_ENABLE_AI = '0'; $env:ADMIN_EMAIL = 'admin@demo.local'; $env:PORT = '3000'
npm.cmd run dev # http://localhost:3000/dev, entra sin Discord
```

En Linux o macOS es lo mismo con `npm` y `export`. Usa perfiles de navegador distintos para ser DM y jugador a la vez. Mira es una ficha nueva, útil para probar la creación.

## Trampas conocidas

- `public/` se lee al arrancar: tras editarlo, reinicia el servidor y recarga.
- Los scripts de `public/` son globales y se cargan en el orden de `public/index.html`; uno nuevo se añade ahí.
- Hay archivos con CRLF y otros con LF: conserva el de cada uno.
- Las reglas guardadas en Catálogo viven en la base de datos y tapan las de `lore/maple.json`.
- En una pelea, el bando B no significa «lo lleva el DM»: puede haber jugadores. Pregunta por `seat` (en `src/combat.js`, `suyo(x)`).
- Cada cambio de ficha lleva `rev`; una revisión vieja recibe 409, y es lo correcto.
- En Windows Godot no llega a `localhost` (prueba ::1 y no pasa a 127.0.0.1): conecta con `destino()` de `godot/Mesa.gd` y deja `Origin` como está.
- En Windows `node --test test/` falla; usa `npm test` o un archivo concreto.

## Al terminar una sesión

1. `npm test` y `git diff --check`.
2. Actualiza «Estado actual» aquí: fecha, qué quedó hecho o a medias, cuántas pruebas pasan. Sustituye lo viejo; el historial está en git.
3. Marca o añade lo que corresponda en `docs/PENDIENTES.md`. No crees otros archivos de estado o de traspaso.
4. Dile a Patrick qué cambió, qué no probaste y si quedó algo sin commit.

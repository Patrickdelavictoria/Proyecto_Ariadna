# Pendientes para una experiencia de rol completa

Lista de revisión. Primero lo que necesita una decisión del grupo (reglas y lore), luego lo que falta construir.

## 1. Decisiones de reglas (necesitan al grupo o a la DM)

Diana es la DM y quien decide las reglas.

- [x] **Esquiva (nota de Diana):** solo en casos muy específicos, como una situación de vida o muerte. El golpe tiene que dejar a 0 PV a quien lo recibe. En simulación, Vincere y Dranx contra dos Pudercerdos bajaron de unas 31 rondas a unas 2.
- [ ] **Esquiva, supuestos por confirmar con Diana:** una sola esquiva de vida o muerte por pelea para cada luchador, enemigos incluidos; Usagi y Hebi siguen pudiendo esquivar siempre y Neko's ante el primer ataque de cada enemigo. ¿Hay otros casos además de vida o muerte? Las fórmulas («esquiva» y «esquivaMeta») siguen en Catálogo → Reglas.
- [x] **Todo puede fallar (nota de Diana):** un 1 natural falla cualquier acción, también invocar, usar un consumible o lo que resuelve el DM. Se gastan los PA, el coste y el objeto.
- [x] **Invocación crítica (nota de Diana):** con un 20 natural sale el doble de fuerte: PV, defensas y daño, durante esa pelea. Los efectos de apoyo de una invocación (curar, dar escudo) no se doblan: por confirmar.
- [ ] **Nota de Diana sin aclarar:** «Además recuerda también los ítems de alma los dados». Puede ser que el Dado de la Segunda Jugada sirva para repetir una tirada fallida fuera de las ruletas, que los dados sean objetos vinculados al alma (no se pierden al morir ni se transfieren), o las dos cosas. No se ha programado nada.
- [x] **Carteles que no cuadraban:** la Ruleta Especial, la Bolsa / Mochila Olvidada, la Mochila Dorada, la Caja de Cartón y la Caja de Cobre se ajustaron a los porcentajes de su resumen, cambiando solo los números sobrantes (cada tabla dice cuáles en `lore/loot.json`; el 1 y el 100 no se tocaron en las ruletas de loot). El resumen de la Bolsa sumaba 102 %: Vacío quedó en 38 %. Falta actualizar los carteles para que muestren la misma lista.
- [ ] **Caja de Cartón:** el cartel dice «1–10 monedas de cobre (1d20)»; se usa 1d10.
- [ ] **Ruletas de loot por definir:** qué criatura es cada Mimic (hoy: Archivoro en el archivero, Cartomimic en el resto; el Mimic de Cobre +3 niveles y el Dorado +5), la tabla de la Caja de Oficina de Plata, los efectos de Maldición y Bendición permanente, y si el coste se cobra aunque salga «Vacío».
- [ ] **Premios de gacha interpretados sin confirmar:**
  - Caramelo de atributo = +1 permanente.
  - Caramelo de Nivel = +1 nivel (sin tocar la experiencia).
  - «Dado de Segunda Jugada (1d4)», «(1d10)» y JoJoJo «6d7» = cuántos dados recibes.
  - Al usar el Dado de la Segunda Jugada se devuelve el premio anterior y se tira otra vez, una sola vez por tirada.
- [ ] **Efecto sin definir:** Dado del Juego Absoluto (hoy solo queda en el inventario).
- [x] Cartas raciales (creativa y de aprendizaje): al usarlas queda una «habilidad racial pendiente» y el DM la registra desde la ficha. El límite de habilidades de la carta de aprendizaje lo revisa el DM a mano.
- [ ] **Botas Excalibur:** la habilidad Excalibur existe en pelea, pero el daño devuelto y el coste en vida (15 %) se aplican a mano.
- [ ] ¿El Caramelo de Idiomas debe venir en el equipo inicial de los recién llegados, como dice su ficha?
- [x] **Pasivas y activas por raza:** hechas las del documento de la DM, todas de rango 4 y entregadas completas al recibir la raza (también a las fichas que ya la tenían). Ex-Machina aprende las habilidades que ve o recibe. Ryūzoku no tiene habilidades en el documento.
- [ ] **Razas, por confirmar con la DM** (valores que la carta no da o contradice):
  - Alcances y duraciones: Prensa Hidráulica 6 casillas, Tijera 3 turnos, estocada de Datenshi 6, lanza de Wani 3, efecto del Oni 3 turnos, mareo 25 % y ceguera 50 % de fallo.
  - El Coloso cuenta como 30 (no 300) y en las habilidades de sangre 1 PV pagado = 1 de daño.
  - Las invocaciones del grupo actúan solas.
  - Duelo Justo: no cuentan los golpes básicos ni los ataques de arma; se recupera al eliminar a los enemigos extra. **Aclarado por la DM:** suma +200 % (300 % en total) y con la raíz espiritual afín llega a 400 %. Los demás bonos siguen multiplicándose (el +50 % del Aullido, por ejemplo): falta confirmar si también se suman.
  - Lo que el motor no hace se lee como nota en la habilidad y lo aplica el DM (terreno, comida de los almacenes, pesadillas…).
- [x] **Reglamento de combate:** esquiva entre 10, iniciativa más alta primero (empate, 1d20), el d20 solo decide fallo o crítico, daño básico por nivel, daño físico-mágico, cambio de equipo por 1 PA y emboscadas. La precisión solo se usa en habilidades con dificultad.
- [ ] **Daño básico:** la tabla de la DM llega a nivel 100; por encima se queda ese valor.
- [ ] **Inventario:** ya son las 36 casillas del documento. Los objetos no guardan en qué contenedor están: el coste de usarlos se decide por el anillo equipado.
- [ ] **Bono racial:** cuándo se aplica otro avance (hoy, a mano con un botón del DM).
- [ ] **Experiencia:** cada nivel da 3 puntos libres. Falta cuánto crece `xpMax` (hoy fijo en 100).
- [x] **Sakury es Ninfa**, confirmado por Patrick. Su ficha recibe la raza, los bonos y las habilidades sola (`razaConfirmada` en `lore/maple.json`).
- [x] **Razas confirmadas por Patrick:** Richard → Hamusuta, Mirec → Shika, tapsy → Vampir, Wallers → Wani, Yanj → Phantasma.
- [ ] **Raza de Maple:** tiene tirada 38 (Koizoku) pero su hoja dice Humano Alterado.
- [ ] **Rangos y evolución:** rango 6 y las tres rutas de evolución siguen sin reglas.
- [ ] **Clases** (máximo 3 por hoja): no tienen sistema.
- [x] **Creación de personaje** para jugadores nuevos, con las ruletas corregidas y mostradas solo en porcentajes.
- [ ] **Ruletas, por confirmar:** dentro de cada grupo los elementos son igual de probables; «Artillería» se cuenta como Alquimia; falta qué gana la raíz Invocación en cantidad de criaturas. Ninguna habilidad del catálogo usa todavía algunos elementos (Joyería, por ejemplo), así que esas raíces no se notan.
- [ ] **NPCs cargados (20):** sus descripciones son provisionales, escritas a partir de su arte; faltan su historia, su oficio, sus notas secretas y en qué nivel suelen estar (solo Kaien Arashi quedó en el Nivel 62 por el faro de su arte). Sin raza en su cartel: Astrid, Edwin, Kairo, Ciel, Orion, Sebastián, Ulfar, Hoshika, Thorgar y Akari.
- [ ] **Brando:** la «Caja de Galletas de Brando» invoca a alguien que no está en el bestiario; si es Brando, hay que darle estadísticas para que la invocación funcione en pelea.
- [ ] **Muerte:** tiradas de supervivencia hechas (5 intentos: 90, 80, 70, 60 y 50 en 1d100). Quien sobrevive queda con **10 PV, valor puesto a criterio de Patrick**; se cambia en Catálogo → Reglas («supervivencia»). Cada secuela concreta la decide el DM.
- [x] **Monedas:** la ficha y los costes de los contenedores muestran C, P, O, Pt, E y D (cada una vale 100 de la anterior; «12345» se ve «1 O · 23 P · 45 C»). Se siguen guardando en cobre y el DM las entrega en cobre.

## 2. Combate

- [x] Usar consumibles normales (curitas, pociones) durante la pelea: aparecen como acción «Usar …», recuperan PV, maná o energía de quien los usa y se descuentan de la ficha al cerrar la pelea. Cuestan 1 PA con anillo dimensional equipado y 2 sin él; cualquier DM lo cambia en Catálogo → Reglas («consumoPA»).
- [x] Las invocaciones se colocan en la casilla que elige quien las usa, y las torretas disparan desde su sitio.
- [ ] **Invocaciones, por confirmar con Diana:** se colocan a 2 casillas como mucho (la carta no dice distancia).
- [ ] **Arte de las invocaciones:** las dos plantas de la Ninfa tienen dibujo provisional; las otras ocho salen con su inicial. Guía en `docs/CHIBI.md`, sección 14.
- [ ] Filas vanguardia / retaguardia (Maple las tenía en los datos pero las desactivó).
- [ ] Invocaciones: las criaturas que invocan algunos objetos (Espíritu Tiburón, Brando) no están en el bestiario.
- [ ] Efectos de los niveles del mundo en la pelea (oscuridad, gravedad rara…).
- [ ] 10 de las 11 criaturas solo tienen el golpe básico: faltan sus habilidades.
- [x] Mapa de exploración por nivel con niebla, y escena de combate animada.
- [x] Posiciones del mapa dentro de la pelea: movimiento por PM, alcance y paredes que tapan la vista.
- [ ] Cobertura parcial, y revisar el alcance de cada habilidad (las que no lo indican usan 1 o 6 casillas).
- [x] Mapas propios por nivel y muros que bloquean el paso y la visión: constructor de niveles por casillas con módulos y generador por tema; personajes del tamaño de una casilla y movimiento con WASD.
- [ ] Diseñar los demás niveles del mundo con el constructor o con un plano oficial como el del Lobby.
- [ ] NPCs que deambulen solos por el mapa (hoy el DM los coloca y los mueve).
- [x] **Entidades del mapa (Patrick, 16 de diciembre de 2026):** por ahora solo las Virutas andan por el mapa. Dan un paso cada 4 s en grupo (a 3 casillas de las demás) en los niveles con jugadores, y se quedan quietas con el mapa bloqueado o una pelea en el nivel. Los Pudercerdos quedan para pruebas de combate (pestaña Peleas). Lista en `MAP_CREATURES` (`src/maps.js`).
- [ ] **Virutas, por confirmar:** el ritmo (4 s, la mitad dan paso) y si deben huir de los jugadores, como dice su ficha («evita el enfrentamiento»). Hoy los ignoran.
- [ ] **Lobby (Nivel 0), por completar con la DM** (el plano sigue el documento maestro del nivel):
  - Puertas 3 y 4 del campamento: su destino está por registrar. La conexión especial única (ubicación aleatoria) no está en el mapa.
  - Las puertas 1 y 2 ya llevan solas a los niveles 4 y 6. Esos niveles no tienen puerta de vuelta: hay que ponerla con el constructor y darle destino en Menú → Puertas del nivel, o trasladar al jugador.
  - No se puede cruzar a 0 PV, en pelea ni con el mapa bloqueado. Confirmar si alguna puerta debe pedir llave, nivel o que cruce el grupo entero.
  - Fauna (una especie) y las tres entidades: faltan sus fichas para el bestiario.
  - Inmortalidad del Nivel 0: hoy un personaje a 0 PV solo queda caído; si se quiere que el juego lo diga o lo aplique de otra forma, hay que definirlo.
  - Otros campamentos (el documento habla de varios): hoy hay el principal y un puesto de vigilancia.
  - Qué hay dentro de cada distrito del campamento (sobre todo Evolución y Adaptación e Investigación y Anomalías): hoy solo hay carpas, mesas y objetos genéricos; faltan NPCs a cargo y servicios.
  - Los habitantes del campamento (multitudes, criaturas correteando) son decorado: solo los NPCs del catálogo aparecen como fichas.
  - Arte propio para suelos y paredes, si se quiere reemplazar el pixel art generado.
  - **Quest tutorial introductoria** para jugadores nuevos (pedida por Patrick): ahí irá el lore para los jugadores. Sin diseñar.

- [ ] Dibujar la prueba mínima de piezas chibi y confirmar la paleta base (colores clave) antes de dibujar todo.
- [ ] Reemplazar los sprites y vistas de ejemplo de Dranx, Vincere, Sakury y Shiro Lin (generados con IA y reducidos) por los definitivos, y hacer los de las otras 8 fichas: Maple, Blue the Star, Richard, Mirec, tapsy, Wallers, Yanj y Kitzuri Devil.

## 2 bis. Habilidades incompletas

Lista del 16 de diciembre de 2026, sacada de comparar las cartas de las 50 razas, las hojas importadas y los objetos con el código. Puede faltar algún detalle: añádelo aquí si aparece.

**Resueltas el 16 de diciembre de 2026 (Shiro Lin, Kitzuri, Blue y Vincere)**
- [x] Buki: transformarse cuesta 1 PA y 5 de maná; comparte PV, maná y energía hasta el porcentaje de resonancia; la infusión fallida daña al portador tanto como su arma.
- [x] Fukurō: los búhos se reparten entre los enemigos marcados; al dormir recupera el triple (botón «Dormir» del DM, que decide el porcentaje).
- [x] Rakun: Prensa Hidráulica 20, y 30 a quien queda en medio; el DM registra hasta 8 estructuras, Ladrillo Dorado las anima y siguen vivas entre peleas.
- [x] Ex-Machina: seis elementos y Bola de Luz mantenida (`src/razas/magia.js`); inmunidad solo hasta el rango 4; retirar habilidades una vez cada 24 horas.

**Supuestos de esas cuatro, por confirmar con la DM**
- [ ] Compartir (Buki) no cuesta PA y su tope se calcula con lo que tenía al ser empuñado.
- [ ] Los búhos se tiran después de elegir: si salen menos que enemigos marcados, los últimos no reciben ninguno.
- [ ] Rakun: animar cuesta el 5 % de la vida ya triplicada, pagado con sus PV. Una estructura de 3000 PV pide 150 y Blue tiene 88: no podría animarla.
- [ ] Ex-Machina: 10 minutos para reorganizarse desde el primer cambio; equipar en un hueco libre no cuenta.
- [ ] Una habilidad sin rango escrito cuenta como de rango 4 para la inmunidad. La Bola de Luz ilumina en pantalla, pero no descubre niebla.

**Resueltas el 16 de diciembre de 2026 (las trece razas que la DM dio por listas, y casi todo Elfo y Chōzoku)**
- [x] Estados que duran días: el debilitamiento del Fénix (3 días), la inconsciencia del Arashigarasu (7 días) y la Fuga de Maná de la Kitsune (un mes) pasan de una pelea a otra; el DM los quita desde la ficha. La resistencia del Gorirā dura hasta el final del día.
- [x] Kitsune: colas cada 7 días hasta 9 y acciones para sacrificarlas. Hobbit: el tributo se gasta y su rango da la fuerza; los monstruos que sobreviven se guardan y se sacan. Shironezumi: Medicina fabrica las pociones que conoce con sus ingredientes y Lluvia las reparte en 5 × 5.
- [x] Gekkō (sacrificio de PV máximos), Elfo (raíces con PV que se rompen), Hebi (solo morder mientras aprieta), Neko (inmune a emboscadas), Chōzoku (10 % de corrupción al purificar), Hada (polvo diario), Kōmori (mordida del DM fuera de combate), Inu y Usagi (botones de tirada del DM).

**Supuestos de esas razas, por confirmar con la DM**
- [ ] El día acaba a medianoche de Ciudad de México (Gorirā, Hada). Las tiradas de rastreo y detección son 1d100 y las tira el DM.
- [ ] Kitsune: «×2 por cola» se lee como ×2 por cada una (3 colas, ×6), solo para la siguiente habilidad racial de ataque; si no la usa en esa pelea, se pierde. Las colas se cuentan desde la primera vez que se abre la ficha. Qué hace la Fuga de Maná: sin números.
- [ ] Gekkō: «proyectil mayor» es un ataque a distancia de área; sin sacrificio el Bastión ya no los desvía. El 10 % se pierde en cada uso con sacrificio.
- [ ] Hebi: «mordida» es cualquier habilidad con morder, mordida o colmillo en el nombre, además de la propia Constricción. Elfo: una raíz por atrapado; desaparecen al acabar el estado.
- [ ] Hobbit: un tributo sin rango escrito es de rango 4; los 80 espacios cuentan solo monstruos (la comida la lleva el DM). Shironezumi: no se comprueba el rango de la poción, y la lluvia es de un tipo por uso, solo sobre aliados.
- [ ] Chōzoku: el 10 % afecta a quien quita el Error de Anomalía; la «Corrupción anómala» no tiene efecto hasta que la DM lo decida.

### Razas que aún necesitan atención

Aquí sigue el trabajo de razas. «Código»: la carta ya dice qué hacer y se puede programar. «DM»: falta un dato o una decisión suya; no se inventa. Al terminar una, quita su fila y su nota (`nota`) en `src/razas/`, y añade su prueba en `test/razas.test.js`. Las razas que no salen aquí no tienen nada pendiente conocido.

**Primero: las juega alguien ahora**

| Raza | Personaje | Qué falta | Depende de |
| --- | --- | --- | --- |
| [ ] Phantasma | Yanj | Invocación de Pesadillas no crea la criatura. Las etapas del terror (incomodidad, miedo, pesadillas, terror absoluto) salen como estado, sin efecto. Percibir miedos a 15 casillas se narra. | DM: números de cada etapa, y forma y poder de la pesadilla |
| [ ] Hamusuta | Richard | Cambiar entre sus dos personalidades cada 12 horas (hoy elige la ruleta a mano). Tirada de 1d10 ante un botón: solo con un 10 evita pulsarlo. | Código |
| [ ] Vampir | tapsy | Mezclar armas de sangre distintas en un mismo uso. Confirmar 1 PV = 1 de daño y la explosión del Coloso (30 o 300). | Código y DM |
| [ ] Wani | Wallers | Confirmar a cuántas casillas lanza Vuelta Mortal (hoy 3). | DM |
| [ ] Rakun | Blue | Los 50 tipos de materiales no tienen almacén propio: van en el inventario. Confirmar el alcance de la Prensa (hoy 6) y los supuestos de arriba. | Código y DM |
| [ ] Buki, Fukurō, Ex-Machina | Shiro Lin, Kitzuri, Vincere | Solo confirmar los supuestos de arriba. | DM |
| [ ] Ninfa | Sakury | Confirmar a qué distancia planta (hoy 2 casillas). | DM |

**Después: el resto**

| Raza | Qué falta | Depende de |
| --- | --- | --- |
| [ ] Ryūzoku | No tiene ninguna habilidad. Nota de la DM: «Es una raza que al depender de la raíz espiritual del usuario, se personaliza en base a su elemento de la raíz espiritual». Faltan las habilidades de cada elemento, con costes y números. | DM |
| [ ] Shironezumi | «Las pociones valen el doble»: ¿el doble de efecto o de precio? El almacén de 80 huecos va a mano. | DM |
| [ ] Hobbit | Cocina (rinde el doble, 10 % de Tributo Dorado) y recetas automáticas: no hay recetas de comida en el catálogo. | DM: recetas de comida |
| [ ] Elfo | Pactos con espíritus. | DM |
| [ ] Neko's | Terreno difícil y caídas: solo se narran. | DM: si necesitan mecánica |
| [ ] Chōzoku | Qué hace la corrupción al purificar. Confirmar mareo 25 % y ceguera 50 %. | DM |
| [ ] Kitsune | Qué hace la Fuga de Maná durante el mes. | DM: el número |
| [ ] Siren | Que un enemigo muy superior con más Carisma resista el sueño. | DM: qué cuenta como muy superior |
| [ ] Washi | Bono de esquiva en vuelo. Frío y calor. | DM: el número |
| [ ] Tiranozoku | Daño del Giro del Descontrol. | DM: el número |
| [ ] Yamori | Confirmar la Tijera (hoy 3 turnos, 6 casillas). | DM |
| [ ] Datenshi | Confirmar el alcance de la estocada (hoy 6 casillas). | DM |
| [ ] Oni | Confirmar la duración del recuerdo feliz (hoy 3 turnos). Pactos con demonios. | DM |
| [ ] Enano, Kuma | Herrería y resistencia al frío: solo se narran. | DM: si necesitan mecánica |

**Objetos con efecto escrito que no se aplica**
- [ ] Pistolagrapadoras Six y Seven: no marcan ni hacen los 67 de daño verdadero, y no gastan grapas.
- [ ] Espada de Micelunara (sueño e infección), Escudo de Plástico (5 % de desvío), Botas Excalibur (daño devuelto y coste), Collar Heptaclípso (+67 al loot).
- [ ] Carta del Tarot XVII: cura del todo solo a quien la usa; la carta cura a todos los aliados a 5 casillas y tiene 3 usos.
- [ ] Caja de Galletas: la verde no cura el 40 %; la azul y la roja invocan criaturas que no están en el bestiario.

## 3. Contenido y catálogo

- [x] Editar desde la página el catálogo: criaturas, objetos, recetas, contenedores, fórmulas y reglas (Catálogo; se guardan en la base de datos encima de `lore/`).
- [ ] Editar desde la página las razas (`src/catalog.json`) y las 12 hojas importadas de Maple.
- [ ] Recetas: solo hay una, y su ingrediente «Sustancia (veneno / combustible)» no existe como objeto.
- [ ] Inventario incompleto en algunas hojas: «Objetos: x15… (los nombres no vienen en el texto exportado)».
- [ ] Más niveles del mundo (hay arte hasta el 62); las descripciones de los 6 actuales son provisionales.
- [ ] Facciones (Alianza de Criaturas y otras) y su efecto en el juego.
- [ ] Catálogo con más objetos por rareza: hoy no hay consumibles comunes ni excepcionales, ni armas excepcionales, así que esos premios salen «por definir».
- [ ] Tienda o comercio entre jugadores.
- [ ] Arte de gachas sin uso en `media/gachas/`: `caramelo`, `r-carta-aprendizaje`, `r-carta-creativa`, `r-jojojo`, `r-nivel`, `r-punto-libre` (los premios usan otras imágenes). Decidir si se usan o se borran.

## 4. Narración y mesa

- [ ] Narrador por voz en Discord (el foco que definiste el 12 de diciembre): aún no existe.
- [ ] Borradores de narración: las plantillas locales solo describen el Nivel 0.
- [x] Avisos en vivo por WebSocket, con consulta periódica si se pierde el canal.
- [x] Vista de exploración con controles táctiles, ventanas de personaje y consola de dirección. Las puertas, objetos y NPC pueden iniciar una acción para el DM.
- [ ] Chat de la mesa.
- [x] Dados: el jugador ya no tiene bandeja libre. Tira el D20 de su acción en la mesa, y en la bandeja solo lo que su DM le pide (botón de dados → «Pedir tirada»); gachas, contenedores y peleas tiran solos. **Supuesto:** el D20 de la mesa sigue con dificultad 10 fija.
- [ ] Validar latencia y reconexión con 21 participantes en dispositivos distintos detrás del proxy HTTPS de producción.
- [x] Historial de tiradas de gacha: cada jugador ve las suyas en la página de Gachas; el DM ve las de su grupo en cada gacha, con totales por jugador, por rareza y los premios más repetidos (cuenta desde esta versión: las tiradas anteriores no quedaron registradas).

## 5. Técnico y publicación

- [ ] Probar el acceso real con Discord y la imagen de Docker en el servidor. Ya se probó la instalación de producción (`npm ci --omit=dev`, arranque con la base nueva, `/healthz`), pero no la imagen: desde el entorno de Claude no se puede descargar la base `node:22-slim` de Docker Hub. Falta `docker compose up --build` en el servidor y entrar con una cuenta real de Discord.
- [x] Datos de Cloudflare: la base D1 solo tenía pruebas (2 cuentas, una ficha vacía y un turno de prueba), así que no se migró y se eliminó el 15 de diciembre. La mesa nueva empieza con la base limpia.
- [ ] Borrar el Worker viejo `ariadna-mesa-6b208e` desde el panel de Cloudflare (Workers & Pages → el Worker → Settings → Delete). Sin su base ya no funciona, pero sigue publicado. Revisar también en la aplicación de Discord que la URL de redirección apunte solo al servidor nuevo.
- [x] Copias de seguridad automáticas de `data/`: la base cada 24 horas en `data/copias/` (se guardan 14) y los archivos subidos que falten. Falta llevar esa carpeta a otro disco o a la nube de vez en cuando (ver README).
- [x] Enviar solo las fichas que cambiaron: la consulta cada 2 segundos pasó de unos 103 KB a 46 KB para el DM y de 35 KB a 29 KB para un jugador en el modo demostración.
- [ ] Pasar `desarrollo` a `main` cuando el grupo lo apruebe.
- [ ] **Permiso del grupo:** el repositorio es público y ahora incluye las hojas, el arte y el lore del grupo de Maple. Pedir permiso a Maple y a la DM, o hacer el repositorio privado.
- [ ] Subir las pistas de audio definitivas (pelea, jefe, gachas, victoria y ambiente de cada nivel) en Catálogo → Sonido, o quedarse con la música generada.

## Diálogos con NPC

- [ ] **Textos provisionales** para Brando, Raegar, Jojaro, Edwin, Lycoris, Noire y Kairo (`lore/dialogos.json`), escritos a partir de sus descripciones. La DM los corrige desde Relaciones → Diálogo. Los otros 13 NPC no tienen y les responde el DM.
- [ ] Arte por expresión (alegre, serio, enojado, triste, sorprendido): se sube en el mismo editor; mientras tanto se usa el retrato normal.
- [ ] Los diálogos pueden cambiar la relación, pero no dan objetos, misiones ni recuerdan respuestas anteriores. Decidir si hace falta.

## Gráficos y cinemáticas

- [ ] Ver partículas, luz y cinemáticas en teléfonos reales y con 21 personas a la vez.
- [ ] Ver la presentación de jefe en una pelea real: se probó con datos simulados. Cuenta como jefe el enemigo con animación dibujada, igual que la música.
- [ ] Decidir si Phaser pasa a ser el motor predeterminado. Hoy hay que activarlo en el menú cada vez que se entra. Antes, comparar tiempos de cuadro, memoria y latencia en escritorio y móvil (`docs/PHASER.md`).
- [ ] **Etapa 3 de Phaser** (luz y niebla dentro de Phaser): no empezada; espera a que Patrick revise la paridad de las etapas 1 y 2.
- [ ] Phaser: gestos en teléfonos reales y memoria sin medir; una pelea entera con Phaser activo sin jugar; por encima de 2560 × 1440 píxeles reales se ve algo menos nítido que Canvas.
- [ ] Confirmar con la DM los textos: «¡Combate!», «Se acerca», «¡Victoria!» y «Derrota».

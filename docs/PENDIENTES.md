# Pendientes para una experiencia de rol completa

Lista de revisión. Primero lo que necesita una decisión del grupo (reglas y lore), luego lo que falta construir.

## Godot 2.5D · 22 de diciembre de 2026

**Decidido por Patrick (25/12/2026).** Godot va primero siempre: es el cliente de los jugadores. La web queda solo para los DM. Personajes y NPC van todos en 3D y no se hacen más chibis. El arte de entidades y enemigos está por decidir. Al explorar quiere cámara en tercera persona, y en pelea isométrica desde arriba. Los mapas se remodelan con piezas hechas en Blender o Blockbench.

- [x] Cámara (25/12): tercera persona al explorar e isométrica desde arriba en pelea, con paso de una a otra. Encuadra la charla, las visitas, las siete escenas de la Llegada y a todos los que pelean. Se anda suelto y la mesa valida las casillas. Falta que Patrick la pruebe con el ratón: las pruebas automáticas no lo tocan.
- [ ] Mando (joystick) para andar y girar la cámara.
- [x] Mapas con piezas 3D en los niveles 0 y 4 (25/12). Sesenta y cuatro muebles, puertas y contenedores editables en Blockbench (`arte3d/Ver muebles.bat`), y suelos, paredes y techos como imágenes que se repintan en cualquier programa. El sello y la bandera de la Alianza son de una sola pieza. En la plaza, con la gráfica de la laptop en ahorro, 48 cuadros por segundo donde antes había entre 57 y 60; en el Nivel 4, cerca de 100.
- [ ] Piezas 3D de los demás niveles, cuando Patrick dé el visto bueno a esta muestra. Siguen con el dibujo de la web: rocola, neón colgante, gabinete del diner, letrero EXIT, escombros, charco, tubería, escalera, valla, cono, furgoneta, faro, pabellón, forja, banco de trabajo, guirnalda, espíritu animal, mesa de investigación, anomalía, carpa médica y dron. También las paredes con neón, el pasto, la tierra, el agua, la rejilla y el vacío.
- [ ] La oficina de la caída, al empezar la Llegada, sigue siendo un dibujo plano visto desde arriba.
- [ ] El sello de la Alianza no se puede pisar y tapa la vista por regla (`src/tiles.js`), aunque ahora mide un palmo. En Godot ya no tapa la luz ni la cámara. ¿Se podrá subir?
- [ ] Cerrar la web a los jugadores. Solo cuando Godot cubra la lista que sigue: antes se quedarían sin poder crear su personaje.
- [x] En Godot ya se narra, se tira lo que pide el DM, se abren cajas, se juega a las gachas y se compra (25/12). Los dados ruedan en 3D hasta el número del servidor. Las tiendas venden también en diagonal. Probado con la mesa de demostración en Windows, con el DM contestando desde fuera.
- [x] En Godot ya se crea el personaje, se reparten puntos, se eligen habilidades, se equipa, se fabrica y se come la manzana (25/12). La creación sale sola al entrar y también sin nivel asignado. Probado con una ficha nueva de la mesa de demostración, con y sin movimiento reducido.
- [x] La pelea entera en Godot, sin F2 (26/12): ir, atacar, habilidades con reparto, cantidades y casillas, esquiva, huir, ronda declarada, registro y botín. Visto en la mesa de demostración: pelea táctica con Pudercerdos y con Papa Jhons, botín, y duelo pedido a otro jugador. Con prueba automática pero sin ver en una partida: reparto, cantidades, casillas de invocación, ronda declarada, derrota y «fuera de combate».
- [x] Gente y ataques en Godot (26/12). N enseña a quien se conoce y quién acompaña. En la charla se le escribe otra cosa al DM, se pide compañía (rueda el D20), se contrata, se despide y se pide atacar. A otro jugador se le pide desde Tab. Visto en la mesa de demostración con el DM contestando desde fuera.
- [ ] Llevar a Godot lo último que un jugador solo puede hacer en la web: elegir apariencia. Los chibis se descontinúan: saldrá del cuerpo base y de la ropa por piezas del punto siguiente.
- [x] **Cuerpo y ropa separados (26/12).** Lo pidió Patrick para todos los personajes 3D. Los nueve que hay son ya un cuerpo base (lo suyo más un maniquí liso, sin detalle anatómico e igual para todos) y su ropa por prendas: 57 objetos Comunes, sin efecto y con icono (`lore/ropa.json`). Con su ropa de origen cada quien se dibuja punto por punto como estaba aprobado. Lo que se equipa con figura ocupa su casilla y quita de ahí la prenda de origen. Las prendas pasan de un personaje a otro. Visto dentro del juego con la mesa de demostración: el DM da la prenda, se equipa desde la mochila, se ve puesta y se quita desde la ficha. Guía en `arte3d/LEEME.md`.
- [ ] Ropa: supuestos que Patrick no ha confirmado.
  - «Igual para todos» se entendió como el mismo maniquí, hecho a la medida del esqueleto de cada quien y del color de su piel. El brazo derecho de Vincere es de metal.
  - Casillas elegidas: gorros y adornos del pelo en casco, lentes en cara, chaquetas, abrigos y vestidos en armadura, mochilas en capa, pantalones, faldas y medias en piernas, cadenas, bufanda y aretes en talismán, y las cadenas de la cola de Hoshika en especial.
  - Una prenda junta lo que va con ella: la falda de Shiro Lin lleva sus calcetas, la de Sakury sus correas y el abrigo de Sebastián su camisa y su corbata.
  - Tope de vértices: 6000 con la ropa de origen, como antes, y 7200 contando el cuerpo base que esa ropa tapa.
  - A cinco modelos aprobados se les añadió lo que antes no hacía falta: el tramo de media o de pierna que va dentro de la bota (Alice, Hoshika, Sakury y Shiro Lin), el pelo de Dranx bajo la capucha, la coronilla de Shiro Lin bajo la gorra y el antebrazo de metal de Vincere. Con su ropa no se ve.
- [ ] Ropa: el atuendo de origen no está en la ficha de nadie y no se puede quitar. Solo cede cuando otra cosa ocupa su casilla. Quitárselo, elegirlo y ver esas casillas como ocupadas va con la apariencia en Godot.
- [ ] Ropa de otro personaje: lo que aún no queda bien.
  - Se ajusta a los huesos pero no cambia de talla. En alguien más alto una manga queda corta, y bajo una prenda ceñida puede asomar el cuerpo (las calcetas de Shiro Lin en otra pierna).
  - El pelo no se esconde bajo un gorro ajeno: la capucha de Dranx deja pasar el pelo de Caldemora.
  - En la cabeza de tiburón de Brando los lentes no se ven.
  - La piel de una prenda no pasa a otro, ni se queda si su dueño se la cambia: Brando sin su abrigo enseña el torso liso del cuerpo base. Las medias de Hoshika están pintadas en su pierna y se van con su falda.
- [ ] Ropa: la mochila de la web del DM no se ha mirado en un navegador con los iconos nuevos. La mesa sí los sirve.
- [x] **Entrega de GPT (26/12): objetos e inventario.** De `Ariadna-Entrega-3D-v3.zip`, que tiene Patrick, ya están en el juego los 64 objetos que sueltan las criaturas del Nivel 6 (ids 90 a 153 de `lore/maple.json`) y los 121 modelos de inventario. En la mochila de Godot se gira cualquier objeto con modelo (`media/items/3d/<id>.glb`): son 130, todos los del catálogo y 19 de los especiales. El icono de los 64 nuevos es una foto de su modelo, porque el arte recortado de las cartas no venía en la entrega. El botín de las criaturas 1001 a 1016 ya entrega sus objetos: se corrigieron 21 nombres que no casaban. Visto en la mesa de demostración: los iconos en la mochila y la Gabardina de Don Cannoli girando con sus datos.
- [ ] Objetos del Nivel 6: lo que falta.
  - Con mecánica propia hay cinco, los que su carta deja claros y el motor ya sabía hacer (`src/objetos.js`): la Lanza de Chizanida llega a 2 casillas y deja «Empizado», el Casco de Chizanida Pesado atrapa con «Quesaraña» a quien golpea, el Espresso Shooter dispara a 18 casillas y gasta granos de su paquete de 50, y la Cannoli-Nator da 1d10 golpes a 20 casillas. Los demás dan sus bonos y lo que restauran. Lo que queda lo aplica el DM leyendo la carta, y un consumible sin números lo avisa al usarlo.
  - Por programar, con dado o tabla: Rebanada de Chizanida (92) y Caja de Donas del Tío Sam (119).
  - Por programar, habilidades de equipo: Guantes de Sirebux Matcha (106), Anillo del Confitero Donus (120), las dos hombreras de Don Decibel y su conjunto (124 y 125), Gabardina de Don Cannoli (153), Escudo Pie (117), Hombrera Croissant (108, falta la provocación en el motor), Sombrero de Don Cannoli (152), Anillo del Coffe-Kraken (143, faltan sus dos cafés como objetos), Capa y Botas de Hidra Chizanida (101 y 100, el motor no distingue una patada), Mostacho de Papa Jhons (131) y Sombrero de Copa de Don Codo (140, descuento al comprar y domesticar).
  - Por programar, fuera de pelea: Báculo y Pechera de Confitero (113 y 114, producir alimentos), Disco de Vinilo y Tocadiscos (123 y 127, música) y Kit de Repostería (148, 30 cannolis al día; falta el objeto Cannoli).
  - Paquetes que se abren: de Rellenos (115), de Ingredientes Premium de Papa Jhons (130) y Coffe Deluxe (142). Falta como objetos lo que llevan dentro.
  - Libros: los 14 de habilidad no tienen la ficha de lo que enseñan, hay dos aleatorios (121 y 139), dos de clase (134 y 146) y uno con requisitos (147). El juego no tiene clases.
  - Las cartas las transcribió GPT. Desde aquí se cotejaron con la carta original 5 de las 64 (lanza, granos, Espresso Shooter, Cannoli-Nator y gabardina) y coinciden.
  - Botín que sigue sin objeto: «Cafetera deluxe Marca Sirebux» y las monedas de cobre, plata y oro.
  - Los contenedores sacan su premio del catálogo por categoría y rareza, así que ahora también pueden dar estos objetos. Está en «Para la junta con Diana».
  - Los modelos de GPT no tienen original editable en el repositorio. Sus 178 `.bbmodel` (34 MB) y sus convertidores se quedaron en el ZIP: piden numpy y Pillow, que no están en la laptop. Para editarlos habría que pasar el convertidor a Node, como el de los muebles.
  - Una partida guardada antes del 16/12 en la que un DM hubiera creado objetos propios podría tenerlos con ids del 90 en adelante: taparían a los nuevos y heredarían su mecánica. Las mesas de prueba de ahora son posteriores.
  - Sin ver: la mochila de la web del DM en un navegador con estos iconos.
- [x] **Entrega de GPT: equipables en el cuerpo (26/12).** Los 23 equipables de la entrega se ven puestos en los nueve personajes: 44 piezas rígidas en `media/items/3d/equipo` y, en `lore/equipo3d.json`, dónde va cada una en cada cuerpo (hueso, tamaño y sitio; anillos y hombreras por casilla, armas por mano). La mesa publica en `viste` lo que cada quien lleva con figura y en qué casilla (`153@armadura`, `120@anillo3`, `97@mano1`). Godot lo cose a la malla del personaje en un tramo aparte (`rigidas` en `godot/Personaje3D.gd`) o lo pone en la mano (`sujetar` en `godot/Objeto3D.gd`), así que ya se ve también lo que llevan los demás en las manos. Probado con hojas de fotos de los nueve cuerpos (`arte3d/taller/probador.gd`), con `test/ropa-3d.gd` y dentro del juego con dos clientes.
  - Son piezas rígidas pegadas a un hueso, no tela que se doble. La gabardina y el vestido van sobre un forro del color de su tela (los trozos del cuerpo base pintados) y no sobre la camisa de cada quien, como en las vistas de GPT: aquí la prenda de `armadura` de cada modelo es una sola, y partirla en capa de fuera y de dentro pediría rehacer los nueve modelos.
  - `quita` y `forra` de la tabla se pusieron mirando las fotos: el vestido (114) retira también pantalón, cinturón, colgantes, capa y hombreras de origen, y la gabardina (153) colgantes, capa y hombreras.
  - Un cuerpo que no está en la tabla (los 16 NPC que faltan, cualquier modelo nuevo) no enseña estos objetos y se queda con su ropa. Sus filas las sacó GPT con un guion de Blender que no está en el repositorio: para un cuerpo nuevo hay que escribirlas o medirlas.
  - Las dos hombreras de Don Decibel se dibujan cada una en su brazo, esté en la casilla que esté. Si el juego debe impedir ponerlas al revés está en «Para la junta con Diana».
  - De las siete reglas de convivencia de GPT falta la que separa 2 cm el escudo cuando hay guantes. Los dos proyectiles sueltos (grano y cannoli) no se usan: servirían para animar el disparo.
  - Los Tenis Aquí No Pasó Nada son lo único equipable que no se ve puesto.
  - Con todo puesto un personaje pasa de unas 9 000 caras a unas 28 000. Con uno así en pantalla los cuadros por segundo no cambiaron en la laptop de Patrick. Sin medir con muchos jugadores equipados a la vez.
  - Sin ver dentro del juego: una pelea con las armas nuevas (el golpe usa el movimiento de siempre y en el probador se ve bien) y la creación o el retrato con equipo puesto.
- [ ] **Entrega de GPT: mapas.** Tres planos ampliados con 19 estructuras y 24 superficies: el campamento del Lobby pasa de 47 × 47 a 77 × 77 casillas, el Nivel 4 de 144 × 96 a 256 × 192 y el Nivel 6 de 126 × 51 a 210 × 90. Patrick pidió integrarlos con animaciones de ambiente y pruebas dentro del juego. Hasta dónde llega la zona segura del campamento es de Diana.
- [x] Un solo escenario en el cliente. Llegada por el mapa de Node, F2, cámara 3D, zoom, puertas, actores, combate y diario. DM en navegador.
- [x] Prueba táctica con dos Pudercerdos. Los 112 centros de casilla volvieron a su coordenada al proyectarlos con el panel abierto.
- [ ] Recorrer las puertas de los niveles 4 y 6 en ambos sentidos en pantalla. Revisar dobles hojas, paredes interpuestas, portales, agujeros y todos los jefes.
- [ ] Validar F9, omisión por ratón y teclado, mezcla de eventos, opciones simultáneas y esquiva con dos personas. Comprobar cámara al borde del mapa y en peleas extensas.
- [x] Medido por Patrick (22/12) en su laptop con RTX 2050: 60 FPS fijos explorando y en pelea, 1080p incluido. Falta gráfica integrada y Android.
- [x] Sin Chromium (22/12). Godot entra en una mesa por `/api` y `/live` (`godot/Mesa.gd`), viste a cada personaje con `godot/Ropa.gd` y lee piezas y sonidos horneados en `media/godot` (`node godot/hornear.mjs`). La Llegada sigue abriendo su servidor de prueba en Node, que ya no usa navegador. F2 abre la mesa web en el navegador del equipo.
- [x] Pelea visible (22/12): golpes, daño, críticos, esquivas, curas, defensas, caídas y proyectiles con el color de cada familia (`godot/Golpes.gd`, a partir de `fx` de Node). Clic en diagonal revisado con una pelea real: la casilla tocada fue la que Node confirmó.
- [x] Interfaz y shaders (22/12): fuentes libres, teclas, ficha con barras, panel con transición, avisos en pantalla, paredes con el arte de la web, destello de golpe, contorno, niebla, viñeta y parpadeo de fluorescentes. La ficha baja a una franja en pelea para no tapar a los jefes. Un NPC sin aspecto propio usa el aspecto de partida del juego de piezas.
- [x] Entrar con Discord desde Godot (22/12). Menú → «Vincular Godot» en la web da un código de un solo uso de dos minutos (`/api` kind `enlace`, uno por cuenta). Godot lo canjea en `POST /godot/enlace` por su propia sesión de 12 horas ligada a la misma cuenta de Discord (`src/enlace.js`, `godot/Entrada.gd`). Se guarda solo la huella del código; tras 30 canjes fallidos en 10 minutos el canje se cierra para todos un rato. Probado con Godot 4.5 en Linux contra la demo: Vincere entra con el código y camina. Falta: probarlo con Discord real y HTTPS desde otro equipo, y la pantalla de entrada vista en Windows. En la mesa privada (`npm run privada`) no aplica.
- [x] Unidos en `desarrollo` los PR #24 a #44 (22/12) y medidos juntos en la laptop de Patrick (RTX 2050, Windows): 60 FPS en el tutorial, la mesa compartida y la pelea, 1080p incluido. De ahí salió el arreglo de `localhost` en `godot/Mesa.gd`.
- [x] En pelea, la franja de la ficha en Godot muestra los PV, PMA y PE del combate (24/12).
- [x] Objetos 3D en Godot (25/12). En la mochila se giran las dos espadas, las dos pistolagrapadoras, el escudo, los libros de Habilidad, Clases y Magia Básica y la tableta del Bestiario. Las armas y el escudo se ven en las manos de quien juega. Probado el anclaje en nueve personajes durante reposo, marcha, carrera y golpe.
- [x] Micelunara y caja de cartón (25/12). Hoja curva con micelio luminoso en las dos caras. F9 detiene el cambio de color. En el mapa, solo `caja-carton` usa las mallas cerrada y abierta. En La ronda la caja se desvanece al levantar la tapa, como antes.
- [ ] Revisar con Patrick las capturas junto a las botas antes de ampliar el catálogo. Queda por comprobar visualmente el ajuste con cada cuerpo en movimiento. Las armaduras quedan pendientes.
- [x] Personajes 3D (24 y 25/12). Alice, Brando, Dranx, Shiro Lin, Vincere, Sakury, Hoshika, Sebastián y Caldemora, aprobados por Patrick. Caminan, corren, pegan, caen y reaccionan a los golpes en la mesa compartida y en la misión. Guía en `arte3d/LEEME.md`.
- [ ] Personajes 3D: faltan 16 NPC (Akari, Aphrodi, Astrid, Ciel, Edwin, Jojaro, Kaien Arashi, Kairo, Kanaria, Lucerian, Lycoris, Noire, Orion, Raegar, Thorgar y Ulfar) y 8 fichas (Blue the Star, Kitzuri Devil, Maple, Mirec, Richard, tapsy, Wallers Paco Armando Paredez Ikaza y Yanj). Los 16 NPC ya tienen lámina de cuatro ángulos (26/12). Están hechas en Gemini a partir de su ficha y el estilo tiñe de morado parte de la ropa: los colores buenos son los de `media/npcs`. Nacen con cuerpo y ropa separados. De las 8 fichas falta su lámina. Medir con 21 personajes a la vez y en gráfica integrada. Mientras tanto conviven con las criaturas en 2D.
- [x] Caldemora y el poste (25/12). NPC nueva de 1,75 m, con lo que pidió Patrick: ropa gris mate (la lámina la trae morada), pecho y cadera con forma, y su gesto con el poste. Entra sola, una vez, en las mesas que ya existían (`alta` en `lore/npcs.json`). Su evento va de principio a fin en Godot: llega andando con la cámara encima, choca, cambia de tema y regala los Tenis Aquí No Pasó Nada.
- [x] Charla en Godot (25/12). La cámara se acerca, los dos se miran y lo que hace el NPC va en cursiva. Sirve para todos los NPC.
- [ ] Un NPC que el jugador no conoce, puesto por el DM en un mapa, se ve en Godot con la figura 2D genérica. Quien llega de visita sí se ve en 3D. Con todos en 3D, ¿se les ve siempre como son, sin decir su nombre?
- [ ] Personajes 3D: quien mira desde fuera una pelea ajena puede ver a un peleador hacer su gesto de descanso. El servidor no dice a los demás quién está peleando.
- [ ] Un movimiento de «lanzar magia» para los personajes 3D. Hoy pegan igual de cerca que de lejos.
- [ ] La niebla y el parpadeo nuevos no se han visto en una GPU integrada. Comprobar con F3 que siguen en 60 FPS.

## Documentos de Diana · 25 de diciembre de 2026

Diana compartió con Patrick su carpeta de dirección. Es privada y trae secretos de la historia: aquí solo se anota qué le falta al juego, sin copiarla ni enlazarla. Hay que releer cada documento antes de programar lo suyo.

- [ ] **Siete razas reescritas.** Los bonos por nivel ya coinciden, así que solo cambian habilidades. Ningún personaje actual las usa (Akari, NPC, es Neko). Tora también está terminada y ya es igual en el juego. A Ryūzoku le siguen faltando las suyas. Cada raza se cambia en `src/razas/a.js`, con su prueba en `test/razas.test.js`, y al acabar se corren `npm run efectos` y `npm run razas`.

| Raza | Qué cambia |
| --- | --- |
| [ ] Neko's | Instinto del primer encuentro, Zarpazo felino y Postura de la Bestia |
| [ ] Hebi | Las cuatro: Maestría del Veneno, Muda de Piel, Constricción Espiritual y Serpientes de Veneno |
| [ ] Mamútida | Las cuatro: Cuerpo Titánico, Impacto Colosal, Pisotón Titánico y Embestida Titánica |
| [ ] Gekkō Penguin | Las cuatro: Bendición lunar, Sello de Congelación Lunar, Pingüinos Imperiales y Escudo de los Pingüinos Reales |
| [ ] Uma | Rueda del Corazón, Last Spurt (nueva), Patada del Trueno y la tacleada |
| [ ] Kōmori | Las cuatro: Ecolocalización Activa, Ecos Resonantes, Chirrido de Alarido Sónico y Corte Oscuro Alado |
| [ ] Inu | Territorio de Guardia, Mordida del Can Espectral y Ladrido Intimidatorio. Olfato del Rastreador queda igual |

- [x] **Nivel 0** (25/12). Su regla sobre las caídas está en `lore/caidas.json`. Lo que puede haber dentro de las cajas, los agujeros, las puertas al 4 y al 6 y el campamento ya estaban.
- [x] **Virutas** (25/12). Cuántas veces golpean, a quién atacan, qué hace la bandada, sus otros colores y quién puede domesticarlas. Guía en `docs/MUNDO-VIVO.md`.
- [ ] **Entidades y fauna.** Al derrotarlas no dejan lo mismo unas que otras. Hoy todas dejan botín y desaparecen.

## Mundo vivo · 22 de diciembre de 2026

Guía en [Mundo vivo](MUNDO-VIVO.md) y [contrato con los clientes](CONTRATO-MUNDO.md). Un PR por fase.

- [x] Fase 1. Director de eventos: ritmo por jugador, eventos como datos en `lore/eventos.json`, alcances, enfriamientos, exclusiones, persistencia, cancelación, semilla y dirección del DM por `/api`. Con dos eventos de muestra, pasos y apagón.
- [x] Fase 2. Los diez primeros eventos, con sus efectos nuevos: puerta temporal, patrulla que anda y conversa, migración de Virutas y sala alterada. Vistos en la web real sin tocarla.
- [x] Fase 3. Ecología de Virutas: ocho estados por bandada, zona propia, confianza con cada jugador que se guarda, reacción a sonidos y peleas, y movimiento por turnos lejos de la gente. Vista en la web real sin tocarla. Arregla el temblor ante las cajas y las rezagadas que se quedaban tras una pared.
- [ ] Godot distingue Virutas en reposo y huida. Revisar curiosidad, seguimiento y migración en partida.
- [x] Fase 4. Tablón de expediciones: siete tipos de encargo, diez plantillas en `lore/expediciones.json`, encargos escritos por un DM, avance y plazo que se guardan, grupos con cupo y una sola paga por persona. Visto en la web real sin tocarla, del tablón al cobro.
- [x] Godot compartido. E ofrece las decisiones ante un objeto del mundo. J abre el diario.
- [x] Diario en web y Godot con avance, rumbo, plazo, aceptación y cobro junto al tablón.
- [x] Fase 5. Contrato de comunicación con los diez casos pedidos. Los ejemplos JSON salen de una mesa real (`npm run contrato`) y una prueba falla si el servidor deja de mandar esa forma o si a un jugador le llega algo secreto o bajo la niebla. Al final del contrato está lo que le falta a cada cliente.
- [x] Director web con pausa, lanzamiento y cancelación. Publicación de recuperaciones y validación de encargos. El historial distingue al mundo del DM.
- [x] Un personaje dentro de un evento (25/12): efecto `visita` y regalo de una sola vez en el diálogo («Le da un objeto»). Otra visita se escribe sin tocar código. «Caldemora y el poste» es el evento número once.
- [ ] Siete sonidos sintetizados, con el golpe del poste. Falta comprobar la mezcla en equipo real y el balance estéreo de Godot.
- [x] Cámara en los avisos compartidos y abandono desde el diario en Godot (22/12).
- [ ] Edición de más tipos de encargo para DM.
- [x] El historial de `mundo_eventos` y `mundo_vividos` ya no crece sin límite (22/12, `podar` en `src/mundo/mundo.js`). Lo terminado y lo vivido se guarda 30 días. Lo vivido más viejo queda resumido en `mundo_vividos_cuenta` (cuántas veces y la última), así el máximo y la novedad de cada evento siguen contando igual. Nunca se borra lo activo ni lo que un encargo en curso aún puede contar. Patrick confirmó los 30 días (22/12).
- [ ] Probar en teléfono real y en el servidor real.

## Ariadna Core · 18 de diciembre de 2026

- [x] Fase 0. Auditar las dependencias y probar cinco cortes de partida en memoria. Ver [Ariadna Core](ARIADNA-CORE.md).
- [x] Fase 1 (22/12). `evaluate` y `engine` aceptan una fuente de dados por evaluación o por pelea; sin ella todo sigue con `crypto.randomInt`. Dos mesas con la misma fórmula compilada no se roban tiradas (`test/formula-azar.test.js`, «Core fase 1» en `test/razas.test.js`).
- [x] Conflictos de revisión simulados (22/12, `test/conflictos.test.js`). Un cambio de mapa ajeno repite la jugada entera y cobra los PM una vez. Un cambio de ficha durante el reparto conserva el cambio y premia una vez. Fallaba un caso: si la pelea no llegaba a apuntar una ficha ya premiada (conflicto o caída entre los dos guardados), volver a cerrar la premiaba otra vez. Ahora la ficha lleva la marca `cierres` y no se repite.
- [ ] Riesgo que queda: una jugada en el mapa guarda primero el mapa y luego la pelea. Si la pelea falla en medio (otro proceso escribiendo peleas o una caída del servidor), el paso queda en el mapa sin cobrar PM. Con un solo proceso no pasa, porque `fightAdmin` hace las jugadas de una en una. Hace falta un guardado conjunto (transacción) antes de usar varios procesos.
- [ ] Fase 2. Pasar la fuente al azar directo del motor (`crypto.randomInt` directo en `comun.js`, `recibir.js`, `turnos.js` y `usar.js` de `src/motor/`), al reloj y a los identificadores, y localizar la primera divergencia entre dos ejecuciones.

## Jefes · 18 de diciembre de 2026

- [x] Barra superior con grado, título, estela de daño y pasos graves. Papa Jhons usa un arreglo chiptune de «Funiculì, Funiculà» (Luigi Denza, 1880) salvo que dirección asigne una pista de jefe.
- [ ] Confirmar con Diana las letras visuales propuestas a partir de la clasificación del bestiario. S extrema, A alta, B considerable, C moderada, D baja y E inofensivo. Las categorías desconocidas muestran «?». No afectan las reglas de combate.

## Revisión del 18 de diciembre de 2026

Corregido en la revisión de código (ver `test/correcciones.test.js`). Queda sin tocar:
- [ ] Decidir: una ficha oculta por el DM ocupa su casilla y el jugador recibe «Esa casilla está ocupada», lo que delata que hay algo. ¿Debe dejarle pasar o seguir bloqueando?
- [x] Pincel, niebla, rótulos y puertas del constructor avisan solo a quien mira ese nivel (22/12, `src/api/mapa.js`).
- [ ] Optimizar: el cliente pinta y prepara todas las fichas del nivel, también las que quedan fuera de la pantalla (`tokenViews` en `public/stage.js`).
- [ ] Optimizar: `tacticalFlow` vuelve a calcular el plan del enemigo que `advance` ya dejó en `S.plan`. Sin tocar (22/12): entre los dos, `settle` puede resolver golpes y cambiar el tablero, así que reutilizar el plan pide marcar cuándo se calculó, dentro del motor.
- [ ] Menores: `dialogos.js` responde con un error interno si llega un índice que no es número; una invocación sin ataque básico deja un error en el registro.

## Interfaz · 17 de diciembre de 2026

- [x] Inicio con arte local, mochila en lista o mosaico, interacción contextual y barras animadas con sonido opcional. El jugador ve el efecto del fluorescente y el DM conserva su marcador.
- [ ] Validar en teléfono físico el volumen de los tres tonos frente al ambiente y el manejo táctil de la mochila.

## Laboratorio de razas · 17 de diciembre de 2026

- [x] Cripta con 16 faroles y laboratorios independientes. Accesos privados por perfil, con Dranx como único jugador en la campaña nueva.
- [ ] Comprobar menú, cambio de lado y luces de la cripta en teléfono, y sesiones con HTTPS y WebSocket tras el proxy.
- [x] 400 peleas en niveles 1 y 20, sin errores ni avisos. Ensayos por separado de las 194 cartas. Solo se marca una raza en verde cuando todas sus habilidades muestran efecto y no queda ninguna nota o variante pendiente en el ensayo.
- [ ] Ver con Diana las 14 cartas sin efecto aislado y las 17 parciales que desglosa `/dev/razas`. La única activa sin efecto automático demostrado es Invocación de Pesadillas de Phantasma. Ryūzoku aún no tiene cartas.
- [x] Radio corporal cuadrado según la distancia de ocho direcciones del tablero. Desde el 22/12 (Patrick): jefes de 3 × 3, semijefes de 1,5 × 1,5 y solo el rango S (Coffe-Kraken) conserva 9 × 9. Si una ficha antigua no cabe al iniciar una pelea, el DM debe recolocarla. Las peleas guardadas no se migran.
- [ ] Revisar en teléfono real el pad de ocho direcciones, el encuadre de los jefes en Canvas y Phaser y los giros al mantener pulsadas dos teclas.

## Camino a la 1.0

Propuesta del 16 de diciembre de 2026, tras jugar una sesión de prueba (móvil simulado y escritorio, Canvas). Patrick y Diana deciden qué entra.

**Fallos encontrados al jugar** (corregidos el 16 de diciembre de 2026)
- [x] A 0 PV fuera de pelea ya no se anda, ni se abren contenedores, ni se cruzan puertas, ni se habla con NPC, ni se tira en gachas; el mapa avisa de la tirada de supervivencia. **Supuesto por confirmar con Diana:** sí se puede escribir una acción al DM.
- [x] En móvil: gachas legibles, y los dados y sus avisos ya no tapan habilidades ni títulos.
- [x] La respuesta del DM se quita de la pantalla al abrirla o a los 30 segundos; sigue en el historial.

**Fallos encontrados al jugar el 17 de diciembre de 2026** (demo en navegador sin pantalla, con Phaser y Canvas; el balance de daños y habilidades queda como está por decisión de Patrick)
- [ ] Virutas: los NPC con raíz Bestia no las atraen. `rondar` (`src/virutas.js`) solo cuenta fichas con `kind === "player"`, y la regla de Patrick incluye a jugadores y NPC con raíz Bestia. Falta el dato: la ficha de un NPC no guarda raíz espiritual, y hay que definir de dónde sale su cupo.
- [x] Virutas: cuando otras cajas ocupan las casillas alrededor de una caja de cartón, las que danzan ante ella tiemblan de ida y vuelta en el mismo sitio.
- [x] Calles del campamento (pieza `s`, tablones): las juntas alternadas se leen como pared de ladrillo en Canvas y en Phaser, y no se nota que se puede caminar por ellas.
- [x] En pelea, el panel de vida y el aviso de turno pueden tapar a los enemigos: el Gorirā quedó debajo y no se le podía tocar. Mover la cámara o el panel.
- [x] El aviso pide «toca una casilla azul», pero en Phaser las casillas a las que se puede mover no se distinguen bien.
- [x] Laboratorio: su etiqueta tapa el título de la ventana de Pelea, y el retrato del personaje sale como un cubo.

Verificado en Chromium de escritorio y móvil emulado. El tablero se despeja con «Ver tablero» y también se puede atacar por nombre. Las rutas usan tablones continuos y el movimiento lleva contorno y punto celestes.
- [x] Laboratorio: las peleas viejas se acumulaban como pestañas «terminada». Ahora solo se lista la última terminada, hasta que empieza otra (22/12, `fightsFor` en `src/combat.js`).
- [x] Botín: lo mismo de varias criaturas va en una línea («Patas de Pudercerdo ×2»). El reparto sortea cada parte por separado, como cuando eran líneas distintas (22/12, `meter` en `src/motor/turnos.js`).
- [ ] Esc no cerró el menú en la prueba sin pantalla. Comprobar en un navegador real.

**Decisión de la junta del 16 de diciembre de 2026:** la partida actual sigue en Discord y Ariadna será su sucesor. Todos crearán su personaje desde cero: llegan como humanos, eligen su apariencia al terminar el tutorial y lo demás sale por dados y por la manzana racial. Las 12 fichas importadas se quedan como personajes para pruebas (`/dev/razas`).
- [x] Al entrar por primera vez en la web se abre la creación del personaje. Hasta terminarla, la mesa solo ofrece ir a crearlo y no se entra al mundo (22/12, `public/app.js` y `public/world.js`).
- [ ] Que el servidor también rechace jugar con una ficha por crear. Bloquearlo rompe 21 pruebas, la demo (Mira escribe una acción al precargarse) y una prueba de Godot que usan fichas nuevas sin crear: hay que adaptarlas antes. Godot ya tiene su pantalla de creación.
- [x] Humano básico hasta que el DM marca el fin del tutorial. Las fichas anteriores ya creadas conservan su acceso.
- [ ] Vincular el desbloqueo a la misión cuando esté definida.
- [ ] Quitar la partida de Discord de la demo cuando estorbe (Vincere y Dranx como fichas de ejemplo).

**Imprescindible**
- [ ] Probar en el servidor real: Docker, Discord, teléfonos y 21 personas a la vez.
- [ ] Permiso de Maple y Diana para el contenido del repositorio público, o hacerlo privado.
- [ ] Respuestas de Diana (siguiente apartado).
- [ ] Equilibrio: los enemigos hacen 1 a 4 de daño por golpe a personajes de unos 80 PV, y casi todos solo tienen el golpe básico.
- [ ] Tutorial con el lore para jugadores nuevos.
- [ ] Construir los niveles que se usen en el estreno y sus puertas de vuelta. Hechos el 17/12/2026: Nivel 4 (144 × 96, `lore/niveles/4.json`) y Nivel 6 (126 × 51, `lore/niveles/6.json`), cada uno con puerta de vuelta al Nivel 0. Las partidas que ya guardaron mapa de esos niveles siguen con el viejo hasta que el DM cargue el plano oficial. Faltan los demás niveles del estreno.
- [x] Objetos con efecto escrito que no se aplicaba (sección 2 bis).

- [ ] Comprobar volumen, fluidez a 60 FPS y controles de Godot en una laptop Windows con GPU real.

- [x] Godot reproduce siete escenas y el destello opcional de la caja. Recorrido completo en 140 acciones y 220 pruebas verdes.
- [ ] Verificar sonido físico y 60 fps en Windows. El ensayo detiene las pistas antes de salir.

- [x] Web integrada. Chromium reprodujo ocho guiones con omisión mantenida, sin excepciones y sin dejar la cámara ocupada. Falta comprobar paridad visual en móvil y con varios jugadores.

- [x] Conversación con Jojaro y presentación, mochila y atributos en Godot. 220 pruebas y recorrido en 140 acciones.
- [x] Lanzador del DM probado en Windows. `explorer.exe` no abría la dirección y se cambió por `rundll32`.
- [x] Revisión del 22/12 en la laptop de Patrick: moverse en combate tocando casillas azules, escenas en cada partida nueva, tamaño de los jefes, Papa Jhons y NPC invisibles, puertas del campamento y personaje congelado tras un error.
- [x] Visión total en pelea y en la Alianza, y círculo de luz solo al explorar (Patrick, 22/12). En un Lobby sin remodelar no hay campamento octagonal y se sigue viendo con círculo.
- [x] La charla de Godot muestra el retrato y la expresión de cada parte (22/12).
- [ ] Verificar comercio y opciones especiales de objetos por F2.

- [x] Puertas a 4 y 6 verificadas con Dranx. 222 pruebas verdes. Falta revisar todas las texturas de otros niveles y puertas de mapas personalizados.

- [x] Godot. Técnica contra Pudercerdos y rechazo de revisión repetida. Prueba local con 223 pruebas y misión de Dranx.
- [x] Mesa compartida en Godot (22/12): dos clientes a la vez, pasos y pelea en común, partida guardada y reconexión tras una caída del servidor. Probado en la laptop de Patrick con Vincere y Dranx.
- [ ] Mesa compartida: entrar con Discord desde otro equipo (el código ya existe, falta probarlo en el servidor real), misión de llegada dentro de ella, invocaciones dibujadas en Godot y prueba con más de dos clientes.
- [x] En la demo (`npm run dev`) Dranx no camina con `--prueba --mesa`. No es un fallo: empieza dentro de la pelea «Prueba: Pudercerdos» de `src/dev.js`, y en pelea no se camina con las teclas. La mesa compartida no la crea (24/12).
- [x] Teléfono (22/12): botones de 44 px, «Usar» y «Terminar turno» siempre a la vista en pelea y aviso de charla sin tapar la cruceta. Medido en un iPhone 13 simulado, vertical y horizontal. Falta un teléfono real.
- [ ] Ver en una partida todos los tipos de objetivo en Godot (reparto, cantidades, casillas de invocación) y una ronda declarada. Ya no dependen de F2, pero solo tienen prueba automática. Medir tiempos de fotograma en la laptop.

## Para la junta con Diana

- [ ] **Ropa de los personajes (26/12/2026).** Las 57 prendas que traían puestas los nueve personajes 3D ya son objetos. Patrick las pidió Comunes y sin efecto «por ahora». ¿Alguna debe dar algo o ser de otra rareza? ¿Se pueden regalar, vender o perder?
- [ ] **Caldemora (25/12/2026).** Idea de Patrick, ya en el juego. Falta lo que decide ella:
  - Su raza. Tiene orejas puntiagudas y una cola larga acabada en punta de flecha. Hoy no dice ninguna.
  - Dónde vive y qué hace en la historia. Hoy aparece por el Nivel 0, fuera del campamento.
  - Lo que dice y los textos del evento. Se cambian en Relaciones y en `lore/eventos.json`.
  - Los Tenis Aquí No Pasó Nada. Hoy: Raros, casilla de botas, 15 % más rápido al andar por el mapa y 10 % menos de PA por acción. Lo ahorrado se junta y devuelve 1 PA cada 10 gastados. No cambian los PM ni la Agilidad. ¿Están bien el nombre y los números? ¿Qué letra de rango les toca?
  - Los da una vez a cada jugador, y a quien ya los tiene no le vuelve a salir por casualidad. ¿Está bien?
- [ ] **Sus documentos de razas (25/12/2026).** Tres dudas de lectura:
  - Uma, Last Spurt: ¿+1 PA por cada 10 de Momentum o por cada punto?
  - Tora: ¿su Sangrado dura 3 o 4 turnos? El texto dice las dos cosas. Hoy son 4.
  - Inu: ¿cuánto daño hace por turno el Sangrado de su mordida? No lo dice.
- [ ] **Virutas y caídas (25/12/2026).** Ya van como en sus documentos. Lo que no daban se puso a criterio:
  - Fuerza de la bandada. Un personaje recién creado, con 70 PV, gana a una Viruta en unas 4 rondas. Tres lo tumban en unas 4 y las cinco en menos de 3. ¿Es lo que quiere? Con un golpe por turno en vez de cuatro ganaría a tres y perdería con cinco.
  - Los cuatro golpes van en una sola tirada: entran todos o ninguno. Si quien empezó cae o huye, se calman. Si el DM cierra la pelea, las que siguen en pie se dispersan.
  - Los 4 puntos por nivel: 2 de AGI, 1 de CON y 1 de FUE. De cada cien, 80 negras, 10 blancas y 10 ceniza.
  - A un objeto le dan vueltas de 1 a 3 minutos. Seguirlas de cerca resta 8 de confianza.
  - Domesticar pide 40 de confianza: unos 7 minutos tranquilo a su lado, que es también el tope de un día. Una por persona, pelea sola, y si cae descansa 10 minutos en vez de perderse.
  - Quinta tirada de supervivencia, donde tiene otro final: queda con 1 PV y conserva secuelas y objetos. Revisar en `lore/caidas.json` los textos, cuánto sale cada uno y a dónde lleva.
- [ ] **Mundo vivo (22/12/2026).** Todo se cambia en `lore/eventos.json`, sin tocar código:
  - Peligro de cada sector del Lobby, de 0 a 3. Hoy: Pasillos anómalos 3, Depósitos y Garaje interior 2, Campamento 0 y los demás 1. Los niveles 4 y 6 tienen 2, aunque aún no tienen eventos.
  - Ritmo. Hoy un jugador vive unos 10 acontecimientos por hora, con unos 5 minutos entre uno y otro. ¿Más o menos?
  - El apagón resta 2 casillas de vista mientras dura (de 60 a 110 segundos). ¿Debe afectar a la vista o ser solo ambiente?
  - Los textos de los diez primeros eventos, sobre todo lo que dice la radio, lo que se oye al descolgar el teléfono y lo que cuenta la patrulla.
  - La puerta anómala lleva al Nivel 4 o al 6, porque son los que tienen puerta abierta desde el Lobby. ¿Debe poder llevar a otros?
  - La mochila da de 2 a 9 de cobre, una vez al día por jugador. ¿Está bien, o mejor un objeto?
  - La patrulla son dos personas sin nombre vestidas de azul. ¿Uniforme, raza o personajes concretos?
  - Virutas (valores al principio de `src/ecologia.js`). ¿Deben recordar 60 puntos en contra tras una pelea, y dejar de rodear a quien tiene raíz Bestia si les hizo daño?
  - Las Virutas huyen del apagón y de la puerta temporal, van hacia la radio y no notan los sonidos que solo oye un jugador. ¿Encaja con lo que son?
  - ¿El Carisma debe influir también en la confianza? Hoy solo decide cuántas rodean a quien tiene raíz Bestia.
  - Tablón de expediciones (se cambia en `lore/expediciones.json`). ¿Existe en la historia? ¿Quién lo atiende? Hoy es una persona sin nombre, vestida de marrón, que se llama como el tablón.
  - Los textos y las pagas de los diez encargos: de 5 a 22 de cobre por persona. ¿Deben dar también experiencia, objetos o reputación con la Alianza?
  - Cuatro encargos al día por jugador y dos a la vez. ¿Más o menos? Si alguien abandona o falla uno, hoy no pierde nada.
  - ¿La Alianza paga por observar Virutas, o es un encargo de alguien en particular?
  - Tirada de los eventos que la piden: 1d20 + (característica − 10) / 2, el 1 falla y el 20 acierta siempre. Es la misma de convencer a un NPC.
- [ ] **Luz al explorar (25/12/2026).** Con la cámara detrás del personaje, lo que no se ha explorado se ve negro y la luz llega a unas 5 casillas (de 3 a 8 según SAB). ¿Se queda así, o al mirar de frente se debe ver más lejos?
- [ ] **Visión y tamaño (22/12/2026).** ¿En pelea se descubre también lo que hay detrás de las paredes (hoy, 20 casillas alrededor de cada jugador)? ¿Coffe-Kraken, único jefe de rango S, sigue en 9 × 9?
- [ ] **Supuesto (22/12/2026):** mientras alguien crea su personaje no entra al mundo ni escribe acciones al DM. ¿Debe poder escribirle al DM durante la creación?
- [ ] **Elegir raza (25/12/2026).** Al salir las cinco razas, quien juega solo ve la imagen y los bonos por nivel de cada una. ¿Debe ver también sus habilidades antes de elegir?
- [ ] ¿Debe variar la caída inicial según el origen del personaje? Revisar con Diana los textos de la llegada, patrulla, caramelo y recepción.

- [ ] Confirmar la equivalencia de Percepción con Sabiduría base. Mientras se decide, el radio automático es 3 + un punto por cada 5 de SAB, hasta 8 casillas. Una luz en la casilla añade 2. En bruma se garantizan 2 si no hay muros. El terreno ya explorado se conserva.

- [ ] Nivel 4 (supuestos del plano, `scripts/plano-nivel4.py`): el Campamento A es un puesto pequeño de la Alianza dentro de las Oficinas, como dicen los letreros de la imagen; la llegada desde el Lobby es un vestíbulo al oeste; las salas de impresión y el archivo son la guarida pensada para Don Codo, y los cubículos para Papeltrunco, Tintimpresor y Teléfaxoro. Alrededor del núcleo se añadieron planta este, despachos, planta sur, archivo muerto (casi a oscuras) y bodega de suministros. No hay NPC ni criaturas colocadas.
- [ ] Nivel 6: el diner «infinito» son cuatro diners iguales unidos por pasos, con neón rosa y cian de los 80, y una pared de cristal al este que no se cruza. Confirmar si debe repetirse más o llevar a otra parte.
- [x] Viruta y Papa Jhons con arte de Patrick. Prueba visual en Chromium con vista de escritorio y móvil, incluida la barra del jefe por encima de los ojos.
- [ ] Validar las siluetas provisionales de las 50 razas y las otras 25 criaturas. Revisar los sellos de habilidades contra las láminas originales del documento de razas.
- [ ] Confirmar la división de la esquiva en las secciones 3 y 5. Por ahora se conserva /10 frente a la alternativa /20.
- [ ] Precisar las habilidades por elemento de Ryūzoku y la forma y potencia de las Pesadillas antes de automatizarlas.

- [ ] Revisar las siluetas, los atuendos y colores iniciales de las razas y NPC. Las vistas son ejemplos artísticos. Ningún accesorio concede objetos ni bonificaciones.
- [ ] Personajes 3D: la estatura de los NPC no está escrita. Hoy Alice mide 1,40 m, Brando 1,95 m, Hoshika 1,60 m y Sebastián 1,85 m (Caldemora 1,75 m, dicho por Patrick). Confirmar esas cuatro y decir la de los otros 14: Akari (1,65 m) y Kaien Arashi (1,78 m) ya la traen en su hoja. Los jugadores usan la de su ficha.
- [ ] Personajes 3D: ¿Shiro Lin pelea con un arma en la mano? Su modelo va sin ninguna.

Lo que solo ella puede decidir. Cada punto dice cómo funciona hoy, así que nada bloquea el juego mientras tanto. Al decidirse, se cambia el código si hace falta y se borra de aquí.

**Combate**
- [ ] **Su nota sin aclarar:** «Además recuerda también los ítems de alma los dados». ¿El Dado de la Segunda Jugada repite una tirada fallida fuera de las ruletas? ¿Los dados son objetos vinculados al alma, que no se pierden ni se transfieren? No hay nada programado.
- [ ] **Esquiva:** hoy, una por pelea y solo ante un golpe que dejaría a 0 PV, enemigos incluidos. Usagi y Hebi esquivan siempre, y Neko's ante el primer ataque de cada enemigo. ¿Se quedan esas excepciones? ¿Hay otros casos?
- [ ] **Enemigos muy débiles:** las criaturas antiguas pegan de 1 a 4 a personajes de unos 80 PV, y 21 de las 27 del bestiario solo tienen el golpe básico. ¿Qué habilidades y qué daño deben tener?
- [ ] **A distancia** solo atacan Don Decibel y Don Cannoli. Contra los demás, el Escudo de Plástico y las Botas Excalibur no sirven.
- [ ] **Experiencia:** cada nivel da 3 puntos libres. ¿Cuánto crece la experiencia necesaria? Hoy siempre son 100.
- [ ] **A 0 PV fuera de pelea:** hoy solo se puede escribir al DM y tirar supervivencia.
- [ ] **Enemigos con PA de sobra:** los que mueve el juego hacen una sola acción por turno aunque les queden PA. ¿Deben gastar todos?
- [ ] **Zonas iguales encima:** si dos zonas del mismo tipo se pisan, el movimiento que quitan se suma. ¿Debe contar solo una?
- [ ] **Invocaciones:** se colocan a 2 casillas como mucho. Con crítico se doblan PV, defensas y daño, pero no las curas ni los escudos que dan.

**Bestiario nuevo** (16 fichas, ids 1001 a 1016)
- [ ] **Totales que no cuadran con su fórmula.** El juego calcula con la fórmula; la ficha impresa dice otra cosa (PV / maná / energía, juego → ficha): Chizanida Pesado 259 → 270 PV · Sirebux Matcha 252 → 231 PV · Sirebux Espresso 968 → 976 PV y 926 → 762 energía · Hidra Chizanida 1603/1260/1169 → 1449/1151.5/763 · Papa Jhons 8120/6244/6300 → 6412/5950/4774 · Don Codo 2268/3024/1641 → 1756/2754/1413 · Viruta 44 → 38 PV y 49 → 31 energía. ¿Cuál vale?
- [ ] **Precisión mágica:** las fichas usan INT + 0.25×SAB y el juego 0.5×INT + 0.5×SAB. La precisión física del Coffe-Kraken sale 25 y su ficha dice 10. Con Agilidad de 100 o más el juego da 6 PM y las fichas dicen 5.
- [ ] **Habilidades con número provisional:** las cinco de Don Decibel, el disparo de Don Cannoli (1d6, 6 casillas) y las invocaciones de Sirebux Espresso (2 Sirebux), Papa Jhons (3 Chizanidas) y Coffe-Kraken (3 Sirebux), cada 4 rondas. Las variantes fuertes las saca solo el DM a mano.
- [ ] **Faltan habilidades:** Teléfaxoro, las tres Chizanidas, Sirebux, Sirebux Matcha, los tres Confiteros, Don Cambio y Don Codo (copias de sí mismo y asistentes) describen ataques sin números. Hoy dan el golpe básico. Faltan también los tentáculos del Coffe-Kraken y la cocina de Papa Jhons.
- [ ] **Crecimiento por nivel:** se usa la mitad del rango de la ficha (+10 a +60 → 35), repartida en proporción a sus estadísticas. ¿O se tira cada nivel?
- [ ] **Coffe-Kraken:** inmune al Agua según las notas del DM, aunque el cuadro de inmunidades no lo dice. En Sirebux Matcha y Espresso y en Confitero Applepie algunas barras de amenaza no coinciden con su número; se usó el número.
- [ ] **Cantidades con varios dados:** las 5d4 rebanadas de la Hidra salen de 5 a 20 con la misma probabilidad cada una.
- [ ] **Equilibrio:** en peleas automáticas (sin equipo ni estrategia), 4 personajes de nivel 1 ganan siempre a las pequeñas y nunca a las de élite, semijefes y jefes. Con 6 de nivel 20 siguen sin poder tumbar a ningún semijefe ni jefe en 25 rondas. ¿Para qué nivel son?

**Libros**
- [ ] **Qué enseña cada uno:** solo el Libro de Magia Básica está definido. Al leer cualquier otro, se gasta y queda pendiente para que el DM registre la habilidad. Faltan las de los 14 libros de habilidad con nombre que sueltan las criaturas, y las de los dos libros de clase (Pizzero Desenfrenado y Cafeinomano).
- [ ] **Libros aleatorios** (Libro de Habilidad y Libro de Clases): ¿de qué lista sale lo que enseñan?
- [ ] **Libros del Nivel 6:** el de Habilidad Aleatoria sortea una habilidad, el de Clase Aleatoria sortea tres clases y deja elegir una, y la Invocación del Coffe-Kraken pide la clase Cafeinomano y Carisma 100. El juego no tiene clases: ¿entran en Ariadna, y con qué fichas?
- [ ] **Límite:** lo aprendido se equipa solo si hay hueco entre las 6 habilidades; si no, queda guardado en la ficha. Releer un libro ya aprendido no lo gasta.

**Objetos**
- [ ] **Pistolagrapadoras:** «alcance medio» son 4 casillas. El combo es solo Six y luego Seven, vale aunque las lleven dos personas y los 67 no cambian con críticos. Un 1 también gasta la grapa. Con las dos armas cuesta 2 PA y tumba a casi cualquier criatura de nivel bajo: ¿está bien así?
- [ ] **Espada de Micelunara:** los 5 golpes se cuentan por cada atacante. La infección dura toda la pelea e impide recuperar energía. El golpe que duerme no despierta; el siguiente sí.
- [ ] **Escudo de Plástico:** la carta da un 5 % de desvío y también un coste de 1 PA y 20 de energía. Hoy es automático y gratis, contra ataques a distancia de rareza Raro o menor (o sin rareza escrita).
- [ ] **Botas Excalibur:** se usan como respuesta a un ataque a distancia, guardando 1 PA. Quitan el 10 % del daño original más 10 % por casilla, sin defensa, y cuentan todos los golpes de ese ataque. Con un 1 se paga y se recibe el golpe.
- [ ] **Collar Heptaclípso:** el total se queda en 100, así que sale 100 un 34 % de las veces, y en el archivero el 100 es «Vacío». ¿Debe ser lo mejor? Hay que llevarlo puesto, solo vale para contenedores (no gachas ni botín de criaturas) y al acabarse sus 6 o 7 usos se queda sin efecto.
- [ ] **Carta del Tarot XVII:** cuesta 0 PA y no levanta a los caídos. En pelea, un 1 gasta el uso.
- [ ] **Caja de Galletas:** solo se usan en pelea. El tiburón tiene 1000 PV pero la carta no dice su ataque: muerde con el daño básico del nivel de su dueño (1 a 4 al principio). La verde alcanza 6 casillas y solo a aliados.
- [ ] **Brando** (galleta roja): hoy solo avisa y el DM decide qué hace. Para que pelee solo necesita estadísticas.

**Objetos del Nivel 6** (ids 90 a 153, transcritos por GPT de las cartas)
- [ ] **Hecho con supuestos:** «Quesaraña» deja inmóvil un turno, sin quitar el turno. La lanza y los cannolis hacen daño físico, porque su carta no dice el tipo. «En línea recta» se trata como alcance normal con línea de visión. La Cannoli-Nator no gasta munición y todos los cannolis de un disparo van al mismo objetivo: ¿gasta los del Kit de Repostería?
- [ ] **Hombreras:** cada una ocupa un hombro, el que esté libre. ¿La izquierda solo va a la izquierda? En el conjunto de Don Decibel el recuadro y el texto no dicen lo mismo: ¿a qué atributos llega el +10, y sube el bono de cada una o el total?
- [ ] **Hidra Chizanida:** en la capa, ¿la réplica sale una vez o una por cabeza (1d6)? En las botas, qué cuenta como patada y si el 50 % de «Papá Caliente» se aplica una sola vez.
- [ ] **Comida:** qué objetos cuentan como alimento para el Anillo del Confitero Donus y la Pechera de Confitero. En la Caja de Donas, cuánto dura «Impulso Dulce» en una pelea (la carta dice 10 minutos) y si el 1 deja Veneno o solo quita 20. Falta la ficha del Cannoli, y saber si las 24 horas del Kit cuentan desde que se obtiene.
- [ ] **Domesticar y comprar:** cuánto ayuda el Mostacho de Papa Jhons y si su inmunidad vale contra el propio Papa Jhons. En el Sombrero de Copa, si el 20 % se suma o se multiplica, y qué criaturas son «Maquinaria Anómala de Oficina».
- [ ] **Objetos de jefe:** en el Anillo del Coffe-Kraken, cuánto resisten el Espresso y el Frappé y si cada uno da una sola resistencia. En el Sombrero de Don Cannoli, si el contraataque cuesta, contra quién va y si «1000 %» es daño por diez. En la Gabardina, si los 3d4 se tiran una vez para las dos defensas.
- [ ] **Don Decibel:** el disco y el tocadiscos dicen «Nivel 1 - La Cafetería» y él está en el Nivel 6. No dicen a qué distancia se oye la música.
- [ ] **Botín:** varias cartas no dan probabilidad. «Cafetera deluxe Marca Sirebux» no tiene carta: ¿sale solo del Paquete Coffe Deluxe?
- [ ] **Contenedores:** su premio sale al azar del catálogo, por categoría y rareza. Ya salían así objetos que suelta una criatura (la Espada de Micelunara, las pistolagrapadoras). Con los del Nivel 6, una caja del Lobby puede dar la lanza o el sombrero de un jefe. ¿Está bien, o lo que suelta una criatura solo sale de ella?

**Razas**
- [ ] **Ryūzoku:** las habilidades de cada elemento, con costes y números.
- [ ] **Phantasma:** los números de cada etapa del terror, y la forma y el poder de la pesadilla.
- [ ] **Hamusuta:** empieza siendo adorable y no puede cambiar de personalidad durante una pelea.
- [ ] **Vampir:** las armas mezcladas se reparten por turnos entre los enemigos marcados, hasta 30 de cada tipo (10 Colosos). Un bono de «próximo ataque» solo potencia la primera. ¿1 PV = 1 de daño en el cañón? ¿La explosión del Coloso es de 30 o de 300?
- [ ] **Rakun:** en el almacén caben los objetos de tipo Material, Recurso o Herramienta que no se equipan.
- [ ] Los demás valores y supuestos: sección 1 («Razas, por confirmar»), y en la 2 bis las listas de supuestos y la tabla de razas.
- [ ] **Tenshi, Reforzamiento Pecaminoso:** quita PV máximos para siempre. Hoy nadie baja de 1 PV máximo. ¿Debe haber un límite más alto o hacer falta que el otro acepte?

**Pelea entre jugadores y personajes que acompañan**
- [ ] **Atacar a otro jugador o a un NPC:** se pide estando al lado y decide el DM; el otro jugador no se entera hasta que empieza. ¿Hace falta también que acepte? Se puede morir, salvo que el DM lo marque como duelo amistoso (quien cae queda a 1 PV). No hay botín ni robo, y los dos deben ser del mismo DM.
- [ ] **NPC atacado:** pasa a ser Hostil con quien lo atacó. Si cae, queda fuera de combate hasta que el DM lo recupere; no muere solo.
- [ ] **Convencer:** d20 + (Carisma − 10) / 2 contra 15. Aliado −5, Amistoso −2, Desconfiado +5; a un Hostil no se le puede pedir. Un 1 falla y un 20 lo logra siempre. Un intento por NPC y día. Acompaña los días que diga su ficha (1 por defecto).
- [ ] **Contratar:** 50 C por un día si el DM no cambia el precio. Ambas cosas están apagadas hasta que el DM las permita en cada NPC.
- [ ] **Cuántos:** un jugador consigue 1 por su cuenta; el DM puede darle hasta 3. Pelean solos, empiezan cada pelea con la vida completa y no reciben botín ni experiencia.
- [ ] **Estadísticas de cada NPC:** hoy todos son nivel 1 con 10 en todo; se cambian en Relaciones → «Combate y compañía».

**Mundo y gachas**
- [ ] Lobby, ruletas de loot, premios de gacha y Dado del Juego Absoluto (secciones 1 y 2).
- [ ] Permiso para tener el contenido del grupo en un repositorio público.

## 1. Decisiones de reglas (necesitan al grupo o a la DM)

Diana es la DM y quien decide las reglas.

- [x] **Esquiva (nota de Diana):** solo en casos muy específicos, como una situación de vida o muerte. El golpe tiene que dejar a 0 PV a quien lo recibe. En simulación, Vincere y Dranx contra dos Pudercerdos bajaron de unas 31 rondas a unas 2.
- [x] **Todo puede fallar (nota de Diana):** un 1 natural falla cualquier acción, también invocar, usar un consumible o lo que resuelve el DM. Se gastan los PA, el coste y el objeto.
- [x] **Invocación crítica (nota de Diana):** con un 20 natural sale el doble de fuerte: PV, defensas y daño, durante esa pelea. Los efectos de apoyo de una invocación (curar, dar escudo) no se doblan: por confirmar.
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
- [x] **Sakury es Ninfa**, confirmado por Patrick. Su ficha recibe la raza, los bonos y las habilidades sola (`razaConfirmada` en `lore/maple.json`).
- [x] **Razas confirmadas por Patrick:** Richard → Hamusuta, Mirec → Shika, tapsy → Vampir, Wallers → Wani, Yanj → Phantasma.
- [ ] **Raza de Maple:** tiene tirada 38 (Koizoku) pero su hoja dice Humano Alterado.
- [ ] **Rangos y evolución:** rango 6 y las tres rutas de evolución siguen sin reglas.
- [ ] **Clases** (máximo 3 por hoja): no tienen sistema.
- [x] **Creación de personaje** para jugadores nuevos, con las ruletas corregidas y mostradas solo en porcentajes.
- [ ] **Ruletas, por confirmar:** dentro de cada grupo los elementos son igual de probables; «Artillería» se cuenta como Alquimia; falta qué gana la raíz Invocación en cantidad de criaturas. Ninguna habilidad del catálogo usa todavía algunos elementos (Joyería, por ejemplo), así que esas raíces no se notan.
- [ ] **NPCs cargados (20):** sus descripciones son provisionales, escritas a partir de su arte; faltan su historia, su oficio, sus notas secretas y en qué nivel suelen estar (solo Kaien Arashi quedó en el Nivel 62 por el faro de su arte). Sin raza en su cartel: Astrid, Edwin, Kairo, Ciel, Orion, Sebastián, Ulfar, Hoshika, Thorgar y Akari.
- [ ] **Muerte:** tiradas de supervivencia hechas (5 intentos: 90, 80, 70, 60 y 50 en 1d100). Quien sobrevive queda con **10 PV, valor puesto a criterio de Patrick**; se cambia en Catálogo → Reglas («supervivencia»). Cada secuela concreta la decide el DM. La quinta puede tener otro final según el nivel (`lore/caidas.json`).
- [x] **Monedas:** la ficha y los costes de los contenedores muestran C, P, O, Pt, E y D (cada una vale 100 de la anterior; «12345» se ve «1 O · 23 P · 45 C»). Se siguen guardando en cobre y el DM las entrega en cobre.

## 2. Combate

- [x] Usar consumibles normales (curitas, pociones) durante la pelea: aparecen como acción «Usar …», recuperan PV, maná o energía de quien los usa y se descuentan de la ficha al cerrar la pelea. Cuestan 1 PA con anillo dimensional equipado y 2 sin él; cualquier DM lo cambia en Catálogo → Reglas («consumoPA»).
- [x] Las invocaciones se colocan en la casilla que elige quien las usa, y las torretas disparan desde su sitio.
- [x] **Sakury (18/12/2026).** Patrick confirmó que sus plantas siguen luchando si ella cae. En reposo miran al jefe, después al semijefe y después al enemigo con más PV máximos. Desempata la cercanía. Solo cuentan fichas visibles y en pie.
- [x] **Laboratorio (21/12).** Una prueba nueva en la cripta retira las fichas de combate anteriores, incluido Papa Jhons si sobrevivió. El resto de mapas conserva su comportamiento.
- [x] **Esteroides Vegetales (21/12).** Patrick confirmó una dosis por planta invocada. Una nueva, aunque sea de la misma especie, puede recibirla. Se conservan diez usos por combate, cinco turnos de efecto y el agotamiento posterior. La prueba del catálogo invoca una torreta real.
- [x] **Criterios visuales elegidos.** El casco de Esteroides se ve incluso con Agotamiento simultáneo. Daño final bajo 0–9 verde, medio 10–29 ámbar y alto desde 30 rojo. Velocidades de 12 y 8 casillas/s para guisante y col, con límite de 1250 ms. Sin cambios de daño, PV o alcance.
- [ ] **Arte de las otras ocho invocaciones.** Todavía salen con su inicial. Guía en `docs/CHIBI.md`, sección 14.
- [ ] Filas vanguardia / retaguardia (Maple las tenía en los datos pero las desactivó).
- [ ] Efectos de los niveles del mundo en la pelea (oscuridad, gravedad rara…).
- [ ] 21 de las 27 criaturas solo tienen el golpe básico: faltan sus habilidades.
- [ ] Faltan en el catálogo los objetos que sueltan las 16 criaturas nuevas (Patrick pasa las fichas). Mientras, se entregan solo con su nombre y rareza.
- [x] Resistencias, debilidades e inmunidades escritas con palabras y porcentaje: antes no hacían nada, también en 6 criaturas antiguas.
- [x] Mapa de exploración por nivel con niebla, y escena de combate animada.
- [x] Posiciones del mapa dentro de la pelea: movimiento por PM, alcance y paredes que tapan la vista.
- [ ] Cobertura parcial, y revisar el alcance de cada habilidad (las que no lo indican usan 1 o 6 casillas).
- [x] Mapas propios por nivel y muros que bloquean el paso y la visión: constructor de niveles por casillas con módulos y generador por tema; personajes del tamaño de una casilla y movimiento con WASD.
- [ ] Diseñar los demás niveles del mundo con el constructor o con un plano oficial como el del Lobby.
- [ ] NPCs que deambulen solos por el mapa (hoy el DM los coloca y los mueve).
- [x] A0 B0 octagonal, calle en cada punto cardinal, ocho recintos, almacén, sello y ruletas. Los jugadores compran junto al mostrador con saldo validado por el servidor.
- [x] Virutas en grupos de cinco en el Lobby remodelado. Ignoran a los jugadores comunes o buscan cobertura. Danzan ante cajas de cartón disponibles y giran junto a personas de raíz Bestia. Un paso cada cuatro segundos en niveles con jugadores, sin bloqueo ni pelea.
- [ ] Revisar con Diana los valores provisionales. Una Viruta por dos puntos de CAR efectivo, detección a diez casillas para Bestia y seis para cajas, prioridad de Bestia. Una bandada por sector. Revisar las funciones de los NPC salvo Brando y Raegar. Precios en cobre de agua 2, barrita 8, curitas 10, poción de maná 15, linterna 25 y mochila 35.
- [x] Agujeros conectados de 1 a 7 casillas, herramienta del DM y bordes automáticos. Comprobados los siete tamaños en Canvas y el teletransporte en todas las casillas. Falta comprobar visualmente en móvil.
- [x] Lobby ampliable a nueve sectores, cuatro accesos al núcleo, bruma, balizas, pinceles y vista previa del generador. Las pruebas recorren los nueve sectores sin usar agujeros.
- [ ] Validar con Diana el trazado de los seis sectores extrapolados, el radio de visión compartida de 5 casillas (7 sobre luz) y el coste adicional de 2 por casilla con bruma. Revisar fluidez en móvil y legibilidad a distintos niveles de zoom.
- [ ] **Lobby (Nivel 0), por completar con la DM** (el plano sigue el documento maestro del nivel):
  - Puertas 3 y 4 del campamento: su destino está por registrar. La conexión especial única (ubicación aleatoria) no está en el mapa.
  - Las puertas 1 y 2 ya llevan solas a los niveles 4 y 6. Esos niveles no tienen puerta de vuelta: hay que ponerla con el constructor y darle destino en Menú → Puertas del nivel, o trasladar al jugador.
  - No se puede cruzar a 0 PV, en pelea ni con el mapa bloqueado. Confirmar si alguna puerta debe pedir llave, nivel o que cruce el grupo entero.
  - Fauna (una especie) y las tres entidades: faltan sus fichas para el bestiario.
  - Otros campamentos (el documento habla de varios): hoy hay el principal y un puesto de vigilancia.
  - Qué hay dentro de cada distrito del campamento (sobre todo Evolución y Adaptación e Investigación y Anomalías): hoy solo hay carpas, mesas y objetos genéricos; faltan NPCs a cargo y servicios.
  - Los habitantes del campamento (multitudes, criaturas correteando) son decorado: solo los NPCs del catálogo aparecen como fichas.
  - Arte propio para suelos y paredes, si se quiere reemplazar el pixel art generado.
  - **Quest tutorial introductoria** para jugadores nuevos (pedida por Patrick): ahí irá el lore para los jugadores. La prueba en Godot usa Dranx, el anillo 78 y el Libro de Magia Básica 84. Falta guardar el avance y garantizar una sola entrega por ficha en la mesa persistente, enlazar la creación y confirmar con Diana el descanso y el desbloqueo de apariencia. La misión de prueba no modifica estadísticas al descansar.

- [x] Taller por capas y validación de hojas, paleta y fotogramas de muestra.
- [ ] Reemplazar los sprites y vistas de ejemplo de Dranx, Vincere, Sakury y Shiro Lin (generados con IA y reducidos) por los definitivos, y hacer los de las otras 8 fichas: Maple, Blue the Star, Richard, Mirec, tapsy, Wallers, Yanj y Kitzuri Devil.

## 2 bis. Habilidades incompletas

Lista del 16 de diciembre de 2026, sacada de comparar las cartas de las 50 razas, las hojas importadas y los objetos con el código. Puede faltar algún detalle: añádelo aquí si aparece.

**Resueltas el 16 de diciembre de 2026 (Shiro Lin, Kitzuri, Blue y Vincere)**
- [x] Buki: transformarse cuesta 1 PA y 5 de maná; comparte PV, maná y energía hasta el porcentaje de resonancia; la infusión fallida daña al portador tanto como su arma.
- [x] Fukurō: los búhos se reparten entre los enemigos marcados; al dormir recupera el triple (botón «Dormir» del DM, que decide el porcentaje).
- [x] Rakun: Prensa Hidráulica 20, y 30 a quien queda en medio; el DM registra hasta 8 estructuras, Ladrillo Dorado las anima y siguen vivas entre peleas.
- [x] Ex-Machina: seis elementos y Bola de Luz mantenida (`src/razas/magia.js`); inmunidad solo hasta el rango 4; retirar habilidades una vez cada 24 horas.

**Resueltas el 16 de diciembre de 2026 (Richard, tapsy y Blue)**
- [x] Hamusuta: el jugador cambia de personalidad desde su ficha y ese cambio dura 12 horas; solo sale la ruleta de la personalidad activa. El DM tira 1d10 ante un botón desde la misma ficha.
- [x] Vampir: mezcla las armas de sangre que quiera y las reparte entre varios enemigos; elige cuánta sangre carga el cañón y cuánto maná y energía convierte.
- [x] Rakun: almacén de 50 tipos de materiales y herramientas, aparte del inventario; lo guardado sigue sirviendo para fabricar.

**Supuestos de Buki, Fukurō, Rakun y Ex-Machina, por confirmar con la DM**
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

Aquí sigue el trabajo de razas. Todo lo que se podía programar sin la DM está hecho: a cada fila le falta un dato o una decisión suya, que no se inventa. Al terminar una, quita su fila y su nota (`nota`) en `src/razas/`, y añade su prueba en `test/razas.test.js`. Las razas que no salen aquí no tienen nada pendiente conocido.

**Primero: las juega alguien ahora**

| Raza | Personaje | Qué falta | Depende de |
| --- | --- | --- | --- |
| [ ] Phantasma | Yanj | Invocación de Pesadillas no crea la criatura. Las etapas del terror (incomodidad, miedo, pesadillas, terror absoluto) salen como estado, sin efecto. Percibir miedos a 15 casillas se narra. | DM: números de cada etapa, y forma y poder de la pesadilla |
| [ ] Vampir | tapsy | Confirmar 1 PV = 1 de daño en el cañón y la explosión del Coloso (30 o 300). | DM |
| [ ] Wani | Wallers | Confirmar a cuántas casillas lanza Vuelta Mortal (hoy 3). | DM |
| [ ] Rakun | Blue | Confirmar el alcance de la Prensa (hoy 6) y los supuestos de arriba. | DM |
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
- [x] Pistolagrapadoras Six y Seven: cada disparo gasta una grapa de la caja (67) y marca; Seven sobre alguien con Six hace 67 de daño verdadero y borra las dos marcas. El Heptaclípso ya suelta las armas, la munición y el collar de verdad (sus nombres estaban mal escritos en el botín).
- [x] Espada de Micelunara, Escudo de Plástico, Botas Excalibur, Collar Heptaclípso, Carta del Tarot XVII y Caja de Galletas (16 de diciembre de 2026, `src/objetos.js`). Sus supuestos están en «Para la junta con Diana».
- [ ] La canción del Collar Heptaclípso no suena: falta el audio.
- [ ] Si un DM ya editó el Heptaclípso en Catálogo, su versión guardada tapa el botín corregido: hay que restaurar la original. Los objetos de la lista de arriba no tienen ese problema.

## 3. Contenido y catálogo

- [x] Editar desde la página el catálogo: criaturas, objetos, recetas, contenedores, fórmulas y reglas (Catálogo; se guardan en la base de datos encima de `lore/`).
- [ ] Editar desde la página las razas (`src/catalog.json`) y las 12 hojas importadas de Maple.
- [ ] Recetas: solo hay una, y su ingrediente «Sustancia (veneno / combustible)» no existe como objeto.
- [ ] Inventario incompleto en algunas hojas: «Objetos: x15… (los nombres no vienen en el texto exportado)».
- [ ] Más niveles del mundo (hay arte hasta el 62); las descripciones de los 6 actuales son provisionales.
- [ ] Facciones (Alianza de Criaturas y otras) y su efecto en el juego.
- [ ] Catálogo con más objetos por rareza. Con los del Nivel 6 (26/12) ya hay consumibles Comunes, equipo de Raro a Heroico y libros de Excepcional a Superior. Siguen saliendo «por definir» los consumibles de Excepcional a Superior y la joyería Rara.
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

- [ ] Confirmar la fluidez en la laptop de Patrick. En Chromium local, la exploración automática de Vincere en el Lobby ya no dibuja la máscara por casillas en Phaser ni en Canvas. La prueba con WebGL por software aún muestra picos de tiempo entre cuadros.

- [ ] Probar el acceso real con Discord y la imagen de Docker en el servidor. Ya se probó la instalación de producción (`npm ci --omit=dev`, arranque con la base nueva, `/healthz`), pero no la imagen: desde el entorno de Claude no se puede descargar la base `node:22-slim` de Docker Hub. Falta `docker compose up --build` en el servidor y entrar con una cuenta real de Discord.
- [x] Datos de Cloudflare: la base D1 solo tenía pruebas (2 cuentas, una ficha vacía y un turno de prueba), así que no se migró y se eliminó el 15 de diciembre. La mesa nueva empieza con la base limpia.
- [ ] Borrar el Worker viejo `ariadna-mesa-6b208e` desde el panel de Cloudflare (Workers & Pages → el Worker → Settings → Delete). Sin su base ya no funciona, pero sigue publicado. Revisar también en la aplicación de Discord que la URL de redirección apunte solo al servidor nuevo.
- [x] Copias de seguridad automáticas de `data/`: la base cada 24 horas en `data/copias/` (se guardan 14) y los archivos subidos que falten. Falta llevar esa carpeta a otro disco o a la nube de vez en cuando (ver README).
- [x] Enviar solo las fichas que cambiaron: la consulta cada 2 segundos pasó de unos 103 KB a 46 KB para el DM y de 35 KB a 29 KB para un jugador en el modo demostración.
- [ ] Probar en una Windows real el ZIP de la demo (`npm run paquete:windows`): doble clic en «Jugar Ariadna», aviso de SmartScreen, ruta con espacios o acentos y borrar `data` para empezar de cero. Se armó y revisó desde Linux (Node 22 y SQLite compilados para Windows x64), pero no se ejecutó en Windows. Solo hay versión para Windows de 64 bits.
- [ ] Pasar `desarrollo` a `main` cuando el grupo lo apruebe.
- [ ] **Permiso del grupo:** el repositorio es público y ahora incluye las hojas, el arte y el lore del grupo de Maple. Pedir permiso a Maple y a la DM, o hacer el repositorio privado.
- [ ] Subir las pistas de audio definitivas (pelea, jefe, gachas, victoria y ambiente de cada nivel) en Catálogo → Sonido, o quedarse con la música generada.

## Diálogos con NPC

- [ ] **Textos provisionales** para Brando, Raegar, Jojaro, Edwin, Lycoris, Noire y Kairo (`lore/dialogos.json`), escritos a partir de sus descripciones. La DM los corrige desde Relaciones → Diálogo. Los otros 13 NPC no tienen y les responde el DM.
- [ ] Arte por expresión (alegre, serio, enojado, triste, sorprendido y tsundere): se sube en el mismo editor; mientras tanto se usa el retrato normal.
- [ ] Los diálogos pueden cambiar la relación, pero no dan objetos, misiones ni recuerdan respuestas anteriores. Decidir si hace falta.

## Gráficos y cinemáticas

- [ ] Ver partículas, luz y cinemáticas en teléfonos reales y con 21 personas a la vez.
- [ ] Ver la presentación de jefe en una pelea real: se probó con datos simulados. Cuenta como jefe el enemigo con animación dibujada, igual que la música.
- [x] Phaser es el motor predeterminado desde el 16 de diciembre de 2026, tras comparar imagen, tiempos y memoria (`docs/PHASER.md`). Se puede volver a los gráficos sencillos desde Esc.
- [ ] **Etapa 3 de Phaser** (luz y niebla dentro de Phaser): no hecha; no hizo falta para igualar a Canvas. Retomar si se ve lento en teléfonos reales.
- [ ] **Arte definitivo:** Patrick pasará la lámina `media/piezas.png` (formato en `docs/TILED.md`). El cargador ya está probado con una lámina de prueba. Las piezas no cambian según sus vecinas.
- [ ] **Tiled:** importar y exportar está probado con archivos generados, no abriéndolos en el programa Tiled real. Probarlo con quien vaya a hacer mapas.
- [ ] **Mapas de 500 × 500:** caminar va a unos 11 ms por cuadro de media, pero con picos de 23 ms en una computadora sin gráfica. Medir en teléfonos.
- [ ] Los nombres de contenedores muy juntos se enciman en el mapa.
- [ ] Phaser: gestos en teléfonos reales y memoria sin medir; una pelea entera con Phaser activo sin jugar; por encima de 2560 × 1440 píxeles reales se ve algo menos nítido que Canvas.
- [ ] Confirmar con la DM los textos: «¡Combate!», «Se acerca», «¡Victoria!» y «Derrota».

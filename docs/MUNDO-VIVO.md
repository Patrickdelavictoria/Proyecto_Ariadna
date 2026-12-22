# Mundo vivo

Acontecimientos que pasan solos mientras alguien explora, sin DM y sin IA. Node decide todo. La web y Godot solo dibujan lo que reciben.

## Cómo está montado

| Pieza | Qué hace |
| --- | --- |
| `lore/eventos.json` | Datos: ritmo, peligro de cada sector y definición de cada evento. No contiene código. |
| `src/mundo/definiciones.js` | Revisa esos datos al arrancar. Un campo mal escrito detiene el servidor y dice cuál es. Aplica los cambios de los DM. |
| `src/mundo/director.js` | Decide el ritmo y qué evento toca. No conoce la base de datos ni el mapa. |
| `src/mundo/efectos.js` | Lo que un evento puede hacer: `luces`, `sonido`, `rastro`, `ficha`, `puerta`, `patrulla`, `migracion` y `alterar`. |
| `src/mundo/sucesos.js` | Empezar, pausar, terminar, cancelar, decidir y premiar. Es lo único que escribe. |
| `src/mundo/vista.js` | Lo que se añade al mapa de cada persona. La usa `src/maps.js`. |
| `src/mundo/mundo.js` | Junta todo. `latido()` corre con el reloj de las Virutas (1,4 s). |
| `src/api/mundo.js` | Peticiones `kind: "mundo"`. |
| `lore/expediciones.json` | Datos del tablón: textos, plantillas de encargos y sus pagas. |
| `src/expediciones/objetivos.js` | Los siete tipos de objetivo: dónde se colocan, cómo avanzan y qué ponen en el mapa. |
| `src/expediciones/plantillas.js` | Revisa los encargos, los del archivo y los que escribe un DM. |
| `src/expediciones/tablon.js` | Ofrecer, aceptar, seguir, dejar, cobrar y dirigir. Es lo único que escribe encargos. |
| `src/expediciones/vista.js` | El tablón y los encargos en el mapa de cada persona. |
| `src/api/expediciones.js` | Peticiones `kind: "expedicion"` y la charla con el tablón. |
| `src/ecologia.js` | Qué hace cada bandada de Virutas y qué recuerda. `src/virutas.js` las mueve. |

**Un evento no modifica el mapa guardado.** Las lámparas apagadas, los rastros y los objetos se pintan encima del plano al enviarlo. Por eso cancelar uno no deja restos, un evento personal no se le escapa a otro jugador y ninguna partida puede quedar rota. La única excepción es la migración, que guía a Virutas que ya estaban en el mapa.

**Ritmo.** Cada jugador pasa por calma, tensión, peligro y recuperación. La tensión sube al explorar, más deprisa lejos del campamento y en sectores peligrosos. Baja al quedarse quieto o al volver. Estar herido, salir de una pelea o entrar en la Alianza lleva a recuperación, donde no pasa nada. Quien no se mueve no recibe eventos. La espera hasta el siguiente cuenta desde que acaba el anterior, salvo en peligro, donde se pueden juntar. En la simulación salen unos 10 por jugador y hora, con unos 5 minutos entre uno y otro.

**Cuándo calla el director.** Con el mapa bloqueado, con visión manual, con el nivel en pausa y mientras el jugador pelea. Los eventos compartidos tampoco empiezan si hay una pelea en el nivel. `ARIADNA_MUNDO=0` lo apaga del todo.

**Semilla.** Se crea sola en cada partida (`meta`, clave `mundo_semilla`). Con la misma semilla y los mismos movimientos, la sesión se repite igual. Los dados de los jugadores no usan semilla.

**Desconexión.** Cada evento dice qué hace: `pausar` guarda el tiempo que le quedaba, `terminar` lo cierra y `seguir` deja correr el reloj. Uno en pausa más de 12 horas se cancela.

**Premios.** Un evento no da nada salvo que su opción lleve `premio`. Los de tipo `ambiental` no pueden llevarlo: el servidor no arranca. Cada premio se cobra una vez por suceso y tiene un tope diario por jugador (`por_dia`, 1 si no se dice).

## Los diez eventos

| Evento | Quién | Qué pasa | Al desconectarse |
| --- | --- | --- | --- |
| `pasos-desconocidos` | Uno | Pasos sin nadie a la vista. | Pausa |
| `apagon-parcial` | Quien esté cerca | Se apagan lámparas y se ven 2 casillas menos. | Sigue |
| `migracion-virutas` | Quien esté cerca | De 1 a 3 bandadas que ya existían se van juntas. Solo si hay alguna a 40 casillas. | Termina |
| `mochila-abandonada` | Quien esté cerca | Un objeto sin aviso. Quien lo revisa primero cobra de 2 a 9 de cobre, una vez al día. | Pausa |
| `radio-extrana` | Quien esté cerca | Se escucha las veces que se quiera. Buscar la señal pide INT 12. | Pausa |
| `rastros-alfombra` | Uno | Marcas húmedas que llevan a algo que examinar. | Pausa |
| `puerta-anomala` | Quien esté cerca | Una puerta de un par de minutos a un nivel que ya tenga puerta abierta. | Sigue |
| `telefono-distante` | Uno | Un timbre lejano. Siguiéndolo se llega al aparato. | Termina |
| `patrulla-alianza` | Quien esté cerca | Dos personas pasan, esperan a quien se acerca y conversan. Baja la tensión. | Termina |
| `habitacion-alterada` | Quien esté cerca | Una sala fuera de la vista cambia de suelo y de muebles un rato. | Sigue |

Ninguno ocurre dentro del campamento. Solo la mochila da premio. Los textos son propuestas por confirmar con Diana.

## Las Virutas

Cada bandada está siempre en un estado con final. Se decide para la bandada entera, y cada estado es un punto al que ir o del que alejarse. No se calculan rutas en cada paso: solo una Viruta que lleva seis pasos sin alcanzar a las suyas busca un camino corto, una vez, y lo sigue.

| Estado | Qué hacen | Dura |
| --- | --- | --- |
| `deambular` | Lo de siempre: sin rumbo, ignorando a la gente o buscando cobertura | 20 a 60 s |
| `curiosear` | Van a un objeto nuevo, a un sonido o a alguien, y se quedan mirando | 12 a 25 s |
| `descansar` | Se juntan y se quedan quietas | 15 a 40 s |
| `jugar` | Corretean en corro | 10 a 18 s |
| `huir` | Se asusta una y huyen todas, sin separarse | 10 a 16 s |
| `seguir` | Van detrás de alguien en quien confían. Después tardan 4 minutos en repetir | 30 a 60 s |
| `volver` | Regresan a su zona si se alejaron más de 22 casillas. Si no lo logran, se quedan a vivir donde están | 45 a 90 s |
| `migrar` | Las lleva el evento de migración. Donde acaba empieza su zona nueva | Lo que dure |

**Lo que ya hacían sigue igual**: grupos de cinco, danza ante las cajas de cartón, giro alrededor de quien tiene raíz Bestia con un cupo según su Carisma, evasión, indiferencia y la ronda del tutorial. Solo cambian dos cosas. Una bandada que huye no se para ante una caja, y a quien les hizo daño no lo rodean aunque tenga raíz Bestia.

**Confianza**, de -100 a 100, de cada bandada con cada jugador:

- Unos 20 segundos tranquilos a 6 casillas o menos suman 2, con un tope de 40 al día.
- Perseguirlas resta 8 y las hace huir. Pasar de largo no cuenta.
- Una pelea contra ellas resta 60 a todos los que estaban enfrente. Si el DM la cancela, no cuenta.
- Cada día sin tratarse acerca el valor 5 puntos a cero.
- Por debajo de 0 se apartan siempre. Desde 15 dejan de esconderse y se acercan más. Desde 40 pueden seguir a esa persona.

La confianza no da objetos ni experiencia, y no permite domesticarlas.

**Sonidos.** Un `sonido` de `lore/eventos.json` puede llevar `virutas: "susto"` o `"curiosidad"`. Lo oyen a 16 casillas aunque haya paredes. Al mismo suceso se acostumbran. Hoy asustan el apagón y la puerta temporal, y la radio las atrae. **Un evento personal no lo notan**: si suenan pasos y ellas siguen tranquilas, solo los oye ese jugador.

**Coste.** Las que tienen a un jugador a 30 casillas dan un paso cada 1,4 s, y las demás uno de cada cinco. Si en el nivel no queda nadie conectado y no hay un DM en la mesa, no se mueve ni se escribe nada. En SQLite se guarda cuando cambia el estado o la confianza (`mundo_bandadas` y `mundo_confianza`).

## El tablón de expediciones

Alguien lo atiende en el campamento, a pocos pasos de donde se llega. Se le habla como a cualquier NPC: enseña lo que hay, apunta a quien acepta, dice cómo va cada encargo y paga. El sitio sale del plano, así que no hay que colocarlo. Un nivel sin campamento no tiene tablón.

Un encargo pasa por `ofrecida` → `en_curso` → `cumplida` → `pagada`. También puede acabar `fallida` (se acabó el plazo, lo dejaron todos o la persona escoltada se cansó), `caducada` (nadie lo cogió) o `retirada` (la quitó un DM).

| Tipo | Objetivo | Cómo lo comprueba el servidor |
| --- | --- | --- |
| Recuperación | `recuperar` | Alguien del encargo examina cada objeto estando al lado. |
| Investigación | `investigar` | Cuenta acontecimientos de `lore/eventos.json` vividos y decididos después de aceptar. |
| Exploración | `explorar` | Alguien del encargo llega a cada punto. |
| Escolta | `escoltar` | La persona anda sola por su ruta si tiene a alguien a 6 casillas. Si no, espera, y al agotarse `paciencia_s` se vuelve. |
| Localización | `localizar` | Encontrarla y hablarle. |
| Observación | `observar` | Segundos con una criatura cerca, a la vista y sin que huya. Puede pedir un estado (`juega`, `descansa`…). |
| Entrega | `entregar` | Hablar con quien espera. Con `objeto`, sale de la mochila de quien entrega. |

- **Quién.** Cada encargo tiene un cupo. Los que van juntos comparten avance y cada uno cobra su paga. Se puede unir gente mientras no haya empezado. Quien lo deja no vuelve a entrar.
- **Topes.** Dos encargos a la vez y cuatro del tablón cada 24 horas por jugador. Los que escribe un DM no cuentan para el día.
- **Plazo.** Solo corre con alguien del encargo conectado. Se para durante una pelea en el nivel y con el mapa bloqueado. Todo se guarda en SQLite y sigue tras un reinicio.
- **Paga.** Se decide al escribir el papel y se cobra una vez, junto al tablón. El cobro se reserva antes de tocar la ficha: un corte a medias puede perder una paga, pero no repetirla.
- **Oferta.** Hay cinco papeles, sin repetir plantilla, y se reponen de uno en uno cada minuto si hay alguien en el nivel. Duran de 40 a 90 minutos. Los sitios se eligen con la semilla, donde se llega andando desde el tablón.
- **Si el mapa cambia.** Si un DM tapa el sitio con una pared, el papel se retira al ir a aceptarlo. Si el nivel cambia de tamaño, los encargos en marcha terminan sin castigo.

Hay diez plantillas. Solo pagan cobre, de 5 a 22. Los textos y las pagas son propuestas por confirmar con Diana.

## Escribir un encargo

```json
{
  "id": "carpetas-del-archivo", "tipo": "recuperacion", "titulo": "Carpetas del archivo",
  "texto": "Alguien necesita tres carpetas que quedaron repartidas por {sector}. No abras ninguna.",
  "sectores": ["archivo-sin-tinta", "oficinas-vacias", "depositos"],
  "cupo": 3, "peso": 2, "limite_min": 0,
  "objetivos": [{ "tipo": "recuperar", "nombre": "Carpeta sellada", "cantidad": 3, "distancia": [50, 170], "texto": "El sello está intacto. El papel, tibio." }],
  "premio": { "cobre": [9, 15] },
  "al_cumplir": "Las cuenta dos veces y las guarda bajo llave."
}
```

- `{sector}` se cambia por el nombre del sector que salga. Sin `sectores` vale cualquiera menos el campamento.
- `distancia` son pasos andando desde el tablón. `peso` es lo que sale respecto a los demás. `limite_min: 0` es sin plazo.
- Admite de uno a cuatro objetivos. `premio` admite `cobre: [mínimo, máximo]`, `objeto` (id del catálogo) y `cantidad`.

| Objetivo | Datos |
| --- | --- |
| `recuperar` | `nombre`, `cantidad` (1 a 5), `texto` al recogerlo |
| `explorar` | `nombre` de la señal, `puntos` (1 a 6), `radio` |
| `investigar` | `eventos` (ids), `cantidad` |
| `escoltar` | `nombre`, `ropa`, `paciencia_s`, `frases` |
| `localizar` | `nombre`, `ropa`, `frase` al hablarle, `texto` al terminar |
| `observar` | `criatura` (Viruta si no se dice), `animos`, `segundos`, `cerca` |
| `entregar` | `nombre`, `paquete`, `ropa`, `frase`, `texto`, `objeto`, `cantidad` |

Un DM puede escribir uno a mano con los mismos campos, sin `id`. Además puede fijar las casillas con `en: [[x, y], …]`, una por punto.

## Escribir un evento

```json
{
  "id": "apagon-parcial",
  "nombre": "Apagón parcial de fluorescentes",
  "tipo": "ambiental",
  "alcance": "compartido",
  "radio": 16,
  "intensidad": 2,
  "prioridad": 20,
  "probabilidad": 0.45,
  "duracion_s": [60, 110],
  "enfriamiento_s": 1500,
  "enfriamiento_lugar_s": 600,
  "grupo": "luz",
  "condiciones": { "niveles": ["0"], "fases": ["tension", "peligro"], "campamento": [18, null], "luz": true },
  "efectos": [{ "tipo": "luces", "radio": 16, "parte": 0.85, "vision": -2, "parpadeo": 0.4 }],
  "presentacion": { "cine": "apagon", "titulo": "Se van las luces", "texto": "El zumbido se corta por tramos.", "fin": "Los fluorescentes vuelven." },
  "al_desconectar": "seguir"
}
```

- `id` no se cambia nunca: con él se guardan el historial y las decisiones.
- `tipo`: `ambiental`, `narrativo` o `interactivo`.
- `alcance`: `personal` (uno solo), `compartido` (quien esté a `radio` casillas), `sector` o `nivel`.
- `intensidad` de 0 a 3. Cada fase del ritmo admite un tramo.
- `probabilidad` de 0 a 1: la de salir cuando el director lo considera. Baja cada vez que ese jugador lo vive.
- `prioridad`: los de número más alto se prueban antes.
- `tension` es lo que sube o baja la tensión de quien lo vive.
- Cualquier texto puede ser una lista de versiones. Quien repite el evento no lee siempre lo mismo. En la presentación, `{rumbo}` se convierte en «al norte» o «aquí mismo».
- `enfriamiento_s` es por jugador. `enfriamiento_lugar_s` es por sector, para todos. `maximo` limita cuántas veces lo vive un jugador.
- `grupo` y `excluye` evitan que dos eventos se pisen. Si un DM lanza uno, cancela los que choquen.
- `termina_si`: `campamento` o `salir_zona`, solo en los personales.
- `al_terminar.marca` y la `marca` de cada resultado guardan una decisión. Otro evento la pide con `requiere` o la rechaza con `evita`.

Condiciones disponibles: `niveles`, `sectores`, `fases`, `campamento`, `explorado_s`, `peligro`, `salud`, `energia`, `jugadores_cerca`, `enemigos_cerca`, `sin_pelea_s`, `suelo`, `bruma`, `luz`, `tutorial`, `estados`, `sin_estados`, `requiere` y `evita`. Los tramos son `[mínimo, máximo]` y `null` deja ese lado abierto.

| Efecto | Datos | Notas |
| --- | --- | --- |
| `luces` | `radio`, `parte`, `vision`, `parpadeo` | Sin `radio` abarca el sector entero. |
| `sonido` | `clave`, `volumen`, `distancia`, `cada_s`, `virutas` | `virutas` dice si las asusta o las atrae. |
| `rastro` | `pieza`, `largo`, `cada` | Solo piezas que se pisan. |
| `ficha` | `nombre`, `distancia` | Un objeto que examinar. |
| `puerta` | `distancia` | Elige entre los destinos de las puertas abiertas del nivel. Sin ninguna, el evento no empieza. |
| `patrulla` | `nombre`, `cuantos`, `ropa`, `distancia` | Se puede hablar con ella. El evento acaba cuando llega al final de su ruta. |
| `migracion` | `grupos`, `distancia` | Mueve bandadas de `src/virutas.js`. No crea Virutas. |
| `alterar` | `distancia`, `radio`, `suelo`, `muebles`, `pone`, `cantidad` | Nunca cambia por dónde se pasa ni lo que tapa la vista. |

`junto: "rastro"` (o `ficha`, `puerta`, `alterar`) pone un sonido o una ficha donde dejó algo un efecto anterior del mismo evento.

Una `ficha` o una `patrulla` llevan `interaccion.opciones`. Cada opción tiene `resultado`, o bien `prueba` (`stat` y `dif`) con `exito` y `fallo`. La tirada es 1d20 más (característica − 10) / 2. Un 1 falla y un 20 acierta siempre. Una opción con `libre: true` se puede repetir y no gasta la decisión, así que no puede tirar, premiar ni dejar marca. `interaccion.saludo` es lo que dice una patrulla al hablarle.

## Dirigir (DM)

Por ahora solo con peticiones a `/api`. Los botones llegarán con la fase de interfaz.

| Petición | Efecto |
| --- | --- |
| `{kind:"mundo", op:"ver", place}` | Ritmo de tu grupo, eventos activos, historial y definiciones. Con `place`, también las bandadas de Virutas: estado, zona y confianza con tus jugadores. |
| `{kind:"mundo", op:"lanzar", evento, jugador}` o `{…, place, x, y}` | Lo empieza ya, sin mirar condiciones. |
| `{kind:"mundo", op:"cancelar", id}` | Lo corta sin consecuencias. |
| `{kind:"mundo", op:"pausa", place, pausa}` | Calla o despierta al director en un nivel. |
| `{kind:"mundo", op:"configurar", evento, cambios, editado}` | Cambia `activo`, `probabilidad`, `prioridad`, `duracion_s`, enfriamientos y `maximo`. `cambios: null` vuelve al original. |
| `{kind:"mundo", op:"semilla", valor}` | Solo administración. |

Bloquear el mapa, que ya tiene botón, también calla al director.

El tablón, también solo por `/api`:

| Petición | Efecto |
| --- | --- |
| `{kind:"expedicion", op:"ver", place}` | Encargos del nivel con sus casillas, quién va, historial y plantillas. |
| `{kind:"expedicion", op:"crear", place, encargo, jugadores, caduca_min}` | Cuelga uno escrito por ti. `jugadores` lo enseña solo a esos. Dura un día si no se dice. |
| `{kind:"expedicion", op:"cumplir", id}` | Lo da por bueno, para cuando se resuelve contando la historia. |
| `{kind:"expedicion", op:"retirar", id}` | Lo quita sin castigo ni paga. |
| `{kind:"expedicion", op:"renovar", place}` | Cambia todos los papeles del tablón que nadie ha cogido. |
| `{kind:"expedicion", op:"configurar", plantilla, cambios, editado}` | Cambia `activo`, `peso`, `premio`, `limite_min` y `cupo`. `cambios: null` vuelve al original. |

## Contrato con los clientes

Todo llega en `map.mundo`, tanto en la respuesta de `/api` como en el mensaje `map` de `/live`. Si no pasa nada, el campo no existe. Un cliente que no lo conozca funciona igual, porque las lámparas, los rastros y los objetos ya vienen puestos en `props` y `tokens`, y la escena en `map.cine`.

```json
{
  "ahora": 1797936163165,
  "eventos": [{
    "id": 12,
    "evento": "apagon-parcial",
    "tipo": "ambiental",
    "alcance": "compartido",
    "intensidad": 2,
    "empezo": 1797936160001,
    "titulo": "Se van las luces",
    "texto": "El zumbido se corta por tramos. Quedan unas pocas lámparas encendidas.",
    "efectos": [
      { "tipo": "luces", "parpadeo": 0.4, "vision": -2, "luces": [[212, 118], [218, 118]] },
      { "tipo": "sonido", "clave": "fluorescente-corte", "volumen": 0.6, "rumbo": "aquí", "distancia": "cerca", "x": 214, "y": 119 }
    ]
  }],
  "terminados": []
}
```

- Un evento **empieza** cuando aparece un `id` nuevo en `eventos`, y **termina** cuando sale de ahí. Durante 20 segundos se repite en `terminados` con su `estado` (`terminado` o `cancelado`) y el `texto` de cierre.
- `luces` son las casillas apagadas ya descubiertas a 24 casillas o menos. Sirven para dibujar el parpadeo.
- En `sonido`, `rumbo` y `distancia` (`cerca`, `media`, `lejos`) siempre llegan. `x` e `y` solo si la casilla está descubierta. `cada_s` es el tramo de segundos entre repeticiones.
- `rastro` trae `celdas: [[x, y, pieza]]`. `ficha` trae el id de la ficha que está en `tokens`.
- `puerta` trae `x` e `y`, y la misma casilla está en `doors` y en `props` como `J`. Se cruza con la petición de siempre: `{kind:"map", op:"cross", place, x, y}`. El destino no se dice.
- `patrulla` trae `fichas`, los ids que están en `tokens` con `kind: "npc"` y su `look`. Cada paso llega como un cambio más del mapa.
- `migracion` trae `bandadas` (cuántas) y `hacia` (rumbo). Las Virutas son fichas normales.
- Cada Viruta de `tokens` puede traer `animo`: `curiosa`, `descansa`, `juega`, `huye`, `sigue` o `migra`. Si no viene, deambula. `danza: true` sigue siendo el saltito y también llega cuando juegan. La confianza no se envía al jugador.
- `alterar` trae `casillas`, las que cambiaron y ya están descubiertas.
- `interaccion` aparece solo junto al objeto: `{ "ficha": "mundo-12", "opciones": [{ "id": "mirar", "texto": "Mirar dentro", "tirada": false }] }`.
- El jugador nunca recibe su fase, su tensión, la zona del evento ni cuándo acabará. El DM sí.

Para decidir, el cliente manda `{kind:"mundo", op:"interactuar", id, opcion}` y recibe `{mundo: {id, opcion, tirada, texto, premio}}`. El botón «Examinar» de la web ya funciona: elige la primera opción, así que esa debe ser siempre la más natural. La respuesta queda en el historial de la mesa con `dm: 0`, que significa que contestó el mundo.

Con la patrulla se habla como con cualquier NPC, `{kind:"talk", op:"open", token}` y `{kind:"talk", op:"choose", node, i}`, y la respuesta tiene la misma forma. No se la puede atacar.

### Encargos

Llegan en `map.expediciones`, al lado de `map.mundo`. El tablón y lo que hay que buscar son fichas normales de `tokens`, así que un cliente que no conozca este campo ya permite jugarlos hablando y examinando.

```json
{
  "ahora": 1797934595614,
  "tablon": { "ficha": "tablon", "x": 147, "y": 157 },
  "mias": [{
    "id": 1, "tipo": "recuperacion", "titulo": "Herramientas perdidas",
    "texto": "Una cuadrilla salió deprisa y dejó atrás su caja de herramientas.",
    "sector": "Oficinas vacías", "paga": "6 de cobre", "cupo": 2, "van": 1, "estado": "en_curso",
    "objetivos": [{ "tipo": "recuperar", "texto": "Recupera: Caja de herramientas", "hecho": 0, "total": 1, "listo": false, "rumbo": "este", "distancia": "lejos" }]
  }],
  "ofertas": []
}
```

- `tablon` viene cuando su casilla está descubierta. `ofertas` solo viene a 8 casillas o menos del tablón. `cobrar: true` marca un encargo cumplido y sin cobrar. `quedan_s` viene solo si tiene plazo.
- `rumbo` y `distancia` (`cerca`, `media`, `lejos`) son lo único que se dice de lo que falta por encontrar. La ficha aparece en `tokens` cuando se descubre su casilla, con `expedicion` y un id como `exp-1-0-0`. Los demás jugadores no la reciben.
- `aviso` (`n`, `titulo`, `texto`) llega 20 segundos cuando algo avanza o termina. `n` sube con cada aviso. Al terminar llega también una escena en `map.cine`, salvo que se termine hablando.
- Cada paso de quien se escolta llega como un cambio más del mapa.

| Petición del jugador | Efecto |
| --- | --- |
| `{kind:"expedicion", op:"ver"}` | `ofertas`, `mias`, `cobrar` y si llegó al `tope` del día. Junto al tablón. |
| `{kind:"expedicion", op:"aceptar", id}` y `op:"cobrar"` | Junto al tablón. |
| `{kind:"expedicion", op:"abandonar", id}` | Desde cualquier sitio. |
| `{kind:"expedicion", op:"interactuar", ficha}` | Examina un objeto `exp-…`. Es lo mismo que «Examinar» en la web. |

Con el tablón y con la gente de un encargo se habla con `{kind:"talk", op:"open"|"choose"}`, igual que con un NPC. Si la lista cambió mientras tanto, elegir responde 409 y hay que volver a abrir.

## Sonidos que faltan

El servidor ya manda estas claves y ningún cliente las reproduce todavía: `pasos-moqueta`, `fluorescente-corte`, `virutas-trote`, `radio-estatica`, `puerta-zumbido` y `telefono-timbre`.

## Probar

`npm run mundo -- 4 1701 1 5 10 20` simula 4 horas con semilla 1701 y 1, 5, 10 y 20 personas, con la mesa real y el reloj acelerado. Cuenta también lo que hacen las Virutas y los encargos que se aceptan, se cumplen y se cobran. La mesa admite 18 jugadores, así que 20 son 18 jugadores y 2 DM.

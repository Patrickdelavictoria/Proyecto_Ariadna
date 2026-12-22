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

## Sonidos que faltan

El servidor ya manda estas claves y ningún cliente las reproduce todavía: `pasos-moqueta`, `fluorescente-corte`, `virutas-trote`, `radio-estatica`, `puerta-zumbido` y `telefono-timbre`.

## Probar

`npm run mundo -- 4 1701 1 5 10 20` simula 4 horas con semilla 1701 y 1, 5, 10 y 20 personas, con la mesa real y el reloj acelerado. Cuenta también lo que hacen las Virutas. La mesa admite 18 jugadores, así que 20 son 18 jugadores y 2 DM.

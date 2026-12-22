# Mundo vivo

Acontecimientos que pasan solos mientras alguien explora, sin DM y sin IA. Node decide todo. La web y Godot solo dibujan lo que reciben.

## Cómo está montado

| Pieza | Qué hace |
| --- | --- |
| `lore/eventos.json` | Datos: ritmo, peligro de cada sector y definición de cada evento. No contiene código. |
| `src/mundo/definiciones.js` | Revisa esos datos al arrancar. Un campo mal escrito detiene el servidor y dice cuál es. Aplica los cambios de los DM. |
| `src/mundo/director.js` | Decide el ritmo y qué evento toca. No conoce la base de datos ni el mapa. |
| `src/mundo/efectos.js` | Lo que un evento puede hacer: `luces`, `sonido`, `rastro` y `ficha`. |
| `src/mundo/sucesos.js` | Empezar, pausar, terminar, cancelar, decidir y premiar. Es lo único que escribe. |
| `src/mundo/vista.js` | Lo que se añade al mapa de cada persona. La usa `src/maps.js`. |
| `src/mundo/mundo.js` | Junta todo. `latido()` corre con el reloj de las Virutas (1,4 s). |
| `src/api/mundo.js` | Peticiones `kind: "mundo"`. |

**Un evento no modifica el mapa guardado.** Las lámparas apagadas, los rastros y los objetos se pintan encima del plano al enviarlo. Por eso cancelar uno no deja restos, un evento personal no se le escapa a otro jugador y ninguna partida puede quedar rota.

**Ritmo.** Cada jugador pasa por calma, tensión, peligro y recuperación. La tensión sube al explorar, más deprisa lejos del campamento y en sectores peligrosos. Baja al quedarse quieto o al volver. Estar herido, salir de una pelea o entrar en la Alianza lleva a recuperación, donde no pasa nada. Quien no se mueve no recibe eventos.

**Cuándo calla el director.** Con el mapa bloqueado, con visión manual, con el nivel en pausa y mientras el jugador pelea. Los eventos compartidos tampoco empiezan si hay una pelea en el nivel. `ARIADNA_MUNDO=0` lo apaga del todo.

**Semilla.** Se crea sola en cada partida (`meta`, clave `mundo_semilla`). Con la misma semilla y los mismos movimientos, la sesión se repite igual. Los dados de los jugadores no usan semilla.

**Desconexión.** Cada evento dice qué hace: `pausar` guarda el tiempo que le quedaba, `terminar` lo cierra y `seguir` deja correr el reloj. Uno en pausa más de 12 horas se cancela.

**Premios.** Un evento no da nada salvo que su opción lleve `premio`. Los de tipo `ambiental` no pueden llevarlo: el servidor no arranca. Cada premio se cobra una vez por suceso y tiene un tope diario por jugador (`por_dia`, 1 si no se dice).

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
- `enfriamiento_s` es por jugador. `enfriamiento_lugar_s` es por sector, para todos. `maximo` limita cuántas veces lo vive un jugador.
- `grupo` y `excluye` evitan que dos eventos se pisen. Si un DM lanza uno, cancela los que choquen.
- `termina_si`: `campamento` o `salir_zona`, solo en los personales.
- `al_terminar.marca` y la `marca` de cada resultado guardan una decisión. Otro evento la pide con `requiere` o la rechaza con `evita`.

Condiciones disponibles: `niveles`, `sectores`, `fases`, `campamento`, `explorado_s`, `peligro`, `salud`, `energia`, `jugadores_cerca`, `enemigos_cerca`, `sin_pelea_s`, `suelo`, `bruma`, `luz`, `tutorial`, `estados`, `sin_estados`, `requiere` y `evita`. Los tramos son `[mínimo, máximo]` y `null` deja ese lado abierto.

Una `ficha` lleva `interaccion.opciones`. Cada opción tiene `resultado`, o bien `prueba` (`stat` y `dif`) con `exito` y `fallo`. La tirada es 1d20 más (característica − 10) / 2. Un 1 falla y un 20 acierta siempre.

## Dirigir (DM)

Por ahora solo con peticiones a `/api`. Los botones llegarán con la fase de interfaz.

| Petición | Efecto |
| --- | --- |
| `{kind:"mundo", op:"ver", place}` | Ritmo de tu grupo, eventos activos, historial y definiciones. |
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
- `interaccion` aparece solo junto al objeto: `{ "ficha": "mundo-12", "opciones": [{ "id": "mirar", "texto": "Mirar dentro", "tirada": false }] }`.
- El jugador nunca recibe su fase, su tensión, la zona del evento ni cuándo acabará. El DM sí.

Para decidir, el cliente manda `{kind:"mundo", op:"interactuar", id, opcion}` y recibe `{mundo: {id, opcion, tirada, texto, premio}}`. El botón «Examinar» de la web ya funciona: elige la primera opción, así que esa debe ser siempre la más natural. La respuesta queda en el historial de la mesa con `dm: 0`, que significa que contestó el mundo.

## Probar

`npm run mundo -- 4 1701 1 5 10 20` simula 4 horas con semilla 1701 y 1, 5, 10 y 20 personas, con la mesa real y el reloj acelerado. La mesa admite 18 jugadores, así que 20 son 18 jugadores y 2 DM.

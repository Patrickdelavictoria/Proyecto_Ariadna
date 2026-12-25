# Contrato del mundo vivo con los clientes

Qué recibe un cliente (la web o Godot) de los acontecimientos, las Virutas y los encargos, y qué puede pedir. Cómo funciona por dentro está en [Mundo vivo](MUNDO-VIVO.md).

Los ejemplos son mensajes reales. `npm run contrato` monta una mesa, provoca cada caso y los vuelve a escribir aquí. No los cambies a mano. `test/contrato.test.js` falla si el servidor deja de mandar esa forma.

## La regla

**El cliente dibuja y pregunta. El servidor decide.** El cliente solo manda qué quiere hacer: andar a una casilla, elegir una opción, aceptar un encargo, cobrarlo.

Nunca calcula ni manda resultados, tiradas, recompensas, distancias válidas ni avances. Si los manda, el servidor los ignora. Tampoco adelanta en pantalla el efecto de una elección: espera la respuesta. Lo único que puede adelantar es su propio paso, como ya hace.

## Por dónde llega

Todo viaja por los dos canales que ya existen. No hay mensajes nuevos.

| Canal | Mensaje | Qué hacer |
| --- | --- | --- |
| `/live`, servidor | `{type:"ready"}` | Conexión abierta. Mandar `watch` y pedir el estado. |
| `/live`, servidor | `{type:"map", seat, map}` | El nivel cambió. Trae el mapa ya filtrado para esa persona. |
| `/live`, servidor | `{type:"refresh"}` | Cambió algo más que el mapa (ficha, historial). Pedir el estado por `/api`. |
| `/live`, cliente | `{type:"watch", place, shape, rev}` | Lo único que admite el socket. Dice qué nivel mira y qué plano tiene. |
| `/api` | `{kind:"state", mapPlace, mapShape}` | El estado completo, con el mismo `map` dentro. |
| `/api` | `{kind:"map", op:"move", token, path, place, mapOnly:true, mapShape}` | Andar. Devuelve solo `{map}`. |

El servidor junta los avisos de 55 ms y manda la última revisión. Un cliente lento se salta pasos intermedios, y no pasa nada: cada mapa es una foto completa de lo que ocurre, no una orden.

### Unir el plano

`fog`, `tiles` y `props` son textos de `cols × rows` letras. Solo viajan si cambian:

- `shapeSame: true`: valen los que ya tienes.
- `patch: {from, fog, tiles, props}`: parte del plano con `shape` igual a `from`. Cada capa es una lista de tramos `[inicio, texto]` que se escriben encima, o un texto completo. Si falta una capa, no cambió.
- Sin ninguno de los dos, llegan completos. Con `packed: true`, `a<1f>` es la letra `a` repetida 51 veces (el número va en base 36).
- Si `from` no es el plano que tienes, pide el estado con `mapShape` vacío.

Ya está escrito en `keepShape` (`public/app.js`) y en `unirMapa` (`godot/remota.mjs`). Un `map` con `rev` menor que el que tienes se descarta.

### Qué campo trae cada cosa

| Campo de `map` | Qué trae del mundo vivo |
| --- | --- |
| `props`, `tiles` | Lámparas apagadas, rastros, puertas temporales y salas alteradas, ya puestos encima del plano. |
| `tokens` | Objetos y gente de un evento (`mundo-…`) o de un encargo (`exp-…`), el `tablon` y las Virutas con su `animo`. |
| `doors` | La puerta temporal, igual que las demás. |
| `sight` | Radio de luz en casillas. Un apagón lo baja. |
| `cine` | Una escena breve: `id`, `tipo`, `titulo`, `texto`. Se enseña una vez por `id`. |
| `mundo` | Los eventos en marcha y los recién terminados. |
| `expediciones` | El tablón, tus encargos y las ofertas. |

Quien no conozca `mundo` ni `expediciones` puede jugar igual con los cinco primeros. Esos dos campos sirven para sonar, animar y enseñar un panel. Si no hay nada, no vienen.

## La vida de un evento

1. **Empieza** cuando `mundo.eventos` trae un `id` que no tenías.
2. **Cambia** cuando el mismo `id` vuelve con otro contenido. Se sustituye entero.
3. **Termina** cuando deja de venir. Durante 20 segundos aparece en `terminados`, con `estado` (`terminado` o `cancelado`) y quizá un `texto` de cierre.
4. **Se aleja** si deja de venir y tampoco está en `terminados`: está en pausa o cambiaste de nivel. Se calla sin decir nada y puede volver con el mismo `id`.

Al reconectar se recibe la foto actual. Un evento que lleva más de 20 segundos (`ahora - empezo`) se dibuja sin repetir su sonido de entrada. Compara siempre con `ahora`, que es el reloj del servidor, no con el del equipo.

## Ejemplos

Están recortados. De `patch` se quita la niebla. De `tokens` solo quedan las fichas del ejemplo, sin su arte. De `ofertas`, las dos últimas. Se omiten los campos de `map` que no vienen al caso.

### 1. Inicio de un evento

La radio aparece como una ficha. `cine` la presenta y `mundo` dice qué es y qué suena.

<!-- ejemplo: inicio -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 5,
    "shape": "1:300x300:j:v4yv6n1oybk8w",
    "shapeSame": true,
    "tokens": [{ "id": "mundo-1", "kind": "object", "name": "Radio encendida", "x": 172, "y": 212, "suceso": 1 }],
    "cine": {
      "id": "mundo-1",
      "tipo": "revelacion",
      "titulo": "Una radio",
      "texto": "Una voz se cuela entre la estática, al noreste."
    },
    "mundo": {
      "ahora": 1797962400000,
      "eventos": [
        {
          "id": 1,
          "evento": "radio-extrana",
          "tipo": "narrativo",
          "alcance": "compartido",
          "intensidad": 1,
          "empezo": 1797962400000,
          "titulo": "Una radio",
          "texto": "Una voz se cuela entre la estática, al noreste.",
          "efectos": [
            { "tipo": "ficha", "ficha": "mundo-1", "nombre": "Radio encendida", "x": 172, "y": 212 },
            {
              "tipo": "sonido",
              "clave": "radio-estatica",
              "volumen": 0.5,
              "continuo": true,
              "rumbo": "noreste",
              "distancia": "media",
              "x": 172,
              "y": 212
            }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 2. Actualización

La patrulla dio un paso. Cambian las casillas de sus fichas en `tokens`, y el evento es el mismo. `cine` se repite 20 segundos con el mismo `id`, así que no se enseña otra vez.

<!-- ejemplo: actualizacion -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 20,
    "shape": "1:300x300:j:1ebrgnj1oybk8w",
    "shapeSame": true,
    "tokens": [
      {
        "id": "mundo-2",
        "kind": "npc",
        "name": "Patrulla de la Alianza",
        "x": 175,
        "y": 211,
        "suceso": 2,
        "look": { "colors": { "ropa": "azul" } }
      },
      {
        "id": "mundo-2-1",
        "kind": "npc",
        "name": "Patrulla de la Alianza",
        "x": 175,
        "y": 210,
        "suceso": 2,
        "look": { "colors": { "ropa": "azul" } }
      }
    ],
    "cine": {
      "id": "mundo-2",
      "tipo": "revelacion",
      "titulo": "Patrulla de la Alianza",
      "texto": "Dos personas de la Alianza hacen su ronda. Vienen al noreste."
    },
    "mundo": {
      "ahora": 1797962426600,
      "eventos": [
        {
          "id": 2,
          "evento": "patrulla-alianza",
          "tipo": "narrativo",
          "alcance": "compartido",
          "intensidad": 0,
          "empezo": 1797962421000,
          "titulo": "Patrulla de la Alianza",
          "texto": "Dos personas de la Alianza hacen su ronda. Vienen al noreste.",
          "efectos": [
            { "tipo": "patrulla", "nombre": "Patrulla de la Alianza", "fichas": ["mundo-2", "mundo-2-1"] }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 3. Finalización

Alguien apagó la radio. Ya no hay ficha ni sonido, y queda la frase de cierre.

<!-- ejemplo: fin -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 9,
    "shape": "1:300x300:j:1ebrgnj1oybk8w",
    "shapeSame": true,
    "mundo": {
      "ahora": 1797962400000,
      "eventos": [],
      "terminados": [
        {
          "id": 1,
          "evento": "radio-extrana",
          "estado": "terminado",
          "texto": "La radio se calla a mitad de una palabra."
        }
      ]
    }
  }
}
```
<!-- fin -->

### 4. Efecto ambiental

Una sala ya explorada cambia de suelo y de muebles. Lo que se dibuja está en `patch`. `casillas` dice cuáles cambiaron, por si se quiere animar el momento. Al terminar llega otro `patch` que la deja como estaba.

<!-- ejemplo: ambiental -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 30,
    "shape": "1:300x300:j:zaljuv102ydpq",
    "patch": {
      "from": "1:300x300:j:1pjbcyk102ydpq",
      "tiles": [
        [65561, "uuuuuuuuuuu"], [65861, "uuuuuumuuuu"], [66161, "uuuuuuuuuuu"], [66461, "uuuuuuuuuuu"],
        [66761, "uuuuuuuuuuu"], [67061, "uumuuuuuuuu"], [67361, "uuumuuuuuuu"], [67661, "uuuuuuuuuuu"],
        [67970, "uu"]
      ],
      "props": [[65862, "S...S"], [67065, "5"], [67367, "5.5"]]
    },
    "tokens": [{ "id": "mundo-5", "kind": "object", "name": "Reloj en el suelo", "x": 166, "y": 223, "suceso": 5 }],
    "cine": {
      "id": "mundo-5",
      "tipo": "anomalia",
      "titulo": "Algo ha cambiado",
      "texto": "Se oye arrastrar muebles al sur. Cuando para, nadie sale."
    },
    "mundo": {
      "ahora": 1797962489600,
      "eventos": [
        {
          "id": 5,
          "evento": "habitacion-alterada",
          "tipo": "narrativo",
          "alcance": "compartido",
          "intensidad": 1,
          "empezo": 1797962489600,
          "titulo": "Algo ha cambiado",
          "texto": "Se oye arrastrar muebles al sur. Cuando para, nadie sale.",
          "efectos": [
            {
              "tipo": "alterar",
              "casillas": [
                [166, 223], [167, 223], [165, 223], [166, 224], [166, 222], [167, 224], [167, 222], [165, 224],
                [165, 222], [168, 223], [168, 224], [168, 222], [164, 223], [164, 222], [166, 225], [167, 225],
                [165, 225], [166, 221], [167, 221], [165, 221], [168, 225], [168, 221], [164, 225], [164, 221],
                [169, 223], [169, 224], [169, 222], [169, 225], [169, 221], [163, 224], [163, 222], [163, 225],
                [163, 221], [166, 220], [167, 220], [165, 220], [168, 220], [164, 220], [169, 220], [163, 220],
                [170, 223], [170, 224], [170, 222], [170, 225], [170, 221], [170, 220], [162, 223], [162, 224],
                [162, 222], [162, 225], [162, 221], [162, 220], [166, 219], [165, 219], [168, 219], [164, 219],
                [169, 219], [163, 219], [170, 219], [162, 219], [171, 223], [171, 224], [171, 222], [171, 225],
                [171, 221], [170, 226], [171, 226], [171, 220], [171, 219], [161, 223], [161, 224], [161, 222],
                [161, 225], [161, 221], [161, 220], [161, 219], [166, 218], [167, 218], [165, 218], [168, 218],
                [164, 218], [169, 218], [163, 218], [170, 218], [162, 218], [171, 218], [161, 218]
              ]
            },
            { "tipo": "ficha", "ficha": "mundo-5", "nombre": "Reloj en el suelo", "x": 166, "y": 223 }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 5. Emisión de un sonido

El origen está sin explorar, así que no hay `x` ni `y`: solo por dónde viene y si está `cerca` (hasta 5 casillas), a distancia `media` (hasta 16) o `lejos`.

<!-- ejemplo: sonido -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 23,
    "shape": "1:300x300:j:1ebrgnj1oybk8w",
    "shapeSame": true,
    "cine": {
      "id": "mundo-3",
      "tipo": "revelacion",
      "titulo": "Un teléfono",
      "texto": "Otra vez un teléfono al noroeste. Suena como si supiera que estás aquí."
    },
    "mundo": {
      "ahora": 1797962447600,
      "eventos": [
        {
          "id": 3,
          "evento": "telefono-distante",
          "tipo": "narrativo",
          "alcance": "personal",
          "intensidad": 1,
          "empezo": 1797962447600,
          "titulo": "Un teléfono",
          "texto": "Otra vez un teléfono al noroeste. Suena como si supiera que estás aquí.",
          "efectos": [
            {
              "tipo": "sonido",
              "clave": "telefono-timbre",
              "volumen": 0.5,
              "cada_s": [4, 4],
              "rumbo": "noroeste",
              "distancia": "media"
            }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 6. Cambio de iluminación

`patch` quita las lámparas de `props`, y `sight` baja a 3. `luces` da las casillas de esas lámparas para que parpadeen. `parpadeo` va de 0 a 1.

<!-- ejemplo: iluminacion -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 26,
    "shape": "1:300x300:j:1xvqj3p1oybk8w",
    "patch": {
      "from": "1:300x300:j:1ebrgnj1oybk8w",
      "props": [
        [62262, "..................."], [63768, "............."], [65262, "..................."],
        [66762, "......."]
      ]
    },
    "sight": 3,
    "cine": {
      "id": "mundo-4",
      "tipo": "apagon",
      "titulo": "Se van las luces",
      "texto": "El zumbido se corta por tramos. Quedan unas pocas lámparas encendidas."
    },
    "mundo": {
      "ahora": 1797962468600,
      "eventos": [
        {
          "id": 4,
          "evento": "apagon-parcial",
          "tipo": "ambiental",
          "alcance": "compartido",
          "intensidad": 2,
          "empezo": 1797962468600,
          "titulo": "Se van las luces",
          "texto": "El zumbido se corta por tramos. Quedan unas pocas lámparas encendidas.",
          "efectos": [
            {
              "tipo": "luces",
              "parpadeo": 0.4,
              "vision": -2,
              "luces": [
                [162, 207], [168, 207], [180, 207], [168, 212], [174, 212], [180, 212], [162, 217], [168, 217],
                [180, 217], [162, 222], [168, 222]
              ]
            },
            {
              "tipo": "sonido",
              "clave": "fluorescente-corte",
              "volumen": 0.6,
              "rumbo": "aquí",
              "distancia": "cerca",
              "x": 166,
              "y": 215
            }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 7. Movimiento de una criatura

Cada Viruta es una ficha normal que cambia de casilla. `animo` dice qué hace su bandada.

<!-- ejemplo: criatura -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 35,
    "shape": "1:300x300:j:7gms4br1ls8o",
    "shapeSame": true,
    "tokens": [
      { "id": "b23274f765", "kind": "enemy", "name": "Viruta 1", "x": 51, "y": 49, "animo": "migra" },
      { "id": "eafa01c947", "kind": "enemy", "name": "Viruta 2", "x": 50, "y": 50, "animo": "migra" },
      { "id": "92e41eac7d", "kind": "enemy", "name": "Viruta 3", "x": 50, "y": 51, "animo": "migra" },
      { "id": "8aaa114fca", "kind": "enemy", "name": "Viruta 4", "x": 50, "y": 52, "animo": "migra" },
      { "id": "1f8cd55e1b", "kind": "enemy", "name": "Viruta 5", "x": 51, "y": 50, "animo": "migra" }
    ],
    "cine": {
      "id": "mundo-6",
      "tipo": "revelacion",
      "titulo": "Virutas en marcha",
      "texto": "Se oye un trote menudo. Las Virutas se van todas hacia el mismo lado y ninguna se entretiene."
    },
    "mundo": {
      "ahora": 1797962512000,
      "eventos": [
        {
          "id": 6,
          "evento": "migracion-virutas",
          "tipo": "ambiental",
          "alcance": "compartido",
          "intensidad": 1,
          "empezo": 1797962510600,
          "titulo": "Virutas en marcha",
          "texto": "Se oye un trote menudo. Las Virutas se van todas hacia el mismo lado y ninguna se entretiene.",
          "efectos": [
            { "tipo": "migracion", "bandadas": 1, "hacia": "este" },
            {
              "tipo": "sonido",
              "clave": "virutas-trote",
              "volumen": 0.4,
              "cada_s": [3, 6],
              "rumbo": "este",
              "distancia": "cerca",
              "x": 57,
              "y": 50
            }
          ]
        }
      ],
      "terminados": []
    }
  }
}
```
<!-- fin -->

### 8. Interacción disponible

Al llegar al lado, el evento trae `interaccion` con sus opciones. `tirada: true` avisa de que habrá un dado. No dice la dificultad ni lo que se gana. El cliente manda la elegida y enseña `texto` tal como llega.

<!-- ejemplo: interaccion -->
Cliente, `POST /api`:

```json
{
  "kind": "map",
  "op": "move",
  "place": 1,
  "token": "c299ea064b",
  "path": [[173, 212]],
  "mapOnly": true,
  "mapShape": "1:300x300:j:1ebrgnj1oybk8w"
}
```

Respuesta 200:

```json
{
  "map": {
    "place": 1,
    "rev": 8,
    "shape": "1:300x300:j:1ebrgnj1oybk8w",
    "shapeSame": true,
    "tokens": [{ "id": "mundo-1", "kind": "object", "name": "Radio encendida", "x": 172, "y": 212, "suceso": 1 }],
    "cine": {
      "id": "mundo-1",
      "tipo": "revelacion",
      "titulo": "Una radio",
      "texto": "Una voz se cuela entre la estática, al oeste."
    },
    "mundo": {
      "ahora": 1797962400000,
      "eventos": [
        {
          "id": 1,
          "evento": "radio-extrana",
          "tipo": "narrativo",
          "alcance": "compartido",
          "intensidad": 1,
          "empezo": 1797962400000,
          "titulo": "Una radio",
          "texto": "Una voz se cuela entre la estática, al oeste.",
          "efectos": [
            { "tipo": "ficha", "ficha": "mundo-1", "nombre": "Radio encendida", "x": 172, "y": 212 },
            {
              "tipo": "sonido",
              "clave": "radio-estatica",
              "volumen": 0.5,
              "continuo": true,
              "rumbo": "oeste",
              "distancia": "cerca",
              "x": 172,
              "y": 212
            }
          ],
          "interaccion": {
            "ficha": "mundo-1",
            "opciones": [
              { "id": "escuchar", "texto": "Escuchar", "tirada": false },
              { "id": "sintonizar", "texto": "Buscar la señal", "tirada": true },
              { "id": "apagar", "texto": "Apagarla", "tirada": false }
            ]
          }
        }
      ],
      "terminados": []
    }
  }
}
```

Cliente, `POST /api`:

```json
{ "kind": "mundo", "op": "interactuar", "id": 1, "opcion": "escuchar" }
```

Respuesta 200:

```json
{
  "mundo": {
    "id": 1,
    "evento": "radio-extrana",
    "nombre": "Radio encendida",
    "opcion": "escuchar",
    "eleccion": "Escuchar",
    "libre": true,
    "tirada": null,
    "texto": "«…sin novedad. Repito, sin novedad…» La misma frase, cada vez más lenta.",
    "premio": null
  }
}
```
<!-- fin -->

Con tirada, `tirada` es `{stat, dado, mod, total, dif, exito}`. Con premio, `premio` es `{texto, …}`, y ya está en la ficha cuando llega la respuesta.

### 9. Encargo descubierto

Junto al tablón llegan las `ofertas`. Al aceptar una, pasa a `mias`. Lo que falta por encontrar se dice con rumbo y distancia, nunca con la casilla.

<!-- ejemplo: encargo -->
Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 39,
    "shape": "1:300x300:j:7gms4br1ls8o",
    "shapeSame": true,
    "expediciones": {
      "ahora": 1797962533000,
      "tablon": { "ficha": "tablon", "x": 147, "y": 157 },
      "ofertas": [
        {
          "id": 5,
          "tipo": "entrega",
          "titulo": "Suministros de avanzada",
          "texto": "Un puesto en Garaje interior se quedó sin agua ni pilas. El paquete ya está preparado. Solo falta quien lo lleve.",
          "sector": "Garaje interior",
          "paga": "10 de cobre",
          "cupo": 2,
          "van": 0,
          "caduca": 1797965338139
        },
        {
          "id": 6,
          "tipo": "localizacion",
          "titulo": "No ha vuelto",
          "texto": "Salió hace rato y ya debería estar aquí.",
          "sector": "Galería de columnas",
          "paga": "9 de cobre",
          "plazo_min": 45,
          "cupo": 1,
          "van": 0,
          "caduca": 1798048933000
        }
      ]
    },
    "tokens": [
      {
        "id": "tablon",
        "kind": "npc",
        "name": "Tablón de expediciones",
        "x": 147,
        "y": 157,
        "look": { "colors": { "ropa": "#7a5a2e" } }
      }
    ]
  }
}
```

Cliente, `POST /api`:

```json
{ "kind": "expedicion", "op": "aceptar", "id": 6 }
```

Respuesta 200:

```json
{
  "expedicion": {
    "id": 6,
    "tipo": "localizacion",
    "titulo": "No ha vuelto",
    "texto": "Salió hace rato y ya debería estar aquí.",
    "sector": "Galería de columnas",
    "paga": "9 de cobre",
    "plazo_min": 45,
    "cupo": 1,
    "van": 1
  }
}
```

Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 40,
    "shape": "1:300x300:j:7gms4br1ls8o",
    "shapeSame": true,
    "expediciones": {
      "ahora": 1797962533000,
      "tablon": { "ficha": "tablon", "x": 147, "y": 157 },
      "mias": [
        {
          "id": 6,
          "tipo": "localizacion",
          "titulo": "No ha vuelto",
          "texto": "Salió hace rato y ya debería estar aquí.",
          "sector": "Galería de columnas",
          "paga": "9 de cobre",
          "plazo_min": 45,
          "cupo": 1,
          "van": 1,
          "estado": "en_curso",
          "quedan_s": 2700,
          "objetivos": [
            {
              "tipo": "localizar",
              "texto": "Encuentra a Persona perdida",
              "hecho": 0,
              "total": 1,
              "listo": false,
              "rumbo": "norte",
              "distancia": "lejos"
            }
          ]
        }
      ],
      "ofertas": [
        {
          "id": 4,
          "tipo": "localizacion",
          "titulo": "No ha vuelto",
          "texto": "Salió hacia Galería de columnas y ya debería estar aquí. Encuéntralo y dile que lo esperan.",
          "sector": "Galería de columnas",
          "paga": "9 de cobre",
          "cupo": 2,
          "van": 0,
          "caduca": 1797966067116
        },
        {
          "id": 5,
          "tipo": "entrega",
          "titulo": "Suministros de avanzada",
          "texto": "Un puesto en Garaje interior se quedó sin agua ni pilas. El paquete ya está preparado. Solo falta quien lo lleve.",
          "sector": "Garaje interior",
          "paga": "10 de cobre",
          "cupo": 2,
          "van": 0,
          "caduca": 1797965338139
        }
      ]
    }
  }
}
```
<!-- fin -->

### 10. Encargo completado

Se cumple hablando con la persona. Queda en `cumplida` con `cobrar: true` hasta pasar por el tablón. Cobrar dos veces da un error, no otra paga.

<!-- ejemplo: cumplido -->
Cliente, `POST /api`:

```json
{ "kind": "talk", "op": "choose", "token": "exp-6-0-0", "node": "exp-6-0-0", "i": 0 }
```

Respuesta 200:

```json
{
  "talk": {
    "npc": null,
    "known": true,
    "title": "No ha vuelto",
    "relation": "",
    "img": "",
    "face": "neutral",
    "token": "exp-6-0-0",
    "name": "Persona perdida",
    "node": "exp-6-0-0",
    "text": "Recoge sus cosas y te da las gracias. Conoce el camino de vuelta. *Encuentra a Persona perdida: 1 de 1. Vuelve al tablón.*",
    "options": []
  },
  "changed": true
}
```

Servidor, por `/live`:

```json
{
  "type": "map",
  "seat": 1,
  "map": {
    "place": 1,
    "rev": 44,
    "shape": "1:300x300:j:1hgae33r1ls8o",
    "shapeSame": true,
    "expediciones": {
      "ahora": 1797962533000,
      "tablon": { "ficha": "tablon", "x": 147, "y": 157 },
      "mias": [
        {
          "id": 6,
          "tipo": "localizacion",
          "titulo": "No ha vuelto",
          "texto": "Salió hace rato y ya debería estar aquí.",
          "sector": "Galería de columnas",
          "paga": "9 de cobre",
          "plazo_min": 45,
          "cupo": 1,
          "van": 1,
          "estado": "cumplida",
          "cobrar": true,
          "objetivos": [
            { "tipo": "localizar", "texto": "Encuentra a Persona perdida", "hecho": 1, "total": 1, "listo": true }
          ],
          "aviso": { "n": 1, "titulo": "Encargo cumplido", "texto": "«No ha vuelto». Vuelve al tablón a cobrar." }
        }
      ]
    },
    "tokens": [
      {
        "id": "exp-6-0-0",
        "kind": "npc",
        "name": "Persona perdida",
        "x": 154,
        "y": 85,
        "expedicion": 6,
        "look": { "colors": { "ropa": "#5b7a58" } }
      }
    ]
  }
}
```

Cliente, `POST /api`:

```json
{ "kind": "expedicion", "op": "cobrar", "id": 6 }
```

Respuesta 200:

```json
{
  "expedicion": {
    "id": 6,
    "titulo": "No ha vuelto",
    "texto": "«Menos mal. Siéntate un rato.»",
    "paga": { "texto": "9 de cobre", "cobre": 9 }
  }
}
```

Cliente, `POST /api`:

```json
{ "kind": "expedicion", "op": "cobrar", "id": 6 }
```

Respuesta 409:

```json
{ "error": "Ya cobraste ese encargo." }
```
<!-- fin -->

## Campos de `mundo`

| Campo | Qué es |
| --- | --- |
| `id`, `evento` | Número del suceso y nombre fijo de su definición. |
| `tipo` | `ambiental`, `narrativo` o `interactivo`. |
| `alcance` | `personal`: solo lo recibe esa persona. `compartido`, `sector` o `nivel`: lo viven varias. |
| `intensidad` | De 0 a 3. Sirve para graduar la música o el temblor. |
| `titulo`, `texto` | Lo que se puede leer. Pueden faltar. |
| `efectos` | Lista de la tabla siguiente. Un `tipo` desconocido se ignora. |
| `interaccion` | Solo al lado del objeto: `ficha` y `opciones`. |

| Efecto | Datos | Qué dibujar |
| --- | --- | --- |
| `luces` | `luces`, `parpadeo`, `vision` | Parpadeo en esas casillas. `vision` son las casillas que se pierden, ya descontadas en `sight`. |
| `sonido` | `clave`, `volumen`, `rumbo`, `distancia`, `x`, `y`, `cada_s`, `continuo` | Ver «Sonidos». |
| `rastro` | `celdas: [[x, y, pieza]]` | Ya está en `props`. |
| `ficha` | `ficha`, `nombre`, `x`, `y` | Ya está en `tokens` con ese id. |
| `puerta` | `x`, `y` | Ya está en `props` (`J`) y en `doors`. Se cruza con `{kind:"map", op:"cross", place, x, y}`. El destino no se dice. |
| `patrulla` | `nombre`, `fichas` | Sus ids en `tokens`, con `kind: "npc"` y su ropa en `look`. |
| `visita` | `ficha`, `x`, `y` | Un NPC de «Relaciones». Está en `tokens` con ese id. Ver «Quien está de visita». |
| `migracion` | `bandadas`, `hacia` | Cuántas van y hacia qué rumbo. Las Virutas ya están en `tokens`. |
| `alterar` | `casillas` | Ya están en `tiles` y `props`. |

`luces`, `rastro` y `alterar` solo dan casillas descubiertas a 24 o menos. `rumbo` es uno de los ocho puntos cardinales o `aquí`.

`animo` de una Viruta puede ser `curiosa`, `descansa`, `juega`, `huye`, `sigue` o `migra`. Si no viene, deambula. `danza: true` es el saltito y también llega cuando juegan.

## Quien está de visita

Su ficha de `tokens` lleva `kind: "npc"`, `npc`, `suceso` y dos campos más:

- `figura`: qué cuerpo dibujar (`media/3d/<figura>.glb`). Quien no lo conoce recibe `name: "Desconocido"` y ningún retrato, pero lo ve como es.
- `gesto`: la animación 3D que hace al llegar. Puede venir vacío. Su sonido no viaja: lo pone el cliente en el segundo que toca (`SUENA` en `godot/Gente3D.gd`).

Se le habla con `{kind:"talk"}`, como a cualquier NPC, y ocupa su casilla. Mientras está, el plano enseña lo que hay a 3 casillas de donde se encuentra. Al irse, lo que nadie exploró vuelve a la niebla. Entrar andando, irse andando y mover la cámara son adornos del cliente.

Si en la charla entrega algo, esa respuesta trae `regalo` con `id`, `nombre`, `img`, `rareza` y `tipo`. El servidor ya lo puso en la mochila.

## Sonidos

- Con `continuo: true` suena mientras el evento siga.
- Con `cada_s: [mínimo, máximo]` se repite, y el cliente elige la pausa dentro de ese tramo.
- Sin ninguno de los dos suena una vez por `id`.
- `rumbo` sirve para el balance entre altavoces. `x` e `y` llegan solo si la casilla está descubierta.
- Un sonido personal lo oye una sola persona. No se anuncia a las demás.

Los clientes comparten las seis recetas de public/sound.js. Godot prepara el audio al iniciar la sesión. Una clave desconocida se ignora sin error.

| Clave | Evento | Cómo suena |
| --- | --- | --- |
| `pasos-moqueta` | `pasos-desconocidos` | Se repite. |
| `fluorescente-corte` | `apagon-parcial` | Una vez. |
| `virutas-trote` | `migracion-virutas` | Se repite. |
| `radio-estatica` | `radio-extrana` | Continuo. |
| `puerta-zumbido` | `puerta-anomala` | Continuo. |
| `telefono-timbre` | `telefono-distante` | Se repite. |

## Campos de `expediciones`

| Campo | Qué es |
| --- | --- |
| `tablon` | `ficha`, `x`, `y`. Solo si su casilla está descubierta. |
| `ofertas` | Papeles que se pueden aceptar. Solo a 8 casillas o menos del tablón. `caduca` se compara con `ahora`. |
| `mias` | Tus encargos en marcha, los cumplidos sin cobrar y, durante 20 segundos, los que acaban de terminar. |
| `estado` | De los tuyos: `en_curso`, `cumplida`, `pagada`, `fallida` o `retirada`. |
| `cobrar` | `true` si puedes pasar a cobrarlo. |
| `plazo_min`, `quedan_s` | Solo si tiene plazo. El reloj se para sin nadie conectado, así que no lo descuentes sin confirmar con el siguiente mapa. |
| `cupo`, `van` | Personas que caben y que ya van. |
| `objetivos` | `texto`, `hecho`, `total`, `listo` y, si falta algo por encontrar, `rumbo` y `distancia` (`cerca` hasta 12 casillas, `media` hasta 45, `lejos`). |
| `aviso` | `n`, `titulo`, `texto`. Dura 20 segundos y `n` sube con cada uno. Se enseña una vez por encargo y `n`. |

La gente y los objetos de un encargo son fichas de `tokens` con el campo `expedicion`. Solo las reciben quienes lo llevan, y al descubrir su casilla.

## Lo que se puede pedir

| Petición | Cuándo |
| --- | --- |
| `{kind:"mundo", op:"interactuar", id, opcion}` | Al lado del objeto de un evento. |
| `{kind:"talk", op:"open", token}` y `{kind:"talk", op:"choose", token, node, i}` | Al lado de una patrulla, del tablón o de la gente de un encargo. Igual que con un NPC. |
| `{kind:"act", interact:{token, place}}` | Compatibilidad con clientes antiguos. Para elegir una opción usa mundo/interactuar. |
| `{kind:"expedicion", op:"ver"}` | Junto al tablón. Devuelve `ofertas`, `mias`, `cobrar` y si llegaste al `tope` del día. |
| `{kind:"expedicion", op:"aceptar", id}` y `op:"cobrar"` | Junto al tablón. |
| `{kind:"expedicion", op:"abandonar", id}` | Desde cualquier sitio. |
| `{kind:"expedicion", op:"interactuar", ficha}` | Al lado de un objeto `exp-…`. |

Un error llega como `{error}`, con una frase lista para enseñar:

| Código | Significa | Qué hacer |
| --- | --- | --- |
| 400 | No se puede así: estás lejos, falta un objeto, el mapa está bloqueado. | Enseñar la frase. |
| 401 | Se cerró la sesión. | Volver a entrar. |
| 403 | No te toca a ti o no estás en el sitio. | Enseñar la frase. |
| 409 | Llegaste tarde: ya se decidió, ya se cobró, alguien se adelantó o hay una pelea. | Enseñar la frase y esperar el mapa nuevo. |

Si se corta la red al decidir o al cobrar, no se repite la petición a ciegas. Se pide el estado y se mira cómo quedó. El servidor no paga dos veces aunque se repita.

## Lo que nunca llega a un jugador

La fase del ritmo y su tensión, la zona y el centro de un evento, cuánto le queda, qué lo provocó, a quién más le pasa, la semilla, las rutas, la dificultad de una prueba antes de tirarla, los premios posibles, la confianza de las Virutas, las casillas de lo que busca un encargo, quién más lo lleva y cualquier casilla bajo la niebla. El DM lo consulta aparte con `op: "ver"`.

La prueba revisa cada mapa entero, no solo los recortes de arriba.

## Presentación en los clientes

En la mesa compartida de Godot pulsa J para ver el diario. La web lo ofrece en el menú y con J. El servidor indica qué objetivos puedes ver. El diario muestra el último plazo recibido. Si estás junto al tablón puedes aceptar encargos o cobrar. Cierra y vuelve a abrir para refrescar.

En Godot, E muestra las opciones de los objetos cercanos. En web elige Examinar. Cada botón envía el identificador de la opción. El servidor resuelve la tirada y confirma si obtuviste algo. Los avisos de cine compartidos aparecen en Godot como texto temporal, sin la cámara del tutorial.

En la web del DM, abre Mundo vivo en Mapa o desde el menú. Elige un nivel y, para eventos personales, un jugador. Puedes pausar el director, lanzar o cancelar eventos y publicar encargos de recuperación. Se puede retirar un encargo o darlo por cumplido. El resto de las plantillas personalizadas se crean por API.

Falta el balance estéreo en Godot, validar la mezcla en altavoces, representar todos los ánimos de Virutas y ofrecer abandono desde el diario. La web usa el rumbo del sonido y ambos clientes conservan el radio de visión servido por Node.

La misión de llegada (`Jugar Godot.bat`) corre aparte y sin el reloj del mundo. Ahí no empieza ningún evento y el tablón sale vacío.

## Cambiar el contrato

- Se pueden añadir campos y tipos de efecto. Un cliente ignora lo que no conoce.
- No se quita ni se cambia el sentido de un campo sin cambiar a la vez los dos clientes.
- Después de tocar `presentar` en `src/mundo/efectos.js`, `src/mundo/vista.js` o `src/expediciones/vista.js`, ejecuta `npm run contrato` y revisa la diferencia.

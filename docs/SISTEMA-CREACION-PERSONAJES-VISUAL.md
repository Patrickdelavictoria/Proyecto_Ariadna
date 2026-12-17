# Sistema de creación de personajes visual

Creador de chibis: plantilla por raza, más animaciones y colores libres.

Propuesta del 17 de diciembre de 2026. Une en un solo documento el plan para que el creador de personajes se parezca a los sprites de referencia (Dranx, Vincere, la Ex-Machina del engranaje y Sakury). Es para quien dibuje y para quien programe, sea Claude, GPT u otra persona.

**Implementación local del 17 de diciembre de 2026.** Taller, plantillas, vistas y animaciones incorporados. El DM marca el final del tutorial hasta que exista la misión. Las piezas son dibujos modulares generados por código y comparten bases y perfiles. Continúa pendiente la revisión artística de la mesa. Lo que ya funciona está en `docs/CHIBI.md` y no cambia: este documento lo amplía.

---

## 1. Qué buscamos

- Que cada jugador arme un chibi **tan bonito como las referencias**, sin saber dibujar.
- **Una plantilla por raza**: al comer la manzana racial, el chibi recibe lo típico de su raza (orejas, cola, alas, cuerpo, colores). Desde ahí **todo se puede cambiar**.
- **Más vida en pantalla:**
  - animación en reposo;
  - más formas de atacar;
  - defensa;
  - una celebración al subir de nivel.
- **Colores sin límite:** además de las paletas listas, cualquier color con un selector.

Encaja con el rumbo del proyecto. Todos llegan como humanos con un aspecto básico, eligen su apariencia al terminar el tutorial, y la raza (con su plantilla) llega con la manzana.

---

## 2. Lo que ya existe (no hay que rehacerlo)

| Pieza del sistema | Dónde | Qué hace hoy |
|---|---|---|
| Capas y ranuras | `media/chibi/kit.json` | 20 capas en orden fijo y 15 ranuras que elige el jugador |
| Paletas | `media/chibi/kit.json` → `palettes` | 6 canales (piel, pelo, ojos, ropa, ropa2, extra), cada uno con colores ya preparados |
| Animaciones | `media/chibi/kit.json` → `anims` | quieto (1 cuadro), caminar, ataque, magia, golpe, esquiva, caer y victoria |
| Armador | `public/chibi.js` (Ficha → Personaje) | Elegir piezas y colores, con vista previa |
| Validación | `src/chibi.js` | El servidor revisa piezas y colores (`cleanAvatar`) |
| Piezas nuevas sin código | Catálogo → Chibi | Un DM sube PNG por capa |
| Sprite completo | Ranura «Cuerpo» | Un dibujo entero (como las referencias) sirve tal cual |
| Piezas actuales | 16 | Provisionales, hechas por código, más los sprites completos de Dranx, Vincere, Sakury y Shiro Lin |

---

## 3. El estilo de las referencias

Esto es lo que hay que respetar en cada pieza:

- **Chibi de 48 × 48 por cuadro.** La cabeza ocupa casi la mitad: unos 20 px de 38.
- **Contorno de 1 px** muy oscuro y amoratado (`#1a1420`). Puede romperse en las zonas de luz.
- **3 o 4 tonos por color.** Las sombras tiran a morado y las luces a cálido (desplazamiento de tono): es lo que da ese aire «Backrooms de noche».
- **Ojos grandes** de 2 o 3 px de ancho, con un píxel de brillo.
- **Silueta reconocible**: orejas, sombrero, flor, aro de engranaje. A 48 px, la personalidad está en la forma.
- **Accesorios que sobresalen** (aro, halo, flor grande, cola): pueden salirse del cuerpo, siempre dentro del cuadro de 48.
- **Pixel limpio**: sin suavizado ni degradados borrosos.

Las imágenes de referencia están ampliadas y algo borrosas: hay que redibujarlas a 48 × 48 reales. Además, el orden de los cuadros es otro. Ellas usan «de pie, paso, paso» y el juego espera «paso, de pie, paso»: al pasarlas, hay que mover la primera columna al centro.

---

## 4. La hoja ampliada

**Las filas 1 a 8 se quedan igual que hoy**, así nada de lo ya dibujado se rompe. Las nuevas se añaden debajo, y siguen siendo **3 columnas de 48 × 48**.

| Fila | Contenido | Cuadros | Mira a |
|---|---|---|---|
| 1-4 | Caminar (abajo, izquierda, derecha, arriba) · *ya existe* | paso, de pie, paso | 4 direcciones |
| 5 | Ataque cuerpo a cuerpo · *ya existe* | preparar, golpe, regreso | derecha |
| 6 | Magia · *ya existe* | cargar, lanzar, regreso | derecha |
| 7 | Recibe golpe, esquiva, caído · *ya existe* | 3 poses sueltas | derecha |
| 8 | Victoria · *ya existe* | 3 cuadros en bucle | derecha |
| **9-12** | **Reposo** en cada dirección (abajo, izquierda, derecha, arriba) | respirar, respirar, parpadeo | 4 direcciones |
| **13** | **Ataque a distancia** (disparar, lanzar, apuntar) | apuntar, disparo, retroceso | derecha |
| **14** | **Ataque fuerte o crítico** | cargar, golpe grande, remate | derecha |
| **15** | **Defensa** (cubrirse, bloquear con arma o escudo) | alzar guardia, guardia, aguantar | derecha |
| **16-17** | **Subir de nivel** (6 cuadros en dos filas) | agacharse, impulso, en el aire, brillo, aterriza, pose | de frente (abajo) |

- Tamaño de la hoja: **144 × 384** si solo trae lo actual, y **144 × 816** con todo.
- **Todas las filas nuevas son opcionales.** Una pieza puede traer solo las que use.
- Sombreros, pelo y ropa deben **acompañar** las filas nuevas que tenga el cuerpo. Si una pieza no trae esa fila, el juego usa su cuadro de pie (ver sección 5).

### Plantilla de trabajo

`scripts/chibi-plantillas.py` genera hoy la plantilla de 8 filas. Al programar esto, que genere también la de 17 filas, con la guía de qué va en cada cuadro.

---

## 5. Las animaciones nuevas

| Animación | Cuándo se ve | Velocidad | Bucle | Si la pieza no la trae |
|---|---|---|---|---|
| **Reposo** | Tras 2 s sin moverse, en el mapa y en la pelea fuera de tu turno | 3 cuadros por segundo, y el parpadeo cada 3 a 6 s al azar | sí | El código hace respirar al personaje (sube y baja 1 px cada segundo) |
| **Ataque cuerpo a cuerpo** | Golpes a 1 casilla | 8 | no | Embestida por código (como hoy) |
| **Ataque a distancia** | Habilidades con alcance mayor que 1, armas de fuego, pistolagrapadoras | 8 | no | Usa «Ataque»; si tampoco está, la embestida |
| **Ataque fuerte o crítico** | Al sacar crítico, o en habilidades marcadas como fuertes | 8, y el segundo cuadro dura el doble | no | Usa «Ataque» con un destello y un temblor de pantalla |
| **Defensa** | Al elegir «Recibir» un golpe, al bloquear con escudo y con el Escudo de Plástico | 8 | se queda en «aguantar» hasta que pasa el golpe | El código encoge el chibi 1 px y le pone un brillo de escudo |
| **Subir de nivel** | Al subir de nivel (`subirNivel` en `src/rules.js`), en el mapa, con partículas doradas de Phaser y un sonido | 8 | no; termina en la pose 1 s | Salto por código y un aro de luz |

**Reglas comunes:**
- En la pelea, el bando contrario ve las animaciones volteadas, como hoy.
- Con «reducir movimiento» activado en el sistema, el reposo y el salto de nivel se quedan quietos, y solo se ve el brillo.
- La subida de nivel la ven todos los que estén en el mismo nivel del mapa: es un momento para lucirse.

---

## 6. Colores sin límite

Hoy cada canal solo acepta los colores preparados de `kit.json`. Propuesta:

1. **Se conservan las paletas listas** como atajos rápidos.
2. **Color libre:** en cada canal, un selector de color. El jugador elige **un** color y el juego arma solo los 4 tonos:
   - sombra: más oscura y con el tono desplazado unos 15° hacia el morado;
   - base: el color elegido;
   - luz: más clara y desplazada unos 10° hacia el amarillo;
   - brillo: casi blanco, del mismo matiz.
3. **Modo avanzado:** los 4 tonos se pueden ajustar uno por uno.
4. **Canales opcionales nuevos**, solo si el arte los usa:
   - **metal**: hebillas, engranajes, armas;
   - **aura**: brillos mágicos, el halo de la Ex-Machina, las flores de la Ninfa.

   Cada uno necesita sus 4 colores clave en `paleta-clave.png`.
5. **Límites para que no se rompa nada:**
   - el contorno (`#1a1420`) nunca cambia;
   - el servidor solo acepta colores `#rrggbb`;
   - si un tono queda demasiado cerca del contorno, se aclara lo justo para que la silueta se siga leyendo.
6. **Guardar combinaciones:** «Mis colores», hasta 5 por jugador, para probar estilos y volver.

Para quien dibuje no cambia nada: lo recoloreable se sigue pintando solo con los colores clave.

---

## 7. Plantilla por raza

### Tipos de cuerpo

Para no dibujar 50 cuerpos, las razas se agrupan en unos 7 tipos. Cada tipo es una pieza de la ranura «Cuerpo», con los pies en el mismo sitio para que la ropa encaje.

| Tipo de cuerpo | Ejemplos | Lo propio de cada raza va en |
|---|---|---|
| Humanoide | Humano, Elfo, Ninfa, Hada | orejas, alas, flores (accesorio) |
| Humanoide con orejas y cola | Neko’s, Kitsune, Tora, Inu, Usagi, Ōkami Ártico, Rakun, Reddopanda | orejas, cola |
| Robusto | Kuma, Mamútida, Tauruzoku, Ankylosaurusu | orejas, cuernos (sombrero), cola |
| Pequeño | Hobbit, Hamusuta, Enano, Shironezumi | orejas, cola |
| Con alas | Fénix, Washi, Datenshi, Arashigarasu, Chōzoku | capa o alas |
| Escamas o acuático | Hebi, Wani, Siren, Koizoku, Umikage-zoku, Kame, Yamori | cola, aletas (orejas), cuerpo con escamas |
| Especial | Ex-Machina, Phantasma, Kurage-zoku, Buki | cuerpo propio y accesorios de aura |

Esta agrupación es una propuesta. Hay que revisarla raza por raza con los documentos de Diana: la apariencia no son reglas, pero conviene que respete cómo ella describe cada raza.

### Qué guarda una plantilla

En `media/chibi/kit.json`, una entrada nueva `plantillas`:

```json
"plantillas": {
  "Neko’s": {
    "parts": { "cuerpo": "cuerpo-humano", "orejas": "orejas-neko", "cola": "cola-neko" },
    "colors": { "pelo": "naranja", "extra": "dorado" },
    "sugeridas": ["pelo-desordenado", "sudadera-orejas"]
  }
}
```

- **parts**: lo que se pone al recibir la raza.
- **colors**: los colores típicos. Son solo el punto de partida.
- **sugeridas**: piezas que salen primero en el armador para esa raza.

### Cómo se usa

1. **Al empezar**, todos son humanos con el aspecto básico (`default` de `kit.json`).
2. **Al terminar el tutorial** se abre el armador: el jugador elige pelo, cara, ropa y colores.
3. **Al comer la manzana**, se añaden las piezas de su raza (orejas, cola, alas o cuerpo). **Se respeta lo que ya eligió**: solo se cambian las ranuras que la plantilla define.
4. En el armador, un botón **«Volver a la plantilla de mi raza»** por si quiere empezar de nuevo.
5. Los DM pueden editar las plantillas en Catálogo → Chibi, sin código.

---

## 8. Qué dibujar y en qué orden

**Entrega 1** (prueba de que todo encaja, filas 1-17):
1. El **maniquí base**: cuerpo humanoide calvo, con ropa interior neutra.
2. Una cara.
3. Dos pelos (uno corto y uno largo con `pelo_atras`).
4. Camisa, pantalón y calzado.
5. Orejas y cola de gato: la plantilla Neko’s, que sirve para comprobar el sistema.
6. Un arma.

**Entrega 2:** los otros 6 cuerpos (solo filas 1-12; las de pelea pueden venir después).

**Entrega 3**, el surtido:
- 10 pelos
- 6 caras
- 8 camisas
- 6 pantalones o faldas
- 6 calzados
- 8 sombreros o cascos
- 4 capas o alas
- orejas y colas de cada raza

**Siempre:** las referencias completas (Dranx, Vincere, Sakury y la del engranaje) se pueden subir ya como «sprite completo» de esos personajes, mientras llega el surtido.

---

## 9. Textos listos para copiar

### Para quien dibuje

```
Pixel art chibi para Ariadna (estilo de las hojas de Dranx, Vincere y Sakury).
- Cuadros de 48×48, hoja de 3 columnas. Filas:
  1-4 caminar (abajo, izquierda, derecha, arriba; columnas paso, de pie, paso; la izquierda se dibuja, no se voltea)
  5 ataque · 6 magia · 7 golpe, esquiva, caído · 8 victoria
  9-12 reposo en las 4 direcciones (respirar, respirar, parpadeo)
  13 ataque a distancia · 14 ataque fuerte · 15 defensa
  16-17 subir de nivel (6 cuadros, de frente)
  Las filas 5-15 miran a la derecha.
- Cabeza de ~20 px de ~38 de alto, ojos grandes con 1 brillo, contorno de 1 px #1a1420, 3-4 tonos por color,
  sombras hacia el morado y luces hacia lo cálido.
- Pies en la fila de píxeles 45, cuerpo centrado en la columna 24. En los pasos, cabeza y torso bajan 1 px.
- Cada parte en su capa, con el nombre exacto: cuerpo, cara, pelo_atras, pelo, orejas, cola, cola_frente,
  camisa, pantalon, calzado, guantes, accesorio, lentes, sombrero, capa_atras, capa_frente, arma, arma_atras,
  escudo, escudo_atras.
- Lo recoloreable se pinta SOLO con los colores de paleta-clave.png. Metal, oro y contorno pueden ser libres.
- Exportar cada capa como PNG de la hoja completa, transparente y sin recortar. Sin antialias.
Primera entrega: maniquí base, 1 cara, 2 pelos, camisa, pantalón, calzado, orejas y cola de gato, y 1 arma.
```

### Para un generador de imágenes (solo bocetos de estilo; las capas se limpian a mano)

```
Pixel art RPG Maker MV character sprite sheet, 48x48 px frames, 3 columns, chibi proportions
(head about half the body height), 1px dark purple outline, limited palette with purple-shifted
shadows and warm highlights, big anime eyes, crisp pixels, no anti-aliasing, transparent background.
Rows: walk down, left, right, up (step, idle, step); then idle breathing in 4 directions;
melee attack, magic cast, ranged attack, heavy attack, defend/block, level-up jump with sparkle,
all facing right. Plain bald mannequin body, neutral grey underwear, consistent foot line.
```

Para piezas sueltas, cambia la última frase. Por ejemplo: «only long wavy hair, same frames, nothing else».

---

## 10. Qué hay que programar

Para quien retome el trabajo. Cada paso se prueba por separado.

1. **Hoja de 17 filas:**
   - `kit.json`: `rows: 17` y las animaciones nuevas, con `reposo` por dirección y `nivel` ocupando dos filas;
   - `src/chibi.js`: aceptar hojas de 144 × 192, 384 y 816;
   - `scripts/chibi-plantillas.py`: la plantilla nueva.
2. **Reposo:** en `public/stage.js` y `public/phaser-characters.js`, usar `reposo` tras 2 s quieto; si la pieza no lo trae, respirar por código. Respetar «reducir movimiento».
3. **Ataque a distancia, fuerte y defensa:** en `public/battle.js`, elegir la animación según el alcance de la habilidad, el crítico y la respuesta «Recibir» o el bloqueo. Cada una cae en otra animación si falta, como dice la sección 5.
4. **Subir de nivel:**
   - el servidor avisa del evento (`subirNivel`, `src/rules.js`) por el canal en vivo a quienes estén en el mismo nivel;
   - el cliente hace la animación, con las partículas de `public/phaser-particles.js` y un sonido.
5. **Colores libres:**
   - `src/chibi.js` `cleanAvatar` acepta `#rrggbb` además de los ids de paleta;
   - `public/chibi.js` añade el selector y el modo avanzado, y genera la rampa de 4 tonos (la misma función en servidor y cliente, para que todos lo vean igual);
   - guardar «Mis colores».
6. **Plantillas por raza:**
   - `kit.json` → `plantillas`;
   - al comer la manzana (`op: "apple"` y `takeRace` en `src/rules.js`), aplicar las partes de la plantilla sin tocar las demás;
   - botón «Volver a la plantilla de mi raza»;
   - edición en Catálogo → Chibi.
7. **Apariencia tras el tutorial:** guardar en la ficha que terminó el tutorial; hasta entonces el armador queda cerrado y se ve el humano básico.
8. **Pruebas:** hojas de 8 y de 17 filas conviviendo, piezas sin filas nuevas (que usen las de respaldo), colores libres rechazados si no son `#rrggbb`, la plantilla que respeta lo elegido, y la animación de nivel solo para quienes están en el mismo lugar.

**Orden recomendado:** 5 (colores) y 6 (plantillas) primero, porque no necesitan arte nuevo. Después 2 (reposo por código), y el resto conforme llegue el arte.

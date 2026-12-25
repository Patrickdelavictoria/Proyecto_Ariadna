# Formato de efectos (lo entiende el motor de la página)

Una habilidad u objeto puede tener `"efectos": [ ... ]`. Cada efecto:
{ "cuando": "al_golpear" | "al_usar" | "al_recibir_golpe" | "inicio_turno",
  "si": { "objetivo_tiene": "Six" } | { "yo_tengo": "Furia" } | { "prob": 25 } | { "vida_objetivo_bajo": 30 },   (opcional)
  "a": "objetivo" | "yo",   (opcional, por defecto "objetivo")
  "hacer": [ acciones ] }

- al_golpear: cuando el ataque conecta (no lo esquivaron). al_usar: al usarla, aunque no haga daño.
- al_recibir_golpe: para pasivas (cuando a mí me pegan). inicio_turno: para pasivas (al empezar mi turno).

Acciones:
- { "dano": "1d6", "tipo": "fisico" | "magico" | "verdadero", "elemento": "" }   (verdadero = ignora defensa y no se esquiva)
- { "curar": "2d6" }, { "curar_mana": 5 }, { "curar_energia": 5 }, { "quitar_mana": 5 }, { "quitar_energia": 5 }
- { "estado": { "nombre": "Veneno", "turnos": 3,
     "por_turno": { "dano": "1d4", "curar": 0, "mana": 0, "energia": 0 },
     "mods": { "DEFF": -5, "AGI": 2 },
     "pierde_turno": false, "no_ataca": false, "no_magia": false, "sin_energia": false } }
  (Miedo: "no_ataca": true · Sueño/Aturdido: "pierde_turno": true · bloquear energía: "sin_energia": true)
- { "quitar_estado": "Six" }

Pasivas (siempre activas): "pasivas": [ { "nombre": "", "descripcion": "", "mods": { "PV": 10 }, "mult": { "PV": 3 }, "efectos": [ ... ] } ]

Ejemplo (Pistolagrapadora Six + Seven):
"efectos": [
  { "cuando": "al_golpear", "hacer": [ { "estado": { "nombre": "Seven", "turnos": 999, "malo": true } } ] },
  { "cuando": "al_golpear", "si": { "objetivo_tiene": "Six" }, "hacer": [ { "dano": "67", "tipo": "verdadero" }, { "quitar_estado": "Six" }, { "quitar_estado": "Seven" } ] } ]

Lo que hacen los objetos con mecánica propia está en `src/objetos.js`, por id. Manda sobre el catálogo, también sobre lo que edite un DM.

Esto es todo lo que entiende el motor (`src/motor.js` y sus piezas en `src/motor/`; los efectos están en `src/motor/efectos.js`). Las razas (`src/razas/`) lo usan entero y sirven de ejemplo. Donde se pide una cantidad vale un número o una fórmula: `A` es quien actúa y `B` quien recibe (`A.INT`, `B.PV`…). Los porcentajes se escriben como número: `100` = +100 %.

## Campos de la habilidad

Costes y límites
- `pa`, `pm`, `mana`, `en`, `vida`: lo que cuesta. `"gasta_todo": true` gasta todo lo que quede de PA, maná y energía.
- `"recarga": 5` turnos antes de repetirla · `"usos": 3` por combate · `"dias": 1, "por_dia": 3` usos cada tantos días reales.
- `"requiere": "Botón del Destino"`: hace falta ese estado · `"requiere_reserva"` / `"reserva"`: hace falta o gasta lo acumulado (`"parte": 50` = la mitad; en la fórmula es `RES`).

Daño y alcance
- `"tipo"`: `fisico`, `magico`, `mixto` (usa la media de las dos defensas), `verdadero` (ignora defensa), `cura`, `efecto` o `invocacion`. `"elem": "fuego,luz"`.
- `"alcance": 2` casillas · `"cac": true` cuenta como cuerpo a cuerpo · `"sin_linea": true` no necesita ver al objetivo.
- `"golpes"`: un número o dados (`"1d6"`). `"base": "BASICO"` usa el daño básico del nivel.
- `"objetivo"`: `uno`, `todos`, `aleatorio`, `linea`, `fila`, `cruz` · `"ancho": 3` ensancha la línea · `"estalla": 1` alcanza también a esa distancia del objetivo · `"lado"`: `enemigo`, `aliado`, `yo`, `cualquiera`.
- `"oleadas": [{ "base": "5", "alcance": 1 }, …]`: daño distinto según la distancia · `"reparte_dano": true` lo divide entre los alcanzados.
- `"penetra": { "pct": 20 }`: ignora esa parte de la defensa · `"empuja": { "n": 2, "si": "A.FUE > B.CON" }` · `"carga"`: embestida; `N` son las casillas recorridas.

Formas especiales
- `"elige": [ … ]`: variantes de la misma habilidad; comparten recarga y usos. `"segun": [{ "tengo": "Armadura de Luz", … }]` cambia sola según el estado.
- `"tabla": { "dado": "d(10)", "filas": [{ "h": 3, "n": "Bombas", "hacer": [ … ] }] }`: se tira y vale la primera fila cuyo `h` alcance el resultado.
- `"zona": { "radio": "6", "turnos": 3, "todos" | "aliados" | "enemigos": { … }, "lluvia": { … }, "tabla": { … } }`: campo fijo en el mapa.
- `"crea": { "nombre", "pct" o "pv", "max", "cantidad", "ataques", "fija" }`: invocaciones. `pct` es la parte de las estadísticas del dueño.
- `"centro": "30"`: daño del objetivo elegido cuando `estalla` alcanza a más gente · `"reparte_golpes": true`: el jugador marca a varios enemigos y los golpes se reparten por turnos.
- `"anima": true` con `"crea"`: una acción por cada estructura guardada en la ficha (Rakun) · `"cede": "pv" | "pma" | "pe"`: pasa ese recurso al portador (Buki).
- Acciones según lo que guarda la ficha (`variantes` en `src/raciales.js`): `"tributo": true` una por cada Tributo Dorado, que se gasta (Hobbit) · `"saca": { … }` saca los monstruos guardados (`"guardable": true` en `crea` los guarda al cerrar) · `"fabrica": true` y `"lluvia": { … }` una por poción conocida (Shironezumi) · `"colas": 1` necesita colas (Kitsune) · `"falta"`: por qué no se puede.
- `"pide": [{ "nombre": "Espada", "vida": 10, "max": 30, "arma": { … } }]`: el jugador elige cuánto de cada opción (cuesta `vida`, `mana` o `en` por unidad; `de` y `paso` son el valor inicial y el salto de los botones). `Q` es el total elegido, en `base` y en los efectos. Con `arma`, cada unidad es un golpe con esos datos; `"suelta": true` hace un ataque por unidad.
- `"cara": "adorable" | "mal"`: solo con esa personalidad activa (Hamusuta).
- `"nota"`: lo que el DM aplica a mano. Se enseña en la ficha.

## Solo para criaturas

- `"abre": 8`: la usa en cuanto tiene un rival a esas casillas (invocar, potenciarse, abrir una zona); pide `"lado": "yo"` · `"ia": false`: solo la usa el DM a mano.
- `resistencias`, `debilidades` e `inmunidades` se escriben como en las cartas: «20% de reducción al daño de Fuego», «Daño de Agua», «Sangrado», «Daño Crítico». Sin porcentaje, resistir es la mitad; ser débil, el doble.

## Más acciones de los efectos

- `"grupo"` en lugar de `"a"`: `aliados`, `otros`, `enemigos`, `junto`, `herido`, `cercano`, `enemigo_azar`, `caido`; con `"radio"` y `"max"`.
- `{ "escudo": "B.PV*0.2", "turnos": 2 }` · `{ "curar_golpe": 100 }` y `{ "dano_golpe": 5 }` (% del daño hecho) · `{ "revive": 30 }` · `{ "roba": 10 }` · `{ "quitar_estado": "malos" }` (o una lista).
- `{ "pierde_max": "A.PV*0.1", "motivo": "…" }`: PV máximos menos para siempre · `{ "prision": "A.PV", "estado": { … } }`: raíces con esos PV que sueltan al atrapado si las rompen · `{ "sacrifica_colas": 1 | "todas" }` · `{ "fabrica": true }`.
- `{ "golpe": { … } }`: otro ataque completo, que se puede esquivar · `{ "azar": 30, "hacer": [ … ] }` · `{ "uno_de": [ … ] }` · `"veces"`.
- Condiciones nuevas de `"si"`: `{ "ataque": { "solo": "mano" } }`, `{ "vence": "A.FUE >= B.FUE" }`, `{ "cerca": 1 }`, `{ "cada": 2 }`. `"cuando"` admite también `al_esquivar`.

## Campos de las pasivas

- `"dano"`, `"recibe"`: `{ "pct": 50, "solo": "fisico" | "magico" | "mixto" | "arma" | "mano" | "habilidad", "elem": ["agua"], "con": "embestida", "ambiente": "luna creciente" }`. Las pasivas se multiplican entre sí.
- `"mods"`, `"mult"`, `"suma"`: cambian estadísticas y valores derivados (`suma` admite fórmulas).
- `"condicion": [{ "si": "VIDA <= 50", … }]`: solo mientras se cumpla (`VIDA`, `ENERG`, `RONDA`, `si_tengo`, `si_no`) · `"umbral": { "bajo": 50, "estado": { … } }`: se dispara al bajar de ese % de vida.
- `"aura": { "radio": 7, "lado": "aliado", "yo": true, … }`: lo mismo, para quien esté cerca · `"cuenta": { "lado", "radio", "max" }`: cuántos hay (`N` en las fórmulas).
- `"duelo": 3`: las habilidades hacen el 300 % contra el primer enemigo golpeado (+200 %, que se suma con el +100 % de la raíz espiritual: 400 %, no 600 %); no cuentan el golpe básico ni los ataques de arma. Golpear a otro lo rompe hasta eliminar a los extra.
- `"critico": 50`: tras un crítico, al acabar el turno dispara a quien lo recibió ese porcentaje del daño del turno.
- `"descanso": 3` (recupera el triple al dormir) · `"inmune_hasta": 4` (la inmunidad solo vale hasta ese rango).
- `"inmune": ["veneno"]` · `"esq"`, `"esq_primera"` (multiplican la esquiva) · `"parry"` · `"repite"` · `"reserva"` · `"revive"` · `"zancada"` (casillas por PM) · `"firme"` (no lo empujan) · `"construye"` (mejora sus invocaciones) · `"aprende"` (Ex-Machina).
- `"otorga": [ … ]`: acciones que se usan como activas.
- `"dualidad": 12` (horas que dura cada personalidad) · `"almacen": 50` (tipos de material que guarda aparte).
- `"sin_emboscada": true` (Neko) · `"colas": { "max": 9, "cada": 7 }` y `"polvo": 100` (lo que da la ficha con los días) · `"tirada": { "rastreo": 3 }` (botones de tirada del DM) · `"vampiro": true` (mordida fuera de combate).

## Campos de un estado

- Los de las pasivas (`dano`, `recibe`, `mods`, `mult`, `suma`, `penetra`, `efectos`) y además:
- `"malo": true` lo pueden limpiar · `"acumula": true` se suma en vez de renovarse · `"luego": [ … ]` lo que pasa al terminar · `"fragil": "ataque" | "control"` cuándo se interrumpe.
- `"pierde_turno"`, `"inmovil"`, `"no_ataca"`, `"no_magia"`, `"sin_mana"`, `"sin_energia"`, `"solo_basico"` · `"falla": 25` % de fallar · `"desvario": "azar"` ataca a cualquiera.
- `"siguiente": 50`: solo potencia el próximo ataque · `"escudo"`, `"refleja"`, `"desvia"` (`"desvia_menores": true` deja pasar los de área; `"mayores"` desvía todos), `"senuelos"`.
- `"dias": 3` o `"meses": 1`: dura eso en tiempo real, sigue tras la pelea y se guarda en la ficha (el DM lo puede quitar) · `"solo_puede": "mordi|…"` con `"mientras": "Constricción"`: limita las acciones mientras alguien tenga ese estado suyo.
- `"luz": 6`: ilumina esas casillas alrededor de quien lo tiene (solo visual).
- `"mantiene": { "mana": 15, "sube": 5 }`: cobra maná cada turno · `"crece": 5` su daño aumenta · `"libera": 30` % de soltarse por turno.
- `"dano_cac": 50`: % de daño extra en cuerpo a cuerpo · `"elem_cac": "electricidad"`: cambia el elemento de esos ataques.
- `"del_golpe": 10`: pierde por turno ese % del daño que lo provocó (`"del_golpe_en"`, en energía).

## Conducta de una especie (`especie`, en su ficha de `lore/maple.json`)

El formulario del catálogo no la enseña, pero la conserva al editar la criatura. Hoy solo la usa la Viruta.

- `"mansa": true`: no ataca hasta que la agreden, y entonces va solo contra quien empezó · `"golpes": 4`: hasta esos golpes básicos por turno, uno por PA y con una sola tirada.
- `"manada": "bandada"`: atacar a una es atacarlas a todas. Entran en la pelea las de su bandada que estén a 20 casillas. La palabra es la que sale en el registro.
- `"doma": "Bestia"`: raíz espiritual que hace falta para llevársela (`src/mascotas.js`).
- `"colores": { "negra": 80, "blanca": 10 }`: cuántas hay de cada uno. El primero es el corriente. Cada color necesita su hoja (`docs/CHIBI.md`).
- `"botin": { "pct": 1, "seguro": 1 }`: por cada nivel de más, sube ese % lo que puede soltar y esa cantidad lo que suelta siempre.

## Campos de los objetos (`src/objetos.js`)

- Arma: `"alcance": 4` casillas · `"municion": 60` (id del objeto que gasta). Ese objeto lleva `"disparos": 67` (usos por unidad) y `"balas": true` (solo se gasta disparando).
- Consumible: `"disparos": 3` usos por unidad · `"radio": 5` fuera de pelea alcanza también a los compañeros a esas casillas.
- Libro: `"ensena": [ { "codigo": "MAG-BASICA-ACT-001" } | { habilidad completa } ]`: lo que aprende para siempre quien lo usa. Sin `ensena`, queda pendiente y lo registra el DM.
- `"habilidades": [ … ]`: acciones que da en pelea. Con `"tope": 8` cada una lleva su propia cuenta por caja · `"contra": { "pct": 10, "casilla": 10, "rareza": 2 }`: respuesta a un ataque a distancia; devuelve ese % del daño más otro por casilla.
- `"pasivas"`: `"desvio": { "prob": 5, "rareza": 2 }` desvía ataques a distancia de hasta esa rareza (1 = Común).
- También en `"pasivas"`: `"velocidad": 15` anda ese % más rápido por el mapa (50 como mucho entre todo lo que lleve; no cambia los PM) · `"ahorro_pa": 10` cada acción de la pelea devuelve ese % de los PA que gastó. Se junta por centésimas y se cobra al completar 1 PA.
- `"suerte": { "bono": 67, "usos": [6, 7] }`: suma al d100 del próximo contenedor; los usos se sortean.
- En `"crea"`: `"fijo": { "PMA": 500 }` valores que no salen de las estadísticas · `"dura": 3` turnos antes de desvanecerse.
- Acción `{ "cuenta": "Micelunara", "hasta": 5, "hacer": [ … ] }`: se cumple en ese golpe · estado `"sin_recuperar_en": true`: no recupera energía de ninguna forma.

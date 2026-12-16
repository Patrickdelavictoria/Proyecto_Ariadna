// Instrucciones para pedirle a una IA (ChatGPT, Claude…) que convierta una ficha o un cartel
// en el JSON que acepta el editor del catálogo. El DM las copia desde la página.
// Objetos y criaturas: texto del proyecto de Maple (maplehugs/backrooms-rpg), con sus reglas de efectos.
export const ITEM_PROMPT = `Genera el ítem en este JSON exacto, sin texto extra.
"slot" es dónde se equipa: casco, cara, armadura, capa, hombrera, guantes, cinturon, piernas, botas, anillo, pulsera, mano, dosmanos, pesada, secundaria, foco, reliquia, talisman, especial, o "" si no se equipa.
Si es un arma, "dano_base" (ej. "3d4") y "coste" son su ataque; desde/alcanza/lado/objetivo dicen a quién llega.
"bonificaciones" usa FUE CON AGI DES INT SAB CAR o PV PMA PE ATKF ATKM DEFF DEFM ESQ PREF PREM INI PA PM.
"consumible" solo si se gasta al usarlo (pociones, comida): lo que restaura, y sus "habilidades" son lo que hace al usarlo en pelea; si no se gasta, null.
"ensena" solo en libros de habilidad o de clase: las habilidades que aprende para siempre quien lo usa, cada una con el mismo formato que "habilidades". Si la carta no dice cuál enseña, déjalo vacío.
Habilidades: desde = fila desde la que se puede usar; alcanza = a qué fila llega; lado = a quién (enemigo, aliado o yo); objetivo = uno, toda la fila, todos, o aleatorio (cada golpe cae en uno al azar); golpes = cuántas veces pega; dano_base acepta dados tipo "3d4". Para invocar: tipo "invocacion", invoca = nombre exacto de una criatura del bestiario, cantidad.
{
  "nombre": "", "identificador": "", "descripcion": "", "tipo": "Arma", "subtipo": "Espada", "clasificacion": "Arma singular", "slot": "mano",
  "rareza": "Común|Raro|Excepcional|Extraordinario|Superior|Heroico|Reliquia|…|Error404", "rango": "F", "estado": "Estable", "origen": "", "obtencion": "",
  "dano_base": "", "tipo_dano": "Físico (cortante)", "critico": "Según reglas del sistema", "peso": "",
  "coste": { "pa": 1, "pm": 0, "mana": 0, "energia": 0 },
  "desde": "vanguardia", "alcanza": "vanguardia", "lado": "enemigo", "objetivo": "uno",
  "efecto_base": "", "efectos_secundarios": "", "propiedades": "",
  "bonificaciones": [ { "stat": "ATKF", "valor": 0 } ],
  "habilidades": [],
  "elemento": "", "usos": "Sin límite", "recuperacion": "No aplica",
  "consumible": null, "ensena": [],
  "efectos": [], "pasivas": [],
  "info": [ "" ]
}
EFECTOS (opcional, en cada habilidad o ítem): "efectos": [ { "cuando": "al_golpear|al_usar|al_recibir_golpe|inicio_turno", "si": { "objetivo_tiene": "Six" | "yo_tengo": "Furia" | "prob": 25 | "vida_objetivo_bajo": 30 }, "a": "objetivo|yo", "hacer": [ ...acciones ] } ]
Acciones: { "dano": "1d6", "tipo": "fisico|magico|verdadero" } · { "curar": "2d6" } · { "curar_mana": 5 } · { "curar_energia": 5 } · { "quitar_mana": 5 } · { "quitar_energia": 5 } · { "quitar_estado": "Veneno" }
· { "estado": { "nombre": "Miedo", "turnos": 2, "por_turno": { "dano": "1d4", "curar": 0, "mana": 0, "energia": 0 }, "mods": { "DEFF": -5, "AGI": 2 }, "no_ataca": true, "pierde_turno": false, "no_magia": false, "sin_energia": false } }
Ejemplos: Miedo = "no_ataca": true · Sueño/Aturdido = "pierde_turno": true · Veneno = "por_turno": { "dano": "1d4" } · Silencio = "no_magia": true.
Habilidad tipo "efecto" = no hace daño directo, solo aplica sus efectos (buffs, debuffs, estados).
PASIVAS (siempre activas, de criaturas, ítems equipados o habilidades con "pasiva": true): "pasivas": [ { "nombre": "", "descripcion": "", "mods": { "PV": 10 }, "mult": { "PV": 3 }, "efectos": [ ... ] } ]
Lo que no quepa en este formato, escríbelo claro en "notas" para que la DM lo aplique a mano.`;
export const CREATURE_PROMPT = `Genera la criatura en este JSON exacto, sin texto extra. NO calcules vida, maná, energía ni stats derivadas: solo los 7 atributos base. Las habilidades gastan maná (mágicas) o energía (físicas).
{
  "nombre": "", "apodo": "", "tipo": "Fauna", "nivel": 1, "raza": "",
  "descripcion": "",
  "peligrosidad": 0, "clasificacion": "Inofensivo", "clasificacion_desc": "",
  "amenaza": { "hostilidad": 0, "fisica": 0, "magica": 0, "mental": 0, "biologica": 0, "radiologica": 0, "anomala": 0, "ambiental": 0, "espacial": 0, "temporal": 0, "social": 0, "parasitaria": 0 },
  "fisico": { "tamano": "", "altura": "", "longitud": "", "anchura": "", "peso": "", "apariencia": "" },
  "stats": { "FUE": 0, "CON": 0, "AGI": 0, "DES": 0, "INT": 0, "SAB": 0, "CAR": 0 },
  "crecimiento": { "FUE": 0, "CON": 0, "AGI": 0, "DES": 0, "INT": 0, "SAB": 0, "CAR": 0 },
  "habilidades": [ { "nombre": "", "tipo": "fisico|magico|cura|invocacion", "pa": 1, "mana": 0, "energia": 0, "dano_base": "1d6", "dificultad": 0, "golpes": 1, "desde": "vanguardia|retaguardia|cualquiera", "alcanza": "vanguardia|retaguardia|ambas", "lado": "enemigo|aliado|yo", "objetivo": "uno|fila|todos|aleatorio", "invoca": "", "cantidad": 1, "elemento": "", "descripcion": "" } ],
  "resistencias": [], "debilidades": [], "inmunidades": [], "efectos_especiales": [],
  "comportamiento": { "temperamento": "", "hacia_humanos": "", "hacia_criaturas": "", "inteligencia": "", "en_combate": "", "fuera_combate": "" },
  "domesticacion": { "domesticabilidad": 0, "montura": 0, "observaciones": "" },
  "habitat": { "habitat": "", "distribucion": "", "frecuencia": "", "organizacion": "", "actividad": "" },
  "loot": [ { "objeto": "", "rareza": "Común", "cantidad": 1, "probabilidad": 100 } ],
  "notas_dm": []
}
Habilidades: desde = fila desde la que se puede usar; alcanza = a qué fila llega; lado = a quién (enemigo, aliado o yo); objetivo = uno, toda la fila, todos, o aleatorio (cada golpe cae en uno al azar); golpes = cuántas veces pega; dano_base acepta dados tipo "3d4". Para invocar: tipo "invocacion", invoca = nombre exacto de una criatura del bestiario, cantidad.
crecimiento = cuánto sube cada atributo por cada nivel arriba de su nivel base (para usar la misma criatura más fuerte).
Loot: "objeto" es el nombre exacto de un ítem; para loot al azar usa "objeto": "aleatorio" y la rareza (o "tier 2" = Raro).
EFECTOS (opcional, en cada habilidad o ítem): "efectos": [ { "cuando": "al_golpear|al_usar|al_recibir_golpe|inicio_turno", "si": { "objetivo_tiene": "Six" | "yo_tengo": "Furia" | "prob": 25 | "vida_objetivo_bajo": 30 }, "a": "objetivo|yo", "hacer": [ ...acciones ] } ]
Acciones: { "dano": "1d6", "tipo": "fisico|magico|verdadero" } · { "curar": "2d6" } · { "curar_mana": 5 } · { "curar_energia": 5 } · { "quitar_mana": 5 } · { "quitar_energia": 5 } · { "quitar_estado": "Veneno" }
· { "estado": { "nombre": "Miedo", "turnos": 2, "por_turno": { "dano": "1d4", "curar": 0, "mana": 0, "energia": 0 }, "mods": { "DEFF": -5, "AGI": 2 }, "no_ataca": true, "pierde_turno": false, "no_magia": false, "sin_energia": false } }
Ejemplos: Miedo = "no_ataca": true · Sueño/Aturdido = "pierde_turno": true · Veneno = "por_turno": { "dano": "1d4" } · Silencio = "no_magia": true.
Habilidad tipo "efecto" = no hace daño directo, solo aplica sus efectos (buffs, debuffs, estados).
PASIVAS (siempre activas, de criaturas, ítems equipados o habilidades con "pasiva": true): "pasivas": [ { "nombre": "", "descripcion": "", "mods": { "PV": 10 }, "mult": { "PV": 3 }, "efectos": [ ... ] } ]
Lo que no quepa en este formato, escríbelo claro en "notas" para que la DM lo aplique a mano.`;
export const RECIPE_PROMPT = `Genera la receta en este JSON exacto, sin texto extra. Usa el nombre exacto de cada objeto como aparece en el catálogo.
{
  "nombre": "",
  "notas": "",
  "ingredientes": [ { "objeto": "", "cant": 1 } ],
  "resultado": { "objeto": "", "cant": 1 }
}`;
export const LOOT_PROMPT = `Convierte el cartel de este contenedor en este JSON exacto, sin texto extra.
"table" es la tabla del d100: una línea por número o rango, del 1 al 100 sin huecos ni repetidos, por ejemplo "1: Mimic", "2-5: Nada", "6: Consumible Raro (2)", "7: 1d20 monedas de cobre".
Premios que el juego entiende solos: Nada / Vacío · Mimic · Explosión · Máquina descompuesta · Maldición permanente (1d4) · Bendición permanente (1d4) · "1d20 monedas de cobre|plata|oro" · "Consumible|Arma|Armadura|Joyería|Libro de Habilidad <Rareza> (n)" donde n es el rango 1–6 (Común, Raro, Excepcional, Extraordinario, Superior, Heroico) · "<Otro contenedor> (Evolución)".
Si las probabilidades del cartel no suman 100, ajústalas y explica qué cambiaste en "note".
{
  "name": "", "apparition": "", "description": "",
  "cost": { "cobre": 0, "plata": 0, "oro": 0, "energia": 0, "mana": 0 },
  "once": true, "mimic": "Cartomimic", "mimicBonus": 0,
  "note": "",
  "table": "1: Mimic\n2-40: Nada\n41-100: Consumible Común (1)"
}`;

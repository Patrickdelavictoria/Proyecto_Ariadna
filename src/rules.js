// Sistema de reglas de Ariadna, portado del proyecto de Maple (maplehugs/backrooms-rpg):
// estadísticas, fórmulas derivadas, inventario con 36 casillas de equipo, habilidades y recetas.
// El catálogo (objetos, criaturas, recetas, fórmulas) vive en lore/maple.json.
import { visual } from "./visual.js";
import fs from "node:fs";
import { conMecanica } from "./objetos.js";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate } from "./formula.js";
import { bloqueado, aplicarPlantilla, cleanAvatar, lookOf } from "./chibi.js";
import { crear, pasivaRaiz, sobrevivir } from "./creacion.js";
import { MECANICAS, acciones, codeOf, darRaciales, esPocion, racial, variantes } from "./raciales.js";

export const STATS = ["FUE", "CON", "AGI", "DES", "INT", "SAB", "CAR"];
export const STAT_NAMES = { FUE: "Fuerza", CON: "Constitución", AGI: "Agilidad", DES: "Destreza", INT: "Inteligencia", SAB: "Sabiduría", CAR: "Carisma" };
// Orden de los bonos en src/catalog.json (transcripción de «Razas jugables»).
const CATALOG_ORDER = ["FUE", "AGI", "DES", "CON", "INT", "SAB", "CAR"];

// Las 36 casillas equipables («Sistema de espacios equipables»).
const group = (g, type, label, n = 1) => Array.from({ length: n }, (_, i) => ({ key: n > 1 ? type + (i + 1) : type, label: n > 1 ? label + " " + (i + 1) : label, group: g, type }));
export const SLOTS = [
  ...group("Cabeza", "casco", "Casco / corona"), ...group("Cabeza", "cara", "Facial"),
  ...group("Cuerpo", "armadura", "Armadura"), ...group("Cuerpo", "capa", "Capa / espalda"),
  { key: "hombro_i", label: "Hombrera izq.", group: "Cuerpo", type: "hombrera" }, { key: "hombro_d", label: "Hombrera der.", group: "Cuerpo", type: "hombrera" },
  ...group("Cuerpo", "guantes", "Guantes"), ...group("Cuerpo", "cinturon", "Cinturón"), ...group("Cuerpo", "piernas", "Piernas"), ...group("Cuerpo", "botas", "Botas"),
  ...group("Joyería", "anillo", "Anillo", 8), ...group("Joyería", "pulsera", "Pulsera", 2),
  { key: "mano1", label: "Mano 1", group: "Armas", type: "mano" }, { key: "mano2", label: "Mano 2", group: "Armas", type: "mano" },
  ...group("Especiales", "foco", "Foco / grimorio"), ...group("Especiales", "reliquia", "Reliquia", 5), ...group("Especiales", "talisman", "Talismán", 5), ...group("Especiales", "especial", "Especial", 3)
];
// Un arma pesada ocupa las dos manos; un escudo, una.
export const slotKeys = (type) => (type === "secundaria" ? slotKeys("mano") : ["dosmanos", "pesada"].includes(type) ? ["mano1", "mano2"] : SLOTS.filter((s) => s.type === type).map((s) => s.key));

// Objetos propios de Ariadna (equipo inicial de la demo original). No están en el catálogo de Maple.
const BUILTIN = {
  apple: { id: "apple", img: "/media/items/apple.webp", nombre: "Manzana de las Esencias Raciales", descripcion: "Al comerla ofrece cinco razas al azar. Un solo uso por ficha.", tipo: "Consumible", rareza: "Único", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  lamp: { id: "lamp", img: "/media/items/lamp.webp", nombre: "Linterna", descripcion: "Una linterna común.", tipo: "Herramienta", rareza: "Común", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  bag: { id: "bag", img: "/media/items/bag.webp", nombre: "Mochila", descripcion: "Equipo de transporte.", tipo: "Herramienta", rareza: "Común", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  water: { id: "water", img: "/media/items/water.webp", nombre: "Agua", descripcion: "Una botella de agua.", tipo: "Consumible", rareza: "Común", slot: "", consumible: { pv: 0, mana: 0, energia: 0 }, bonos: [], habilidades: [], pasivas: [], efectos: [] }
};

// Premios de los gachas (rareza Error404) y objetos con ficha propia (Botas Excalibur, Caramelo de Idiomas). Efectos: caramelo de atributo = +1 permanente a esa estadística;
// punto libre = +1 punto para asignar; nivel = +1 nivel; dado de la segunda jugada = repetir una tirada de gacha.
const candy = (stat, name, hue) => ({ id: "caramelo_" + stat, nombre: "Caramelo de " + name, img: "/media/gachas/r-fuerza.webp", hue, descripcion: "Caramelo anómalo que aumenta " + name + " de forma permanente al consumirlo (+1).", tipo: "Consumible", subtipo: "Caramelo de atributo", rareza: "Error404", slot: "", efecto: { stat }, bonos: [], habilidades: [], pasivas: [], efectos: [] });
const special = (id, nombre, img, descripcion, efecto = null, extra = {}) => ({ id, nombre, img, descripcion, tipo: "Especial", rareza: "Error404", slot: "", efecto, bonos: [], habilidades: [], pasivas: [], efectos: [], ...extra });
export const GACHA_ITEMS = Object.fromEntries([
  candy("FUE", "Fuerza", 0), candy("CON", "Constitución", 25), candy("AGI", "Agilidad", 110), candy("DES", "Destreza", 265),
  candy("INT", "Inteligencia", 200), candy("SAB", "Sabiduría", 50), candy("CAR", "Carisma", 320),
  special("caramelo_libre", "Caramelo de Punto Libre", "/media/gachas/punto-libre.webp", "Otorga 1 punto de atributo libre para asignar a cualquier estadística.", { libre: 1 }),
  special("caramelo_nivel", "Caramelo de Nivel", "/media/items/caramelo-nivel.webp",
    "Un enigmático caramelo de origen desconocido, clasificado como un error del sistema. Está vinculado directamente al alma del usuario y le permite subir de nivel sin ninguna limitación, ignorando requisitos de experiencia, progresión o bloqueos de nivel.",
    { nivel: 1 }, {
      subtipo: "Consumible / Especial", rango: "S", identificador: "ITM-ERR-4047", ficha: "/media/items/ficha-caramelo-nivel.webp",
      efecto_base: "Sube tu nivel en +1 de forma inmediata. No requiere experiencia (EXP) y no tiene límite de nivel.",
      efectos_secundarios: "Vinculado al alma. Un solo uso: no se puede reutilizar, replicar ni acumular. Coste: 0 PA, 0 PM, 0 maná, 0 energía.",
      propiedades: "Presentación: caramelo envuelto en papel de apariencia digital, con el símbolo «LV↑». Color iridiscente con efecto de glitch (rosa, morado y cian). Peso ≈ 5 g. Ítem de origen anómalo (Error 404)."
    }),
  special("dado_segunda", "Dado de la Segunda Jugada", "/media/gachas/dado-segunda.webp", "Permite repetir una tirada de dados de cualquier ruleta una vez (no acumulable). Se usa desde la ruleta, justo después de tirar.", { reroll: true }),
  special("dado_absoluto", "Dado del Juego Absoluto", "/media/gachas/r-absoluto.webp", "Premio del evento Rey Mimic. Efecto pendiente de definir por dirección."),
  special("carta_creativa", "Carta Creativa de Habilidad Racial", "/media/items/carta-creativa.webp",
    "Una carta anómala de origen desconocido, obtenida exclusivamente del Rey Mimic. Permite desbloquear o crear una habilidad única y afín a tu raza, alineada con sus características, origen y potencial. Su efecto no es genérico: se adapta a tu esencia racial y otorga una habilidad personalizada y permanente.",
    { carta: "creativa" }, {
      subtipo: "Consumible / Desarrollo de habilidad", rango: "EX", identificador: "ITM-404-RAC-0001", ficha: "/media/items/ficha-carta-creativa.webp",
      efecto_base: "Al usarla, el DM (GM o Semi GM) diseña o desbloquea contigo una habilidad racial única, que se integra de forma permanente en tu ficha.",
      efectos_secundarios: "Un solo uso, sin coste. Vinculada al alma: no se puede replicar, copiar ni transferir. Solo se aplica a tu raza actual y requiere la aprobación del DM.",
      propiedades: "Sirve para crear habilidades exclusivas, ramificaciones o variantes raciales. La habilidad otorgada es oficial y forma parte de tu progreso; su diseño debe respetar la lógica, el equilibrio y la temática de la raza."
    }),
  special("carta_aprendizaje", "Carta de Aprendizaje Racial Externa Adaptativa", "/media/items/carta-aprendizaje.webp",
    "Una carta anómala vinculada al alma que te permite crear una habilidad propia inspirada en una habilidad vista de otra raza jugable. No copia la habilidad original: la adapta e interpreta según tu raza, características y potencial.",
    { carta: "aprendizaje" }, {
      subtipo: "Consumible / Carta de aprendizaje", rango: "EX", identificador: "ITM-ERR-4404", ficha: "/media/items/ficha-carta-aprendizaje.webp",
      efecto_base: "Observa una habilidad activa de otra raza jugable, avisa al DM y usa la carta: obtienes una nueva habilidad racial inspirada en ella y adaptada a tu raza.",
      efectos_secundarios: "Un solo uso, sin coste. La habilidad aprendida debe ser activa. No aumenta el límite de habilidades de tu raza: sin espacio libre no puedes usarla, y no permite borrar habilidades para sustituirlas. Puede aprenderse de cualquier rango, pero el rango final se ajusta al de tu raza.",
      propiedades: "Requiere supervisión del DM / Narrador. Vinculada al alma: permanece contigo aunque mueras, hasta que la uses. No es transferible ni negociable. Carta luminiscente con siluetas de varias razas, un símbolo de ADN y el código «Error 404»."
    }),
  {
    id: "botas_excalibur", nombre: "Botas Excalibur", img: "/media/items/botas-excalibur.webp", ficha: "/media/items/ficha-botas-excalibur.webp", pieza: "botas-excalibur",
    descripcion: "Botas legendarias forjadas para quienes pueden devolver la ofensiva con sus propios pies. Canalizan la técnica «Excalibur», una maniobra de contraataque capaz de interceptar y regresar ataques a distancia con una patada de fuerza concentrada, digna del poder de un rey.",
    tipo: "Botas", subtipo: "Contraataque", clasificacion: "Equipo / Reflejo / Proyectiles", identificador: "EQ-RAR-0318",
    rareza: "Raro", rango: "SS", slot: "botas", peso: "Ligero", elemento: "Física / Reflejo",
    efecto_base: "Agilidad +20 mientras estén equipadas. Habilidad activa «Excalibur» (contraataque), 2 veces por combate.",
    efectos_secundarios: "Excalibur devuelve un proyectil o ataque a distancia (físico o mágico) a su dueño. Daño devuelto = 10 % del daño original + 10 % por cada casilla que recorra el ataque devuelto (sin límite). Coste: 1 PA y 15 % de la vida máxima, +15 % por cada nivel de rareza distinto al de las botas.",
    propiedades: "Solo funciona contra ataques a distancia o proyectiles. Contraataque de alta precisión. Usos de la habilidad: 2 por combate.",
    bonos: [{ src: "", stat: "AGI", val: 20 }],
    habilidades: [{
      id: "excalibur", name: "Excalibur", tipo: "efecto", pa: 1, pm: 0, mana: 0, en: 0, base: "0", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno",
      desde: "cualquiera", alcanza: "ambas", efectos: [], pasivas: [], pasiva: false, rareza: "Raro", rango: "SS",
      desc: "Contraataque: patea de regreso un proyectil o ataque a distancia. Daño devuelto = 10 % del daño original + 10 % por casilla recorrida. Coste: 1 PA y 15 % de la vida máxima. 2 usos por combate.",
      notas: "El motor no calcula el daño devuelto ni el coste en vida: el DM los aplica a mano."
    }],
    pasivas: [], efectos: [], consumible: null
  },
  {
    // Los regala Caldemora en su diálogo (lore/dialogos.json). Números por confirmar con Diana: docs/PENDIENTES.md.
    id: "tenis_no_paso_nada", nombre: "Tenis Aquí No Pasó Nada", img: "/media/items/tenis-no-paso-nada.webp",
    descripcion: "Tenis negros de suela roja, iguales a los que lleva Caldemora. Los regala a quien no vio nada, sobre todo si estaba mirando. Son perfectos para alejarse con naturalidad de un poste.",
    tipo: "Botas", subtipo: "Calzado deportivo", clasificacion: "Equipo / Movimiento",
    rareza: "Raro", rango: "", slot: "botas", peso: "Ligero", elemento: "",
    origen: "Regalo de Caldemora, a cambio de no hablar de cierto poste.",
    efecto_base: "Caminas un 15 % más rápido por el mapa. En combate, cada acción gasta un 10 % menos de PA.",
    efectos_secundarios: "Lo que ahorras se va juntando durante la pelea. Al completar 1 PA lo recuperas en ese momento. Se guarda de un turno a otro y se pierde al terminar el combate.",
    propiedades: "Ocupan la casilla de botas. No dan estadísticas y ninguna acción sale gratis.",
    bonos: [], habilidades: [], pasivas: [], efectos: [], consumible: null
  },
  {
    id: "caramelo_idiomas", nombre: "Caramelo de Idiomas", img: "/media/items/caramelo-idiomas.webp", ficha: "/media/items/ficha-caramelo-idiomas.webp",
    descripcion: "Un caramelo de aspecto poco apetecible que contiene la esencia lingüística del idioma universal de los Backrooms. Al consumirlo, el usuario adquiere de forma permanente la capacidad de comprender, hablar y comunicarse en el idioma universal, lo que facilita la interacción con la mayoría de razas, facciones y habitantes de los niveles.",
    tipo: "Consumible", subtipo: "Aprendizaje / Idioma", clasificacion: "Caramelo de conocimiento", identificador: "IU-SUP-0316",
    rareza: "Superior", rango: "C", slot: "", elemento: "Información / Lenguaje",
    origen: "Árbol Lingüístico del Nivel Enigmático. Su producción, custodia y distribución están a cargo de la Alianza de Criaturas, que lo da gratis como parte del equipo básico para los recién llegados.",
    efecto_base: "Otorga el idioma universal de los Backrooms: comprensión, habla y escritura.",
    efectos_secundarios: "Ninguno. Un uso (se consume) y no se recupera. Alcance personal.",
    propiedades: "Sabor: vómito, podrido y amargo. No es tóxico ni causa daño. Suele administrarse de forma obligatoria o muy recomendada a los recién llegados. «Nadie quiere un segundo bocado.»",
    efecto: { idioma: "Idioma universal de los Backrooms" },
    bonos: [], habilidades: [], pasivas: [], efectos: [], consumible: null
  }
].map((i) => [i.id, i]));

// Si alguien no tiene con qué atacar, siempre puede dar un golpe: así ninguna pelea se traba.
export const BASIC = { id: "golpe-basico", name: "Golpe", tipo: "fisico", pa: 1, pm: 0, mana: 0, en: 0, base: "1d4", dif: 0, golpes: 1, elem: "", desc: "A mano limpia: siempre disponible", lado: "enemigo", objetivo: "uno", efectos: [], pasivas: [], pasiva: false };
// Daño del golpe básico según el nivel («Sistema de Daño Básico»). La tabla llega a 100; por encima se mantiene la última fila.
export function basico(nivel = 0) {
  if (nivel <= 20) return nivel <= 5 ? "1d4" : nivel <= 10 ? "1d6" : nivel <= 15 ? "1d10" : "1d4+1d6";
  const t = Math.min(16, Math.ceil((nivel - 20) / 5));
  return t % 2 ? (t + 3) / 2 + "d6" : t / 2 + "d6+1d10";
}

// La ropa que trae puesta cada personaje 3D (ropa.json, junto al lore), como objetos: Comunes y sin efecto. «prenda» dice de qué modelo es su figura.
export const prendas = (ropa) => Object.entries(ropa?.personajes || {}).flatMap(([de, p]) => (p.prendas || []).map((x) => ({
  id: x.id, img: "/media/items/ropa/" + x.id.replaceAll("_", "-") + ".webp", nombre: x.nombre, descripcion: x.descripcion || "Ropa de diario. No da ninguna ventaja: solo cambia cómo se ve quien la lleva.",
  tipo: "Ropa", rareza: "Común", slot: x.ranura, prenda: de, bonos: [], habilidades: [], pasivas: [], efectos: [] })));
// Lo que alguien lleva equipado y tiene figura, en el orden de las casillas: es lo que los demás ven de su equipo. De una prenda viaja su id;
// de lo que se dibuja pieza a pieza (equipo3d.json), «id@casilla», porque un anillo, una hombrera o un arma van en un sitio u otro según ella.
export function vestido(s, lore) {
  const vistos = new Set(), l = [];
  for (const { key } of SLOTS) {
    const u = s.equip?.[key], r = u && !vistos.has(u) && s.inv.find((i) => i.uid === u), it = r && itemOf(lore, r);
    if (!it) continue;
    vistos.add(u); // un arma de dos manos ocupa las dos casillas y se cuenta una vez
    if (it.prenda) l.push(it.id);
    else if (lore.figuras?.has(String(it.id))) l.push(it.id + "@" + key);
  }
  return l;
}

export function loadLore(file, catalog) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")), deRopa = path.join(path.dirname(file instanceof URL ? fileURLToPath(file) : file), "ropa.json");
  // Sprite y vista de cada personaje importado (lore/apariencias.json, junto al lore).
  let looks = {};
  try { looks = JSON.parse(fs.readFileSync(path.join(path.dirname(file), "apariencias.json"), "utf8")); } catch {}
  // Lo que se dibuja puesto pieza a pieza (equipo3d.json, junto al lore). Aquí solo hace falta saber cuáles son.
  let figuras = new Set();
  try { figuras = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(path.dirname(deRopa), "equipo3d.json"), "utf8")).objetos)); } catch {}
  const items = new Map(raw.items.map((i) => [i.id, conMecanica(i)]));
  for (const b of [...Object.values(BUILTIN), ...Object.values(GACHA_ITEMS), ...prendas(fs.existsSync(deRopa) ? JSON.parse(fs.readFileSync(deRopa, "utf8")) : null)]) items.set(b.id, conMecanica(b));
  return {
    source: raw.source,
    formulas: raw.formulas,
    rules: raw.rules,
    items,
    figuras,
    creatures: new Map(raw.creatures.map((c) => [c.id, c])),
    recipes: new Map(raw.recipes.map((r) => [r.id, r])),
    characters: new Map(raw.characters.map((c) => [c.id, { ...c, ...(looks[c.id] || {}) }])),
    races: new Map(catalog.races.map((r) => [r.id, r])),
    raceByName: new Map(catalog.races.map((r) => [norm(r.name), r]))
  };
}

export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const uid = () => crypto.randomBytes(6).toString("hex");

export function raceBonos(race, label) {
  return CATALOG_ORDER.map((stat, i) => ({ src: label, stat, val: race.bonus[i] })).filter((b) => b.val);
}

// ---------- ficha ----------
export function newSheet() {
  return {
    version: 2, name: "", img: "", jugador: "", raza: "", raiz: "", clases: "", faccion: "", desc: "", rasgos: "", secuelas: "", aliados: "", notas: "",
    res: "", deb: "", inm: "", nivel: 0, xp: 0, xpMax: 100, dinero: 0, dadosEsq: 1,
    stats: Object.fromEntries(STATS.map((s) => [s, 10])), bonos: [], abilities: [], abEquip: [], recetas: [],
    inv: [{ uid: uid(), item: "bag", cant: 1 }], creacion: {}, // «creacion» marca una ficha por hacer (src/creacion.js)
    equip: {}, cur: null, st: [], dead: false, offer: [], place: null, template: null, notes: "", puntosLibres: 0, vales: {}, pendientes: []
  };
}

// Fichas de la primera versión (raza por id, objetos fijos, salud 100) → versión 2.
export function upgradeSheet(s, lore, damage = 0) {
  if (s?.version === 2) {
    s.vales ||= {};
    s.puntosLibres ??= 0;
    s.pendientes ||= [];
    razaConfirmada(s, lore);
    if (s.raza) darRaciales(s);
    for (const k of ["pesada", "secundaria"]) if (s.equip?.[k]) { // casillas que ya no existen: pasa a una mano libre o vuelve a la mochila
      const free = ["mano1", "mano2"].filter((h) => !s.equip[h]), need = k === "pesada" ? 2 : 1;
      if (free.length >= need) for (const h of free.slice(0, need)) s.equip[h] = s.equip[k];
      delete s.equip[k];
    }
    return s;
  }
  const v2 = newSheet();
  delete v2.creacion;
  v2.name = s?.name || "";
  v2.notes = s?.notes || "";
  v2.place = s?.place ?? null;
  v2.offer = s?.offer || [];
  v2.inv = Object.entries(s?.items || { lamp: 1, bag: 1, water: 2, apple: 1 }).filter(([, n]) => n > 0).map(([item, cant]) => ({ uid: uid(), item, cant }));
  const race = s?.race && lore.races.get(s.race);
  if (race) {
    v2.raza = race.name;
    v2.bonos = raceBonos(race, "Raza " + race.name);
  }
  v2.nivel = Math.max(0, (s?.level || 1) - 1);
  v2.cur = null;
  v2.pendingDamage = damage - (s?.adjustment || 0); // la salud antigua era 100 − daño + ajuste
  return v2;
}

export function sheetFromTemplate(t) {
  const s = newSheet();
  delete s.creacion;
  for (const k of ["name", "img", "vista", "avatar", "jugador", "raza", "raiz", "clases", "faccion", "desc", "rasgos", "secuelas", "aliados", "notas", "res", "deb", "inm", "nivel", "xp", "xpMax", "dinero", "dadosEsq", "stats", "bonos", "abilities", "abEquip", "recetas"]) {
    if (t[k] !== undefined && t[k] !== null) s[k] = structuredClone(t[k]);
  }
  // En la ficha guardamos referencias al catálogo, no copias completas de cada objeto.
  const map = new Map();
  s.inv = t.inv.map((it) => {
    const ref = { uid: it.uid || uid(), item: it.id, cant: it.cant || 1 };
    map.set(it.uid, ref.uid);
    return ref;
  });
  s.equip = Object.fromEntries(Object.entries(t.equip || {}).filter(([, v]) => map.has(v)).map(([k, v]) => [k, map.get(v)]));
  s.cur = { ...t.cur };
  s.place = t.place ?? null;
  s.template = t.id;
  if (t.razaSugerida) s.notes = "Tirada de raza en su hoja: corresponde a " + t.razaSugerida + " en el catálogo (sin confirmar).";
  return s;
}

// Lo que responde el servidor a quien intenta andar, abrir, cruzar o hablar sin PV.
export const CAIDO = "Estás a 0 PV: primero, tu tirada de supervivencia (en tu ficha).";
export const itemOf = (lore, ref) => lore.items.get(ref.item) || ref.custom || null;
export const equippedItems = (s, lore) => [...new Set(Object.values(s.equip || {}))].map((u) => s.inv.find((i) => i.uid === u)).filter(Boolean).map((r) => itemOf(lore, r)).filter(Boolean);

// Objetos con varios usos. `gastado`: los usos ya hechos de la caja abierta (grapas, tarot). `gastos`: lo mismo por cada
// clase de galleta. `usos`: los que le quedan al collar, que se sortean la primera vez.
const tiros = (r, it) => r.cant * it.disparos - (r.gastado || 0);
const deTipo = (r, h) => Math.max(0, h.tope * r.cant - (r.gastos?.[h.id] || 0));
const porTipo = (it) => !!it.habilidades?.some((h) => h.tope);
const quedan = (r, it) => (it.suerte ? r.usos : porTipo(it) ? it.habilidades.reduce((n, h) => n + deTipo(r, h), 0) : it.disparos ? tiros(r, it) : undefined);
export function gastarItem(s, r, it, n, tipo) {
  if (tipo) {
    (r.gastos ||= {})[tipo] = (r.gastos[tipo] || 0) + n;
    if (it.habilidades.every((h) => !deTipo(r, h))) dropItem(s, r, r.cant);
    return;
  }
  if (!it?.disparos) return dropItem(s, r, Math.min(n, r.cant));
  const left = tiros(r, it) - n;
  if (left <= 0) return dropItem(s, r, r.cant);
  r.cant = Math.ceil(left / it.disparos);
  r.gastado = r.cant * it.disparos - left || undefined;
}
function cargador(s, lore, it) {
  if (it.municion == null) return {};
  const r = s.inv.find((k) => k.item === it.municion), caja = lore.items.get(it.municion);
  return r && caja?.disparos ? { item: r.uid, cant: tiros(r, caja), municion: true } : { falta: "Necesitas munición: " + (caja?.nombre || "no está en el catálogo"), municion: true };
}
const weaponAttack = (it, carga = {}) => (it.dano_base ? [{
  // Nombre corto para las de munición: «Disparar Six» se distingue de «Disparar Seven» en un botón de móvil. «corto» lo elige el objeto.
  id: "arma-" + it.id, name: carga.municion ? "Disparar " + (it.corto || it.nombre.split(" ").pop()) : "Atacar con " + (it.corto || it.nombre), tipo: /m[aá]gic/i.test(it.tipo_dano) ? "magico" : "fisico",
  pa: it.coste?.pa ?? 1, pm: it.coste?.pm ?? 0, mana: it.coste?.mana ?? 0, en: it.coste?.energia ?? 0,
  base: it.dano_base, dif: 0, elem: String(it.elemento || "").toLowerCase(), rareza: it.rareza, desc: it.tipo_dano || "", alcanza: it.alcanza, alcance: it.alcance, lado: it.lado || "enemigo", objetivo: it.objetivo || "uno",
  efectos: it.efectos || [], golpes: it.golpes ?? 1, pasiva: false, pasivas: [], ...carga
}] : []);

// Pociones que sabe fabricar (Shironezumi) y, si tiene los ingredientes, de qué montones los saca: [{ it, cant, usa: [{ uid, n, cant }] | null }].
function pocionesDe(s, lore) {
  return s.recetas.map((id) => lore.recipes.get(id)).filter(Boolean).flatMap((rec) => {
    const it = findItemByName(lore, rec.resultado.objeto);
    if (!esPocion(it)) return [];
    const usa = [];
    for (const g of rec.ingredientes) {
      let left = g.cant;
      for (const r of s.inv) {
        const k = itemOf(lore, r);
        if (!left || !k || nkey(k.nombre) !== nkey(g.objeto)) continue;
        const n = Math.min(left, r.cant);
        usa.push({ uid: r.uid, n, cant: r.cant });
        left -= n;
      }
      if (left) return [{ it, cant: rec.resultado.cant, usa: null }];
    }
    return [{ it, cant: rec.resultado.cant, usa }];
  });
}

// Habilidades usables: las equipadas, los ataques de las armas equipadas, las de consumibles y el golpe básico.
// Personalidad activa de un Hamusuta; nada para quien no tenga dos.
const caraDe = (s, lore) => (pasivasOf(s, lore).some((p) => p.dualidad) ? (s.dualidad?.mal ? "mal" : "adorable") : "");
const esMaterial = (it) => !!it && !it.slot && !it.consumible && ["Material", "Recurso", "Herramienta"].includes(it.tipo);
export function abilitiesOf(s, lore) {
  const guarda = { estructuras: s.estructuras, monstruos: s.monstruos, inv: s.inv.map((r) => ({ uid: r.uid, cant: r.cant, it: itemOf(lore, r) })), pociones: pocionesDe(s, lore), cara: caraDe(s, lore) };
  const own = s.abilities.filter((a) => s.abEquip.includes(a.id)).map(racial).flatMap(acciones).flatMap((a) => variantes(a, guarda));
  const gear = equippedItems(s, lore).flatMap((it) => [...weaponAttack(it, cargador(s, lore, it)), ...(it.habilidades || [])]);
  const consumables = s.inv.map((r) => [r, itemOf(lore, r)]).filter(([, it]) => it?.consumible && it.habilidades?.length)
    .flatMap(([r, it]) => it.habilidades.map((h) => (h.tope || it.disparos ? { ...h, item: h.tope ? r.uid + "#" + h.id : r.uid, cant: h.tope ? deTipo(r, h) : tiros(r, it), municion: true } : { ...h, name: h.name + " (" + it.nombre + ")", item: r.uid, cant: r.cant })));
  // Consumibles que solo recuperan PV, maná o energía (curitas, pociones…): en pelea se usan sobre uno mismo.
  // Lo que cuestan en PA está en Reglas («consumoPA»); combat.js lo pone al crear al luchador.
  const restore = s.inv.map((r) => [r, itemOf(lore, r)]).filter(([, it]) => it?.consumible && !it.habilidades?.length && (it.consumible.pv > 0 || it.consumible.mana > 0 || it.consumible.energia > 0))
    .map(([r, it]) => ({ id: "consumo-" + r.uid, name: "Usar " + it.nombre, tipo: "consumo", pa: 1, pm: 0, mana: 0, en: 0, base: "0", dif: 0, golpes: 1, elem: "", desc: [["PV", it.consumible.pv], ["maná", it.consumible.mana], ["energía", it.consumible.energia]].filter(([, v]) => v > 0).map(([k, v]) => "+" + v + " " + k).join(", ") + " · te quedan " + r.cant, lado: "yo", objetivo: "uno", efectos: [], pasivas: [], restore: { pv: it.consumible.pv || 0, pma: it.consumible.mana || 0, pe: it.consumible.energia || 0 }, item: r.uid, cant: r.cant }));
  return [...own, ...gear, ...consumables, ...restore, { ...BASIC, base: basico(s.nivel) }];
}

export function pasivasOf(s, lore) {
  return [...pasivaRaiz(s), ...equippedItems(s, lore).flatMap((it) => it.pasivas || []), ...s.abilities.filter((a) => s.abEquip.includes(a.id)).map(racial).filter((a) => a.pasiva).flatMap((a) => a.pasivas || [])];
}

// Cuánto más rápido anda por el mapa, en %. Solo cambia el ritmo de los pasos en la pantalla de quien lo lleva.
export const velocidadDe = (s, lore) => Math.min(50, pasivasOf(s, lore).reduce((t, p) => t + (p.velocidad || 0), 0));

export function bonosOf(s, lore) {
  return [...s.bonos, ...equippedItems(s, lore).flatMap((it) => (it.bonos || []).map((b) => ({ ...b, src: it.nombre })))];
}

// Estadísticas derivadas (PV, PMA, PE, ATKF…) a partir de las fórmulas del lore.
// e: { stats, nivel, bonos, pasivas, st (estados), mult, fijo }. En pelea, «activos» sustituye a pasivas y estados (auras y zonas incluidas).
export function derive(e, formulas) {
  const on = e.activos || [...(e.st || []), ...(e.pasivas || [])];
  const bon = [...(e.bonos || []), ...on.flatMap((x) => Object.entries(x.mods || {}).map(([stat, val]) => ({ stat, val })))];
  const sum = (k) => bon.reduce((t, b) => t + (b.stat === k ? Number(b.val) || 0 : 0), 0);
  const ctx = { NIVEL: e.nivel ?? 0 };
  for (const k of STATS) ctx[k] = (e.stats?.[k] ?? 0) + sum(k);
  const scale = (base) => { for (const p of on) for (const [k, m] of Object.entries(p.mult || {})) if (k in ctx && STATS.includes(k) === base) ctx[k] = Math.floor(ctx[k] * (typeof m === "number" ? m : evaluate(m, { ...ctx, N: 0 }))); };
  scale(true); // multiplicar Fuerza o Agilidad cambia todo lo que sale de ellas
  for (const [k, f] of Object.entries(formulas)) {
    try {
      ctx[k] = evaluate(f, ctx) + sum(k);
    } catch {
      ctx[k] = 0;
    }
  }
  const plain = { ...ctx };
  for (const p of on) for (const [k, f] of Object.entries(p.suma || {})) ctx[k] = Math.floor((ctx[k] || 0) + evaluate(f, plain));
  if (e.mult && e.mult !== 1) for (const k of ["PV", "PMA", "PE"]) ctx[k] = Math.floor(ctx[k] * e.mult);
  scale(false);
  if (ctx.PV < 1) ctx.PV = 1; // ni un bono negativo ni un estado dejan a nadie sin vida máxima
  return Object.assign(ctx, e.fijo);
}

export const sheetEntity = (s, lore) => ({ stats: s.stats, nivel: s.nivel, bonos: bonosOf(s, lore), pasivas: pasivasOf(s, lore), st: s.st });
export const derived = (s, lore) => derive(sheetEntity(s, lore), lore.formulas);

export const DIA = 864e5;
// El día de la mesa (en la hora de Ciudad de México): lo que dura «hasta el final del día» o se produce «al día».
export const hoy = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
// Estados que siguen vigentes fuera del combate (los que duran días: ver «caduca» en src/motor/comun.js).
export const vigentes = (l) => (l || []).filter((x) => x.caduca > Date.now()).map(({ de, nuevo, ...x }) => x);

// Lo que la raza da con el paso del tiempo: las colas de la Kitsune (una cada 7 días) y el Polvo de Hada (100 g al día).
function conElTiempo(s, lore) {
  if (s.st?.length) s.st = vigentes(s.st);
  const pas = pasivasOf(s, lore), now = Date.now(), c = pas.find((p) => p.colas)?.colas, g = pas.find((p) => p.polvo)?.polvo;
  if (c) {
    s.reservas ||= {};
    if (s.colasDesde == null) { s.colasDesde = now; s.reservas.colas ??= 1; }
    const n = Math.floor((now - s.colasDesde) / (c.cada * DIA));
    if (n > 0) { s.reservas.colas = Math.min(c.max, (s.reservas.colas || 0) + n); s.colasDesde += n * c.cada * DIA; }
    if (s.reservas.colas >= c.max) s.colasDesde = now; // con nueve, la siguiente cuenta desde que pierda alguna
  }
  if (g) {
    const today = hoy(), days = s.polvoDia ? Math.round((Date.parse(today) - Date.parse(s.polvoDia)) / DIA) : 1;
    if (days > 0) {
      let r = s.inv.find((k) => k.item === "custom" && k.custom?.polvo);
      if (!r) s.inv.push(r = { uid: uid(), item: "custom", cant: 0, custom: { id: "custom", polvo: true, nombre: "Polvo de Hada (gramos)", descripcion: "Un Hada produce 100 g al día.", tipo: "Material", slot: "", bonos: [], habilidades: [], pasivas: [] } });
      r.cant += g * days;
    }
    s.polvoDia = today;
  }
}

// Valores actuales; una ficha nueva o migrada empieza con todo al máximo.
export function current(s, lore) {
  conElTiempo(s, lore);
  const d = derived(s, lore);
  if (!s.cur) {
    s.cur = { pv: Math.max(0, d.PV - Math.max(0, s.pendingDamage || 0)), pma: d.PMA, pe: d.PE };
    delete s.pendingDamage;
  }
  return d;
}

// Lo que se envía al navegador: la ficha con objetos, habilidades y recetas resueltos.
export function present(s, lore, { dm }) {
  const d = current(s, lore);
  const inv = s.inv.map((r) => ({ uid: r.uid, cant: r.cant, ...publicItem(itemOf(lore, r)), quedan: quedan(r, itemOf(lore, r) || {}), ...(r.almacen ? { almacen: true } : {}), ...(esMaterial(itemOf(lore, r)) ? { material: true } : {}) }));
  const abilities = s.abilities.map((a) => ({ ...a, ...visual(racial(a)), equipped: s.abEquip.includes(a.id) }));
  const out = {
    ...s, inv, abilities, derived: d, max: { pv: d.PV, pma: d.PMA, pe: d.PE },
    hp: s.cur.pv, recetas: s.recetas.map((id) => lore.recipes.get(id)).filter(Boolean), usable: abilitiesOf(s, lore).map((a) => a.name)
  };
  if (!dm) delete out.notes;
  out.aparienciaCerrada = bloqueado(s);
  out.velocidad = velocidadDe(s, lore) || undefined;
  out.look = lookOf(s, lore, equippedItems(s, lore));
  return out;
}

// Libros: «ensena» son las habilidades que aprende quien lo usa, escritas enteras o por su código ({ codigo }).
// Un libro sin ellas (aleatorio, o que aún no está en el catálogo) no se pierde: queda pendiente para el DM.
export const esLibro = (it) => !!it && (it.ensena?.length > 0 || /^libro de (habilidad|clase|magia)/i.test(it.nombre || ""));
const leccion = (h) => (h.codigo && MECANICAS[h.codigo] ? { ...structuredClone(MECANICAS[h.codigo]), codigo: h.codigo } : h);
const conoce = (s, h) => s.abilities.some((a) => (codeOf(h) ? codeOf(a) === codeOf(h) : norm(a.name) === norm(h.name)));
function leerLibro(s, r, lore, d) {
  const suelto = itemOf(lore, r), it = r.item === "custom" ? findItemByName(lore, suelto.nombre) || suelto : suelto;
  const todas = (it.ensena || []).map(leccion), nuevas = todas.filter((h) => !conoce(s, h));
  if (todas.length && !nuevas.length) throw Object.assign(Error("Ya conoces lo que enseña " + it.nombre + "."), { status: 400 });
  dropItem(s, r);
  if (!todas.length) {
    (s.pendientes ||= []).push({ id: uid(), libro: true, nombre: it.nombre, raza: "" });
    return "Lee " + it.nombre + " · el DM registrará lo que aprende";
  }
  const limite = Math.max(0, Math.floor(d.HAB || 6));
  let guardadas = 0;
  for (const h of nuevas) {
    const a = { ...structuredClone(h), id: uid() };
    s.abilities.push(a);
    if (s.abEquip.length < limite) s.abEquip.push(a.id); else guardadas++;
  }
  return "Lee " + it.nombre + " · aprende " + nuevas.map((h) => h.name).join(", ") + (guardadas ? " (sin espacio para equipar " + guardadas + ")" : "");
}

// Campos de la carta visibles para el dueño, sin las notas internas de habilidades.
export const publicItem = (it) => (it ? {
  clasificacion:it.clasificacion, estado:it.estado, origen:it.origen, obtencion:it.obtencion,
  critico:it.critico, peso:it.peso, coste:it.coste, elemento:it.elemento, usos:it.usos,
  recuperacion:it.recuperacion, info:Array.isArray(it.info)?it.info:[],
  tecnicas:(it.habilidades||[]).map(({name,desc})=>({name,desc})),
  id: it.id, nombre: it.nombre, img: it.img || "", hue: it.hue ?? null, efecto: it.efecto || null, ficha: it.ficha || "", pieza: it.pieza || "", identificador: it.identificador || "", descripcion: it.descripcion || "", tipo: it.tipo || "", subtipo: it.subtipo || "", rareza: it.rareza || "", rango: it.rango || "", slot: it.slot || "", dano_base: it.dano_base || "", tipo_dano: it.tipo_dano || "", efecto_base: it.efecto_base || "", efectos_secundarios: it.efectos_secundarios || "", propiedades: it.propiedades || "", bonos: it.bonos || [], consumible: it.balas || porTipo(it) ? null : it.consumible || null, suerte: it.suerte?.bono, libro: esLibro(it), ensena: (it.ensena || []).map((h) => leccion(h).name).filter(Boolean) } : { nombre: "Objeto desconocido" });

function addItem(s, item, cant) {
  const same = !item.slot && s.inv.find((r) => r.item === item.id);
  if (same) same.cant += cant;
  else s.inv.push({ uid: uid(), item: item.id, cant });
}
function dropItem(s, ref, n = 1) {
  ref.cant -= n;
  if (ref.cant > 0) return;
  s.inv.splice(s.inv.indexOf(ref), 1);
  for (const [k, v] of Object.entries(s.equip)) if (v === ref.uid) delete s.equip[k];
}

const nkey = (s) => norm(s).split(/\s+/).map((w) => w.replace(/s$/, "")).join(" ");
export const findItemByName = (lore, name) => [...lore.items.values()].find((i) => norm(i.nombre) === norm(name)) || [...lore.items.values()].find((i) => nkey(i.nombre) === nkey(name)) || null;
export { addItem, dropItem };

// Estrenar raza: sus bonos y todas sus habilidades. Quien estaba al máximo sigue al máximo.
function takeRace(s, race, lore, before, manzana = false) {
  if (manzana && lore.chibi) aplicarPlantilla(s, lore.chibi, race.name);
  s.bonos.push(...raceBonos(race, "Raza " + race.name));
  darRaciales(s, Math.floor(before.HAB));
  const after = derived(s, lore);
  for (const [k, v] of [["pv", "PV"], ["pma", "PMA"], ["pe", "PE"]]) if (s.cur[k] >= before[v]) s.cur[k] = after[v];
}
// Personajes importados sin raza cuya raza ya confirmó la mesa («razaConfirmada» en lore/maple.json): la reciben una sola vez,
// igual que si la asignara el DM. Nunca cambia una raza que la ficha ya tenga.
function razaConfirmada(s, lore) {
  const race = !s.raza && !s.creacion && s.template != null && lore.raceByName.get(norm(lore.characters.get(s.template)?.razaConfirmada));
  if (!race) return;
  const before = current(s, lore);
  s.raza = race.name;
  s.offer = [];
  if (/^Tirada de raza en su hoja: .*\(sin confirmar\)\.$/.test(s.notes || "")) s.notes = "";
  takeRace(s, race, lore, before);
}
// Experiencia ganada (o perdida). Cada nivel da 3 puntos libres. Devuelve cuántos niveles sube.
export function ganarXp(s, n) {
  const before = s.nivel;
  s.xp = Math.max(0, s.xp + n);
  while (s.xpMax > 0 && s.xp >= s.xpMax) { s.xp -= s.xpMax; subirNivel(s); }
  return s.nivel - before;
}
export function subirNivel(s, n = 1) {
  s.nivel += n;
  s.celebracion = { at: Date.now(), place: s.place };
  s.puntosLibres = (s.puntosLibres || 0) + 3 * n;
}

const clampInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// Operaciones sobre la ficha. Devuelve el mensaje para la actividad o lanza un Error con el motivo.
// ctx: { dm, lore, inFight, nivel }. «nivel», el código de donde está, solo hace falta para la supervivencia.
export function applyOp(s, b, { dm, lore, inFight, nivel }) {
  const fail = (m) => { throw Object.assign(Error(m), { status: 400 }); };
  const d = current(s, lore);
  const ref = (u) => s.inv.find((r) => r.uid === u) || fail("No tiene ese objeto.");
  const busy = () => inFight && fail("No se puede durante una pelea.");
  const op = b.op;

  // ----- jugador -----
  if (!dm && op === "apple") {
    const apple = s.inv.find((r) => r.item === "apple");
    if (!apple || s.raza || s.offer.length) fail("La manzana no está disponible.");
    if (s.creacion) fail("Termina primero de crear tu personaje.");
    dropItem(s, apple);
    if (s.razaElegida) { // la eligió al crear el personaje; hasta ahora seguía siendo humano
      const race = lore.races.get(s.razaElegida);
      s.raza = race.name;
      takeRace(s, race, lore, d, true);
      return "Manzana consumida · deja de ser humano: " + race.name;
    }
    const pool = [...lore.races.keys()];
    s.offer = Array.from({ length: 5 }, () => pool.splice(crypto.randomInt(pool.length), 1)[0]);
    return "Manzana consumida · elección pendiente";
  }
  if (!dm && op === "choose") {
    if (s.raza || !s.offer.includes(b.race)) fail("Esa raza no está entre tus opciones.");
    const race = lore.races.get(b.race);
    s.raza = race.name;
    s.offer = [];
    takeRace(s, race, lore, d, true);
    return "Raza elegida · " + race.name;
  }
  if (!dm && op === "light") {
    if (!s.inv.some((r) => r.item === "lamp")) fail("No tienes linterna.");
    s.lit = !s.lit;
    return s.lit ? "Linterna encendida" : "Linterna apagada";
  }
  if (!dm && op === "crear") return crear(s, b, lore);
  if (op === "sobrevivir") {
    busy();
    return sobrevivir(s, lore, Math.max(1, Math.min(d.PV, Math.floor(evaluate(lore.rules.supervivencia ?? "10", d)))), undefined, nivel);
  }
  if (s.muerto && !(dm && op === "nuevaFicha")) fail("Este personaje murió definitivamente. El DM puede empezar una ficha nueva.");
  if (s.dead && !dm && op === "use" && s.intentos) fail("Está entre la vida y la muerte: primero, su tirada de supervivencia.");
  if (op === "equip") {
    busy();
    const r = ref(b.uid), it = itemOf(lore, r);
    if (!it?.slot) fail("Ese objeto no se equipa.");
    const keys = slotKeys(it.slot);
    if (!keys.length) fail("Ese objeto no tiene casilla de equipo.");
    if (Object.values(s.equip).includes(r.uid)) fail("Ya está equipado.");
    const targets = ["dosmanos", "pesada"].includes(it.slot) ? keys : [b.slot && keys.includes(b.slot) ? b.slot : keys.find((k) => !s.equip[k]) || keys[0]];
    const displaced = new Set(targets.map((k) => s.equip[k]).filter(Boolean));
    for (const [k, v] of Object.entries(s.equip)) if (displaced.has(v)) delete s.equip[k];
    for (const k of targets) s.equip[k] = r.uid;
    return "Equipa " + it.nombre;
  }
  if (op === "unequip") {
    busy();
    const u = s.equip[b.slot] || fail("Esa casilla está vacía.");
    const it = itemOf(lore, ref(u));
    for (const [k, v] of Object.entries(s.equip)) if (v === u) delete s.equip[k];
    return "Se quita " + (it?.nombre || "objeto");
  }
  if (op === "use") {
    busy();
    const r = ref(b.uid), it = itemOf(lore, r);
    if (it?.efecto?.reroll) fail("Este dado se usa desde la ruleta, justo después de una tirada.");
    if (it?.efecto?.stat) {
      dropItem(s, r);
      s.bonos.push({ src: it.nombre, stat: it.efecto.stat, val: 1 });
      return "Consume " + it.nombre + " · " + it.efecto.stat + " +1 permanente";
    }
    if (it?.efecto?.libre) {
      dropItem(s, r);
      s.puntosLibres = (s.puntosLibres || 0) + it.efecto.libre;
      return "Consume " + it.nombre + " · " + s.puntosLibres + " punto(s) libre(s) por asignar";
    }
    if (it?.efecto?.nivel) {
      dropItem(s, r);
      subirNivel(s, it.efecto.nivel);
      return "Consume " + it.nombre + " · sube a nivel " + s.nivel;
    }
    if (it?.efecto?.idioma) {
      const ya = String(s.rasgos || "").includes(it.efecto.idioma);
      if (ya) fail("Ya habla el " + it.efecto.idioma.toLowerCase() + ".");
      dropItem(s, r);
      s.rasgos = (s.rasgos ? s.rasgos.trim() + "\n" : "") + it.efecto.idioma + " (" + it.nombre + ").";
      return "Consume " + it.nombre + " · aprende el " + it.efecto.idioma.toLowerCase();
    }
    if (it?.efecto?.carta) {
      if (!s.raza) fail("Necesitas una raza para usar esta carta.");
      dropItem(s, r);
      s.pendientes ||= [];
      s.pendientes.push({ id: uid(), carta: it.efecto.carta, nombre: it.nombre, raza: s.raza });
      return "Usa " + it.nombre + " · el DM diseñará la habilidad racial (" + s.raza + ")";
    }
    if (esLibro(it)) return leerLibro(s, r, lore, d);
    if (it?.balas) fail("La munición se gasta sola al disparar el arma.");
    if (it && porTipo(it)) fail("Se usan durante una pelea: elige ahí cuál rompes.");
    if (!it?.consumible) fail("Ese objeto no se consume así.");
    const c = it.consumible, before = { ...s.cur };
    s.cur.pv = Math.min(d.PV, s.cur.pv + (c.pv || 0));
    s.cur.pma = Math.min(d.PMA, s.cur.pma + (c.mana || 0));
    s.cur.pe = Math.min(d.PE, s.cur.pe + (c.energia || 0));
    if (s.cur.pv > 0) s.dead = false;
    gastarItem(s, r, it, 1);
    const gained = [["PV", s.cur.pv - before.pv], ["maná", s.cur.pma - before.pma], ["energía", s.cur.pe - before.pe]].filter(([, v]) => v).map(([k, v]) => "+" + v + " " + k);
    // Un consumible sin números (su carta pide un dado, abrir un paquete…) se gasta igual: que conste que falta aplicarlo.
    return "Usa " + it.nombre + (gained.length ? " · " + gained.join(", ") : c.pv || c.mana || c.energia ? "" : " · su efecto lo aplica el DM");
  }
  // Collar Heptaclípso: prepara el bono para el próximo contenedor que abra.
  if (op === "suerte") {
    busy();
    const r = ref(b.uid), it = itemOf(lore, r);
    if (!it?.suerte) fail("Ese objeto no da suerte.");
    if (!Object.values(s.equip).includes(r.uid)) fail("Equípalo primero.");
    if (s.suerte) fail("Ya está activo: se gasta al abrir el próximo contenedor.");
    r.usos ??= it.suerte.usos[0] + crypto.randomInt(it.suerte.usos[1] - it.suerte.usos[0] + 1);
    if (r.usos < 1) fail("Ya no le quedan usos.");
    r.usos--;
    s.suerte = it.suerte.bono;
    return "Activa " + it.nombre + " · +" + it.suerte.bono + " en su próximo contenedor (le quedan " + r.usos + " usos)";
  }
  if (op === "assign") {
    if (!(s.puntosLibres > 0)) fail("No tienes puntos libres.");
    if (!STATS.includes(b.stat)) fail("Elige una estadística.");
    s.puntosLibres--;
    s.bonos.push({ src: "Punto libre", stat: b.stat, val: 1 });
    return "Asigna un punto libre a " + STAT_NAMES[b.stat];
  }
  if (op === "ability") {
    busy();
    const a = s.abilities.find((x) => x.id === b.id) || fail("Esa habilidad no existe.");
    if (s.abEquip.includes(a.id)) {
      // Ex-Machina (Análisis Nato): retirar habilidades abre 10 minutos para reorganizarse y no se repite en 24 horas.
      if (!dm && s.abilities.some((x) => racial(x).pasivas?.some((p) => p.aprende))) {
        const ago = Date.now() - (s.reorganizada || 0);
        if (ago >= 864e5) s.reorganizada = Date.now();
        else if (ago > 6e5) fail("Ya reorganizaste tus habilidades. Podrás volver a hacerlo en " + Math.ceil((864e5 - ago) / 36e5) + " h.");
      }
      s.abEquip = s.abEquip.filter((x) => x !== a.id);
      return "Guarda la habilidad " + a.name;
    }
    const limit = Math.max(0, Math.floor(d.HAB || 6));
    if (s.abEquip.length >= limit) fail("Solo puedes llevar " + limit + " habilidades equipadas.");
    s.abEquip.push(a.id);
    return "Equipa la habilidad " + a.name;
  }
  if (op === "craft") {
    busy();
    const rec = lore.recipes.get(b.recipe) || fail("Esa receta no existe.");
    if (!dm && !s.recetas.includes(rec.id)) fail("No conoces esa receta.");
    const matches = (r, name) => { const it = itemOf(lore, r); return it && nkey(it.nombre) === nkey(name); };
    for (const g of rec.ingredientes) {
      const have = s.inv.filter((r) => matches(r, g.objeto)).reduce((t, r) => t + r.cant, 0);
      if (have < g.cant) fail("Te falta " + g.objeto + " (" + have + "/" + g.cant + ").");
    }
    for (const g of rec.ingredientes) {
      let left = g.cant;
      for (const r of [...s.inv]) {
        if (!left) break;
        if (!matches(r, g.objeto)) continue;
        const k = Math.min(left, r.cant);
        dropItem(s, r, k);
        left -= k;
      }
    }
    const res = findItemByName(lore, rec.resultado.objeto);
    if (res) addItem(s, res, rec.resultado.cant);
    else s.inv.push({ uid: uid(), item: "custom", cant: rec.resultado.cant, custom: { id: "custom", nombre: rec.resultado.objeto, descripcion: "Fabricado con " + rec.nombre, tipo: "Fabricado", slot: "", bonos: [], habilidades: [], pasivas: [] } });
    return "Fabrica " + rec.resultado.objeto + " ×" + rec.resultado.cant;
  }

  // Chibi: lo arma el jugador (o su DM). Es solo apariencia, así que se puede cambiar también en pelea.
  if (dm && op === "tutorialListo") {
    if (s.creacion || !bloqueado(s)) fail("Comprueba la creación y el tutorial.");
    s.tutorialListo = true;
    s.avatar ??= structuredClone(lore.chibi.default);
    return "Tutorial terminado · apariencia desbloqueada";
  }
  if (op === "avatar") {
    if (bloqueado(s)) fail("Termina primero el tutorial.");
    if (!lore.chibi) fail("No hay juego de piezas chibi.");
    if (b.misColores !== undefined) {
      if (!Array.isArray(b.misColores) || b.misColores.length > 5) fail("Máximo cinco combinaciones.");
      s.misColores = b.misColores.map(colors => cleanAvatar({ parts:lore.chibi.default.parts, colors }, lore.chibi).colors);
    }
    s.avatar = cleanAvatar(b.avatar, lore.chibi);
    return s.avatar ? "Actualiza su chibi" : "Vuelve a usar su retrato";
  }

  // Dualidad del Hámster: cambia de personalidad cuando quiera, y ese cambio dura 12 horas.
  if (op === "dualidad") {
    busy();
    const horas = pasivasOf(s, lore).find((p) => p.dualidad)?.dualidad || fail("Solo un Hamusuta tiene dos personalidades.");
    const left = (s.dualidad?.desde || 0) + horas * 36e5 - Date.now();
    if (left > 0) fail("Esa personalidad dura " + horas + " horas: faltan " + (left > 36e5 ? Math.ceil(left / 36e5) + " h." : Math.ceil(left / 6e4) + " min."));
    s.dualidad = { mal: !s.dualidad?.mal, desde: Date.now() };
    return "Cambia de personalidad: " + (s.dualidad.mal ? "Hámster del Mal" : "adorable");
  }
  // Almacén Estructural (Rakun): 50 tipos de materiales y herramientas aparte del resto del inventario.
  if (op === "almacen") {
    busy();
    const max = pasivasOf(s, lore).find((p) => p.almacen)?.almacen || fail("Solo un Rakun tiene ese almacén.");
    const r = ref(b.uid), it = itemOf(lore, r);
    if (r.almacen) { delete r.almacen; return "Saca del almacén " + it.nombre + " ×" + r.cant; }
    if (!esMaterial(it)) fail("Ahí solo caben materiales y herramientas.");
    if (s.inv.filter((k) => k.almacen).length >= max) fail("El almacén ya guarda " + max + " tipos de objeto.");
    r.almacen = true;
    return "Guarda en el almacén " + it.nombre + " ×" + r.cant;
  }

  if (!dm) throw Object.assign(Error("Operación no disponible para esta ficha."), { status: 403 });

  // Tentación Irresistible (Hamusuta): ante un botón, 1d10; solo con un 10 no lo pulsa.
  if (op === "boton") {
    if (!s.abilities.some((a) => codeOf(a) === "RAC-HAMUSUTA-PAS-001")) fail("Solo un Hamusuta tira ante un botón.");
    const n = 1 + crypto.randomInt(10);
    return "Tentación Irresistible: " + n + " en 1d10 · " + (n === 10 ? "resiste y no lo pulsa" : "¡pulsa el botón!");
  }
  // Rastreo y detección: el servidor tira 1d100 y aplica lo que multiplique la raza (Inu ×3 al rastrear, Usagi ×2 al detectar a 13 casillas).
  if (op === "tirada") {
    const tipo = { rastreo: "rastreo", deteccion: "detección" }[b.tipo] || fail("Tirada desconocida.");
    const p = pasivasOf(s, lore).map((x) => x.tirada).find((t) => t?.[b.tipo]), k = p?.[b.tipo] || 1, n = 1 + crypto.randomInt(100);
    return "Tirada de " + tipo + ": " + n + (k > 1 ? " ×" + k + " = " + n * k : "") + (p?.alcance ? " · hasta " + p.alcance + " casillas" : "");
  }
  // Vampirismo (Kōmori): fuera de combate, por cada 5 PV que extrae recupera 2. Lo que pierde la víctima lo aplica el DM en su ficha.
  if (op === "morder") {
    busy();
    if (!pasivasOf(s, lore).some((p) => p.vampiro)) fail("Solo un Kōmori recupera vida mordiendo.");
    if (!clampInt(b.extrae, 1, 1e5)) fail("Indica cuántos PV extrae.");
    const n = Math.max(0, Math.min(d.PV - s.cur.pv, Math.floor(b.extrae / 5) * 2));
    s.cur.pv += n;
    return "Muerde y extrae " + b.extrae + " PV · recupera " + n + " PV";
  }
  // Estados que duran días (debilitamiento del Fénix, inconsciencia, Fuga de Maná…): el DM puede quitarlos antes.
  if (op === "quitarEstado") {
    const i = (s.st || []).findIndex((x) => x.nombre === b.nombre);
    if (i < 0) fail("Ya no tiene ese estado.");
    return "Ya no tiene " + s.st.splice(i, 1)[0].nombre;
  }
  // Monstruos gastronómicos del Hobbit guardados en su almacén.
  if (op === "monstruo") {
    busy();
    const i = (s.monstruos || []).findIndex((m) => m.id === b.quitar);
    if (i < 0) fail("Ese monstruo ya no está.");
    return "Saca del almacén a " + s.monstruos.splice(i, 1)[0].nombre;
  }

  // ----- dirección -----
  if (op === "nuevaFicha") {
    if (!s.muerto) fail("Solo tras una muerte definitiva.");
    const next = newSheet();
    next.place = s.place; next.notes = s.notes; next.vales = s.vales;
    next.inv.push(...s.inv); // solo le quedaban los de rareza Error404
    Object.keys(s).forEach((k) => delete s[k]);
    Object.assign(s, next);
    return "Ficha nueva: el jugador crea otro personaje";
  }
  if (op === "creacionLista") { if (!s.creacion) fail("Esa ficha ya está hecha."); delete s.creacion; s.tutorialListo = false; return "El DM da por terminada la creación"; }
  // Vista: ilustración de cuerpo completo (pixel art) que se ve al abrir la ficha e inventario.
  if (op === "vista") {
    const img = String(b.img ?? "");
    if (img && !/^up-[0-9a-f]{24}\.(webp|png|jpg)$/.test(img) && !/^\/media\/vistas\/[a-z0-9-]+\.(png|webp)$/.test(img)) fail("Imagen inválida.");
    s.vista = img;
    return img ? "Cambia su vista de personaje" : "Quita su vista de personaje";
  }
  if (op === "profile") {
    const name = typeof b.name === "string" ? b.name.trim() : null, notes = typeof b.notes === "string" ? b.notes.trim() : null;
    if (name === null || name.length > 48 || notes === null || notes.length > 2000) fail("Revisa el nombre (hasta 48) y las notas (hasta 2000).");
    const vals = [b.pv, b.pma, b.pe];
    if (!vals.every((v) => clampInt(v, 0, 1e9))) fail("Los valores de PV, maná y energía deben ser enteros.");
    if (b.previous && (b.previous.pv !== s.cur.pv || b.previous.pma !== s.cur.pma || b.previous.pe !== s.cur.pe)) fail("Los valores cambiaron. Vuelve a revisar la ficha.");
    const changes = [];
    if ((s.name || "") !== name) changes.push("Nombre " + (s.name || "sin definir") + " → " + (name || "sin definir"));
    const next = { pv: Math.min(b.pv, d.PV), pma: Math.min(b.pma, d.PMA), pe: Math.min(b.pe, d.PE) };
    for (const [k, l] of [["pv", "PV"], ["pma", "Maná"], ["pe", "Energía"]]) if (next[k] !== s.cur[k]) changes.push(l + " " + s.cur[k] + " → " + next[k]);
    if ((s.notes || "") !== notes) changes.push("Notas de dirección");
    if (!changes.length) fail("No hay cambios.");
    s.name = name;
    s.notes = notes;
    s.cur = next;
    s.dead = next.pv <= 0;
    return changes.join(" · ");
  }
  if (op === "stats") {
    if (!b.stats || !STATS.every((k) => clampInt(b.stats[k], 0, 99999))) fail("Las estadísticas deben ser enteros entre 0 y 99999.");
    const changed = STATS.filter((k) => s.stats[k] !== b.stats[k]);
    if (!changed.length) fail("No hay cambios.");
    const msg = "Estadísticas base · " + changed.map((k) => k + " " + s.stats[k] + " → " + b.stats[k]).join(", ");
    s.stats = Object.fromEntries(STATS.map((k) => [k, b.stats[k]]));
    return msg;
  }
  if (op === "xp") {
    if (!clampInt(b.amount, -1e7, 1e7) || b.amount === 0) fail("Indica una cantidad entera de experiencia, distinta de cero.");
    const up = ganarXp(s, b.amount);
    return "Experiencia " + (b.amount > 0 ? "+" : "−") + Math.abs(b.amount) + " → " + s.xp + "/" + s.xpMax + (up ? " · Sube a nivel " + s.nivel + " (+" + 3 * up + " puntos libres)" : "");
  }
  if (op === "race") {
    const race = lore.races.get(b.race) || fail("Esa raza no existe en el catálogo.");
    if (s.raza) fail("Este personaje ya tiene raza.");
    s.raza = race.name;
    s.offer = [];
    takeRace(s, race, lore, d);
    return "Raza asignada por dirección · " + race.name;
  }
  if (op === "raceStep") {
    const race = lore.raceByName.get(norm(s.raza)) || fail("La raza del personaje no está en el catálogo.");
    const n = new Set(s.bonos.filter((x) => x.src.startsWith("Raza " + race.name)).map((x) => x.src)).size + 1;
    s.bonos.push(...raceBonos(race, "Raza " + race.name + " · avance " + n));
    return "Bono racial aplicado · " + race.name + " (avance " + n + ")";
  }
  if (op === "give") {
    const it = lore.items.get(b.item) || fail("Ese objeto no está en el catálogo.");
    if (!clampInt(b.cant, 1, 9999)) fail("Cantidad inválida.");
    addItem(s, it, b.cant);
    return "Recibe " + it.nombre + " ×" + b.cant;
  }
  if (op === "take") {
    busy();
    const r = ref(b.uid), it = itemOf(lore, r);
    if (!clampInt(b.cant, 1, r.cant)) fail("Cantidad inválida.");
    dropItem(s, r, b.cant);
    return "Se retira " + (it?.nombre || "objeto") + " ×" + b.cant;
  }
  if (op === "money") {
    if (!clampInt(b.amount, -1e15, 1e15) || !b.amount) fail("Cantidad inválida.");
    if (s.dinero + b.amount < 0) fail("No tiene tanto dinero.");
    s.dinero += b.amount;
    return "Dinero " + (b.amount > 0 ? "+" : "−") + Math.abs(b.amount) + " C → " + s.dinero + " C";
  }
  if (op === "teach") {
    const rec = lore.recipes.get(b.recipe) || fail("Esa receta no existe.");
    if (s.recetas.includes(rec.id)) fail("Ya conoce esa receta.");
    s.recetas.push(rec.id);
    return "Aprende la receta " + rec.nombre;
  }
  // Habilidad hecha a mano por el DM (por ejemplo, la de una carta racial). Si viene de una carta, la cierra.
  if (op === "grant") {
    const name = String(b.name || "").trim().slice(0, 80), desc = String(b.desc || "").trim().slice(0, 1000);
    if (!name) fail("La habilidad necesita un nombre.");
    const cost = (v) => (clampInt(v, 0, 9999) ? v : 0);
    const libro = (s.pendientes || []).some((p) => p.id === b.pendiente && p.libro);
    s.abilities.push({ id: uid(), name, tipo: "efecto", pa: cost(b.pa ?? 1), pm: 0, mana: cost(b.mana), en: cost(b.en), base: "0", dif: 0, golpes: 1, elem: "", lado: b.lado === "aliado" ? "aliado" : b.lado === "yo" ? "yo" : "enemigo", objetivo: "uno", desde: "cualquiera", alcanza: "ambas", efectos: [], pasivas: [], pasiva: false, desc, ...(libro ? {} : { racial: true }) });
    let from = "";
    if (b.pendiente) {
      const i = (s.pendientes || []).findIndex((p) => p.id === b.pendiente);
      if (i < 0) fail("Esa carta ya se resolvió.");
      from = " (" + s.pendientes[i].nombre + ")";
      s.pendientes.splice(i, 1);
    }
    return "Aprende la habilidad " + name + from;
  }
  if (op === "vales") {
    if (typeof b.gacha !== "number" || !clampInt(b.amount, -999, 999) || !b.amount) fail("Cantidad de vales inválida.");
    s.vales ||= {};
    const now = (s.vales[b.gacha] || 0) + b.amount;
    if (now < 0) fail("No tiene tantos vales.");
    s.vales[b.gacha] = now;
    return "Vales de " + (b.gachaName || "gacha") + " " + (b.amount > 0 ? "+" : "−") + Math.abs(b.amount) + " → " + now;
  }
  // Dormir: el DM decide qué parte recupera cualquiera; un Fukurō recupera el triple.
  if (op === "dormir") {
    busy();
    if (!clampInt(b.pct, 1, 100)) fail("Indica un porcentaje entre 1 y 100.");
    if (s.dead) fail("Está a 0 PV: primero, su tirada de supervivencia.");
    const k = Math.max(1, ...pasivasOf(s, lore).map((p) => p.descanso || 1)), got = [];
    for (const [c, m, l] of [["pv", "PV", "PV"], ["pma", "PMA", "maná"], ["pe", "PE", "energía"]]) {
      const n = Math.max(0, Math.min(d[m] - s.cur[c], Math.floor(d[m] * b.pct * k / 100)));
      s.cur[c] += n;
      if (n) got.push("+" + n + " " + l);
    }
    return "Duerme" + (k > 1 ? " (recupera ×" + k + ")" : "") + " · " + (got.join(", ") || "ya estaba al máximo");
  }
  // Estructuras construidas por un Rakun: las registra el DM con sus valores originales; Ingeniería Reforzada los triplica.
  if (op === "estructura") {
    busy();
    s.estructuras ||= [];
    if (b.quitar) {
      const i = s.estructuras.findIndex((t) => t.id === b.quitar);
      if (i < 0) fail("Esa estructura ya no está.");
      return "Pierde la estructura " + s.estructuras.splice(i, 1)[0].nombre;
    }
    const name = String(b.nombre || "").trim().slice(0, 40), codes = s.abilities.map(codeOf);
    if (!codes.includes("RAC-RAKUN-PAS-002")) fail("Solo un Rakun guarda estructuras.");
    if (!name) fail("La estructura necesita un nombre.");
    if (!clampInt(b.pv, 1, 1e6) || !clampInt(b.defensa ?? 0, 0, 1e5)) fail("La vida y la resistencia deben ser enteros positivos.");
    if (s.estructuras.length >= 8) fail("El Almacén Estructural ya guarda 8 estructuras.");
    const k = codes.includes("RAC-RAKUN-PAS-001") ? 3 : 1;
    s.estructuras.push({ id: uid(), nombre: name, max: b.pv * k, defensa: (b.defensa || 0) * k, viva: false });
    return "Guarda la estructura " + name + " (" + b.pv * k + " PV)";
  }
  if (op === "rest") {
    busy();
    s.cur = { pv: d.PV, pma: d.PMA, pe: d.PE };
    s.dead = false;
    s.st = vigentes(s.st);
    return "Descanso completo · PV, maná y energía al máximo";
  }
  throw Object.assign(Error("Operación no disponible para esta ficha."), { status: 403 });
}

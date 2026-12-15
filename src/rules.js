// Sistema de reglas de Ariadna, portado del proyecto de Maple (maplehugs/backrooms-rpg):
// estadísticas, fórmulas derivadas, inventario con 38 casillas de equipo, habilidades y recetas.
// El catálogo (objetos, criaturas, recetas, fórmulas) vive en lore/maple.json.
import fs from "node:fs";
import crypto from "node:crypto";
import { evaluate } from "./formula.js";

export const STATS = ["FUE", "CON", "AGI", "DES", "INT", "SAB", "CAR"];
export const STAT_NAMES = { FUE: "Fuerza", CON: "Constitución", AGI: "Agilidad", DES: "Destreza", INT: "Inteligencia", SAB: "Sabiduría", CAR: "Carisma" };
// Orden de los bonos en src/catalog.json (transcripción de «Razas jugables»).
const CATALOG_ORDER = ["FUE", "AGI", "DES", "CON", "INT", "SAB", "CAR"];

// Las 38 casillas equipables («Sistema de espacios equipables»).
const group = (g, type, label, n = 1) => Array.from({ length: n }, (_, i) => ({ key: n > 1 ? type + (i + 1) : type, label: n > 1 ? label + " " + (i + 1) : label, group: g, type }));
export const SLOTS = [
  ...group("Cabeza", "casco", "Casco / corona"), ...group("Cabeza", "cara", "Facial"),
  ...group("Cuerpo", "armadura", "Armadura"), ...group("Cuerpo", "capa", "Capa / espalda"),
  { key: "hombro_i", label: "Hombrera izq.", group: "Cuerpo", type: "hombrera" }, { key: "hombro_d", label: "Hombrera der.", group: "Cuerpo", type: "hombrera" },
  ...group("Cuerpo", "guantes", "Guantes"), ...group("Cuerpo", "cinturon", "Cinturón"), ...group("Cuerpo", "piernas", "Piernas"), ...group("Cuerpo", "botas", "Botas"),
  ...group("Joyería", "anillo", "Anillo", 8), ...group("Joyería", "pulsera", "Pulsera", 2),
  { key: "mano1", label: "Mano 1", group: "Armas", type: "mano" }, { key: "mano2", label: "Mano 2", group: "Armas", type: "mano" },
  ...group("Armas", "pesada", "Arma pesada"), ...group("Armas", "secundaria", "Escudo / secundaria"),
  ...group("Especiales", "foco", "Foco / grimorio"), ...group("Especiales", "reliquia", "Reliquia", 5), ...group("Especiales", "talisman", "Talismán", 5), ...group("Especiales", "especial", "Especial", 3)
];
export const slotKeys = (type) => (type === "dosmanos" ? ["mano1", "mano2"] : SLOTS.filter((s) => s.type === type).map((s) => s.key));

// Objetos propios de Ariadna (equipo inicial de la demo original). No están en el catálogo de Maple.
const BUILTIN = {
  apple: { id: "apple", nombre: "Manzana de las Esencias Raciales", descripcion: "Al comerla ofrece cinco razas al azar. Un solo uso por ficha.", tipo: "Consumible", rareza: "Único", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  lamp: { id: "lamp", nombre: "Linterna", descripcion: "Una linterna común.", tipo: "Herramienta", rareza: "Común", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  bag: { id: "bag", nombre: "Mochila", descripcion: "Equipo de transporte.", tipo: "Herramienta", rareza: "Común", slot: "", bonos: [], habilidades: [], pasivas: [], efectos: [] },
  water: { id: "water", nombre: "Agua", descripcion: "Una botella de agua.", tipo: "Consumible", rareza: "Común", slot: "", consumible: { pv: 0, mana: 0, energia: 0 }, bonos: [], habilidades: [], pasivas: [], efectos: [] }
};

// Premios de los gachas (rareza Error404). Efectos: caramelo de atributo = +1 permanente a esa estadística;
// punto libre = +1 punto para asignar; nivel = +1 nivel; dado de la segunda jugada = repetir una tirada de gacha.
const candy = (stat, name, hue) => ({ id: "caramelo_" + stat, nombre: "Caramelo de " + name, img: "/media/gachas/r-fuerza.webp", hue, descripcion: "Caramelo anómalo que aumenta " + name + " de forma permanente al consumirlo (+1).", tipo: "Consumible", subtipo: "Caramelo de atributo", rareza: "Error404", slot: "", efecto: { stat }, bonos: [], habilidades: [], pasivas: [], efectos: [] });
const special = (id, nombre, img, descripcion, efecto = null) => ({ id, nombre, img, descripcion, tipo: "Especial", rareza: "Error404", slot: "", efecto, bonos: [], habilidades: [], pasivas: [], efectos: [] });
export const GACHA_ITEMS = Object.fromEntries([
  candy("FUE", "Fuerza", 0), candy("CON", "Constitución", 25), candy("AGI", "Agilidad", 110), candy("DES", "Destreza", 265),
  candy("INT", "Inteligencia", 200), candy("SAB", "Sabiduría", 50), candy("CAR", "Carisma", 320),
  special("caramelo_libre", "Caramelo de Punto Libre", "/media/gachas/punto-libre.webp", "Otorga 1 punto de atributo libre para asignar a cualquier estadística.", { libre: 1 }),
  special("caramelo_nivel", "Caramelo de Nivel", "/media/gachas/r-nivel.webp", "Sube 1 nivel al consumirlo.", { nivel: 1 }),
  special("dado_segunda", "Dado de la Segunda Jugada", "/media/gachas/dado-segunda.webp", "Permite repetir una tirada de dados de cualquier ruleta una vez (no acumulable). Se usa desde la ruleta, justo después de tirar.", { reroll: true }),
  special("dado_absoluto", "Dado del Juego Absoluto", "/media/gachas/r-absoluto.webp", "Premio del evento Rey Mimic. Efecto pendiente de definir por dirección."),
  special("carta_creativa", "Carta creativa de habilidad racial", "/media/gachas/r-carta-creativa.webp", "Premio del evento Rey Mimic. Efecto pendiente de definir por dirección."),
  special("carta_aprendizaje", "Carta de aprendizaje racial externa adaptativa", "/media/gachas/r-carta-aprendizaje.webp", "Premio del evento Rey Mimic. Efecto pendiente de definir por dirección.")
].map((i) => [i.id, i]));

// Si alguien no tiene con qué atacar, siempre puede dar un golpe: así ninguna pelea se traba.
export const BASIC = { id: "golpe-basico", name: "Golpe", tipo: "fisico", pa: 1, pm: 0, mana: 0, en: 0, base: "1d4", dif: 0, golpes: 1, elem: "", desc: "A mano limpia: siempre disponible", lado: "enemigo", objetivo: "uno", efectos: [], pasivas: [], pasiva: false };

export function loadLore(file, catalog) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const items = new Map(raw.items.map((i) => [i.id, i]));
  for (const b of [...Object.values(BUILTIN), ...Object.values(GACHA_ITEMS)]) items.set(b.id, b);
  return {
    source: raw.source,
    formulas: raw.formulas,
    rules: raw.rules,
    items,
    creatures: new Map(raw.creatures.map((c) => [c.id, c])),
    recipes: new Map(raw.recipes.map((r) => [r.id, r])),
    characters: new Map(raw.characters.map((c) => [c.id, c])),
    races: new Map(catalog.races.map((r) => [r.id, r])),
    raceByName: new Map(catalog.races.map((r) => [norm(r.name), r]))
  };
}

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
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
    inv: [{ uid: uid(), item: "lamp", cant: 1 }, { uid: uid(), item: "bag", cant: 1 }, { uid: uid(), item: "water", cant: 2 }, { uid: uid(), item: "apple", cant: 1 }],
    equip: {}, cur: null, st: [], dead: false, offer: [], place: null, template: null, notes: "", puntosLibres: 0, vales: {}
  };
}

// Fichas de la primera versión (raza por id, objetos fijos, salud 100) → versión 2.
export function upgradeSheet(s, lore, damage = 0) {
  if (s?.version === 2) {
    s.vales ||= {};
    s.puntosLibres ??= 0;
    return s;
  }
  const v2 = newSheet();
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
  for (const k of ["name", "img", "jugador", "raza", "raiz", "clases", "faccion", "desc", "rasgos", "secuelas", "aliados", "notas", "res", "deb", "inm", "nivel", "xp", "xpMax", "dinero", "dadosEsq", "stats", "bonos", "abilities", "abEquip", "recetas"]) {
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

const itemOf = (lore, ref) => lore.items.get(ref.item) || ref.custom || null;
export const equippedItems = (s, lore) => [...new Set(Object.values(s.equip || {}))].map((u) => s.inv.find((i) => i.uid === u)).filter(Boolean).map((r) => itemOf(lore, r)).filter(Boolean);

const weaponAttack = (it) => (it.dano_base ? [{
  id: "arma-" + it.id, name: "Atacar con " + it.nombre, tipo: /m[aá]gic/i.test(it.tipo_dano) ? "magico" : "fisico",
  pa: it.coste?.pa ?? 1, pm: it.coste?.pm ?? 0, mana: it.coste?.mana ?? 0, en: it.coste?.energia ?? 0,
  base: it.dano_base, dif: 0, elem: String(it.elemento || "").toLowerCase(), desc: it.tipo_dano || "", lado: it.lado || "enemigo", objetivo: it.objetivo || "uno",
  efectos: it.efectos || [], golpes: 1, pasiva: false, pasivas: []
}] : []);

// Habilidades usables: las equipadas, los ataques de las armas equipadas, las de consumibles y el golpe básico.
export function abilitiesOf(s, lore) {
  const own = s.abilities.filter((a) => s.abEquip.includes(a.id));
  const gear = equippedItems(s, lore).flatMap((it) => [...weaponAttack(it), ...(it.habilidades || [])]);
  const consumables = s.inv.map((r) => [r, itemOf(lore, r)]).filter(([, it]) => it?.consumible && it.habilidades?.length)
    .flatMap(([r, it]) => it.habilidades.map((h) => ({ ...h, name: h.name + " (" + it.nombre + ")", item: r.uid })));
  return [...own, ...gear, ...consumables, BASIC];
}

export function pasivasOf(s, lore) {
  return [...equippedItems(s, lore).flatMap((it) => it.pasivas || []), ...s.abilities.filter((a) => a.pasiva && s.abEquip.includes(a.id)).flatMap((a) => a.pasivas || [])];
}

export function bonosOf(s, lore) {
  return [...s.bonos, ...equippedItems(s, lore).flatMap((it) => (it.bonos || []).map((b) => ({ ...b, src: it.nombre })))];
}

// Estadísticas derivadas (PV, PMA, PE, ATKF…) a partir de las fórmulas del lore.
// e: { stats, nivel, bonos, pasivas, st (estados), mult }
export function derive(e, formulas) {
  const bon = [...(e.bonos || []), ...(e.st || []).flatMap((x) => Object.entries(x.mods || {}).map(([stat, val]) => ({ stat, val }))), ...(e.pasivas || []).flatMap((p) => Object.entries(p.mods || {}).map(([stat, val]) => ({ stat, val })))];
  const sum = (k) => bon.reduce((t, b) => t + (b.stat === k ? Number(b.val) || 0 : 0), 0);
  const ctx = { NIVEL: e.nivel ?? 0 };
  for (const k of STATS) ctx[k] = (e.stats?.[k] ?? 0) + sum(k);
  for (const [k, f] of Object.entries(formulas)) {
    try {
      ctx[k] = evaluate(f, ctx) + sum(k);
    } catch {
      ctx[k] = 0;
    }
  }
  if (e.mult && e.mult !== 1) for (const k of ["PV", "PMA", "PE"]) ctx[k] = Math.floor(ctx[k] * e.mult);
  for (const p of e.pasivas || []) for (const [k, m] of Object.entries(p.mult || {})) if (k in ctx) ctx[k] = Math.floor(ctx[k] * m);
  return ctx;
}

export const sheetEntity = (s, lore) => ({ stats: s.stats, nivel: s.nivel, bonos: bonosOf(s, lore), pasivas: pasivasOf(s, lore), st: s.st });
export const derived = (s, lore) => derive(sheetEntity(s, lore), lore.formulas);

// Valores actuales; una ficha nueva o migrada empieza con todo al máximo.
export function current(s, lore) {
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
  const inv = s.inv.map((r) => ({ uid: r.uid, cant: r.cant, ...publicItem(itemOf(lore, r)) }));
  const abilities = s.abilities.map((a) => ({ ...a, equipped: s.abEquip.includes(a.id) }));
  const out = {
    ...s, inv, abilities, derived: d, max: { pv: d.PV, pma: d.PMA, pe: d.PE },
    hp: s.cur.pv, recetas: s.recetas.map((id) => lore.recipes.get(id)).filter(Boolean), usable: abilitiesOf(s, lore).map((a) => a.name)
  };
  if (!dm) delete out.notes;
  return out;
}

export const publicItem = (it) => (it ? { id: it.id, nombre: it.nombre, img: it.img || "", hue: it.hue ?? null, efecto: it.efecto || null, descripcion: it.descripcion || "", tipo: it.tipo || "", subtipo: it.subtipo || "", rareza: it.rareza || "", rango: it.rango || "", slot: it.slot || "", dano_base: it.dano_base || "", tipo_dano: it.tipo_dano || "", efecto_base: it.efecto_base || "", efectos_secundarios: it.efectos_secundarios || "", propiedades: it.propiedades || "", bonos: it.bonos || [], consumible: it.consumible || null } : { nombre: "Objeto desconocido" });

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

const clampInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// Operaciones sobre la ficha. Devuelve el mensaje para la actividad o lanza un Error con el motivo.
// ctx: { dm, lore, inFight }
export function applyOp(s, b, { dm, lore, inFight }) {
  const fail = (m) => { throw Object.assign(Error(m), { status: 400 }); };
  const d = current(s, lore);
  const ref = (u) => s.inv.find((r) => r.uid === u) || fail("No tiene ese objeto.");
  const busy = () => inFight && fail("No se puede durante una pelea.");
  const op = b.op;

  // ----- jugador -----
  if (!dm && op === "apple") {
    const apple = s.inv.find((r) => r.item === "apple");
    if (!apple || s.raza || s.offer.length) fail("La manzana no está disponible.");
    dropItem(s, apple);
    const pool = [...lore.races.keys()];
    s.offer = Array.from({ length: 5 }, () => pool.splice(crypto.randomInt(pool.length), 1)[0]);
    return "Manzana consumida · elección pendiente";
  }
  if (!dm && op === "choose") {
    if (s.raza || !s.offer.includes(b.race)) fail("Esa raza no está entre tus opciones.");
    const race = lore.races.get(b.race);
    s.raza = race.name;
    s.bonos.push(...raceBonos(race, "Raza " + race.name));
    s.offer = [];
    return "Raza elegida · " + race.name;
  }
  if (!dm && op === "light") {
    if (!s.inv.some((r) => r.item === "lamp")) fail("No tienes linterna.");
    s.lit = !s.lit;
    return s.lit ? "Linterna encendida" : "Linterna apagada";
  }
  if (op === "equip") {
    busy();
    const r = ref(b.uid), it = itemOf(lore, r);
    if (!it?.slot) fail("Ese objeto no se equipa.");
    const keys = slotKeys(it.slot);
    if (!keys.length) fail("Ese objeto no tiene casilla de equipo.");
    if (Object.values(s.equip).includes(r.uid)) fail("Ya está equipado.");
    const targets = it.slot === "dosmanos" ? keys : [b.slot && keys.includes(b.slot) ? b.slot : keys.find((k) => !s.equip[k]) || keys[0]];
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
      s.nivel += it.efecto.nivel;
      return "Consume " + it.nombre + " · sube a nivel " + s.nivel;
    }
    if (!it?.consumible) fail("Ese objeto no se consume así.");
    const c = it.consumible, before = { ...s.cur };
    s.cur.pv = Math.min(d.PV, s.cur.pv + (c.pv || 0));
    s.cur.pma = Math.min(d.PMA, s.cur.pma + (c.mana || 0));
    s.cur.pe = Math.min(d.PE, s.cur.pe + (c.energia || 0));
    if (s.cur.pv > 0) s.dead = false;
    dropItem(s, r);
    const gained = [["PV", s.cur.pv - before.pv], ["maná", s.cur.pma - before.pma], ["energía", s.cur.pe - before.pe]].filter(([, v]) => v).map(([k, v]) => "+" + v + " " + k);
    return "Usa " + it.nombre + (gained.length ? " · " + gained.join(", ") : "");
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

  if (!dm) throw Object.assign(Error("Operación no disponible para esta ficha."), { status: 403 });

  // ----- dirección -----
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
    const before = s.nivel;
    s.xp = Math.max(0, s.xp + b.amount);
    while (s.xpMax > 0 && s.xp >= s.xpMax) {
      s.xp -= s.xpMax;
      s.nivel++;
    }
    const up = s.nivel - before;
    return "Experiencia " + (b.amount > 0 ? "+" : "−") + Math.abs(b.amount) + " → " + s.xp + "/" + s.xpMax + (up ? " · Sube a nivel " + s.nivel : "");
  }
  if (op === "race") {
    const race = lore.races.get(b.race) || fail("Esa raza no existe en el catálogo.");
    if (s.raza) fail("Este personaje ya tiene raza.");
    s.raza = race.name;
    s.offer = [];
    s.bonos.push(...raceBonos(race, "Raza " + race.name));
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
  if (op === "vales") {
    if (typeof b.gacha !== "number" || !clampInt(b.amount, -999, 999) || !b.amount) fail("Cantidad de vales inválida.");
    s.vales ||= {};
    const now = (s.vales[b.gacha] || 0) + b.amount;
    if (now < 0) fail("No tiene tantos vales.");
    s.vales[b.gacha] = now;
    return "Vales de " + (b.gachaName || "gacha") + " " + (b.amount > 0 ? "+" : "−") + Math.abs(b.amount) + " → " + now;
  }
  if (op === "rest") {
    busy();
    s.cur = { pv: d.PV, pma: d.PMA, pe: d.PE };
    s.dead = false;
    s.st = [];
    return "Descanso completo · PV, maná y energía al máximo";
  }
  throw Object.assign(Error("Operación no disponible para esta ficha."), { status: 403 });
}

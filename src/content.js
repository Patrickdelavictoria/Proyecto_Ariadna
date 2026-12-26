// Contenido que los DM editan desde la página: objetos, criaturas, recetas, ruletas de botín y reglas.
// Lo original sigue en lore/*.json. Cada cambio se guarda en la tabla «content» como una capa encima:
// una fila con datos reemplaza o agrega; una fila con data=NULL oculta (borra) el original;
// borrar la fila («restaurar») devuelve lo original. Todo pasa por las funciones clean*,
// que solo dejan datos válidos: el motor nunca recibe basura ni código.
// Las funciones de limpieza están portadas del proyecto de Maple (maplehugs/backrooms-rpg).
import { compile, evaluate } from "./formula.js";
import { STATS, SLOTS, uid } from "./rules.js";
import { RAREZAS, conMecanica } from "./objetos.js";
import { MECANICAS } from "./raciales.js";
import { buildLoot } from "./loot.js";
import { plantillaLimpia, cleanPiece, cleanSprite, PIECE_ID } from "./chibi.js";
import { cleanSound } from "./sound.js";

export const TYPES = ["item", "creature", "recipe", "loot", "rules", "piece", "plantilla", "sound"];
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };

// ---------- utilidades de limpieza ----------
const num = (v, lo = -1e6, hi = 1e6) => { v = Number(v); return Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0)); };
const int = (v, lo, hi) => Math.round(num(v, lo, hi));
const str = (v, n = 200) => String(v ?? "").slice(0, n).trim();
const arr = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => str(x, 300)).filter((x) => x && !/^ningun[oa]?\.?$/i.test(x)).slice(0, 30);
const arrObj = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const T = (o, keys, n = 1000) => Object.fromEntries(keys.map((k) => [k, str(o?.[k], n)]));
const STAT_KEY = /^[A-Z][A-Z0-9_]{0,9}$/;
export const SLOT_TYPES = Object.fromEntries([...new Set(SLOTS.map((s) => s.type))].map((t) => [t, SLOTS.find((s) => s.type === t).label.replace(/ \d+$/, "")]).concat([["secundaria", "Escudo (una mano)"], ["dosmanos", "Arma a dos manos"]]));
export { RAREZAS };
export const RANGOS = ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS", "EX"];
const AMENAZA = ["hostilidad", "fisica", "magica", "mental", "biologica", "radiologica", "anomala", "ambiental", "espacial", "temporal", "social", "parasitaria"];
const rareza = (v) => {
  const s = str(v, 30), t = /^tier\s*(\d+)$/i.exec(s);
  if (t) return RAREZAS[+t[1] - 1] ?? "Común";
  const clean = s.replace(/\s*\(\d+\)$/, "");
  if (/^error\s*404$/i.test(clean)) return "Error404";
  return RAREZAS.find((r) => r.toLowerCase() === clean.toLowerCase()) || clean || "Común";
};
const SYN = { ambas: "ambas", todas: "ambas", cualquiera: "cualquiera", enemigos: "enemigo", aliados: "aliado", "si mismo": "yo", self: "yo", usuario: "yo" };
const normWord = (v) => { const s = String(v ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); return SYN[s] ?? s; };
const pick = (v, list, def) => (list.includes(normWord(v)) ? normWord(v) : def);
function rangeOf(a) {
  const tipo = String(a.tipo ?? "");
  const far = (Number(a.alcance) || 1) >= 2 || /cur|sana/i.test(tipo);
  return {
    ...(a.alcance != null && a.alcance !== "" && Number(a.alcance) >= 1 ? { alcance: int(a.alcance, 1, 20) } : {}), // casillas en el mapa
    desde: pick(a.desde === "ambas" ? "cualquiera" : a.desde, ["vanguardia", "retaguardia", "cualquiera"], far ? "cualquiera" : "vanguardia"),
    alcanza: pick(a.alcanza === "cualquiera" ? "ambas" : a.alcanza, ["vanguardia", "retaguardia", "ambas"], far ? "ambas" : "vanguardia"),
    lado: pick(a.lado, ["enemigo", "aliado", "yo"], /cur|sana/i.test(tipo) ? "aliado" : /invoc/i.test(tipo) ? "yo" : "enemigo"),
    objetivo: pick(a.objetivo, ["uno", "fila", "todos", "aleatorio", "linea", "cono", "cruz"], "uno")
  };
}
const fml = (v, what) => { const x = str(v, 120) || "0"; try { compile(x); } catch (e) { fail(what + ": " + e.message); } return x; };

// Imágenes aceptadas: las del catálogo (lore/img), las subidas por un DM y las incluidas en media/ (items/3d: la foto del modelo de un objeto sin ilustración).
export const imageOk = (img, images) => !img || /^[0-9a-f]{16}\.webp$/.test(img) || /^\/media\/(items|items\/ropa|items\/3d|gachas|npcs)\/[a-z0-9-]+\.webp$/.test(img) || (/^up-[0-9a-f]{24}\.(webp|png|jpg)$/.test(img) && (!images || images.exists(img)));
const cleanImg = (v, old, images) => { const img = str(v, 120); return imageOk(img, images) ? img : old?.img ?? ""; };

// ---------- efectos y pasivas (ver docs/EFECTOS.md) ----------
const CUANDO = ["al_golpear", "al_usar", "al_recibir_golpe", "inicio_turno"];
const cleanMods = (m) => Object.fromEntries(Object.entries(m && typeof m === "object" ? m : {}).map(([k, v]) => [k.toUpperCase(), num(v, -1e6, 1e6)]).filter(([k]) => STAT_KEY.test(k)).slice(0, 20));
function cleanEstado(e) {
  const pt = e.por_turno ?? {};
  return {
    nombre: str(e.nombre, 40) || "Estado", turnos: int(e.turnos ?? 1, 1, 99),
    por_turno: { dano: fml(pt.dano ?? 0, "daño por turno"), curar: fml(pt.curar ?? 0, "cura por turno"), mana: int(pt.mana, -1e6, 1e6), energia: int(pt.energia, -1e6, 1e6) },
    mods: cleanMods(e.mods), pierde_turno: !!e.pierde_turno, no_ataca: !!e.no_ataca, no_magia: !!e.no_magia, sin_energia: !!e.sin_energia, acumula: !!e.acumula
  };
}
function cleanAccion(x) {
  if (x.dano != null) return { dano: fml(x.dano, "daño"), tipo: ["fisico", "magico", "verdadero"].includes(x.tipo) ? x.tipo : "verdadero", elemento: str(x.elemento, 30).toLowerCase() };
  if (x.curar != null) return { curar: fml(x.curar, "cura") };
  for (const k of ["curar_mana", "curar_energia", "quitar_mana", "quitar_energia"]) if (x[k] != null) return { [k]: int(x[k], 0, 1e6) };
  if (x.estado) return { estado: cleanEstado(x.estado) };
  if (x.quitar_estado) return { quitar_estado: str(x.quitar_estado, 40) };
  return null;
}
const cleanEfectos = (v) => arrObj(v).slice(0, 12).map((e) => {
  const si = e.si && typeof e.si === "object" ? e.si : {};
  return {
    cuando: CUANDO.includes(e.cuando) ? e.cuando : "al_golpear", a: e.a === "yo" ? "yo" : "objetivo",
    si: {
      ...(si.objetivo_tiene ? { objetivo_tiene: str(si.objetivo_tiene, 40) } : {}), ...(si.yo_tengo ? { yo_tengo: str(si.yo_tengo, 40) } : {}),
      ...(si.prob != null ? { prob: num(si.prob, 0, 100) } : {}), ...(si.vida_objetivo_bajo != null ? { vida_objetivo_bajo: num(si.vida_objetivo_bajo, 0, 100) } : {})
    },
    hacer: arrObj(e.hacer).slice(0, 8).map(cleanAccion).filter(Boolean)
  };
}).filter((e) => e.hacer.length);
const cleanPasivas = (v) => arrObj(v).slice(0, 10).map((p) => ({ nombre: str(p.nombre, 60), desc: str(p.desc ?? p.descripcion, 500), mods: cleanMods(p.mods), mult: cleanMods(p.mult), efectos: cleanEfectos(p.efectos) }));
const cleanBonos = (v) => arrObj(v).slice(0, 100).map((b) => ({ src: str(b.src, 60), stat: str(b.stat, 10).toUpperCase(), val: num(b.val ?? b.valor) })).filter((b) => STAT_KEY.test(b.stat) && b.val);

export function cleanAbility(a) {
  const t = String(a.tipo ?? "");
  const ab = {
    id: /^[0-9a-z_-]{1,24}$/.test(a.id || "") ? a.id : uid(), name: str(a.name ?? a.nombre, 60) || "Habilidad",
    tipo: ["fisico", "magico", "cura", "invocacion", "efecto", "verdadero"].includes(t) ? t : /m[aá]gic/i.test(t) ? "magico" : /cur|sana/i.test(t) ? "cura" : /invoc/i.test(t) ? "invocacion" : /efect|apoyo|buff/i.test(t) ? "efecto" : "fisico",
    invoca: str(a.invoca, 60), cantidad: int(a.cantidad ?? 1, 1, 10),
    pa: int(a.pa ?? 1, 0, 20), pm: int(a.pm, 0, 50), mana: int(a.mana, 0, 1e6), en: int(a.en ?? a.energia, 0, 1e6),
    ...rangeOf(a), golpes: int(a.golpes ?? 1, 1, 50), base: str(a.base ?? a.dano_base ?? a["daño_base"] ?? 0, 300) || "0",
    dif: int(a.dif ?? a.dificultad, 0, 1000), elem: str(a.elem ?? a.elemento, 30).toLowerCase(), desc: str(a.desc ?? a.descripcion, 2000),
    efectos: cleanEfectos(a.efectos), pasiva: !!a.pasiva, pasivas: cleanPasivas(a.pasivas), notas: str(a.notas, 2000), rareza: str(a.rareza, 30), rango: str(a.rango, 4)
  };
  try { compile(ab.base); } catch (e) { fail(ab.name + ": " + e.message); }
  return ab;
}

// ---------- objetos ----------
export function cleanItem(i, old, id, images) {
  const c = i.consumible && typeof i.consumible === "object" ? i.consumible : null, k = i.coste ?? {};
  const it = {
    id, img: cleanImg(i.img, old, images),
    nombre: str(i.nombre ?? i.name, 80) || "Objeto", descripcion: str(i.descripcion, 3000), tipo: str(i.tipo, 60), subtipo: str(i.subtipo, 60),
    clasificacion: str(i.clasificacion, 80), identificador: str(i.identificador, 40),
    slot: Object.hasOwn(SLOT_TYPES, i.slot) ? i.slot : "", rareza: rareza(i.rareza), rango: RANGOS.includes(String(i.rango).toUpperCase()) ? String(i.rango).toUpperCase() : "",
    estado: str(i.estado, 60), origen: str(i.origen ?? i.procedencia, 1000), obtencion: str(i.obtencion, 300),
    dano_base: str(i.dano_base ?? i["daño_base"], 60), tipo_dano: str(i.tipo_dano ?? i["tipo_daño"], 60), critico: str(i.critico, 200), peso: str(i.peso, 60),
    coste: { pa: int(k.pa ?? 1, 0, 20), pm: int(k.pm, 0, 50), mana: int(k.mana, 0, 1e6), energia: int(k.energia, 0, 1e6) }, ...rangeOf(i),
    efecto_base: str(i.efecto_base ?? i.efecto_principal, 2000), efectos_secundarios: str(i.efectos_secundarios, 2000), propiedades: str(i.propiedades, 2000),
    bonos: cleanBonos(i.bonificaciones ?? i.bonos), habilidades: arrObj(i.habilidades).slice(0, 10).map(cleanAbility),
    ensena: arrObj(i.ensena).slice(0, 20).map((h) => (Object.hasOwn(MECANICAS, h.codigo || "") ? { codigo: h.codigo, name: MECANICAS[h.codigo].name } : cleanAbility(h))), elemento: str(i.elemento, 40),
    usos: str(i.usos, 100), recuperacion: str(i.recuperacion, 200), info: Array.isArray(i.info) ? arr(i.info) : arr([i.info]),
    consumible: c && { pv: int(c.pv, 0, 1e9), mana: int(c.mana, 0, 1e9), energia: int(c.energia, 0, 1e9) },
    efectos: cleanEfectos(i.efectos), pasivas: cleanPasivas(i.pasivas)
  };
  if (it.dano_base) try { compile(it.dano_base); } catch (e) { fail("Daño base: " + e.message); }
  // Lo que solo existe en código (efectos de caramelos, cartas y dados) no se toca desde la página.
  for (const key of ["efecto", "hue", "ficha", "prenda"]) if (old?.[key] != null) it[key] = old[key];
  // Pieza de chibi que se ve al equiparlo (se comprueba que exista al guardar).
  const pieza = str(i.pieza, 48);
  if (pieza) it.pieza = pieza;
  return it;
}

// ---------- criaturas ----------
// Lo que el motor entiende y el formulario no enseña: se conserva al editar la criatura (la habilidad se reconoce por su id).
const SOLO_MOTOR = ["zona", "recarga", "estalla", "abre", "ia"];
function conMotor(ab, old) {
  const was = old?.habilidades?.find((h) => h.id === ab.id);
  for (const k of SOLO_MOTOR) if (was?.[k] != null) ab[k] = structuredClone(was[k]);
  return ab;
}
export function cleanCreature(i, old, id, images) {
  return {
    id, img: cleanImg(i.img, old, images),
    nombre: str(i.nombre ?? i.name, 60) || "Sin nombre", apodo: str(i.apodo, 80), tipo: str(i.tipo, 40) || "Fauna",
    nivel: int(i.nivel ?? 1, 0, 9999), raza: str(i.raza, 60), descripcion: str(i.descripcion, 3000),
    peligrosidad: Math.round(num(i.peligrosidad, 0, 100) * 10) / 10, recursos_mult: num(i.recursos_mult ?? 1, 0.1, 10),
    clasificacion: str(i.clasificacion, 60), clasificacion_desc: str(i.clasificacion_desc, 300),
    amenaza: Object.fromEntries(AMENAZA.map((k) => [k, int(i.amenaza?.[k], 0, 10)])),
    fisico: T(i.fisico, ["tamano", "altura", "longitud", "anchura", "peso", "apariencia"]),
    stats: Object.fromEntries(STATS.map((s) => [s, num(i.stats?.[s], 0, 99999)])),
    crecimiento: Object.fromEntries(STATS.map((s) => [s, num(i.crecimiento?.[s], 0, 9999)])),
    habilidades: arrObj(i.habilidades).slice(0, 30).map((h) => conMotor(cleanAbility(h), old)),
    resistencias: arr(i.resistencias), debilidades: arr(i.debilidades), inmunidades: arr(i.inmunidades), efectos_especiales: arr(i.efectos_especiales),
    comportamiento: T(i.comportamiento, ["temperamento", "hacia_humanos", "hacia_criaturas", "inteligencia", "en_combate", "fuera_combate"]),
    domesticacion: { domesticabilidad: int(i.domesticacion?.domesticabilidad, 0, 10), montura: int(i.domesticacion?.montura, 0, 10), observaciones: str(i.domesticacion?.observaciones, 1000) },
    habitat: T(i.habitat, ["habitat", "distribucion", "frecuencia", "organizacion", "actividad"]),
    loot: arrObj(i.loot).slice(0, 30).map((l) => {
      const range = /(\d+)\s*[–-]\s*(\d+)/.exec(String(l.cantidad ?? ""));
      return {
        objeto: str(l.objeto ?? l.obj, 80), rareza: rareza(/^tier/i.test(l.objeto) ? l.objeto : l.rareza),
        cantidad: int(String(l.cantidad ?? l.cant ?? 1).match(/\d+/)?.[0] ?? 1, 1, 9999),
        probabilidad: num(String(l.probabilidad ?? l.prob ?? 100).replace(",", ".").match(/[\d.]+/)?.[0] ?? 100, 0, 100),
        ...(range ? { max: int(range[2], 1, 9999) } : l.max ? { max: int(l.max, 1, 9999) } : {})
      };
    }).filter((l) => l.objeto),
    notas_dm: arr(i.notas_dm), dadosEsq: int(i.dadosEsq ?? 1, 1, 10), pasivas: cleanPasivas(i.pasivas),
    sprite: cleanSprite(i.sprite, old?.sprite, images),
    // Conducta propia de la especie (docs/EFECTOS.md): el formulario no la enseña y se conserva al editar.
    ...(old?.especie ? { especie: old.especie } : {})
  };
}

// ---------- recetas ----------
export const cleanRecipe = (i, old, id) => ({
  id, nombre: str(i.nombre, 80) || str(i.resultado?.objeto, 80) || "Receta", notas: str(i.notas, 1000),
  ingredientes: arrObj(i.ingredientes).slice(0, 12).map((x) => ({ objeto: str(x.objeto, 80), cant: int(x.cant ?? 1, 1, 9999) })).filter((x) => x.objeto),
  resultado: { objeto: str(i.resultado?.objeto, 80), cant: int(i.resultado?.cant ?? 1, 1, 9999) }
});

// ---------- ruletas de botín (contenedores del mapa) ----------
// La tabla se escribe como en los carteles: «1: Mimic», «2-5: Nada». Tiene que cubrir del 1 al 100.
export function parseTable(text) {
  const entries = [], seen = new Set();
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{1,3})\s*(?:[-–]\s*(\d{1,3}))?\s*[:.)]\s*(.+)$/.exec(line) || fail("No entiendo la línea «" + line.slice(0, 40) + "». Usa «número: premio» o «inicio-fin: premio».");
    const a = +m[1], z = +(m[2] || m[1]), premio = str(m[3], 120);
    if (a < 1 || z > 100 || a > z) fail("Los números van del 1 al 100 («" + line.slice(0, 40) + "»).");
    for (let n = a; n <= z; n++) {
      if (seen.has(n)) fail("El número " + n + " está repetido.");
      seen.add(n);
      entries.push({ n, premio });
    }
  }
  const missing = Array.from({ length: 100 }, (_, i) => i + 1).filter((n) => !seen.has(n));
  if (missing.length) fail("Faltan números del d100: " + missing.slice(0, 12).join(", ") + (missing.length > 12 ? "…" : "") + ".");
  return entries.sort((x, y) => x.n - y.n);
}
// Para el editor: agrupa los números seguidos con el mismo premio («2-5: Nada»).
export function tableText(entries) {
  const out = [];
  for (const e of [...entries].sort((x, y) => x.n - y.n)) {
    const last = out.at(-1);
    if (last && last.premio === e.premio && last.z === e.n - 1) last.z = e.n;
    else out.push({ a: e.n, z: e.n, premio: e.premio });
  }
  return out.map((r) => (r.a === r.z ? r.a : r.a + "-" + r.z) + ": " + r.premio).join("\n");
}
export function cleanLoot(i, old, key) {
  // El motor cobra cobre, energía y maná; la plata (100 C) y el oro (10 000 C) se pasan a cobre.
  const cost = {}, coins = int(i.cost?.cobre, 0, 1e12) + 100 * int(i.cost?.plata, 0, 1e9) + 10000 * int(i.cost?.oro, 0, 1e7);
  if (coins) cost.cobre = coins;
  for (const c of ["energia", "mana"]) { const v = int(i.cost?.[c], 0, 1e9); if (v) cost[c] = v; }
  return {
    key, name: str(i.name, 80) || "Contenedor", apparition: str(i.apparition, 120), description: str(i.description, 1500),
    cost, once: !!i.once, mimic: str(i.mimic, 60), ...(int(i.mimicBonus, 0, 100) ? { mimicBonus: int(i.mimicBonus, 0, 100) } : {}),
    note: str(i.note, 600), entries: Array.isArray(i.entries) ? parseTable(tableText(i.entries.map((e) => ({ n: int(e.n, 1, 100), premio: str(e.premio, 120) })))) : parseTable(i.table)
  };
}

// ---------- reglas (fórmulas) ----------
const NEED_F = ["PV", "PMA", "PE", "ATKF", "ATKM", "DEFF", "DEFM", "ESQ", "PREF", "PREM", "INI", "PA", "PM", "HAB"];
const NEED_R = ["iniciativa", "golpeF", "golpeM", "brutoF", "brutoM", "reducF", "reducM", "esquiva", "esquivaMeta", "huida", "rescate", "evento", "consumoPA", "tirada", "supervivencia"];
export const RULE_HELP = {
  PV: "Vida máxima", PMA: "Maná máximo", PE: "Energía máxima", ATKF: "Ataque físico", ATKM: "Ataque mágico", DEFF: "Defensa física", DEFM: "Defensa mágica",
  ESQ: "Esquiva", PREF: "Precisión física", PREM: "Precisión mágica", INI: "Iniciativa", PA: "PA por ronda", PM: "PM por ronda", HAB: "Habilidades equipables",
  iniciativa: "Iniciativa (A = quien actúa): empieza la más alta; los empates se deciden con 1d20", golpeF: "¿Acierta un golpe físico? (DIF = dificultad)", golpeM: "¿Acierta un golpe mágico?",
  brutoF: "Daño bruto físico (BASE = daño de la habilidad)", brutoM: "Daño bruto mágico", reducF: "Daño tras la defensa física (DMG = daño bruto, B = objetivo)",
  reducM: "Daño tras la defensa mágica", esquiva: "Tirada de esquiva del objetivo (la ESQ se divide entre 10)", esquivaMeta: "Lo que la esquiva tiene que superar", huida: "¿Logra huir?",
  rescate: "¿Llega un rescate al caer?", evento: "¿Ocurre un evento en el turno?", consumoPA: "PA que cuesta usar un consumible en pelea (curitas, pociones…); +1 si no llevas equipado un anillo dimensional",
  tirada: "Tirada de cada acción: 1 falla y 20 duplica el resultado",
  supervivencia: "PV con los que queda quien supera su tirada de supervivencia (10: a criterio de Patrick, la DM aún no lo fijó)"
};
// Las fórmulas tratan como 0 una variable que no existe; aquí se avisa para que un error de dedo no pase.
function unknownVars(src, bare, props) {
  const bad = [];
  for (const m of String(src).matchAll(/\b(?:([AB])\.)?([A-Z][A-Z0-9_]*)\b/g)) {
    if (m[1] ? !props.includes(m[2]) : !bare.includes(m[2])) bad.push(m[0]);
  }
  return bad;
}
export function cleanRules(i, base) {
  const sample = Object.fromEntries([...STATS, "NIVEL"].map((k) => [k, 10]));
  const formulas = {}, rules = {};
  const statVars = [...STATS, "NIVEL", ...NEED_F];
  for (const k of NEED_F) {
    formulas[k] = fml(i.formulas?.[k] ?? base.formulas[k], RULE_HELP[k] + " (" + k + ")");
    const bad = unknownVars(formulas[k], statVars, []);
    if (bad.length) fail(RULE_HELP[k] + " (" + k + "): no conozco " + bad.join(", ") + ". Usa FUE, CON, AGI, DES, INT, SAB, CAR, NIVEL u otra estadística derivada.");
    try { evaluate(formulas[k], sample); } catch (e) { fail(RULE_HELP[k] + " (" + k + "): " + e.message + "."); }
  }
  const derivedSample = { ...sample, ...Object.fromEntries(NEED_F.map((k) => [k, 10])) };
  const ctx = { A: derivedSample, B: derivedSample, BASE: 5, DMG: 5, DIF: 50 };
  for (const k of NEED_R) {
    rules[k] = fml(i.rules?.[k] ?? base.rules[k], RULE_HELP[k] + " (" + k + ")");
    const bad = unknownVars(rules[k], ["BASE", "DMG", "DIF"], statVars);
    if (bad.length) fail(RULE_HELP[k] + " (" + k + "): no conozco " + bad.join(", ") + ". Usa A.<estadística>, B.<estadística>, BASE, DMG o DIF.");
    try { evaluate(rules[k], ctx, []); } catch (e) { fail(RULE_HELP[k] + " (" + k + "): " + e.message + "."); }
  }
  return { formulas, rules };
}

// ---------- capa sobre el lore ----------
const keyOf = (type, data) => String(type === "loot" ? data.key : type === "rules" ? "rules" : data.id);
const idFromKey = (k) => (/^\d+$/.test(k) ? Number(k) : k);

// Junta lo original con lo editado. Devuelve un lore nuevo (nunca modifica el original).
export function overlay(base, baseLoot, rows) {
  const lore = { ...base, items: new Map(base.items), creatures: new Map(base.creatures), recipes: new Map(base.recipes) };
  if (base.chibi) lore.chibi = { ...base.chibi, plantillas: {...base.chibi.plantillas}, pieces: new Map(base.chibi.pieces) };
  const loot = new Map(baseLoot.map((t) => [t.key, t]));
  const maps = { item: lore.items, creature: lore.creatures, recipe: lore.recipes, piece: lore.chibi?.pieces };
  for (const r of rows) {
    const data = r.data == null ? null : JSON.parse(r.data);
    if (r.type === "rules") { if (data) Object.assign(lore, { formulas: data.formulas, rules: data.rules }); continue; }
    if (r.type === "plantilla") { if(data && lore.chibi) lore.chibi.plantillas[r.key] = data; continue; }
    if (r.type === "sound") { lore.sound = data; continue; }
    if (r.type === "loot") { if (data) loot.set(r.key, data); else loot.delete(r.key); continue; }
    const m = maps[r.type];
    if (!m) continue;
    const k = r.type === "piece" ? r.key : idFromKey(r.key);
    // Una criatura editada antes de que existiera «especie» la toma del original.
    const especie = r.type === "creature" && !data?.especie && base.creatures.get(k)?.especie;
    if (data) m.set(k, r.type === "item" ? conMecanica(data) : especie ? { ...data, especie } : data);
    else m.delete(k);
  }
  return { lore, lootTypes: buildLoot([...loot.values()]) };
}

// Caché por base de datos: se reconstruye solo cuando alguien edita algo.
const cache = new WeakMap();
export async function effective(DB, base, baseLoot) {
  const stamp = await DB.prepare("SELECT count(*) n, coalesce(max(updated),0) u FROM content").first();
  const key = stamp.n + "/" + stamp.u;
  const hit = cache.get(DB);
  if (hit?.key === key) return hit;
  const rows = (await DB.prepare("SELECT type,key,data,updated FROM content").all()).results;
  const entry = { key, ...overlay(base, baseLoot, rows), edits: new Map(rows.map((r) => [r.type + ":" + r.key, r])) };
  cache.set(DB, entry);
  return entry;
}

// Lista para el editor del DM: qué fue editado, creado u ocultado.
export const editState = (entry, type, key, base) => {
  const row = entry.edits.get(type + ":" + key);
  return { updated: row?.updated ?? 0, edited: !!row, created: !!row && !base, by: row?.by ?? null };
};

// Fichas actuales (para no borrar algo que un personaje todavía tiene o usa).
async function sheetsWhere(sql, test) {
  const rows = (await sql("SELECT player,sheet FROM character_events e WHERE rev=(SELECT max(rev) FROM character_events WHERE player=e.player)").all()).results;
  return rows.filter((r) => test(JSON.parse(r.sheet))).map((r) => r.player);
}
const holders = (sql, itemId) => sheetsWhere(sql, (s) => (s.inv || []).some((x) => x.item === itemId));

// Cuántas fichas de los mapas cumplen la condición.
async function mapTokens(sql, test) {
  const rows = (await sql("SELECT tokens FROM maps").all()).results;
  return rows.reduce((n, r) => n + JSON.parse(r.tokens).filter(test).length, 0);
}

// Operación del DM: save (crear o editar), delete (ocultar) o restore (volver al original).
export async function contentAction(sql, { dm, seat, b, base, baseLoot, entry, images, audio, placeIds }) {
  if (!dm) fail("Solo los DM editan el catálogo.", 403);
  const type = b.type;
  if (!TYPES.includes(type)) fail("Tipo de contenido desconocido.");
  const { lore, lootTypes } = entry;
  const now = Date.now();
  const maps = { item: lore.items, creature: lore.creatures, recipe: lore.recipes, piece: lore.chibi?.pieces || new Map() };
  const baseMaps = { item: base.items, creature: base.creatures, recipe: base.recipes, piece: base.chibi?.pieces || new Map() };
  const kf = (k) => (type === "piece" ? k : idFromKey(k));
  const key = type === "rules" ? "rules" : type === "sound" ? "config" : type === "loot" ? str(b.key, 40) : String(b.id ?? "");
  const row = key ? await sql("SELECT updated FROM content WHERE type=? AND key=?", type, key).first() : null;
  const checkRev = () => { if (b.updated !== undefined && (row?.updated ?? 0) !== b.updated) fail("Otro DM cambió esto mientras lo editabas. Vuelve a abrirlo.", 409); };
  const write = (k, data) => sql("INSERT INTO content(type,key,data,updated,by) VALUES(?,?,?,?,?) ON CONFLICT(type,key) DO UPDATE SET data=excluded.data,updated=excluded.updated,by=excluded.by", type, k, data == null ? null : JSON.stringify(data), Math.max(now, (row?.updated ?? 0) + 1), seat).run();

  if (type === "plantilla") {
    if (!Object.hasOwn(base.chibi.plantillas, key) || b.op !== "save" || !b.data) fail("Plantilla desconocida.");
    checkRev();
    await write(key, plantillaLimpia(b.data, lore.chibi));
    return key;
  }
  const enUso = id => [lore.chibi.default, ...Object.values(lore.chibi.plantillas), ...Object.values(lore.chibi.npc)].some(t => Object.values(t.parts).includes(id) || t.sugeridas?.includes(id));
  if (b.op === "restore") {
    checkRev();
    const exists = type === "rules" || type === "sound" ? true : type === "loot" ? baseLoot.some((t) => t.key === key) : baseMaps[type].has(kf(key));
    if (!exists) fail("Esto lo creó un DM: no hay original al que volver. Puedes borrarlo.");
    await sql("DELETE FROM content WHERE type=? AND key=?", type, key).run();
    return;
  }
  if (b.op === "delete") {
    if (type === "rules" || type === "sound") fail("Esto no se borra; puedes restaurar lo original.");
    checkRev();
    if (type === "loot") {
      if (!lootTypes.has(key)) fail("Ese contenedor ya no existe.", 404);
      const used = await mapTokens(sql, (t) => t.container === key);
      if (used) fail("Hay " + used + " contenedor(es) de este tipo en los mapas. Quítalos primero.", 409);
    } else {
      const id = kf(key);
      if (!maps[type].has(id)) fail("Eso ya no existe.", 404);
      if (type === "piece") {
        if (enUso(id)) fail("Una plantilla utiliza esta pieza.",409);
        const who = await sheetsWhere(sql, (s) => Object.values(s.avatar?.parts || {}).includes(id));
        if (who.length) fail("La usan " + who.length + " chibi(s). Cámbiala en sus fichas primero.", 409);
        const items = [...lore.items.values()].filter((x) => x.pieza === id);
        if (items.length) fail("La usa el objeto «" + items[0].nombre + "». Quítasela primero.", 409);
      }
      if (type === "item") {
        const who = await holders(sql, id);
        if (who.length) fail("Lo tienen " + who.length + " personaje(s). Retíraselo primero.", 409);
      }
      if (type === "creature") {
        if (await mapTokens(sql, (t) => t.creature === id)) fail("Hay fichas de esta criatura en el mapa. Quítalas primero.", 409);
      }
    }
    const exists = type === "loot" ? baseLoot.some((t) => t.key === key) : baseMaps[type].has(kf(key));
    if (exists) await write(key, null);
    else await sql("DELETE FROM content WHERE type=? AND key=?", type, key).run();
    return;
  }
  if (b.op !== "save") fail("Operación desconocida.");
  const data = b.data && typeof b.data === "object" ? b.data : fail("Faltan los datos.");
  if (type === "rules") {
    checkRev();
    await write("rules", cleanRules(data, lore));
    return;
  }
  if (type === "sound") {
    checkRev();
    await write("config", cleanSound(data, audio, placeIds));
    return;
  }
  if (type === "loot") {
    let k = key;
    if (!k) {
      const slug = str(data.name, 40).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "contenedor";
      k = slug;
      for (let n = 2; lootTypes.has(k) || await sql("SELECT 1 FROM content WHERE type='loot' AND key=?", k).first(); n++) k = slug + "-" + n;
    } else {
      if (!/^[a-z0-9-]{1,40}$/.test(k) || !lootTypes.has(k)) fail("Ese contenedor ya no existe.", 404);
      checkRev();
    }
    await write(k, cleanLoot(data, lootTypes.get(k), k));
    return k;
  }
  if (type === "piece") {
    if (!lore.chibi) fail("No hay juego de piezas chibi.");
    let k = key;
    if (!k) {
      const slug = "dm-" + (str(data.name, 40).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pieza");
      k = slug.slice(0, 44);
      for (let n = 2; maps.piece.has(k) || await sql("SELECT 1 FROM content WHERE type='piece' AND key=?", k).first(); n++) k = slug.slice(0, 40) + "-" + n;
    } else {
      if (!PIECE_ID.test(k) || !maps.piece.has(k)) fail("Esa pieza ya no existe.", 404);
      checkRev();
    }
    const clean = cleanPiece(data, maps.piece.get(k), k, lore.chibi, images);
    const was = maps.piece.get(k);
    if (was && was.slot !== clean.slot && (enUso(k) || (await sheetsWhere(sql, (s) => s.avatar?.parts?.[was.slot] === k)).length)) fail("Hay chibis que usan esta pieza en " + was.slot + ": no se puede cambiar de ranura.", 409);
    await write(k, clean);
    return k;
  }
  // Objetos, criaturas y recetas comparten la numeración (como en el proyecto de Maple).
  let id;
  if (key) {
    id = idFromKey(key);
    if (!maps[type].has(id)) fail("Eso ya no existe.", 404);
    checkRev();
  } else {
    const nums = [...lore.items.keys(), ...lore.creatures.keys(), ...lore.recipes.keys(), ...base.items.keys(), ...base.creatures.keys(), ...base.recipes.keys()].filter((x) => typeof x === "number");
    const rows = (await sql("SELECT key FROM content WHERE type IN ('item','creature','recipe')").all()).results.map((r) => Number(r.key)).filter(Number.isSafeInteger);
    id = Math.max(0, ...nums, ...rows) + 1;
  }
  const old = maps[type].get(id) || baseMaps[type].get(id) || null;
  const clean = type === "item" ? cleanItem(data, old, id, images) : type === "creature" ? cleanCreature(data, old, id, images) : cleanRecipe(data, old, id);
  if (clean.pieza && !maps.piece.has(clean.pieza)) fail("La pieza de chibi «" + clean.pieza + "» no existe.");
  const dup = [...maps[type].values()].find((x) => x.id !== id && x.nombre.toLowerCase() === clean.nombre.toLowerCase());
  if (dup) fail("Ya existe «" + dup.nombre + "». Usa otro nombre.");
  await write(String(id), clean);
  return id;
}

export { keyOf };

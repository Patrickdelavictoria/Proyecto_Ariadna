// Creación de personaje según la guía de la DM. Solo para fichas nuevas (las que nacen con «creacion»):
// datos → raíz espiritual (ruletas) → preselección de raza (5 × 1d50) → siete tiradas de 3d6 repartidas a gusto.
// Todo se tira en el servidor y queda guardado: recargar la página no da otra tirada.
import crypto from "node:crypto";
import fs from "node:fs";

const d = (n) => 1 + crypto.randomInt(n);
const STATS = ["FUE", "CON", "AGI", "DES", "INT", "SAB", "CAR"];
// Cada grupo: [nombre, % del grupo, opciones]. Dentro de un grupo todas valen lo mismo.
const AFINIDAD = [
  ["Básico", 60, ["Fuego", "Agua", "Tierra", "Aire", "Luz", "Oscuridad"]], ["Medio", 20, ["Metal", "Madera", "Veneno", "Sonido"]],
  ["Bajo", 10, ["Electricidad", "Sangre", "Bestia", "Mente"]], ["Especializado", 9, ["Inscripción", "Invocación", "Armamento", "Constructo", "Artillería", "Espíritu"]], ["Especial", 1, null]
];
const ESPECIAL = [["Información", 25], ["Ilusión", 25], ["Solar", 20], ["Lunar", 20], ["Portal", 5], ["Dimensión", 1], ["Espíritu", 1], ["Caos", 1], ["Abismo", 1], ["Glitch", 1]];
const RAIZ = [["Primordial", 74, 1], ["Dual", 10, 2], ["Trina", 5, 3], ["Cuádruple", 3, 4], ["Pentaria", 2, 5], ["Arcoíris", 1, 6], ["Nula", 5, 0]];
// Lo que ve el jugador: solo los porcentajes.
export const PORCENTAJES = { raiz: RAIZ.map(([n, p]) => [n, p]), afinidad: AFINIDAD.map(([n, p, l]) => [n, p, l || []]), especial: ESPECIAL };

const sorteo = (tabla, n = d(100)) => { let t = 0; return tabla.find((f) => n <= (t += f[1])) || tabla.at(-1); };
function elemento(ya) {
  for (let i = 0; i < 1000; i++) {
    const n = d(100), g = sorteo(AFINIDAD, n), e = g[2] ? g[2][crypto.randomInt(g[2].length)] : sorteo(ESPECIAL)[0];
    if (!ya.includes(e)) return [e, n];
  }
  throw Error("No quedan elementos.");
}
// «dados» son los 1d100 que salieron, para verlos rodar: primero el del tipo y luego uno por afinidad.
export function tirarRaiz() {
  const uno = d(100), [tipo, , n] = sorteo(RAIZ, uno), elementos = [], dados = [uno];
  while (elementos.length < n) {
    const [e, salio] = elemento(elementos);
    elementos.push(e); dados.push(salio);
  }
  return { tipo, elementos, dados };
}

const texto = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// Un paso de la creación. Devuelve el mensaje para la actividad.
export function crear(s, b, lore) {
  const no = (m) => { throw Object.assign(Error(m), { status: 400 }); }, c = s.creacion || no("Esta ficha ya está hecha.");
  if (b.paso === "datos") {
    const name = texto(b.name, 48), altura = Number(b.altura), peso = Number(b.peso);
    if (!name) no("Escribe el nombre de tu personaje.");
    if (!(altura >= 50 && altura <= 300)) no("La altura va en centímetros, entre 50 y 300.");
    if (!(peso >= 10 && peso <= 400)) no("El peso va en kilos, entre 10 y 400.");
    Object.assign(s, { name, altura: Math.round(altura), peso: Math.round(peso), desc: texto(b.desc, 2000) });
    c.datos = true;
    return "Creación · " + name + ", " + s.altura + " cm y " + s.peso + " kg";
  }
  if (!c.datos) no("Primero completa los datos iniciales.");
  if (b.paso === "raiz") {
    if (c.raiz) no("Tu raíz espiritual ya está decidida.");
    ({ dados: c.dadosRaiz, ...c.raiz } = tirarRaiz());
    s.raiz = c.raiz.tipo + (c.raiz.elementos.length ? " (" + c.raiz.elementos.join(", ") + ")" : "");
    s.raizEspiritual = c.raiz;
    return "Creación · raíz espiritual: " + s.raiz;
  }
  if (!c.raiz) no("Primero tira tu raíz espiritual.");
  if (b.paso === "razas") {
    if (c.razas) no("Ya tienes tus cinco opciones.");
    const all = [...lore.races.keys()], got = new Set();
    while (got.size < 5) got.add(all[d(all.length) - 1]); // un 1d50 repetido se vuelve a tirar
    c.razas = [...got];
    return "Creación · cinco opciones de raza";
  }
  if (b.paso === "elegir") {
    if (!c.razas?.includes(b.race)) no("Esa raza no está entre tus opciones.");
    s.razaElegida = b.race;
    return "Creación · preselecciona " + lore.races.get(b.race).name;
  }
  if (!s.razaElegida) no("Primero elige una de tus cinco razas.");
  if (b.paso === "dados") {
    if (c.dados) no("Ya tiraste tus estadísticas.");
    c.tiradas = Array.from({ length: 7 }, () => [d(6), d(6), d(6)]);
    c.dados = c.tiradas.map((t) => t[0] + t[1] + t[2]);
    return "Creación · tiradas de 3d6: " + c.dados.join(", ");
  }
  if (b.paso === "repartir") {
    if (!c.dados) no("Primero tira tus estadísticas.");
    const l = STATS.map((k) => Number(b.stats?.[k])), order = (v) => [...v].sort((p, q) => p - q).join();
    if (order(l) !== order(c.dados)) no("Reparte los siete resultados: cada uno va a una sola estadística.");
    s.stats = Object.fromEntries(STATS.map((k, i) => [k, l[i]]));
    s.cur = null; // PV, maná y energía al máximo con los valores nuevos
    delete s.creacion; s.tutorialListo = false;
    return "Creación terminada · humano de nivel 0 con una mochila. Estadísticas: " + STATS.map((k) => k + " " + s.stats[k]).join(", ");
  }
  no("Paso desconocido.");
}

// Lo que coincide con la raíz espiritual rinde el doble. Las fichas anteriores solo la tienen escrita: «Dual (Fuego, Alquimia)».
const SINONIMOS = { aire: ["aire", "viento"], artilleria: ["artilleria", "alquimia"], alquimia: ["artilleria", "alquimia"] };
function leerRaiz(t) {
  const m = /^\s*([^(]+?)\s*(?:\(([^)]*)\))?\s*$/.exec(t || ""), elementos = (m?.[2] || "").split(/[,/]/).map((e) => e.trim()).filter(Boolean);
  return m && (/^nula$/i.test(m[1]) || elementos.length) ? { tipo: /^nula$/i.test(m[1]) ? "Nula" : m[1], elementos } : null;
}
export function pasivaRaiz(s) {
  const r = s.raizEspiritual || leerRaiz(s.raiz);
  if (!r) return [];
  const el = r.elementos.map((e) => e.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()).flatMap((e) => SINONIMOS[e] || [e]);
  return [{ nombre: "Raíz espiritual", desc: "Lo que coincide con tu raíz rinde el doble.", mods: {}, mult: {}, efectos: [], dano: r.tipo === "Nula" ? { pct: 100, sin_elem: true } : { pct: 100, elem: el }, raiz: el }];
}

// ---------- supervivencia ----------
// A 0 PV hay hasta cinco intentos de 1d100 (90, 80, 70, 60 y 50 o más). Cada fallo deja una secuela; el quinto es la muerte definitiva.
export const INTENTOS = [90, 80, 70, 60, 50];
// Hay niveles con otro final para el quinto (lore/caidas.json, por código). No se repite dos veces seguidas el mismo.
const CAIDAS = JSON.parse(fs.readFileSync(new URL("../lore/caidas.json", import.meta.url), "utf8"));
function desenlace(nivel, anterior) {
  const todos = Object.hasOwn(CAIDAS, String(nivel)) ? CAIDAS[nivel] : [], lista = todos.filter((c) => c.id !== anterior || todos.length === 1);
  let r = lista.length && crypto.randomInt(lista.reduce((n, c) => n + c.peso, 0));
  return lista.find((c) => (r -= c.peso) < 0);
}
// nivel: el código del nivel donde está, si se sabe.
export function sobrevivir(s, lore, pv, tirada = d(100), nivel) {
  const no = (m) => { throw Object.assign(Error(m), { status: 400 }); };
  if (s.muerto) no("Este personaje murió definitivamente.");
  if (!s.dead) no("No está a 0 PV.");
  const n = (s.intentos || 0) + 1, meta = INTENTOS[n - 1];
  if (tirada >= meta) {
    s.dead = false; s.cur.pv = pv; delete s.intentos;
    return "Supervivencia, intento " + n + ": " + tirada + " (necesitaba " + meta + ") · ¡sobrevive! Queda con " + pv + " PV";
  }
  if (n < INTENTOS.length) {
    s.intentos = n;
    s.secuelas = [s.secuelas, "Secuela permanente del intento " + n + ": la concreta el DM (brazo, pierna, ojo, espiritual, interna o cicatriz maldita)."].filter(Boolean).join("\n");
    return "Supervivencia, intento " + n + ": " + tirada + " (necesitaba " + meta + ") · falla y queda con una secuela permanente que decide el DM";
  }
  const otro = desenlace(nivel, s.rescate?.id);
  if (otro) {
    // Sigue adelante con sus secuelas y lo justo de vida. A dónde va a parar lo resuelve quien guarda la ficha.
    s.dead = false; s.cur.pv = 1; delete s.intentos;
    s.rescate = { id: otro.id, at: Date.now(), destino: otro.destino, texto: otro.texto };
    return "Supervivencia, intento " + n + ": " + tirada + " (necesitaba " + meta + ") · " + otro.texto;
  }
  s.muerto = true; s.intentos = n;
  const keep = s.inv.filter((r) => (lore.items.get(r.item) || r.custom)?.rareza === "Error404"), lost = s.inv.length - keep.length;
  s.inv = keep;
  s.equip = Object.fromEntries(Object.entries(s.equip).filter(([, u]) => keep.some((r) => r.uid === u)));
  return "Supervivencia, intento " + n + ": " + tirada + " (necesitaba " + meta + ") · muerte definitiva" + (lost ? ". Pierde sus objetos salvo los de rareza Error404" : "");
}

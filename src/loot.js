// Ruletas de loot: contenedores que el DM coloca en el mapa (cajas, archiveros, mochilas, máquinas).
// Un jugador junto al contenedor paga su coste, tira d100 y recibe el resultado de la tabla.
import fs from "node:fs";
import crypto from "node:crypto";
import { evaluate } from "./formula.js";
import { addItem, CAIDO, current, uid } from "./rules.js";

export const RANKS = { 1: "Común", 2: "Raro", 3: "Excepcional", 4: "Extraordinario", 5: "Superior", 6: "Heroico" };
const COIN = { cobre: 1, plata: 100, oro: 10000 };
const BROKEN_MS = 7 * 24 * 3600e3;
const EXPLOSION = { pct: 0.2, radius: 3 };
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const readLoot = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
export const loadLoot = (file) => buildLoot(readLoot(file));
export function buildLoot(list) {
  return new Map(list.map((t) => {
    const entries = t.entries.map((e) => ({ ...e, effect: effectOf(e.premio, list) }));
    const groups = new Map();
    for (const e of entries) groups.set(e.premio, [...(groups.get(e.premio) || []), e.n]);
    const summary = [...groups].map(([premio, numbers]) => ({ premio, numbers, pct: numbers.length })).sort((a, b) => b.pct - a.pct);
    return [t.key, { ...t, entries, summary }];
  }));
}

// Lo que se envía a la página: datos del contenedor y probabilidades (sin la tabla interna de efectos).
export const lootSummary = (types) => [...types.values()].map(({ key, name, apparition, description, cost, once, summary, note }) => ({ key, name, apparition, description, cost, once, summary, note: note || "" }));

// Interpreta el texto del cartel como un efecto de juego.
export function effectOf(label, list = []) {
  const l = norm(label);
  if (/^(nada|vacio)/.test(l)) return { type: "none" };
  if (/^mimic/.test(l)) return { type: "mimic", name: label.trim() };
  if (/explosion/.test(l)) return { type: "explosion" };
  if (/descompuesta/.test(l)) return { type: "broken" };
  const dice = /(\d*d\d+)/.exec(label)?.[1];
  if (/maldicion permanente/.test(l)) return { type: "mark", kind: "Maldición permanente", dice };
  if (/bendicion permanente/.test(l)) return { type: "mark", kind: "Bendición permanente", dice };
  if (/\(evolucion/.test(l)) {
    const name = label.replace(/\(.*$/, "").trim();
    return { type: "evolve", to: list.find((t) => norm(t.name) === norm(name))?.key || null, name };
  }
  const coin = /monedas de (cobre|plata|oro)/.exec(l);
  if (coin) return { type: "coins", coin: coin[1], dice: dice || "1" };
  const rank = Number(/(\d)\)?\s*$/.exec(label)?.[1] || /\((?:\D*)(\d)\)/.exec(label)?.[1] || 1);
  const cat = /libro de habilidad/.test(l) ? "libro" : /consumible/.test(l) ? "consumible" : /arma|armadura|item/.test(l) ? (/joyeria/.test(l) ? "equipo-joya" : "equipo") : /joyeria/.test(l) ? "joya" : "otro";
  return { type: "item", cat, rank, label: label.trim() };
}

const WEAPON_SLOTS = ["mano", "dosmanos", "pesada", "secundaria", "armadura", "casco", "cara", "capa", "hombrera", "guantes", "cinturon", "piernas", "botas"];
const JEWEL_SLOTS = ["anillo", "pulsera", "talisman", "reliquia"];
function candidates(lore, cat, rank) {
  const rareza = RANKS[rank];
  return [...lore.items.values()].filter((i) => typeof i.id === "number" && i.rareza === rareza && (
    cat === "consumible" ? i.consumible && /^Consumible/.test(i.tipo) && !/^Libro/.test(i.nombre) :
    cat === "libro" ? /^Libro de Habilidad/i.test(i.nombre) :
    cat === "equipo" ? WEAPON_SLOTS.includes(i.slot) :
    cat === "joya" ? JEWEL_SLOTS.includes(i.slot) :
    cat === "equipo-joya" ? [...WEAPON_SLOTS, ...JEWEL_SLOTS].includes(i.slot) : false));
}

// Fichas de contenedor en el mapa: lo que ve el jugador.
export const containerInfo = (types, t) => {
  const type = t.container && types.get(t.container);
  if (!type) return null;
  return { key: type.key, name: type.name, cost: type.cost, once: type.once, opened: !!t.opened, brokenUntil: t.brokenUntil || null };
};

export const costText = (c = {}) => [c.energia && c.energia + " energía", c.mana && c.mana + " maná", c.cobre && c.cobre + " monedas de cobre"].filter(Boolean).join(" · ") || "gratis";

// Abre un contenedor. Devuelve { message, result } y deja hechos los cambios en ficha y mapa.
export async function openContainer(sql, ctx) {
  const { seat, b, lore, types, readMap, saveMap, readSheet, writeSheet, email, inFight } = ctx;
  const me = await sql("SELECT json_extract(sheet,'$.place') place FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", seat).first();
  if (!me?.place || me.place !== b.place) fail("No estás en ese nivel.", 403);
  if (inFight) fail("No puedes abrir contenedores durante una pelea.");
  const m = await readMap(sql, b.place);
  const box = m.tokens.find((t) => t.id === b.token);
  const type = box && box.container && types.get(box.container);
  if (!type || box.hidden) fail("Ese contenedor no está aquí.", 404);
  const mine = m.tokens.find((t) => t.kind === "player" && t.seat === seat);
  if (!mine || Math.max(Math.abs(mine.x - box.x), Math.abs(mine.y - box.y)) > 1) fail("Acércate al contenedor (a una casilla) para abrirlo.");
  if (box.opened) fail("Ese contenedor ya se abrió.");
  if (box.brokenUntil && box.brokenUntil > Date.now()) fail(type.name + " está descompuesta hasta el " + new Date(box.brokenUntil).toLocaleDateString("es-MX") + ".");

  const { rev, sheet } = await readSheet(sql, seat);
  const d = current(sheet, lore), cost = type.cost || {};
  if (sheet.dead) fail(CAIDO);
  if ((cost.energia || 0) > sheet.cur.pe) fail("Te falta energía (" + cost.energia + ").");
  if ((cost.mana || 0) > sheet.cur.pma) fail("Te falta maná (" + cost.mana + ").");
  if ((cost.cobre || 0) > sheet.dinero) fail("Te faltan monedas (" + cost.cobre + " de cobre).");
  // Lo que la tirada le hace a la ficha se apunta para poder repetirlo sobre una ficha releída:
  // el mapa se guarda primero (nadie abre dos veces la misma caja) y la ficha después.
  const cambios = [(sh) => {
    sh.cur.pe = Math.max(0, sh.cur.pe - (cost.energia || 0));
    sh.cur.pma = Math.max(0, sh.cur.pma - (cost.mana || 0));
    sh.dinero = Math.max(0, sh.dinero - (cost.cobre || 0));
  }];

  // Collar Heptaclípso: suma al dado, sin pasar de 100.
  const natural = 1 + crypto.randomInt(100), bono = sheet.suerte || 0, roll = Math.min(100, natural + bono);
  cambios.push((sh) => { delete sh.suerte; });
  const entry = type.entries.find((e) => e.n === roll), eff = entry.effect;
  let text = entry.premio, img = "", hurt = [];
  const consumed = () => { if (type.once) { box.opened = true; box.name = type.name + " (abierto)"; } };
  switch (eff.type) {
    case "none":
      text = entry.premio + ": no había nada.";
      consumed();
      break;
    case "coins": {
      const n = Math.max(1, Math.floor(evaluate(eff.dice)));
      cambios.push((sh) => { sh.dinero += n * COIN[eff.coin]; });
      text = n + " monedas de " + eff.coin + (eff.coin === "cobre" ? "" : " (" + n * COIN[eff.coin] + " C)");
      consumed();
      break;
    }
    case "item": {
      const pool = candidates(lore, eff.cat, eff.rank);
      if (pool.length) {
        const it = pool[crypto.randomInt(pool.length)];
        cambios.push((sh) => addItem(sh, it, 1));
        text = it.nombre + " (" + entry.premio + ")";
        img = it.img || "";
      } else {
        const nuevo = { uid: uid(), item: "custom", cant: 1, custom: { id: "custom", nombre: eff.label, descripcion: "Premio de " + type.name + ". Aún no hay un objeto de esta categoría y rareza en el catálogo: el DM decide cuál es.", tipo: "Por definir", rareza: RANKS[eff.rank] || "", slot: "", bonos: [], habilidades: [], pasivas: [] } };
        cambios.push((sh) => sh.inv.push({ ...nuevo, uid: uid() }));
        text = eff.label + " (por definir con el DM)";
      }
      consumed();
      break;
    }
    case "mark": {
      const value = eff.dice ? Math.max(1, Math.floor(evaluate(eff.dice))) : null;
      const marca = { uid: uid(), item: "custom", cant: 1, custom: { id: "custom", nombre: eff.kind + (value ? " (" + value + ")" : ""), descripcion: eff.kind + " obtenida en " + type.name + (value ? ", con " + eff.dice + " = " + value : "") + ". Su efecto lo define el DM.", tipo: "Marca", rareza: "", slot: "", bonos: [], habilidades: [], pasivas: [] } };
      cambios.push((sh) => sh.inv.push({ ...marca, uid: uid() }));
      text = eff.kind + (value ? " (" + eff.dice + " = " + value + ")" : "");
      consumed();
      break;
    }
    case "mimic": {
      const cr = [...lore.creatures.values()].find((c) => c.nombre === type.mimic) || [...lore.creatures.values()].find((c) => /mimic/i.test(c.nombre));
      Object.assign(box, { kind: "enemy", creature: cr?.id ?? null, img: cr?.img || "", name: eff.name, nivel: (cr?.nivel || 0) + (type.mimicBonus || 0), container: null, hidden: false });
      text = "¡" + eff.name + "! El contenedor cobra vida.";
      img = cr?.img || "";
      break;
    }
    case "explosion": {
      m.tokens = m.tokens.filter((t) => t !== box);
      hurt = m.tokens.filter((t) => t.kind === "player" && Math.max(Math.abs(t.x - box.x), Math.abs(t.y - box.y)) <= EXPLOSION.radius).map((t) => t.seat);
      text = "¡Explosión! Daño del 20 % de la vida máxima a todos en 3 casillas.";
      break;
    }
    case "broken":
      box.brokenUntil = Date.now() + BROKEN_MS;
      text = type.name + " se descompone: no funcionará durante una semana.";
      break;
    case "evolve": {
      const next = eff.to && types.get(eff.to);
      if (next) Object.assign(box, { container: next.key, name: next.name, opened: false });
      else Object.assign(box, { container: null, name: eff.name + " (por definir)" });
      text = "¡Evoluciona a " + eff.name + "!" + (next ? " Se puede abrir otra vez." : " Su tabla aún no está definida.");
      break;
    }
  }
  await saveMap(sql, m);
  const result = { container: type.name, roll, ...(bono ? { natural, bono } : {}), premio: entry.premio, text, img, effect: eff.type, at: Date.now() };
  cambios.push((sh) => { sh.lastLoot = result; });
  const message = type.name + " · d100 = " + (bono ? natural + " + " + bono + " = " : "") + roll + " → " + text + (costText(cost) !== "gratis" ? " · coste: " + costText(cost) : "");
  // La explosión también daña a quien la provocó.
  if (hurt.includes(seat)) cambios.push((sh) => {
    const dmg = Math.max(1, Math.floor(d.PV * EXPLOSION.pct));
    sh.cur.pv = Math.max(0, sh.cur.pv - dmg);
    sh.dead = sh.cur.pv <= 0;
  });
  let ficha = { rev, sheet };
  for (let attempt = 0; ; attempt++) {
    for (const c of cambios) c(ficha.sheet);
    if (await writeSheet(sql, { p: seat, rev: ficha.rev, sheet: ficha.sheet, message, seat, email, dm: false })) break;
    if (attempt >= 4) fail("No se pudo guardar tu ficha. Avisa a tu DM: el contenedor ya se abrió.", 409);
    ficha = await readSheet(sql, seat);
  }
  for (const other of hurt.filter((s) => s !== seat)) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const o = await readSheet(sql, other);
      const od = current(o.sheet, lore), dmg = Math.max(1, Math.floor(od.PV * EXPLOSION.pct));
      o.sheet.cur.pv = Math.max(0, o.sheet.cur.pv - dmg);
      o.sheet.dead = o.sheet.cur.pv <= 0;
      if (await writeSheet(sql, { p: other, rev: o.rev, sheet: o.sheet, message: "Alcanzado por una explosión de " + type.name + " · −" + dmg + " PV", seat, email, dm: false })) break;
    }
  }
  return { message, result };
}

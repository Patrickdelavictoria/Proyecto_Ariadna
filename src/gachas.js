// Gachas (ruletas de premios) y bandeja de dados (tiradas libres del DM y tiradas que pide a sus jugadores).
// Cada gacha tiene un dado (d100 por defecto) y una tabla número → premio. Tirar cuesta un vale
// de ese gacha. Los DM crean, editan y activan gachas por temporada o evento.
import fs from "node:fs";
import crypto from "node:crypto";
import { evaluate } from "./formula.js";
import { addItem, dropItem, findItemByName } from "./rules.js";

const seeded = new WeakSet(); // una vez por base de datos
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };

export async function ensureGachas(DB, sql, file) {
  if (seeded.has(DB)) return;
  if (!(await sql("SELECT 1 FROM meta WHERE key='gachas_seeded'").first())) {
    const list = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const g of list) {
      await sql("INSERT INTO gachas(name,season,description,banner,die,entries,active,updated) VALUES(?,?,?,?,?,?,?,?)", g.name, g.season, g.description, "/media/gachas/" + g.banner, g.die, JSON.stringify(g.entries.map((e) => ({ n: e.n, premio: e.premio, cant: e.cant }))), g.active ? 1 : 0, Date.now()).run();
    }
    await sql("INSERT OR IGNORE INTO meta(key,value) VALUES('gachas_seeded','1')").run();
  }
  seeded.add(DB);
}

const isOpen = (g, now = Date.now()) => !!g.active && (!g.starts || g.starts <= now) && (!g.ends || g.ends > now);

export const openGachas = async (sql) => (await sql("SELECT id,name,active,starts,ends FROM gachas ORDER BY id").all()).results.filter((g) => isOpen(g));

// Resume la tabla: probabilidad de cada premio según cuántos números le tocan.
function summary(g, lore) {
  const groups = new Map();
  for (const e of g.entries) {
    const key = e.premio + "|" + e.cant;
    if (!groups.has(key)) {
      const it = findItemByName(lore, e.premio);
      groups.set(key, { premio: e.premio, cant: e.cant, img: it?.img || "", hue: it?.hue ?? null, rareza: it?.rareza || "", descripcion: it?.descripcion || "", numbers: [] });
    }
    groups.get(key).numbers.push(e.n);
  }
  return [...groups.values()].map((x) => ({ ...x, pct: Math.round((x.numbers.length / g.die) * 10000) / 100 })).sort((a, b) => b.numbers.length - a.numbers.length);
}

export async function listGachas(sql, { dm, lore }) {
  const rows = (await sql("SELECT * FROM gachas ORDER BY active DESC, id DESC").all()).results;
  return rows
    .map((r) => ({ ...r, entries: JSON.parse(r.entries) }))
    .filter((g) => dm || isOpen(g))
    .map((g) => ({ id: g.id, name: g.name, season: g.season, description: g.description, banner: g.banner, die: g.die, active: !!g.active, open: isOpen(g), starts: g.starts, ends: g.ends, updated: g.updated, entries: g.entries, summary: summary(g, lore) }));
}

// Texto del editor: una línea por número o rango. «1: Caramelo de Fuerza», «2-5: Dado de la Segunda Jugada (1d4)».
export function parseEntries(text, die, lore) {
  const entries = new Map(), errors = [];
  for (const [i, raw] of String(text || "").split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d+)\s*(?:[-–]\s*(\d+))?\s*[:.=]\s*(.+?)\s*(?:\((\d*d\d+|\d+)\))?\s*$/i.exec(line);
    if (!m) { errors.push("Línea " + (i + 1) + ": usa «número: premio»."); continue; }
    const from = +m[1], to = m[2] ? +m[2] : from, name = m[3].trim(), cant = m[4] || "1";
    if (from < 1 || to > die || to < from) { errors.push("Línea " + (i + 1) + ": números fuera de 1–" + die + "."); continue; }
    const it = findItemByName(lore, name);
    if (!it) { errors.push("Línea " + (i + 1) + ": «" + name + "» no está en el catálogo."); continue; }
    try { evaluate(cant); } catch { errors.push("Línea " + (i + 1) + ": cantidad inválida."); continue; }
    for (let n = from; n <= to; n++) entries.set(n, { n, premio: it.nombre, cant });
  }
  const missing = Array.from({ length: die }, (_, k) => k + 1).filter((n) => !entries.has(n));
  if (missing.length) errors.push("Faltan premios para: " + (missing.length > 12 ? missing.slice(0, 12).join(", ") + "…" : missing.join(", ")) + ".");
  if (errors.length) fail(errors.slice(0, 6).join(" "));
  return [...entries.values()].sort((a, b) => a.n - b.n);
}

export async function gachaAdmin(sql, { dm, b, lore, images }) {
  if (!dm) fail("Solo dirección administra los gachas.", 403);
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const date = (v) => (v === null || v === "" || v === undefined ? null : Number.isSafeInteger(v) ? v : fail("Fecha inválida."));
  if (b.op === "delete") {
    await sql("DELETE FROM gachas WHERE id=?", b.id).run();
    return;
  }
  if (b.op === "toggle") {
    const r = await sql("UPDATE gachas SET active=?,updated=? WHERE id=?", b.active ? 1 : 0, Date.now(), b.id).run();
    if (!r.meta.changes) fail("Ese gacha no existe.", 404);
    return;
  }
  if (!name || name.length > 80) fail("El nombre es obligatorio (hasta 80 caracteres).");
  const die = Number.isInteger(b.die) && b.die >= 2 && b.die <= 1000 ? b.die : fail("El dado debe ser de 2 a 1000 caras.");
  const entries = parseEntries(b.table, die, lore);
  const banner = b.banner === undefined || b.banner === null ? null : /^\/media\/gachas\/[a-z0-9-]+\.webp$/.test(b.banner) || images.exists(b.banner) ? b.banner : fail("La imagen no está disponible.");
  const fields = [name, String(b.season || "").trim().slice(0, 40), String(b.description || "").trim().slice(0, 600), die, JSON.stringify(entries), b.active ? 1 : 0, date(b.starts), date(b.ends), Date.now()];
  if (b.op === "create") {
    await sql("INSERT INTO gachas(name,season,description,die,entries,active,starts,ends,updated,banner) VALUES(?,?,?,?,?,?,?,?,?,?)", ...fields, banner).run();
  } else if (b.op === "update") {
    const r = await sql("UPDATE gachas SET name=?,season=?,description=?,die=?,entries=?,active=?,starts=?,ends=?,updated=?,banner=coalesce(?,banner) WHERE id=?", ...fields, banner, b.id).run();
    if (!r.meta.changes) fail("Ese gacha no existe.", 404);
  } else fail("Operación de gacha desconocida.");
}

// Tirada de gacha sobre una ficha (gasta 1 vale). La tirada se hace aquí, en el servidor.
export async function rollGacha(sql, s, b, lore) {
  const g = await sql("SELECT * FROM gachas WHERE id=?", b.gacha).first();
  if (!g || !isOpen(g)) fail("Ese gacha no está disponible.");
  s.vales ||= {};
  if (b.op === "gacha") {
    if (!((s.vales[g.id] || 0) > 0)) fail("No tienes vales de este gacha.");
    s.vales[g.id]--;
    const pull = draw(g, s, lore);
    s.lastGacha = { gacha: g.id, ...pull, rerolled: false, at: Date.now() };
    return { pull: logRow(g, pull, false), message: "Gacha «" + g.name + "» · d" + g.die + " = " + pull.roll + " → " + pull.nombre + " ×" + pull.cant, result: s.lastGacha };
  }
  // Segunda jugada: devuelve el premio anterior y vuelve a tirar, una sola vez por tirada.
  const last = s.lastGacha;
  if (!last || last.gacha !== g.id || last.rerolled) fail("No hay una tirada reciente que repetir en este gacha.");
  const dice = s.inv.find((r) => r.item === "dado_segunda");
  if (!dice) fail("No tienes un Dado de la Segunda Jugada.");
  const prize = s.inv.find((r) => r.item === last.item && r.cant >= last.cant);
  if (!prize) fail("Ya usaste o moviste el premio anterior; no se puede repetir.");
  // Si el premio fue otro Dado de la Segunda Jugada, hace falta uno más aparte del que se devuelve.
  if (last.item === "dado_segunda" && s.inv.filter((r) => r.item === "dado_segunda").reduce((n, r) => n + r.cant, 0) <= last.cant) fail("El dado que ganaste se devuelve: necesitas otro Dado de la Segunda Jugada para repetir.");
  dropItem(s, prize, last.cant);
  dropItem(s, s.inv.find((r) => r.item === "dado_segunda"));
  const pull = draw(g, s, lore);
  s.lastGacha = { gacha: g.id, ...pull, rerolled: true, previous: last.roll, at: Date.now() };
  return { pull: logRow(g, pull, true), message: "Segunda jugada en «" + g.name + "» · " + last.nombre + " devuelto · d" + g.die + " = " + pull.roll + " → " + pull.nombre + " ×" + pull.cant, result: s.lastGacha };
}

function draw(g, s, lore) {
  const roll = 1 + crypto.randomInt(g.die);
  const e = JSON.parse(g.entries).find((x) => x.n === roll);
  const it = findItemByName(lore, e.premio);
  const rolls = [];
  const cant = Math.max(1, Math.floor(evaluate(e.cant, {}, rolls)));
  addItem(s, it, cant);
  return { roll, item: it.id, nombre: it.nombre, rareza: it.rareza || "", img: it.img || "", hue: it.hue ?? null, cant, cantRoll: rolls.join(", ") };
}
const logRow = (g, p, reroll) => ({ gacha: g.id, gacha_name: g.name, roll: p.roll, item: p.item, nombre: p.nombre, rareza: p.rareza, cant: p.cant, reroll: +reroll });

// Se guarda solo después de escribir la ficha (si la escritura falla, la tirada no cuenta).
export async function logPull(sql, player, row) {
  await sql("INSERT INTO gacha_pulls(player,gacha,gacha_name,roll,item,nombre,rareza,cant,reroll,created) VALUES (?,?,?,?,?,?,?,?,?,?)", player, row.gacha, row.gacha_name, row.roll, row.item, row.nombre, row.rareza, row.cant, row.reroll, Date.now()).run();
}

// Historial: el jugador ve sus tiradas; el DM, las de su grupo con estadísticas por gacha, jugador y rareza.
export async function gachaLog(sql, { players, dm, gacha, names = {} }) {
  if (!players.length) return { pulls: [], stats: null };
  const marks = players.map(() => "?").join(",");
  const filter = Number.isInteger(gacha) ? " AND gacha=?" : "";
  const args = Number.isInteger(gacha) ? [...players, gacha] : players;
  const pulls = (await sql("SELECT id,player,gacha,gacha_name,roll,item,nombre,rareza,cant,reroll,created FROM gacha_pulls WHERE player IN (" + marks + ")" + filter + " ORDER BY id DESC LIMIT " + (dm ? 200 : 50), ...args).all()).results;
  if (!dm) return { pulls, stats: null };
  const count = async (col) => (await sql("SELECT " + col + " AS k, count(*) AS n FROM gacha_pulls WHERE player IN (" + marks + ")" + filter + " GROUP BY " + col + " ORDER BY n DESC", ...args).all()).results;
  const [byPlayer, byRareza, byItem] = await Promise.all([count("player"), count("rareza"), count("nombre")]);
  const total = byPlayer.reduce((a, x) => a + x.n, 0);
  return { pulls, stats: { total, byPlayer: byPlayer.map((x) => ({ ...x, name: names[x.k] || "Plaza " + x.k })), byRareza, byItem: byItem.slice(0, 15) } };
}

// ---------- bandeja de dados ----------
// El DM tira lo que quiera. El jugador solo tira cuando su DM se lo pide (dice_requests):
// la tirada la decide el DM (dados, modificador y motivo) y la hace el servidor.
// Las acciones que ya piden dado por sí mismas (D20 de la mesa, gachas, contenedores, peleas)
// tiran en su propio flujo y no pasan por aquí.
function diceSpec(b) {
  const count = b.count ?? 1, sides = b.sides, mod = b.mod || 0;
  if (!Number.isInteger(count) || count < 1 || count > 20) fail("Entre 1 y 20 dados.");
  if (![2, 4, 6, 8, 10, 12, 20, 100].includes(sides)) fail("Dado no permitido.");
  if (!Number.isInteger(mod) || Math.abs(mod) > 1000) fail("Modificador inválido.");
  return { count, sides, mod, label: String(b.label || "").trim().slice(0, 60) };
}

async function insertRoll(sql, { seat, director, spec, secret }) {
  const { count, sides, mod, label } = spec;
  const each = Array.from({ length: count }, () => 1 + crypto.randomInt(sides));
  const total = each.reduce((a, c) => a + c, 0) + mod;
  const expr = count + "d" + sides + (mod ? (mod > 0 ? "+" : "") + mod : "");
  return (await sql("INSERT INTO dice(seat,director,label,expr,total,detail,private,created) VALUES(?,?,?,?,?,?,?,?)", seat, director, label, expr, total, JSON.stringify(each), secret ? 1 : 0, Date.now()).run()).meta.last_row_id;
}

// Tirada que exige una acción del propio juego (convencer a un personaje): la ven el jugador y su DM. Devuelve el dado sin el bono.
export async function rollAction(sql, { seat, director, mod, label }) {
  const id = await insertRoll(sql, { seat, director, spec: { count: 1, sides: 20, mod, label }, secret: false });
  return JSON.parse((await sql("SELECT detail FROM dice WHERE id=?", id).first()).detail)[0];
}

export async function rollDice(sql, { seat, dm, director, group = [], b }) {
  if (b.op === "request") {
    if (!dm) fail("Solo dirección pide tiradas.", 403);
    const spec = diceSpec(b);
    const players = [...new Set(Array.isArray(b.players) ? b.players : [b.player])];
    if (!players.length || players.some((p) => !group.includes(p))) fail("Elige jugadores de tu grupo.", 403);
    for (const p of players) await sql("INSERT INTO dice_requests(player,director,count,sides,mod,label,created) VALUES(?,?,?,?,?,?,?)", p, seat, spec.count, spec.sides, spec.mod, spec.label, Date.now()).run();
    return;
  }
  if (b.op === "cancel") {
    if (!dm) fail("Solo dirección retira peticiones.", 403);
    const r = await sql("DELETE FROM dice_requests WHERE id=? AND roll IS NULL AND (director=? OR player IN (" + (group.join(",") || "0") + "))", b.request, seat).run();
    if (!r.meta.changes) fail("Esa petición ya no está pendiente.", 409);
    return;
  }
  if (dm) return void (await insertRoll(sql, { seat, director, spec: diceSpec(b), secret: !!b.private }));
  // Jugador: solo con una petición pendiente, y con los dados que pidió el DM.
  if (!Number.isInteger(b.request)) fail("Solo tiras cuando tu director te lo pide o una acción lo requiere.", 403);
  const req = await sql("SELECT * FROM dice_requests WHERE id=? AND player=? AND roll IS NULL", b.request, seat).first();
  if (!req) fail("Esa tirada ya no está pendiente.", 409);
  // Se reserva antes de tirar para que dos pestañas no tiren dos veces la misma petición.
  if (!(await sql("UPDATE dice_requests SET roll=0 WHERE id=? AND roll IS NULL", req.id).run()).meta.changes) fail("Esa tirada ya no está pendiente.", 409);
  const id = await insertRoll(sql, { seat, director, spec: { count: req.count, sides: req.sides, mod: req.mod, label: req.label || "Tirada pedida" }, secret: false });
  await sql("UPDATE dice_requests SET roll=? WHERE id=?", id, req.id).run();
}

// Peticiones pendientes: el jugador ve las suyas; el DM, las de su grupo.
export async function pendingDice(sql, { seat, dm, group }) {
  const rows = dm
    ? (await sql("SELECT * FROM dice_requests WHERE roll IS NULL AND (director=? OR player IN (" + (group.join(",") || "0") + ")) ORDER BY id", seat).all()).results
    : (await sql("SELECT * FROM dice_requests WHERE roll IS NULL AND player=? ORDER BY id", seat).all()).results;
  return rows.map((r) => ({ id: r.id, player: r.player, director: r.director, count: r.count, sides: r.sides, mod: r.mod, label: r.label, expr: r.count + "d" + r.sides + (r.mod ? (r.mod > 0 ? "+" : "") + r.mod : ""), created: r.created }));
}

// Jugador: sus tiradas y las públicas de su DM. DM: las de su grupo y las suyas.
export async function recentDice(sql, { seat, dm, director, group }) {
  const rows = dm
    ? (await sql("SELECT * FROM dice WHERE director=? OR seat IN (" + (group.join(",") || "0") + ") ORDER BY id DESC LIMIT 20", seat).all()).results
    : (await sql("SELECT * FROM dice WHERE seat=? OR (seat=? AND private=0) ORDER BY id DESC LIMIT 20", seat, director).all()).results;
  return rows.map((r) => ({ id: r.id, seat: r.seat, label: r.label, expr: r.expr, total: r.total, detail: JSON.parse(r.detail), private: !!r.private, created: r.created }));
}

// Personajes que pelean, acompañan o son atacados, y peticiones de ataque entre jugadores.
// Un personaje acompaña a un solo jugador: lo asigna el DM, lo convence el jugador (Carisma) o lo contrata (dinero).
// Convencer y contratar están apagados hasta que el DM los permita en cada personaje.
import crypto from "node:crypto";
import { applyOp, current, newSheet, norm, CAIDO, STATS } from "./rules.js";
import { readMap, saveMap, dist } from "./maps.js";
import { sucesoDe } from "./mundo/efectos.js";
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
export const DIA = 864e5;
export const MAX_PROPIOS = 1;  // los que un jugador consigue por su cuenta
export const MAX_COMPANEROS = 3; // contando los que asigna el DM
const PETICION = 30 * 60e3;    // una petición de ataque sin responder se olvida
// Dificultad base para convencer y lo que cambia según la relación. Números prudentes: los confirma Diana.
const DIFICULTAD = 15, TRATO = { Aliado: -5, Amistoso: -2, Neutral: 0, Desconocida: 0, Desconfiado: 5 };
export const bonoCarisma = (car) => Math.floor((car - 10) / 2);

// ---------- ficha de combate del personaje ----------
const entero = (v, lo, hi, def) => (v === undefined || v === null || v === "" ? def : Number.isInteger(v) && v >= lo && v <= hi ? v : fail("Hay un número fuera de rango (" + lo + " a " + hi + ")."));
export function cleanFicha(f = {}) {
  f ||= {};
  return {
    nivel: entero(f.nivel, 0, 9999, 1), raza: typeof f.raza === "string" ? f.raza : "", stats: Object.fromEntries(STATS.map((k) => [k, entero(f.stats?.[k], 1, 9999, 10)])),
    convencer: !!f.convencer, dif: entero(f.dif, 1, 40, DIFICULTAD), contratar: !!f.contratar, precio: entero(f.precio, 0, 1e9, 50), dias: entero(f.dias, 1, 365, 1), caido: !!f.caido
  };
}
export const readFicha = (n) => { try { return cleanFicha(n?.ficha ? JSON.parse(n.ficha) : {}); } catch { return cleanFicha(); } };
// La ficha con la que pelea: la raza del catálogo (la elegida o la que coincida con su texto) con sus bonos y habilidades.
export function npcSheet(n, lore) {
  const f = readFicha(n), s = newSheet(), race = lore.raceByName.get(norm(f.raza || n.raza));
  delete s.creacion;
  Object.assign(s, { name: n.name, img: n.img ? "/npc/" + n.id + "?v=" + n.updated : "", nivel: f.nivel, stats: { ...f.stats }, inv: [] });
  current(s, lore);
  if (race) { s.offer = [race.id]; applyOp(s, { op: "choose", race: race.id }, { dm: false, lore }); }
  const d = current(s, lore);
  s.cur = { pv: d.PV, pma: d.PMA, pe: d.PE };
  return s;
}

// ---------- compañeros ----------
const vivos = "(hasta IS NULL OR hasta>?)";
export const companionsOf = async (sql, seats) => (seats.length ? (await sql("SELECT * FROM npc_companions WHERE player IN (" + seats.map(() => "?").join(",") + ") AND " + vivos + " ORDER BY creado", ...seats, Date.now()).all()).results : []);
async function unir(sql, npc, player, modo, hasta) {
  await sql("DELETE FROM npc_companions WHERE npc=? AND NOT " + vivos, npc, Date.now()).run();
  const lista = await companionsOf(sql, [player]);
  if (modo !== "dm" && lista.filter((c) => c.modo !== "dm").length >= MAX_PROPIOS) fail("Ya te acompaña alguien. Despídete primero.");
  if (lista.length >= MAX_COMPANEROS) fail("Ya lleva " + MAX_COMPANEROS + " compañeros.");
  const r = await sql("INSERT OR IGNORE INTO npc_companions(npc,player,modo,hasta,creado) VALUES(?,?,?,?,?)", npc, player, modo, hasta, Date.now()).run();
  if (!r.meta.changes) fail("Ya acompaña a alguien.", 409);
}
// Al separarse se queda donde estaba: la ficha del mapa deja de seguir al jugador.
export async function separar(sql, npc) {
  const c = await sql("SELECT * FROM npc_companions WHERE npc=?", npc).first();
  if (!c) return false;
  const place = (await sql("SELECT json_extract(sheet,'$.place') place FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", c.player).first())?.place;
  for (let i = 0; place && i < 5; i++) {
    const m = await readMap(sql, place), t = m?.tokens.find((k) => k.npc === npc && k.sigue);
    if (!t) break;
    delete t.sigue;
    try { await saveMap(sql, m); break; } catch (error) { if (error.status !== 409) throw error; }
  }
  await sql("DELETE FROM npc_companions WHERE npc=?", npc).run();
  return true;
}
const enPelea = async (sql, npc) => !!(await sql("SELECT 1 FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status IN ('combat','loot') AND json_extract(s.value,'$.npc')=? LIMIT 1", npc).first());
// Lo que cada jugador puede pedirle a un personaje que conoce. La dificultad no se envía.
export function ofertas(n, relation, c, seat, intento) {
  const f = readFicha(n), mio = c?.player === seat;
  return {
    caido: f.caido || undefined, sigue: c ? { mio, hasta: mio ? c.hasta : undefined, modo: mio ? c.modo : undefined } : undefined,
    puede: c || f.caido || relation === "Hostil" ? undefined : { convencer: f.convencer, intentado: !!intento, contratar: f.contratar ? f.precio : null, dias: f.dias }
  };
}

export async function companionAction(sql, { seat, dm, group, email, b, lore, map, today, readSheet, writeSheet, rollD20 }) {
  const npc = (await sql("SELECT * FROM npcs WHERE id=?", Number.isSafeInteger(b.npc) ? b.npc : 0).first()) || fail("Ese personaje ya no existe.", 404);
  const f = readFicha(npc), c = await sql("SELECT * FROM npc_companions WHERE npc=? AND " + vivos, npc.id, Date.now()).first();
  if (["assign", "release", "leave"].includes(b.op) && await enPelea(sql, npc.id)) fail(npc.name + " está en una pelea.", 409);
  if (["assign", "release", "ficha", "recover"].includes(b.op)) {
    if (!dm) fail("Solo el DM administra los personajes.", 403);
    if (c && !group.includes(c.player)) fail(npc.name + " acompaña a un jugador de otro DM.", 403);
    if (b.op === "release") return void (await separar(sql, npc.id) || fail("No acompaña a nadie.", 409));
    if (b.op === "assign") {
      if (!group.includes(b.player)) fail("Ese jugador no está en tu grupo.", 403);
      if (f.caido) fail(npc.name + " está fuera de combate: recupéralo primero.");
      if (c?.player === b.player) return;
      if (c) fail("Ya acompaña a alguien: sepáralos primero.", 409);
      const dias = entero(b.dias, 1, 365, null);
      await unir(sql, npc.id, b.player, "dm", dias ? Date.now() + dias * DIA : null);
      // Quien lo lleva consigo lo conoce.
      await sql("INSERT OR IGNORE INTO npc_links(npc,player,relation,note,updated) VALUES(?,?,'Amistoso','',?)", npc.id, b.player, Date.now()).run();
      return;
    }
    const next = b.op === "recover" ? { ...f, caido: false } : { ...cleanFicha(b.ficha), caido: f.caido };
    if (next.raza && !lore.raceByName.get(norm(next.raza))) fail("Esa raza no está en el catálogo.");
    await sql("UPDATE npcs SET ficha=? WHERE id=?", JSON.stringify(next), npc.id).run();
    return;
  }
  if (dm) fail("Eso lo hace el jugador.", 403);
  if (b.op === "leave") {
    if (c?.player !== seat) fail("No te acompaña.", 409);
    await separar(sql, npc.id);
    return { texto: npc.name + " se queda aquí." };
  }
  if (!["ask", "hire"].includes(b.op)) fail("Acción de personaje desconocida.");
  const me = map?.tokens.find((t) => t.mine), t = map?.tokens.find((k) => k.kind === "npc" && k.npc === npc.id);
  if (!me || !t || dist(me, t) > 1) fail("Acércate para hablar.", 409);
  const relation = (await sql("SELECT relation FROM npc_links WHERE npc=? AND player=?", npc.id, seat).first())?.relation;
  if (!relation) fail("Todavía no se conocen.");
  if (c) fail("Ya acompaña a alguien.", 409);
  if (f.caido) fail(npc.name + " está fuera de combate.");
  if (relation === "Hostil") fail(npc.name + " no quiere saber nada de ti.");
  const { rev, sheet } = await readSheet(sql, seat);
  if (sheet.dead) fail(CAIDO);
  if (b.op === "ask") {
    if (!f.convencer) fail(npc.name + " no irá contigo solo por pedírselo.");
    if ((await companionsOf(sql, [seat])).some((k) => k.modo !== "dm")) fail("Ya te acompaña alguien. Despídete primero.");
    const try1 = await sql("INSERT OR IGNORE INTO npc_tries(npc,player,dia) VALUES(?,?,?)", npc.id, seat, today).run();
    if (!try1.meta.changes) fail("Hoy ya lo intentaste. Vuelve a pedírselo otro día.");
    const bono = bonoCarisma(current(sheet, lore).CAR), dado = await rollD20(bono, "Convencer a " + npc.name), total = dado + bono;
    // Un 1 falla siempre y un 20 siempre lo logra.
    const ok = dado === 20 || dado !== 1 && total >= f.dif + (TRATO[relation] ?? 0);
    if (ok) await unir(sql, npc.id, seat, "carisma", Date.now() + f.dias * DIA);
    return { ok, dado, bono, texto: ok ? npc.name + " acepta ir contigo " + (f.dias === 1 ? "un día" : f.dias + " días") + "." : npc.name + " no se deja convencer." };
  }
  if (!f.contratar) fail(npc.name + " no se contrata.");
  if (sheet.dinero < f.precio) fail("No te alcanza: cuesta " + f.precio + " C.");
  await unir(sql, npc.id, seat, "contrato", Date.now() + f.dias * DIA); // primero el lugar: nadie paga por alguien ya ocupado
  sheet.dinero -= f.precio;
  let paid = false;
  try { paid = await writeSheet(sql, { p: seat, rev, sheet, message: "Contrata a " + npc.name + " · −" + f.precio + " C", seat, email, dm: false }); }
  finally { if (!paid) await sql("DELETE FROM npc_companions WHERE npc=? AND player=?", npc.id, seat).run(); }
  if (!paid) fail("Tu ficha cambió. Vuelve a intentarlo.", 409);
  return { ok: true, texto: npc.name + " trabaja para ti " + (f.dias === 1 ? "un día" : f.dias + " días") + " por " + f.precio + " C." };
}

// ---------- atacar a otro jugador o a un personaje ----------
// El jugador lo pide junto a su objetivo y su DM decide si hay pelea. Nadie más se entera hasta entonces.
export async function attacksFor(sql, { seat, dm, group }) {
  const seats = dm ? group : [seat];
  if (!seats.length) return [];
  const rows = (await sql("SELECT a.*,n.name npcName FROM attack_requests a LEFT JOIN npcs n ON n.id=a.npc WHERE a.created>? AND a.player IN (" + seats.map(() => "?").join(",") + ") ORDER BY a.created", Date.now() - PETICION, ...seats).all()).results;
  return rows.map((r) => ({ id: r.id, player: r.player, target: r.target, npc: r.npc, name: dm ? r.npcName || undefined : undefined, place: r.place }));
}
export async function attackAction(sql, { seat, dm, group, b, map, busy, startFight }) {
  if (!dm) {
    if (b.op === "cancel") return void (await sql("DELETE FROM attack_requests WHERE player=?", seat).run());
    if (b.op !== "ask") fail("Eso lo decide el DM.", 403);
    if (await busy(seat)) fail("Termina primero la pelea.", 409);
    const me = map?.tokens.find((t) => t.mine), t = map?.tokens.find((k) => k.id === b.token && !k.mine && ["player", "npc"].includes(k.kind));
    // La gente del mundo vivo (src/mundo/) no tiene ficha con la que pelear.
    if (t?.kind === "npc" && (t.npc == null || sucesoDe(t.id))) fail("Va de paso y no se queda a pelear. Si quieres intentarlo, descríbelo en «Narrar» y decide tu DM.");
    if (!me || !t || dist(me, t) > 1) fail("Acércate a tu objetivo.", 409);
    if (t.kind === "player") {
      if (!group.includes(t.seat)) fail("Ese jugador lleva otro DM: cuéntaselo al tuyo.");
      if (await busy(t.seat)) fail(t.name + " ya está en una pelea.", 409);
    } else if (readFicha(await sql("SELECT ficha FROM npcs WHERE id=?", t.npc).first()).caido) fail("Ya está fuera de combate.");
    await sql("INSERT OR REPLACE INTO attack_requests(id,player,target,npc,place,created) VALUES(?,?,?,?,?,?)", crypto.randomBytes(6).toString("hex"), seat, t.kind === "player" ? t.seat : null, t.kind === "npc" ? t.npc : null, map.place, Date.now()).run();
    return;
  }
  const r = await sql("SELECT * FROM attack_requests WHERE id=? AND created>?", String(b.id || ""), Date.now() - PETICION).first();
  if (!r || !group.includes(r.player)) fail("Esa petición ya no está pendiente.", 409);
  if (b.op === "reject") return void (await sql("DELETE FROM attack_requests WHERE id=?", r.id).run());
  if (b.op !== "accept") fail("Acción desconocida.");
  const error = await startFight({ op: "create", name: "Enfrentamiento", mode: b.mode === "declarada" ? "declarada" : "tactica", place: r.place, players: [r.player], rivals: r.target ? [r.target] : [], npcs: r.npc ? [r.npc] : [], amistoso: !!b.amistoso, auto: true });
  if (error) return error;
  // Atacar a alguien rompe el trato: pasa a ser hostil con quien lo atacó (salvo en un duelo amistoso).
  if (r.npc && !b.amistoso) {
    await sql("INSERT INTO npc_links(npc,player,relation,note,updated) SELECT ?,?,'Hostil','',? WHERE EXISTS(SELECT 1 FROM npc_links WHERE npc=? AND player=?) ON CONFLICT(npc,player) DO UPDATE SET relation='Hostil',updated=excluded.updated", r.npc, r.player, Date.now(), r.npc, r.player).run();
    if ((await sql("SELECT player FROM npc_companions WHERE npc=?", r.npc).first())?.player === r.player) await separar(sql, r.npc);
  }
  await sql("DELETE FROM attack_requests WHERE id=?", r.id).run();
}

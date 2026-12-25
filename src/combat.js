// Combate de Ariadna, con las reglas del proyecto de Maple: iniciativa por ronda, PA/PM,
// golpe con d100 contra dificultad, daño bruto menos defensa, esquiva (que sale cara si falla),
// estados, efectos, pasivas, invocaciones y botín.
//
// Dos modos:
//  · táctico: cada luchador actúa en su turno; quien recibe un ataque decide si esquiva.
//  · declarado: todos declaran su acción y el DM resuelve la ronda de una vez.
// La pelea ocurre dentro del mapa del nivel (src/battlefield.js): los PM son casillas, cada habilidad tiene
// alcance y las paredes tapan. El motor está en src/motor.js. Sin nivel (peleas antiguas) todos se alcanzan entre sí, como antes.
// Los enemigos proponen su acción automáticamente y el DM la confirma o la cambia
// (o activa «sin revisión» para que actúen solos).
import crypto from "node:crypto";
import { evaluate } from "./formula.js";
import { abilitiesOf, applyOp, bonosOf, pasivasOf, present, addItem, gastarItem, itemOf, ganarXp, uid, equippedItems, hoy, vigentes } from "./rules.js";
import { claveDe, engine, fail, FightError, isBasic, MAX_FIGHTERS } from "./motor.js";
import { codeOf } from "./raciales.js";
import { visual } from "./visual.js";
import { criaturaVisual, lookOf } from "./chibi.js";
import { colorDe } from "./virutas.js";
import { battlefield, rangeOfAbility } from "./battlefield.js";
import { cabe, dist, radioDe, loadMap, readMap, saveMap, separar } from "./maps.js";
import { slugDe } from "./invocaciones.js";
import { companionsOf, npcSheet, readFicha } from "./companeros.js";
import { herida, REPOSO } from "./mascotas.js";

const ACTIVE = ["combat", "loot"];
const httpFail = (error, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
export { engine, tacticalFlow };
// Quien no lleva ningún jugador: enemigos, invocaciones y personajes que acompañan. Un jugador decide siempre por sí mismo,
// también en el bando contrario (pelea entre jugadores), salvo que el DM lo deje a la máquina («bots», laboratorio de razas).
const suyo = (x) => !!x.bot || !x.seat && (x.side === "B" || !!x.e.auto);

// ---------- base de datos ----------
export async function activeFightOf(sql, seat) {
  return sql("SELECT f.id, CASE WHEN f.status='combat' THEN json_extract(f.state,'$.grid') END grid FROM fights f, json_each(f.state,'$.seats') s WHERE f.status IN ('combat','loot') AND s.value=? LIMIT 1", seat).first();
}

async function loadFight(sql, id) {
  const row = Number.isSafeInteger(id) ? await sql("SELECT * FROM fights WHERE id=?", id).first() : null;
  return row && { ...row, state: JSON.parse(row.state) };
}

async function saveFight(sql, f) {
  const r = await sql("UPDATE fights SET status=?,state=?,rev=rev+1,updated=? WHERE id=? AND rev=?", f.status, JSON.stringify(f.state), Date.now(), f.id, f.rev).run();
  if (!r.meta.changes) fail("La pelea cambió en otro dispositivo. Vuelve a intentarlo.");
}

// ---------- luchadores ----------
// PA que cuesta usar un consumible (Reglas → consumoPA; en Maple, 1 PA).
// Con un anillo dimensional equipado el objeto está a mano; si no, sacarlo cuesta 1 PA más.
function consumoPA(sheet, lore) {
  const quick = equippedItems(sheet, lore).some((it) => it.slot === "anillo" && /dimensional/i.test(it.nombre));
  try { return Math.max(0, Math.floor(evaluate(lore.rules?.consumoPA ?? "1", {}))) + (quick ? 0 : 1); } catch { return 1; }
}
// Rueda del Corazón Equino (Uma): la emoción del día, igual para todo el día. [nombre, % de daño, factor de costes]
const HUMOR = [["depresión", 10, 3], ["tristeza", 50, 1.5], ["desánimo", 75, 1], ["neutralidad", 100, 1], ["motivación", 125, 1], ["alegría", 150, 0.5], ["euforia", 300, 0.25]];
function humor(p, seat) {
  if (!p.humor) return p;
  const [n, pct, k] = HUMOR[crypto.createHash("sha256").update(seat + "|" + new Date().toISOString().slice(0, 10)).digest()[0] % 7];
  return { ...p, nombre: p.nombre + " (" + n + ")", humor: n, dano: { pct: pct - 100 }, coste: { mana: k, en: k } };
}
export function playerFighter(seat, sheet, lore) {
  present(sheet, lore, { dm: true });
  const e = {
    name: sheet.name || "Explorador " + String(seat).padStart(2, "0"), img: sheet.img || "", look: lookOf(sheet, lore, equippedItems(sheet, lore)), nivel: sheet.nivel, stats: sheet.stats,
    raza: sheet.raza || "", raiz: sheet.raiz || "", bonos: bonosOf(sheet, lore), pasivas: pasivasOf(sheet, lore).map((p) => humor(p, seat)), st: vigentes(sheet.st), abilities: abilitiesOf(sheet, lore).filter((a) => !a.pasiva).map((a) => (a.tipo === "consumo" ? { ...a, pa: consumoPA(sheet, lore) } : a)),
    res: sheet.res || "", deb: sheet.deb || "", inm: sheet.inm || "", dadosEsq: sheet.dadosEsq || 1, mult: 1,
    cur: { ...sheet.cur, pa: 0, pm: 0 }, dead: sheet.cur.pv <= 0, used: {}, consumoPA: consumoPA(sheet, lore),
    // Resistencia del Gorirā ganada hoy: dura hasta el final del día.
    adapta: sheet.adapta?.dia === hoy() ? { ...sheet.adapta.tipos } : undefined,
    // Lo que pasa de una pelea a otra: energía acumulada, usos por día y lo que una Ex-Machina lleva observado.
    reservas: { ...sheet.reservas }, diario: structuredClone(sheet.diario || {}), visto: structuredClone(sheet.visto || {}), sabe: sheet.abilities.map((a) => codeOf(a) || "n:" + String(a.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim())
  };
  return { fid: uid(), side: "A", seat, e };
}

// Lo que ve cada quien de una pelea. Los jugadores no reciben estadísticas ni planes de los enemigos.
// Solo se publica la categoría del jefe, sin sus estadísticas internas.
const grados = new Map([["extrema","S"],["alta","A"],["considerable","B"],["moderada","C"],["baja","D"],["inofensivo","E"]]);
function jefeVisible(cr) {
  if (!cr || !radioDe(cr)) return;
  const clase = (cr.clasificacion || "").toLowerCase().trim().replace(/^amenaza\s+/, "");
  return { grado: grados.get(clase) || "?", titulo: cr.apodo || "", pizza: cr.id === 1013 || undefined };
}

function view(f, lore, { seat, dm, field }) {
  const S = f.state, eng = engine(f, lore, field), cur = eng.current();
  const mine = (x) => dm || x.seat === seat;
  // Alcance y casillas solo para quien puede actuar ahora: el del turno o, en modo declarado, el propio jugador.
  const acting = (x) => field && f.status === "combat" && eng.alive(x) && (f.mode === "tactica" ? x === cur && !S.pending.length : x.seat === seat);
  const ranges = (x, a) => {
    if (!field) return {};
    const range = rangeOfAbility(eng.shape(x, a));
    if (!acting(x) || a.pasiva) return { range };
    const spots = eng.summons(a) ? field.spots(x).map((c) => c.y * field.m.cols + c.x) : undefined;
    const near = eng.targetsFor(x, a), any = eng.targetsFor(x, a, { anywhere: true });
    const posts = a.lado === "yo" ? null : eng.postsFor(x, a, any);
    return { range, spots, targets: near.map((t) => t.fid), reach: posts ? [...posts.keys()] : near.map((t) => t.fid) };
  };
  function disponibilidad(x,a) {
    const usos = a.usos ? Math.max(0,a.usos-(x.e.usos?.[claveDe(a)]||0)) : undefined;
    let blocked = eng.blocked(x.e,a);
    if (!blocked && a.solo_con==="planta|lanzadora") {
      const plantas = eng.targetsFor(x,a,{anywhere:true});
      if (!plantas.length) blocked = S.fighters.some(y=>y.dueno===x.fid && y.e.torreta && eng.alive(y))
        ? "Cada planta admite una sola dosis" : "Sin plantas vivas";
      else if (acting(x) && !eng.postsFor(x,a,plantas).size) blocked="Plantas fuera de alcance";
    }
    return { usos, blocked, usable: !a.pasiva && !blocked && eng.canPay(x.e,a) && !(a.item && (x.e.used[a.item] || 0) >= (a.cant ?? Infinity)) };
  }
  const fighters = S.fighters.map((x) => {
    const d = eng.D(x.e);
    const base = { fid: x.fid, token: field?.tokenOf(x)?.id, side: x.side, seat: x.seat || null, bot: x.bot || undefined, name: x.e.name, img: x.e.img, look: x.e.look || null, sprite: criaturaVisual(x.creature, x.e.sprite, colorDe({ id: x.token || x.fid, color: x.e.color }, lore.creatures.get(x.creature))), dead: !!x.e.dead, fled: !!x.fled, pv: x.e.cur.pv, maxPv: d.PV, st: (x.e.st || []).map((s) => s.nombre), luz: Math.max(0, ...(x.e.st || []).map((s) => s.luz || 0)) || undefined, objeto: !!x.e.objeto, npc: !!x.npc, auto: !!x.e.auto, torreta: !!x.e.torreta, tiro: (x.summon && lore.invocaciones?.get(slugDe(x.e.tipoInv))?.tiro) || undefined };
    const jefe = jefeVisible(lore.creatures.get(x.creature));
    if (jefe) base.jefe = jefe;
    if (!mine(x)) return base;
    return {
      ...base, cells: acting(x) ? field.cells(x, eng.budget(x)).map((c) => c.y * field.m.cols + c.x) : undefined, reservas: [...Object.entries(x.e.reservas || {}).filter(([, v]) => v).map(([k, v]) => k + ": " + v), ...(x.e.ahorroPa ? ["PA ahorrados: " + String(x.e.ahorroPa / 100).replace(".", ",")] : [])], pma: x.e.cur.pma, maxPma: d.PMA, pe: x.e.cur.pe, maxPe: d.PE, pa: x.e.cur.pa, pm: x.e.cur.pm, maxPa: Math.max(x.e.cur.pa, Math.floor(d.PA)), maxPm: Math.max(x.e.cur.pm, Math.floor(d.PM)),
      abilities: x.e.abilities.map((r, i) => [eng.shape(x, r), i, r]).filter(([a]) => !eng.gone(a)).map(([a, i, r]) => ({ i, ...visual(a), manual: !!a.manual, name: r.pide ? r.name : a.name, pide: acting(x) ? eng.opciones(x, r) : undefined, tipo: a.tipo, ...eng.cost(x, a), base: a.base, lado: a.lado, objetivo: a.estalla ? "uno" : a.objetivo, nota: a.nota, desc: (a.tipo === "consumo" ? String(a.desc || "").replace(/te quedan \d+/, "te quedan " + Math.max(0, (a.cant ?? 0) - (x.e.used[a.item] || 0))) : String(a.desc || "")).slice(0, 280), reparte: !!a.reparte_golpes || undefined, tiros: a.municion ? Math.max(0, (a.cant || 0) - (x.e.used[a.item] || 0)) : undefined, ...disponibilidad(x,a), ...ranges(x, a) }))
    };
  });
  const pending = S.pending[0] ? { ...eng.preview(S.pending[0]), mine: mine(eng.byId(S.pending[0].tgt)) } : null;
  return {
    id: f.id, rev: f.rev, name: f.name, mode: f.mode, status: f.status, director: f.director, place: f.place, grid: !!S.grid, round: S.round, auto: !!S.auto, sigue: !!S.sigue || undefined, ambiente: S.ambiente || [], ambientes: dm ? AMBIENTES : undefined, zonas: (S.zones || []).map((z) => ({ nombre: z.nombre, x: z.x, y: z.y, radio: z.radio, quedan: Math.max(0, z.hasta - S.round), side: eng.byId(z.de)?.side })),
    turn: cur?.fid || null, order: S.order, fighters, pending, fx: (S.fx || []).slice(-60), fxSeq: S.fxSeq || 0, log: S.log.slice(-60), loot: S.loot || [], defeat: !!S.defeat, fled: !!S.fled, pvp: !!S.pvp, amistoso: !!S.amistoso, tregua: !!S.tregua, ganan: S.ganan,
    decl: dm ? S.decl : Object.fromEntries(Object.entries(S.decl || {}).filter(([fid]) => eng.byId(fid)?.seat === seat)),
    declared: Object.keys(S.decl || {}), plan: dm ? S.plan : undefined
  };
}

// Una pelea terminada solo se lista mientras sea la última: al empezar otra deja de salir como pestaña «terminada»
// (en el laboratorio cada prueba cancela la anterior y se acumulaban).
export async function fightsFor(sql, { seat, dm, lore }) {
  const todas = dm
    ? (await sql("SELECT * FROM fights WHERE director=? AND (status IN ('combat','loot') OR updated>?) ORDER BY id DESC LIMIT 20", seat, Date.now() - 36e5).all()).results
    : (await sql("SELECT f.* FROM fights f, json_each(f.state,'$.seats') s WHERE s.value=? AND (f.status IN ('combat','loot') OR f.updated>?) ORDER BY f.id DESC LIMIT 20", seat, Date.now() - 36e5).all()).results;
  const rows = todas.filter((r, i) => r.status !== "end" || i === 0).slice(0, dm ? 5 : 3);
  const out = [], maps = new Map();
  for (const r of rows) {
    const state = JSON.parse(r.state);
    if (state.grid && ACTIVE.includes(r.status) && !maps.has(r.place)) maps.set(r.place, await loadMap(sql, r.place));
    out.push(view({ ...r, state }, lore, { seat, dm, field: state.grid && maps.has(r.place) ? battlefield(maps.get(r.place), state) : null }));
  }
  return out;
}

// ---------- acciones ----------
// Lo que el DM puede declarar sobre el lugar; algunas razas dependen de ello.
const LUNAS = ["luna creciente", "cuarto lunar", "luna gibosa", "luna llena"];
export const AMBIENTES = [...LUNAS, "sol", "naturaleza", "agua", "sombras", "cielo abierto", "tormenta"];
// Cada jugada toca la pelea y el mapa a la vez: van de una en una y, si alguien cambió el mapa entre medias, se repite.
let turnstile = Promise.resolve();
export function fightAdmin(sql, ctx) {
  const run = turnstile.then(async () => {
    for (let attempt = 0; ; attempt++) {
      try { return await fightOnce(sql, ctx); } catch (error) {
        if (!error.status) throw error;
        if (error.status !== 409 || attempt >= 4) return httpFail(error.message, error.status);
      }
    }
  });
  turnstile = run.catch(() => {});
  return run;
}

// Casilla que acompaña a una jugada, o null si no trae ninguna.
// Los demás objetivos elegidos cuando los golpes se reparten. El motor descarta los que no alcanza.
const restOf = (b) => (Array.isArray(b.otros) ? b.otros.filter((k) => typeof k === "string").slice(0, 8) : []);
// Cuánto gasta en cada opción de una habilidad que lo pide (armas de sangre, maná a convertir…). El motor pone los topes.
const cantOf = (b) => (Array.isArray(b.cant) ? b.cant.slice(0, 8).map((n) => (Number.isInteger(n) && n > 0 ? n : 0)) : null);
const cellOf = (b) => (Number.isInteger(b.x) && Number.isInteger(b.y) ? { x: b.x, y: b.y } : null);

async function fightOnce(sql, { seat, dm, group, email, b, lore, readSheet, writeSheet }) {
  try {
    if (b.op === "create") return await create(sql, { seat, dm, group, b, lore, readSheet });
    const f = await loadFight(sql, b.fight);
    if (!f || (dm ? f.director !== seat : !f.state.seats.includes(seat))) return httpFail("Esa pelea no existe.", 404);
    if (b.rev !== undefined && b.rev !== f.rev) return httpFail("La pelea cambió. Revisa la pantalla.", 409);
    const S = f.state, field = S.grid && f.status === "combat" ? battlefield(await loadMap(sql, f.place), S) : null, eng = engine(f, lore, field);
    const controls = (x) => x && (dm || x.seat === seat);

    const flow = () => tacticalFlow(eng, f);

    if (b.op === "use" || b.op === "end" || b.op === "flee") {
      if (f.mode !== "tactica" || f.status !== "combat") fail("Ahora no se puede actuar.");
      if (S.pending.length) fail("Falta que alguien decida si esquiva.");
      const x = eng.current();
      if (!controls(x) || suyo(x)) fail("No es tu turno.");
      if (b.op === "use") {
        // Tocar a un enemigo lejano: si los PM alcanzan, se acerca y ataca en la misma jugada.
        const plan = b.approach && field ? eng.reachPlan(x, b.ab, b.target) || fail("No llegas a ese objetivo en este turno.") : { ab: b.ab, target: b.target };
        eng.act(x, { ...plan, at: cellOf(b), otros: restOf(b), cant: cantOf(b) });
      }
      else if (b.op === "flee") { eng.flee(x); if (f.status === "combat") eng.advance(); }
      else eng.advance();
      flow();
    } else if (b.op === "gear") {
      // Cambiar una pieza de equipo en pleno combate cuesta 1 PA.
      if (f.mode !== "tactica" || f.status !== "combat" || S.pending.length) fail("Ahora no se puede cambiar de equipo.");
      const x = eng.current();
      if (!x?.seat || !controls(x)) fail("No es tu turno.");
      if (!["equip", "unequip"].includes(b.accion)) fail("Acción inválida.");
      if (x.e.cur.pa < 1) fail("Cambiar de equipo cuesta 1 PA.");
      await gear(sql, { b, x, lore, seat, email, dm, readSheet, writeSheet, log: eng.log, D: eng.D });
    } else if (b.op === "move") {
      if (f.mode !== "tactica" || f.status !== "combat" || !field) fail("Ahora no se puede mover.");
      if (S.pending.length) fail("Falta que alguien decida si esquiva.");
      const x = eng.current();
      if (!controls(x)) fail("No es tu turno.");
      if (!Number.isInteger(b.x) || !Number.isInteger(b.y)) fail("Casilla inválida.");
      eng.walk(x, { x: b.x, y: b.y });
      if (x.side === "B" && !x.seat) S.plan = eng.aiPlan(x);
    } else if (b.op === "enemy") {
      if (!dm || f.mode !== "tactica" || f.status !== "combat") fail("Ahora no se puede.");
      if (S.pending.length) fail("Falta que alguien decida si esquiva.");
      const x = eng.current();
      if (!x || x.side !== "B" || x.seat) fail("No es turno de un enemigo.");
      const plan = b.skip ? null : b.ab != null ? eng.reachPlan(x, b.ab, b.target) || fail("No llega a ese objetivo en este turno.") : eng.aiPlan(x);
      if (plan && (plan.ab == null || eng.canPay(x.e, x.e.abilities[plan.ab] || {}))) eng.act(x, { ...plan, at: cellOf(b), otros: restOf(b), cant: cantOf(b) });
      else eng.log(x.e.name + " no actúa");
      S.endAfter = x.fid;
      flow();
    } else if (b.op === "dodge") {
      const p = S.pending[0] || fail("No hay ataque pendiente.");
      if (!controls(eng.byId(p.tgt))) fail("Eso lo decide quien recibe el ataque.");
      // «todos»: la misma decisión para los demás golpes de esa habilidad sobre el mismo objetivo.
      if (b.contra) { if (!eng.counter(p)) fail("Ahora no puedes devolver ese ataque."); eng.react("contra"); }
      else do eng.react(!!b.esquivar); while (b.todos && p.uso && S.pending[0]?.uso === p.uso && S.pending[0].tgt === p.tgt);
      flow();
    } else if (b.op === "declare") {
      if (f.mode !== "declarada" || f.status !== "combat") fail("Ahora no se declaran acciones.");
      const x = eng.byId(b.fid) || fail("Ese luchador no está en la pelea.");
      if (!controls(x) || !eng.alive(x)) fail("No puedes declarar por ese luchador.");
      if (!["atacar", "mover", "huir", "nada"].includes(b.accion)) fail("Acción inválida.");
      if (b.accion === "mover" && !field?.cells(x, eng.budget(x)).some((c) => c.x === b.x && c.y === b.y)) fail("No llegas a esa casilla.");
      if (b.accion === "atacar") {
        const a = x.e.abilities[b.ab] || fail("Esa habilidad no existe.");
        if (a.lado !== "yo" && a.objetivo !== "aleatorio" && !eng.targetsFor(x, a, { anywhere: true }).some((t) => t.fid === b.target)) fail(a.name + " no llega a ese objetivo.");
        if (cellOf(b) && eng.summons(a) && !field?.spots(x).some((c) => c.x === b.x && c.y === b.y)) fail("No puedes colocarlo en esa casilla.");
      }
      S.decl[x.fid] = { accion: b.accion, ab: b.ab, target: b.target, ...(restOf(b).length ? { otros: restOf(b) } : {}), ...(cantOf(b) ? { cant: cantOf(b) } : {}), ...(b.accion === "mover" || b.accion === "atacar" && eng.summons(x.e.abilities[b.ab]) ? cellOf(b) : {}), esquivar: ["si", "no", "auto"].includes(b.esquivar) ? b.esquivar : "auto" };
    } else if (b.op === "resolve") {
      if (!dm || f.mode !== "declarada" || f.status !== "combat") fail("Ahora no se puede resolver.");
      resolveRound(eng, f);
    } else if (b.op === "ambiente") {
      if (!dm || f.status !== "combat") fail("Solo dirección.");
      if (!AMBIENTES.includes(b.valor)) fail("Ese ambiente no existe.");
      S.ambiente = S.ambiente.includes(b.valor) ? S.ambiente.filter((k) => k !== b.valor) : [...S.ambiente.filter((k) => !(LUNAS.includes(b.valor) && LUNAS.includes(k))), b.valor];
      eng.log("Ambiente: " + (S.ambiente.join(", ") || "normal"));
    } else if (b.op === "seguir") {
      // Una pelea que la máquina juega sola se quedó a medias por el tope de pasos: cualquiera de la pelea la reanuda.
      if (f.mode !== "tactica" || f.status !== "combat" || !S.sigue) fail("La pelea no está esperando.");
      flow();
    } else if (b.op === "auto") {
      if (!dm) fail("Solo dirección.");
      S.auto = !!b.on;
      flow();
    } else if (b.op === "vote") {
      if (f.status !== "loot") fail("No hay botín que repartir.");
      if (S.reparto) fail("El botín ya se está repartiendo.");
      const l = S.loot.find((x) => x.uid === b.loot) || fail("Ese objeto no está en el botín.");
      l.votes = l.votes.includes(seat) ? l.votes.filter((v) => v !== seat) : [...l.votes, seat];
    } else if (b.op === "finish") {
      if (!dm || f.status !== "combat") fail("No hay pelea en curso.");
      eng.log("El DM da por terminada la pelea.");
      // Con jugadores o personajes enfrente es una tregua: nadie muere porque el DM pare la pelea.
      if (S.fighters.some((x) => x.side === "B" && (x.seat || x.npc) && eng.alive(x))) eng.truce();
      else {
        // Las criaturas mansas que siguen en pie no mueren porque el DM cierre la pelea: se van.
        const mansas = S.fighters.filter((x) => x.side === "B" && eng.alive(x) && eng.agresor(x) !== undefined);
        for (const x of S.fighters) if (x.side === "B" && !mansas.includes(x)) x.e.dead = true;
        for (const x of mansas) x.fled = true;
        if (mansas.length) eng.log(mansas.length > 1 ? "Las que siguen en pie se dispersan." : mansas[0].e.name + " se va.");
        eng.checkEnd();
      }
    } else if (b.op === "close") {
      if (!dm || f.status !== "loot") fail("Primero termina la pelea.");
      if (!Number.isInteger(b.xp) || b.xp < 0 || b.xp > 1e6) fail("Experiencia inválida.");
      await close(sql, f, { b, lore, seat, email, readSheet, writeSheet });
      if (S.grid) await clearField(sql, f.place, S, (x) => x.summon || (x.side === "B" && !x.npc && !x.mascota && (x.e.dead || x.made && x.fled)));
      return null;
    } else if (b.op === "cancel") {
      if (!dm || f.status === "end") fail("Esa pelea ya terminó.");
      f.status = "end";
      eng.log("Pelea cancelada por el DM: no se guardó ningún cambio en las fichas.");
      await saveFight(sql, f);
      if (S.grid) await clearField(sql, f.place, S, (x) => x.summon || x.made);
      return null;
    } else fail("Acción de pelea desconocida.");
    field?.acomoda();
    if (field?.dirty) await saveMap(sql, field.m); // si el mapa cambió a la vez, aquí se corta y se repite entera
    await saveFight(sql, f);
    return null;
  } catch (error) {
    if (error instanceof FightError) return httpFail(error.message, /cambió/.test(error.message) ? 409 : 400);
    throw error;
  }
}

async function gear(sql, { b, x, lore, seat, email, dm, readSheet, writeSheet, log, D }) {
  const { rev, sheet } = await readSheet(sql, x.seat);
  let message;
  try { message = applyOp(sheet, { op: b.accion, uid: b.uid, slot: b.slot }, { dm, lore, inFight: false }); } catch (error) { if (error.status) fail(error.message); throw error; }
  if (!await writeSheet(sql, { p: x.seat, rev, sheet, message: message + " (en combate)", seat, email, dm })) fail("La ficha cambió en otro dispositivo. Vuelve a intentarlo.");
  const e = x.e, next = playerFighter(x.seat, sheet, lore).e, own = new Set(next.abilities.map((a) => a.id));
  // Lo ganado en esta pelea sigue: PV máximos perdidos para siempre, copias y pociones recién fabricadas.
  Object.assign(e, { look: next.look, bonos: [...next.bonos, ...(e.permanentes || [])], pasivas: next.pasivas, abilities: [...next.abilities, ...e.abilities.filter((a) => /^(copia-|consumo-fab-)/.test(String(a.id)) && !own.has(a.id))] });
  e.cur.pa--;
  const d = D(e);
  for (const [k, v] of [["pv", "PV"], ["pma", "PMA"], ["pe", "PE"]]) e.cur[k] = Math.min(e.cur[k], d[v]);
  log(e.name + ": " + message.charAt(0).toLowerCase() + message.slice(1) + " (1 PA)");
}

// Al terminar, salen del mapa los caídos y las invocaciones (o, si se cancela, lo que la pelea puso ahí).
// Quien quedó encima de un cuerpo pasa a una casilla libre, porque fuera de la pelea nadie comparte casilla.
async function clearField(sql, place, S, gone) {
  const ids = new Set(S.fighters.filter((x) => x.token && gone(x)).map((x) => x.token));
  const deLaPelea = (t) => S.fighters.some((x) => (x.seat ? t.kind === "player" && t.seat === x.seat : x.token === t.id));
  for (let attempt = 0; attempt < 5; attempt++) {
    const m = await loadMap(sql, place);
    const antes = m.tokens.length;
    m.tokens = m.tokens.filter((t) => !ids.has(t.id));
    const movio = separar(m, new Set(m.tokens.filter(deLaPelea).map((t) => t.id)));
    if (antes === m.tokens.length && !movio) return;
    try { return await saveMap(sql, m); } catch (error) { if (error.status !== 409) throw error; }
  }
}

// Una criatura a otro nivel: suma su crecimiento por cada nivel de más.
function alNivel(cr, nivel) {
  const n = Number.isInteger(nivel) && nivel >= 0 && nivel <= 9999 ? nivel : cr.nivel;
  return { nivel: n, stats: Object.fromEntries(Object.entries(cr.stats).map(([k, v]) => [k, Math.max(1, v + (cr.crecimiento?.[k] || 0) * (n - cr.nivel))])) };
}
// «especie.manada»: atacar a una es atacarlas a todas, así que la bandada entra entera. Las sueltas, con las que tengan al lado.
const JUNTAS = 20, AL_LADO = 8;
async function conManada(sql, m, ids, lore) {
  const elegidas = m.tokens.filter((t) => ids.includes(t.id) && t.kind === "enemy" && lore.creatures.get(t.creature)?.especie?.manada);
  if (!elegidas.length) return ids;
  const ocupadas = new Set((await sql("SELECT json_extract(s.value,'$.token') t FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status IN ('combat','loot') AND f.place=?", m.place).all()).results.map((r) => r.t));
  const suya = (t) => elegidas.some((e) => e.creature === t.creature && (e.bandada ? t.bandada === e.bandada && dist(e, t) <= JUNTAS : !t.bandada && dist(e, t) <= AL_LADO));
  return [...new Set([...ids, ...m.tokens.filter((t) => t.kind === "enemy" && !t.hidden && !ocupadas.has(t.id) && suya(t)).map((t) => t.id)])];
}

async function create(sql, { seat, dm, group, b, lore, readSheet }) {
  if (!dm) return httpFail("Solo los DM crean peleas.", 403);
  const players = [...new Set(Array.isArray(b.players) ? b.players : [])];
  if (!players.length || !players.every((p) => group.includes(p))) fail("Elige jugadores de tu grupo.");
  const enemies = Array.isArray(b.enemies) ? b.enemies : [];
  const onMap = Array.isArray(b.tokens) ? [...new Set(b.tokens)] : [];
  // Pelea entre jugadores: «rivals» va en el otro bando. «npcs» son personajes a los que se enfrentan.
  const rivals = [...new Set(Array.isArray(b.rivals) ? b.rivals : [])], npcs = [...new Set(Array.isArray(b.npcs) ? b.npcs : [])];
  if (!rivals.every((p) => group.includes(p))) fail("Elige jugadores de tu grupo.");
  if (rivals.some((p) => players.includes(p))) fail("Un jugador no puede estar en los dos bandos.");
  const bots = new Set(Array.isArray(b.bots) ? b.bots : []); // jugadores que lleva la máquina
  if (!enemies.length && !onMap.length && !rivals.length && !npcs.length || enemies.length > 12) fail("Elige entre 1 y 12 tipos de enemigo.");
  const place = Number.isSafeInteger(b.place) ? b.place : null;
  const m = place === null ? null : await readMap(sql, place) || fail("Ese nivel no existe.");
  if (!m && onMap.length) fail("Falta el nivel de esos enemigos.");
  for (const p of [...players, ...rivals]) if (await activeFightOf(sql, p)) fail("Explorador " + String(p).padStart(2, "0") + " ya está en otra pelea.");
  const f = { id: 0, rev: 1, director: seat, status: "combat", mode: b.mode === "declarada" ? "declarada" : "tactica", name: String(b.name || "").trim().slice(0, 60) || "Pelea", state: { fighters: [], seats: [...players, ...rivals], pvp: !!rivals.length, amistoso: !!b.amistoso, round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, auto: !!b.auto, grid: !!m, ambiente: (Array.isArray(b.ambiente) ? b.ambiente : []).filter((k) => AMBIENTES.includes(k)), emboscada: ["A", "B"].includes(b.emboscada) ? b.emboscada : "" } };
  const field = m && battlefield(m, f.state), eng = engine(f, lore, field), mascotas = new Map();
  for (const p of [...players, ...rivals]) {
    const { sheet } = await readSheet(sql, p);
    const x = playerFighter(p, sheet, lore);
    if (sheet.mascota) mascotas.set(p, sheet.mascota);
    if (rivals.includes(p)) x.side = "B";
    if (bots.has(p)) Object.assign(x, { bot: true }).e.auto = true;
    if (x.e.dead) fail(x.e.name + " está a 0 PV: cúralo antes de pelear.");
    if (field && !field.tokenOf(x)) fail(x.e.name + " no está en ese nivel: la pelea ocurre en el mapa, trasládalo antes.");
    f.state.fighters.push(x);
  }
  // Personajes: los que acompañan a alguien pelean a su lado; los de «npcs», enfrente. Actúan solos.
  const foes = new Set(npcs), joined = await companionsOf(sql, [...players, ...rivals]);
  for (const [id, side, leader] of [...npcs.map((n) => [n, "B"]), ...joined.filter((c) => !foes.has(c.npc)).map((c) => [c.npc, rivals.includes(c.player) ? "B" : "A", c.player])]) {
    const n = await sql("SELECT * FROM npcs WHERE id=?", Number.isSafeInteger(id) ? id : 0).first() || fail("Ese personaje ya no existe.");
    const t = m?.tokens.find((k) => k.kind === "npc" && k.npc === n.id);
    if (readFicha(n).caido || m && !t) { if (leader) continue; fail(n.name + (m && !t ? " no está en ese nivel." : " está fuera de combate.")); }
    if (!leader && await sql("SELECT 1 FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status IN ('combat','loot') AND json_extract(s.value,'$.npc')=? LIMIT 1", n.id).first()) fail(n.name + " ya está en otra pelea.");
    const x = Object.assign(playerFighter(0, npcSheet(n, lore), lore), { seat: undefined, side, npc: n.id, token: t?.id });
    x.e.auto = true;
    // Si alguno de los presentes no lo conoce, el registro y las fichas no descubren quién es.
    const know = (await sql("SELECT count(*) c FROM npc_links WHERE npc=? AND player IN (" + f.state.seats.map(() => "?").join(",") + ")", n.id, ...f.state.seats).first()).c;
    if (know < f.state.seats.length) Object.assign(x.e, { name: "Desconocido", img: "" });
    f.state.fighters.push(x);
    if (t) field.put(x, t);
  }
  // La criatura que alguien domesticó pelea a su lado, salvo que esté recuperándose. También actúa sola.
  for (const [p, mascota] of mascotas) {
    const t = m?.tokens.find((k) => k.mascota === p), cr = lore.creatures.get(mascota.creature);
    if (!cr || herida(mascota) || m && !t) continue;
    const x = eng.spawn(cr, mascota.nombre, rivals.includes(p) ? "B" : "A", { ...alNivel(cr, mascota.nivel), meta: { token: t?.id, mascota: p } });
    Object.assign(x.e, { auto: true, color: mascota.color });
    f.state.fighters.push(x);
    if (t) field.put(x, t);
  }
  for (const tid of m && onMap.length ? await conManada(sql, m, onMap, lore) : []) {
    const t = m.tokens.find((k) => k.id === tid && k.kind === "enemy") || fail("Ese enemigo ya no está en el mapa.");
    const cr = lore.creatures.get(t.creature) || fail("«" + t.name + "» ya no está en el bestiario.");
    const x = eng.spawn(cr, t.name, "B", { ...(t.nivel == null ? {} : alNivel(cr, t.nivel)), meta: { token: t.id } });
    f.state.fighters.push(x);
    if (x.radio && !cabe(m,t.x,t.y,x.radio,t.id)) fail("Falta espacio para " + t.name + ". Reubica su ficha.");
    t.radio = x.radio;
    field.put(x, t);
  }
  for (const en of enemies) {
    const cr = lore.creatures.get(en.creature) || fail("Esa criatura no está en el bestiario.");
    const n = Number.isInteger(en.n) && en.n >= 1 && en.n <= 20 ? en.n : 1;
    const { nivel: lvl, stats } = alNivel(cr, en.nivel), up = lvl - cr.nivel;
    for (let i = 0; i < n; i++) {
      const same = f.state.fighters.filter((x) => x.creature === cr.id).length;
      const x = eng.spawn(cr, cr.nombre + (n > 1 || same ? " " + (same + 1) : "") + (up ? " Nv " + lvl : ""), "B", { nivel: lvl, stats, meta: { made: true } });
      f.state.fighters.push(x);
      if (field) field.enter(x, f.state.fighters.filter((y) => y.seat).map(field.tokenOf), { min: 3, max: 6 });
    }
  }
  if (f.state.fighters.length > MAX_FIGHTERS) fail("Demasiados luchadores.");
  field?.abrir();
  f.place = place;
  eng.log("¡Empieza la pelea! " + (f.mode === "declarada" ? "Modo declarado: cada quien declara su acción y el DM resuelve la ronda." : "Modo táctico: cada quien actúa en su turno."));
  if (f.state.amistoso) eng.log("Es un duelo amistoso: quien caiga queda a 1 PV.");
  if (f.state.emboscada) eng.log(f.state.emboscada === "A" ? "¡El grupo embosca a sus enemigos! Su iniciativa vale el doble el primer turno." : "¡Emboscada! Los enemigos tienen el doble de iniciativa el primer turno.");
  for (const x of f.state.fighters) for (const p of x.e.pasivas) if (p.humor) eng.log(x.e.name + " siente hoy " + p.humor + ": " + (100 + p.dano.pct) + " % de eficacia, costes ×" + p.coste.mana);
  eng.newRound();
  if (f.mode === "tactica") {
    eng.advance();
    tacticalFlow(eng, f);
  } else proposeEnemies(eng);
  if (field?.dirty) await saveMap(sql, m);
  await sql("INSERT INTO fights(director,status,mode,place,name,state,rev,created,updated) VALUES(?,?,?,?,?,?,1,?,?)", seat, f.status, f.mode, place, f.name, JSON.stringify(f.state), Date.now(), Date.now()).run();
  return null;
}

// Modo táctico, después de cada jugada: los enemigos esquivan solos; un enemigo que ya actuó
// cede el turno; si la pelea está «sin revisión», los enemigos actúan solos; si no, queda su plan
// para que el DM lo confirme o lo cambie. Se detiene cuando le toca decidir a un jugador.
// Cada petición juega como mucho PASOS_SOLOS pasos. Si se acaban, se para con los golpes de la
// máquina ya resueltos y marca «sigue» para que la pantalla pida el resto (op «seguir»).
const PASOS_SOLOS = 300;
function tacticalFlow(eng, f, pasos = PASOS_SOLOS) {
  const S = eng.S;
  S.sigue = false;
  for (let guard = 0; f.status === "combat"; guard++) {
    if (!eng.settle((p, t) => (suyo(t) ? eng.aiDodge(p) : null))) return;
    if (guard >= pasos) { S.sigue = true; return; }
    const x = eng.current();
    if (!x) return;
    if (!eng.alive(x)) { eng.advance(); continue; }
    if (!suyo(x)) { S.plan = null; S.endAfter = null; return; }
    if (S.endAfter === x.fid || eng.blockedTurn(x)) { S.endAfter = null; eng.advance(); continue; }
    if (eng.agresor(x) === null) { eng.advance(); continue; } // criatura mansa a la que nadie ha agredido: no hay nada que confirmar
    const plan = eng.aiPlan(x);
    if (!S.auto && !x.e.auto) { S.plan = plan; return; } // las invocaciones del grupo actúan solas
    if (plan) { try { eng.act(x, plan); S.endAfter = x.fid; continue; } catch {} }
    eng.advance();
  }
}

// Modo declarado: los enemigos proponen su acción para la ronda (el DM puede cambiarla).
function propuesta(eng, x) {
  const plan = eng.aiPlan(x);
  return plan?.ab != null ? { accion: "atacar", ab: plan.ab, target: plan.target, esquivar: "auto", auto: true } : { accion: "nada", esquivar: "auto", auto: true };
}
function proposeEnemies(eng) {
  for (const x of eng.S.fighters.filter((y) => suyo(y) && eng.alive(y))) eng.S.decl[x.fid] ||= propuesta(eng, x);
}

function resolveRound(eng, f) {
  const S = eng.S, decl = S.decl || {};
  const decide = (p, t) => {
    const d = decl[t.fid]?.esquivar || "auto", c = d !== "no" && eng.counter(p);
    if (c && (p.final >= t.e.cur.pv || p.final > c.vida)) return "contra"; // Excalibur: compensa si pagarlo duele menos que el golpe
    return d === "si" ? true : d === "no" ? false : eng.aiDodge(p);
  };
  for (let guard = 0; guard < 200 && f.status === "combat"; guard++) {
    const step = eng.advance(true);
    if (step !== "turn") break;
    const x = eng.current();
    let d = decl[x.fid];
    eng.settle(decide); // golpes que salen solos al empezar el turno
    if (f.status !== "combat") break;
    if (!eng.alive(x) || eng.blockedTurn(x)) continue;
    // Una criatura mansa decide al llegar su turno: en esta misma ronda pudieron agredirla, o caer quien la agredió.
    if (suyo(x) && (!d || d.auto) && eng.agresor(x) !== undefined) { if (!eng.agresor(x)) continue; d = propuesta(eng, x); }
    try {
      const foe = suyo(x);
      if ((!d || d.accion === "nada") && foe && (!d || d.auto) && eng.closer(x)) eng.act(x, { ab: null, to: eng.closer(x) });
      else if (!d || d.accion === "nada") eng.log(x.e.name + " no actúa");
      else if (d.accion === "huir") eng.flee(x);
      else if (d.accion === "mover") {
        // Si alguien ocupó antes esa casilla, se queda en la libre más cercana.
        const gap = (c) => Math.max(Math.abs(c.x - d.x), Math.abs(c.y - d.y)), to = (eng.field?.cells(x, eng.budget(x)) || []).sort((a, b) => gap(a) - gap(b) || a.n - b.n)[0];
        if (to) eng.act(x, { ab: null, to }); else eng.log(x.e.name + " no tiene por dónde moverse");
      }
      else {
        let ab = d.ab, a = x.e.abilities[ab];
        const any = (k) => eng.targetsFor(x, k, { anywhere: true });
        let target = d.target;
        if (a && a.lado !== "yo" && !any(a).some((t) => t.fid === target)) target = any(a)[0]?.fid; // su objetivo cayó: el siguiente
        if (!a || !eng.canPay(x.e, a)) { // sin recursos: golpe básico, así no pierde el turno
          ab = x.e.abilities.findIndex((y) => isBasic(y));
          a = x.e.abilities[ab];
          if (!any(a).some((t) => t.fid === target)) target = any(a)[0]?.fid;
          eng.log(x.e.name + " no tiene recursos para su acción: pega a mano limpia");
        }
        // En el mapa se acerca lo necesario; si no llega a su objetivo, va a por otro que sí alcance o avanza.
        const plan = eng.reachPlan(x, ab, target) || any(a).map((t) => eng.reachPlan(x, ab, t.fid)).find(Boolean);
        const to = plan ? null : eng.closer(x);
        // Invocación en una casilla elegida: si alguien la ocupó antes, la libre más cercana a ella.
        const gap = (c) => Math.max(Math.abs(c.x - d.x), Math.abs(c.y - d.y)), at = plan && ab === d.ab && cellOf(d) && eng.summons(a) ? (eng.field?.spots(x) || []).sort((p, q) => gap(p) - gap(q))[0] : null;
        const cant = ab === d.ab && d.cant && eng.canPay(x.e, eng.shape(x, a, d.cant)) ? d.cant : null; // si ya no puede pagarlo, lo mínimo
        if (plan) eng.act(x, { ...plan, at, otros: ab === d.ab ? d.otros : null, cant });
        else if (to) eng.act(x, { ab: null, to });
        else eng.log(x.e.name + " no llega a nadie");
        eng.settle(decide);
      }
    } catch (error) {
      eng.log(x.e.name + ": " + error.message);
      eng.settle(decide);
    }
  }
  if (f.status === "combat") {
    eng.newRound();
    S.turn = -1;
    proposeEnemies(eng);
  }
}

// Reparte el botín (sorteo entre quienes lo marcaron), da experiencia y guarda las fichas.
// Es repetible: el sorteo y la experiencia se fijan en el primer intento y cada ficha guardada queda apuntada,
// así un reintento tras un fallo termina el reparto sin premiar dos veces a nadie. La ficha también lleva la
// marca (sheet.cierres): si se guardó pero la pelea no llegó a apuntarlo (conflicto o caída en medio), no se repite.
async function close(sql, f, { b, lore, seat, email, readSheet, writeSheet }) {
  const S = f.state, eng = engine(f, lore);
  const players = S.fighters.filter((x) => x.seat);
  if (!S.reparto) {
    const gains = Object.fromEntries(players.map((x) => [x.seat, { items: [], money: 0 }]));
    for (const l of S.loot || []) {
      if (l.money) {
        const each = Math.floor(l.money / Math.max(1, players.length));
        for (const x of players) gains[x.seat].money += each;
        eng.log(l.nombre + " ×" + l.cant + " → " + each + " C para cada uno");
        continue;
      }
      const voters = l.votes.filter((v) => gains[v]);
      if (!voters.length) { eng.log("Nadie quiso " + l.nombre); continue; }
      // Cada parte de una línea agrupada se sortea aparte (src/motor/turnos.js, meter).
      const toca = new Map();
      for (const n of l.partes || [l.cant]) { const w = voters[crypto.randomInt(voters.length)]; toca.set(w, (toca.get(w) || 0) + n); }
      for (const [w, n] of toca) gains[w].items.push({ ...l, cant: n });
      const name = (w) => players.find((x) => x.seat === w).e.name;
      eng.log(l.nombre + " ×" + l.cant + " → " + [...toca].map(([w, n]) => name(w) + (toca.size > 1 ? " ×" + n : "")).join(", ") + (voters.length > 1 ? " (sorteo entre " + voters.length + ")" : ""));
    }
    if (b.xp) eng.log("Cada participante recibe " + b.xp + " XP");
    S.reparto = { gains, xp: b.xp, hechos: [] };
    await saveFight(sql, f); f.rev++;
  }
  const { gains, hechos } = S.reparto, xp = S.reparto.xp;
  for (const x of players) {
    if (hechos.includes(x.seat)) continue;
    // Una plaza que se liberó durante la pelea ya no tiene ficha que guardar: no debe bloquear al resto.
    if (!(await sql("SELECT 1 FROM seats WHERE seat=?", x.seat).first())) {
      eng.log(x.e.name + " ya no ocupa su plaza: su ficha no se toca");
      hechos.push(x.seat);
      continue;
    }
    for (let attempt = 0; ; attempt++) {
      const { rev, sheet } = await readSheet(sql, x.seat);
      if ((sheet.cierres || []).includes(f.id)) { hechos.push(x.seat); break; } // ya recibió este reparto
      present(sheet, lore, { dm: true });
      const learned = (x.e.aprendido || []).map((a) => ({ ...a, id: uid() }));
      sheet.abilities.push(...learned);
      for (const k of ["reservas", "diario", "visto"]) if (Object.keys(x.e[k] || {}).length) sheet[k] = x.e[k];
      for (const p of x.e.permanentes || []) sheet.bonos.push(p);
      // Estructuras del Rakun: las que salieron siguen vivas con los PV que les queden; las destruidas dejan su hueco.
      for (const y of S.fighters) if (y.dueno === x.fid && y.e.estructura) {
        const t = (sheet.estructuras || []).find((k) => k.id === y.e.estructura);
        if (t && y.e.dead) sheet.estructuras.splice(sheet.estructuras.indexOf(t), 1);
        else if (t) Object.assign(t, { viva: true, vida: Math.ceil(y.e.cur.pv / (y.e.doble ? 2 : 1)) }); // el crítico solo dura esa pelea
      }
      const down = x.e.dead && !S.amistoso;
      sheet.cur = { pv: down ? 0 : Math.max(1, x.e.cur.pv), pma: x.e.cur.pma, pe: x.e.cur.pe };
      sheet.dead = down;
      sheet.st = vigentes(x.e.st);
      if (x.e.adapta) sheet.adapta = { dia: hoy(), tipos: x.e.adapta };
      // Monstruos gastronómicos del Hobbit: los que sobreviven vuelven a su almacén con la vida que les quede (80 espacios).
      for (const y of S.fighters) if (y.dueno === x.fid && y.e.guardable) {
        sheet.monstruos ||= [];
        const m = sheet.monstruos.find((k) => k.id === y.e.guardado);
        if (y.e.dead) { if (m) sheet.monstruos.splice(sheet.monstruos.indexOf(m), 1); continue; }
        const vivo = { nombre: y.e.guardado ? y.e.name : y.e.tipoInv + " " + (sheet.monstruos.length + 1), stats: y.e.stats, max: Math.ceil((y.e.fijo?.PV || eng.D(y.e).PV) / (y.e.doble ? 2 : 1)), vida: Math.ceil(y.e.cur.pv / (y.e.doble ? 2 : 1)) };
        if (m) Object.assign(m, vivo);
        else if (sheet.monstruos.length < 80) sheet.monstruos.push({ id: uid(), ...vivo });
      }
      // Su criatura domesticada, si cayó, tarda un rato en volver a pelear.
      const mascota = !S.amistoso && S.fighters.find((y) => y.mascota === x.seat && y.e.dead);
      if (mascota && sheet.mascota) sheet.mascota.herida = Date.now() + REPOSO;
      // Pociones de Medicina de Emergencia que no se bebieron.
      for (const c of x.e.creados || []) { const left = c.cant - (x.e.used?.[c.uid] || 0), it = lore.items.get(c.item); if (left > 0 && it) addItem(sheet, it, left); }
      for (const [k, n] of Object.entries(x.e.used || {})) { const [u, tipo] = k.split("#"), r = sheet.inv.find((i) => i.uid === u); if (r) gastarItem(sheet, r, itemOf(lore, r), n, tipo); }
      const g = gains[x.seat] || { items: [], money: 0 }, got = [];
      for (const l of g.items) {
        const it = l.item != null && lore.items.get(l.item);
        if (it) addItem(sheet, it, l.cant);
        else sheet.inv.push({ uid: uid(), item: "custom", cant: l.cant, custom: { id: "custom", nombre: l.nombre, descripcion: "Botín de " + f.name, tipo: "Botín", rareza: l.rareza || "", slot: "", bonos: [], habilidades: [], pasivas: [] } });
        got.push(l.nombre + " ×" + l.cant);
      }
      sheet.dinero += g.money;
      if (xp) {
        ganarXp(sheet, xp);
      }
      sheet.cierres = [...(sheet.cierres || []).filter((k) => k !== f.id), f.id].slice(-20);
      const message = "Fin de «" + f.name + "» · PV " + sheet.cur.pv + (got.length ? " · Botín: " + got.join(", ") : "") + (g.money ? " · +" + g.money + " C" : "") + (xp ? " · +" + xp + " XP" : "") + (learned.length ? " · Aprende " + learned.map((a) => a.name).join(", ") : "") + (mascota ? " · " + mascota.e.name + " necesita descansar" : "");
      if (await writeSheet(sql, { p: x.seat, rev, sheet, message, seat, email, dm: true })) {
        hechos.push(x.seat);
        await saveFight(sql, f); f.rev++;
        break;
      }
      if (attempt >= 3) fail("No se pudo guardar la ficha de " + x.e.name + ". Vuelve a intentarlo.");
    }
  }
  // Un personaje que cae queda fuera de combate hasta que el DM lo recupere; nunca se borra.
  if (!S.amistoso) for (const x of S.fighters) if (x.npc && x.e.dead) {
    const n = await sql("SELECT * FROM npcs WHERE id=?", x.npc).first();
    if (n) await sql("UPDATE npcs SET ficha=? WHERE id=?", JSON.stringify({ ...readFicha(n), caido: true }), n.id).run();
  }
  f.status = "end";
  eng.log("Pelea cerrada. Las fichas quedaron actualizadas.");
  await saveFight(sql, f);
}

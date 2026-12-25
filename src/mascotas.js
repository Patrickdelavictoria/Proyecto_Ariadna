// Criaturas que se van con quien logra domesticarlas. El bestiario dice qué raíz espiritual hace falta («especie.doma») y
// además hay que haberse ganado la confianza de su bandada (src/ecologia.js). Una por persona. Vive en la ficha de su
// dueño (sheet.mascota): va con él de nivel en nivel (syncPlayers, en src/maps.js) y pelea a su lado (src/combat.js).
// Si cae no se pierde: descansa un rato. Los números son provisionales, por revisar con Diana (docs/PENDIENTES.md).
import { activeFightOf } from "./combat.js";
import { CONFIA, confianzaCon, nivelDe } from "./ecologia.js";
import { dist, readMap, saveMap } from "./maps.js";
import { CAIDO } from "./rules.js";
import { colorDe, conRaiz } from "./virutas.js";

const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
export const REPOSO = 10 * 60e3; // lo que tarda en volver a pelear después de caer
export const A_MANO = 2;          // casillas a las que se le puede tender la mano: a esas le dan vueltas a quien les cae bien
const CERCA = 20;                // casillas a las que busca una bandada con la que irse al quedar libre

// ¿Puede intentar llevársela? La vista del mapa lo usa para ofrecerlo. Si aún no confían en él, se entera al intentarlo.
export const puedeDomar = (sheet, t, cr) => t.kind === "enemy" && !t.hidden && !!cr?.especie?.doma && !sheet.mascota && !sheet.dead && !sheet.creacion && conRaiz(sheet, cr.especie.doma);
export const herida = (mascota, now = Date.now()) => mascota?.herida > now;

const NO_TODAVIA = {
  "desconfía": "Se encoge y retrocede. Con lo que recuerda de ti, no se iría contigo.",
  "ignora": "Te mira un momento y vuelve a lo suyo. Todavía no te conoce.",
  "tolera": "Se deja acariciar, pero cuando te apartas no te sigue. Le falta conocerte un poco más."
};
const enPelea = (sql, token) => sql("SELECT 1 FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status IN ('combat','loot') AND json_extract(s.value,'$.token')=? LIMIT 1", token).first();

async function llevar(sql, { seat, email, b, lore, readSheet, writeSheet, now }) {
  const { sheet } = await readSheet(sql, seat);
  if (sheet.dead) fail(CAIDO);
  if (sheet.creacion) fail("Termina primero de crear tu personaje.");
  if (sheet.mascota) fail("Ya te acompaña " + sheet.mascota.nombre + ".");
  let mascota, antes;
  for (let i = 0; !mascota; i++) {
    const m = await readMap(sql, sheet.place), yo = m?.tokens.find((t) => t.kind === "player" && t.seat === seat), t = m?.tokens.find((k) => k.id === b.token && k.kind === "enemy" && !k.hidden);
    if (!yo || !t || dist(yo, t) > A_MANO) fail("Acércate más.", 409);
    if (m.locked) fail("El DM bloqueó el mapa por ahora.");
    const cr = lore.creatures.get(t.creature);
    if (!puedeDomar(sheet, t, cr)) fail("Se aparta de ti.", 403);
    if (await enPelea(sql, t.id)) fail("Está en una pelea.", 409);
    const trato = await confianzaCon(sql, m.place, t.bandada, seat, now);
    const color = colorDe(t, cr), comun = Object.keys(cr.especie.colores || {})[0], nombre = cr.nombre + (color && color !== comun ? " " + color : "");
    if (trato < CONFIA) return { ok: false, nombre, texto: NO_TODAVIA[nivelDe(trato)] };
    antes = { ...t };
    const nueva = { creature: cr.id, nombre, img: t.img || "", color, nivel: t.nivel ?? cr.nivel, desde: now };
    // Primero el mapa: si dos personas la quieren a la vez, solo una la encuentra.
    for (const k of ["bandada", "animo", "danza", "rondaInicial"]) delete t[k];
    Object.assign(t, { kind: "ally", name: nueva.nombre, color, mascota: seat, sigue: seat });
    try { await saveMap(sql, m); mascota = nueva; } catch (error) { if (error.status !== 409 || i >= 4) throw error; }
  }
  for (let i = 0; i < 4; i++) {
    const { rev, sheet: s } = await readSheet(sql, seat);
    if (s.mascota) break;
    s.mascota = mascota;
    if (await writeSheet(sql, { p: seat, rev, sheet: s, message: mascota.nombre + " decide irse contigo", seat, email, dm: false })) return { ok: true, nombre: mascota.nombre, texto: "Se te sube al hombro, da dos vueltas y se acomoda. " + mascota.nombre + " se va contigo." };
  }
  // No se pudo guardar la ficha: vuelve a estar suelta donde estaba.
  await enMapa(sql, sheet.place, (m) => { m.tokens = [...m.tokens.filter((t) => t.id !== antes.id), antes]; });
  fail("Tu ficha cambió. Vuelve a intentarlo.", 409);
}

// Un cambio en el mapa, repetido si alguien lo tocó a la vez.
async function enMapa(sql, place, cambia) {
  for (let i = 0; place && i < 5; i++) {
    const m = await readMap(sql, place);
    if (!m || cambia(m) === false) return;
    try { return await saveMap(sql, m); } catch (error) { if (error.status !== 409) throw error; }
  }
}

// Vuelve a ser libre donde está. Si hay una bandada de las suyas cerca, se va con ella.
async function soltar(sql, { seat, dm, group, email, b, readSheet, writeSheet }) {
  const p = dm ? b.player : seat;
  if (dm && !group.includes(p)) fail("Ese jugador no está en tu grupo.", 403);
  if (await activeFightOf(sql, p)) fail("Termina primero la pelea.", 409);
  const { rev, sheet } = await readSheet(sql, p), { mascota } = sheet;
  if (!mascota) fail("No le acompaña ninguna criatura.", 409);
  await enMapa(sql, sheet.place, (m) => {
    const t = m.tokens.find((k) => k.mascota === p);
    if (!t) return false;
    const suyas = m.tokens.filter((k) => k.kind === "enemy" && k.creature === t.creature && k.bandada && dist(k, t) <= CERCA).sort((x, y) => dist(x, t) - dist(y, t));
    delete t.mascota; delete t.sigue;
    Object.assign(t, { kind: "enemy" }, suyas[0] && { bandada: suyas[0].bandada });
  });
  delete sheet.mascota;
  if (!await writeSheet(sql, { p, rev, sheet, message: mascota.nombre + " vuelve a ser libre", seat, email, dm })) fail("La ficha cambió. Vuelve a intentarlo.", 409);
  return { ok: true, nombre: mascota.nombre, texto: mascota.nombre + " te mira una última vez y se va." };
}

export async function mascotaAction(sql, ctx) {
  const now = ctx.now || Date.now();
  if (ctx.b.op === "soltar") return soltar(sql, ctx);
  if (ctx.b.op !== "llevar") fail("Acción desconocida.");
  if (ctx.dm) fail("Eso lo hace el jugador.", 403);
  if (await activeFightOf(sql, ctx.seat)) fail("Termina primero la pelea.", 409);
  return llevar(sql, { ...ctx, now });
}

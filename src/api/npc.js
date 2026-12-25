// /api: NPC (lo que edita el DM y lo que ve el jugador) y conversaciones con ellos.
// Los compañeros NPC que pelean están en pelea.js.
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { CAIDO } from "../rules.js";
import { activeFightOf } from "../combat.js";
import { talk as conversar } from "../dialogos.js";
import { npcAction } from "../npcs.js";
import { sucesoDe } from "../mundo/efectos.js";
import { abonar } from "../mundo/sucesos.js";
import { charla } from "./mundo.js";
import { charlaEncargos, esEncargo } from "./expediciones.js";
import { json, fail } from "./respuestas.js";

export async function npc({ sql, b, dm, group, mundo }) {
  try {
    const got = await npcAction(sql, { dm, group, b, images: mundo.images, items: mundo.lore.items });
    if (got) return json(got);
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

export async function talk(p) {
  const { sql, b, seat, email, dm, ctx, mundo, vivo, readSheet, writeSheet, visibleMap } = p;
  if (dm) return fail("Las conversaciones son de los jugadores.", 403);
  if (await activeFightOf(sql, seat)) return fail("Termina primero la pelea.", 409);
  const contesta = (got) => { if (got.changed) ctx.change = {}; return json(got); };
  try {
    const { sheet } = await readSheet(sql, seat);
    if (sheet.dead && b.op !== "end") return fail(CAIDO);
    // Con la gente del mundo vivo (src/mundo/) contesta su acontecimiento, y con el tablón y la gente de
    // los encargos (src/expediciones/), el encargo. No son NPC guardados. Quien viene de visita sí lo es: tiene su
    // propio diálogo.
    if (b.op !== "end" && esEncargo(b.token)) return contesta(await charlaEncargos(p, sheet.place));
    const id = b.op !== "end" && sucesoDe(b.token), map = b.op === "end" ? null : await visibleMap(sql, seat, sheet.place);
    if (id && !map?.tokens.some((t) => t.id === b.token && t.npc)) return contesta(await charla({ ...p, id, place: sheet.place }));
    const lore = mundo.lore, regalar = (it, quien) => abonar({ sql, seat, email, mensaje: quien + " te da " + it.nombre, it, lore, readSheet, writeSheet });
    const got = await conversar(sql, { seat, b, map, name: sheet.name, items: lore.items, regalar });
    if (id) await vivo.atender({ id, seat });
    return contesta(got);
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

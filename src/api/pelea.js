// /api: peleas que lleva el DM, compañeros NPC y ataques que piden los jugadores.
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { hoy } from "../rules.js";
import { activeFightOf, fightAdmin } from "../combat.js";
import { rollAction } from "../gachas.js";
import { companionAction, attackAction } from "../companeros.js";
import { json, fail } from "./respuestas.js";

export async function fight({ sql, b, seat, dm, group, email, mundo, readSheet, writeSheet }) {
  const error = await fightAdmin(sql, { seat, dm, group, email, b, lore: mundo.lore, readSheet, writeSheet });
  if (error) return error;
}

// Sirve para los dos tipos, "companion" y "attack".
export async function companion({ sql, b, seat, dm, group, routes, email, mundo, readSheet, writeSheet, visibleMap }) {
  try {
    const here = async () => visibleMap(sql, seat, (await readSheet(sql, seat)).sheet.place);
    if (b.kind === "attack") {
      const error = await attackAction(sql, { seat, dm, group: dm ? group : Object.keys(routes).map(Number).filter((p) => routes[p] === routes[seat]), b, map: dm ? null : await here(), busy: (p) => activeFightOf(sql, p), startFight: (order) => fightAdmin(sql, { seat, dm, group, email, b: order, lore: mundo.lore, readSheet, writeSheet }) });
      if (error) return error;
    } else {
      if (!dm && await activeFightOf(sql, seat)) return fail("Termina primero la pelea.", 409);
      const got = await companionAction(sql, { seat, dm, group, email, b, lore: mundo.lore, today: hoy(), map: dm ? null : await here(), readSheet, writeSheet, rollD20: (mod, label) => rollAction(sql, { seat, director: routes[seat], mod, label }) });
      if (got) return json(got);
    }
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

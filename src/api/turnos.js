// /api: dados y turnos narrados (el jugador escribe su acción y tira; el DM resuelve con texto y daño).
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { activeFightOf } from "../combat.js";
import { rollDice } from "../gachas.js";
import { describeInteraction } from "../maps.js";
import { sucesoDe } from "../mundo/efectos.js";
import { interactuar } from "./mundo.js";
import { esEncargo, examinarEncargo } from "./expediciones.js";
import { fail } from "./respuestas.js";

export async function dice({ sql, b, seat, dm, group, routes }) {
  try {
    await rollDice(sql, { seat, dm, director: dm ? seat : routes[seat], group, b });
  } catch (error) {
    return fail(error.message, error.status || 400);
  }
}

// Recibe cualquier tipo que no tenga pieza propia (salvo state, assign y route): act, roll y resolve, o rechazo.
export async function turno(p) {
  const { env, ctx, sql, b, seat, dm, email, visibleMap, interpret, routeSQL, applyDamage, enabled, generate } = p;
  let stmt;
  if (!dm && b.kind === "act") {
    let action = typeof b.action === "string" ? b.action.trim() : "";
    // Examinar algo del mundo vivo lo resuelve el servidor en el acto, con su primera opción. No espera a un DM.
    // Lo mismo con lo que hay que recoger en un encargo.
    const suceso = sucesoDe(b.interact?.token), encargo = !suceso && esEncargo(b.interact?.token);
    if (suceso || encargo) {
      if ((await sql("SELECT coalesce(max(seq),0) n FROM turns WHERE id=?", seat).first()).n !== (b.last ?? 0)) return fail("El turno ya cambió en otro dispositivo.", 409);
      try { await (encargo ? examinarEncargo(p, b.interact) : interactuar({ ...p, id: suceso, place: b.interact.place })); } catch (error) {
        if (!error.status) throw error;
        return fail(error.message, error.status);
      }
      return;
    }
    if (b.interact) {
      if (await activeFightOf(sql, seat)) return fail("Termina primero la pelea.", 409);
      try {
        const view = await visibleMap(sql, seat, b.interact.place);
        action = describeInteraction(view, b.interact);
      } catch (error) {
        if (!error.status) throw error;
        return fail(error.message, error.status);
      }
    }
    if (!action || action.length > 600) return fail("Escribe entre 1 y 600 caracteres.");
    const { skill } = interpret(action);
    stmt = sql("INSERT OR IGNORE INTO turns(id,action,skill) SELECT ?,?,? WHERE (SELECT coalesce(max(seq),0) FROM turns WHERE id=?)=? AND EXISTS(SELECT 1 FROM seats WHERE seat=? AND email=?)", seat, action, skill, seat, b.last ?? 0, seat, email);
  } else if (!dm && b.kind === "roll") {
    let n;
    do {
      n = crypto.getRandomValues(new Uint8Array(1))[0];
    } while (n >= 240);
    stmt = sql("UPDATE turns SET roll=? WHERE seq=? AND id=? AND roll IS NULL AND EXISTS(SELECT 1 FROM seats WHERE seat=? AND email=?)", n % 20 + 1, b.seq ?? 0, seat, seat, email);
  } else if (dm && b.kind === "resolve") {
    const final = typeof b.final === "string" ? b.final.trim() : "";
    if (!final || final.length > 1500 || !Number.isInteger(b.damage) || b.damage < 0 || b.damage > 100) return fail("Revisa el texto y el daño.");
    stmt = sql("UPDATE turns SET final=?,damage=?,dm=? WHERE seq=? AND roll IS NOT NULL AND final IS NULL AND " + routeSQL("turns.id") + "=? AND EXISTS(SELECT 1 FROM seats WHERE seat=? AND email=?)", final, b.damage, seat - 18, b.seq ?? 0, seat, seat, email);
  } else return fail("Tu plaza no permite esta acción.", 403);
  if (!(await stmt.run()).meta.changes) return fail("El turno ya cambió en otro dispositivo.", 409);
  if (b.kind === "resolve" && b.damage > 0) {
    const turn = await sql("SELECT id FROM turns WHERE seq=?", b.seq).first();
    if (turn) await applyDamage(sql, turn.id, b.damage, seat, email);
  }
  if (b.kind === "roll" && enabled(env)) ctx.waitUntil(generate(env, sql, b.seq).catch(() => {}));
}

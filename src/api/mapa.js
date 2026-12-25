// /api: acciones sobre el mapa (mover, puertas, peleas desde el mapa, vista previa del Lobby) y administración de niveles.
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { activeFightOf, fightAdmin } from "../combat.js";
import { expandirLobby } from "../sectores.js";
import { readMap, huellaPlano, mapAction, fightFromMap, crossDoor } from "../maps.js";
import { mascotaAction } from "../mascotas.js";
import { placeAdmin } from "../places.js";
import { json, fail } from "./respuestas.js";

export async function map({ sql, b, seat, dm, group, email, ctx, mundo, vivo, readSheet, writeSheet, visibleMap }) {
  try {
    if(b.op==="previewSectores"){
      if(!dm)return fail("Solo el DM puede ver el plano completo.",403);
      const actual=await readMap(sql,b.place),plano=actual&&huellaPlano(actual);
      const plan=expandirLobby(actual,b.seed);
      return json({tiles:plan.tiles,props:plan.props,rev:plan.rev,plano});
    }
    if (b.op === "fight") {
      if (!dm) return fail("Solo el DM empieza peleas.", 403);
      const error = await fightAdmin(sql, { seat, dm, group, email, b: await fightFromMap(sql, { b, group }), lore: mundo.lore, readSheet, writeSheet });
      if (error) return error;
    } else if (b.op === "cross") {
      if (dm) return fail("Las puertas las cruzan los jugadores.", 403);
      if (await activeFightOf(sql, seat)) return fail("Termina primero la pelea.", 409);
      const suceso = await crossDoor(sql, { seat, b, email, readSheet, writeSheet });
      if (suceso) await vivo.cruzar(seat, suceso);
    } else {
      await mapAction(sql, { seat, dm, b, lore: mundo.lore, types: mundo.lootTypes });
      // Pincel, niebla, rótulos y puertas del constructor solo cambian el plano de ese nivel: se avisa solo a quien lo mira.
      if (["paint", "fog", "label", "door"].includes(b.op)) ctx.change = { place: b.place };
      if (b.op === "move") {
        ctx.change = { place: b.place };
        if (b.mapOnly === true) return json({ map: await visibleMap(sql, seat, b.place, b.mapShape) });
      }
    }
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

// Llevarse una criatura domesticada o dejarla ir (src/mascotas.js).
export async function mascota({ sql, b, seat, dm, group, email, mundo, readSheet, writeSheet }) {
  try {
    return json({ mascota: await mascotaAction(sql, { seat, dm, group, email, b, lore: mundo.lore, readSheet, writeSheet }) });
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

export async function place({ sql, b, seat, mundo }) {
  const error = await placeAdmin(sql, mundo.images, seat, b);
  if (error) return error;
}

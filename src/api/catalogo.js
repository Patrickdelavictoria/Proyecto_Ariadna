// /api: catálogo que editan los DM (objetos, criaturas, recetas, reglas, sonido…) y gachas.
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { gachaAdmin, gachaLog as registroGachas } from "../gachas.js";
import { contentAction } from "../content.js";
import { allPlaces } from "../places.js";
import { json, fail } from "./respuestas.js";

export async function content({ DB, sql, b, seat, dm, mundo, contentData }) {
  if (b.op === "get") {
    if (!dm) return fail("Solo los DM editan el catálogo.", 403);
    const data = contentData(b.type, String(b.id ?? ""));
    return data ? json({ data }) : fail("Eso ya no existe.", 404);
  }
  let saved;
  try {
    saved = await contentAction(sql, { dm, seat, b, base: mundo.baseLore, baseLoot: mundo.baseLoot, entry: mundo.contentEntry, images: mundo.images, audio: mundo.audio, placeIds: new Set((await allPlaces(sql)).map((p) => p.id)) });
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
  // Vuelve a leer el catálogo editado: lo usa la respuesta de estado que sigue.
  await mundo.recargar(DB);
  b.catalogVersion = undefined;
  b.saved = saved;
}

export async function gacha({ sql, b, dm, mundo }) {
  try {
    await gachaAdmin(sql, { dm, b, lore: mundo.lore, images: mundo.images });
  } catch (error) {
    return fail(error.message, error.status || 400);
  }
}

export async function gachaLog({ sql, b, dm, group, readSheet }) {
  const names = {};
  if (dm) for (const p of group) names[p] = (await readSheet(sql, p)).sheet.name || "Plaza " + p;
  return json(await registroGachas(sql, { players: group, dm, gacha: b.gacha, names }));
}

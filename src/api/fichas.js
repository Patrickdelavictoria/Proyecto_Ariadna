// /api: editar una ficha, comprar en una tienda y abrir un contenedor.
// Cada función recibe el pedido que arma handle() en app.js y devuelve una respuesta
// para terminar, o nada para seguir con la respuesta de estado.
import { addItem, current } from "../rules.js";
import { activeFightOf } from "../combat.js";
import { readMap, saveMap } from "../maps.js";
import { openContainer } from "../loot.js";
import { fail } from "./respuestas.js";

export async function sheet({ sql, b, seat, dm, group, email, updateSheet }) {
  if (dm && !await sql("SELECT seat FROM seats WHERE seat=?", b.player ?? 0).first()) return fail("Espera a que se registre el jugador.", 409);
  if (!group.includes(b.player)) return fail("Ficha fuera de tu grupo.", 403);
  const error = await updateSheet(sql, seat, b, email);
  if (error) return error;
}

export async function comprar({ sql, b, seat, dm, email, mundo, readSheet, writeSheet, ofertas }) {
  if(dm||await activeFightOf(sql,seat))return fail("No puedes comprar ahora.",403);
  const {rev,sheet}=await readSheet(sql,seat);
  current(sheet,mundo.lore);
  if(!sheet.place||sheet.dead||sheet.cur.pv<=0)return fail("No puedes comprar en este estado.",403);
  if(rev!==b.rev)return fail("La ficha cambió. Actualiza antes de comprar.",409);
  const m=await readMap(sql,sheet.place);
  const oferta=m&&ofertas(m,seat).find(o=>o.item===b.item&&o.x===b.x&&o.y===b.y);
  if(!oferta)return fail("Acércate al mostrador de la tienda.",403);
  if(sheet.dinero<oferta.precio)return fail("No tienes suficiente cobre.");
  sheet.dinero-=oferta.precio;
  addItem(sheet,mundo.lore.items.get(oferta.item),1);
  const message=oferta.name+" · −"+oferta.precio+" C";
  if(!await writeSheet(sql,{p:seat,rev,sheet,message,seat,email,dm}))return fail("La ficha cambió durante la compra.",409);
}

export async function loot({ sql, b, seat, dm, email, mundo, readSheet, writeSheet }) {
  if (dm || b.op !== "open") return fail("Solo los jugadores abren contenedores.", 403);
  try {
    await openContainer(sql, { seat, b, lore: mundo.lore, types: mundo.lootTypes, readMap, saveMap, readSheet, writeSheet, email, inFight: !!(await activeFightOf(sql, seat)) });
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

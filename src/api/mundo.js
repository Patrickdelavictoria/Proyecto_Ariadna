// /api: el mundo vivo (src/mundo/). El DM mira, lanza, cancela, pausa y ajusta. El jugador solo elige una opción
// ante un objeto que tiene al lado. Devuelve una respuesta propia, sin el estado completo de la mesa.
import { activeFightOf } from "../combat.js";
import { json, fail } from "./respuestas.js";

// Deja la decisión en el historial de la mesa, ya resuelta. dm = 0 significa que contestó el mundo, no un DM.
export async function narrar(sql, { seat, r }) {
  const texto = r.texto + (r.premio?.texto ? " " + (r.premio.nada ? r.premio.texto : "Obtienes " + r.premio.texto + ".") : "");
  const accion = (r.nombre + ": " + r.eleccion).slice(0, 600), t = r.tirada;
  const skill = t ? t.stat + (t.mod ? " " + (t.mod > 0 ? "+" : "") + t.mod : "") + " contra " + t.dif : "Mundo";
  await sql("INSERT INTO turns(id,action,skill,roll,final,damage,dm) VALUES(?,?,?,?,?,0,0)", seat, accion, skill, t ? t.dado : null, texto).run();
}
const cuenta = (t) => (t ? "*" + t.stat + ": " + t.dado + (t.mod ? (t.mod > 0 ? " + " : " − ") + Math.abs(t.mod) : "") + " = " + t.total + " contra " + t.dif + ".* " : "");
// Hablar con quien pasa (una patrulla) usa la ventana de charla de siempre, con la misma forma que src/dialogos.js.
export async function charla({ sql, seat, email, b, id, place, vivo, mundo, readSheet, writeSheet }) {
  const ver = async () => vivo.mirar({ seat, id, place }), nodo = "mundo-" + id;
  const vista = (v, texto, opciones) => ({ token: b.token, npc: null, known: true, name: v.nombre, title: "", relation: "", img: "", face: "neutral", node: nodo, text: texto, options: opciones });
  const lista = (v) => v.opciones.map((o, i) => ({ i, text: o.texto, o })).map(({ i, text, o }) => ({ i, text, fin: !o.libre && o.resultado?.termina || undefined }));
  const v = await ver();
  if (b.op === "open") return { talk: vista(v, v.saludo, lista(v)) };
  const o = b.op === "choose" && b.node === nodo && v.opciones[b.i];
  if (!o) throw Object.assign(Error("La conversación cambió. Vuelve a hablarle."), { status: 409 });
  const r = await vivo.interactuar({ seat, email, id, opcion: o.id, place, lore: mundo.lore, readSheet, writeSheet });
  const texto = cuenta(r.tirada) + r.texto + (r.premio?.texto ? " *" + (r.premio.nada ? r.premio.texto : "Obtienes " + r.premio.texto + ".") + "*" : "");
  const sigue = await ver().catch((error) => { if (!error.status) throw error; return null; });
  return { talk: vista(v, texto, sigue ? lista(sigue) : []), changed: !r.libre };
}
export const pendiente = (sql, seat) => sql("SELECT 1 FROM turns WHERE id=? AND final IS NULL", seat).first();

export async function interactuar({ sql, seat, email, id, opcion, place, vivo, mundo, readSheet, writeSheet }) {
  if (await activeFightOf(sql, seat)) throw Object.assign(Error("Termina primero la pelea."), { status: 409 });
  // El historial enseña la última acción: no se tapa una que el DM todavía no contesta.
  if (await pendiente(sql, seat)) throw Object.assign(Error("Tu DM todavía no ha respondido tu acción anterior."), { status: 409 });
  const r = await vivo.interactuar({ seat, email, id, opcion, place, lore: mundo.lore, readSheet, writeSheet });
  await narrar(sql, { seat, r });
  return r;
}

export async function mundo(p) {
  const { sql, b, seat, dm, admin, group, ctx, vivo } = p;
  ctx.change = null;
  try {
    if (b.op === "interactuar") {
      if (dm) return fail("Eso lo hacen los jugadores.", 403);
      const hoja = await p.readSheet(sql, seat);
      const r = await interactuar({ ...p, id: b.id, opcion: b.opcion, place: hoja.sheet.place });
      ctx.change = {};
      return json({ mundo: r });
    }
    if (!dm && !(admin && b.op === "semilla")) return fail("Solo los DM dirigen el mundo.", 403);
    if (b.op === "ver") return json({ mundo: await vivo.estado({ group, place: Number.isSafeInteger(b.place) ? b.place : 0 }) });
    if (b.op === "lanzar") {
      const r = await vivo.lanzar({ group, b });
      ctx.change = { place: r.suceso.place };
      return json({ mundo: r });
    }
    if (b.op === "cancelar") { ctx.change = { place: await vivo.cancelar({ id: b.id }) }; return json({ mundo: { cancelado: b.id } }); }
    if (b.op === "pausa") await vivo.pausa({ place: b.place, pausa: b.pausa !== false });
    else if (b.op === "configurar") await vivo.configurar({ seat, evento: b.evento, cambios: b.cambios, editado: b.editado });
    else if (b.op === "semilla") { if (!admin) return fail("Solo administración cambia la semilla.", 403); await vivo.sembrar(b.valor); }
    else return fail("Acción desconocida.");
    return json({ mundo: await vivo.estado({ group, place: 0 }) });
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

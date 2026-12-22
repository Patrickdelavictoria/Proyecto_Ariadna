// /api: el tablón de expediciones (src/expediciones/). El jugador lee, acepta, deja y cobra encargos, y examina o habla
// con lo que un encargo puso en el mapa. El DM mira, crea, retira, da por buenos, renueva y ajusta.
import { activeFightOf } from "../combat.js";
import { fichaDe } from "../expediciones/objetivos.js";
import { cuantos, paga, resumen, TABLON } from "../expediciones/vista.js";
import { azar } from "../mundo/azar.js";
import { json, fail } from "./respuestas.js";
import { narrar, pendiente } from "./mundo.js";

const choque = (m) => { throw Object.assign(Error(m), { status: 409 }); };
const CAMBIO = "La conversación cambió. Vuelve a hablarle.";
const PAPELES = 6; // opciones que caben en la ventana de charla sin contar la de salir
const LEJOS = { cerca: "cerca", media: "a media distancia", lejos: "lejos" };
const persona = { npc: null, known: true, title: "", relation: "", img: "", face: "neutral" };

export const esEncargo = (token) => token === TABLON || !!fichaDe(token);
// El tablón y la gente de los encargos hablan por la ventana de charla de siempre, con la forma de src/dialogos.js.
export const charlaEncargos = (p, place) => (p.b.token === TABLON ? atender(p, place) : hablar(p, place, fichaDe(p.b.token)));

async function hablar({ b, seat, email, tablon, readSheet, writeSheet, mundo }, place, ref) {
  const v = await tablon.hablar({ seat, place, ref }), node = b.token;
  const vista = (text, options) => ({ ...persona, token: b.token, name: v.nombre, title: v.titulo, node, text, options });
  if (b.op === "open") return { talk: vista(v.texto, [...(v.opcion ? [{ i: 0, text: v.opcion }] : []), { i: 1, text: v.opcion ? "Ahora no." : "Sigamos.", fin: true }]) };
  if (b.op !== "choose" || b.node !== node || !(b.i === 1 || b.i === 0 && v.opcion)) choque(CAMBIO);
  if (b.i === 1) return { talk: vista("Asiente.", []) };
  const r = await tablon.tocar({ seat, email, place, ref, readSheet, writeSheet, lore: mundo.lore });
  return { talk: vista(r.texto + " *" + r.progreso + (r.estado === "cumplida" ? " Vuelve al tablón." : "") + "*", []), changed: true };
}

// Cada página se vuelve a armar en el servidor. La firma del nodo impide elegir algo que ya cambió de sitio.
async function atender({ b, seat, email, tablon, readSheet, writeSheet, mundo }, place) {
  async function pagina(pide, antes = "") {
    const v = await tablon.leer({ seat, place }), [que, id] = pide.split(":"), suyo = (e) => e.id === Number(id), op = [];
    const poner = (accion, text, fin) => op.push({ accion, i: op.length, text, fin });
    const oferta = que === "oferta" && v.ofertas.find(suyo), mia = ["mia", "dejar"].includes(que) && v.mias.find(suyo);
    let text, cual = pide;
    if (oferta) {
      const datos = [paga(oferta) ? "Paga: " + paga(oferta) + (oferta.cupo > 1 ? " por persona" : "") : "Sin paga", oferta.limite_min && "Plazo: " + oferta.limite_min + " min", oferta.cupo > 1 && "Hasta " + oferta.cupo + " personas" + (cuantos(oferta) ? ", van " + cuantos(oferta) : "")];
      text = oferta.texto + " *" + datos.filter(Boolean).join(". ") + ".*";
      poner("aceptar:" + oferta.id, "Lo acepto.");
      poner("inicio", "Déjame ver otros.");
    } else if (que === "mia" && mia) {
      text = mia.progreso.map((g) => g.texto + ": " + g.hecho + " de " + g.total + (g.rumbo && g.rumbo !== "aquí" ? ". Queda al " + g.rumbo + ", " + LEJOS[g.distancia] : "") + ".").join(" ") + (mia.quedan !== null ? " Quedan " + Math.max(1, Math.round(mia.quedan / 60e3)) + " min." : "");
      poner("dejar:" + mia.id, "Quiero dejarlo.");
      poner("inicio", "Volver.");
    } else if (mia) {
      text = "¿Seguro? No podrás volver a coger este papel.";
      poner("abandonar:" + mia.id, "Sí, lo dejo.");
      poner("mia:" + mia.id, "No, sigo con él.");
    } else {
      cual = "inicio";
      for (const e of v.cobrar.slice(0, 3)) poner("cobrar:" + e.id, (paga(e) ? "Cobrar: " : "Entregar: ") + e.titulo);
      for (const e of v.mias) poner("mia:" + e.id, "¿Cómo va «" + e.titulo + "»?");
      for (const e of v.ofertas.slice(0, Math.max(0, PAPELES - op.length))) poner("oferta:" + e.id, e.titulo + (paga(e) ? " · " + paga(e) : ""));
      text = v.tope && !v.ofertas.length ? tablon.cfg.tope : op.length ? tablon.cfg.saludo : tablon.cfg.vacio;
      poner("fin", "Nada por ahora.", true);
    }
    const node = cual + "|" + Math.floor(azar(...op.map((x) => x.accion))() * 1e9).toString(36);
    return { op, talk: { ...persona, token: b.token, name: tablon.cfg.nombre, node, text: antes || text, options: op.map(({ i, text, fin }) => ({ i, text, fin })) } };
  }
  if (b.op === "open") return { talk: (await pagina("inicio")).talk };
  if (b.op !== "choose" || typeof b.node !== "string" || b.node.length > 60) choque(CAMBIO);
  const ahora = await pagina(b.node.split("|")[0]), elegida = ahora.talk.node === b.node && ahora.op[b.i]?.accion;
  if (!elegida) choque(CAMBIO);
  const [que, id] = elegida.split(":"), datos = { seat, email, place, id: Number(id), readSheet, writeSheet, lore: mundo.lore };
  const luego = async (texto) => ({ talk: (await pagina("inicio", texto)).talk, changed: true });
  if (que === "fin") return { talk: { ...ahora.talk, text: "«Aquí seguirá.»", options: [] } };
  if (que === "aceptar") return luego("«" + (await tablon.aceptar(datos)).titulo + "». Apunta tu nombre y te da el papel.");
  if (que === "abandonar") return luego("Tacha tu nombre de «" + (await tablon.abandonar(datos)).titulo + "».");
  if (que === "cobrar") { const r = await tablon.cobrar(datos); return luego((r.texto || "Hecho.") + (r.paga ? " *Recibes " + r.paga.texto + ".*" : "")); }
  return { talk: (await pagina(elegida)).talk };
}

// «Examinar» un objeto de un encargo. Queda en el historial de la mesa, ya contestado.
export async function examinarEncargo({ sql, seat, email, tablon, readSheet, writeSheet, mundo }, { token, place }) {
  const ref = fichaDe(token) || choque("Eso ya no está ahí.");
  if (await activeFightOf(sql, seat)) choque("Termina primero la pelea.");
  // El historial enseña la última acción: no se tapa una que el DM todavía no contesta.
  if (await pendiente(sql, seat)) choque("Tu DM todavía no ha respondido tu acción anterior.");
  const r = await tablon.tocar({ seat, email, place, ref, readSheet, writeSheet, lore: mundo.lore });
  await narrar(sql, { seat, r: { nombre: r.nombre, eleccion: r.titulo, texto: r.texto + " " + r.progreso + (r.estado === "cumplida" ? " Vuelve al tablón." : "") } });
  return r;
}

export async function expedicion(p) {
  const { sql, b, seat, dm, email, group, ctx, tablon, mundo, readSheet, writeSheet } = p;
  ctx.change = null;
  try {
    let r;
    if (!dm) {
      const { place } = (await readSheet(sql, seat)).sheet, datos = { seat, email, place, id: b.id, readSheet, writeSheet, lore: mundo.lore };
      if (b.op === "ver") {
        const v = await tablon.leer(datos);
        return json({ expedicion: { tope: v.tope, ofertas: v.ofertas.map(resumen), mias: v.mias.map((e) => ({ ...resumen(e), objetivos: e.progreso })), cobrar: v.cobrar.map(resumen) } });
      }
      if (!["aceptar", "abandonar", "cobrar", "interactuar"].includes(b.op)) return fail("Solo los DM dirigen el tablón.", 403);
      if (await activeFightOf(sql, seat)) return fail("Termina primero la pelea.", 409);
      r = b.op === "interactuar" ? await examinarEncargo(p, { token: b.ficha, place }) : await tablon[b.op](datos);
      ctx.change = {};
      return json({ expedicion: r });
    }
    if (b.op === "crear") { r = await tablon.crear({ seat, group, b }); ctx.change = { place: b.place }; }
    else if (["retirar", "cumplir", "renovar"].includes(b.op)) ctx.change = { place: await tablon[b.op]({ id: b.id, place: b.place }) };
    else if (b.op === "configurar") await tablon.configurar({ seat, plantilla: b.plantilla, cambios: b.cambios, editado: b.editado });
    else if (b.op !== "ver") return fail("Acción desconocida.");
    return json({ expedicion: r || await tablon.estado({ place: b.place }) });
  } catch (error) {
    if (!error.status) throw error;
    return fail(error.message, error.status);
  }
}

// Diálogos con los NPC. Cada conversación es un árbol de partes que los DM escriben desde la página.
// El servidor lleva la conversación: el jugador recibe solo la parte en la que está y las respuestas que puede elegir.
import crypto from "node:crypto";
import { RELATIONS, imageUrl } from "./npcs.js";
import { readFicha } from "./companeros.js";
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };

// Expresiones del retrato. Las que no tengan arte usan el retrato normal.
export const CARAS = ["neutral", "alegre", "serio", "enojado", "triste", "sorprendido", "tsundere"];
// «dar:<id>» entrega un objeto del catálogo, una sola vez a cada jugador. Queda anotado en mundo_marcas, así que los
// acontecimientos también lo saben («requiere» y «evita»).
const DAR = /^dar:([\w-]{1,60})$/;
const objetoDe = (efecto, items) => { const id = DAR.exec(efecto || "")?.[1]; return id ? items?.get(id) || items?.get(Number(id)) || null : null; };
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function marcaRegalo(npc, item) {
  const s = "regalo-" + slug(npc) + "-" + slug(item);
  return s.length <= 40 ? s : s.slice(0, 31) + "-" + crypto.createHash("sha1").update(s).digest("hex").slice(0, 8);
}
// Quién ve una respuesta, según su relación con el personaje (null = no lo conoce) y lo que este ya le dio.
const SI = {
  "": () => true,
  nuevo: (r) => r === null,
  conocido: (r) => r !== null,
  amigo: (r) => r === "Amistoso" || r === "Aliado",
  aliado: (r) => r === "Aliado",
  receloso: (r) => r === "Desconfiado" || r === "Hostil",
  pendiente: (r, dado) => dado.falta,
  recibido: (r, dado) => dado.algo
};
export const MAX = { nodos: 60, opciones: 8, texto: 700, opcion: 160 };

// Valida y limpia lo que manda el editor. Devuelve null si el personaje se queda sin diálogo.
export function cleanDialog(d, { items } = {}) {
  if (d === null) return null;
  if (!d || typeof d !== "object" || !Array.isArray(d.nodos)) fail("El diálogo no es válido.");
  if (!d.nodos.length) return null;
  if (d.nodos.length > MAX.nodos) fail("Un diálogo tiene como máximo " + MAX.nodos + " partes.");
  const str = (v, max, label) => { const s = typeof v === "string" ? v.trim() : ""; if (s.length > max) fail(label + ": máximo " + max + " caracteres."); return s; };
  const ids = new Set();
  for (const n of d.nodos) {
    if (!n || !/^[a-z0-9-]{1,24}$/.test(n.id || "") || ids.has(n.id)) fail("Hay una parte del diálogo con identificador repetido o inválido.");
    ids.add(n.id);
  }
  // «presentar» solo crea la relación si no había; un nombre de relación la cambia.
  const efecto = (o, where) => {
    if (!o.efecto) return "";
    if (o.efecto === "presentar" || RELATIONS.includes(o.efecto)) return o.efecto;
    if (typeof o.efecto !== "string" || !DAR.test(o.efecto)) fail(where + ": efecto desconocido.");
    if (!o.a) fail(where + ": la respuesta que entrega un objeto tiene que llevar a otra parte, donde se anuncia.");
    return !items || objetoDe(o.efecto, items) ? o.efecto : fail(where + ": ese objeto ya no está en el catálogo.");
  };
  const nodos = d.nodos.map((n, i) => {
    const where = "Parte " + (i + 1), opciones = Array.isArray(n.opciones) ? n.opciones : [];
    if (opciones.length > MAX.opciones) fail(where + ": máximo " + MAX.opciones + " respuestas.");
    return {
      id: n.id, texto: str(n.texto, MAX.texto, where) || fail(where + ": escribe lo que dice."), cara: CARAS.includes(n.cara) ? n.cara : "neutral",
      opciones: opciones.map((o) => ({
        texto: str(o?.texto, MAX.opcion, where + ", respuesta") || fail(where + ": hay una respuesta vacía."),
        a: !o.a ? "" : ids.has(o.a) ? o.a : fail(where + ": una respuesta lleva a una parte que no existe."),
        si: Object.hasOwn(SI, o.si || "") ? o.si || "" : fail(where + ": condición desconocida."),
        efecto: efecto(o, where)
      }))
    };
  });
  const start = (id, or) => (ids.has(id) ? id : or);
  return { inicio: start(d.inicio, nodos[0].id), conocido: start(d.conocido, ""), nodos };
}
export const readDialog = (n) => { try { return n.dialog ? JSON.parse(n.dialog) : null; } catch { return null; } };

// Conversaciones abiertas: pasajeras, en memoria. Si el servidor se reinicia, se vuelve a empezar.
const TALKS = new Map();

// map: la vista que el jugador tiene autorizada (niebla y fichas ocultas ya filtradas).
// regalar(objeto, de quién): lo suma a la ficha. Devuelve si pudo.
export async function talk(sql, { seat, b, map, name, items, regalar }) {
  if (b.op === "end") { TALKS.delete(seat); return { talk: null }; }
  const me = map?.tokens.find((t) => t.mine), t = map?.tokens.find((x) => x.id === b.token && x.kind === "npc");
  if (!me || !t) fail("Ese personaje ya no está ahí.", 409);
  if (Math.max(Math.abs(me.x - t.x), Math.abs(me.y - t.y)) > 1) fail("Acércate a " + t.name + " para hablar.", 409);
  const npc = (await sql("SELECT * FROM npcs WHERE id=?", t.npc).first()) || fail("Ese personaje ya no existe.", 404);
  if (readFicha(npc).caido) fail((t.name) + " está fuera de combate.", 409);
  let relation = (await sql("SELECT relation FROM npc_links WHERE npc=? AND player=?", npc.id, seat).first())?.relation ?? null, changed = false;
  const dialog = readDialog(npc), find = (id) => dialog?.nodos.find((n) => n.id === id);
  const regalos = new Map((dialog?.nodos || []).flatMap((n) => n.opciones).map((o) => [o.efecto, objetoDe(o.efecto, items)]).filter(([, it]) => it).map(([k, it]) => [k, { it, marca: marcaRegalo(npc.name, it.id) }]));
  const dados = new Set(regalos.size ? (await sql("SELECT marca FROM mundo_marcas WHERE jugador=? AND marca LIKE 'regalo-%'", seat).all()).results.map((r) => r.marca) : []);
  // Lo que ya dio, o ya no está en el catálogo, no se vuelve a ofrecer.
  const abre = (o) => (!DAR.test(o.efecto) || regalos.has(o.efecto) && !dados.has(regalos.get(o.efecto).marca)) && SI[o.si](relation, { falta: [...regalos.values()].some((r) => !dados.has(r.marca)), algo: [...regalos.values()].some((r) => dados.has(r.marca)) });
  let dado = null;
  const view = (n) => ({
    token: t.id, npc: npc.id, known: relation !== null, name: relation === null ? "Desconocido" : npc.name, title: relation === null ? "" : npc.title, relation: relation || "",
    // Sin presentarse no hay nombre ni retrato, igual que en el mapa.
    img: relation === null ? "" : imageUrl(npc, n?.cara), face: n?.cara || "neutral", node: n?.id || "", text: n ? n.texto.replaceAll("{nombre}", name || "viajero") + (dado ? " *Obtienes " + dado.nombre + ".*" : "") : "",
    regalo: dado ? { id: dado.id, nombre: dado.nombre, img: dado.img || "", rareza: dado.rareza || "", tipo: dado.tipo || "" } : undefined,
    options: (n?.opciones || []).map((o, i) => ({ i, text: o.texto.replaceAll("{nombre}", name || "viajero"), o })).filter(({ o }) => abre(o))
      // Lo que se le avisa antes de elegir: si se presenta o si la charla acaba ahí. Los cambios de relación no se anuncian.
      .map(({ i, text, o }) => ({ i, text, fin: !o.a || undefined, presenta: (relation === null && o.efecto === "presentar") || undefined }))
  });
  let node;
  if (b.op === "open") node = dialog && (find(relation !== null && dialog.conocido ? dialog.conocido : dialog.inicio) || dialog.nodos[0]);
  else if (b.op === "choose") {
    const now = TALKS.get(seat), from = now?.token === t.id && now.node === b.node ? find(b.node) : null;
    const o = from?.opciones[b.i];
    if (!o || !abre(o)) fail("La conversación cambió. Vuelve a hablarle.", 409);
    if (regalos.has(o.efecto)) {
      const { it, marca } = regalos.get(o.efecto);
      // Primero se anota y después se escribe la ficha: un corte a medias puede perder el regalo, nunca repetirlo.
      if (!(await sql("INSERT OR IGNORE INTO mundo_marcas(jugador,marca,valor,creado) VALUES(?,?,?,?)", seat, marca, "dado", Date.now()).run()).meta.changes) fail("Eso ya te lo dio.", 409);
      if (!(await regalar(it, relation === null ? "Alguien" : npc.name))) {
        await sql("DELETE FROM mundo_marcas WHERE jugador=? AND marca=?", seat, marca).run();
        fail("Tu ficha cambió. Vuelve a intentarlo.", 409);
      }
      dados.add(marca); dado = it; changed = true;
    }
    const next = !o.efecto || DAR.test(o.efecto) ? null : o.efecto === "presentar" ? (relation === null ? "Neutral" : null) : o.efecto;
    if (next && next !== relation) {
      await sql("INSERT INTO npc_links(npc,player,relation,note,updated) VALUES(?,?,?,'',?) ON CONFLICT(npc,player) DO UPDATE SET relation=excluded.relation,updated=excluded.updated", npc.id, seat, next, Date.now()).run();
      relation = next; changed = true;
    }
    if (!o.a) { TALKS.delete(seat); return { talk: null, changed }; }
    node = find(o.a);
  } else fail("Acción de diálogo desconocida.");
  if (node) TALKS.set(seat, { token: t.id, node: node.id }); else TALKS.delete(seat);
  return { talk: view(node), changed };
}

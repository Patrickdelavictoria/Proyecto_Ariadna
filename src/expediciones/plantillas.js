// Plantillas de encargos: datos de lore/expediciones.json, revisados al arrancar. Un campo mal escrito detiene el
// servidor y dice cuál es. Los DM apagan una o cambian su paga, plazo, cupo y peso (tabla «content», tipo «expedicion»).
import fs from "node:fs";
import { premio } from "../mundo/definiciones.js";
import { SECTORES } from "../mundo/lugar.js";
import { numero, rango, texto } from "../mundo/efectos.js";
import { OBJETIVOS } from "./objetivos.js";

export const TIPOS = ["recuperacion", "investigacion", "exploracion", "escolta", "localizacion", "observacion", "entrega"];
const fail = (m) => { throw Error(m); };
const conocidas = (o, permitidas, que) => { for (const k of Object.keys(o || {})) if (!permitidas.includes(k)) fail(que + " no entiende «" + k + "»"); };
const CAMPOS = ["id", "tipo", "titulo", "texto", "al_cumplir", "sectores", "cupo", "limite_min", "peso", "objetivos", "premio", "activo", "nota"];

// Sirve igual para una plantilla y para un encargo que escribe un DM.
export function limpiar(e, { manual = false } = {}) {
  try {
    if (!e || typeof e !== "object") fail("faltan los datos");
    conocidas(e, CAMPOS, "el encargo");
    if (!manual && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(e.id || "")) fail("el id solo lleva minúsculas, números y guiones");
    const objetivos = (Array.isArray(e.objetivos) ? e.objetivos : []).map((o) => {
      if (!Object.hasOwn(OBJETIVOS, o?.tipo)) fail("objetivo desconocido: " + o?.tipo);
      conocidas(o, ["tipo", "distancia", "en", ...OBJETIVOS[o.tipo].campos], "el objetivo «" + o.tipo + "»");
      if (o.en && !manual) fail("las casillas fijas son solo para encargos de un DM");
      return { tipo: o.tipo, ...OBJETIVOS[o.tipo].limpiar(o) };
    });
    if (!objetivos.length || objetivos.length > 4) fail("lleva de 1 a 4 objetivos");
    return {
      id: manual ? "" : e.id, tipo: TIPOS.includes(e.tipo) ? e.tipo : fail("tipo desconocido"), titulo: texto(e.titulo, 70) || fail("falta el título"), texto: texto(e.texto, 500) || fail("falta el texto"),
      sectores: e.sectores === undefined ? [] : Array.isArray(e.sectores) && e.sectores.every((s) => SECTORES.includes(s)) ? e.sectores : fail("sector desconocido"),
      al_cumplir: texto(e.al_cumplir, 300), cupo: numero(e.cupo, 1, 6, 1), limite_min: numero(e.limite_min, 0, 1440, 0), peso: numero(e.peso, 0, 100, 1),
      objetivos, premio: premio(e.premio && { ...e.premio, por_dia: 1 }), activo: e.activo !== false, nota: texto(e.nota, 300)
    };
  } catch (error) { throw Error("Encargo «" + (e?.id || e?.titulo || "sin nombre") + "»: " + error.message); }
}
export function leerPlantillas(file, eventos) {
  const d = JSON.parse(fs.readFileSync(file, "utf8")), defs = new Map(), t = d.tablon || {};
  for (const e of d.plantillas) {
    const p = limpiar(e);
    if (defs.has(p.id)) throw Error("Encargo repetido: " + p.id);
    for (const o of p.objetivos) for (const k of o.eventos || []) if (eventos && !eventos.has(k)) throw Error("Encargo «" + p.id + "»: el evento «" + k + "» no existe");
    defs.set(p.id, p);
  }
  return {
    defs,
    tablon: {
      nombre: texto(t.nombre, 60) || "Tablón de expediciones", ropa: t.ropa || "#7a5a2e", saludo: texto(t.saludo, 300) || "¿Buscas algo que hacer?", vacio: texto(t.vacio, 300) || "Hoy no queda nada en el tablón.", tope: texto(t.tope, 300) || "Por hoy ya has hecho bastante.",
      ofertas: numero(t.ofertas, 0, 8, 5), cada_s: numero(t.cada_s, 5, 86400, 60), caduca_min: rango(t.caduca_min, 5, 10080, [40, 90]), activas_max: numero(t.activas_max, 1, 5, 2), por_dia: numero(t.por_dia, 1, 50, 4)
    }
  };
}

export const AJUSTES = ["activo", "peso", "premio", "limite_min", "cupo"];
export function ajuste(def, cambios) {
  conocidas(cambios, AJUSTES, "la configuración");
  const out = {};
  if ("activo" in cambios) out.activo = !!cambios.activo;
  if ("peso" in cambios) out.peso = numero(cambios.peso, 0, 100, 1);
  if ("premio" in cambios) out.premio = premio(cambios.premio && { ...cambios.premio, por_dia: 1 }) || null;
  if ("limite_min" in cambios) out.limite_min = numero(cambios.limite_min, 0, 1440, 0);
  if ("cupo" in cambios) out.cupo = numero(cambios.cupo, 1, 6, 1);
  return out;
}
const cache = new WeakMap();
export function vigentes(base, entry) {
  const hit = cache.get(entry);
  if (hit?.base === base) return hit.defs;
  const defs = new Map(base.defs);
  for (const [k, row] of entry.edits) {
    const id = k.startsWith("expedicion:") && k.slice(11);
    if (!id || !defs.has(id) || row.data == null) continue;
    try { defs.set(id, { ...defs.get(id), ...ajuste(defs.get(id), JSON.parse(row.data)), editado: row.updated }); } catch (error) { console.error("Ajuste de encargo ignorado · " + error.message); }
  }
  cache.set(entry, { base, defs });
  return defs;
}

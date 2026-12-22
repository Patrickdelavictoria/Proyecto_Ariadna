// Definiciones de los acontecimientos: datos de lore/eventos.json, revisados al arrancar. Aquí no se ejecuta nada.
// Los cambios de los DM (apagar uno, su probabilidad, duración, enfriamiento o prioridad) van en la tabla «content»,
// tipo «evento», como el resto del catálogo editable.
import fs from "node:fs";
import { STATS } from "../rules.js";
import { EFECTOS, numero, rango, texto } from "./efectos.js";

export const FASES = ["calma", "tension", "peligro", "recuperacion"];
export const ALCANCES = ["personal", "compartido", "sector", "nivel"];
const TIPOS = ["ambiental", "narrativo", "interactivo"];
const CIERRES = ["salir_zona", "campamento"];
const CINES = ["revelacion", "jefe", "temblor", "apagon", "anomalia"];
const CLAVE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const fail = (m) => { throw Error(m); };
const lista = (v, bueno, que) => {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || !v.every(bueno)) fail(que + " no es válido");
  return [...new Set(v)];
};
// Un texto o varias versiones del mismo: quien repite el evento no lee siempre lo mismo.
const versiones = (v, n) => {
  if (Array.isArray(v) && (!v.length || v.length > 12)) fail("un texto admite de 1 a 12 versiones");
  const l = (Array.isArray(v) ? v : [v]).map((x) => texto(x, n));
  return l.length > 1 ? l.every(Boolean) ? l : fail("hay una versión vacía") : l[0];
};
const claves = (v, que) => lista(v, (x) => CLAVE.test(x), que);
const conocidas = (o, permitidas, que) => { for (const k of Object.keys(o || {})) if (!permitidas.includes(k)) fail(que + " no entiende «" + k + "»"); };
// Un tope abierto se escribe null: [20, null] es «20 o más».
const tramo = (v, lo, hi) => {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length !== 2) fail("se esperaba [mínimo, máximo]");
  const t = [numero(v[0], lo, hi, lo), numero(v[1], lo, hi, hi)];
  return t[0] <= t[1] ? t : fail("el mínimo pasa del máximo");
};

const CONDICIONES = {
  niveles: (v) => lista(v, (x) => typeof x === "string" && x.length <= 20, "niveles"),
  sectores: (v) => claves(v, "sectores"),
  fases: (v) => lista(v, (x) => FASES.includes(x), "fases"),
  campamento: (v) => tramo(v, 0, 1000),
  explorado_s: (v) => tramo(v, 0, 1e7),
  peligro: (v) => tramo(v, 0, 5),
  salud: (v) => tramo(v, 0, 1),
  energia: (v) => tramo(v, 0, 1),
  jugadores_cerca: (v) => tramo(v, 0, 18),
  enemigos_cerca: (v) => tramo(v, 0, 300),
  sin_pelea_s: (v) => numero(v, 0, 1e7),
  suelo: (v) => lista(v, (x) => typeof x === "string" && x.length === 1, "suelo"),
  bruma: (v) => !!v, luz: (v) => !!v, tutorial: (v) => !!v,
  estados: (v) => lista(v, (x) => typeof x === "string", "estados"),
  sin_estados: (v) => lista(v, (x) => typeof x === "string", "sin_estados"),
  requiere: (v) => claves(v, "requiere"),
  evita: (v) => claves(v, "evita")
};

export function premio(p) {
  if (!p) return undefined;
  conocidas(p, ["cobre", "objeto", "cantidad", "por_dia"], "premio");
  const out = { por_dia: numero(p.por_dia, 1, 20, 1) };
  if (p.cobre !== undefined) out.cobre = rango(p.cobre, 0, 10000);
  if (p.objeto !== undefined) Object.assign(out, { objeto: ["string", "number"].includes(typeof p.objeto) ? p.objeto : fail("objeto del premio inválido"), cantidad: numero(p.cantidad, 1, 99, 1) });
  return out.cobre || out.objeto !== undefined ? out : fail("el premio está vacío");
}
function resultado(r) {
  if (!r || typeof r !== "object") fail("falta el resultado de una opción");
  conocidas(r, ["texto", "marca", "premio", "termina"], "resultado");
  return { texto: versiones(r.texto, 600) || fail("cada resultado necesita texto"), marca: r.marca === undefined ? undefined : claves([r.marca], "marca")[0], premio: premio(r.premio), termina: r.termina !== false };
}
function opcion(o) {
  conocidas(o, ["id", "texto", "libre", "prueba", "resultado", "exito", "fallo"], "opción");
  if (!CLAVE.test(o.id || "")) fail("cada opción necesita un id");
  const out = { id: o.id, texto: texto(o.texto, 120) || fail("la opción «" + o.id + "» necesita texto") };
  // «libre»: se puede repetir y no gasta la decisión, así que no decide nada.
  if (o.libre) {
    if (o.prueba || o.resultado?.premio || o.resultado?.marca || o.resultado?.termina) fail("la opción libre «" + o.id + "» no puede tirar, premiar, marcar ni terminar");
    return { ...out, libre: true, resultado: resultado({ ...o.resultado, termina: false }) };
  }
  if (!o.prueba) return { ...out, resultado: resultado(o.resultado) };
  if (!STATS.includes(o.prueba.stat)) fail("la prueba de «" + o.id + "» usa una característica desconocida");
  return { ...out, prueba: { stat: o.prueba.stat, dif: numero(o.prueba.dif, 1, 40, 10) }, exito: resultado(o.exito), fallo: resultado(o.fallo) };
}

const CAMPOS = ["id", "nombre", "tipo", "alcance", "intensidad", "prioridad", "probabilidad", "duracion_s", "enfriamiento_s", "enfriamiento_lugar_s", "maximo", "grupo", "excluye", "condiciones", "efectos", "presentacion", "interaccion", "termina_si", "al_desconectar", "al_terminar", "activo", "radio", "nota", "tension"];
export function limpiar(e) {
  try {
    conocidas(e, CAMPOS, "el evento");
    if (!CLAVE.test(e.id || "")) fail("el id solo lleva minúsculas, números y guiones");
    conocidas(e.condiciones, Object.keys(CONDICIONES), "condiciones");
    const def = {
      id: e.id, nombre: texto(e.nombre, 60) || fail("falta el nombre"), nota: texto(e.nota, 400),
      tipo: TIPOS.includes(e.tipo) ? e.tipo : fail("tipo desconocido"),
      alcance: ALCANCES.includes(e.alcance) ? e.alcance : fail("alcance desconocido"),
      intensidad: numero(e.intensidad, 0, 3, 1), prioridad: numero(e.prioridad, 0, 100, 10), probabilidad: numero(e.probabilidad, 0, 1, .5),
      duracion_s: rango(e.duracion_s, 5, 86400) || fail("falta duracion_s"), tension: numero(e.tension, -100, 100, 0),
      enfriamiento_s: numero(e.enfriamiento_s, 0, 1e7, 1800), enfriamiento_lugar_s: numero(e.enfriamiento_lugar_s, 0, 604800, 0), maximo: numero(e.maximo, 0, 1000, 0),
      grupo: e.grupo === undefined ? "" : claves([e.grupo], "grupo")[0], excluye: claves(e.excluye, "excluye") || [], radio: numero(e.radio, 1, 60, 12),
      condiciones: Object.fromEntries(Object.entries(e.condiciones || {}).map(([k, v]) => [k, CONDICIONES[k](v)])),
      efectos: (e.efectos || []).map((x) => (Object.hasOwn(EFECTOS, x?.tipo) ? { tipo: x.tipo, ...EFECTOS[x.tipo].limpiar(x) } : fail("efecto desconocido: " + x?.tipo))),
      presentacion: {}, termina_si: lista(e.termina_si, (x) => CIERRES.includes(x), "termina_si") || [],
      al_desconectar: ["pausar", "terminar", "seguir"].includes(e.al_desconectar ?? "pausar") ? e.al_desconectar ?? "pausar" : fail("al_desconectar desconocido"),
      al_terminar: { marca: e.al_terminar?.marca === undefined ? undefined : claves([e.al_terminar.marca], "marca")[0] }, activo: e.activo !== false
    };
    const p = e.presentacion || {};
    conocidas(p, ["titulo", "texto", "cine", "fin"], "presentacion");
    def.presentacion = { titulo: texto(p.titulo, 60), texto: versiones(p.texto, 240), fin: texto(p.fin, 240), cine: p.cine === undefined ? "" : CINES.includes(p.cine) ? p.cine : fail("cinemática desconocida") };
    if (def.presentacion.cine && !def.presentacion.titulo) fail("una cinemática necesita título");
    def.efectos.forEach((x, i) => { if (x.junto && !def.efectos.slice(0, i).some((y) => y.tipo === x.junto)) fail("«junto: " + x.junto + "» necesita ese efecto antes"); });
    if (e.interaccion) {
      conocidas(e.interaccion, ["saludo", "opciones"], "interaccion");
      if (!def.efectos.some((x) => x.tipo === "ficha" || x.tipo === "patrulla")) fail("para interactuar hace falta un efecto «ficha» o «patrulla»");
      const opciones = (e.interaccion.opciones || []).map(opcion);
      if (!opciones.length || opciones.length > 6 || new Set(opciones.map((o) => o.id)).size !== opciones.length) fail("la interacción lleva de 1 a 6 opciones con id distinto");
      def.interaccion = { saludo: versiones(e.interaccion.saludo, 400), opciones };
      // Lo ambiental solo acompaña: si diera premios, bastaría con esperar a que se repita.
      if (def.tipo === "ambiental" && JSON.stringify(opciones).includes('"premio"')) fail("un evento ambiental no da premios");
    }
    return def;
  } catch (error) { throw Error("Evento «" + (e?.id || "sin id") + "»: " + error.message); }
}

function ritmoLimpio(r) {
  const fases = Object.fromEntries(FASES.map((f) => {
    const x = r.fases?.[f] || fail("falta la fase " + f);
    return [f, { dura_s: rango(x.dura_s, 1, 86400), espera_s: x.espera_s === null ? null : rango(x.espera_s, 1, 86400), intensidad: rango(x.intensidad, 0, 3) }];
  }));
  const n = (k, lo, hi) => numero(r[k], lo, hi) ?? fail("falta ritmo." + k);
  return {
    pulso_s: n("pulso_s", 1, 600), quieto_s: n("quieto_s", 1, 3600), descanso_min: n("descanso_min", 1, 1440), fases,
    sube_min: n("sube_min", 0, 100), baja_quieto_min: n("baja_quieto_min", 0, 100), baja_campamento_min: n("baja_campamento_min", 0, 1000),
    umbral_tension: n("umbral_tension", 1, 100), umbral_peligro: n("umbral_peligro", 1, 100), herido: n("herido", 0, 1),
    respiro_s: n("respiro_s", 0, 86400), novedad: n("novedad", 0, 1), novedad_minima: n("novedad_minima", 0, 1), por_nivel: n("por_nivel", 1, 50)
  };
}

export function leerDefiniciones(file) {
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  const defs = new Map();
  for (const e of d.eventos) { const def = limpiar(e); if (defs.has(def.id)) throw Error("Evento repetido: " + def.id); defs.set(def.id, def); }
  for (const def of defs.values()) for (const k of def.excluye) if (!defs.has(k)) throw Error("Evento «" + def.id + "»: excluye a «" + k + "», que no existe");
  const lugares = Object.fromEntries(Object.entries(d.lugares || {}).map(([code, l]) => [code, { peligro: numero(l.peligro, 0, 5, 1), sectores: Object.fromEntries(Object.entries(l.sectores || {}).map(([k, v]) => [k, numero(v, 0, 5)])) }]));
  return { ritmo: ritmoLimpio(d.ritmo), lugares, defs };
}
export const peligroDe = (base, code, sector) => base.lugares[code]?.sectores[sector] ?? base.lugares[code]?.peligro ?? 1;

// ---------- cambios de los DM ----------
export const AJUSTES = ["activo", "probabilidad", "prioridad", "duracion_s", "enfriamiento_s", "enfriamiento_lugar_s", "maximo"];
export function ajuste(def, cambios) {
  conocidas(cambios, AJUSTES, "la configuración");
  const limpio = limpiar({ ...crudo(def), ...cambios });
  return Object.fromEntries(Object.keys(cambios).map((k) => [k, limpio[k]]));
}
// limpiar() acepta su propia salida, salvo por los campos vacíos que añade.
const crudo = ({ grupo, interaccion, presentacion, al_terminar, efectos, ...d }) => ({
  ...d, efectos, ...(grupo ? { grupo } : {}), ...(interaccion ? { interaccion } : {}), al_terminar,
  presentacion: { ...presentacion, cine: presentacion.cine || undefined }
});
// Una por versión del catálogo: se rehace solo cuando un DM edita algo.
const cache = new WeakMap();
export function vigentes(base, entry) {
  const hit = cache.get(entry);
  if (hit?.base === base) return hit.defs;
  const defs = new Map(base.defs);
  for (const [k, row] of entry.edits) {
    const id = k.startsWith("evento:") && k.slice(7);
    if (!id || !defs.has(id) || row.data == null) continue;
    try { defs.set(id, { ...defs.get(id), ...ajuste(defs.get(id), JSON.parse(row.data)), editado: row.updated }); } catch (error) { console.error("Ajuste de evento ignorado · " + error.message); }
  }
  cache.set(entry, { base, defs });
  return defs;
}

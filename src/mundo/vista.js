// Lo que el mundo vivo añade al mapa que se envía. src/maps.js lo pone encima del plano al servirlo y nunca lo guarda.
import { EFECTOS, idFicha } from "./efectos.js";
import { enZona, lejos } from "./lugar.js";

// Tiempo que se anuncia un acontecimiento recién terminado, y que se ofrece la escena de uno recién empezado.
export const VENTANA = 20_000;
const fila = (r) => ({ ...r, ...JSON.parse(r.datos), datos: undefined });

// Sucesos activos o recién acabados de un nivel. Son dos búsquedas por índice y casi siempre vuelven vacías.
export async function sucesosDe(sql, place, now = Date.now()) {
  return (await sql("SELECT * FROM mundo_eventos WHERE estado='activo' AND place=? UNION ALL SELECT * FROM mundo_eventos WHERE place=? AND acabo>? ORDER BY id", place, place, now - VENTANA).all()).results.map(fila);
}
export async function activosTodos(sql) {
  return (await sql("SELECT * FROM mundo_eventos WHERE estado='activo' ORDER BY id").all()).results.map(fila);
}

const activo = (s) => s.estado === "activo" && s.pausa === null;
// Lo físico (luces, rastros, objetos) de un suceso personal solo existe para su dueño. Lo demás está ahí para todos.
export const existePara = (s, seat) => s.alcance !== "personal" || s.jugador === seat;
export function loVive(s, seat, yo) {
  if (s.alcance === "personal") return s.jugador === seat;
  if (s.alcance === "nivel") return true;
  return s.jugadores.includes(seat) || !!yo && enZona(s.zona, yo);
}
const cabeEn = (s, m) => s.cols === m.cols && s.rows === m.rows;

// Cómo afecta a la vista de una ficha: casillas que pierde y si su lámpara está apagada.
export function penumbra(m, t) {
  let menos = 0, apagada = false;
  for (const s of m.sucesos || []) {
    if (!activo(s) || !cabeEn(s, m) || !existePara(s, t.seat)) continue;
    for (const d of s.efectos) if (d.tipo === "luces" && enZona(d.zona, t)) { menos = Math.min(menos, d.vision); apagada ||= d.luces.includes(t.y * m.cols + t.x); }
  }
  return { menos, apagada };
}

function presentar(s, m, seat, yo) {
  const efectos = s.efectos.map((d) => { const v = EFECTOS[d.tipo].presentar(d, m, yo, s); return v && { tipo: d.tipo, ...v }; }).filter(Boolean);
  const f = s.efectos.find((d) => d.tipo === "ficha"), junto = f && lejos(f, yo) <= 1 && !s.decidieron.includes(seat);
  return {
    id: s.id, evento: s.evento, tipo: s.clase, alcance: s.alcance, intensidad: s.intensidad, empezo: s.empezo, titulo: s.titulo || undefined, texto: s.texto || undefined, efectos,
    interaccion: junto && s.opciones ? { ficha: idFicha(s), opciones: s.opciones.map(({ id, texto, prueba }) => ({ id, texto, tirada: !!prueba })) } : undefined
  };
}

// Capa para una persona. null = nada que añadir.
export function capaDe(m, { dm, seat }) {
  const vivos = (m.sucesos || []).filter((s) => activo(s) && cabeEn(s, m)), acabados = (m.sucesos || []).filter((s) => s.estado !== "activo");
  if (!m.sucesos?.length) return null;
  const capa = { props: new Map(), tokens: [], firma: "", plano: undefined, cine: undefined, mundo: undefined };
  if (dm) {
    for (const s of vivos) for (const d of s.efectos) if (d.tipo === "ficha") EFECTOS.ficha.capa(d, m, capa, s);
    capa.mundo = { eventos: m.sucesos.filter((s) => s.estado === "activo").map(paraDM) };
    return capa;
  }
  const yo = m.tokens.find((t) => t.kind === "player" && t.seat === seat);
  if (!yo) return null;
  for (const s of vivos) if (existePara(s, seat)) {
    for (const d of s.efectos) EFECTOS[d.tipo].capa(d, m, capa, s);
    if (s.efectos.some((d) => ["luces", "rastro"].includes(d.tipo))) capa.firma += "." + s.id;
  }
  if (capa.props.size) capa.plano = pintar(m.props, capa.props);
  const mios = vivos.filter((s) => loVive(s, seat, yo)), fin = acabados.filter((s) => loVive(s, seat, yo));
  // La escena de presentación usa el mismo canal que las del DM: los clientes ya la dibujan y la muestran una vez.
  const ultimo = [...mios, ...fin].sort((a, b) => b.id - a.id)[0];
  if (ultimo?.cine && ultimo.estado === "activo" && Date.now() - ultimo.empezo < VENTANA) capa.cine = { id: "mundo-" + ultimo.id, tipo: ultimo.cine, titulo: ultimo.titulo, texto: ultimo.texto };
  if (mios.length || fin.length) capa.mundo = {
    ahora: Date.now(), eventos: mios.map((s) => presentar(s, m, seat, yo)),
    terminados: fin.map((s) => ({ id: s.id, evento: s.evento, estado: s.estado, texto: s.estado === "terminado" && s.fin || undefined }))
  };
  return capa;
}
export const paraDM = (s) => ({ id: s.id, evento: s.evento, nombre: s.nombre, alcance: s.alcance, sector: s.sector, place: s.place, jugador: s.jugador, jugadores: s.jugadores, causa: s.causa, empezo: s.empezo, termina: s.termina, pausa: s.pausa, zona: s.zona, centro: s.centro, efectos: s.efectos.map(({ luces, celdas, ...d }) => ({ ...d, casillas: (luces || celdas)?.length })) });

function pintar(base, cambios) {
  const out = [];
  let desde = 0;
  for (const [i, ch] of [...cambios].sort((a, b) => a[0] - b[0])) { out.push(base.slice(desde, i), ch); desde = i + 1; }
  return out.join("") + base.slice(desde);
}

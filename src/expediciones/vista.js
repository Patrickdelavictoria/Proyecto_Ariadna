// Lo que los encargos añaden al mapa de cada persona: el tablón, la gente y los objetos de los suyos, y cómo van.
// Igual que los acontecimientos, se pinta al servir la vista: el mapa guardado no se toca.
import { abierta, campamentoA, lejos, pisable, rumbo } from "../mundo/lugar.js";
import { idFicha, listo, mismoMapa, nombreSector, OBJETIVOS, pendientes } from "./objetivos.js";

export const VENTANA = 20_000;   // lo que se anuncia un aviso
export const LEER = 8;           // a esta distancia se leen los papeles del tablón
export const TABLON = "tablon";
const VIVAS = "('ofrecida','en_curso','cumplida')";
const fila = (r) => ({ ...r, ...JSON.parse(r.datos), datos: undefined, gente: JSON.parse(r.gente || "[]") });
const CON_GENTE = "SELECT e.*,(SELECT json_group_array(json_object('jugador',g.jugador,'salio',g.salio,'premio',g.premio)) FROM expedicion_gente g WHERE g.expedicion=e.id) gente FROM expediciones e ";
// Las que siguen abiertas en un nivel y las que acaban de terminar. Dos búsquedas por índice.
export async function expedicionesDe(sql, place, now = Date.now()) {
  return (await sql("SELECT * FROM (" + CON_GENTE + "WHERE e.place=? AND e.estado IN " + VIVAS + ") UNION ALL SELECT * FROM (" + CON_GENTE + "WHERE e.place=? AND e.acabo>? AND e.estado NOT IN " + VIVAS + ") ORDER BY id", place, place, now - VENTANA).all()).results.map(fila);
}
export async function unaExpedicion(sql, id) {
  const r = Number.isSafeInteger(id) ? await sql(CON_GENTE + "WHERE e.id=?", id).first() : null;
  return r && fila(r);
}
export async function enCurso(sql) {
  return (await sql(CON_GENTE + "WHERE e.estado='en_curso' ORDER BY e.id").all()).results.map(fila);
}
export const dentroDe = (e, seat) => e.gente.some((g) => g.jugador === seat && !g.salio);
export const puedeVer = (e, seat) => !e.jugadores?.length || e.jugadores.includes(seat);
// Lo que puso en el mapa sigue ahí: está en marcha, o acaba de cumplirse y alguien todavía se está despidiendo.
export const enElMapa = (e, m, now) => mismoMapa(e, m) && (e.estado === "en_curso" || ["cumplida", "pagada"].includes(e.estado) && e.objetivos.some((o) => o.hasta > now));
export const cuantos = (e) => e.gente.filter((g) => !g.salio).length;
export const paga = (e) => [e.cobre && e.cobre + " de cobre", e.objeto && e.objeto.nombre + (e.objeto.cantidad > 1 ? " ×" + e.objeto.cantidad : "")].filter(Boolean).join(" y ");

// El tablón está en el campamento, a pocos pasos de donde se llega. La casilla sale del plano, así que solo cambia si el
// DM construye encima. Donde no hay campamento no hay tablón.
export function tablonEn(m) {
  const de = m.spawn && campamentoA(m, m.spawn) === 0 ? m.spawn : m.tokens.find((t) => t.gacha);
  if (!de) return null;
  const fijas = m.tokens.filter((t) => !["player", "enemy"].includes(t.kind) && !t.sigue);
  const libre = (x, y) => pisable(m, x, y) && (m.props[y * m.cols + x] || ".") !== "L";
  for (let r = 3; r <= 12; r++) for (let y = de.y + r; y >= de.y - r; y--) for (let x = de.x - r; x <= de.x + r; x++) {
    if (lejos({ x, y }, de) !== r || !libre(x, y) || fijas.some((t) => lejos(t, { x, y }) <= 1)) continue;
    // Que se le pueda hablar desde los cuatro lados y no tape un paso estrecho.
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => libre(x + a, y + b))) return { x, y };
  }
  return null;
}

// Cómo va cada objetivo. Lo que falta por encontrar solo se dice con rumbo y una distancia aproximada, nunca la casilla.
export function progreso(e, m, yo) {
  return e.objetivos.map((o) => {
    const [hecho, total] = OBJETIVOS[o.tipo].cuenta(o), p = listo(o) || !yo || !mismoMapa(e, m) ? null : pendientes(o, m).sort((a, b) => lejos(a, yo) - lejos(b, yo))[0], d = p && lejos(p, yo);
    return { tipo: o.tipo, texto: OBJETIVOS[o.tipo].decir(o), hecho, total, listo: listo(o), ...(p ? { rumbo: rumbo(yo, p), distancia: d <= 12 ? "cerca" : d <= 45 ? "media" : "lejos" } : {}) };
  });
}
export const resumen = (e) => ({ id: e.id, tipo: e.tipo, titulo: e.titulo, texto: e.texto, sector: e.sector ? nombreSector(e.sector) : undefined, paga: paga(e) || undefined, plazo_min: e.limite_min || undefined, cupo: e.cupo, van: cuantos(e) });

// «tablon»: nombre y ropa de quien lo atiende (lore/expediciones.json). Sin él, el sistema está apagado.
export function capaExpediciones(m, { dm, seat, tablon }) {
  if (!tablon || !m.expediciones) return null;
  const now = Date.now(), tokens = [], sitio = tablonEn(m), yo = m.tokens.find((t) => t.kind === "player" && t.seat === seat);
  if (sitio) tokens.push({ id: TABLON, kind: "npc", name: tablon.nombre, ropa: tablon.ropa, ...sitio });
  const mias = m.expediciones.filter((e) => dm || dentroDe(e, seat));
  for (const e of mias) if (enElMapa(e, m, now)) e.objetivos.forEach((o, n) => {
    for (const { k, x, y, kind, name, ropa } of OBJETIVOS[o.tipo].fichas(o, m, now)) tokens.push({ id: idFicha(e.id, n, k), kind, name, ropa, x, y, expedicion: e.id });
  });
  if (dm || !yo) return { tokens };
  const datos = { ahora: now }, debe = (e) => e.estado === "cumplida" && !e.gente.find((g) => g.jugador === seat).premio;
  const vivas = mias.filter((e) => e.estado === "en_curso" || debe(e) || e.acabo > now - VENTANA);
  if (sitio && abierta(m, sitio.x, sitio.y)) datos.tablon = { ficha: TABLON, ...sitio };
  if (vivas.length) datos.mias = vivas.map((e) => ({
    ...resumen(e), estado: e.estado, cobrar: debe(e) || undefined, quedan_s: e.estado === "en_curso" && e.quedan !== null ? Math.round(e.quedan / 1000) : undefined,
    objetivos: progreso(e, m, yo), aviso: e.aviso && now - e.aviso.t < VENTANA ? { n: e.aviso.n, titulo: e.aviso.titulo, texto: e.aviso.texto } : undefined
  }));
  if (sitio && lejos(sitio, yo) <= LEER) datos.ofertas = m.expediciones.filter((e) => e.estado === "ofrecida" && puedeVer(e, seat)).map((e) => ({ ...resumen(e), caduca: e.caduca }));
  // El mismo canal de escenas que usa el DM: los clientes ya lo dibujan, una vez cada una.
  const e = vivas.filter((e) => e.aviso?.escena && now - e.aviso.t < VENTANA).sort((a, b) => b.aviso.t - a.aviso.t)[0];
  return { tokens, datos, cine: e && { id: "exp-" + e.id + "-" + e.aviso.n, tipo: "revelacion", titulo: e.aviso.titulo, texto: e.aviso.texto } };
}

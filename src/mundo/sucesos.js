// Vida de un acontecimiento en la base de datos: empezar, pausar, terminar, cancelar y decidir.
// Cerrar es una sola escritura condicionada (estado='activo'), así que nunca se cierra ni se cobra dos veces.
import crypto from "node:crypto";
import { addItem, CAIDO, current, derived } from "../rules.js";
import { azar, entre, entero } from "./azar.js";
import { chocan } from "./director.js";
import { EFECTOS, tratables } from "./efectos.js";
import { enZona, lejos, sectorDe, zonaDe, zonaRedonda } from "./lugar.js";
import { loVive, existePara } from "./vista.js";

const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const DIA = 864e5;
// Sube la revisión del mapa para que el aviso en vivo entregue la vista nueva. No reescribe el plano.
export const avisar = (sql, place, now) => sql("UPDATE maps SET rev=rev+1,updated=? WHERE place=?", now, place);

// Prepara un suceso: decide dónde ocurre cada efecto. null si alguno no cabe (entonces no empieza).
// gente, ve y otros solo los usa «visita»: a qué NPC se puede encontrar, qué casillas se ven entre sí y quién más hay.
export function preparar(def, { m, centro, jugador, presentes, now, semilla, turno, veces = 0, gente, ve, otros }) {
  const sector = sectorDe(m, centro), rnd = azar(semilla, def.id, jugador ?? 0, turno), efectos = [];
  const zona = def.alcance === "nivel" ? { x0: 0, y0: 0, x1: m.cols - 1, y1: m.rows - 1 } : def.alcance === "sector" ? zonaDe(m, sector) : zonaRedonda(m, centro, def.radio);
  const dura = Math.round(entre(rnd, def.duracion_s) * 1000);
  // Entre varias versiones de un texto, cada vez toca la siguiente. La primera depende de la semilla y del jugador.
  const version = (t) => (Array.isArray(t) ? t[(Math.floor(azar(semilla, def.id, jugador ?? 0, "texto")() * t.length) + veces) % t.length] : t);
  for (const e of def.efectos) {
    const d = EFECTOS[e.tipo].colocar(e, { m, centro, sector, rnd, previos: efectos, gente, ve, otros });
    if (!d) return null;
    efectos.push({ tipo: e.tipo, ...d });
  }
  const jugadores = def.alcance === "personal" ? [jugador] : m.tokens.filter((t) => t.kind === "player" && presentes.has(t.seat) && enZona(zona, t)).map((t) => t.seat);
  return {
    evento: def.id, place: m.place, sector, alcance: def.alcance, jugador: def.alcance === "personal" ? jugador : null, empezo: now, termina: now + dura, estado: "activo",
    // Lo que se ve viaja con el suceso: cambiar la definición no altera uno que ya empezó.
    nombre: def.nombre, clase: def.tipo, intensidad: def.intensidad, tension: def.tension, prioridad: def.prioridad, grupo: def.grupo, excluye: def.excluye,
    titulo: def.presentacion.titulo, texto: version(def.presentacion.texto), fin: def.presentacion.fin, cine: def.presentacion.cine,
    opciones: def.interaccion?.opciones || null, saludo: version(def.interaccion?.saludo) || undefined, termina_si: def.termina_si, al_desconectar: def.al_desconectar, marca: def.al_terminar.marca || "",
    cols: m.cols, rows: m.rows, centro: { x: centro.x, y: centro.y }, zona, efectos, jugadores, decidieron: [], pausa: null
  };
}
const COLUMNAS = ["id", "evento", "place", "sector", "alcance", "jugador", "causa", "estado", "empezo", "termina", "acabo", "resultado", "datos"];
const datosDe = (s) => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k, v]) => !COLUMNAS.includes(k) && v !== undefined)));

export async function empezar(DB, sql, s, { causa, now }) {
  const r = await sql("INSERT INTO mundo_eventos(evento,place,sector,alcance,jugador,causa,estado,datos,empezo,termina) SELECT ?,?,?,?,?,?,'activo',?,?,? WHERE NOT EXISTS(SELECT 1 FROM mundo_eventos WHERE estado='activo' AND place=? AND evento=? AND sector=? AND coalesce(jugador,0)=coalesce(?,0))",
    s.evento, s.place, s.sector, s.alcance, s.jugador, causa, datosDe(s), s.empezo, s.termina, s.place, s.evento, s.sector, s.jugador).run();
  if (!r.meta.changes) return null;
  const id = r.meta.last_row_id;
  await DB.batch([...s.jugadores.map((p) => vivido(sql, id, p, s.evento, now)), avisar(sql, s.place, now)]);
  return { ...s, id, causa };
}
const vivido = (sql, id, p, evento, now) => sql("INSERT OR IGNORE INTO mundo_vividos(suceso,jugador,evento,visto) VALUES(?,?,?,?)", id, p, evento, now);
export const guardarDatos = (sql, s) => sql("UPDATE mundo_eventos SET datos=?,termina=? WHERE id=? AND estado='activo'", datosDe(s), s.termina, s.id);

// Quien entra en la zona mientras dura se suma, y cuenta como vivido.
export async function sumar(DB, sql, s, p, now) {
  s.jugadores.push(p);
  await DB.batch([vivido(sql, s.id, p, s.evento, now), guardarDatos(sql, s)]);
}
export async function pausar(DB, sql, s, now) {
  s.pausa = Math.max(0, (s.termina ?? now) - now); s.desde = now; s.termina = null;
  await DB.batch([guardarDatos(sql, s), avisar(sql, s.place, now)]);
}
export async function reanudar(DB, sql, s, now) {
  s.termina = now + s.pausa; s.pausa = null; delete s.desde;
  await DB.batch([guardarDatos(sql, s), avisar(sql, s.place, now)]);
}

// Devuelve true solo a quien lo cierra. «cancelado» es sin consecuencias.
export async function cerrar(DB, sql, s, { now, resultado, cancelado = false }) {
  const r = await sql("UPDATE mundo_eventos SET estado=?,acabo=?,resultado=? WHERE id=? AND estado='activo'", cancelado ? "cancelado" : "terminado", now, String(resultado || "").slice(0, 80), s.id).run();
  if (!r.meta.changes) return false;
  await DB.batch([...(s.marca && !cancelado ? s.jugadores.map((p) => marcar(sql, p, s.marca, s.evento, now)) : []), avisar(sql, s.place, now)]);
  s.estado = cancelado ? "cancelado" : "terminado";
  return true;
}
export const marcar = (sql, p, marca, valor, now) => sql("INSERT INTO mundo_marcas(jugador,marca,valor,creado) VALUES(?,?,?,?) ON CONFLICT(jugador,marca) DO UPDATE SET valor=excluded.valor,creado=excluded.creado", p, marca, String(valor), now);

// Al empezar uno a mano se cancelan los incompatibles: manda la dirección.
export const incompatibles = (def, activos, { jugador, sector, place }) => activos.filter((a) => a.place === place && (def.alcance === "personal" && a.alcance === "personal" && a.jugador === jugador || chocan(def, a, { jugador, sector })));

// Quien cruzó una puerta del mundo vivo: queda como su decisión. La puerta sigue para los demás hasta que se cierre.
export async function cruzar(sql, seat, id, now) {
  const s = await sql("SELECT evento FROM mundo_eventos WHERE id=?", id).first();
  if (!s) return;
  await vivido(sql, id, seat, s.evento, now).run();
  await sql("UPDATE mundo_vividos SET decision='cruzar' WHERE suceso=? AND jugador=?", id, seat).run();
  await marcar(sql, seat, "cruzo-" + s.evento, s.evento, now).run();
}

// ---------- decidir ----------
// El cliente solo manda qué opción elige. La distancia, la tirada, el texto y el premio salen de aquí.
// Lo que ese jugador tiene al lado de un suceso, o el motivo por el que no puede tocarlo.
export function alLado(m, s, seat) {
  const yo = m.tokens.find((t) => t.kind === "player" && t.seat === seat);
  const hay = !yo || !s || s.estado !== "activo" || s.pausa !== null || !existePara(s, seat) ? [] : tratables(s, m).filter((f) => m.fog[f.y * m.cols + f.x] === "1");
  if (!hay.length) fail("Eso ya no está ahí.", 409);
  return hay.find((f) => lejos(yo, f) <= 1) || fail("Acércate primero.");
}
const alguna = (t) => (Array.isArray(t) ? t[crypto.randomInt(t.length)] : t);
export async function decidir({ DB, sql, seat, email, m, s, opcion, lore, readSheet, writeSheet, now = Date.now(), d20 = () => 1 + crypto.randomInt(20) }) {
  const f = alLado(m, s, seat);
  const o = opcion === undefined ? s.opciones?.[0] : s.opciones?.find((x) => x.id === opcion);
  if (!o) fail("Esa opción no existe.");
  const { sheet } = await readSheet(sql, seat);
  if (sheet.dead) fail(CAIDO);
  if (o.libre) return { id: s.id, evento: s.evento, nombre: f.nombre, opcion: o.id, eleccion: o.texto, libre: true, tirada: null, texto: alguna(o.resultado.texto), premio: null };
  await vivido(sql, s.id, seat, s.evento, now).run();
  if (!(await sql("UPDATE mundo_vividos SET decision=? WHERE suceso=? AND jugador=? AND decision IS NULL", o.id, s.id, seat).run()).meta.changes) fail("Ya decidiste qué hacer aquí.", 409);
  let r = o.resultado, tirada = null;
  if (o.prueba) {
    const mod = Math.floor(((derivado(sheet, lore)[o.prueba.stat] ?? sheet.stats?.[o.prueba.stat] ?? 10) - 10) / 2), dado = d20();
    tirada = { stat: o.prueba.stat, dado, mod, total: dado + mod, dif: o.prueba.dif, exito: dado === 20 || dado !== 1 && dado + mod >= o.prueba.dif };
    r = tirada.exito ? o.exito : o.fallo;
  }
  // Cerrar va antes que premiar: si dos llegan a la vez, solo uno lo consigue.
  if (r.termina && !(await cerrar(DB, sql, s, { now, resultado: o.id }))) fail("Alguien se te adelantó.", 409);
  if (!r.termina) { s.decidieron.push(seat); if (!s.jugadores.includes(seat)) s.jugadores.push(seat); await DB.batch([guardarDatos(sql, s), avisar(sql, s.place, now)]); }
  if (r.marca) await marcar(sql, seat, r.marca, s.evento, now).run();
  const premio = r.premio ? await premiar({ sql, seat, email, s, premio: r.premio, lore, readSheet, writeSheet, now }) : null;
  return { id: s.id, evento: s.evento, nombre: f.nombre, opcion: o.id, eleccion: o.texto, tirada, texto: alguna(r.texto), premio };
}
const derivado = (sheet, lore) => { try { return derived(sheet, lore); } catch { return {}; } };

// Suma cobre y un objeto a una ficha. Si otro la cambió a la vez, lo repite. false = no se pudo.
export async function abonar({ sql, seat, email, mensaje, cobre = 0, it, cantidad = 1, lore, readSheet, writeSheet }) {
  for (let intento = 0; intento < 5; intento++) {
    const { rev, sheet } = await readSheet(sql, seat);
    current(sheet, lore);
    sheet.dinero = (sheet.dinero || 0) + cobre;
    if (it) addItem(sheet, it, cantidad);
    if (await writeSheet(sql, { p: seat, rev, sheet, message: mensaje, seat, email, dm: false })) return true;
  }
  return false;
}
// Primero se reserva el cobro y después se escribe la ficha: un corte a medias puede perder un premio, nunca repetirlo.
async function premiar({ sql, seat, email, s, premio, lore, readSheet, writeSheet, now }) {
  const { n } = await sql("SELECT count(*) n FROM mundo_vividos WHERE jugador=? AND evento=? AND premio IS NOT NULL AND visto>?", seat, s.evento, now - DIA).first();
  if (n >= premio.por_dia) return { nada: true, texto: "Ya no queda nada de valor para ti." };
  const cobre = premio.cobre ? entero(() => crypto.randomInt(1e6) / 1e6, premio.cobre) : 0, it = premio.objeto === undefined ? null : lore.items.get(premio.objeto) || null;
  if (!cobre && !it) return null;
  const texto = [it && it.nombre + (premio.cantidad > 1 ? " ×" + premio.cantidad : ""), cobre && cobre + " de cobre"].filter(Boolean).join(" y ");
  if (!(await sql("UPDATE mundo_vividos SET premio=? WHERE suceso=? AND jugador=? AND premio IS NULL", texto, s.id, seat).run()).meta.changes) return null;
  if (await abonar({ sql, seat, email, mensaje: s.nombre + " · " + texto, cobre, it, cantidad: premio.cantidad, lore, readSheet, writeSheet })) return { texto, cobre, objeto: it && { id: it.id, nombre: it.nombre, cantidad: premio.cantidad } };
  await sql("UPDATE mundo_vividos SET premio=NULL WHERE suceso=? AND jugador=?", s.id, seat).run();
  return null;
}
export { loVive };

// El tablón de expediciones de una mesa: ofrece encargos, los sigue mientras se hacen y los paga una sola vez.
// Estados: ofrecida → en_curso → cumplida → pagada. También puede acabar fallida, caducada o retirada (por un DM).
// Cada cambio de estado es una escritura condicionada al estado anterior y cada avance lleva su revisión: dos peticiones a
// la vez no pueden aceptar dos veces, contar dos veces el mismo punto ni cobrar dos veces.
import { effective } from "../content.js";
import { lineOfSight, readMap } from "../maps.js";
import { CAIDO, current, dropItem } from "../rules.js";
import { azar, elegir, entero, entre } from "../mundo/azar.js";
import { lejos, sectorDe } from "../mundo/lugar.js";
import { abonar, avisar } from "../mundo/sucesos.js";
import { ajuste, leerPlantillas, limpiar, vigentes } from "./plantillas.js";
import { cabe, completo, DESPEDIDA, empezado, idFicha, listo, mismoMapa, nombreSector, OBJETIVOS, region } from "./objetivos.js";
import { cuantos, dentroDe, enCurso, enElMapa, expedicionesDe, paga, progreso, puedeVer, resumen, tablonEn, unaExpedicion, VENTANA } from "./vista.js";

const PASO = 1400, DIA = 864e5, APUNTA = 30e3; // APUNTA: cada cuánto se guarda el plazo que queda
const SITIO = 200;                              // casillas libres que pide un sector para mandar allí un encargo
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const marcas = (n) => Array(n).fill("?").join(",");
const COLUMNAS = ["id", "place", "plantilla", "origen", "creador", "estado", "creada", "caduca", "aceptada", "acabo", "resultado", "rev", "gente"];
const datosDe = (e) => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k, v]) => !COLUMNAS.includes(k) && v !== undefined)));
const anunciar = (e, now, titulo, texto, escena = false) => { e.aviso = { n: (e.aviso?.n || 0) + 1, t: now, titulo, texto, escena }; };
const cumplida = (e, now, escena = true) => anunciar(e, now, "Encargo cumplido", "«" + e.titulo + "». Vuelve al tablón" + (paga(e) ? " a cobrar." : "."), escena);
const cuentaDe = (e) => e.objetivos.map((o) => { const [a, b] = OBJETIVOS[o.tipo].cuenta(o); return OBJETIVOS[o.tipo].decir(o) + ": " + a + " de " + b + "."; }).join(" ");

export function tablonDeExpediciones({ DB, file, base, baseLoot, vivo, encendido = true }) {
  const sucesos = vivo.definiciones.defs, plantillas = leerPlantillas(file, sucesos), cfg = plantillas.tablon, sql = (q, ...a) => DB.prepare(q).bind(...a);
  // Acontecimientos que se dan por investigados con solo vivirlos, porque no piden ninguna decisión.
  const sinDecision = [...sucesos.values()].filter((d) => !d.interaccion && !d.efectos.some((x) => x.tipo === "puerta")).map((d) => d.id);
  const catalogo = () => effective(DB, base(), baseLoot());
  const relojes = new Map(); // plazo gastado y aún no guardado, por encargo
  const despedidas = new Map(); // nivel → cuándo se va del mapa alguien que ya cumplió su parte
  let revisado = 0;

  // ---------- crear ----------
  // Elige sector, casillas y paga con semilla. null = no cabe en este mapa.
  function armar(def, { m, r, semilla, turno, lore, sector: fijo }) {
    const rnd = azar(semilla, "encargo", def.id || def.titulo, turno), ocupadas = new Set(m.tokens.filter((t) => t.kind !== "player").map((t) => t.y * m.cols + t.x));
    const lugar = def.objetivos.find((o) => o.distancia && !o.en);
    let sector = fijo || "";
    if (lugar && !sector) {
      const cuantas = new Map();
      for (const i of r.lista) if (r.d[i] >= lugar.distancia[0] && r.d[i] <= lugar.distancia[1]) { const s = sectorDe(m, { x: i % m.cols, y: Math.floor(i / m.cols) }); cuantas.set(s, (cuantas.get(s) || 0) + 1); }
      const sirven = [...cuantas].filter(([s, n]) => n >= SITIO && s !== "campamento-central" && (!def.sectores.length || def.sectores.includes(s))).map(([s]) => s).sort();
      // Los sectores con nombre solo existen en el Lobby ampliado: lo que pide uno no se ofrece en otro mapa.
      if (!sirven.length && def.sectores.length) return null;
      sector = sirven.length ? elegir(rnd, sirven) : "";
    }
    const objetivos = [];
    for (const o of def.objetivos) {
      const d = OBJETIVOS[o.tipo].colocar(o, { m, r, rnd, ocupadas, sector });
      if (!d) return null;
      const nuevo = { ...o, ...d };
      for (const p of nuevo.puntos || (nuevo.x === undefined ? [] : [nuevo])) ocupadas.add(p.y * m.cols + p.x);
      objetivos.push(nuevo);
    }
    const it = def.premio?.objeto === undefined ? null : lore.items.get(def.premio.objeto);
    const texto = (t) => t.replaceAll("{sector}", sector ? nombreSector(sector) : "los alrededores");
    return {
      tipo: def.tipo, titulo: texto(def.titulo), texto: texto(def.texto), al_cumplir: texto(def.al_cumplir), sector, cupo: def.cupo, limite_min: def.limite_min, quedan: def.limite_min ? def.limite_min * 60e3 : null, cols: m.cols, rows: m.rows, objetivos,
      cobre: def.premio?.cobre ? entero(rnd, def.premio.cobre) : 0, objeto: it ? { id: it.id, nombre: it.nombre, cantidad: def.premio.cantidad } : undefined
    };
  }
  // De una plantilla nunca hay dos encargos abiertos a la vez en el mismo nivel.
  const insertar = (e, { place, plantilla, origen, creador, now, caduca }) => sql("INSERT INTO expediciones(place,plantilla,origen,creador,estado,datos,creada,caduca) SELECT ?,?,?,?,'ofrecida',?,?,? WHERE ?='' OR NOT EXISTS(SELECT 1 FROM expediciones WHERE place=? AND plantilla=? AND estado IN ('ofrecida','en_curso'))",
    place, plantilla, origen, creador, datosDe(e), now, caduca, plantilla, place, plantilla).run();

  // Repone el tablón: entero si está vacío, y si no, un papel cada vez. Tiene preferencia lo que no ha salido hace poco.
  async function reponer(m, now) {
    const abiertas = (await sql("SELECT plantilla,estado FROM expediciones WHERE place=? AND origen='sistema' AND estado IN ('ofrecida','en_curso')", m.place).all()).results;
    const hay = abiertas.filter((v) => v.estado === "ofrecida").length;
    let faltan = hay ? Math.min(1, cfg.ofertas - hay) : cfg.ofertas, puestas = 0;
    const de = faltan > 0 && tablonEn(m);
    if (!de) return 0;
    const entry = await catalogo(), semilla = await vivo.semilla(), usadas = new Set(abiertas.map((v) => v.plantilla));
    const { n } = await sql("SELECT coalesce(max(id),0) n FROM expediciones").first(), rnd = azar(semilla, "tablon", m.place, n);
    const salieron = new Set((await sql("SELECT DISTINCT plantilla FROM expediciones WHERE id>? AND place=? AND origen='sistema'", n - 40, m.place).all()).results.map((r) => r.plantilla));
    let l = [...vigentes(plantillas, entry).values()].filter((d) => d.activo && d.peso > 0 && !usadas.has(d.id)), r;
    while (l.length && faltan > 0) {
      const peso = (d) => d.peso * (salieron.has(d.id) ? 1 : 3);
      let tiro = rnd() * l.reduce((a, d) => a + peso(d), 0);
      const def = l.find((d) => (tiro -= peso(d)) < 0) || l[0];
      l = l.filter((d) => d !== def);
      const e = armar(def, { m, r: r ||= region(m, de), semilla, turno: n, lore: entry.lore });
      if (e && (await insertar(e, { place: m.place, plantilla: def.id, origen: "sistema", creador: null, now, caduca: now + Math.round(entre(rnd, cfg.caduca_min) * 60e3) })).meta.changes) { faltan--; puestas++; }
    }
    return puestas;
  }

  // ---------- avanzar ----------
  // Guarda un encargo en marcha si nadie lo cambió desde que se leyó. que: "guarda" no avisa a los clientes, y "charla" es
  // que alguien lo está contando en una conversación, así que no se le pone una escena encima.
  async function guardar(e, que, now) {
    let estado = "en_curso";
    if (que === "falla") { estado = "fallida"; anunciar(e, now, "Encargo fallido", e.motivo, true); }
    else if (completo(e)) { estado = "cumplida"; cumplida(e, now, que !== "charla"); }
    if (e.quedan !== null) e.quedan = Math.max(0, e.quedan - (relojes.get(e.id) || 0));
    const w = await sql("UPDATE expediciones SET datos=?,rev=rev+1,estado=?,acabo=?,resultado=? WHERE id=? AND rev=? AND estado='en_curso'", datosDe(e), estado, estado === "en_curso" ? null : now, estado === "fallida" ? e.motivo : "", e.id, e.rev).run();
    if (!w.meta.changes) return false;
    relojes.delete(e.id);
    e.estado = estado; e.rev++;
    if (que !== "guarda" || estado !== "en_curso") await avisar(sql, e.place, now).run();
    return true;
  }
  // Acontecimientos vividos desde que se aceptó, de los que pide el encargo.
  const casosDe = (e) => async (eventos) => {
    const gente = e.gente.filter((g) => !g.salio).map((g) => g.jugador), solos = eventos.filter((k) => sinDecision.includes(k));
    return (await sql("SELECT DISTINCT suceso FROM mundo_vividos WHERE jugador IN (" + marcas(gente.length) + ") AND evento IN (" + marcas(eventos.length) + ") AND visto>=? AND (decision IS NOT NULL" + (solos.length ? " OR evento IN (" + marcas(solos.length) + ")" : "") + ") ORDER BY suceso", ...gente, ...eventos, e.aceptada, ...solos).all()).results.map((r) => r.suceso);
  };
  async function andar(e, m, presentes, lore, now) {
    if (!mismoMapa(e, m)) { e.motivo = "El nivel cambió y «" + e.titulo + "» ya no tiene sentido."; return "falla"; }
    const gastado = e.quedan === null ? 0 : (relojes.get(e.id) || 0) + PASO;
    if (gastado) relojes.set(e.id, gastado);
    if (gastado && gastado >= e.quedan) { e.motivo = "Se acabó el plazo de «" + e.titulo + "»."; return "falla"; }
    const gente = m.tokens.filter((t) => t.kind === "player" && presentes.has(t.seat) && dentroDe(e, t.seat));
    const ctx = { m, gente, casos: casosDe(e), criaturas: (nombre) => m.tokens.filter((t) => t.kind === "enemy" && !t.hidden && lore.creatures.get(t.creature)?.nombre === nombre), visible: (a, b) => lineOfSight(m, a.x, a.y, b.x, b.y) };
    let que = gastado >= APUNTA ? "guarda" : null;
    for (const o of e.objetivos) {
      if (listo(o) || !OBJETIVOS[o.tipo].tic) continue;
      const r = await OBJETIVOS[o.tipo].tic(o, ctx);
      if (r === "falla") { e.motivo = o.nombre + (o.cortado ? " encontró el camino cortado" : " se cansó de esperar") + " y volvió al campamento."; return r; }
      if (r && ["guarda", "mueve", "avisa"].indexOf(r) > ["guarda", "mueve", "avisa"].indexOf(que)) que = r;
    }
    if (que === "avisa" && !completo(e)) anunciar(e, now, e.titulo, cuentaDe(e));
    return que;
  }
  // Un paso del reloj, con el mismo latido que el resto del mundo. Sin encargos en marcha son una o dos consultas.
  // Devuelve los niveles que cambiaron.
  async function latido({ now = Date.now(), conectados = [], presentes: fijos, mapas = new Map() } = {}) {
    if (!encendido) return [];
    const tocados = new Set(), presentes = fijos ? new Set(fijos) : await vivo.presentes(conectados, now);
    if (!presentes.size) return [];
    for (const [place, t] of despedidas) if (t <= now) { despedidas.delete(place); await avisar(sql, place, now).run(); tocados.add(place); }
    const leer = async (place) => { if (!mapas.has(place)) mapas.set(place, await readMap(sql, place)); return mapas.get(place); };
    // El plazo solo corre mientras alguien del encargo está conectado, y no durante una pelea ni con el mapa bloqueado.
    const vivas = (await enCurso(sql)).filter((e) => e.gente.some((g) => !g.salio && presentes.has(g.jugador)));
    if (vivas.length) {
      const peleas = new Set((await sql("SELECT place FROM fights WHERE status IN ('combat','loot')").all()).results.map((r) => r.place)), { lore } = await catalogo();
      for (const e of vivas) {
        const m = await leer(e.place);
        if (!m || m.locked || peleas.has(e.place)) continue;
        const que = await andar(e, m, presentes, lore, now);
        if (que && await guardar(e, que, now) && (que !== "guarda" || e.estado !== "en_curso")) tocados.add(e.place);
      }
    }
    // Papeles vencidos y nuevos, de vez en cuando y solo donde hay alguien.
    if (now - revisado >= cfg.cada_s * 1000 || now < revisado) {
      revisado = now;
      const cambian = new Set((await sql("SELECT DISTINCT place FROM expediciones WHERE estado='ofrecida' AND caduca<=?", now).all()).results.map((v) => v.place));
      if (cambian.size) await sql("UPDATE expediciones SET estado='caducada',acabo=?,resultado='caducó' WHERE estado='ofrecida' AND caduca<=?", now, now).run();
      const niveles = (await sql("SELECT DISTINCT json_extract(sheet,'$.place') place FROM character_events e WHERE player IN (" + marcas(presentes.size) + ") AND rev=(SELECT max(rev) FROM character_events WHERE player=e.player)", ...presentes).all()).results;
      for (const { place } of niveles) {
        const m = place && await leer(place);
        if (m && !m.locked && await reponer(m, now)) cambian.add(place);
      }
      for (const place of cambian) { await avisar(sql, place, now).run(); tocados.add(place); }
    }
    return [...tocados];
  }

  // ---------- jugador ----------
  async function junto(seat, place) {
    if (!encendido) fail("El tablón está cerrado.");
    const m = await readMap(sql, place) || fail("No estás en ese nivel.", 403);
    if (m.locked) fail("El DM bloqueó el mapa por ahora.");
    const yo = m.tokens.find((t) => t.kind === "player" && t.seat === seat), t = tablonEn(m);
    if (!yo || !t || lejos(yo, t) > 1) fail("Acércate al tablón del campamento.", 403);
    return { m, yo };
  }
  async function enPie(readSheet, seat) {
    const { sheet } = await readSheet(sql, seat);
    if (sheet.dead) fail(CAIDO);
    if (sheet.creacion) fail("Termina primero tu personaje.");
    return sheet;
  }
  // Encargos que lleva ahora, y los del sistema que cuentan para el tope de un día. Cada consulta pide sus datos en orden.
  const LLEVO = "(SELECT count(*) FROM expedicion_gente g JOIN expediciones x ON x.id=g.expedicion WHERE g.jugador=? AND g.salio IS NULL AND x.estado='en_curso')";
  const HOY = "(SELECT count(*) FROM expedicion_gente g JOIN expediciones x ON x.id=g.expedicion WHERE g.jugador=? AND g.salio IS NULL AND x.origen='sistema' AND (g.cobro>? OR x.estado IN ('en_curso','cumplida') AND g.premio IS NULL))";
  // Lo que ese jugador puede hacer ante el tablón. Con el tope del día cumplido solo se le ofrece lo que escribió un DM.
  async function leer({ seat, place, now = Date.now() }) {
    const { m, yo } = await junto(seat, place), mias = m.expediciones.filter((e) => dentroDe(e, seat)), tope = (await sql("SELECT " + HOY + " n", seat, now - DIA).first()).n >= cfg.por_dia;
    return {
      tope,
      cobrar: mias.filter((e) => e.estado === "cumplida" && !e.gente.find((g) => g.jugador === seat).premio),
      mias: mias.filter((e) => e.estado === "en_curso").map((e) => ({ ...e, progreso: progreso(e, m, yo) })),
      ofertas: m.expediciones.filter((e) => (!tope || e.origen !== "sistema") && puedeVer(e, seat) && !e.gente.some((g) => g.jugador === seat) && (e.estado === "ofrecida" || e.estado === "en_curso" && cuantos(e) < e.cupo && !empezado(e)))
    };
  }
  async function aceptar({ seat, place, id, readSheet, now = Date.now() }) {
    const { m } = await junto(seat, place), e = m.expediciones.find((x) => x.id === id && puedeVer(x, seat) && ["ofrecida", "en_curso"].includes(x.estado)) || fail("Ese encargo ya no está.", 409);
    await enPie(readSheet, seat);
    if (e.gente.some((g) => g.jugador === seat)) fail(dentroDe(e, seat) ? "Ya estás en ese encargo." : "Ya dejaste ese encargo.", 409);
    if (e.estado === "en_curso" && empezado(e)) fail("Ya salieron sin ti.", 409);
    if (e.estado === "ofrecida" && !(mismoMapa(e, m) && e.objetivos.every((o) => cabe(o, m)))) {
      await sql("UPDATE expediciones SET estado='caducada',acabo=?,resultado='ya no cabe' WHERE id=? AND estado='ofrecida'", now, id).run();
      await avisar(sql, place, now).run();
      fail("Las cosas cambiaron por ahí. Ese encargo ya no se puede hacer.", 409);
    }
    // Estado, cupo, encargos a la vez y tope del día se comprueban en la misma escritura.
    const entrar = sql("INSERT OR IGNORE INTO expedicion_gente(expedicion,jugador,entro) SELECT ?,?,? WHERE (SELECT estado FROM expediciones WHERE id=?) IN ('ofrecida','en_curso') AND (SELECT count(*) FROM expedicion_gente WHERE expedicion=? AND salio IS NULL)<? AND " + LLEVO + "<? AND (?<>'sistema' OR " + HOY + "<?)",
      id, seat, now, id, id, e.cupo, seat, cfg.activas_max, e.origen, seat, now - DIA, cfg.por_dia);
    const [w] = await DB.batch([entrar, sql("UPDATE expediciones SET estado='en_curso',aceptada=?,rev=rev+1 WHERE id=? AND estado='ofrecida' AND EXISTS(SELECT 1 FROM expedicion_gente WHERE expedicion=? AND salio IS NULL)", now, id, id)]);
    if (!w.meta.changes) {
      const actual = await unaExpedicion(sql, id);
      if (!["ofrecida", "en_curso"].includes(actual.estado) || cuantos(actual) >= e.cupo) fail("Alguien se te adelantó.", 409);
      if ((await sql("SELECT " + LLEVO + " n", seat).first()).n >= cfg.activas_max) fail("Ya llevas " + cfg.activas_max + " encargos. Termina uno o déjalo.", 409);
      fail(cfg.tope, 409);
    }
    await avisar(sql, place, now).run();
    return resumen(await unaExpedicion(sql, id));
  }
  // Se puede dejar desde cualquier sitio. Quien lo deja no vuelve a entrar. Sin nadie dentro, el encargo se acaba.
  async function abandonar({ seat, id, now = Date.now() }) {
    const e = await unaExpedicion(sql, id) || fail("No llevas ese encargo.", 409);
    const [w] = await DB.batch([sql("UPDATE expedicion_gente SET salio=? WHERE expedicion=? AND jugador=? AND salio IS NULL AND (SELECT estado FROM expediciones WHERE id=?)='en_curso'", now, id, seat, id), sql("UPDATE expediciones SET estado='fallida',acabo=?,resultado='abandonada',rev=rev+1 WHERE id=? AND estado='en_curso' AND NOT EXISTS(SELECT 1 FROM expedicion_gente WHERE expedicion=? AND salio IS NULL)", now, id, id)]);
    if (!w.meta.changes) fail("No llevas ese encargo.", 409);
    await avisar(sql, e.place, now).run();
    return { id, titulo: e.titulo };
  }
  // Primero se reserva el cobro y después se escribe la ficha: un corte a medias puede perder una paga, nunca repetirla.
  async function cobrar({ seat, email, place, id, lore, readSheet, writeSheet, now = Date.now() }) {
    await junto(seat, place);
    const e = await unaExpedicion(sql, id);
    if (!e || e.place !== place || !["cumplida", "pagada"].includes(e.estado) || !dentroDe(e, seat)) fail("No tienes nada que cobrar por eso.", 409);
    await enPie(readSheet, seat);
    const texto = paga(e), it = e.objeto && (lore.items.get(e.objeto.id) || fail("El objeto de la paga ya no existe. Avisa a tu DM.", 409));
    if (!(await sql("UPDATE expedicion_gente SET premio=?,cobro=? WHERE expedicion=? AND jugador=? AND premio IS NULL AND salio IS NULL", texto || "nada", now, id, seat).run()).meta.changes) fail("Ya cobraste ese encargo.", 409);
    if ((e.cobre || it) && !await abonar({ sql, seat, email, mensaje: "Encargo «" + e.titulo + "» · " + texto, cobre: e.cobre, it, cantidad: e.objeto?.cantidad, lore, readSheet, writeSheet })) {
      await sql("UPDATE expedicion_gente SET premio=NULL,cobro=NULL WHERE expedicion=? AND jugador=?", id, seat).run();
      fail("Tu ficha cambió a la vez. Vuelve a cobrar.", 409);
    }
    await DB.batch([sql("UPDATE expediciones SET estado='pagada',rev=rev+1 WHERE id=? AND estado='cumplida' AND NOT EXISTS(SELECT 1 FROM expedicion_gente WHERE expedicion=? AND salio IS NULL AND premio IS NULL)", id, id), avisar(sql, place, now)]);
    return { id, titulo: e.titulo, texto: e.al_cumplir, paga: texto ? { texto, cobre: e.cobre, objeto: e.objeto } : null };
  }

  // Lo que un encargo puso en el mapa y ese jugador tiene al lado.
  async function pieza(seat, place, { id, n, k }, now) {
    const m = encendido && await readMap(sql, place) || fail("No estás en ese nivel.", 403);
    if (m.locked) fail("El DM bloqueó el mapa por ahora.");
    const e = m.expediciones.find((x) => x.id === id), yo = m.tokens.find((t) => t.kind === "player" && t.seat === seat), o = e && enElMapa(e, m, now) && dentroDe(e, seat) && e.objetivos[n];
    const f = o && yo && OBJETIVOS[o.tipo].fichas(o, m, now).find((x) => x.k === k);
    if (!f || m.fog[f.y * m.cols + f.x] !== "1") fail("Eso ya no está ahí.", 409);
    if (lejos(yo, f) > 1) fail("Acércate primero.");
    return { e, o, f };
  }
  async function hablar({ seat, place, ref, now = Date.now() }) {
    const { e, o, f } = await pieza(seat, place, ref, now), base = { ficha: idFicha(ref.id, ref.n, ref.k), nombre: o.nombre, titulo: e.titulo };
    if (f.kind !== "npc") fail("Eso no habla.");
    if (o.hecho) return { ...base, texto: OBJETIVOS[o.tipo].despedida(o), opcion: null };
    if (o.tipo !== "escoltar") return { ...base, texto: o.frase, opcion: OBJETIVOS[o.tipo].opcion };
    return { ...base, texto: (o.frases.length ? o.frases[Math.floor(o.paso / 12) % o.frases.length] : "Asiente y sigue andando.") + " *Quedan unos " + OBJETIVOS.escoltar.falta(o) + " pasos.*", opcion: null };
  }
  // Recoger, entregar o dar un recado. Cuenta una sola vez aunque lleguen dos peticiones.
  async function tocar({ seat, email, place, ref, readSheet, writeSheet, lore, now = Date.now() }) {
    const { e, o, f } = await pieza(seat, place, ref, now), habla = f.kind === "npc";
    if (!OBJETIVOS[o.tipo].tocar) fail("Eso no se examina.");
    await enPie(readSheet, seat);
    // Lo que sale de la mochila se gasta antes de apuntarlo, y se devuelve si al final no contó.
    if (o.hecho) fail("Eso ya está hecho.", 409);
    const it = o.objeto === undefined ? null : lore.items.get(o.objeto) || fail("Ese objeto ya no existe. Avisa a tu DM."), hoja = { sql, seat, email, it, cantidad: o.cantidad, lore, readSheet, writeSheet };
    if (it) await gastar(hoja, e.titulo);
    for (let intento = 0; intento < 5; intento++) {
      const x = await unaExpedicion(sql, ref.id), texto = x?.estado === "en_curso" && dentroDe(x, seat) && OBJETIVOS[o.tipo].tocar(x.objetivos[ref.n], ref.k, now);
      if (!texto) break;
      if (!completo(x)) anunciar(x, now, x.titulo, cuentaDe(x));
      if (!await guardar(x, habla ? "charla" : "avisa", now)) continue;
      if (habla) despedidas.set(place, now + DESPEDIDA);
      return { id: ref.id, nombre: f.name, titulo: x.titulo, texto, progreso: cuentaDe(x), estado: x.estado };
    }
    if (it) await abonar({ ...hoja, mensaje: "Encargo «" + e.titulo + "» · te devuelven " + it.nombre });
    fail("Eso ya está hecho.", 409);
  }
  async function gastar({ seat, email, it, cantidad, lore, readSheet, writeSheet }, titulo) {
    for (let intento = 0; intento < 5; intento++) {
      const { rev, sheet } = await readSheet(sql, seat), l = sheet.inv.filter((r) => r.item === it.id && !Object.values(sheet.equip || {}).includes(r.uid));
      if (l.reduce((n, r) => n + r.cant, 0) < cantidad) fail("Te falta: " + it.nombre + (cantidad > 1 ? " ×" + cantidad : "") + ". Lo que llevas puesto no cuenta.");
      current(sheet, lore);
      for (let falta = cantidad; falta > 0;) { const r = l.shift(), n = Math.min(falta, r.cant); dropItem(sheet, r, n); falta -= n; }
      if (await writeSheet(sql, { p: seat, rev, sheet, message: "Encargo «" + titulo + "» · entregas " + it.nombre + (cantidad > 1 ? " ×" + cantidad : ""), seat, email, dm: false })) return;
    }
    fail("Tu ficha cambió a la vez. Vuelve a intentarlo.", 409);
  }

  // ---------- dirección ----------
  const paraDM = (e) => ({
    ...resumen(e), estado: e.estado, origen: e.origen, creador: e.creador, plantilla: e.plantilla || undefined, jugadores: e.jugadores, gente: e.gente, creada: e.creada, caduca: e.caduca, aceptada: e.aceptada, quedan_s: e.quedan === null ? undefined : Math.round(e.quedan / 1000),
    objetivos: e.objetivos.map((o) => { const [hecho, total] = OBJETIVOS[o.tipo].cuenta(o); return { tipo: o.tipo, texto: OBJETIVOS[o.tipo].decir(o), hecho, total, puntos: o.puntos || (o.x === undefined ? undefined : [{ x: o.x, y: o.y, hecho: o.hecho }]) }; })
  });
  async function estado({ place, now = Date.now() }) {
    const defs = vigentes(plantillas, await catalogo());
    return {
      tablon: { ...cfg, encendido }, encargos: Number.isSafeInteger(place) ? (await expedicionesDe(sql, place, now)).map(paraDM) : [],
      historial: (await sql("SELECT id,place,plantilla,origen,creador,estado,json_extract(datos,'$.titulo') titulo,creada,aceptada,acabo,resultado FROM expediciones WHERE estado NOT IN ('ofrecida','en_curso') ORDER BY id DESC LIMIT 40").all()).results,
      plantillas: [...defs.values()].map((d) => ({ id: d.id, tipo: d.tipo, titulo: d.titulo, nota: d.nota, sectores: d.sectores, objetivos: d.objetivos.map((o) => o.tipo), activo: d.activo, peso: d.peso, premio: d.premio, limite_min: d.limite_min, cupo: d.cupo, editado: d.editado || 0 }))
    };
  }
  async function conTablon(place) {
    const m = await readMap(sql, Number.isSafeInteger(place) ? place : 0) || fail("Elige un nivel con mapa.", 404);
    return { m, de: encendido && tablonEn(m) || fail("Este nivel no tiene campamento, así que no tiene tablón.", 409) };
  }
  async function crear({ seat, group, b, now = Date.now() }) {
    const { m, de } = await conTablon(b.place), { lore } = await catalogo();
    const jugadores = b.jugadores === undefined ? [] : Array.isArray(b.jugadores) && b.jugadores.every((p) => group.includes(p)) ? [...new Set(b.jugadores)] : fail("Elige jugadores de tu grupo.", 403);
    const minutos = b.caduca_min ?? 1440;
    if (!Number.isInteger(minutos) || minutos < 5 || minutos > 10080) fail("La oferta dura entre 5 minutos y 7 días.");
    let def;
    try { def = limpiar(b.encargo, { manual: true }); } catch (error) { fail(error.message); }
    for (const o of def.objetivos) {
      for (const k of o.eventos || []) if (!sucesos.has(k)) fail("El acontecimiento «" + k + "» no existe.");
      if (o.objeto !== undefined && !lore.items.has(o.objeto)) fail("El objeto que hay que entregar no está en el catálogo.");
      if (o.criatura && ![...lore.creatures.values()].some((c) => c.nombre === o.criatura)) fail("La criatura «" + o.criatura + "» no está en el bestiario.");
    }
    if (def.premio?.objeto !== undefined && !lore.items.has(def.premio.objeto)) fail("El objeto de la paga no está en el catálogo.");
    const e = armar(def, { m, r: region(m, de), semilla: await vivo.semilla(), turno: "dm" + now, lore }) || fail("Ese encargo no cabe en este mapa. Prueba con otra distancia o con casillas exactas.", 409);
    const { meta } = await insertar({ ...e, ...(jugadores.length ? { jugadores } : {}) }, { place: m.place, plantilla: "", origen: "dm", creador: seat, now, caduca: now + minutos * 60e3 });
    await avisar(sql, m.place, now).run();
    return paraDM(await unaExpedicion(sql, meta.last_row_id));
  }
  // Retirar o dar por bueno. Devuelve el nivel.
  async function zanjar({ id, estado: nuevo, de, resultado, now = Date.now() }) {
    const e = await unaExpedicion(sql, id);
    if (!e || !de.includes(e.estado)) fail(nuevo === "cumplida" ? "Ese encargo no está en marcha." : "Ese encargo ya terminó.", 409);
    if (nuevo === "cumplida") cumplida(e, now); else anunciar(e, now, "Encargo retirado", "«" + e.titulo + "» ya no hace falta.", e.estado === "en_curso");
    if (!(await sql("UPDATE expediciones SET estado=?,acabo=?,resultado=?,datos=?,rev=rev+1 WHERE id=? AND estado=? AND rev=?", nuevo, now, resultado, datosDe(e), id, e.estado, e.rev).run()).meta.changes) fail("Ese encargo cambió. Vuelve a intentarlo.", 409);
    await avisar(sql, e.place, now).run();
    return e.place;
  }
  const retirar = ({ id, now }) => zanjar({ id, now, estado: "retirada", de: ["ofrecida", "en_curso"], resultado: "lo retiró el DM" });
  const cumplir = ({ id, now }) => zanjar({ id, now, estado: "cumplida", de: ["en_curso"], resultado: "lo dio por bueno el DM" });
  async function renovar({ place, now = Date.now() }) {
    const { m } = await conTablon(place);
    await sql("UPDATE expediciones SET estado='caducada',acabo=?,resultado='renovado por el DM' WHERE place=? AND estado='ofrecida' AND origen='sistema'", now, m.place).run();
    await reponer(m, now);
    await avisar(sql, m.place, now).run();
    return m.place;
  }
  async function configurar({ seat, plantilla, cambios, editado }) {
    const def = plantillas.defs.get(plantilla) || fail("Esa plantilla no existe.", 404), antes = await sql("SELECT updated FROM content WHERE type='expedicion' AND key=?", plantilla).first();
    if (editado !== undefined && (antes?.updated ?? 0) !== editado) fail("Otro DM cambió esto mientras lo editabas. Vuelve a abrirlo.", 409);
    if (cambios === null) return void await sql("DELETE FROM content WHERE type='expedicion' AND key=?", plantilla).run();
    let limpio;
    try { limpio = ajuste(def, cambios && typeof cambios === "object" ? cambios : {}); } catch (error) { fail(error.message); }
    if (limpio.premio?.objeto !== undefined && !(await catalogo()).lore.items.has(limpio.premio.objeto)) fail("El objeto de la paga no está en el catálogo.");
    await sql("INSERT INTO content(type,key,data,updated,by) VALUES('expedicion',?,?,?,?) ON CONFLICT(type,key) DO UPDATE SET data=excluded.data,updated=excluded.updated,by=excluded.by", plantilla, JSON.stringify(limpio), Math.max(Date.now(), (antes?.updated ?? 0) + 1), seat).run();
  }
  return { cfg, encendido, latido, leer, aceptar, abandonar, cobrar, hablar, tocar, estado, crear, retirar, cumplir, renovar, configurar };
}

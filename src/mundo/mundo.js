// El mundo vivo de una mesa: junta definiciones, director y sucesos con la base de datos y los mapas.
// server.js llama a latido() con el mismo reloj que mueve a las Virutas. Cada latido cierra lo vencido y piensa solo
// en unos pocos jugadores: los que llevan más tiempo sin que el director los mire.
import crypto from "node:crypto";
import { readFicha } from "../companeros.js";
import { effective } from "../content.js";
import { lineOfSight, radioVision, readMap } from "../maps.js";
import { imageUrl } from "../npcs.js";
import { current, upgradeSheet, vigentes as estadosVigentes } from "../rules.js";
import { ajuste, AJUSTES, FASES, leerDefiniciones, peligroDe, vigentes } from "./definiciones.js";
import { pulso, ritmoNuevo, vivir } from "./director.js";
import { ambienteEn, campamentoA, enZona, lejos, sectorDe, SECTORES } from "./lugar.js";
import { EFECTOS } from "./efectos.js";
import { bandadasDe } from "../ecologia.js";
import { capaExpediciones } from "../expediciones/vista.js";
import { alLado, avisar, cerrar, cruzar, decidir, empezar, guardarDatos, incompatibles, pausar, preparar, reanudar, sumar } from "./sucesos.js";
import { activosTodos, existePara, paraDM, penumbra } from "./vista.js";

const POR_LATIDO = 5;            // jugadores que piensa el director en cada latido
const EN_LINEA = 45e3;           // igual que la lista de conectados de la mesa
const ABANDONO = 12 * 3600e3;    // un suceso en pausa más tiempo se cancela
const CERCA = 12;
const CHARLA = 90e3, DESPEDIDA = 60e3; // lo que se queda quien está de visita mientras le hablan, y cuando ya no tiene nada pendiente
// Historial: lo terminado y lo vivido se guarda 30 días (el enfriamiento de lugar más largo es de 7). Lo vivido más viejo
// queda resumido en mundo_vividos_cuenta (veces y última), así «máximo» y la novedad siguen contando igual.
// Nunca se borra lo activo ni lo que un encargo en curso aún puede contar. Se poda como mucho una vez por hora.
export const GUARDA = 30 * 864e5;
const PODA = 3600e3;
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const marcas = (n) => Array(n).fill("?").join(",");

export function mundoVivo({ DB, file, base, baseLoot, encendido = true }) {
  const definiciones = leerDefiniciones(file), sql = (q, ...a) => DB.prepare(q).bind(...a);
  const cfg = definiciones.ritmo;
  let semillaFija, podado = 0;

  const catalogo = () => effective(DB, base(), baseLoot());
  const defsDe = async () => vigentes(definiciones, await catalogo());
  async function semilla() {
    if (semillaFija !== undefined) return semillaFija;
    await sql("INSERT OR IGNORE INTO meta(key,value) VALUES('mundo_semilla',?)", String(1 + crypto.randomInt(999999))).run();
    return semillaFija = Number((await sql("SELECT value FROM meta WHERE key='mundo_semilla'").first()).value);
  }
  const enPausa = async () => new Set((await sql("SELECT key FROM meta WHERE key LIKE 'mundo_pausa:%'").all()).results.map((r) => Number(r.key.slice(12))));
  const presentesDe = async (conectados, now) => {
    const s = new Set((await sql("SELECT seat FROM seats WHERE seat<=18 AND seen>?", now - EN_LINEA).all()).results.map((r) => r.seat));
    for (const p of conectados) if (p >= 1 && p <= 18) s.add(p);
    return s;
  };
  const fichasDe = async (seats) => (seats.length ? (await sql("SELECT player,sheet FROM character_events e WHERE player IN (" + marcas(seats.length) + ") AND rev=(SELECT max(rev) FROM character_events WHERE player=e.player)", ...seats).all()).results : []);
  const ritmosDe = async (seats) => new Map((seats.length ? (await sql("SELECT jugador,datos FROM mundo_ritmo WHERE jugador IN (" + marcas(seats.length) + ")", ...seats).all()).results : []).map((r) => [r.jugador, JSON.parse(r.datos)]));
  const guardarRitmo = (p, r) => sql("INSERT INTO mundo_ritmo(jugador,datos,visto) VALUES(?,?,?) ON CONFLICT(jugador) DO UPDATE SET datos=excluded.datos,visto=excluded.visto", p, JSON.stringify(r), r.visto);

  async function historialDe(p, place, now) {
    const h = (await sql("SELECT evento,sum(veces) veces,max(ultimo) ultimo FROM (SELECT evento,count(*) veces,max(visto) ultimo FROM mundo_vividos WHERE jugador=? GROUP BY evento UNION ALL SELECT evento,veces,ultimo FROM mundo_vividos_cuenta WHERE jugador=?) GROUP BY evento", p, p).all()).results;
    const m = (await sql("SELECT marca FROM mundo_marcas WHERE jugador=?", p).all()).results;
    const l = (await sql("SELECT evento,sector,max(empezo) t FROM mundo_eventos WHERE place=? AND empezo>? AND estado<>'cancelado' GROUP BY evento,sector", place, now - 7 * 864e5).all()).results;
    const lugar = new Map();
    for (const x of l) { lugar.set(x.evento + "@" + x.sector, x.t); lugar.set(x.evento + "@", Math.max(x.t, lugar.get(x.evento + "@") || 0)); }
    return { jugador: new Map(h.map((x) => [x.evento, x])), marcas: new Set(m.map((x) => x.marca)), lugar };
  }
  // Pelea actual o última de cada jugador, en una sola consulta.
  async function peleasDe(now) {
    const rows = (await sql("SELECT s.value seat,f.place,f.status,f.updated FROM fights f,json_each(f.state,'$.seats') s WHERE f.status IN ('combat','loot') OR f.updated>?", now - 3600e3).all()).results;
    const por = new Map(), niveles = new Set();
    for (const r of rows) {
      const x = por.get(r.seat) || { ahora: false, ultima: 0 }, viva = ["combat", "loot"].includes(r.status);
      if (viva && r.place) niveles.add(r.place);
      por.set(r.seat, { ahora: x.ahora || viva, ultima: Math.max(x.ultima, r.updated) });
    }
    return { por, niveles };
  }
  function contexto(m, t, sheet, pelea, presentes, lore) {
    const s = upgradeSheet(sheet, lore, 0), d = current(s, lore), sector = sectorDe(m, t);
    return {
      jugador: t.seat, place: m.place, code: m.code, x: t.x, y: t.y, sector, peligro: peligroDe(definiciones, m.code, sector), campamento: campamentoA(m, t),
      salud: s.cur.pv / Math.max(1, d.PV), energia: s.cur.pe / Math.max(1, d.PE), muerto: !!s.dead, creando: !!s.creacion, tutorial: !s.creacion && s.tutorialListo !== false,
      estados: estadosVigentes(s.st).map((x) => x.nombre), enPelea: !!pelea.por.get(t.seat)?.ahora, ultimaPelea: pelea.por.get(t.seat)?.ultima || 0, peleaEnNivel: pelea.niveles.has(m.place),
      cerca: m.tokens.filter((o) => o.kind === "player" && o.seat !== t.seat && presentes.has(o.seat) && lejos(o, t) <= CERCA).length,
      enemigos: m.tokens.filter((o) => o.kind === "enemy" && !o.bandada && lejos(o, t) <= CERCA).length,
      ambiente: ambienteEn(m, t, (i) => penumbra(m, { seat: t.seat, x: i % m.cols, y: Math.floor(i / m.cols) }).apagada)
    };
  }

  // Cierra lo vencido y atiende a quien se fue o volvió. Solo escribe si algo cambia.
  async function cuidar(activos, presentes, now, tocados) {
    let lugares;
    const alguienEn = async (place) => {
      lugares ||= new Map((presentes.size ? (await sql("SELECT player,json_extract(sheet,'$.place') place FROM character_events e WHERE player IN (" + marcas(presentes.size) + ") AND rev=(SELECT max(rev) FROM character_events WHERE player=e.player)", ...presentes).all()).results : []).map((r) => [r.player, r.place]));
      return [...lugares.values()].includes(place);
    };
    const quedan = [];
    for (const s of activos) {
      const hay = s.alcance === "personal" ? presentes.has(s.jugador) : await alguienEn(s.place);
      let fin = "";
      if (s.pausa !== null) {
        if (hay) { await reanudar(DB, sql, s, now); tocados.add(s.place); }
        else if (now - s.desde > ABANDONO) fin = "abandonado";
      } else if (!hay && s.al_desconectar === "terminar") fin = "desconectado";
      else if (!hay && s.al_desconectar === "pausar") { await pausar(DB, sql, s, now); }
      if (!fin && s.termina !== null && s.termina <= now) fin = "tiempo";
      if (!fin) quedan.push(s);
      else { await cerrar(DB, sql, s, { now, resultado: fin, cancelado: fin === "abandonado" }); tocados.add(s.place); }
    }
    return quedan;
  }

  // Un paso de lo que se mueve. Al llegar al final de su ruta, el suceso termina.
  async function avanzar(activos, now, mapaDe, tocados) {
    for (const s of activos) {
      const d = s.pausa === null && s.efectos.find((e) => EFECTOS[e.tipo].andar);
      if (!d) continue;
      const m = await mapaDe(s.place);
      if (!m || m.locked) continue;
      const paso = EFECTOS[d.tipo].andar(d, m);
      if (paso === "fin") await cerrar(DB, sql, s, { now, resultado: "llegó" });
      else await DB.batch([guardarDatos(sql, s), ...(paso === "anda" ? [avisar(sql, s.place, now)] : [])]);
      if (paso !== "espera") tocados.add(s.place);
    }
    return activos.filter((s) => s.estado === "activo");
  }

  // A qué NPC de «Relaciones» se puede encontrar en un acontecimiento con «visita». Nadie está en dos sitios a la vez:
  // no cuenta quien cayó, acompaña a alguien, está puesto en un mapa o ya anda de visita.
  async function visitantes(def, activos, now) {
    const gente = new Map();
    for (const { npc } of def.efectos.filter((e) => e.tipo === "visita")) {
      const n = await sql("SELECT * FROM npcs WHERE name=? COLLATE NOCASE", npc).first();
      if (!n || readFicha(n).caido || activos.some((s) => s.efectos.some((d) => d.tipo === "visita" && d.npc === n.id))) continue;
      if (await sql("SELECT 1 FROM npc_companions WHERE npc=? AND (hasta IS NULL OR hasta>?)", n.id, now).first()) continue;
      if (await sql("SELECT 1 FROM maps m,json_each(m.tokens) t WHERE json_extract(t.value,'$.npc')=?", n.id).first()) continue;
      gente.set(npc, { id: n.id, name: n.name, img: imageUrl(n) });
    }
    return gente;
  }
  // Con quién más se puede tratar en un nivel: los NPC puestos en el mapa, el tablón y lo que piden los encargos.
  const otrosEn = (m) => [...m.tokens.filter((t) => t.kind === "npc"), ...(capaExpediciones(m, { dm: true, tablon: {} })?.tokens || [])];
  // «a» ve a «b»: le alcanza la luz y no hay pared en medio.
  const seVen = (m) => (a, b) => lejos(a, b) <= radioVision(m, a) && lineOfSight(m, a.x, a.y, b.x, b.y);
  // Alguien le habló a quien está de visita: no se va a media charla. Cuando nadie de los que están tiene ya nada
  // pendiente con él (lo que el acontecimiento «evita»), se despide enseguida.
  async function atender({ id, seat, now = Date.now() }) {
    const s = (await activosTodos(sql)).find((x) => x.id === id);
    if (!s || s.pausa !== null) return;
    const evita = (await defsDe()).get(s.evento)?.condiciones.evita || [];
    const listos = new Set(evita.length ? (await sql("SELECT DISTINCT jugador FROM mundo_marcas WHERE marca IN (" + marcas(evita.length) + ")", ...evita).all()).results.map((r) => r.jugador) : []);
    const termina = [...s.jugadores, seat].every((p) => listos.has(p)) ? now + DESPEDIDA : Math.max(s.termina, now + CHARLA);
    if (termina !== s.termina) await guardarDatos(sql, { ...s, termina }).run();
  }

  async function arrancar(def, { m, centro, jugador, presentes, causa, now, turno, activos, veces, sirve = () => true }) {
    const listo = preparar(def, { m, centro, jugador, presentes, now, semilla: await semilla(), turno, veces, gente: await visitantes(def, activos, now), ve: seVen(m), otros: otrosEn(m) });
    const s = listo && sirve(listo) && await empezar(DB, sql, listo, { causa, now });
    if (s) { activos.push(s); m.sucesos = [...(m.sucesos || []), s]; }
    return s;
  }

  // Borra lo viejo del historial (ver GUARDA). Devuelve cuántas filas quitó de cada tabla.
  async function podar(now = Date.now()) {
    const { desde } = await sql("SELECT min(aceptada) desde FROM expediciones WHERE estado='en_curso' AND aceptada IS NOT NULL").first();
    const corte = Math.min(now - GUARDA, desde ?? Infinity);
    const [, vividos, eventos] = await DB.batch([
      sql("INSERT INTO mundo_vividos_cuenta(jugador,evento,veces,ultimo) SELECT jugador,evento,count(*),max(visto) FROM mundo_vividos WHERE visto<? GROUP BY jugador,evento ON CONFLICT(jugador,evento) DO UPDATE SET veces=veces+excluded.veces,ultimo=max(ultimo,excluded.ultimo)", corte),
      sql("DELETE FROM mundo_vividos WHERE visto<?", corte),
      sql("DELETE FROM mundo_eventos WHERE estado<>'activo' AND acabo<?", corte)
    ]);
    podado = now;
    return { vividos: vividos.meta.changes, eventos: eventos.meta.changes };
  }

  async function latido({ now = Date.now(), conectados = [], presentes: fijos, mapas = new Map() } = {}) {
    if (!encendido) return [];
    if (now - podado >= PODA) await podar(now);
    const tocados = new Set(), presentes = fijos ? new Set(fijos) : await presentesDe(conectados, now);
    let activos = await cuidar(await activosTodos(sql), presentes, now, tocados);
    if (!presentes.size) return [...tocados];
    const mapaDe = async (place) => { if (!mapas.has(place)) mapas.set(place, await readMap(sql, place)); return mapas.get(place); };
    activos = await avanzar(activos, now, mapaDe, tocados);
    const ritmos = await ritmosDe([...presentes]);
    const turno = [...presentes].map((p) => [p, ritmos.get(p)?.visto ?? 0]).filter(([, v]) => now - v >= cfg.pulso_s * 1000).sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, POR_LATIDO).map(([p]) => p);
    if (!turno.length) return [...tocados];

    const entry = await catalogo(), defs = vigentes(definiciones, entry), raiz = await semilla(), quietos = await enPausa(), pelea = await peleasDe(now);
    const fichas = new Map((await fichasDe(turno)).map((r) => [r.player, JSON.parse(r.sheet)]));
    for (const p of turno) {
      const hoja = fichas.get(p), place = hoja?.place;
      let nuevo = ritmos.get(p) || ritmoNuevo(now, raiz, p, cfg);
      const m = place && await mapaDe(place), t = m?.tokens.find((k) => k.kind === "player" && k.seat === p);
      // Un suceso personal no sigue a su dueño a otro nivel.
      for (const s of activos.filter((s) => s.alcance === "personal" && s.jugador === p && s.place !== place)) { await cerrar(DB, sql, s, { now, resultado: "otro nivel" }); tocados.add(s.place); }
      activos = activos.filter((s) => s.estado === "activo");
      // Mapa bloqueado, visión manual o dirección en pausa: manda el DM y el mundo no empieza nada.
      if (!t || m.locked || !m.vision || quietos.has(place)) { await guardarRitmo(p, { ...nuevo, visto: now, ultimo: Math.max(nuevo.ultimo, now - 30e3) }).run(); continue; }
      const ctx = contexto(m, t, hoja, pelea, presentes, entry.lore);
      for (const s of activos.filter((s) => s.place === place && s.pausa === null)) {
        if (s.alcance !== "personal" && !s.jugadores.includes(p) && enZona(s.zona, t)) { await sumar(DB, sql, s, p, now); nuevo = vivir(nuevo, { id: s.evento, intensidad: s.intensidad, tension: s.tension }, now); }
        const mio = s.alcance === "personal" ? s.jugador === p : false;
        if (mio && (s.termina_si.includes("campamento") && ctx.campamento === 0 || s.termina_si.includes("salir_zona") && !enZona(s.zona, t) || ctx.muerto)) { await cerrar(DB, sql, s, { now, resultado: ctx.muerto ? "caído" : "se alejó" }); tocados.add(place); }
      }
      activos = activos.filter((s) => s.estado === "activo");
      const aqui = activos.filter((s) => s.place === place), historial = await historialDe(p, place, now);
      let { ritmo, salen } = pulso({ ritmo: nuevo, ctx, cfg, defs, historial, activos: aqui, now, semilla: raiz });
      // Uno compartido alcanza a quien esté cerca. Si a alguien le acaba de pasar otra cosa, se deja para más tarde.
      const sirve = (s) => s.jugadores.every((o) => o === p || now - (ritmos.get(o)?.ultimo ?? 0) >= cfg.respiro_s * 1000);
      for (const def of salen) {
        const s = await arrancar(def, { m, centro: t, jugador: p, presentes, causa: "director", now, turno: ritmo.n, activos, veces: historial.jugador.get(def.id)?.veces || 0, sirve });
        if (!s) continue; // no cabía aquí o no tocaba: se prueba con el siguiente
        tocados.add(place);
        ritmo = vivir(ritmo, def, now);
        for (const otro of s.jugadores) if (otro !== p) {
          const r = ritmos.get(otro) || ritmoNuevo(now, raiz, otro, cfg);
          ritmos.set(otro, vivir(r, def, now));
          await guardarRitmo(otro, ritmos.get(otro)).run();
        }
        break;
      }
      ritmos.set(p, ritmo);
      await guardarRitmo(p, ritmo).run();
    }
    return [...tocados];
  }

  // ---------- dirección ----------
  async function estado({ group, place, now = Date.now() }) {
    const defs = await defsDe(), activos = await activosTodos(sql), ritmos = await ritmosDe(group), quietos = await enPausa();
    const vividos = (await sql("SELECT e.id,e.evento,e.place,e.sector,e.alcance,e.jugador,e.causa,e.estado,e.empezo,e.acabo,e.resultado FROM mundo_eventos e WHERE e.estado<>'activo' ORDER BY e.id DESC LIMIT 40").all()).results;
    return {
      ahora: now, encendido, semilla: await semilla(), pausas: [...quietos], fases: FASES, sectores: SECTORES,
      jugadores: group.map((p) => { const r = ritmos.get(p); return { jugador: p, ...(r ? { fase: r.fase, tension: Math.round(r.tension), explorado_s: Math.round(r.explorado / 1000), ultimo: r.ultimo, hasta: r.hasta, visto: r.visto } : { fase: null }) }; }),
      // Las bandadas de Virutas del nivel que se mira: qué hacen y qué recuerdan de los jugadores de este DM.
      bandadas: place ? await bandadasDe(sql, place, group, now) : undefined,
      activos: activos.filter((s) => !place || s.place === place).map(paraDM), historial: vividos,
      eventos: [...defs.values()].map((d) => ({ id: d.id, nombre: d.nombre, nota: d.nota, tipo: d.tipo, alcance: d.alcance, intensidad: d.intensidad, condiciones: d.condiciones, ...Object.fromEntries(AJUSTES.map((k) => [k, d[k]])), editado: d.editado || 0 }))
    };
  }
  async function lanzar({ group, b, now = Date.now() }) {
    const def = (await defsDe()).get(b.evento) || fail("Ese acontecimiento no existe.", 404);
    let place = b.place, jugador = null;
    if (def.alcance === "personal" || b.jugador !== undefined) {
      if (!group.includes(b.jugador)) fail("Elige a un jugador de tu grupo.", 403);
      jugador = b.jugador;
      place = JSON.parse((await fichasDe([jugador]))[0]?.sheet || "{}").place;
    }
    const m = Number.isSafeInteger(place) ? await readMap(sql, place) : null;
    if (!m) fail("Elige un nivel con mapa.", 404);
    const t = jugador && m.tokens.find((k) => k.kind === "player" && k.seat === jugador);
    if (jugador && !t) fail("Ese jugador no está en el mapa.", 409);
    const centro = t || (Number.isInteger(b.x) && Number.isInteger(b.y) && b.x >= 0 && b.y >= 0 && b.x < m.cols && b.y < m.rows ? { x: b.x, y: b.y } : fail("Elige una casilla del mapa."));
    const activos = await activosTodos(sql), donde = { jugador, sector: sectorDe(m, centro), place: m.place };
    const presentes = new Set(m.tokens.filter((k) => k.kind === "player").map((k) => k.seat));
    const chocan = incompatibles(def, activos, donde);
    // Se comprueba que cabe antes de cancelar nada.
    const turno = "dm" + now;
    const quedan = activos.filter((s) => !chocan.includes(s)), gente = await visitantes(def, quedan, now);
    const falta = def.efectos.find((e) => e.tipo === "visita" && !gente.has(e.npc));
    if (falta) fail(falta.npc + " no puede aparecer: ya está en un mapa, acompaña a alguien, está fuera de combate o no existe en Relaciones.", 409);
    if (!preparar(def, { m, centro, jugador, presentes, now, semilla: await semilla(), turno, gente, ve: seVen(m), otros: otrosEn(m) })) fail("Ese acontecimiento no cabe ahí. Prueba en otra casilla.", 409);
    for (const s of chocan) await cerrar(DB, sql, s, { now, resultado: "lo sustituye " + def.id, cancelado: true });
    const s = await arrancar(def, { m, centro, jugador, presentes, causa: "dm", now, turno, activos: quedan }) || fail("Ese acontecimiento ya está en marcha ahí.", 409);
    const raiz = await semilla(), ritmos = await ritmosDe(s.jugadores);
    for (const p of s.jugadores) await guardarRitmo(p, vivir(ritmos.get(p) || ritmoNuevo(now, raiz, p, cfg), def, now)).run();
    return { suceso: paraDM(s), cancelados: chocan.map((x) => x.id) };
  }
  async function cancelar({ id, now = Date.now() }) {
    const s = (await activosTodos(sql)).find((x) => x.id === id) || fail("Ese acontecimiento ya terminó.", 409);
    if (!await cerrar(DB, sql, s, { now, resultado: "cancelado por el DM", cancelado: true })) fail("Ese acontecimiento ya terminó.", 409);
    return s.place;
  }
  async function pausa({ place, pausa: si }) {
    if (!Number.isSafeInteger(place) || !(await sql("SELECT 1 FROM places WHERE id=?", place).first())) fail("Ese nivel no existe.", 404);
    await (si ? sql("INSERT OR REPLACE INTO meta(key,value) VALUES(?,'1')", "mundo_pausa:" + place) : sql("DELETE FROM meta WHERE key=?", "mundo_pausa:" + place)).run();
  }
  async function configurar({ seat, evento, cambios, editado }) {
    const def = definiciones.defs.get(evento) || fail("Ese acontecimiento no existe.", 404), antes = await sql("SELECT updated FROM content WHERE type='evento' AND key=?", evento).first();
    if (editado !== undefined && (antes?.updated ?? 0) !== editado) fail("Otro DM cambió esto mientras lo editabas. Vuelve a abrirlo.", 409);
    if (cambios === null) return void await sql("DELETE FROM content WHERE type='evento' AND key=?", evento).run();
    let limpio;
    try { limpio = ajuste(def, cambios && typeof cambios === "object" ? cambios : {}); } catch (error) { fail(error.message); }
    await sql("INSERT INTO content(type,key,data,updated,by) VALUES('evento',?,?,?,?) ON CONFLICT(type,key) DO UPDATE SET data=excluded.data,updated=excluded.updated,by=excluded.by", evento, JSON.stringify(limpio), Math.max(Date.now(), (antes?.updated ?? 0) + 1), seat).run();
  }
  async function sembrar(valor) {
    if (!Number.isInteger(valor) || valor < 1 || valor > 999999) fail("Usa una semilla del 1 al 999999.");
    await sql("INSERT OR REPLACE INTO meta(key,value) VALUES('mundo_semilla',?)", String(valor)).run();
    semillaFija = valor;
  }
  // El jugador elige qué hacer ante un objeto del mundo. Todo lo demás lo decide el servidor.
  async function suceso(seat, place, id) {
    const m = await readMap(sql, place) || fail("No estás en ese nivel.", 403);
    if (m.locked) fail("El DM bloqueó el mapa por ahora.");
    return { m, s: m.sucesos?.find((x) => x.id === id && existePara(x, seat)) };
  }
  async function interactuar({ seat, email, id, opcion, place, lore, readSheet, writeSheet, d20, now }) {
    return decidir({ DB, sql, seat, email, ...await suceso(seat, place, id), opcion, lore, readSheet, writeSheet, d20, now });
  }
  // Lo que se puede hablar con quien pasa: su saludo y las opciones que a ese jugador le quedan.
  async function mirar({ seat, id, place }) {
    const { m, s } = await suceso(seat, place, id), f = alLado(m, s, seat);
    return { id: s.id, nombre: f.nombre, npc: f.npc, titulo: s.titulo, saludo: s.saludo || s.texto, opciones: (s.opciones || []).filter((o) => o.libre || !s.decidieron.includes(seat)) };
  }
  return { presentes: presentesDe, latido, podar, estado, lanzar, cancelar, pausa, configurar, sembrar, interactuar, mirar, atender, cruzar: (seat, id) => cruzar(sql, seat, id, Date.now()), semilla, definiciones };
}

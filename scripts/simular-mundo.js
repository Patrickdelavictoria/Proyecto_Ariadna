// Simula sesiones del mundo vivo con la mesa de verdad (createApp, SQLite en memoria y el Lobby de 300 × 300) y el
// reloj acelerado. Los personajes pasean solos y de vez en cuando vuelven al campamento, se quedan quietos o se van.
// Si ven algo que examinar, a menudo se acercan y eligen una opción al azar. Las Virutas también andan. De vez en cuando
// van al tablón, aceptan un encargo, lo hacen andando y vuelven a cobrarlo (dos veces, por si acaso).
// Uso: npm run mundo -- [horas] [semilla] [jugadores…]     Ejemplo: npm run mundo -- 4 1701 1 5 10 20
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/d1.js";
import { tratables } from "../src/mundo/efectos.js";
import { alcanzables, lejos } from "../src/mundo/lugar.js";
import { activosTodos, existePara } from "../src/mundo/vista.js";
import { azar, elegir } from "../src/mundo/azar.js";
import { idFicha, OBJETIVOS, pendientes, region } from "../src/expediciones/objetivos.js";
import { dentroDe, expedicionesDe, tablonEn } from "../src/expediciones/vista.js";
import { newSheet } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test", LOBBY = 1;

export async function mesaViva({ jugadores = 1, dms = 1, semilla = 1701, eventosFile, expedicionesFile, env = {}, dbFile = ":memory:", notify, ampliar = true, uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-mundo-")) } = {}) {
  // Con otros acontecimientos, los encargos de serie pedirían algunos que no existen: el tablón empieza vacío.
  if (eventosFile && !expedicionesFile) fs.writeFileSync(expedicionesFile = path.join(uploadsDir, "expediciones.json"), JSON.stringify({ tablon: { ofertas: 0 }, plantillas: [] }));
  const DB = openDatabase(dbFile, fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com", ARIADNA_ENABLE_AI: "0", ...env }, assetsDir: path.join(root, "public"), uploadsDir, notify, ...(eventosFile ? { eventosFile } : {}), ...(expedicionesFile ? { expedicionesFile } : {}) });
  const sql = (q, ...a) => DB.prepare(q).bind(...a), galletas = new Map();
  const cookie = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await sql("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)", email, id).run();
    await sql("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)", crypto.createHash("sha256").update(token).digest("base64url"), id, email, Date.now() + 864e5).run();
    return "__Host-mesa=" + token;
  };
  const api = async (seat, body) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: galletas.get(seat) }, body: JSON.stringify(body) }));
    return { status: res.status, data: await res.json() };
  };
  const nueva = !(await sql("SELECT 1 FROM seats LIMIT 1").first());
  for (let n = 0; n < dms; n++) {
    const seat = 19 + n, email = n ? "discord:9" + n : "admin@example.com";
    if (nueva) await sql("INSERT INTO seats(seat,email) VALUES(?,?)", seat, email).run();
    galletas.set(seat, await cookie(email, "9" + n));
  }
  for (let p = 1; p <= jugadores; p++) {
    if (nueva) {
      await sql("INSERT INTO seats(seat,email) VALUES(?,?)", p, "discord:" + p).run();
      await sql("INSERT OR REPLACE INTO directors(player,director,rev,reason) VALUES(?,19,1,'prueba')", p).run();
      await sql("INSERT INTO character_events(player,rev,sheet,message,actor,created) VALUES(?,1,?,'prueba',19,?)", p, JSON.stringify({ ...newSheet(), creacion: undefined, name: "Prueba " + p, place: LOBBY }), Date.now()).run();
    }
    galletas.set(p, await cookie("discord:" + p, String(p)));
  }
  if (nueva && dms) {
    await api(19, { kind: "state", mapPlace: LOBBY });
    if (ampliar) for (const op of ["sectores", "campamento"]) {
      const { rev } = await sql("SELECT rev FROM maps WHERE place=1").first();
      const r = await api(19, { kind: "map", place: LOBBY, op, rev });
      if (r.status !== 200) throw Error(op + ": " + r.data.error);
    }
    await api(19, { kind: "mundo", op: "semilla", valor: semilla });
  }
  const mapa = async (place = LOBBY) => { const r = await sql("SELECT * FROM maps WHERE place=?", place).first(); return { ...r, code: "0", tokens: JSON.parse(r.tokens) }; };
  // Coloca fichas de jugadores sin pasar por el movimiento, y descubre lo que las rodea.
  const colocar = async (sitios, place = LOBBY) => {
    const m = await mapa(place), fog = [...m.fog];
    for (const [seat, [x, y]] of Object.entries(sitios)) {
      Object.assign(m.tokens.find((t) => t.seat === +seat), { x, y });
      for (let j = y - 9; j <= y + 9; j++) for (let i = x - 9; i <= x + 9; i++) if (i >= 0 && j >= 0 && i < m.cols && j < m.rows) fog[j * m.cols + i] = "1";
    }
    await sql("UPDATE maps SET tokens=?,fog=?,rev=rev+1 WHERE place=?", JSON.stringify(m.tokens), fog.join(""), place).run();
  };
  // Lo que /live entrega a esa plaza si ya tiene el plano «shape».
  const envivo = async (seat, shape = "", place = LOBBY) => ({ type: "map", seat, map: await app.liveMap(new Request(origin + "/live", { headers: { Cookie: galletas.get(seat) } }), { seat, place, shape }) });
  return { DB, app, sql, api, envivo, mapa, colocar, cerrar: () => DB.close() };
}

// Lo que hace cada jugador con los encargos. mover() devuelve a quiénes mandó a algún sitio: esos no pasean.
function mandados(mesa, rnd, cuenta) {
  const mapas = new Map(), sitios = new Map(), yendo = new Set(); // mapas: pasos hasta cada meta, para bajar por ellos
  const bajar = (m, t, meta) => {
    const k = meta.x + "," + meta.y;
    if (!mapas.has(k)) { if (mapas.size > 60) mapas.delete(mapas.keys().next().value); mapas.set(k, region(m, meta).d); }
    const d = mapas.get(k);
    for (let n = 0; n < 6 && lejos(t, meta) > 1; n++) {
      const c = alcanzables({ ...m, tokens: [] }, t, 1).slice(1).sort((a, b) => d[a.y * m.cols + a.x] - d[b.y * m.cols + b.x])[0];
      if (!c || d[c.y * m.cols + c.x] >= d[t.y * m.cols + t.x]) return false;
      Object.assign(t, { x: c.x, y: c.y });
    }
    return true;
  };
  const pedir = async (p, op, mas) => { const r = await mesa.api(p, { kind: "expedicion", op, ...mas }); cuenta[r.status === 200 ? op : "rechazadas"] = (cuenta[r.status === 200 ? op : "rechazadas"] || 0) + 1; return r; };
  return {
    // Mueve las fichas y apunta qué hará cada uno al llegar.
    async mover(m, activos, now) {
      const l = await expedicionesDe(mesa.sql, LOBBY, now), tablon = tablonEn({ ...m, spawn: { x: 150, y: 154 } }), ocupados = new Set();
      sitios.clear();
      for (const p of activos) {
        const t = m.tokens.find((k) => k.seat === p), mias = l.filter((e) => dentroDe(e, p)), debe = mias.find((e) => e.estado === "cumplida" && !e.gente.find((g) => g.jugador === p).premio);
        const mia = mias.find((e) => e.estado === "en_curso"), n = mia ? mia.objetivos.findIndex((o) => { const [a, b] = OBJETIVOS[o.tipo].cuenta(o); return a < b; }) : -1, o = mia?.objetivos[n];
        let meta = null, hacer = null;
        if (debe) { meta = tablon; hacer = () => [pedir(p, "cobrar", { id: debe.id }), pedir(p, "cobrar", { id: debe.id })]; }
        else if (o?.tipo === "observar") meta = m.tokens.filter((v) => v.bandada && v.animo !== "huye").sort((a, b) => lejos(a, t) - lejos(b, t))[0];
        else if (o?.tipo === "escoltar") meta = OBJETIVOS.escoltar.fichas(o, m)[0];
        else if (o && o.tipo !== "investigar") {
          const f = pendientes(o, m).sort((a, b) => lejos(a, t) - lejos(b, t))[0];
          meta = f;
          hacer = () => [f.kind === "object" ? pedir(p, "interactuar", { ficha: idFicha(mia.id, n, f.k) }) : mesa.api(p, { kind: "talk", op: "choose", token: idFicha(mia.id, n, f.k), node: idFicha(mia.id, n, f.k), i: 0, place: LOBBY })];
        } else if (!mia && (yendo.has(p) || rnd() < .02)) { yendo.add(p); meta = tablon; }
        if (!meta) continue;
        ocupados.add(p);
        if (!bajar(m, t, meta) || lejos(t, meta) > 1) continue;
        yendo.delete(p);
        sitios.set(p, hacer || (!mia && !debe ? async () => {
          const r = await mesa.api(p, { kind: "expedicion", op: "ver" }), hay = r.data.expedicion?.ofertas || [];
          if (!hay.length) return;
          const { id } = elegir(rnd, hay);
          if ((await pedir(p, "aceptar", { id })).status === 200) await mesa.sql("UPDATE expediciones SET aceptada=? WHERE id=?", now, id).run();
        } : null));
      }
      return ocupados;
    },
    async actuar(m) {
      for (const [p, hacer] of sitios) if (hacer) {
        const t = m.tokens.find((k) => k.seat === p);
        await mesa.colocar({ [p]: [t.x, t.y] });
        await Promise.all([await hacer()].flat());
      }
    }
  };
}

const caso = (lista, p) => [...lista].sort((a, b) => a - b)[Math.min(lista.length - 1, Math.floor(lista.length * p))] ?? 0;

export async function simular({ jugadores = 1, horas = 1, semilla = 1701, eventosFile, paso = 1400 } = {}) {
  const seats = Math.min(18, jugadores), dms = Math.max(1, jugadores - 18);
  const mesa = await mesaViva({ jugadores: seats, dms, semilla, eventosFile }), rnd = azar(semilla, "paseo", jugadores);
  const inicio = Date.now(), fin = inicio + horas * 3600e3, tiempos = [], paseos = [], vistas = [], fases = {}, animos = {}, andar = new Map(), fuera = new Map(), elegidas = {}, cuenta = {}, recados = mandados(mesa, rnd, cuenta);
  const dinero = async () => (await mesa.sql("SELECT sum(coalesce(json_extract(sheet,'$.dinero'),0)) n FROM character_events e WHERE rev=(SELECT max(rev) FROM character_events WHERE player=e.player)").first()).n, antes = await dinero();
  const m = await mesa.mapa(), huella = m.tiles + m.props;
  let tic = 0;
  for (let now = inicio; now < fin; now += paso, tic++) {
    // Cada 5 pasos del reloj (7 s) todos se mueven un poco, salvo quien descansa o se desconectó.
    if (tic % 5 === 0) {
      const estado = await mesa.mapa(), conEncargo = await recados.mover(estado, Array.from({ length: seats }, (_, i) => i + 1).filter((p) => (fuera.get(p) || 0) <= now), now);
      for (let p = 1; p <= seats; p++) {
        const t = estado.tokens.find((k) => k.seat === p), v = andar.get(p) || {};
        if (conEncargo.has(p)) continue;
        if (now >= (v.hasta || 0)) Object.assign(v, { modo: rnd() < .8 ? "andar" : rnd() < .5 ? "quieto" : "casa", hasta: now + (120 + rnd() * 600) * 1000 });
        if (rnd() < .002) fuera.set(p, now + rnd() * 600e3);
        andar.set(p, v);
        if (v.modo === "quieto" || (fuera.get(p) || 0) > now) continue;
        const sitios = alcanzables({ ...estado, tokens: [] }, t, 6).filter((c) => c.d >= 4);
        if (!sitios.length) continue;
        // Una deriva constante hace que se alejen de verdad. En «casa» vuelven hacia el centro.
        if (v.rumbo === undefined || rnd() < .06) v.rumbo = rnd() * Math.PI * 2;
        const a = v.modo === "casa" ? Math.atan2(150 - t.y, 150 - t.x) : v.rumbo;
        const c = sitios.sort((q, w) => (w.x - q.x) * Math.cos(a) + (w.y - q.y) * Math.sin(a))[Math.floor(rnd() * Math.min(4, sitios.length))];
        Object.assign(t, { x: c.x, y: c.y });
      }
      // Quien tiene a la vista algo que examinar se acerca, y prueba dos veces por si acaso.
      const curiosos = [];
      for (const s of tic ? await activosTodos(mesa.sql) : []) for (const f of tratables(s, estado).slice(0, 1)) for (let p = 1; p <= seats; p++) {
        const t = estado.tokens.find((k) => k.seat === p);
        if ((fuera.get(p) || 0) > now || !existePara(s, p) || s.decidieron.includes(p) || lejos(t, f) > 10 || rnd() < .6) continue;
        const sitio = alcanzables({ ...estado, tokens: [] }, f, 1).find((c) => c.d === 1);
        if (sitio) { Object.assign(t, { x: sitio.x, y: sitio.y }); curiosos.push([p, s.id, elegir(rnd, s.opciones).id]); }
      }
      await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify(estado.tokens)).run();
      await recados.actuar(estado);
      if (curiosos.length) await mesa.colocar(Object.fromEntries(curiosos.map(([p]) => { const t = estado.tokens.find((k) => k.seat === p); return [p, [t.x, t.y]]; })));
      for (const [p, id, opcion] of curiosos) for (let n = 0; n < 2; n++) {
        const r = await mesa.api(p, { kind: "mundo", op: "interactuar", id, opcion });
        const k = r.status === 200 ? opcion + (r.data.mundo.premio?.cobre ? " (premio)" : "") : "rechazadas";
        elegidas[k] = (elegidas[k] || 0) + 1;
      }
    }
    const presentes = Array.from({ length: seats }, (_, i) => i + 1).filter((p) => (fuera.get(p) || 0) <= now);
    const tv = performance.now();
    await mesa.app.wander(rnd, { now });
    paseos.push(performance.now() - tv);
    const t0 = performance.now();
    await mesa.app.latido({ now, presentes });
    tiempos.push(performance.now() - t0);
    // Lo que cuesta servir la mesa entera a cada persona, con lo que el mundo le añade.
    if (tic % 250 === 0) for (const p of [...Array.from({ length: seats }, (_, i) => i + 1), ...Array.from({ length: dms }, (_, i) => 19 + i)]) { const t1 = performance.now(); await mesa.api(p, { kind: "state", mapPlace: LOBBY }); vistas.push(performance.now() - t1); }
    if (tic % 50 === 0) for (const r of (await mesa.sql("SELECT datos FROM mundo_ritmo").all()).results) { const f = JSON.parse(r.datos).fase; fases[f] = (fases[f] || 0) + 1; }
    if (tic % 50 === 0) for (const r of (await mesa.sql("SELECT datos FROM mundo_bandadas").all()).results) { const { e } = JSON.parse(r.datos); animos[e] = (animos[e] || 0) + 1; }
  }
  const sucesos = (await mesa.sql("SELECT * FROM mundo_eventos ORDER BY id").all()).results;
  const vividos = (await mesa.sql("SELECT v.jugador,v.evento,e.empezo FROM mundo_vividos v JOIN mundo_eventos e ON e.id=v.suceso ORDER BY v.jugador,e.empezo").all()).results;
  const separacion = vividos.slice(1).flatMap((v, i) => (v.jugador === vividos[i].jugador ? [(v.empezo - vividos[i].empezo) / 1000] : []));
  const porTipo = {};
  for (const s of sucesos) porTipo[s.evento] = (porTipo[s.evento] || 0) + 1;
  const premios = (await mesa.sql("SELECT jugador,visto,premio FROM mundo_vividos WHERE premio IS NOT NULL").all()).results;
  const encargos = (await mesa.sql("SELECT estado,json_extract(datos,'$.tipo') tipo,plantilla,aceptada FROM expediciones ORDER BY id").all()).results, cobros = (await mesa.sql("SELECT expedicion,jugador,premio FROM expedicion_gente WHERE premio IS NOT NULL").all()).results;
  const contar = (l, k) => l.reduce((a, e) => ({ ...a, [e[k]]: (a[e[k]] || 0) + 1 }), {});
  const tratos = (await mesa.sql("SELECT confianza v FROM mundo_confianza").all()).results.map((r) => r.v), muestras = Object.values(animos).reduce((a, b) => a + b, 0) || 1;
  const despues = await mesa.mapa(), total = Object.values(fases).reduce((a, b) => a + b, 0) || 1;
  const out = {
    jugadores, horas, latidos: tiempos.length, sucesos: sucesos.length, porTipo, porJugadorHora: vividos.length / seats / horas,
    separacion_s: { minima: Math.round(caso(separacion, 0)), mediana: Math.round(caso(separacion, .5)), maxima: Math.round(caso(separacion, 1)) },
    fases: Object.fromEntries(Object.entries(fases).map(([k, v]) => [k, Math.round(v / total * 100)])),
    ms: { media: tiempos.reduce((a, b) => a + b, 0) / tiempos.length, p95: caso(tiempos, .95), maximo: caso(tiempos, 1), estado: vistas.reduce((a, b) => a + b, 0) / vistas.length },
    virutas: { estados: Object.fromEntries(Object.entries(animos).map(([k, v]) => [k, Math.round(v / muestras * 100)])), conocidos: tratos.length, minima: Math.min(0, ...tratos), maxima: Math.max(0, ...tratos), cuantas: despues.tokens.filter((t) => t.bandada).length },
    msVirutas: paseos.reduce((a, b) => a + b, 0) / paseos.length, elegidas, premios, ganado: await dinero() - antes,
    encargos: { estados: contar(encargos, "estado"), hechos: contar(encargos.filter((e) => ["cumplida", "pagada"].includes(e.estado)), "tipo"), fallidos: contar(encargos.filter((e) => e.estado === "fallida"), "tipo"), cobros: cobros.length, cobre: cobros.reduce((n, c) => n + Number(/(\d+) de cobre/.exec(c.premio)?.[1] || 0), 0), peticiones: cuenta },
    planoIntacto: despues.tiles + despues.props === huella, activos: sucesos.filter((s) => s.estado === "activo").length,
    secuencia: sucesos.map((s) => [s.evento, s.jugador, s.empezo - inicio])
  };
  mesa.cerrar();
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [horas = 2, semilla = 1701, ...n] = process.argv.slice(2).map(Number);
  for (const jugadores of n.length ? n : [1, 5, 10, 20]) {
    const t0 = performance.now(), r = await simular({ jugadores, horas, semilla });
    console.log(`\n${jugadores} ${jugadores > 18 ? "personas (18 jugadores y " + (jugadores - 18) + " DM)" : "jugador" + (jugadores > 1 ? "es" : "")} · ${horas} h de juego en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    console.log("  Acontecimientos:", r.sucesos, JSON.stringify(r.porTipo));
    console.log("  Por jugador y hora:", r.porJugadorHora.toFixed(1), "· segundos entre dos:", JSON.stringify(r.separacion_s));
    console.log("  Decisiones:", JSON.stringify(r.elegidas), "· cobre repartido:", r.ganado, "en", r.premios.length, "premios");
    console.log("  Encargos:", JSON.stringify(r.encargos));
    console.log("  Tiempo en cada fase (%):", JSON.stringify(r.fases));
    console.log("  Virutas:", r.virutas.cuantas, "· estados (%):", JSON.stringify(r.virutas.estados), "· tratos con jugadores:", r.virutas.conocidos, "de", r.virutas.minima, "a", r.virutas.maxima);
    console.log("  Coste de un latido (ms): media", r.ms.media.toFixed(2), "· p95", r.ms.p95.toFixed(2), "· máximo", r.ms.maximo.toFixed(1), "· paso de las Virutas:", r.msVirutas.toFixed(2), "· servir el estado a una persona:", r.ms.estado.toFixed(1), "· plano intacto:", r.planoIntacto);
  }
}

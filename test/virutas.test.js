// Ecología de las Virutas (src/ecologia.js y src/virutas.js) sobre la mesa de verdad y el Lobby de 300 × 300.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { azar } from "../src/mundo/azar.js";
import { alcanzables, lejos, pisable } from "../src/mundo/lugar.js";
import { ecoNueva, confianza, CONFIA, TERRITORIO } from "../src/ecologia.js";
import { wander } from "../src/maps.js";

const PASO = 1400, DIA = 864e5;
const plano = (cols, rows, tokens) => ({ cols, rows, code: "0", tiles: "a".repeat(cols * rows), props: ".".repeat(cols * rows), fog: "1".repeat(cols * rows), tokens });
const cinco = (x, y, id = "v") => [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0]].map(([a, b], n) => ({ id: id + n, kind: "enemy", creature: 21, bandada: id + 0, x: x + a, y: y + b }));
const esViruta = (t) => t.creature === 21;
const grupo = (m, id) => m.tokens.filter((t) => t.bandada === id);
const estado = async (mesa, id) => JSON.parse((await mesa.sql("SELECT datos FROM mundo_bandadas WHERE bandada=?", id).first())?.datos || "{}");
const poner = async (mesa, id, datos) => mesa.sql("UPDATE mundo_bandadas SET datos=? WHERE bandada=?", JSON.stringify({ ...await estado(mesa, id), ...datos }), id).run();
const trato = async (mesa, id, p) => (await mesa.sql("SELECT confianza v,motivo FROM mundo_confianza WHERE bandada=? AND jugador=?", id, p).first()) || { v: 0 };
// Lleva una bandada entera a un sitio, junta, y la deja deambulando con su zona ahí.
async function reunir(mesa, [x, y], n = 0) {
  const m = await mesa.mapa(), id = [...new Set(m.tokens.filter((t) => t.bandada).map((t) => t.bandada))][n], sitios = alcanzables({ ...m, tokens: [] }, { x, y }, 3);
  grupo(m, id).forEach((t, k) => Object.assign(t, { x: sitios[k].x, y: sitios[k].y }));
  await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify(m.tokens)).run();
  return id;
}
async function conBandada(opciones = {}) {
  const mesa = await mesaViva({ jugadores: 1, ...opciones }), rnd = azar(opciones.semilla || 9, "virutas"), sitio = await claro(mesa);
  await mesa.app.wander(rnd, { now: 0 });
  const id = await reunir(mesa, sitio);
  await mesa.sql("DELETE FROM mundo_bandadas").run();
  return { mesa, rnd, sitio, id };
}

test("Virutas · una hora de vida: cambian de estado, siguen siendo cinco, no pisan lo que no deben y no se van de su zona", async () => {
  const { mesa, rnd, sitio, id } = await conBandada(), vistos = new Set(), mapa0 = await mesa.mapa();
  await mesa.colocar({ 1: [sitio[0] + 4, sitio[1]] });
  let now = Date.now(), juntas = 0, maxima = 0, n = 0;
  for (; n < 2400; n++) {
    await mesa.app.wander(rnd, { now: now += PASO });
    const m = await mesa.mapa(), g = grupo(m, id), b = await estado(mesa, id);
    vistos.add(b.e);
    assert.equal(g.length, 5);
    assert.equal(new Set(m.tokens.map((t) => t.y * 300 + t.x)).size, m.tokens.length, "nadie comparte casilla");
    for (const t of g) assert.ok(pisable(m, t.x, t.y), "casilla prohibida en " + t.x + "," + t.y);
    if (g.every((t) => lejos(t, g[0]) <= 6)) juntas++;
    maxima = Math.max(maxima, lejos(g[0], b.casa));
  }
  assert.deepEqual([...vistos].filter((e) => !["huir"].includes(e)).sort().slice(0, 4), ["curiosear", "deambular", "descansar", "jugar"]);
  assert.ok(juntas / n > .85, "van juntas: " + juntas / n);
  assert.ok(maxima <= TERRITORIO * 2.5, "no se alejan sin fin: " + maxima);
  const m = await mesa.mapa();
  assert.equal(m.tiles + m.props, mapa0.tiles + mapa0.props);
  assert.equal(m.tokens.filter((t) => t.bandada).length, 45);
  mesa.cerrar();
});

test("Virutas · curiosidad: le dan vueltas a un objeto nuevo y al rato pierden el interés", () => {
  const m = plano(40, 40, [...cinco(10, 10), { id: "arch", kind: "object", container: "archivero", x: 16, y: 11 }]), rnd = azar(5, "objeto"), eco = ecoNueva(0);
  let cerca = 0, visitas = 0, antes = "", danzan = 0, lados = new Set();
  for (let n = 0; n < 700; n++) {
    eco.now += PASO;
    wander(m, esViruta, rnd, new Map(), eco);
    const b = eco.bandadas.get("v0");
    if (b.e === "curiosear" && antes !== "curiosear") { visitas++; assert.equal(b.foco.id, "arch"); }
    if (b.e === "curiosear") {
      cerca = Math.max(cerca, m.tokens.filter((t) => esViruta(t) && lejos(t, m.tokens.at(-1)) <= 3).length);
      if (m.tokens.filter((t) => t.danza).length >= 4) danzan++;
      const v = m.tokens[0];
      if (v.danza) lados.add(Math.sign(v.x - 16) + "," + Math.sign(v.y - 11));
    }
    antes = b.e;
  }
  assert.ok(danzan * PASO > 30e3, "bailan un buen rato a su alrededor: " + danzan + " pasos");
  assert.equal(lados.size, 8, "dan la vuelta entera");
  assert.ok(cerca >= 4, "se acerca casi toda la bandada: " + cerca);
  assert.equal(visitas, 1, "una vez visto, ya no les interesa");
  assert.ok(m.tokens.filter(esViruta).every((t) => t.animo === undefined || ["curiosa", "descansa", "juega"].includes(t.animo)));
});

test("Virutas · un ruido que asusta las hace huir a todas a la vez, y a ese mismo ruido se acostumbran", async () => {
  const { mesa, rnd, sitio: [x, y], id } = await conBandada();
  await mesa.colocar({ 1: [x, y - 3] });
  let now = Date.now();
  await mesa.app.wander(rnd, { now: now += PASO });
  const r = await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "apagon-parcial", jugador: 1 });
  assert.equal(r.status, 200, r.data.error);
  const d = JSON.parse((await mesa.sql("SELECT datos FROM mundo_eventos").first()).datos).efectos.find((e) => e.tipo === "sonido"), foco = { x: d.x, y: d.y };
  const separacion = async () => { const g = grupo(await mesa.mapa(), id); return g.reduce((a, t) => a + lejos(t, foco), 0) / 5; }, antes = await separacion();
  await mesa.app.wander(rnd, { now: now += PASO });
  assert.equal((await estado(mesa, id)).e, "huir");
  assert.ok(grupo(await mesa.mapa(), id).every((t) => t.animo === "huye"), "huyen todas");
  for (let n = 0; n < 5; n++) await mesa.app.wander(rnd, { now: now += PASO });
  assert.ok(await separacion() >= antes + 4, "se alejan de verdad: " + antes + " → " + await separacion());
  let huidas = 0, previo = "huir";
  for (let n = 0; n < 60; n++) { await mesa.app.wander(rnd, { now: now += PASO }); const { e } = await estado(mesa, id); if (e === "huir" && previo !== "huir") huidas++; previo = e; }
  assert.equal(huidas, 0, "el mismo apagón no las vuelve a asustar");
  // El jugador ve cómo reaccionan, y nada más.
  const v = (await mesa.api(1, { kind: "state" })).data;
  assert.doesNotMatch(JSON.stringify(v), /"confianza"|"bandada"|"virutas":/);
  mesa.cerrar();
});

test("Virutas · la radio las atrae; lo que solo oye un jugador, ellas no lo oyen", async () => {
  const { mesa, rnd, sitio: [x, y], id } = await conBandada({ semilla: 3 });
  await mesa.colocar({ 1: [x, y - 3] });
  let now = Date.now();
  await mesa.app.wander(rnd, { now: now += PASO });
  assert.equal((await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "pasos-desconocidos", jugador: 1 })).status, 200);
  assert.equal((await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "radio-extrana", jugador: 1 })).status, 200);
  const radio = (await mesa.sql("SELECT id,datos FROM mundo_eventos WHERE evento='radio-extrana'").first()), d = JSON.parse(radio.datos).efectos.find((e) => e.tipo === "sonido");
  const personal = await mesa.sql("SELECT id FROM mundo_eventos WHERE evento='pasos-desconocidos'").first();
  let fue = false, cerca = 9;
  for (let n = 0; n < 160 && !(fue && cerca <= 3); n++) {
    await mesa.app.wander(rnd, { now: now += PASO });
    const b = await estado(mesa, id);
    if (b.e !== "curiosear" || !(b.foco.oido || b.foco.id === "mundo-" + radio.id)) continue;
    fue = true;
    cerca = Math.min(cerca, ...grupo(await mesa.mapa(), id).map((t) => lejos(t, d)));
  }
  assert.ok(fue && cerca <= 3, "van a ver de dónde sale: " + cerca);
  assert.ok(!(await estado(mesa, id)).oidos.some((o) => o.startsWith("s" + personal.id + ".")));
  mesa.cerrar();
});

test("Virutas · confianza: se gana con compañía, tiene tope diario, es de cada jugador, sobrevive a un reinicio y se olvida", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-virutas-")), dbFile = path.join(dir, "mesa.db");
  let { mesa, rnd, sitio: [x, y], id } = await conBandada({ jugadores: 2, dbFile });
  let now = new Date().setHours(12, 0, 0, 0);      // a mediodía: si la cuenta cruza la medianoche, el tope del día vuelve a empezar
  // Se quedan quietas para medir solo el trato. El segundo jugador está lejos.
  const quietas = () => poner(mesa, id, { e: "descansar", foco: null, hasta: now + 9e6, casa: { x, y } });
  await mesa.colocar({ 1: [x, y - 3], 2: [150, 165] });
  await mesa.app.wander(rnd, { now: now += PASO });
  await quietas();
  for (let n = 0; n < 15; n++) await mesa.app.wander(rnd, { now: now += PASO });
  assert.equal((await trato(mesa, id, 1)).v, 2, "unos veinte segundos tranquilos");
  for (let n = 0; n < 900; n++) await mesa.app.wander(rnd, { now: now += PASO });
  assert.deepEqual(await trato(mesa, id, 1), { v: CONFIA, motivo: "les hizo compañía" }, "con tope al día");
  assert.equal((await trato(mesa, id, 2)).v, 0, "el otro jugador sigue siendo un desconocido");
  const otras = (await mesa.sql("SELECT count(*) n FROM mundo_confianza WHERE bandada<>?", id).first()).n;
  assert.equal(otras, 0, "las demás bandadas no saben nada de esto");
  mesa.cerrar();

  mesa = await mesaViva({ jugadores: 2, dbFile });
  await mesa.app.wander(rnd, { now: now += PASO });
  assert.equal((await trato(mesa, id, 1)).v, CONFIA);
  assert.equal((await estado(mesa, id)).e, "descansar", "siguen donde lo dejaron");
  const ver = (await mesa.api(19, { kind: "mundo", op: "ver", place: 1 })).data.mundo.bandadas.find((b) => b.id === id);
  assert.deepEqual(ver.jugadores, [{ jugador: 1, confianza: CONFIA, trato: "confía", motivo: "les hizo compañía" }]);
  assert.equal(ver.cuantas, 5);
  // Al día siguiente, otra vez puede ganar. Cinco días sin verse bajan 25.
  await mesa.colocar({ 1: [150, 160] });
  now += 5 * DIA + 1000;
  await mesa.colocar({ 1: [x, y - 3] });
  await quietas();
  for (let n = 0; n < 16; n++) await mesa.app.wander(rnd, { now: now += PASO });
  assert.equal((await trato(mesa, id, 1)).v, CONFIA - 25 + 2);
  mesa.cerrar();
});

test("Virutas · a quien confían lo siguen un rato y luego vuelven a lo suyo; nadie se las lleva", async () => {
  const { mesa, rnd, sitio: [x, y], id } = await conBandada();
  await mesa.colocar({ 1: [x, y - 3] });
  let now = Date.now();
  await mesa.app.wander(rnd, { now: now += PASO });
  await mesa.sql("INSERT INTO mundo_confianza VALUES(1,?,1,60,0,'2000-01-01','les hizo compañía',?)", id, now).run();
  const tramos = [];
  let previo = "", lejosDeCasa = 0;
  for (let n = 0; n < 1500; n++) {
    await mesa.app.wander(rnd, { now: now += PASO });
    const b = await estado(mesa, id), m = await mesa.mapa(), g = grupo(m, id), yo = m.tokens.find((t) => t.seat === 1);
    if (b.e === "seguir") {
      if (previo !== "seguir") tramos.push({ desde: now, hasta: now });
      tramos.at(-1).hasta = now;
      lejosDeCasa = Math.max(lejosDeCasa, lejos(g[0], b.casa));
    }
    previo = b.e;
    // Cuando lo siguen camina siempre hacia el mismo lado. Si no, se queda cerca de ellas.
    if (n % 3) continue;
    const sitios = alcanzables({ ...m, tokens: [] }, yo, 4).filter((q) => q.d && !m.tokens.some((t) => t.x === q.x && t.y === q.y));
    const c = b.e === "seguir" ? sitios.filter((q) => q.d === 1).sort((p, q) => q.x - p.x)[0] : lejos(yo, g[0]) > 5 && sitios.sort((p, q) => lejos(p, g[0]) - lejos(q, g[0]))[0];
    if (c) await mesa.colocar({ 1: [c.x, c.y] });
  }
  assert.ok(tramos.length >= 1, "lo siguieron");
  for (const t of tramos) assert.ok(t.hasta - t.desde <= 62e3, "se cansan: " + (t.hasta - t.desde));
  for (let k = 1; k < tramos.length; k++) assert.ok(tramos[k].desde - tramos[k - 1].hasta >= 235e3, "y tardan en volver a hacerlo");
  assert.ok(lejosDeCasa <= TERRITORIO * 2 + 2, "sin salir de su zona: " + lejosDeCasa);
  mesa.cerrar();
});

test("Virutas · si las siguen se apartan despacio y pierden confianza; pasar de largo o quedarse, no", () => {
  const rnd = azar(6, "acoso"), yo = { id: "yo", kind: "player", seat: 1, x: 24, y: 20 }, m = plano(60, 60, [...cinco(20, 20), yo]), eco = ecoNueva(0);
  const paso = () => { eco.now += PASO; eco.sustos = []; wander(m, esViruta, rnd, new Map(), eco); };
  // Cruza una vez por en medio.
  for (let x = 24; x > 12; x -= 4) { yo.x = x; yo.y = 24; paso(); }
  assert.equal(confianza(eco, "v0", 1), 0);
  let aparta = 0;
  for (let n = 0; n < 40; n++) {
    const antes = m.tokens.filter(esViruta).map((t) => ({ x: t.x, y: t.y }));
    const v = m.tokens.find((t) => esViruta(t));
    const hueco = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].map(([a, b]) => ({ x: v.x + a, y: v.y + b })).find((q) => q.x >= 0 && q.y >= 0 && q.x < 60 && q.y < 60 && (q.x !== yo.x || q.y !== yo.y) && !m.tokens.some((t) => t.x === q.x && t.y === q.y));
    Object.assign(yo, hueco);
    paso();
    assert.notEqual(eco.bandadas.get("v0").e, "huir", "no es un susto");
    if (eco.bandadas.get("v0").e !== "apartarse") continue;
    aparta++;
    assert.ok(m.tokens.filter(esViruta).every((t, k) => lejos(t, antes[k]) <= 1 && !t.animo), "un paso cada vez, sin correr");
  }
  assert.ok(aparta > 10 && confianza(eco, "v0", 1) <= -8, "se apartan y lo recuerdan: " + aparta + ", " + confianza(eco, "v0", 1));
  assert.ok(confianza(eco, "v0", 1) >= -40, "un mal rato no las marca para siempre");
  // En cuanto las deja en paz, vuelven a lo suyo.
  for (let n = 0; n < 12; n++) paso();
  assert.notEqual(eco.bandadas.get("v0").e, "apartarse");
});

test("Virutas · seguirlas de cerca, aunque no se las toque, también las aparta, y se alejan de verdad", () => {
  const rnd = azar(12, "detras"), yo = { id: "yo", kind: "player", seat: 1, x: 30, y: 27 }, m = plano(60, 60, [...cinco(30, 20), yo]), eco = ecoNueva(0);
  const grupoCentro = () => { const l = m.tokens.filter(esViruta); return { x: l.reduce((a, t) => a + t.x, 0) / 5, y: l.reduce((a, t) => a + t.y, 0) / 5 }; };
  let veces = 0, junto = true;
  for (let n = 0; n < 25; n++) {
    // Un paso hacia la más cercana, sin pegarse a menos de dos casillas.
    const v = m.tokens.filter(esViruta).sort((a, b) => lejos(a, yo) - lejos(b, yo))[0];
    for (let k = 0; k < 4 && lejos(v, yo) > 2; k++) { yo.x += Math.sign(v.x - yo.x); yo.y += Math.sign(v.y - yo.y); }
    eco.now += PASO;
    wander(m, esViruta, rnd, new Map(), eco);
    if (eco.bandadas.get("v0").e === "apartarse") veces++;
    const c = grupoCentro();
    junto &&= m.tokens.filter(esViruta).every((t) => lejos(t, c) <= 5);
  }
  assert.ok(veces >= 8, "se sienten seguidas: " + veces);
  assert.ok(junto, "sin desperdigarse");
});

test("Virutas · una pelea de verdad: huyen del sitio, y las golpeadas recuerdan quién fue. Si el DM la cancela, no pasó", async () => {
  for (const fin of ["close", "paz", "cancel"]) {
    const { mesa, rnd, sitio: [x, y], id } = await conBandada({ jugadores: 2 });
    await mesa.colocar({ 1: [x, y - 3], 2: [150, 165] });
    // La segunda persona está en otro nivel: la pelea del mapa reúne a todo el grupo que esté en este.
    assert.equal((await mesa.api(19, { kind: "sheet", player: 2, op: "move", place: 2, rev: 1 })).status, 200);
    let now = Date.now();
    await mesa.app.wander(rnd, { now: now += PASO });
    const victima = grupo(await mesa.mapa(), id)[4];
    let r = await mesa.api(19, { kind: "map", place: 1, op: "fight", mode: "tactica", tokens: [victima.id], auto: false });
    assert.equal(r.status, 200, r.data.error);
    const pelea = r.data.fights[0];
    assert.deepEqual(pelea.fighters.filter((f) => f.side === "B").map((f) => f.token).sort(), grupo(await mesa.mapa(), id).map((t) => t.id).sort(), "la bandada entra entera");
    assert.deepEqual(await mesa.app.wander(rnd, { now: now += PASO }), [], "durante la pelea nada se mueve");
    const op = async (b) => { r = await mesa.api(19, { kind: "fight", fight: pelea.id, ...b }); assert.equal(r.status, 200, r.data.error); };
    if (fin === "close") {
      // El jugador tumba a una.
      const S = JSON.parse((await mesa.sql("SELECT state FROM fights WHERE id=?", pelea.id).first()).state);
      Object.assign(S.fighters.find((f) => f.token === victima.id).e, { dead: true, contra: S.fighters.find((f) => f.seat === 1).fid });
      await mesa.sql("UPDATE fights SET state=? WHERE id=?", JSON.stringify(S), pelea.id).run();
    }
    if (fin === "cancel") await op({ op: "cancel" }); else { await op({ op: "finish" }); await op({ op: "close", xp: 0 }); }
    await mesa.app.wander(rnd, { now: now += PASO });
    const b = await estado(mesa, id), g = grupo(await mesa.mapa(), id);
    if (fin === "cancel") {
      assert.notEqual(b.e, "huir");
      assert.equal((await trato(mesa, id, 1)).v, 0);
    } else if (fin === "paz") {
      assert.equal(g.length, 5, "nadie las tocó: siguen todas");
      assert.equal((await trato(mesa, id, 1)).v, 0, "y no guardan rencor");
    } else {
      assert.equal(g.length, 4, "la que cayó no vuelve");
      assert.equal(b.e, "huir");
      assert.deepEqual(await trato(mesa, id, 1), { v: -60, motivo: "peleó con ellas" });
      assert.equal((await trato(mesa, id, 2)).v, 0, "quien no estaba no carga con ello");
      // Otro parón del nivel no vuelve a contar la misma pelea.
      await mesa.sql("UPDATE maps SET locked=1 WHERE place=1").run();
      await mesa.app.wander(rnd, { now: now += PASO });
      await mesa.sql("UPDATE maps SET locked=0 WHERE place=1").run();
      await mesa.app.wander(rnd, { now: now += PASO });
      assert.equal((await trato(mesa, id, 1)).v, -60);
    }
    mesa.cerrar();
  }
});

test("Virutas · raíz Bestia y Carisma siguen mandando, salvo con quien les hizo daño", () => {
  const yo = { id: "yo", kind: "player", seat: 1, x: 20, y: 20 }, capacidad = new Map([[1, 3]]);
  const cuantas = (v) => {
    const m = plano(40, 40, [...cinco(24, 20), { ...yo }]), eco = ecoNueva(0), rnd = azar(2, "bestia");
    if (v) eco.confianza.set("v0:1", { bandada: "v0", jugador: 1, v, ganado: 0, dia: "" });
    let suma = 0;
    for (let n = 0; n < 60; n++) { eco.now += PASO; wander(m, esViruta, rnd, capacidad, eco); if (n >= 20) suma += m.tokens.filter((t) => t.danza && lejos(t, yo) <= 3).length; }
    return suma / 40;
  };
  assert.ok(cuantas(0) > 2.4, "orbita su cupo: " + cuantas(0));
  assert.ok(cuantas(0) <= 5);
  assert.ok(cuantas(-60) < .5, "a quien les hizo daño no se le acercan: " + cuantas(-60));
});

test("Virutas · territorio: vuelven a su zona, y si dos bandadas se cruzan cede la que está fuera de la suya", () => {
  const m = plano(120, 40, [...cinco(60, 20), ...cinco(63, 20, "w")]), eco = ecoNueva(0), rnd = azar(8, "zona");
  const base = { foco: null, desde: 0, hasta: 9e9, vistos: [], oidos: [], gente: [], siguio: 0 };
  eco.bandadas.set("v0", { ...base, e: "deambular", casa: { x: 60, y: 20 } });
  eco.bandadas.set("w0", { ...base, e: "deambular", casa: { x: 95, y: 20 } });
  for (let n = 0; n < 3; n++) { eco.now += PASO; wander(m, esViruta, rnd, new Map(), eco); }
  assert.equal(eco.bandadas.get("w0").e, "volver");
  assert.equal(eco.bandadas.get("v0").e, "deambular");
  for (let n = 0; n < 60 && eco.bandadas.get("w0").e === "volver"; n++) { eco.now += PASO; wander(m, esViruta, rnd, new Map(), eco); }
  assert.ok(lejos(grupo(m, "w0")[0], { x: 95, y: 20 }) <= 8, "llegó a su zona");
});

test("Virutas · alrededor de una caja con el corro cortado ya no tiemblan de ida y vuelta", () => {
  const cajas = [[12, 8], [12, 9], [12, 10], [12, 11], [12, 12], [13, 8], [13, 9]].map(([x, y], n) => ({ id: "o" + n, kind: "object", container: "caja-carton", opened: true, x, y }));
  const m = plano(21, 21, [...cinco(8, 7).slice(0, 3), { id: "c", kind: "object", container: "caja-carton", x: 10, y: 10 }, ...cajas]), eco = ecoNueva(0), rnd = azar(3, "corro"), ruta = new Map();
  let temblor = 0, pasos = 0;
  for (let n = 0; n < 400; n++) {
    eco.now += PASO;
    wander(m, esViruta, rnd, new Map(), eco);
    for (const t of m.tokens.filter(esViruta)) {
      const l = ruta.get(t.id) || [], aqui = t.x + "," + t.y;
      if (l.at(-1)?.[0] === aqui) continue;
      pasos++;
      if (l.at(-2)?.[0] === aqui && n - l.at(-1)[1] <= 1) temblor++;
      ruta.set(t.id, [...l.slice(-3), [aqui, n]]);
    }
  }
  assert.ok(pasos > 200, "siguen danzando: " + pasos);
  assert.ok(temblor <= 2, "idas y vueltas seguidas: " + temblor);
});

test("Virutas · solo se gasta donde hay alguien: las lejanas van por turnos y sin nadie conectado no se mueve nada", async () => {
  const { mesa, rnd, sitio: [x, y], id } = await conBandada();
  await mesa.colocar({ 1: [x, y - 3] });
  let now = Date.now();
  const movidas = new Map();
  let antes = await mesa.mapa();
  for (let n = 0; n < 100; n++) {
    await mesa.app.wander(rnd, { now: now += PASO });
    const m = await mesa.mapa();
    for (const t of m.tokens.filter((t) => t.bandada)) { const o = antes.tokens.find((k) => k.id === t.id); if (o.x !== t.x || o.y !== t.y) movidas.set(t.bandada, (movidas.get(t.bandada) || new Set()).add(n)); }
    antes = m;
  }
  for (const [k, pasos] of movidas) if (k !== id) assert.ok(pasos.size <= 21, "una bandada lejana se movió en " + pasos.size + " de 100 pasos");
  assert.ok(movidas.get(id).size > 25);
  await mesa.sql("UPDATE seats SET seen=0").run();
  assert.deepEqual(await mesa.app.wander(rnd, { now: now += PASO, conectados: [] }), [], "su ficha sigue en el mapa, pero no está");
  assert.equal((await mesa.mapa()).rev, antes.rev);
  await mesa.app.wander(rnd, { now: now += PASO, conectados: [1] });
  assert.ok((await mesa.sql("SELECT count(*) n FROM mundo_bandadas").first()).n >= 1);
  mesa.cerrar();
});

test("Virutas · lo que recuerdan de una bandada que ya no existe se borra", async () => {
  const { mesa, rnd, sitio: [x, y], id } = await conBandada();
  await mesa.colocar({ 1: [x, y - 3] });
  await mesa.app.wander(rnd, { now: 1e12 });
  await mesa.sql("INSERT INTO mundo_confianza VALUES(1,?,1,10,0,'','',1000000000000)", id).run();
  const m = await mesa.mapa();
  await mesa.sql("UPDATE maps SET tokens=? WHERE place=1", JSON.stringify(m.tokens.filter((t) => t.bandada !== id))).run();
  await mesa.app.wander(rnd, { now: 1e12 + PASO });
  assert.equal((await mesa.sql("SELECT (SELECT count(*) FROM mundo_bandadas WHERE bandada=?)+(SELECT count(*) FROM mundo_confianza WHERE bandada=?) n", id, id).first()).n, 0);
  mesa.cerrar();
});

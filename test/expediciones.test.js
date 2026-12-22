// Tablón de expediciones (src/expediciones/) sobre la mesa de verdad y el Lobby de 300 × 300. Los encargos se aceptan, se
// hacen y se cobran por /api, como los haría un cliente.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { alcanzables, lejos } from "../src/mundo/lugar.js";
import { limpiar, leerPlantillas, TIPOS } from "../src/expediciones/plantillas.js";
import { tablonEn } from "../src/expediciones/vista.js";
import { readMap } from "../src/maps.js";

const PASO = 1400, S = 1000, MIN = 60 * S;
const BASE = JSON.parse(fs.readFileSync(new URL("../lore/expediciones.json", import.meta.url), "utf8"));
const archivo = (d) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-exp-")), "expediciones.json"); fs.writeFileSync(f, JSON.stringify(d)); return f; };
const VACIO = archivo({ tablon: { ...BASE.tablon, ofertas: 0 }, plantillas: [] });
const exp = (mesa, seat, op, mas = {}) => mesa.api(seat, { kind: "expedicion", op, ...mas });
const bien = (r) => { assert.equal(r.status, 200, JSON.stringify(r.data).slice(0, 300)); return r.data.expedicion; };
const mal = (r, status, texto) => { assert.equal(r.status, status, JSON.stringify(r.data).slice(0, 300)); if (texto) assert.match(r.data.error, texto); };
const vista = async (mesa, seat) => (await mesa.api(seat, { kind: "state", mapPlace: 1 })).data.map;
const una = (mesa, id) => mesa.sql("SELECT * FROM expediciones WHERE id=?", id).first().then((r) => r && { ...r, ...JSON.parse(r.datos) });
const ficha = async (mesa, p) => JSON.parse((await mesa.sql("SELECT sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", p).first()).sheet);
const tablero = async (mesa) => tablonEn(await readMap(mesa.sql, 1));
async function alTablon(mesa, ...seats) { const t = await tablero(mesa); await mesa.colocar(Object.fromEntries(seats.map((p, i) => [p, [t.x + 1, t.y + i - 1]]))); }
const junto = async (mesa, p, c) => { const m = await mesa.mapa(), s = alcanzables({ ...m, tokens: [] }, c, 1)[1]; await mesa.colocar({ [p]: [s.x, s.y] }); };
const manual = (objetivos, mas = {}) => ({ tipo: "recuperacion", titulo: "Prueba", texto: "Texto de prueba.", al_cumplir: "Gracias.", objetivos, premio: { cobre: [7, 7] }, ...mas });
async function encargo(mesa, objetivos, mas = {}, otros = {}) { return bien(await exp(mesa, 19, "crear", { place: 1, encargo: manual(objetivos, mas), ...otros })).id; }
async function aceptado(mesa, objetivos, mas, seats = [1]) {
  const id = await encargo(mesa, objetivos, mas);
  await alTablon(mesa, ...seats);
  for (const p of seats) bien(await exp(mesa, p, "aceptar", { id }));
  return id;
}
const solo = (opciones = {}) => mesaViva({ jugadores: 1, expedicionesFile: VACIO, ...opciones });

test("Expediciones · las plantillas se revisan al arrancar y cubren los siete tipos", () => {
  const { defs, tablon } = leerPlantillas(new URL("../lore/expediciones.json", import.meta.url));
  assert.deepEqual([...new Set([...defs.values()].map((d) => d.tipo))].sort(), [...TIPOS].sort());
  assert.equal(tablon.activas_max, 2);
  for (const d of defs.values()) assert.ok(d.premio.cobre[1] <= 25 && d.premio.objeto === undefined, d.id + ": paga prudente hasta que decida la DM");
  const base = BASE.plantillas[0];
  for (const [cambio, error] of [[{ tipo: "asalto" }, /tipo desconocido/], [{ premios: 1 }, /no entiende «premios»/], [{ objetivos: [] }, /de 1 a 4 objetivos/], [{ objetivos: [{ tipo: "matar" }] }, /objetivo desconocido/], [{ sectores: ["narnia"] }, /sector desconocido/], [{ objetivos: [{ tipo: "recuperar", nombre: "x", en: [[1, 1]] }] }, /solo para encargos de un DM/]])
    assert.throws(() => limpiar({ ...base, ...cambio }), error);
  assert.throws(() => leerPlantillas(archivo({ plantillas: [{ ...base, objetivos: [{ tipo: "investigar", eventos: ["nada"] }] }] }), new Map()), /no existe/);
});

test("Expediciones · el tablón se llena solo, sin repetir, igual con la misma semilla, y repone lo que caduca", async () => {
  const listas = [];
  for (const semilla of [1701, 1701, 5]) {
    const mesa = await mesaViva({ jugadores: 1, semilla }), t0 = 1e12;
    await mesa.app.latido({ now: t0, presentes: [] });
    assert.equal((await mesa.sql("SELECT count(*) n FROM expediciones").first()).n, 0, "sin nadie conectado no trabaja");
    for (let n = 0; n < 200; n++) await mesa.app.latido({ now: t0 + n * MIN, presentes: [1] });
    const l = (await mesa.sql("SELECT * FROM expediciones ORDER BY id").all()).results, abiertas = l.filter((e) => e.estado === "ofrecida");
    assert.equal(abiertas.length, BASE.tablon.ofertas);
    assert.equal(new Set(abiertas.map((e) => e.plantilla)).size, abiertas.length, "no hay dos papeles iguales");
    assert.ok(l.some((e) => e.estado === "caducada") && l.length > 12, "se renueva: " + l.length);
    assert.ok(new Set(l.map((e) => e.plantilla)).size >= 9, "salen casi todas");
    listas.push(JSON.stringify(l.map((e) => [e.plantilla, e.datos, e.caduca])));
    // Donde se manda a la gente se llega andando y no hay nada encima.
    const m = await readMap(mesa.sql, 1), de = tablonEn(m), llega = new Set(alcanzables({ ...m, tokens: [] }, de, 420).map((c) => c.y * 300 + c.x));
    for (const e of abiertas) for (const o of JSON.parse(e.datos).objetivos) for (const p of o.puntos || (o.ruta ? o.ruta.map((i) => ({ x: i % 300, y: Math.floor(i / 300) })) : o.x === undefined ? [] : [o])) assert.ok(llega.has(p.y * 300 + p.x), e.plantilla + " " + p.x + "," + p.y);
    mesa.cerrar();
  }
  assert.equal(listas[0], listas[1]);
  assert.notEqual(listas[0], listas[2]);
});

test("Expediciones · recuperar: hablar con el tablón, encontrar el objeto, y cobrar una sola vez", async () => {
  const mesa = await solo(), id = await encargo(mesa, [{ tipo: "recuperar", nombre: "Caja", cantidad: 2, distancia: [30, 80] }]);
  mal(await exp(mesa, 1, "aceptar", { id }), 403, /Acércate al tablón/);
  await alTablon(mesa, 1);
  const hablar = (mas) => mesa.api(1, { kind: "talk", token: "tablon", place: 1, ...mas });
  let t = (await hablar({ op: "open" })).data.talk;
  assert.match(t.options[0].text, /Prueba · 7 de cobre/);
  t = (await hablar({ op: "choose", node: t.node, i: 0 })).data.talk;
  assert.match(t.text, /Paga: 7 de cobre/);
  const oferta = t.node;
  t = (await hablar({ op: "choose", node: oferta, i: 0 })).data.talk;
  assert.match(t.options[0].text, /Cómo va/);
  mal(await hablar({ op: "choose", node: oferta, i: 0 }), 409);

  const { puntos } = (await una(mesa, id)).objetivos[0], token = (k) => "exp-" + id + "-0-" + k;
  mal(await exp(mesa, 1, "interactuar", { ficha: token(0) }), 409);
  mal(await exp(mesa, 1, "cobrar", { id }), 409);
  await junto(mesa, 1, puntos[0]);
  assert.ok((await vista(mesa, 1)).tokens.some((x) => x.id === token(0) && x.kind === "object"));
  // «Examinar» desde la web, y dos veces a la vez.
  const dos = await Promise.all([1, 2].map(() => exp(mesa, 1, "interactuar", { ficha: token(0) })));
  assert.deepEqual(dos.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual((await vista(mesa, 1)).expediciones.mias[0].objetivos.map((o) => [o.hecho, o.total]), [[1, 2]]);
  await junto(mesa, 1, puntos[1]);
  const last = (await mesa.sql("SELECT max(seq) n FROM turns WHERE id=1").first()).n;
  const r = await mesa.api(1, { kind: "act", action: "", last, interact: { token: token(1), place: 1 } });
  assert.equal(r.status, 200, r.data.error);
  assert.equal((await una(mesa, id)).estado, "cumplida");
  assert.match((await mesa.sql("SELECT final FROM turns WHERE id=1 ORDER BY seq DESC LIMIT 1").first()).final, /Vuelve al tablón/);
  const v = await vista(mesa, 1);
  assert.equal(v.cine.titulo, "Encargo cumplido");
  assert.ok(!v.tokens.some((x) => x.id.startsWith("exp-")));

  mal(await exp(mesa, 1, "cobrar", { id }), 403, /Acércate/);
  await alTablon(mesa, 1);
  const antes = (await ficha(mesa, 1)).dinero || 0, pagos = await Promise.all([1, 2, 3].map(() => exp(mesa, 1, "cobrar", { id })));
  assert.deepEqual(pagos.map((x) => x.status).sort(), [200, 409, 409]);
  assert.equal((await ficha(mesa, 1)).dinero, antes + 7);
  assert.equal((await una(mesa, id)).estado, "pagada");
  mal(await exp(mesa, 1, "cobrar", { id }), 409, /Ya cobraste/);
  mal(await exp(mesa, 1, "aceptar", { id }), 409);
  mesa.cerrar();
});

test("Expediciones · dos jugadores comparten uno: cupo, llegar tarde, avance común y una paga para cada uno", async () => {
  const mesa = await solo({ jugadores: 4 }), id = await encargo(mesa, [{ tipo: "explorar", puntos: 2, radio: 2, distancia: [30, 80] }], { cupo: 2 });
  await alTablon(mesa, 1, 2, 3);
  const r = await Promise.all([1, 2, 3].map((p) => exp(mesa, p, "aceptar", { id })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 200, 409]);
  const dentro = [1, 2, 3].filter((p, i) => r[i].status === 200), fuera = [1, 2, 3].find((p) => !dentro.includes(p));
  bien(await exp(mesa, dentro[1], "abandonar", { id }));
  mal(await exp(mesa, dentro[1], "aceptar", { id }), 409, /Ya dejaste/);
  bien(await exp(mesa, fuera, "aceptar", { id }));
  const gente = [dentro[0], fuera], { puntos } = (await una(mesa, id)).objetivos[0], now = Date.now();
  await mesa.colocar({ [gente[0]]: [puntos[0].x, puntos[0].y] });
  await mesa.app.latido({ now, presentes: [1, 2, 3, 4] });
  await alTablon(mesa, 4);
  mal(await exp(mesa, 4, "aceptar", { id }), 409);
  for (const p of gente) assert.equal((await vista(mesa, p)).expediciones.mias[0].objetivos[0].hecho, 1, "el avance es de los dos");
  assert.equal((await vista(mesa, 4)).expediciones.mias, undefined, "a los demás no les llega");
  await mesa.colocar({ [gente[1]]: [puntos[1].x, puntos[1].y] });
  await mesa.app.latido({ now: now + PASO, presentes: [1, 2, 3, 4] });
  assert.equal((await una(mesa, id)).estado, "cumplida");
  await alTablon(mesa, 1, 2, 3);
  bien(await exp(mesa, gente[0], "cobrar", { id }));
  assert.equal((await una(mesa, id)).estado, "cumplida", "queda uno por cobrar");
  bien(await exp(mesa, gente[1], "cobrar", { id }));
  mal(await exp(mesa, dentro[1], "cobrar", { id }), 409);
  assert.equal((await una(mesa, id)).estado, "pagada");
  for (const p of gente) assert.equal((await ficha(mesa, p)).dinero, 7);
  mesa.cerrar();
});

test("Expediciones · escolta: anda si la acompañan, espera si no, y se cansa", async () => {
  const mesa = await solo(), o = { tipo: "escoltar", nombre: "Guardia", paciencia_s: 60, distancia: [35, 60], frases: ["«Por aquí.»"] };
  let id = await aceptado(mesa, [o]), now = Date.now();
  const sitio = async () => { const x = (await una(mesa, id)).objetivos[0], i = x.ruta[x.paso]; return { x: i % 300, y: Math.floor(i / 300), paso: x.paso, largo: x.ruta.length }; };
  let antes = await sitio();
  for (let n = 0; n < 400 && (await una(mesa, id)).estado === "en_curso"; n++) {
    const s = await sitio();
    assert.ok(lejos(s, antes) <= 1, "no salta");
    antes = s;
    await mesa.colocar({ 1: [s.x, s.y] });
    if (n === 5) assert.match((await mesa.api(1, { kind: "talk", op: "open", token: "exp-" + id + "-0-0", place: 1 })).data.talk.text, /Por aquí.*Quedan unos \d+ pasos/);
    await mesa.app.latido({ now: now += PASO, presentes: [1] });
  }
  assert.equal((await una(mesa, id)).estado, "cumplida");
  id = await aceptado(mesa, [o]);
  const lugar = await claro(mesa);
  await mesa.colocar({ 1: lugar });
  for (let n = 0; n < 20; n++) await mesa.app.latido({ now: now += PASO, presentes: [1] });
  assert.equal((await sitio()).paso, 0, "sola no anda");
  for (let n = 0; n < 200; n++) await mesa.app.latido({ now: now += PASO, presentes: [] });
  assert.equal((await una(mesa, id)).estado, "en_curso", "con todos desconectados no pierde la paciencia");
  for (let n = 0; n < 40; n++) await mesa.app.latido({ now: now += PASO, presentes: [1] });
  const e = await una(mesa, id);
  assert.equal(e.estado, "fallida");
  assert.match(e.resultado, /se cansó de esperar/);
  mesa.cerrar();
});

test("Expediciones · localizar y entregar: se resuelven hablando, y lo que se entrega sale de la mochila una vez", async () => {
  const mesa = await solo(), manzana = [...mesa.app.lore.items.values()].find((i) => !i.slot);
  let id = await aceptado(mesa, [{ tipo: "localizar", nombre: "Explorador", frase: "«¿Quién va?»", distancia: [30, 80] }]);
  let o = (await una(mesa, id)).objetivos[0], token = "exp-" + id + "-0-0";
  const hablar = (mas) => mesa.api(1, { kind: "talk", token, place: 1, ...mas });
  await junto(mesa, 1, o);
  let t = (await hablar({ op: "open" })).data.talk;
  assert.equal(t.text, "«¿Quién va?»");
  assert.equal((await hablar({ op: "choose", node: t.node, i: 1 })).data.talk.options.length, 0);
  assert.equal((await una(mesa, id)).estado, "en_curso");
  assert.match((await hablar({ op: "choose", node: t.node, i: 0 })).data.talk.text, /Vuelve al tablón/);
  assert.equal((await una(mesa, id)).estado, "cumplida");
  // Se queda un momento para que se lea lo que dijo, sin escena encima, y luego se va.
  const aun = await vista(mesa, 1);
  assert.ok(aun.tokens.some((x) => x.id === token) && !aun.cine);
  assert.match((await hablar({ op: "open" })).data.talk.text, /Recoge sus cosas/);
  await mesa.sql("UPDATE expediciones SET datos=json_set(datos,'$.objetivos[0].hasta',1) WHERE id=?", id).run();
  assert.ok(!(await vista(mesa, 1)).tokens.some((x) => x.id === token));
  assert.deepEqual(await mesa.app.latido({ now: Date.now() + 21 * S, presentes: [1] }), [1], "se avisa al nivel cuando se va");

  id = await aceptado(mesa, [{ tipo: "entregar", nombre: "Avanzada", objeto: manzana.id, cantidad: 2, distancia: [30, 80] }]);
  o = (await una(mesa, id)).objetivos[0]; token = "exp-" + id + "-0-0";
  await junto(mesa, 1, o);
  t = (await hablar({ op: "open" })).data.talk;
  mal(await hablar({ op: "choose", node: t.node, i: 0 }), 400, /Te falta/);
  assert.equal((await una(mesa, id)).estado, "en_curso");
  const h = await ficha(mesa, 1), { rev } = await mesa.sql("SELECT max(rev) rev FROM character_events WHERE player=1").first();
  h.inv.push({ uid: "prueba", item: manzana.id, cant: 5 });
  await mesa.sql("INSERT INTO character_events(player,rev,sheet,message,actor,created) VALUES(1,?,?,'prueba',19,?)", rev + 1, JSON.stringify(h), Date.now()).run();
  const r = await Promise.all([1, 2].map(() => hablar({ op: "choose", node: t.node, i: 0 })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
  assert.equal((await ficha(mesa, 1)).inv.filter((x) => x.item === manzana.id).reduce((n, x) => n + x.cant, 0), 3, "se gastan dos, no cuatro");
  mesa.cerrar();
});

test("Expediciones · observar pide verlas de cerca sin espantarlas, e investigar cuenta lo vivido después de aceptar", async () => {
  const mesa = await solo();
  await mesa.app.wander(Math.random, { now: 0 });
  let id = await aceptado(mesa, [{ tipo: "observar", segundos: 10, cerca: 6 }]), now = Date.now();
  const lugar = await claro(mesa), mirar = async (n) => { for (let i = 0; i < n; i++) await mesa.app.latido({ now: now += PASO, presentes: [1] }); return (await una(mesa, id)).objetivos[0].visto; };
  const m = await mesa.mapa(), v = m.tokens.find((t) => t.bandada);
  for (const t of m.tokens.filter((t) => t.bandada && t !== v)) if (lejos(t, { x: lugar[0], y: lugar[1] }) < 30) t.hidden = true;
  Object.assign(v, { x: lugar[0], y: lugar[1], animo: "huye" });
  const guardar = () => mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify(m.tokens)).run();
  Object.assign(m.tokens.find((t) => t.seat === 1), { x: lugar[0] + 2, y: lugar[1] });
  await guardar();
  assert.equal(await mirar(4), 0, "si huyen no cuenta");
  delete v.animo; await guardar();
  assert.ok(await mirar(4) >= 5);
  await mirar(6);
  assert.equal((await una(mesa, id)).estado, "cumplida");

  id = await aceptado(mesa, [{ tipo: "investigar", eventos: ["radio-extrana", "timbre-inventado"], cantidad: 1 }].map((o) => ({ ...o, eventos: ["radio-extrana"] })));
  const { aceptada } = await una(mesa, id), vivido = (suceso, visto, decision) => mesa.sql("INSERT INTO mundo_vividos(suceso,jugador,evento,visto,decision) VALUES(?,1,'radio-extrana',?,?)", suceso, visto, decision).run();
  await vivido(9001, aceptada - 1000, "apagar");
  await vivido(9002, aceptada + 1000, null);
  await mesa.app.latido({ now: now += PASO, presentes: [1] });
  assert.equal((await una(mesa, id)).estado, "en_curso", "ni lo de antes ni lo que no se decidió");
  await mesa.sql("UPDATE mundo_vividos SET decision='apagar' WHERE suceso=9002").run();
  await mesa.app.latido({ now: now += PASO, presentes: [1] });
  assert.equal((await una(mesa, id)).estado, "cumplida");
  mal(await exp(mesa, 19, "crear", { place: 1, encargo: manual([{ tipo: "investigar", eventos: ["timbre-inventado"] }]) }), 400, /no existe/);
  mesa.cerrar();
});

test("Expediciones · la niebla manda: ni fichas ni casillas de lo que no se ha descubierto, y nada para quien no va", async () => {
  const mesa = await solo({ jugadores: 2 }), [x, y] = await claro(mesa), id = await aceptado(mesa, [{ tipo: "recuperar", nombre: "Caja", en: [[x, y]] }]);
  await mesa.colocar({ 2: [x - 30, y] });
  const { puntos: [p] } = (await una(mesa, id)).objetivos[0], v = await vista(mesa, 1);
  assert.ok(!v.tokens.some((t) => t.id.startsWith("exp-")));
  const mia = v.expediciones.mias[0].objetivos[0];
  assert.ok(mia.rumbo && mia.distancia);
  assert.ok(!JSON.stringify(v.expediciones.mias).includes('"x"') && !JSON.stringify(v.expediciones).includes("puntos"));
  assert.ok((await vista(mesa, 19)).tokens.some((t) => t.id === "exp-" + id + "-0-0" && t.x === p.x), "el DM sí lo ve");
  assert.equal((await vista(mesa, 2)).expediciones.ofertas, undefined, "las ofertas solo se leen cerca");
  await mesa.sql("UPDATE maps SET fog=replace(fog,'1','0'),rev=rev+1 WHERE place=1").run();
  assert.equal((await vista(mesa, 2)).expediciones.tablon, undefined, "ni dónde está el tablón");
  await junto(mesa, 1, p); await junto(mesa, 2, p);
  assert.ok((await vista(mesa, 1)).tokens.some((t) => t.id === "exp-" + id + "-0-0"));
  assert.ok(!(await vista(mesa, 2)).tokens.some((t) => t.id.startsWith("exp-")));
  mal(await exp(mesa, 2, "interactuar", { ficha: "exp-" + id + "-0-0" }), 409);
  mesa.cerrar();
});

test("Expediciones · el plazo y el avance sobreviven a un reinicio, y desconectarse no gasta tiempo", async () => {
  const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-exp-")), "mesa.db"), ops = { dbFile, expedicionesFile: VACIO };
  let mesa = await solo(ops), now = Date.now();
  const id = await aceptado(mesa, [{ tipo: "explorar", puntos: 2, distancia: [30, 80] }], { limite_min: 5 }), { puntos } = (await una(mesa, id)).objetivos[0];
  await mesa.colocar({ 1: [puntos[0].x, puntos[0].y] });
  for (let n = 0; n < 90; n++) await mesa.app.latido({ now: now += PASO, presentes: [1] });
  const quedan = (await una(mesa, id)).quedan;
  assert.ok(quedan < 5 * MIN - 90 * S && quedan > 2 * MIN, "queda: " + quedan);
  mesa.cerrar();
  mesa = await solo(ops);
  for (let n = 0; n < 400; n++) await mesa.app.latido({ now: now += PASO, presentes: [] });
  let e = await una(mesa, id);
  assert.deepEqual([e.estado, e.quedan, e.objetivos[0].puntos.map((p) => p.hecho)], ["en_curso", quedan, [true, false]]);
  assert.equal((await vista(mesa, 1)).expediciones.mias[0].objetivos[0].hecho, 1);
  // Una pelea en el nivel también lo para.
  await mesa.sql("INSERT INTO fights(id,director,status,mode,place,name,state,created,updated) VALUES(77,19,'combat','libre',1,'Prueba','{\"seats\":[]}',?,?)", now, now).run();
  for (let n = 0; n < 200; n++) await mesa.app.latido({ now: now += PASO, presentes: [1] });
  assert.equal((await una(mesa, id)).estado, "en_curso");
  await mesa.sql("DELETE FROM fights WHERE id=77").run();
  for (let n = 0; n < 200 && e.estado === "en_curso"; n++) { await mesa.app.latido({ now: now += PASO, presentes: [1] }); e = await una(mesa, id); }
  assert.equal(e.estado, "fallida");
  assert.match(e.resultado, /plazo/);
  await alTablon(mesa, 1);
  mal(await exp(mesa, 1, "cobrar", { id }), 409);
  mesa.cerrar();
});

test("Expediciones · topes: dos a la vez y cuatro al día del sistema. Los del DM no cuentan para el día", async () => {
  const uno = { ...BASE.plantillas[0], sectores: [], objetivos: [{ tipo: "explorar", puntos: 1, distancia: [30, 60] }] };
  const mesa = await solo({ expedicionesFile: archivo({ tablon: { ...BASE.tablon, ofertas: 6 }, plantillas: [1, 2, 3, 4, 5, 6].map((n) => ({ ...uno, id: "prueba-" + n })) }) });
  await mesa.app.latido({ now: Date.now(), presentes: [1] });
  const ids = (await mesa.sql("SELECT id FROM expediciones ORDER BY id").all()).results.map((r) => r.id);
  assert.equal(ids.length, 6);
  await alTablon(mesa, 1);
  const r = await Promise.all(ids.slice(0, 3).map((id) => exp(mesa, 1, "aceptar", { id })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 200, 409]);
  mal(r.find((x) => x.status === 409), 409, /Ya llevas 2/);
  const hacer = async (id) => { bien(await exp(mesa, 19, "cumplir", { id })); bien(await exp(mesa, 1, "cobrar", { id })); };
  // Cuál de los tres se queda fuera depende de cuál llegue antes.
  const [a, b] = ids.filter((_, i) => r[i]?.status === 200), quedan = ids.filter((id) => id !== a && id !== b);
  for (const id of [a, b]) await hacer(id);
  for (const id of quedan.slice(0, 2)) { bien(await exp(mesa, 1, "aceptar", { id })); await hacer(id); }
  mal(await exp(mesa, 1, "aceptar", { id: quedan[2] }), 409, /ya has hecho bastante/);
  assert.match((await mesa.api(1, { kind: "talk", op: "open", token: "tablon", place: 1 })).data.talk.text, /ya has hecho bastante/);
  bien(await exp(mesa, 1, "aceptar", { id: await encargo(mesa, [{ tipo: "explorar", puntos: 1 }]) }));
  mesa.cerrar();
});

test("Expediciones · dirección: crear para alguien, casillas exactas, retirar, ajustar y permisos", async () => {
  const mesa = await solo({ jugadores: 2 }), [x, y] = await claro(mesa);
  mal(await exp(mesa, 1, "crear", { place: 1, encargo: manual([{ tipo: "explorar" }]) }), 403);
  mal(await exp(mesa, 19, "aceptar", { id: 1 }), 400);
  mal(await exp(mesa, 19, "crear", { place: 1, encargo: manual([{ tipo: "volar" }]) }), 400, /objetivo desconocido/);
  mal(await exp(mesa, 19, "crear", { place: 1, encargo: manual([{ tipo: "explorar" }]), jugadores: [9] }), 403);
  mal(await exp(mesa, 19, "crear", { place: 1, encargo: manual([{ tipo: "recuperar", nombre: "Caja", en: [[0, 0]] }]) }), 409, /no cabe/);
  mal(await exp(mesa, 19, "crear", { place: 2, encargo: manual([{ tipo: "explorar" }]) }), 409, /no tiene tablón/);
  const id = await encargo(mesa, [{ tipo: "recuperar", nombre: "Caja", en: [[x, y]] }], {}, { jugadores: [2] });
  await alTablon(mesa, 1, 2);
  assert.equal(bien(await exp(mesa, 1, "ver")).ofertas.length, 0);
  mal(await exp(mesa, 1, "aceptar", { id }), 409);
  bien(await exp(mesa, 2, "aceptar", { id }));
  assert.deepEqual((await una(mesa, id)).objetivos[0].puntos, [{ x, y, hecho: false }]);
  bien(await exp(mesa, 19, "retirar", { id, place: 1 }));
  assert.equal((await vista(mesa, 2)).cine.titulo, "Encargo retirado");
  mal(await exp(mesa, 19, "retirar", { id }), 409);
  mal(await exp(mesa, 2, "cobrar", { id }), 409);
  const d = bien(await exp(mesa, 19, "ver", { place: 1 }));
  assert.equal(d.historial[0].estado, "retirada");
  mesa.cerrar();

  const llena = await mesaViva({ jugadores: 1 }), elegida = "herramientas-perdidas";
  const p = bien(await exp(llena, 19, "configurar", { plantilla: elegida, cambios: { activo: true, peso: 100, premio: { cobre: [3, 3] } }, editado: 0 })).plantillas.find((q) => q.id === elegida);
  assert.deepEqual([p.peso, p.premio.cobre], [100, [3, 3]]);
  mal(await exp(llena, 19, "configurar", { plantilla: elegida, cambios: {}, editado: 0 }), 409);
  mal(await exp(llena, 19, "configurar", { plantilla: elegida, cambios: { titulo: "x" } }), 400);
  const abiertas = bien(await exp(llena, 19, "renovar", { place: 1 })).encargos;
  assert.equal(abiertas.length, BASE.tablon.ofertas);
  assert.equal(abiertas.find((e) => e.plantilla === elegida)?.paga, "3 de cobre");
  llena.cerrar();
});

test("Expediciones · si el mapa cambia, no se manda a nadie contra una pared ni a otro sitio", async () => {
  const mesa = await solo(), pared = async (i) => { const m = await mesa.mapa(), t = [...m.tiles]; t[i] = "w"; await mesa.sql("UPDATE maps SET tiles=?,rev=rev+1 WHERE place=1", t.join("")).run(); };
  let id = await encargo(mesa, [{ tipo: "recuperar", nombre: "Caja", distancia: [30, 80] }]), o = (await una(mesa, id)).objetivos[0];
  await pared(o.puntos[0].y * 300 + o.puntos[0].x);
  await alTablon(mesa, 1);
  mal(await exp(mesa, 1, "aceptar", { id }), 409, /cambiaron/);
  assert.equal((await una(mesa, id)).estado, "caducada");
  id = await aceptado(mesa, [{ tipo: "escoltar", nombre: "Guardia", distancia: [35, 60] }]);
  o = (await una(mesa, id)).objetivos[0];
  await pared(o.ruta[2]);
  await mesa.colocar({ 1: [o.ruta[0] % 300, Math.floor(o.ruta[0] / 300)] });
  for (let n = 0; n < 5; n++) await mesa.app.latido({ now: Date.now() + n * PASO, presentes: [1] });
  assert.match((await una(mesa, id)).resultado, /camino cortado/);
  id = await aceptado(mesa, [{ tipo: "recuperar", nombre: "Caja", distancia: [30, 80] }]);
  await mesa.sql("UPDATE expediciones SET datos=json_set(datos,'$.cols',96,'$.rows',64) WHERE id=?", id).run();
  assert.ok(!(await vista(mesa, 19)).tokens.some((t) => t.id.startsWith("exp-")));
  await mesa.app.latido({ now: Date.now(), presentes: [1] });
  assert.match((await una(mesa, id)).resultado, /El nivel cambió/);
  mesa.cerrar();
});

test("Expediciones · con el mundo vivo apagado no hay tablón", async () => {
  const mesa = await mesaViva({ jugadores: 1, env: { ARIADNA_MUNDO: "0" } });
  await mesa.app.latido({ now: Date.now(), presentes: [1] });
  assert.equal((await mesa.sql("SELECT count(*) n FROM expediciones").first()).n, 0);
  await alTablon(mesa, 1);
  const v = await vista(mesa, 1);
  assert.ok(!v.tokens.some((t) => t.id === "tablon") && v.expediciones === undefined);
  assert.notEqual((await mesa.api(1, { kind: "talk", op: "open", token: "tablon", place: 1 })).status, 200);
  mesa.cerrar();
});

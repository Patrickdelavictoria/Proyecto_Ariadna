// Caldemora y el poste: un NPC de «Relaciones» que aparece un rato en el mapa, habla con su propio diálogo y da un
// objeto a cada jugador, una sola vez. También el alta de personajes nuevos en mesas que ya existían.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanDialog, marcaRegalo } from "../src/dialogos.js";
import { ensureNpcs } from "../src/npcs.js";
import { ajuste, limpiar, leerDefiniciones } from "../src/mundo/definiciones.js";
import { openDatabase } from "../src/d1.js";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { alcanzables, lejos } from "../src/mundo/lugar.js";
import { tablonEn } from "../src/expediciones/vista.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EVENTO = "caldemora-y-el-poste", TENIS = "tenis_no_paso_nada";
const estado = async (mesa, p = 1) => (await mesa.api(p, { kind: "state" })).data;
const lanzar = (mesa, mas = { jugador: 1 }) => mesa.api(19, { kind: "mundo", op: "lanzar", evento: EVENTO, ...mas });
const ella = (map) => map.tokens.find((t) => t.kind === "npc" && t.suceso);

test("Visita · se la ve con su cuerpo y su gesto sin saber quién es, ocupa su sitio y no se puede pelear con ella", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [150, 165] });
  const r = await lanzar(mesa);
  assert.equal(r.status, 200, r.data.error);
  const { map } = await estado(mesa), t = ella(map), lejos = Math.max(Math.abs(t.x - x), Math.abs(t.y - y));
  assert.deepEqual([t.name, t.img, t.figura, t.gesto], ["Desconocido", "", "Caldemora", "gesto_poste"]);
  assert.equal(t.look, undefined, "su cuerpo es el 3D; en la web va con ficha redonda");
  assert.ok(lejos >= 3 && lejos <= 6, "a la vista desde el primer momento: " + lejos);
  assert.deepEqual(map.mundo.eventos[0].efectos, [{ tipo: "visita", ficha: t.id, x: t.x, y: t.y }]);
  assert.equal(map.mundo.eventos[0].interaccion, undefined, "se le habla como a cualquier personaje");
  assert.equal((await estado(mesa, 2)).map.mundo, undefined, "a quien está lejos no se le avisa");
  const dm = (await mesa.api(19, { kind: "state", mapPlace: 1 })).data.map;
  assert.equal(ella(dm).name, "Caldemora");
  assert.match(ella(dm).img, /^\/npc\//);

  const talk = (b) => mesa.api(1, { kind: "talk", token: t.id, ...b });
  assert.equal((await talk({ op: "open" })).status, 409, "hay que acercarse");
  await mesa.colocar({ 1: [t.x + 1, t.y] });
  const paso = await mesa.api(1, { kind: "map", op: "move", place: 1, token: map.tokens.find((k) => k.mine).id, x: t.x, y: t.y });
  assert.equal(paso.status, 400);
  assert.match(paso.data.error, /ocupada/);
  const ataque = await mesa.api(1, { kind: "attack", op: "ask", token: t.id });
  assert.equal(ataque.status, 400);
  assert.match(ataque.data.error, /Va de paso/);

  // Mientras está de visita no puede estar en otra parte, y si el DM la pone en el mapa manda la suya.
  assert.equal((await mesa.api(19, { kind: "mundo", op: "lanzar", evento: EVENTO, place: 1, x: 150, y: 170 })).status, 409);
  const npc = (await mesa.sql("SELECT id FROM npcs WHERE name='Caldemora'").first()).id;
  const m = await mesa.mapa();
  await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify([...m.tokens, { id: "puesta", kind: "npc", npc, name: "Caldemora", img: "", x: t.x + 3, y: t.y }])).run();
  const v = (await estado(mesa)).map;
  assert.equal(v.tokens.filter((k) => k.npc === npc).length, 1);
  assert.equal(v.tokens.find((k) => k.npc === npc).id, "puesta");
  mesa.cerrar();
});

test("Visita · mientras está se ve lo que la rodea, sin que quede explorado", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  const s = (await lanzar(mesa)).data.mundo.suceso, t = ella((await estado(mesa)).map), m = await mesa.mapa(), en = (a, b) => b * m.cols + a;
  const cuenta = (fog) => fog.split("1").length - 1, tapar = (...claras) => mesa.sql("UPDATE maps SET fog=?,rev=rev+1 WHERE place=1", [..."0".repeat(m.cols * m.rows)].map((k, i) => (claras.includes(i) ? "1" : k)).join("")).run();
  // El mapa solo recuerda la casilla del jugador y la de ella.
  await tapar(en(x, y), en(t.x, t.y));
  const { map } = await estado(mesa);
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) <= 2) assert.equal(map.fog[en(t.x + i, t.y + j)], "1", i + "," + j);
  assert.ok(cuenta(map.fog) <= 50 && map.tiles[en(t.x, t.y - 8)] === "?", "solo lo suyo");
  assert.equal(cuenta((await mesa.mapa()).fog), 2, "en el mapa guardado sigue tapado");
  // Si no se la ve, tampoco se sabe que hay luz.
  await tapar(en(x, y));
  assert.equal(cuenta((await estado(mesa)).map.fog), 1);
  await tapar(en(x, y), en(t.x, t.y));
  assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id: s.id })).status, 200);
  assert.equal(cuenta((await estado(mesa)).map.fog), 2, "al irse vuelve la niebla");
  mesa.cerrar();
});

test("Visita · en la charla evade el tema y al final da sus tenis, una sola vez a cada quien; después se va", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [x, y + 1] });
  const s = (await lanzar(mesa)).data.mundo.suceso, t = ella((await estado(mesa)).map);
  await mesa.colocar({ 1: [t.x + 1, t.y], 2: [t.x - 1, t.y] });
  const talk = async (p, b, status = 200) => { const r = await mesa.api(p, { kind: "talk", token: t.id, ...b }); assert.equal(r.status, status, r.data.error); return r.data.talk; };
  const di = (p, v, texto, status) => talk(p, { op: "choose", node: v.node, i: v.options.find((o) => o.text.includes(texto)).i }, status);
  const tenis = async (p) => (await estado(mesa, p)).sheets[p].inv.filter((i) => i.id === TENIS);
  const termina = async () => (await mesa.sql("SELECT termina FROM mundo_eventos WHERE id=?", s.id).first()).termina;

  let v = await talk(1, { op: "open" });
  assert.deepEqual([v.name, v.img, v.node], ["Desconocido", "", "hola"]);
  v = await di(1, v, "Ese golpe sonó fuerte"); assert.match(v.text, /edificio/);
  v = await di(1, v, "Lo vi todo"); assert.match(v.text, /ningún poste/);
  v = await di(1, v, "cambiando de tema"); assert.match(v.text, /amarillo/);
  v = await di(1, v, "Soy Prueba 1"); assert.deepEqual([v.name, v.known], ["Caldemora", true]);
  assert.match(v.img, /^\/npc\/\d+\?v=\d+&cara=alegre$/, "ya se le ve la cara, con su expresión");
  v = await di(1, v, "celular"); v = await di(1, v, "corazones");
  assert.equal(v.node, "trato");
  assert.doesNotMatch(JSON.stringify(v), /dar:|tenis_/, "la respuesta no revela lo que hace");
  const trato = v;
  v = await di(1, v, "No vi nada");
  assert.match(v.text, /\*Obtienes Tenis Aquí No Pasó Nada\.\*$/);
  assert.deepEqual([v.regalo.nombre, v.regalo.rareza, v.regalo.img], ["Tenis Aquí No Pasó Nada", "Raro", "/media/items/tenis-no-paso-nada.webp"]);
  assert.equal((await tenis(1)).length, 1);
  assert.ok((await estado(mesa)).sheets[1].log.some((l) => /Caldemora te da Tenis/.test(l.message)), "queda en la actividad de la ficha");
  await di(1, trato, "No vi nada", 409);
  assert.equal((await tenis(1)).length, 1, "no se cobra dos veces");
  assert.ok(await termina() > Date.now() + 80e3, "queda alguien que todavía puede hablarle");

  // Al volver a hablarle ya no lo ofrece. Quien no los tiene, sí puede.
  v = await talk(1, { op: "open" });
  assert.equal(v.node, "vuelta");
  assert.deepEqual(v.options.map((o) => o.text), ["¿Cómo sigue tu frente?", "¿Y el poste?", "Hasta luego."]);
  v = await talk(2, { op: "open" });
  v = await di(2, v, "chocar con un poste"); v = await di(2, v, "Soy Prueba 2");
  await talk(2, { op: "end" });
  v = await talk(2, { op: "open" });
  assert.deepEqual(v.options.map((o) => o.text), ["¿Cómo sigue tu frente?", "Sobre lo del poste…", "Hasta luego."], "dejarlo a medias no lo pierde");
  v = await di(2, v, "Sobre lo del poste"); v = await di(2, v, "sobornando"); v = await di(2, v, "No hace falta"); v = await di(2, v, "los tomo");
  assert.equal((await tenis(2)).length, 1);
  assert.ok(await termina() <= Date.now() + 60e3, "ya nadie tiene nada pendiente: se despide");
  await mesa.app.latido({ now: Date.now() + 61e3, presentes: [1, 2] });
  const fin = (await estado(mesa)).map;
  assert.equal(ella(fin), undefined);
  assert.match(fin.mundo.terminados[0].texto, /otro golpe/);
  assert.deepEqual(leerDefiniciones(path.join(root, "lore/eventos.json")).defs.get(EVENTO).condiciones.evita, [marcaRegalo("Caldemora", TENIS)], "quien ya tiene los tenis no la vuelve a encontrar por casualidad");
  mesa.cerrar();
});

test("Visita · nadie está en dos sitios: no sale si está en un mapa, acompaña a alguien o cayó, y dos peticiones a la vez dan un solo regalo", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  const npc = (await mesa.sql("SELECT id FROM npcs WHERE name='Caldemora'").first()).id, no = async (que) => { const r = await lanzar(mesa); assert.equal(r.status, 409, que); assert.match(r.data.error, /no puede aparecer/, que); };
  await mesa.sql("UPDATE npcs SET ficha=? WHERE id=?", JSON.stringify({ caido: true }), npc).run();
  await no("fuera de combate");
  await mesa.sql("UPDATE npcs SET ficha='' WHERE id=?", npc).run();
  await mesa.sql("INSERT INTO npc_companions(npc,player,modo,hasta,creado) VALUES(?,1,'dm',NULL,1)", npc).run();
  await no("acompaña a alguien");
  await mesa.sql("DELETE FROM npc_companions").run();
  const m = await mesa.mapa();
  await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify([...m.tokens.filter((t) => t.npc !== npc), { id: "puesta", kind: "npc", npc, name: "Caldemora", img: "", x: 150, y: 170 }])).run();
  await no("ya está en el mapa");
  await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify((await mesa.mapa()).tokens.filter((t) => t.npc !== npc))).run();
  assert.equal((await lanzar(mesa)).status, 200);

  const t = ella((await estado(mesa)).map);
  await mesa.colocar({ 1: [t.x, t.y + 1] });
  await mesa.sql("INSERT INTO npc_links(npc,player,relation,note,updated) VALUES(?,1,'Neutral','',1)", npc).run();
  await mesa.api(1, { kind: "talk", op: "open", token: t.id });
  await mesa.api(1, { kind: "talk", op: "choose", token: t.id, node: "vuelta", i: 1 });
  const dos = await Promise.all([0, 0].map(() => mesa.api(1, { kind: "talk", op: "choose", token: t.id, node: "trato", i: 0 })));
  assert.deepEqual(dos.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await estado(mesa)).sheets[1].inv.filter((i) => i.id === TENIS).length, 1);
  mesa.cerrar();
});

test("Visita · no sale pegada a otro personaje ni al tablón: siempre está claro a quién se le habla", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), { map } = (await mesa.api(19, { kind: "state", mapPlace: 1 })).data, m = await mesa.mapa();
  const tablon = tablonEn({ ...m, spawn: map.spawn }), gente = map.tokens.filter((t) => t.kind === "npc"), cerca = alcanzables({ ...m, tokens: [] }, tablon, 4).find((c) => c.d === 4);
  assert.ok(gente.length > 1 && gente.some((t) => t.x === tablon.x && t.y === tablon.y), "hay con quién chocar");
  await mesa.colocar({ 1: [cerca.x, cerca.y] });
  for (let n = 0; n < 15; n++) {
    const r = await lanzar(mesa), s = r.data.mundo?.suceso;
    assert.equal(r.status, 200, r.data.error);
    for (const t of gente) assert.ok(lejos(t, s.efectos[0]) > 2, "a " + lejos(t, s.efectos[0]) + " de " + t.name);
    assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id: s.id })).status, 200);
  }
  mesa.cerrar();
});

test("Visita · los tenis aceleran el paso solo si se llevan puestos", async () => {
  const mesa = await mesaViva({ jugadores: 1 });
  let h = (await estado(mesa)).sheets[1];
  assert.equal((await mesa.api(19, { kind: "sheet", player: 1, rev: h.rev, op: "give", item: TENIS, cant: 1 })).status, 200);
  h = (await estado(mesa)).sheets[1];
  assert.equal(h.velocidad, undefined);
  const { uid } = h.inv.find((i) => i.id === TENIS);
  assert.equal((await mesa.api(1, { kind: "sheet", player: 1, rev: h.rev, op: "equip", uid })).status, 200);
  h = (await estado(mesa)).sheets[1];
  assert.deepEqual([h.velocidad, h.equip.botas], [15, uid]);
  assert.ok(h.inv.find((i) => i.id === TENIS).nombre && fs.existsSync(path.join(root, "media/items/tenis-no-paso-nada.webp")), "con su dibujo");
  mesa.cerrar();
});

test("Visita · lo escrito en los datos se revisa: el efecto, el gesto y el objeto que se entrega", () => {
  const e = { id: "prueba", nombre: "Prueba", tipo: "narrativo", alcance: "personal", duracion_s: [10, 20], efectos: [{ tipo: "visita", npc: "Alice" }] };
  assert.deepEqual(limpiar(e).efectos[0], { tipo: "visita", npc: "Alice", distancia: [3, 6], gesto: "" });
  assert.deepEqual(ajuste(limpiar(e), { prioridad: 5 }), { prioridad: 5 }, "un DM puede ajustarlo");
  assert.throws(() => limpiar({ ...e, efectos: [{ tipo: "visita" }] }), /nombre del NPC/);
  assert.throws(() => limpiar({ ...e, efectos: [{ tipo: "visita", npc: "Alice", gesto: "../x" }] }), /gesto inválido/);
  assert.throws(() => limpiar({ ...e, interaccion: { opciones: [{ id: "a", texto: "A", resultado: { texto: "x" } }] } }), /ficha.*patrulla/);

  const d = (o) => ({ inicio: "a", conocido: "", nodos: [{ id: "a", texto: "Hola", opciones: [{ texto: "Dámelo", a: "b", ...o }] }, { id: "b", texto: "Toma", opciones: [] }] });
  const items = new Map([[51, { id: 51, nombre: "Espada" }], ["x_1", { id: "x_1", nombre: "Cosa" }]]);
  assert.equal(cleanDialog(d({ efecto: "dar:x_1", si: "pendiente" }), { items }).nodos[0].opciones[0].efecto, "dar:x_1");
  assert.equal(cleanDialog(d({ efecto: "dar:51", si: "recibido" }), { items }).nodos[0].opciones[0].si, "recibido");
  assert.throws(() => cleanDialog(d({ efecto: "dar:nada" }), { items }), { status: 400 });
  assert.throws(() => cleanDialog(d({ efecto: "dar:51", a: "" }), { items }), /otra parte/);
  for (const efecto of ["dar:", "dar:a b", { a: 1 }, "Dar:51"]) assert.throws(() => cleanDialog(d({ efecto })), { status: 400 });
  assert.match(marcaRegalo("Un personaje con un nombre larguísimo", "objeto"), /^[a-z0-9][a-z0-9-]{0,39}$/);
  assert.notEqual(marcaRegalo("Un personaje con un nombre larguísimo", "uno"), marcaRegalo("Un personaje con un nombre larguísimo", "dos"));
});

test("Alta · un personaje nuevo entra una sola vez en las mesas que ya existían, con su diálogo, y borrarlo es definitivo", async () => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8")), file = path.join(root, "lore/npcs.json");
  const sql = (q, ...a) => DB.prepare(q).bind(...a), abrir = () => ensureNpcs({}, sql, file), quien = () => sql("SELECT * FROM npcs WHERE name='Caldemora'").all().then((r) => r.results);
  await abrir();
  const total = (await sql("SELECT count(*) n FROM npcs").first()).n;
  assert.equal((await quien()).length, 1);
  await abrir();
  assert.equal((await sql("SELECT count(*) n FROM npcs").first()).n, total, "abrir otra vez no repite a nadie");

  // Una mesa de antes: ya sembrada, sin ella y con cambios de los DM.
  await sql("DELETE FROM npcs WHERE name IN ('Caldemora','Alice')").run();
  await sql("DELETE FROM meta WHERE key LIKE 'npc_alta:%'").run();
  await sql("UPDATE npcs SET dialog='' WHERE name='Brando'").run();
  await abrir();
  const [c] = await quien();
  for (const n of JSON.parse(fs.readFileSync(file, "utf8"))) for (const img of [n.img, ...Object.values(n.faces || {})]) assert.ok(fs.existsSync(path.join(root, "media/npcs", img.slice(5))), "falta " + img);
  assert.ok(c && JSON.parse(c.dialog).nodos.length > 10 && c.img === "seed:caldemora.webp");
  assert.equal(await sql("SELECT 1 FROM npcs WHERE name='Alice'").first() || null, null, "a quien borró un DM no se le trae de vuelta");
  assert.equal((await sql("SELECT dialog FROM npcs WHERE name='Brando'").first()).dialog, "", "ni se le repone un diálogo quitado");
  await sql("DELETE FROM npcs WHERE name='Caldemora'").run();
  await abrir();
  assert.equal((await quien()).length, 0);

  // Si ya había alguien con ese nombre, se queda el de los DM.
  await sql("DELETE FROM meta WHERE key LIKE 'npc_alta:%'").run();
  await sql("INSERT INTO npcs(name,title,raza,img,description,secret,place,updated) VALUES('caldemora','','','','La nuestra','',NULL,1)").run();
  await abrir();
  assert.deepEqual((await sql("SELECT description FROM npcs WHERE name='Caldemora' COLLATE NOCASE").all()).results, [{ description: "La nuestra" }]);
  DB.close();
});

// Mapas de exploración: niebla filtrada en el servidor, movimiento de jugadores y pelea desde el mapa.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { wander, roams, dist } from "../src/maps.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");

test("mapa: fichas automáticas, niebla, movimiento, enemigos escondidos y pelea", async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-mapa-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  // Estas pruebas usan la cuadrícula vacía de 24 × 14: se le quita al Lobby su plano oficial (lore/niveles/0.json).
  await DB.prepare("UPDATE places SET code='0-prueba' WHERE id=1").run();
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir });
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const api = async (cookie, body) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    return { status: res.status, data: await res.json() };
  };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3'),(3,'discord:4')").run();
  const p1 = await login("discord:2", "2"), p2 = await login("discord:3", "3"), p3 = await login("discord:4", "4");
  const move = async (seat, place) => {
    const s = await api(dm, { kind: "state" });
    return api(dm, { kind: "sheet", player: seat, rev: s.data.sheets[seat].rev, op: "move", place });
  };
  await move(1, 1);
  await move(2, 1);
  await move(3, 2);

  // Cada jugador recibe solo el mapa de su nivel, con su ficha y el área revelada a su alrededor.
  let r = await api(p1, { kind: "state" });
  let m = r.data.map;
  assert.equal(m.place, 1);
  const mine = m.tokens.find((t) => t.mine);
  assert.ok(mine, "el jugador tiene su ficha");
  assert.equal(m.fog[mine.y * m.cols + mine.x], "1", "su casilla está revelada");
  assert.equal(m.fog.split("").filter((c) => c === "1").length > 1, true);
  assert.equal((await api(p3, { kind: "state" })).data.map.place, 2);
  r = await api(p3, { kind: "map", place: 1, op: "move", token: mine.id, x: 0, y: 0 });
  assert.equal(r.status, 403, "no puede tocar el mapa de otro nivel");

  // El DM pone un enemigo visible en zona revelada, uno escondido y otro en la niebla.
  r = await api(dm, { kind: "state", mapPlace: 1 });
  const dmMap = r.data.map;
  const pud = r.data.catalog.creatures.find((c) => c.nombre === "Pudercerdo");
  const viruta = r.data.catalog.creatures.find((c) => c.nombre === "Viruta");
  assert.deepEqual(r.data.catalog.creatures.filter((c) => c.mapa).map((c) => c.nombre), ["Viruta"], "solo las Virutas se ofrecen para el mapa");
  r = await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: pud.id, x: 2, y: 13 });
  assert.equal(r.status, 400, "los Pudercerdos quedan para pruebas de combate");
  await api(dm, { kind: "map", place: 1, op: "fog", cells: [0, 1, 2, 3, 4, 5].map((x) => 13 * dmMap.cols + x), reveal: true });
  r = await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: viruta.id, x: 2, y: 13 });
  assert.equal(r.status, 200, r.data.error);
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: viruta.id, x: 4, y: 13, hidden: true });
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "object", name: "Cofre", x: 23, y: 0 });
  r = await api(p1, { kind: "map", place: 1, op: "add", tokenKind: "object", name: "Trampa", x: 5, y: 5 });
  assert.equal(r.status, 403, "los jugadores no colocan fichas");

  m = (await api(p1, { kind: "state" })).data.map;
  const names = m.tokens.map((t) => t.name);
  assert.ok(names.includes("Viruta"), "ve al enemigo en zona revelada");
  assert.equal(names.includes("Viruta 2"), false, "no ve al escondido");
  assert.equal(names.includes("Cofre"), false, "no ve lo que está en la niebla");
  assert.equal(m.tokens.find((t) => t.name === "Viruta").creature, undefined, "no recibe datos internos");
  const dmNames = (await api(dm, { kind: "state", mapPlace: 1 })).data.map.tokens.map((t) => t.name);
  assert.ok(dmNames.includes("Viruta 2") && dmNames.includes("Cofre"), "el DM ve todo");

  // Movimiento del jugador: solo su ficha, hasta 6 casillas, sin entrar en la niebla ni encimarse.
  const other = m.tokens.find((t) => t.seat === 2);
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: other.id, x: mine.x, y: mine.y + 1 })).status, 403);
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, x: 23, y: 0 })).status, 400, "niebla o demasiado lejos");
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, x: other.x, y: other.y })).status, 400, "ocupada");
  const target = { x: mine.x + 2, y: mine.y };
  r = await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, ...target });
  assert.equal(r.status, 200, r.data.error);
  m = r.data.map;
  assert.deepEqual([m.tokens.find((t) => t.mine).x, m.tokens.find((t) => t.mine).y], [target.x, target.y]);
  assert.equal(m.fog[target.y * m.cols + target.x + 2], "1", "explorar revela alrededor");

  // Mapa bloqueado.
  await api(dm, { kind: "map", place: 1, op: "settings", locked: true });
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, x: target.x, y: target.y + 1 })).status, 400);
  await api(dm, { kind: "map", place: 1, op: "settings", locked: false });

  // Cinemática del DM: solo él la lanza, llega al jugador del nivel y sube la revisión para avisar al momento.
  const antes = (await api(p1, { kind: "state" })).data.map.rev;
  assert.equal((await api(p1, { kind: "map", place: 1, op: "cine", tipo: "jefe", titulo: "No" })).status, 403);
  assert.equal((await api(dm, { kind: "map", place: 1, op: "cine", tipo: "otra", titulo: "No" })).status, 400);
  assert.equal((await api(dm, { kind: "map", place: 1, op: "cine", tipo: "jefe", titulo: "  " })).status, 400);
  await api(dm, { kind: "map", place: 1, op: "cine", tipo: "temblor", titulo: "x".repeat(90), texto: "El techo cruje." });
  const visto = (await api(p1, { kind: "state" })).data.map;
  assert.deepEqual([visto.cine.tipo, visto.cine.titulo.length, visto.cine.texto], ["temblor", 60, "El techo cruje."]);
  assert.ok(visto.rev > antes && visto.cine.id);

  // Si el jugador cambia de nivel, su ficha sale del mapa.
  await move(2, 2);
  m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  assert.equal(m.tokens.some((t) => t.seat === 2), false);
  await move(2, 1);

  // Pelea desde el mapa: entran los jugadores del nivel y los enemigos visibles, que pelean desde donde están.
  r = await api(dm, { kind: "map", place: 1, op: "fight", mode: "tactica" });
  assert.equal(r.status, 200, r.data.error);
  const fight = r.data.fights[0];
  assert.deepEqual(fight.fighters.filter((x) => x.seat).map((x) => x.seat).sort(), [1, 2]);
  assert.equal(fight.fighters.filter((x) => x.side === "B").length, 1, "solo el visible");
  assert.ok(Array.isArray(fight.fx), "la pelea envía efectos para animar");
  m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  assert.deepEqual(m.tokens.filter((t) => t.kind === "enemy").map((t) => t.name), ["Viruta", "Viruta 2"]);
  assert.equal(fight.fighters.find((x) => x.side === "B").token, m.tokens.find((t) => t.name === "Viruta").id, "el luchador es su ficha del mapa");
  // Durante la pelea el jugador no se mueve por el mapa.
  const me = m.tokens.find((t) => t.seat === 1);
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: me.id, x: me.x, y: Math.max(0, me.y - 1) })).status, 400);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("virutas: deambulan en grupo sin cruzar paredes, puertas ni otras fichas", () => {
  // Sala de 20 × 10 rodeada de paredes, con una puerta en la pared de arriba.
  const rows = ["w".repeat(22), ...Array.from({ length: 10 }, () => "w" + ".".repeat(20) + "w"), "w".repeat(22)];
  const flat = rows.join("").split("");
  flat[5] = "d";
  const m = { cols: 22, rows: rows.length, tiles: flat.join("").replace(/[^wd]/g, "a"), props: "", fog: "1".repeat(flat.length), tokens: [
    { id: "a", kind: "enemy", creature: 21, x: 4, y: 1 }, { id: "b", kind: "enemy", creature: 21, x: 5, y: 2 }, { id: "c", kind: "enemy", creature: 21, x: 6, y: 1 },
    { id: "lejos", kind: "enemy", creature: 21, x: 12, y: 6 }, { id: "sola", kind: "enemy", creature: 21, x: 19, y: 10 }, { id: "pud", kind: "enemy", creature: 5, x: 10, y: 5 }, { id: "yo", kind: "player", seat: 1, x: 12, y: 5 }
  ] };
  const fixed = m.tokens.filter((t) => t.creature !== 21).map((t) => [t.x, t.y]);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const virutas = m.tokens.filter((t) => t.creature === 21), start = virutas.map((t) => [t.x, t.y]);
  const gap = (t) => Math.min(...virutas.filter((o) => o !== t).map((o) => dist(t, o)));
  const lejos = virutas.find((t) => t.id === "lejos"), lejosAntes = gap(lejos), sola = virutas.find((t) => t.id === "sola");
  for (let i = 0; i < 300; i++) {
    wander(m, (t) => t.creature === 21, rnd);
    const cells = m.tokens.map((t) => t.y * m.cols + t.x);
    assert.equal(new Set(cells).size, cells.length, "nunca dos fichas en la misma casilla");
    for (const t of virutas) assert.ok(m.tiles[t.y * m.cols + t.x] === "a", "solo pisa suelo: ni pared ni puerta");
  }
  assert.deepEqual(m.tokens.filter((t) => t.creature !== 21).map((t) => [t.x, t.y]), fixed, "el Pudercerdo y el jugador no se mueven solos");
  assert.notDeepEqual(virutas.map((t) => [t.x, t.y]), start, "las Virutas se movieron");
  assert.ok(gap(lejos) < lejosAntes, "la que estaba sola vuelve hacia las demás");
  for (const t of virutas.filter((t) => t !== sola)) assert.ok(gap(t) <= 6, "siguen en grupo");
  assert.notDeepEqual([sola.x, sola.y], [19, 10], "la que no tiene grupo cerca también deambula");
  assert.equal(roams({ nombre: "Viruta" }), true);
  assert.equal(roams({ nombre: "Pudercerdo" }), false);
});

test("virutas: el servidor las mueve solo donde hay jugadores, sin bloqueo y sin pelea", async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-virutas-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  await DB.prepare("UPDATE places SET code='0-prueba' WHERE id=1").run();
  const avisos = [];
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, notify: (c) => avisos.push(c), assetsDir: path.join(root, "public"), uploadsDir });
  const cookie = "__Host-mesa=" + crypto.randomBytes(32).toString("base64url");
  await DB.prepare("INSERT INTO members(email,discord_id) VALUES('admin@example.com','1')").run();
  await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(cookie.split("=")[1]), "1", "admin@example.com", Date.now() + 3600e3).run();
  const api = async (body) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    const data = await res.json();
    assert.equal(res.status, 200, data.error);
    return data;
  };
  await api({ kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const viruta = (await api({ kind: "state" })).catalog.creatures.find((c) => c.nombre === "Viruta");
  for (const [x, y] of [[10, 6], [11, 6], [10, 7]]) await api({ kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: viruta.id, x, y });
  const always = () => 0.9; // siempre dan un paso
  const where = async () => (await api({ kind: "state", mapPlace: 1 })).map.tokens.filter((t) => t.kind === "enemy").map((t) => [t.x, t.y]);

  assert.deepEqual(await app.wander(always), [], "sin jugadores en el nivel no se mueven");
  const sheet = (await api({ kind: "state" })).sheets[1];
  await api({ kind: "sheet", player: 1, rev: sheet.rev, op: "move", place: 1 });

  let antes = await where();
  avisos.length = 0;
  assert.deepEqual(await app.wander(always), [1]);
  assert.notDeepEqual(await where(), antes, "con un jugador presente, deambulan");
  assert.ok(avisos.some((c) => c.place === 1), "avisa a quien mira el nivel");

  await api({ kind: "map", place: 1, op: "settings", locked: true });
  assert.deepEqual(await app.wander(always), [], "mapa bloqueado: quietas");
  await api({ kind: "map", place: 1, op: "settings", locked: false });

  await api({ kind: "map", place: 1, op: "fight", mode: "tactica" });
  antes = await where();
  assert.deepEqual(await app.wander(always), [], "durante una pelea en el nivel: quietas");
  assert.deepEqual(await where(), antes);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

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
  await api(dm, { kind: "map", place: 1, op: "fog", cells: [0, 1, 2, 3, 4, 5].map((x) => 13 * dmMap.cols + x), reveal: true });
  r = await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: pud.id, x: 2, y: 13 });
  assert.equal(r.status, 200, r.data.error);
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "enemy", creature: pud.id, x: 4, y: 13, hidden: true });
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "object", name: "Cofre", x: 23, y: 0 });
  r = await api(p1, { kind: "map", place: 1, op: "add", tokenKind: "object", name: "Trampa", x: 5, y: 5 });
  assert.equal(r.status, 403, "los jugadores no colocan fichas");

  m = (await api(p1, { kind: "state" })).data.map;
  const names = m.tokens.map((t) => t.name);
  assert.ok(names.includes("Pudercerdo"), "ve al enemigo en zona revelada");
  assert.equal(names.includes("Pudercerdo 2"), false, "no ve al escondido");
  assert.equal(names.includes("Cofre"), false, "no ve lo que está en la niebla");
  assert.equal(m.tokens.find((t) => t.name === "Pudercerdo").creature, undefined, "no recibe datos internos");
  const dmNames = (await api(dm, { kind: "state", mapPlace: 1 })).data.map.tokens.map((t) => t.name);
  assert.ok(dmNames.includes("Pudercerdo 2") && dmNames.includes("Cofre"), "el DM ve todo");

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
  assert.deepEqual(m.tokens.filter((t) => t.kind === "enemy").map((t) => t.name), ["Pudercerdo", "Pudercerdo 2"]);
  assert.equal(fight.fighters.find((x) => x.side === "B").token, m.tokens.find((t) => t.name === "Pudercerdo").id, "el luchador es su ficha del mapa");
  // Durante la pelea el jugador no se mueve por el mapa.
  const me = m.tokens.find((t) => t.seat === 1);
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: me.id, x: me.x, y: Math.max(0, me.y - 1) })).status, 400);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

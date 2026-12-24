// Niveles por casillas: paredes que bloquean el paso y la vista, pincel, plano completo, módulos y NPCs en el mapa.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { steps, reveal } from "../src/maps.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");

test("ruta y visión: las paredes no se atraviesan ni dejan ver", () => {
  // 7×3 con una pared en la columna 3, abierta solo abajo.
  const rows = ["...w...", "...w...", "......."];
  const m = { cols: 7, rows: 3, tiles: rows.join(""), props: "", fog: "0".repeat(21), tokens: [] };
  assert.equal(steps(m, { x: 1, y: 0 }, { x: 5, y: 0 }), 6, "rodea la pared por abajo sin cortar la esquina");
  m.tiles = ["...w...", "...w...", "...w..."].join("");
  assert.equal(steps(m, { x: 1, y: 0 }, { x: 5, y: 0 }), Infinity, "sin hueco no hay ruta");
  assert.equal(steps(m, { x: 1, y: 0 }, { x: 3, y: 0 }), Infinity, "no se pisa la pared");
  reveal(m, 1, 1, 6);
  const seen = (x, y) => m.fog[y * 7 + x] === "1";
  assert.ok(seen(3, 1), "se ve la pared");
  assert.equal(seen(5, 1), false, "pero no lo que hay detrás");
});

test("el DM construye el nivel y los jugadores solo ven la forma de lo explorado", async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-niveles-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir });
  await DB.prepare("UPDATE places SET code='0-prueba' WHERE id=1").run(); // sin plano oficial: se construye desde cero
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
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  let s = await api(dm, { kind: "state" });
  await api(dm, { kind: "sheet", player: 1, rev: s.data.sheets[1].rev, op: "move", place: 1 });

  // Plano: un pasillo de alfombra con paredes arriba y abajo, y una pared que corta en la columna 10.
  let m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  const { cols, rows } = m;
  const tiles = [], props = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    tiles.push(y === 0 || y === rows - 1 || (x === 10 && y !== 7) ? "w" : "a");
    props.push(x === 4 && y === 3 ? "C" : x === 6 && y === 6 ? "L" : ".");
  }
  let r = await api(p1, { kind: "map", place: 1, op: "layout", tiles: tiles.join(""), props: props.join("") });
  assert.equal(r.status, 403, "los jugadores no construyen");
  r = await api(dm, { kind: "map", place: 1, op: "layout", tiles: tiles.join("").replace("a", "Z"), props: props.join("") });
  assert.equal(r.status, 400, "piezas desconocidas no");
  r = await api(dm, { kind: "map", place: 1, op: "layout", tiles: tiles.join(""), props: props.join(""), fog: "hide" });
  assert.equal(r.status, 200, r.data.error);
  m = r.data.map;
  assert.equal(m.tiles.length, cols * rows);
  assert.ok(m.defs.tiles.some((t) => t.k === "w" && !t.walk && !t.sight));
  const me = m.tokens.find((t) => t.kind === "player");
  assert.notEqual(tiles[me.y * cols + me.x], "w", "la ficha que quedó en una pared se movió");

  // El jugador recibe «?» donde no ha explorado.
  let pm = (await api(p1, { kind: "state" })).data.map;
  assert.ok(pm.tiles.includes("?"), "no ve la forma de lo no explorado");
  assert.ok([...pm.tiles].every((ch, i) => ch === "?" || pm.fog[i] === "1"));

  // Pincel: el DM abre una puerta y pone un NPC; el jugador no lo conoce, así que lo ve sin nombre.
  r = await api(dm, { kind: "map", place: 1, op: "paint", tiles: [[3 * cols + 10, "d"]] });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.map.tiles[3 * cols + 10], "d");
  const npc = (await api(dm, { kind: "state" })).data.npcs[0];
  await api(dm, { kind: "map", place: 1, op: "fog", all: true, reveal: true });
  const free = { x: 2, y: 2 };
  r = await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "npc", npc: npc.id, ...free });
  assert.equal(r.status, 200, r.data.error);
  pm = (await api(p1, { kind: "state" })).data.map;
  assert.equal(pm.tokens.find((t) => t.kind === "npc").name, "Desconocido");

  // Movimiento: un paso por casilla libre sí; a la pared o al otro lado sin ruta, no.
  const mine = pm.tokens.find((t) => t.mine);
  const wall = { x: mine.x, y: 0 };
  assert.equal((await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, ...wall })).status, 400);
  const step = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ x: mine.x + a, y: mine.y + b })).find((c) => tiles[c.y * cols + c.x] === "a" && props[c.y * cols + c.x] === "." && !(c.x === free.x && c.y === free.y));
  r = await api(p1, { kind: "map", place: 1, op: "move", token: mine.id, ...step });
  assert.equal(r.status, 200, r.data.error);

  // Módulos: el DM guarda uno y aparece para todos los DM.
  r = await api(dm, { kind: "map", place: 1, op: "module", name: "Cuartito", w: 3, h: 2, tiles: "www a ", props: "  L   " });
  assert.equal(r.status, 400, "los módulos guardados llevan una letra por casilla");
  r = await api(dm, { kind: "map", place: 1, op: "module", name: "Cuartito", w: 3, h: 2, tiles: "wwwa.a", props: "..L..." });
  assert.equal(r.status, 200, r.data.error);
  m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  assert.equal(m.modules.length, 1);
  assert.equal((await api(p1, { kind: "state" })).data.map.modules, undefined);
  r = await api(dm, { kind: "map", place: 1, op: "moduleDelete", id: m.modules[0].id });
  assert.equal(r.data.map.modules.length, 0);

  // Cambiar el tamaño conserva lo construido.
  r = await api(dm, { kind: "map", place: 1, op: "settings", cols: cols + 2, rows });
  assert.equal(r.data.map.tiles.length, (cols + 2) * rows);
  assert.equal(r.data.map.tiles[3 * (cols + 2) + 10], "d");
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("el Lobby nace con su plano oficial (campamentos de la Alianza, NPCs y contenedores) y los rótulos se ven al explorar", async () => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-lobby-")) });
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
  const plan = JSON.parse(fs.readFileSync(path.join(root, "lore/niveles/0.json"), "utf8"));
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  const s = await api(dm, { kind: "state" });
  await api(dm, { kind: "sheet", player: 1, rev: s.data.sheets[1].rev, op: "move", place: 1 });

  let m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  assert.deepEqual([m.cols, m.rows], [plan.cols, plan.rows]);
  assert.equal(m.tiles, plan.tiles);
  assert.equal(m.template, true);
  // Si el cliente ya tiene el plano, no se vuelve a enviar.
  const again = (await api(dm, { kind: "state", mapPlace: 1, mapShape: m.shape })).data.map;
  assert.equal(again.shapeSame, true);
  assert.equal(again.tiles, undefined);
  assert.equal(again.shape, m.shape);
  assert.ok(m.labels.some((l) => l.text === "Registro de llegadas"));
  const me = m.tokens.find((t) => t.kind === "player");
  assert.deepEqual([me.x, me.y], [plan.spawn.x, plan.spawn.y], "el recién llegado aparece en la entrada del plano");
  const raegar = m.tokens.find((t) => t.kind === "npc" && t.name === "Raegar");
  assert.ok(raegar, "Raegar está en el campamento principal");
  assert.equal(m.tokens.filter((t) => t.container?.key === "caja-carton").length, plan.tokens.filter((t) => t.container === "caja-carton").length);

  // El jugador solo ve los rótulos de lo que ya exploró. Va antes de la caída, que lo deja en un sitio al azar.
  let pm = (await api(p1, { kind: "state" })).data.map;
  assert.equal(pm.template, undefined);
  assert.ok(pm.labels.every((l) => pm.fog[l.y * pm.cols + l.x] === "1"));
  assert.equal(pm.labels.some((l) => l.text === "Registro de llegadas"), false);

  // Agujero de desplazamiento: el DM deja caer al jugador en uno y aparece en otra parte del nivel.
  const hole = [...plan.props].findIndex((k) => k === "6");
  let r0 = await api(dm, { kind: "map", place: 1, op: "move", token: me.id, x: hole % plan.cols, y: Math.floor(hole / plan.cols) });
  assert.equal(r0.status, 200, r0.data.error);
  const fell = r0.data.map.tokens.find((t) => t.id === me.id);
  assert.ok(fell.fell, "quedó marcado que cayó");
  assert.notDeepEqual([fell.x, fell.y], [hole % plan.cols, Math.floor(hole / plan.cols)]);
  await api(dm, { kind: "map", place: 1, op: "move", token: me.id, x: plan.spawn.x, y: plan.spawn.y });

  // Rótulos: poner, cambiar y quitar.
  let r = await api(p1, { kind: "map", place: 1, op: "label", x: 3, y: 24, text: "Aquí" });
  assert.equal(r.status, 403);
  r = await api(dm, { kind: "map", place: 1, op: "label", x: 3, y: 24, text: "Mesa de bienvenida" });
  assert.ok(r.data.map.labels.some((l) => l.text === "Mesa de bienvenida"));
  pm = (await api(p1, { kind: "state" })).data.map;
  assert.ok(pm.labels.some((l) => l.text === "Mesa de bienvenida"), "está junto a él, ya explorado");
  r = await api(dm, { kind: "map", place: 1, op: "label", x: 3, y: 24, text: "" });
  assert.equal(r.data.map.labels.some((l) => l.text === "Mesa de bienvenida"), false);

  // Si el DM lo cambia, puede volver al plano oficial.
  await api(dm, { kind: "map", place: 1, op: "layout", tiles: "", props: "" });
  r = await api(dm, { kind: "map", place: 1, op: "template" });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.map.tiles, plan.tiles);
  assert.equal(r.data.map.labels.length, plan.labels.length);
});

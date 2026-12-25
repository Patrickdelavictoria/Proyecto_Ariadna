// NPCs (lo que conoce cada jugador) y contenedores de loot en el mapa.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { effectOf } from "../src/loot.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");

async function setup(lootFile) {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-npc-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  // Estas pruebas usan la cuadrícula vacía de 24 × 14: se le quita al Lobby su plano oficial (lore/niveles/0.json).
  await DB.prepare("UPDATE places SET code='0-prueba' WHERE id=1").run();
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir, ...(lootFile ? { lootFile } : {}) });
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
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3'),(7,'discord:4')").run();
  const p1 = await login("discord:2", "2"), p2 = await login("discord:3", "3"), p7 = await login("discord:4", "4");
  const move = async (seat, place) => {
    const s = await api(dm, { kind: "state" });
    return api(dm, { kind: "sheet", player: seat, rev: s.data.sheets[seat].rev, op: "move", place });
  };
  return { api, dm, p1, p2, p7, move, uploadsDir, app };
}

test("NPCs: cada jugador solo ve los que conoce, con su relación y sin las notas secretas", async () => {
  const { api, dm, p1, p2, uploadsDir, app } = await setup();
  let r = await api(p1, { kind: "npc", op: "create", name: "Intruso" });
  assert.equal(r.status, 403);
  r = await api(dm, { kind: "npc", op: "create", name: "Gwen", title: "Encargada del Campamento A", description: "Lleva el registro de los recién llegados.", secret: "Sabe dónde está la salida." });
  assert.equal(r.status, 200, r.data.error);
  const gwen = r.data.npcs.find((n) => n.name === "Gwen");
  assert.equal(r.data.npcs.length, 22, "21 NPCs iniciales + el nuevo");
  const alice = r.data.npcs.find((n) => n.name === "Alice");
  assert.equal(alice.raza, "Mamútida");
  assert.match(alice.img, /^\/npc\/\d+\?v=/);
  assert.equal(gwen.secret, "Sabe dónde está la salida.");
  assert.equal((await api(p1, { kind: "state" })).data.npcs.length, 0, "sin conocerla no aparece");

  r = await api(dm, { kind: "npc", op: "link", npc: gwen.id, player: 1, relation: "Amistoso", note: "Le debe un favor." });
  assert.equal(r.status, 200, r.data.error);
  assert.equal((await api(dm, { kind: "npc", op: "link", npc: gwen.id, player: 7, relation: "Neutral" })).status, 403, "jugador de otro grupo");
  assert.equal((await api(dm, { kind: "npc", op: "link", npc: gwen.id, player: 2, relation: "Enamorado" })).status, 400, "relación inválida");

  // La imagen de un NPC solo la ven dirección y quien lo conoce.
  const image = (cookie, url) => app.fetch(new Request(origin + url, { headers: { Cookie: cookie } }));
  assert.equal((await image(dm, alice.img)).status, 200);
  assert.equal((await image(p1, alice.img)).status, 404, "no conoce a Alice");
  await api(dm, { kind: "npc", op: "link", npc: alice.id, player: 1, relation: "Neutral" });
  const pic = await image(p1, alice.img);
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get("content-type"), "image/webp");
  await api(dm, { kind: "npc", op: "unlink", npc: alice.id, player: 1 });
  assert.equal((await image(p1, alice.img)).status, 404, "al olvidarla deja de verla");

  const seen = (await api(p1, { kind: "state" })).data.npcs;
  assert.equal(seen.length, 1);
  assert.equal(seen[0].name, "Gwen");
  assert.equal(seen[0].relation, "Amistoso");
  assert.equal(seen[0].note, "Le debe un favor.");
  assert.equal(seen[0].secret, undefined, "el jugador no recibe las notas secretas");
  assert.equal((await api(p2, { kind: "state" })).data.npcs.length, 0);

  r = await api(dm, { kind: "npc", op: "update", id: gwen.id, updated: gwen.updated, name: "Gwen", title: "Directora", description: "Dirige el Campamento A.", secret: "" });
  assert.equal(r.status, 200, r.data.error);
  assert.equal((await api(p1, { kind: "state" })).data.npcs[0].title, "Directora");
  r = await api(dm, { kind: "npc", op: "update", id: gwen.id, updated: gwen.updated, name: "Vieja", description: "" });
  assert.equal(r.status, 409, "edición sobre una versión vieja");

  await api(dm, { kind: "npc", op: "unlink", npc: gwen.id, player: 1 });
  assert.equal((await api(p1, { kind: "state" })).data.npcs.length, 0);
  r = await api(dm, { kind: "npc", op: "delete", id: gwen.id });
  assert.equal(r.data.npcs.length, 21);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("los carteles se interpretan como efectos", () => {
  assert.deepEqual(effectOf("1d20 monedas de cobre"), { type: "coins", coin: "cobre", dice: "1d20" });
  assert.deepEqual(effectOf("Monedas de plata (1d30)"), { type: "coins", coin: "plata", dice: "1d30" });
  assert.equal(effectOf("Joyería (Excepcional 3)").cat, "joya");
  assert.equal(effectOf("Joyería (Excepcional 3)").rank, 3);
  assert.equal(effectOf("Arma, armadura o joyería (Heroico 6)").rank, 6);
  assert.equal(effectOf("Ítem consumible Superior (5)").cat, "consumible");
  assert.equal(effectOf("Mimic de Cobre").type, "mimic");
  assert.equal(effectOf("Máquina descompuesta").type, "broken");
  assert.equal(effectOf("Vacío").type, "none");
});

test("contenedores: hay que estar al lado, se paga el coste y se abren una vez", async () => {
  const { api, dm, p1, p2, move, uploadsDir } = await setup();
  await move(1, 1);
  await move(2, 1);
  let m = (await api(p1, { kind: "state" })).data.map;
  const me = m.tokens.find((t) => t.mine);
  const near = { x: me.x + 1, y: me.y - 1 >= 0 ? me.y - 1 : me.y + 1 };
  let r = await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "archivero", ...near });
  assert.equal(r.status, 200, r.data.error);
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "maquina-expendedora", x: me.x + 1, y: me.y });
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "caja-carton", x: 20, y: 0 });
  assert.equal((await api(p1, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "archivero", x: 5, y: 5 })).status, 403);
  m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  const arch = m.tokens.find((t) => t.container?.key === "archivero");
  const machine = m.tokens.find((t) => t.container?.key === "maquina-expendedora");
  const far = m.tokens.find((t) => t.container?.key === "caja-carton");

  assert.equal((await api(p1, { kind: "loot", op: "open", place: 1, token: far.id })).status, 400, "lejos");
  assert.equal((await api(dm, { kind: "loot", op: "open", place: 1, token: arch.id })).status, 403, "el DM no abre");
  // Máquina: cuesta 5 de cobre y el jugador empieza sin dinero.
  r = await api(p1, { kind: "loot", op: "open", place: 1, token: machine.id });
  assert.equal(r.status, 400);
  assert.match(r.data.error, /monedas/);

  // A 0 PV ni anda ni abre; al recuperarse, sí.
  const vida = async (pv) => { const s = (await api(dm, { kind: "state" })).data.sheets[1]; const x = await api(dm, { kind: "sheet", op: "profile", player: 1, rev: s.rev, name: s.name, notes: "", pv, pma: s.cur.pma, pe: s.cur.pe }); assert.equal(x.status, 200, x.data.error); return s.cur.pv; };
  const antes = await vida(0);
  assert.match((await api(p1, { kind: "loot", op: "open", place: 1, token: arch.id })).data.error, /0 PV/);
  assert.match((await api(p1, { kind: "map", place: 1, op: "move", token: me.id, x: me.x, y: me.y + 1 })).data.error, /0 PV/);
  await vida(antes);

  r = await api(p1, { kind: "loot", op: "open", place: 1, token: arch.id });
  assert.equal(r.status, 200, r.data.error);
  const loot = r.data.sheets[1].lastLoot;
  assert.ok(loot.roll >= 1 && loot.roll <= 100);
  assert.equal(loot.container, "Archivero de Metal de Oficina");
  const after = r.data.map.tokens.find((t) => t.id === arch.id);
  if (loot.effect === "mimic") assert.equal(after.kind, "enemy", "el archivero se vuelve un Archivoro");
  else {
    assert.equal(after.container.opened, true);
    assert.equal((await api(p1, { kind: "loot", op: "open", place: 1, token: arch.id })).status, 400, "ya está abierto");
  }
  // Con dinero, la máquina sí se usa y puede volver a usarse.
  const st = (await api(dm, { kind: "state" })).data.sheets[1];
  await api(dm, { kind: "sheet", player: 1, rev: st.rev, op: "money", amount: 100 });
  r = await api(p1, { kind: "loot", op: "open", place: 1, token: machine.id });
  assert.equal(r.status, 200, r.data.error);
  assert.ok(r.data.sheets[1].log[0].message.startsWith("Máquina expendedora · d100 = "));
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("mimic y explosión", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-loot-"));
  const file = path.join(dir, "loot.json");
  const table = (key, premio, extra = {}) => ({ key, name: key, apparition: "", description: "", cost: {}, once: true, mimic: "Archivoro", entries: Array.from({ length: 100 }, (_, i) => ({ n: i + 1, premio })), ...extra });
  fs.writeFileSync(file, JSON.stringify([table("todo-mimic", "Mimic", { mimicBonus: 2 }), table("todo-explota", "Explosión")]));
  const { api, dm, p1, p2, move, uploadsDir } = await setup(file);
  await move(1, 1);
  await move(2, 1);
  let m = (await api(p1, { kind: "state" })).data.map;
  const me = m.tokens.find((t) => t.mine), other = m.tokens.find((t) => t.seat === 2);
  const free = (x, y) => !m.tokens.some((t) => t.x === x && t.y === y);
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([a, b]) => ({ x: me.x + a, y: me.y + b })).filter((p) => p.x >= 0 && p.y >= 0 && free(p.x, p.y));
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "todo-mimic", ...spots[0] });
  await api(dm, { kind: "map", place: 1, op: "add", tokenKind: "container", container: "todo-explota", ...spots[1] });
  m = (await api(dm, { kind: "state", mapPlace: 1 })).data.map;
  const mimicBox = m.tokens.find((t) => t.container?.key === "todo-mimic"), bomb = m.tokens.find((t) => t.container?.key === "todo-explota");

  let r = await api(p1, { kind: "loot", op: "open", place: 1, token: mimicBox.id });
  assert.equal(r.status, 200, r.data.error);
  const enemy = (await api(dm, { kind: "state", mapPlace: 1 })).data.map.tokens.find((t) => t.id === mimicBox.id);
  assert.equal(enemy.kind, "enemy");
  assert.ok(enemy.creature, "es una criatura del bestiario");

  const before = (await api(dm, { kind: "state" })).data.sheets;
  r = await api(p1, { kind: "loot", op: "open", place: 1, token: bomb.id });
  assert.equal(r.status, 200, r.data.error);
  const after = (await api(dm, { kind: "state" })).data.sheets;
  assert.equal(after[1].cur.pv, before[1].cur.pv - Math.floor(before[1].max.pv * 0.2), "daña a quien la abre");
  if (Math.max(Math.abs(other.x - bomb.x), Math.abs(other.y - bomb.y)) <= 3) assert.ok(after[2].cur.pv < before[2].cur.pv, "y a quien esté a 3 casillas");
  assert.equal((await api(dm, { kind: "state", mapPlace: 1 })).data.map.tokens.some((t) => t.id === bomb.id), false, "el contenedor desaparece");

  // La pelea desde el mapa incluye al mimic con su nivel.
  r = await api(dm, { kind: "map", place: 1, op: "fight" });
  assert.equal(r.status, 200, r.data.error);
  assert.ok(r.data.fights[0].fighters.some((x) => x.side === "B"));
  fs.rmSync(uploadsDir, { recursive: true, force: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("las ruletas que no cuadraban siguen los porcentajes de su resumen", async () => {
  const { loadLoot } = await import("../src/loot.js");
  const types = loadLoot(path.join(root, "lore/loot.json"));
  const pct = (key, premio) => types.get(key).summary.find((x) => x.premio === premio)?.pct;
  assert.equal(pct("mochila-dorada", "Monedas de cobre (1d500)"), 48);
  assert.equal(pct("caja-cobre", "Monedas de plata (1d30)"), 50);
  assert.equal(pct("caja-cobre", "Consumible Raro (2)"), 13);
  assert.equal(pct("caja-carton", "Monedas de cobre (1d10)"), 9);
  assert.equal(pct("bolsa-olvidada", "Consumible temático (Raro 2)"), 10);
  assert.equal(pct("bolsa-olvidada", "Vacío"), 38, "el resumen sumaba 102 %");
  for (const t of types.values()) {
    assert.equal(t.entries.length, 100);
    assert.equal(t.entries[0].effect.type === "mimic" || t.key === "archivero" || t.key === "maquina-expendedora", true, t.key + ": el 1 sigue siendo el mimic");
  }
  const especial = JSON.parse(fs.readFileSync(path.join(root, "lore/gachas.json"), "utf8"))[0];
  const count = (p) => especial.entries.filter((e) => e.premio === p).length;
  assert.equal(count("Caramelo de Punto Libre"), 20);
  assert.equal(count("Caramelo de Agilidad"), 10);
});

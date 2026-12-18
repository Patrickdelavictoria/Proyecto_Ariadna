// Correcciones del 18 de diciembre de 2026: cierre de pelea repetible, segunda jugada con el dado como premio,
// remodelar el Lobby mientras andan las Virutas y búsqueda de camino que se detiene al llegar.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { setupDemo } from "../src/dev.js";
import { loadLore, newSheet } from "../src/rules.js";
import { rollGacha } from "../src/gachas.js";
import { readMap, mapAction, huellaPlano } from "../src/maps.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const schema = fs.readFileSync(path.join(root, "db/schema.sql"), "utf8");

test("cerrar una pelea no premia dos veces y no se bloquea por una plaza liberada", async () => {
  const origin = "https://mesa.test", sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");
  const DB = openDatabase(":memory:", schema);
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-")) });
  const token = crypto.randomBytes(32).toString("base64url");
  await DB.prepare("INSERT INTO members(email,discord_id) VALUES('admin@example.com','1')").run();
  await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), "1", "admin@example.com", Date.now() + 3600e3).run();
  const dm = "__Host-mesa=" + token;
  const api = async (body) => { const r = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: dm }, body: JSON.stringify(body) })); return { status: r.status, data: await r.json() }; };
  await api({ kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3')").run();
  for (const [seat, name] of [[1, "Vincere"], [2, "Dranx"]]) {
    const st = await api({ kind: "state" });
    const id = [...lore.characters.values()].find((c) => c.name === name).id;
    assert.equal((await api({ kind: "sheet", player: seat, rev: st.data.sheets[seat].rev, op: "adopt", template: id })).status, 200);
  }
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  let r = await api({ kind: "fight", op: "create", name: "Prueba", mode: "tactica", players: [1, 2], enemies: [{ creature: pud.id, n: 1 }] });
  const fight = r.data.fights[0].id;
  await api({ kind: "fight", op: "finish", fight });
  await DB.prepare("DELETE FROM seats WHERE seat=2").run();
  const xp = async () => JSON.parse((await DB.prepare("SELECT sheet FROM character_events WHERE player=1 ORDER BY rev DESC LIMIT 1").first()).sheet).xp;
  r = await api({ kind: "fight", op: "close", fight, xp: 30 });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(await xp(), 30);
  r = await api({ kind: "fight", op: "close", fight, xp: 30 });
  assert.equal(await xp(), 30, "un segundo cierre no vuelve a dar experiencia");
});

test("la segunda jugada pide otro dado si el premio fue el propio dado", async () => {
  const g = JSON.parse(fs.readFileSync(path.join(root, "lore/gachas.json"), "utf8"))[0];
  const row = { id: 1, name: g.name, die: 100, active: 1, entries: JSON.stringify(g.entries.map((e) => ({ n: e.n, premio: "Dado de la Segunda Jugada", cant: e.cant }))) };
  const sql = () => ({ first: async () => row });
  const s = newSheet(); s.vales = { 1: 1 };
  await rollGacha(sql, s, { op: "gacha", gacha: 1 }, lore);
  await assert.rejects(rollGacha(sql, s, { op: "reroll", gacha: 1 }, lore), (e) => e.status === 400 && /otro Dado/.test(e.message));
});

test("remodelar el campamento no falla porque las Virutas se muevan", async () => {
  const DB = openDatabase(":memory:", schema);
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@demo.local", DEMO_MODE: "1" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-")) });
  const warn = console.warn; console.warn = () => {};
  await setupDemo({ DB, app, origin: "http://localhost:3000", adminEmail: "admin@demo.local" });
  console.warn = warn;
  const sql = (q, ...a) => DB.prepare(q).bind(...a);
  const m = await readMap(sql, 1), plano = huellaPlano(m);
  const antes = (await DB.prepare("SELECT tiles FROM maps WHERE place=1").first()).tiles;
  assert.deepEqual(await app.wander(() => 0.3), [1], "las Virutas dieron un paso");
  assert.equal((await DB.prepare("SELECT tiles FROM maps WHERE place=1").first()).tiles, antes, "el paso solo reescribe las fichas");
  await mapAction(sql, { seat: 19, dm: true, b: { op: "campamento", place: 1, rev: m.rev, plano }, lore: app.lore });
  await assert.rejects(mapAction(sql, { seat: 19, dm: true, b: { op: "campamento", place: 1, rev: m.rev, plano: "otro" }, lore: app.lore }), /El mapa cambió/);
});

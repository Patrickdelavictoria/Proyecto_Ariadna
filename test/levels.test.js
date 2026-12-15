import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { MAX_LEVEL, xpForLevel, levelFromXp, levelInfo } from "../src/levels.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");

test("la curva de experiencia y el nivel calculado coinciden", () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 100);
  assert.equal(xpForLevel(3), 300);
  assert.equal(xpForLevel(5), 1000);
  const checks = [[0, 1], [99, 1], [100, 2], [299, 2], [300, 3], [999, 4], [1000, 5], [xpForLevel(MAX_LEVEL), MAX_LEVEL], [xpForLevel(MAX_LEVEL) * 10, MAX_LEVEL]];
  for (const [xp, level] of checks) assert.equal(levelFromXp(xp), level, `${xp} XP`);
  for (let level = 1; level <= MAX_LEVEL; level++) {
    assert.equal(levelFromXp(xpForLevel(level)), level);
    if (level > 1) assert.equal(levelFromXp(xpForLevel(level) - 1), level - 1);
  }
  assert.deepEqual(levelInfo({ level: 3, xp: 350 }), { xp: 350, xpFloor: 300, xpNext: 600 });
  assert.deepEqual(levelInfo({ level: 4 }), { xp: 600, xpFloor: 600, xpNext: 1000 });
  assert.deepEqual(levelInfo({}), { xp: 0, xpFloor: 0, xpNext: null });
});

test("el director otorga experiencia y el personaje sube de nivel con sus bonos raciales", async () => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public") });
  const login = async (email, discordId) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, discordId).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), discordId, email, Date.now() + 3600e3).run();
    return `__Host-mesa=${token}`;
  };
  const api = async (cookie, body) => {
    const response = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    return { status: response.status, data: await response.json() };
  };

  const admin = await login("admin@example.com", "900000000000000001");
  await api(admin, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3')").run();
  const one = await login("discord:2", "2");
  const two = await login("discord:3", "3");

  // Sin raza no hay experiencia.
  let r = await api(admin, { kind: "state" });
  r = await api(admin, { kind: "sheet", player: 2, rev: r.data.sheets[2].rev, op: "xp", amount: 50 });
  assert.equal(r.status, 409);

  // Elegir raza deja al personaje en nivel 1, sin bonos todavía.
  r = await api(one, { kind: "sheet", player: 1, rev: 0, op: "apple" });
  r = await api(one, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "choose", race: r.data.sheets[1].offer[0] });
  let sheet = r.data.sheets[1];
  assert.equal(sheet.level, 1);
  assert.equal(sheet.steps, 0);
  assert.deepEqual([sheet.xp, sheet.xpFloor, sheet.xpNext], [0, 0, 100]);

  const grant = async (amount) => {
    const state = await api(admin, { kind: "state" });
    return api(admin, { kind: "sheet", player: 1, rev: state.data.sheets[1].rev, op: "xp", amount });
  };

  r = await grant(250);
  sheet = r.data.sheets[1];
  assert.deepEqual([sheet.level, sheet.steps, sheet.xp, sheet.xpFloor, sheet.xpNext], [2, 1, 250, 100, 300]);
  assert.match(sheet.log[0].message, /Sube a nivel 2 \(\+1 bono racial\)/);

  r = await grant(100);
  sheet = r.data.sheets[1];
  assert.deepEqual([sheet.level, sheet.steps, sheet.xp], [3, 2, 350]);

  // Un salto grande aplica todos los bonos de golpe.
  r = await grant(1000);
  sheet = r.data.sheets[1];
  assert.deepEqual([sheet.level, sheet.steps, sheet.xp], [5, 4, 1350]);
  assert.match(sheet.log[0].message, /\+2 bonos raciales/);

  // Se puede corregir hacia abajo, pero no por debajo del inicio del nivel.
  r = await grant(-100);
  assert.equal(r.data.sheets[1].xp, 1250);
  assert.equal(r.data.sheets[1].level, 5);
  r = await grant(-500);
  assert.equal(r.status, 400);

  // Validaciones.
  for (const amount of [0, 1.5, "100", 100001, null]) {
    r = await grant(amount);
    assert.equal(r.status, 400, `cantidad ${amount}`);
  }

  // El jugador no puede otorgarse experiencia.
  const view = await api(one, { kind: "state" });
  r = await api(one, { kind: "sheet", player: 1, rev: view.data.sheets[1].rev, op: "xp", amount: 500 });
  assert.equal(r.status, 403);
  assert.equal(view.data.sheets[1].level, 5);
  assert.equal(view.data.sheets[1].xp, 1250);

  // El registro manual de avance sigue siendo coherente con la experiencia.
  const state = await api(admin, { kind: "state" });
  r = await api(admin, { kind: "sheet", player: 1, rev: state.data.sheets[1].rev, op: "progress", level: 6, rank: 2, steps: 5 });
  assert.equal(r.status, 200);
  sheet = r.data.sheets[1];
  assert.deepEqual([sheet.level, sheet.rank, sheet.steps, sheet.xp, sheet.xpFloor], [6, 2, 5, 1500, 1500]);

  // El otro jugador no se ve afectado.
  assert.equal((await api(two, { kind: "state" })).data.sheets[2].level, null);
});

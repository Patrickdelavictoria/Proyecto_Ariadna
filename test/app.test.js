// Prueba de integración: recorre el flujo completo sin pasar por Discord
// (las sesiones se insertan directamente en la base de datos).
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");

const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
const app = createApp({ DB, env: { ADMIN_EMAIL: "Admin@Example.com", DISCORD_CLIENT_ID: "123456789012345678" }, assetsDir: path.join(root, "public") });

async function login(email, discordId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, discordId).run();
  await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), discordId, email, Date.now() + 3600e3).run();
  return `__Host-mesa=${token}`;
}

async function api(cookie, body) {
  const response = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
  return { status: response.status, data: await response.json() };
}

test("sin sesión se muestra la pantalla de acceso y se protegen las rutas", async () => {
  const home = await app.fetch(new Request(origin + "/"));
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Mesa privada/);
  const script = await app.fetch(new Request(origin + "/app.js"));
  assert.match(await script.text(), /Mesa privada/);
  const noSession = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "X-Mesa": "1" }, body: "{}" }));
  assert.equal(noSession.status, 401);
  const login = await app.fetch(new Request(origin + "/jugador"));
  assert.equal(login.status, 303);
  assert.match(login.headers.get("location"), /^https:\/\/discord\.com\/oauth2\/authorize\?/);
});

test("el administrador gestiona plazas e invitaciones y los jugadores completan un turno", async () => {
  const admin = await login("admin@example.com", "900000000000000001");

  const assets = await app.fetch(new Request(origin + "/app.js", { headers: { Cookie: admin } }));
  assert.equal(assets.status, 200);
  assert.match(assets.headers.get("content-type"), /javascript/);

  let r = await api(admin, { kind: "state" });
  assert.equal(r.data.waiting, true);
  assert.equal(r.data.admin, true);

  r = await api(admin, { kind: "assign", target: 19, self: true });
  assert.equal(r.status, 200);
  assert.equal(r.data.seat, 19);

  r = await api(admin, { kind: "invite", player: 0, director: 19 });
  assert.equal(r.status, 200);
  assert.equal(r.data.player, 1);
  assert.match(r.data.link, /^https:\/\/mesa\.test\/invitar#[A-Za-z0-9_-]{43}$/);

  // La aceptación real pasa por Discord; aquí se ocupa la plaza directamente.
  await DB.prepare("INSERT INTO members(email,discord_id) VALUES('discord:900000000000000002','900000000000000002')").run();
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:900000000000000002')").run();
  const player = await login("discord:900000000000000002", "900000000000000002");

  r = await api(player, { kind: "state", pulse: true });
  assert.equal(r.data.seat, 1);
  let fullHp = r.data.sheets[1].max.pv;
  assert.equal(r.data.sheets[1].hp, fullHp);
  assert.deepEqual(r.data.sheets[1].inv.map((i) => i.id), ["bag"], "empieza solo con una mochila");
  assert.equal(r.data.catalog.races.length, 0);
  assert.ok(r.data.sheets[1].porcentajes.raiz.length && r.data.sheets[1].formulas.PV, "quien crea su personaje ve los porcentajes y con qué empezaría");

  // Creación: datos → raíz → cinco razas → 3d6. Sigue siendo humano hasta que come la manzana.
  const sheetOp = async (who, args) => { const x = await api(who, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, ...args }); if (x.status === 200) r = x; return x.status; };
  const crear = (paso, args = {}) => sheetOp(player, { op: "crear", paso, ...args });
  assert.equal(await crear("raiz"), 400, "los pasos van en orden");
  assert.equal(await crear("datos", { name: "Noa", altura: 170, peso: 60 }), 200);
  assert.equal(await crear("raiz"), 200);
  assert.equal(await crear("raiz"), 400, "la raíz se tira una vez");
  assert.equal(await crear("razas"), 200);
  const race = r.data.sheets[1].creacion.razas[0];
  assert.equal(await crear("elegir", { race }), 200);
  assert.equal(await crear("dados"), 200);
  const KEYS = ["FUE", "CON", "AGI", "DES", "INT", "SAB", "CAR"], dados = r.data.sheets[1].creacion.dados;
  assert.equal(await crear("repartir", { stats: Object.fromEntries(KEYS.map((k) => [k, 18])) }), dados.every((v) => v === 18) ? 200 : 400);
  assert.equal(await crear("repartir", { stats: Object.fromEntries(KEYS.map((k, i) => [k, dados[i]])) }), 200);
  assert.ok(!r.data.sheets[1].creacion && !r.data.sheets[1].raza && r.data.sheets[1].name === "Noa" && !r.data.sheets[1].formulas);
  r = await api(admin, { kind: "state" });
  assert.equal(await sheetOp(admin, { op: "give", item: "apple", cant: 1 }), 200);
  r = await api(player, { kind: "state" });
  assert.equal(await sheetOp(player, { op: "apple" }), 200);
  r = await api(player, { kind: "state" });
  fullHp = r.data.sheets[1].max.pv;
  assert.equal(r.data.sheets[1].hp, fullHp);
  assert.equal(r.data.sheets[1].raza, r.data.catalog.races.find((x) => x.id === race).name);
  assert.ok(r.data.sheets[1].bonos.length > 0, "la raza suma su bono inicial");
  assert.equal(r.data.sheets[1].offer.length, 0);

  // Acción → tirada → resolución del DM
  r = await api(player, { kind: "act", action: "Escucho con atención el zumbido de los fluorescentes", last: 0 });
  assert.equal(r.status, 200);
  const seq = r.data.turns.at(-1).seq;
  r = await api(player, { kind: "roll", seq });
  assert.ok(r.data.turns.at(-1).roll >= 1 && r.data.turns.at(-1).roll <= 20);

  r = await api(admin, { kind: "state" });
  assert.equal(r.data.turns.length, 1);
  assert.equal(r.data.turns[0].skill, "Percepción");
  r = await api(admin, { kind: "resolve", seq, final: "Distingues pasos a tu izquierda.", damage: 7 });
  assert.equal(r.status, 200);
  assert.equal(r.data.turns.length, 0);

  r = await api(player, { kind: "state" });
  assert.equal(r.data.sheets[1].hp, fullHp - 7);
  assert.equal(r.data.turns[0].final, "Distingues pasos a tu izquierda.");

  // El registro general refleja la actividad
  r = await api(admin, { kind: "audit", player: 0, filter: "" });
  assert.equal(r.status, 200);
  const kinds = new Set(r.data.events.map((e) => e.kind));
  for (const kind of ["action", "roll", "decision", "sheet", "account"]) assert.ok(kinds.has(kind), "falta " + kind);

  // Un jugador no puede usar acciones de dirección
  r = await api(player, { kind: "audit" });
  assert.equal(r.status, 403);
  r = await api(player, { kind: "invite", player: 2, director: 19 });
  assert.equal(r.status, 403);
});

test("las peticiones de otro origen se rechazan", async () => {
  const admin = await login("admin@example.com", "900000000000000001");
  const response = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: "https://otro.test", Cookie: admin }, body: JSON.stringify({ kind: "state" }) }));
  assert.equal(response.status, 403);
});

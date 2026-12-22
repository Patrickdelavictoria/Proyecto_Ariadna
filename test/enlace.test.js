// Vincular Godot: la web da un código de un solo uso y Godot lo cambia por su propia sesión (src/enlace.js).
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { normalizar, limitador, VIDA_CODIGO } from "../src/enlace.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");

function mesa() {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com", DISCORD_CLIENT_ID: "123456789012345678" }, assetsDir: path.join(root, "public") });
  return { DB, app };
}
async function jugador(DB, seat, id) {
  const email = "discord:" + id, token = crypto.randomBytes(32).toString("base64url");
  await DB.prepare("INSERT INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(seat, email).run();
  await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), id, email, Date.now() + 3600e3).run();
  return "__Host-mesa=" + token;
}
const api = async (app, cookie, body) => {
  const r = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
  return { status: r.status, data: await r.json() };
};
// Como Godot: sin cookie, con Origin y X-Mesa. Devuelve la cookie de la sesión nueva, si la hubo.
async function canje(app, codigo, extra = {}) {
  const r = await app.fetch(new Request(origin + "/godot/enlace", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, ...extra }, body: JSON.stringify({ codigo }) }));
  const cookie = r.headers.get("set-cookie") || "";
  return { status: r.status, data: await r.json(), cookie: cookie.split(";")[0], crudo: cookie };
}

test("el código se canjea una vez por una sesión de la misma cuenta", async () => {
  const { DB, app } = mesa();
  const web = await jugador(DB, 3, "900000000000000003");
  const pedido = await api(app, web, { kind: "enlace" });
  assert.equal(pedido.status, 200);
  assert.match(pedido.data.codigo, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(pedido.data.expira - Date.now() <= VIDA_CODIGO);
  assert.equal((await DB.prepare("SELECT count(*) n FROM godot_links WHERE digest=?").bind(pedido.data.codigo).first()).n, 0, "solo se guarda la huella");

  const godot = await canje(app, pedido.data.codigo.toLowerCase().replaceAll("-", " "));
  assert.equal(godot.status, 200);
  assert.match(godot.crudo, /^__Host-mesa=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=43200$/);
  assert.notEqual(godot.cookie, web, "Godot tiene su propia sesión");
  const estado = await api(app, godot.cookie, { kind: "state" });
  assert.equal(estado.status, 200);
  assert.equal(estado.data.seat, 3);

  const otra = await canje(app, pedido.data.codigo);
  assert.equal(otra.status, 410, "un solo uso");
  assert.equal(otra.cookie, "");
});

test("un código vencido, inventado o reemplazado no abre sesión", async () => {
  const { DB, app } = mesa();
  const web = await jugador(DB, 4, "900000000000000004");
  const viejo = (await api(app, web, { kind: "enlace" })).data.codigo;
  const nuevo = (await api(app, web, { kind: "enlace" })).data.codigo;
  assert.equal((await canje(app, viejo)).status, 410, "pedir otro anula el anterior");

  await DB.prepare("UPDATE godot_links SET expires=?").bind(Date.now() - 1).run();
  assert.equal((await canje(app, nuevo)).status, 410, "vencido");
  assert.equal((await DB.prepare("SELECT count(*) n FROM godot_links").first()).n, 0, "los vencidos se borran");

  assert.equal((await canje(app, "AAAA-BBBB-CCCC")).status, 410, "inventado");
  assert.equal((await canje(app, "'; DROP TABLE sessions; --")).status, 410, "con otra forma ni llega a la base");
  assert.equal((await DB.prepare("SELECT count(*) n FROM sessions").first()).n, 1, "solo la sesión de la web");
});

test("la sesión sale del código y no de quien lo canjea: cada quien ve solo lo suyo", async () => {
  const { DB, app } = mesa();
  const ana = await jugador(DB, 1, "900000000000000001");
  const beto = await jugador(DB, 2, "900000000000000002");
  const codigo = (await api(app, ana, { kind: "enlace" })).data.codigo;
  // Aunque la petición traiga la cookie de Beto, la sesión nueva es la de Ana.
  const godot = await canje(app, codigo, { Cookie: beto });
  assert.equal(godot.status, 200);
  const estado = await api(app, godot.cookie, { kind: "state" });
  assert.equal(estado.data.seat, 1);
  assert.deepEqual(Object.keys(estado.data.sheets), ["1"], "no recibe la ficha de Beto");
  const ajena = await api(app, godot.cookie, { kind: "state", activeSeat: 2, mapShape: "" });
  assert.equal(ajena.data.seat, 1);
  assert.equal((await api(app, godot.cookie, { kind: "sheet", player: 2, rev: 0, op: "note", text: "x" })).status >= 400, true, "no actúa sobre la ficha de Beto");

  // Si la cuenta de Ana deja de estar ligada a ese Discord, su código ya no sirve.
  const otro = (await api(app, ana, { kind: "enlace" })).data.codigo;
  await DB.prepare("UPDATE members SET discord_id='900000000000000009' WHERE email='discord:900000000000000001'").run();
  assert.equal((await canje(app, otro)).status, 410);
});

test("el canje exige la forma de Godot y se cierra tras muchos fallos", async () => {
  const { DB, app } = mesa();
  const web = await jugador(DB, 5, "900000000000000005");
  const codigo = (await api(app, web, { kind: "enlace" })).data.codigo;
  const sinMesa = await app.fetch(new Request(origin + "/godot/enlace", { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify({ codigo }) }));
  assert.equal(sinMesa.status, 403);
  assert.equal((await canje(app, codigo, { Origin: "https://otra.test" })).status, 403, "desde otra página no");
  const get = await app.fetch(new Request(origin + "/godot/enlace"));
  assert.equal(get.status, 403);
  assert.equal((await api(app, "", { kind: "enlace" })).status, 401, "pedir un código exige sesión");

  for (let i = 0; i < 30; i++) await canje(app, "AAAA-BBBB-CCC" + "DEFGHJKLMNPQRSTUVWXYZ23456789"[i % 29]);
  assert.equal((await canje(app, codigo)).status, 429, "cerrado tras 30 fallos");
});

test("forma del código y ventana del limitador", () => {
  assert.equal(normalizar(" abcd-efgh-jkmn "), "ABCDEFGHJKMN");
  assert.equal(normalizar("ABCD-EFGH-JKL1"), "", "sin 1, 0, I ni O");
  assert.equal(normalizar({}), "");
  const l = limitador({ fallos: 2, ventana: 1000 });
  l.fallo(0); l.fallo(10);
  assert.equal(l.cerrado(500), true);
  assert.equal(l.cerrado(1011), false, "se abre al pasar la ventana");
});

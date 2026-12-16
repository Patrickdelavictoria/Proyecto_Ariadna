// Dados: el jugador solo tira cuando una acción lo pide o su DM le pide una tirada.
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

async function mesa() {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-dados-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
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
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(7,'discord:3')").run();
  const p1 = await login("discord:2", "2"), other = await login("discord:3", "3");
  return { api, dm, p1, other, done: () => fs.rmSync(uploadsDir, { recursive: true, force: true }) };
}

test("dados: sin petición del DM el jugador no tira; con ella tira lo que pidió el DM", async () => {
  const { api, dm, p1, other, done } = await mesa();
  let r;
  // Bandeja de dados: el jugador no tira por su cuenta; solo cuando su DM se lo pide.
  r = await api(p1, { kind: "dice", count: 2, sides: 6, mod: 3, label: "Percepción" });
  assert.equal(r.status, 403, "sin petición del DM no hay tirada libre");
  assert.equal((await api(p1, { kind: "state" })).data.dice.length, 0);
  assert.deepEqual((await api(p1, { kind: "state" })).data.diceRequests, []);
  // Ni el jugador pide tiradas ni el DM puede pedírselas a quien no es de su grupo.
  assert.equal((await api(p1, { kind: "dice", op: "request", players: [1], count: 1, sides: 20 })).status, 403);
  assert.equal((await api(dm, { kind: "dice", op: "request", players: [7], count: 1, sides: 20 })).status, 403);
  assert.equal((await api(dm, { kind: "dice", op: "request", players: [1], count: 1, sides: 7 })).status, 400);
  r = await api(dm, { kind: "dice", op: "request", players: [1], count: 2, sides: 6, mod: 3, label: "Percepción" });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.diceRequests.length, 1, "el DM ve su petición pendiente");
  let req = (await api(p1, { kind: "state" })).data.diceRequests;
  assert.deepEqual(req.map((x) => [x.expr, x.label]), [["2d6+3", "Percepción"]]);
  assert.equal((await api(other, { kind: "state" })).data.diceRequests.length, 0, "otro jugador no la ve");
  assert.equal((await api(other, { kind: "dice", request: req[0].id })).status, 409, "la petición es de otro");
  // El jugador tira con los dados que pidió el DM, aunque mande otros.
  r = await api(p1, { kind: "dice", request: req[0].id, count: 20, sides: 100, mod: 999 });
  assert.equal(r.status, 200, r.data.error);
  const roll = r.data.dice[0];
  assert.equal(roll.expr, "2d6+3");
  assert.equal(roll.label, "Percepción");
  assert.equal(roll.total, roll.detail[0] + roll.detail[1] + 3);
  assert.deepEqual(r.data.diceRequests, [], "ya no está pendiente");
  assert.equal((await api(p1, { kind: "dice", request: req[0].id })).status, 409, "una petición, una tirada");
  assert.equal((await api(dm, { kind: "state" })).data.dice[0].id, roll.id, "el resultado le llega al DM");
  assert.equal((await api(other, { kind: "state" })).data.dice.length, 0);
  // El DM puede retirar una petición antes de que se tire.
  await api(dm, { kind: "dice", op: "request", players: [1], count: 1, sides: 20, label: "Iniciativa" });
  req = (await api(dm, { kind: "state" })).data.diceRequests;
  r = await api(dm, { kind: "dice", op: "cancel", request: req[0].id });
  assert.equal(r.status, 200, r.data.error);
  assert.deepEqual((await api(p1, { kind: "state" })).data.diceRequests, []);
  assert.equal((await api(p1, { kind: "dice", request: req[0].id })).status, 409);
  // El DM sigue tirando libremente, en público o en secreto.
  r = await api(dm, { kind: "dice", count: 1, sides: 20, private: true, label: "Secreta" });
  assert.equal((await api(p1, { kind: "state" })).data.dice.some((d) => d.label === "Secreta"), false);
  r = await api(dm, { kind: "dice", count: 1, sides: 20, label: "Pública" });
  assert.equal((await api(p1, { kind: "state" })).data.dice.some((d) => d.label === "Pública"), true);
  assert.equal((await api(dm, { kind: "dice", count: 1, sides: 7 })).status, 400);

  done();
});

test("dados: el D20 de la mesa solo se tira después de enviar una acción, y una vez", async () => {
  const { api, p1, done } = await mesa();
  assert.equal((await api(p1, { kind: "roll", seq: 1 })).status, 409, "sin acción no hay D20");
  let r = await api(p1, { kind: "act", action: "Miro el pasillo con la linterna", last: 0 });
  assert.equal(r.status, 200, r.data.error);
  const seq = r.data.turns.at(-1).seq;
  r = await api(p1, { kind: "roll", seq });
  assert.equal(r.status, 200, r.data.error);
  const d20 = r.data.turns.at(-1).roll;
  assert.ok(d20 >= 1 && d20 <= 20);
  assert.equal((await api(p1, { kind: "roll", seq })).status, 409, "no se repite");
  done();
});

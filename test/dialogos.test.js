// Diálogos con NPC editables por los DM, puertas que cruzan de nivel y caída por un agujero.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { cleanDialog } from "../src/dialogos.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const plan = JSON.parse(fs.readFileSync(path.join(root, "lore/niveles/0.json"), "utf8"));

async function table() {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-dlg-")) });
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(crypto.createHash("sha256").update(token).digest("base64url"), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const get = (cookie, url) => app.fetch(new Request(origin + url, { headers: { Cookie: cookie } }));
  const api = async (cookie, body, status = 200) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data.error || body));
    return data;
  };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  await api(dm, { kind: "sheet", player: 1, rev: 0, op: "move", place: 1 });
  const map = async (place = 1) => (await api(dm, { kind: "state", mapPlace: place })).map;
  const put = async (x, y) => api(dm, { kind: "map", place: 1, op: "move", token: (await map()).tokens.find((t) => t.seat === 1).id, x, y });
  return { DB, dm, p1, api, get, map, put };
}

test("el diálogo se valida al guardarlo", () => {
  const ok = { inicio: "a", conocido: "zz", nodos: [{ id: "a", texto: " Hola ", cara: "rara", opciones: [{ texto: "Adiós", a: "" }] }] };
  assert.deepEqual(cleanDialog(ok), { inicio: "a", conocido: "", nodos: [{ id: "a", texto: "Hola", cara: "neutral", opciones: [{ texto: "Adiós", a: "", si: "", efecto: "" }] }] });
  assert.equal(cleanDialog({ inicio: "a", conocido: "", nodos: [{ id: "a", texto: "No es que me importes.", cara: "tsundere", opciones: [] }] }).nodos[0].cara, "tsundere");
  assert.equal(cleanDialog({ nodos: [] }), null);
  const bad = (f) => { const d = structuredClone(ok); f(d.nodos[0], d); assert.throws(() => cleanDialog(d), { status: 400 }); };
  bad((n) => { n.texto = " "; }); bad((n) => { n.opciones[0].a = "nada"; }); bad((n) => { n.opciones[0].si = "constructor"; });
  bad((n) => { n.opciones[0].efecto = "Dios"; }); bad((n, d) => { d.nodos.push(n); }); bad((n) => { n.texto = "x".repeat(701); });
  for (const d of Object.values(JSON.parse(fs.readFileSync(path.join(root, "lore/dialogos.json"), "utf8")))) assert.deepEqual(cleanDialog(d), d, "los de ejemplo ya están limpios");
});

test("conversación: cercanía, presentarse, condiciones y respuestas que el jugador no puede forzar", async () => {
  const { dm, p1, api, get, map, put } = await table();
  const npc = (await map()).tokens.find((t) => t.name === "Brando"), say = (b, status) => api(p1, { kind: "talk", ...b }, status);
  await say({ op: "open", token: npc.id }, 409);
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [npc.x + x, npc.y + y]);
  for (const [x, y] of spot) { try { await put(x, y); break; } catch { /* ocupada */ } }

  let { talk } = await say({ op: "open", token: npc.id });
  assert.deepEqual([talk.name, talk.img, talk.known], ["Desconocido", "", false]);
  assert.ok(talk.options.every((o) => Object.keys(o).every((k) => ["i", "text", "fin", "presenta"].includes(k))), "no viajan condiciones, efectos ni destinos: solo si termina la charla o se presenta");
  await say({ op: "choose", token: npc.id, node: "entrenar", i: 0 }, 409);
  await say({ op: "choose", token: npc.id, node: "hola", i: 9 }, 409);
  ({ talk } = await say({ op: "choose", token: npc.id, node: "hola", i: 0 }));
  assert.equal(talk.name, "Brando"); assert.match(talk.img, /&?v=|cara=/); assert.doesNotMatch(talk.text, /\{nombre\}/);
  assert.equal((await api(p1, { kind: "state" })).npcs.find((n) => n.name === "Brando").relation, "Neutral", "ya se conocen");

  // Conocido: empieza en otra parte; «Enséñame a pelear» es solo para amistades.
  ({ talk } = await say({ op: "open", token: npc.id }));
  assert.equal(talk.node, "vuelta");
  assert.ok(!talk.options.some((o) => /pelear/.test(o.text)));
  await say({ op: "choose", token: npc.id, node: "vuelta", i: 2 }, 409);
  await api(dm, { kind: "npc", op: "link", npc: npc.npc, player: 1, relation: "Aliado", note: "Vieja amistad" });
  ({ talk } = await say({ op: "open", token: npc.id }));
  assert.ok(talk.options.some((o) => /pelear/.test(o.text)));

  // Editor: solo DM, con control de versiones y arte por expresión.
  await api(p1, { kind: "npc", op: "dialogGet", id: npc.npc }, 403);
  const { data } = await api(dm, { kind: "npc", op: "dialogGet", id: npc.npc });
  data.dialog.nodos.find((n) => n.id === "vuelta").opciones.unshift({ texto: "Me traicionaste.", a: "", si: "", efecto: "Hostil" });
  await api(dm, { kind: "npc", op: "dialog", id: npc.npc, updated: data.updated, dialog: data.dialog, faces: { alegre: "up-no.webp" } }, 400);
  await api(dm, { kind: "npc", op: "dialog", id: npc.npc, updated: data.updated, dialog: data.dialog });
  await api(dm, { kind: "npc", op: "dialog", id: npc.npc, updated: data.updated, dialog: null }, 409);
  await say({ op: "open", token: npc.id });
  assert.equal((await say({ op: "choose", token: npc.id, node: "vuelta", i: 0 })).talk, null);
  const link = (await api(p1, { kind: "state" })).npcs.find((n) => n.name === "Brando");
  assert.deepEqual([link.relation, link.note], ["Hostil", "Vieja amistad"], "cambia la relación y conserva la nota del DM");
  assert.equal(link.dialog, undefined);
  assert.equal((await get(p1, "/npc/" + npc.npc + "?cara=alegre")).status, 200, "sin arte de esa expresión se sirve el retrato normal");

  // Sin diálogo: la ventana se abre vacía para que responda el DM.
  const now = (await api(dm, { kind: "npc", op: "dialogGet", id: npc.npc })).data;
  await api(dm, { kind: "npc", op: "dialog", id: npc.npc, updated: now.updated, dialog: null });
  ({ talk } = await say({ op: "open", token: npc.id }));
  assert.deepEqual([talk.text, talk.options], ["", []]);
});

test("puertas: la del plano cruza sola, sin revelar destinos, y las demás piden al DM", async () => {
  const { dm, p1, api, map, put } = await table();
  const full = await map(), four = full.doors.find((d) => d.x === 93 && d.y === 9), cross = (b, status) => api(p1, { kind: "map", op: "cross", place: 1, ...b }, status);
  assert.deepEqual(full.doors.map((d) => d.to), [2, 3]);
  await cross({ x: 93, y: 9 }, 400); // lejos
  await put(92, 9);
  const mine = (await api(p1, { kind: "state" })).map;
  assert.deepEqual(mine.doors, [{ x: 93, y: 9 }], "solo la explorada y sin decir a dónde lleva");
  const door = (b, status) => api(dm, { kind: "map", op: "door", place: 1, ...b }, status);
  await api(p1, { kind: "map", op: "door", place: 1, x: 93, y: 9, to: 4 }, 403);
  await door({ x: 5, y: 24, to: 2 }, 400); await door({ x: 93, y: 9, to: 1 }, 400); await door({ x: 93, y: 9, to: 99 }, 404);
  await door({ x: 93, y: 9, to: four.to, locked: true });
  assert.deepEqual((await api(p1, { kind: "state" })).map.doors, []);
  await cross({ x: 93, y: 9 }, 409);
  await door({ x: 93, y: 9, to: four.to, locked: false });
  assert.equal((await map()).doors.length, 2, "editar una conserva las demás del plano");

  // Puerta de vuelta del plano del Nivel 4 (lore/niveles/4.json): se aparece junto a ella.
  const four4 = JSON.parse(fs.readFileSync(path.join(root, "lore/niveles/4.json"), "utf8")), [gate] = four4.doors;
  const other = await map(2);
  assert.deepEqual(other.doors, [{ x: gate.x, y: gate.y, to: 1, locked: false }], "el plano trae la puerta al Nivel 0");
  const state = await cross({ x: 93, y: 9 });
  assert.equal(state.place.id, 2);
  const me = state.map.tokens.find((t) => t.mine);
  assert.ok(Math.abs(me.x - gate.x) <= 1 && Math.abs(me.y - gate.y) <= 1, "aparece junto a la puerta de vuelta");
  assert.equal(state.map.fog[me.y * other.cols + me.x], "1");
  assert.deepEqual(state.map.doors, [{ x: gate.x, y: gate.y }], "la ve sin saber a dónde lleva");
  assert.ok(!(await map()).tokens.some((t) => t.seat === 1));
  await cross({ x: 93, y: 9 }, 403);
  const back = await api(p1, { kind: "map", op: "cross", place: 2, x: gate.x, y: gate.y });
  assert.equal(back.place.id, 1);
  const home = back.map.tokens.find((t) => t.mine);
  assert.ok(Math.abs(home.x - 93) <= 1 && Math.abs(home.y - 9) <= 1);

  // Lo mismo con el Nivel 6: ida por la puerta del Lobby y vuelta por la del diner.
  const six = JSON.parse(fs.readFileSync(path.join(root, "lore/niveles/6.json"), "utf8")).doors[0];
  await put(92, 15);
  const diner = await cross({ x: 93, y: 15 });
  assert.equal(diner.place.id, 3);
  const guest = diner.map.tokens.find((t) => t.mine);
  assert.ok(Math.abs(guest.x - six.x) <= 1 && Math.abs(guest.y - six.y) <= 1);
  const again = await api(p1, { kind: "map", op: "cross", place: 3, x: six.x, y: six.y });
  assert.equal(again.place.id, 1);
  const lobby = again.map.tokens.find((t) => t.mine);
  assert.ok(Math.abs(lobby.x - 93) <= 1 && Math.abs(lobby.y - 15) <= 1);
});

test("el agujero dice de dónde se cayó, para poder animarlo", async () => {
  const { map, put } = await table();
  const i = [...plan.props].indexOf("6"), hole = { x: i % plan.cols, y: Math.floor(i / plan.cols) };
  await put(hole.x, hole.y);
  const t = (await map()).tokens.find((x) => x.seat === 1);
  assert.deepEqual(t.from, hole); assert.notDeepEqual({ x: t.x, y: t.y }, hole);
});

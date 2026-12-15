// Catálogo editable por los DM: objetos, criaturas, recetas, contenedores y reglas.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { parseTable, tableText } from "../src/content.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");

async function setup() {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-content-"));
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
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  const cat = async () => (await api(dm, { kind: "state" })).data.catalog;
  return { api, dm, p1, cat, app };
}

test("catálogo: el DM crea, edita, borra y restaura objetos; el jugador no puede", async () => {
  const { api, dm, p1, cat } = await setup();
  const before = (await cat()).items.length;
  assert.equal((await api(p1, { kind: "content", op: "save", type: "item", data: { nombre: "Trampa" } })).status, 403);

  const made = await api(dm, { kind: "content", op: "save", type: "item", data: { nombre: "Lanza de Hueso", tipo: "Arma", rareza: "Raro", slot: "dosmanos", dano_base: "2d6", bonos: [{ stat: "ATKF", val: 4 }], habilidades: [{ name: "Estocada", tipo: "fisico", base: "1d8 + 2" }] } });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const id = made.data.saved;
  let c = await cat();
  assert.equal(c.items.length, before + 1);
  const lanza = c.items.find((i) => i.id === id);
  assert.equal(lanza.slot, "dosmanos");
  assert.ok(lanza.edit.created);

  // Fórmulas inválidas y nombres repetidos se rechazan.
  assert.match((await api(dm, { kind: "content", op: "save", type: "item", data: { nombre: "Mala", dano_base: "2d6 +" } })).data.error, /Daño base/);
  assert.match((await api(dm, { kind: "content", op: "save", type: "item", data: { nombre: "lanza de hueso" } })).data.error, /Ya existe/);
  assert.match((await api(dm, { kind: "content", op: "save", type: "item", data: { nombre: "X", habilidades: [{ name: "Rara", base: "eval(1)" }] } })).data.error, /Rara/);

  // El objeto nuevo se puede dar a un jugador y equipar.
  const s = (await api(dm, { kind: "state" })).data.sheets[1];
  const given = await api(dm, { kind: "sheet", player: 1, rev: s.rev, op: "give", item: id, cant: 1 });
  assert.equal(given.status, 200, JSON.stringify(given.data));
  // No se puede borrar mientras alguien lo tiene.
  const full = (await api(dm, { kind: "content", op: "get", type: "item", id })).data.data;
  assert.equal(full.habilidades[0].name, "Estocada");
  assert.equal((await api(dm, { kind: "content", op: "delete", type: "item", id: String(id) })).status, 409);

  // Editar un original y restaurarlo.
  const orig = c.items.find((i) => i.nombre === "Escudo de Plástico");
  const data = (await api(dm, { kind: "content", op: "get", type: "item", id: orig.id })).data.data;
  const ed = await api(dm, { kind: "content", op: "save", type: "item", id: orig.id, updated: 0, data: { ...data, bonos: [{ stat: "DEFF", val: 9 }] } });
  assert.equal(ed.status, 200, JSON.stringify(ed.data));
  c = await cat();
  const edited = c.items.find((i) => i.id === orig.id);
  assert.deepEqual(edited.bonos.map((b) => b.val), [9]);
  assert.ok(edited.edit.edited && !edited.edit.created);
  // Guardar con una versión vieja avisa del conflicto.
  assert.equal((await api(dm, { kind: "content", op: "save", type: "item", id: orig.id, updated: 0, data })).status, 409);
  assert.equal((await api(dm, { kind: "content", op: "restore", type: "item", id: orig.id, updated: edited.edit.updated })).status, 200);
  assert.deepEqual((await cat()).items.find((i) => i.id === orig.id).bonos.map((b) => b.val), [6]);

  // Borrar un original lo oculta; restaurarlo lo devuelve.
  const del = await api(dm, { kind: "content", op: "delete", type: "item", id: orig.id });
  assert.equal(del.status, 200, JSON.stringify(del.data));
  assert.ok(!(await cat()).items.some((i) => i.id === orig.id));
  await api(dm, { kind: "content", op: "restore", type: "item", id: orig.id });
  assert.ok((await cat()).items.some((i) => i.id === orig.id));

  // Los objetos con efecto programado conservan su efecto al editarlos.
  const nivel = (await api(dm, { kind: "content", op: "get", type: "item", id: "caramelo_nivel" })).data.data;
  await api(dm, { kind: "content", op: "save", type: "item", id: "caramelo_nivel", data: { ...nivel, efecto: null, descripcion: "Nuevo texto" } });
  const again = (await cat()).items.find((i) => i.id === "caramelo_nivel");
  assert.equal(again.descripcion, "Nuevo texto");
  assert.deepEqual(again.efecto, { nivel: 1 });
});

test("catálogo: criaturas, recetas, contenedores y reglas", async () => {
  const { api, dm, cat } = await setup();
  const cr = await api(dm, { kind: "content", op: "save", type: "creature", data: { nombre: "Grapadragón", nivel: 3, stats: { FUE: 14, CON: 12, AGI: 9 }, habilidades: [{ nombre: "Grapa", tipo: "fisico", dano_base: "1d6" }], loot: [{ objeto: "Chatarra", cantidad: "1-3", probabilidad: "50%" }] } });
  assert.equal(cr.status, 200, JSON.stringify(cr.data));
  const g = (await cat()).creatures.find((x) => x.id === cr.data.saved);
  assert.equal(g.stats.FUE, 14);
  assert.deepEqual(g.habilidades, ["Grapa"]);
  assert.equal(g.loot[0].max, 3);

  const rec = await api(dm, { kind: "content", op: "save", type: "recipe", data: { nombre: "Lanza", ingredientes: [{ objeto: "Chatarra", cant: 2 }], resultado: { objeto: "Lanza", cant: 1 } } });
  assert.equal(rec.status, 200);
  assert.ok((await cat()).recipes.some((r) => r.id === rec.data.saved));

  // Contenedores: la tabla tiene que cubrir el d100 completo.
  assert.match((await api(dm, { kind: "content", op: "save", type: "loot", data: { name: "Locker", table: "1-50: Nada" } })).data.error, /Faltan/);
  assert.match((await api(dm, { kind: "content", op: "save", type: "loot", data: { name: "Locker", table: "1-60: Nada\n50-100: Mimic" } })).data.error, /repetido/);
  const lk = await api(dm, { kind: "content", op: "save", type: "loot", data: { name: "Locker Oxidado", cost: { energia: 2 }, once: true, table: "1: Mimic\n2-70: Nada\n71-100: 1d6 monedas de plata" } });
  assert.equal(lk.status, 200, JSON.stringify(lk.data));
  assert.equal(lk.data.saved, "locker-oxidado");
  const locker = (await cat()).loot.find((t) => t.key === "locker-oxidado");
  assert.deepEqual(locker.summary.map((x) => x.pct), [69, 30, 1]);
  assert.ok(lk.data.loot.some((t) => t.key === "locker-oxidado"), "los jugadores ven el contenedor nuevo");

  // Reglas: se prueban antes de guardar y se pueden restaurar.
  const rules = (await cat()).rules;
  assert.match((await api(dm, { kind: "content", op: "save", type: "rules", data: { formulas: { ...rules.formulas, PV: "20 + 3*VIDA" }, rules: rules.rules } })).data.error, /Vida máxima/);
  const ok = await api(dm, { kind: "content", op: "save", type: "rules", data: { formulas: rules.formulas, rules: { ...rules.rules, esquiva: "d(100) + floor(B.ESQ/10) - floor(A.PREF/10)" } } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.match((await cat()).rules.rules.esquiva, /A.PREF/);
  await api(dm, { kind: "content", op: "restore", type: "rules" });
  assert.equal((await cat()).rules.rules.esquiva, rules.rules.esquiva);
});

test("catálogo: la tabla del d100 se lee y se vuelve a escribir igual", () => {
  const t = "1: Mimic\n2-40: Nada\n41-100: Consumible Común (1)";
  assert.equal(tableText(parseTable(t)), t);
});

test("sonido: el DM sube pistas y las asigna; los jugadores solo reciben la de su nivel", async () => {
  const { api, dm, p1, app } = await setup();
  const mesa = origin;
  // Una cabecera de MP3 mínima basta para reconocer el formato.
  const mp3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0, ...new Array(200).fill(0)]);
  const up = async (cookie, body) => {
    const res = await app.fetch(new Request(mesa + "/api/audio", { method: "POST", headers: { "Content-Type": "audio/mpeg", "X-Mesa": "1", Origin: mesa, Cookie: cookie }, body }));
    return { status: res.status, data: await res.json() };
  };
  assert.equal((await up(p1, mp3)).status, 403);
  assert.equal((await up(dm, new Uint8Array([1, 2, 3, 4]))).status, 400);
  const ok = await up(dm, mp3);
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  const file = ok.data.audio;
  assert.match(file, /^snd-[0-9a-f]{24}\.mp3$/);
  // Se sirve con rangos y solo con sesión.
  const part = await app.fetch(new Request(mesa + "/sonido/" + file, { headers: { Cookie: p1, Range: "bytes=0-9" } }));
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 10);
  const anon = await app.fetch(new Request(mesa + "/sonido/" + file));
  assert.ok(!(anon.headers.get("content-type") || "").startsWith("audio/"), "sin sesión no se entrega el audio");

  const state = (await api(dm, { kind: "state" })).data;
  const place = state.places[0].id, other = state.places[1].id;
  assert.match((await api(dm, { kind: "content", op: "save", type: "sound", data: { pistas: { pelea: "snd-" + "0".repeat(24) + ".mp3" } } })).data.error, /no está disponible/);
  const saved = await api(dm, { kind: "content", op: "save", type: "sound", data: { pistas: { pelea: file, gachas: "" }, niveles: { [place]: file, [other]: file, 999999: file }, nombres: { [file]: "Batalla.mp3" }, volumen: { [file]: 0.5 } } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.sound.pistas.pelea.url, "/sonido/" + file);
  assert.equal(saved.data.sound.pistas.pelea.vol, 0.5);
  assert.deepEqual(Object.keys(saved.data.sound.config.niveles).sort(), [String(place), String(other)].sort());
  // El jugador (sin nivel asignado) no recibe la lista de niveles ni la configuración.
  const mine = (await api(p1, { kind: "state" })).data.sound;
  assert.equal(mine.config, undefined);
  assert.deepEqual(mine.niveles, {});
  assert.equal(mine.pistas.pelea.url, "/sonido/" + file);
});

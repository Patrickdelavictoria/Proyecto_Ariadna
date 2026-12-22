// Ariadna Core · conflictos de revisión. El mapa, la pelea y las fichas se guardan por separado y cada guardado
// comprueba su revisión. Aquí otro escritor cambia una de ellas justo antes de que la pelea guarde, y se comprueba
// que la jugada se repite entera sin cobrar dos veces los PM ni dar dos veces el botín o la experiencia.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { loadLore } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");

// Base en memoria con un punto de intercepción: antes(/patrón/, fn) ejecuta fn una vez,
// justo antes de la primera consulta que coincida (así «otro dispositivo» escribe en medio).
function baseConTrampas() {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const trampas = [];
  const dispara = async (q) => {
    for (const t of trampas) if (!t.hecha && t.re.test(q) && (!t.cuando || t.cuando())) { t.hecha = true; await t.fn(); }
  };
  const envuelve = (st, q) => ({
    bind: (...a) => envuelve(st.bind(...a), q),
    first: async () => { await dispara(q); return st.first(); },
    all: async () => { await dispara(q); return st.all(); },
    run: async () => { await dispara(q); return st.run(); },
    execute: () => st.execute()
  });
  const proxy = { prepare: (q) => envuelve(DB.prepare(q), q), batch: (s) => DB.batch(s), close: () => DB.close() };
  const antes = (re, fn, cuando) => { const t = { re, fn, cuando, hecha: false }; trampas.push(t); return t; };
  return { DB, proxy, antes };
}

async function mesa() {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-conflictos-"));
  const raw = JSON.parse(fs.readFileSync(path.join(root, "lore/maple.json"), "utf8"));
  raw.rules = { ...raw.rules, esquiva: "0", rescate: "0", tirada: "10" };
  const loreFile = path.join(uploadsDir, "lore.json");
  fs.writeFileSync(loreFile, JSON.stringify(raw));
  const { DB, proxy, antes } = baseConTrampas();
  const app = createApp({ DB: proxy, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir, loreFile });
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
  const ok = async (...a) => { const r = await api(...a); assert.equal(r.status, 200, r.data.error); return r.data; };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3')").run();
  const p1 = await login("discord:2", "2"), p2 = await login("discord:3", "3");
  const templates = (await ok(dm, { kind: "state" })).templates, place = 2;
  for (const [seat, name] of [[1, "Vincere"], [2, "Dranx"]]) {
    const rev = async () => (await ok(dm, { kind: "state" })).sheets[seat].rev;
    await ok(dm, { kind: "sheet", player: seat, rev: await rev(), op: "adopt", template: templates.find((t) => t.name === name).id });
    await ok(dm, { kind: "sheet", player: seat, rev: await rev(), op: "move", place });
  }
  const fila = (q, ...a) => DB.prepare(q).bind(...a).first();
  const ficha = async (p) => JSON.parse((await fila("SELECT sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", p)).sheet);
  const done = () => fs.rmSync(uploadsDir, { recursive: true, force: true });
  return { DB, antes, api, ok, dm, who: { 1: p1, 2: p2 }, place, fila, ficha, done };
}

// Pelea en el mapa con un Pudercerdo lejos; avanza hasta que le toca a un jugador.
async function peleaEnMapa(t) {
  const { DB, ok, dm, place, fila } = t;
  const tokens = JSON.parse((await fila("SELECT tokens FROM maps WHERE place=?", place)).tokens);
  const a = tokens.find((k) => k.seat === 1), foe = { id: "pud1", kind: "enemy", creature: pud.id, name: pud.nombre, img: "", x: a.x + 8, y: a.y };
  tokens.push(foe);
  await DB.prepare("UPDATE maps SET tokens=?, rev=rev+1 WHERE place=?").bind(JSON.stringify(tokens), place).run();
  let fight = (await ok(dm, { kind: "map", place, op: "fight", tokens: [foe.id], auto: false })).fights[0];
  for (let i = 0; i < 10; i++) {
    const cur = fight.fighters.find((x) => x.fid === fight.turn);
    if (cur.seat) return { fight, cur };
    fight = (await ok(dm, { kind: "fight", op: "enemy", fight: fight.id, skip: true })).fights[0];
  }
  assert.fail("nunca le tocó a un jugador");
}

// Una casilla a la que el jugador llega gastando más de 0 PM.
async function destino(t, cur) {
  const st = await t.ok(t.who[cur.seat], { kind: "state" }), me = st.fights[0].fighters.find((x) => x.fid === cur.fid);
  const yo = st.map.tokens.find((k) => k.mine), cols = st.map.cols;
  const c = me.cells.map((i) => ({ x: i % cols, y: Math.floor(i / cols) })).find((c) => c.x !== yo.x || c.y !== yo.y);
  assert.ok(c, "hay a dónde moverse");
  return { ...c, pm: me.pm };
}

const peleaGuardada = async (t, id) => { const r = await t.fila("SELECT rev,state FROM fights WHERE id=?", id); return { rev: r.rev, S: JSON.parse(r.state) }; };
const fichaDelMapa = async (t, seat) => JSON.parse((await t.fila("SELECT tokens FROM maps WHERE place=?", t.place)).tokens).find((k) => k.seat === seat);

test("si otro cambia el mapa mientras la pelea guarda, la jugada se repite una vez y cobra los PM una vez", async () => {
  const t = await mesa();
  const { fight, cur } = await peleaEnMapa(t);
  const to = await destino(t, cur), antes = await peleaGuardada(t, fight.id);
  // Otro dispositivo pone una etiqueta en el mapa justo antes de que la pelea lo guarde.
  t.antes(/^UPDATE maps SET cols/, () => t.DB.prepare("UPDATE maps SET labels=?, rev=rev+1 WHERE place=?").bind(JSON.stringify([{ x: 0, y: 0, text: "otro" }]), t.place).run());
  const d = await t.ok(t.who[cur.seat], { kind: "fight", op: "move", fight: fight.id, x: to.x, y: to.y });
  const despues = await peleaGuardada(t, fight.id), yo = despues.S.fighters.find((x) => x.fid === cur.fid);
  const gasto = to.pm - yo.e.cur.pm;
  assert.ok(gasto > 0, "caminar gasta PM");
  assert.equal(d.fights[0].fighters.find((x) => x.fid === cur.fid).pm, to.pm - gasto);
  assert.equal(despues.rev, antes.rev + 1, "la pelea se guardó una sola vez");
  const tk = await fichaDelMapa(t, cur.seat);
  assert.deepEqual([tk.x, tk.y], [to.x, to.y]);
  assert.equal(JSON.parse((await t.fila("SELECT labels FROM maps WHERE place=?", t.place)).labels)[0]?.text, "otro", "el cambio del otro se conserva");
  t.done();
});

// Pelea sin mapa que el DM da por ganada: queda el botín para repartir.
async function botinListo(t) {
  const { ok, dm } = t;
  const fight = (await ok(dm, { kind: "fight", op: "create", name: "Prueba", mode: "tactica", players: [1, 2], enemies: [{ creature: pud.id, n: 1 }] })).fights[0];
  await ok(dm, { kind: "fight", op: "finish", fight: fight.id });
  return fight.id;
}

test("si el jugador cambia su ficha mientras se reparte, el botín y la experiencia llegan una vez", async () => {
  const t = await mesa();
  const id = await botinListo(t);
  const antes = await t.ficha(1);
  // Mientras el DM cierra, el jugador guarda otra versión de su ficha (le cambia el nombre).
  t.antes(/^INSERT OR IGNORE INTO character_events/, async () => {
    const r = await t.fila("SELECT rev,sheet FROM character_events WHERE player=1 ORDER BY rev DESC LIMIT 1");
    const s = JSON.parse(r.sheet); s.name = "Vincere (otro dispositivo)";
    await t.DB.prepare("INSERT INTO character_events(player,rev,sheet,message,actor,created) VALUES(1,?,?,'otro',1,?)").bind(r.rev + 1, JSON.stringify(s), Date.now()).run();
  });
  await t.ok(t.dm, { kind: "fight", op: "close", fight: id, xp: 30 });
  const fin = await t.ficha(1);
  assert.equal(fin.name, "Vincere (otro dispositivo)", "conserva el cambio del jugador");
  assert.equal(fin.xp, antes.xp + 30, "la experiencia llega una vez");
  const otra = await t.ficha(2);
  await t.api(t.dm, { kind: "fight", op: "close", fight: id, xp: 30 });
  assert.equal((await t.ficha(1)).xp, fin.xp, "cerrar otra vez no da más");
  assert.equal((await t.ficha(2)).xp, otra.xp);
  t.done();
});

test("si la pelea cambia después de guardar una ficha del reparto, volver a cerrar no premia dos veces", async () => {
  const t = await mesa();
  const id = await botinListo(t);
  const antes = [await t.ficha(1), await t.ficha(2)];
  // La primera ficha ya se guardó; otro proceso toca la pelea antes de que el reparto la apunte como hecha.
  // Es lo mismo que si el servidor se cae entre los dos guardados.
  let fichas = 0;
  t.antes(/^INSERT OR IGNORE INTO character_events/, () => { fichas++; });
  const truco = t.antes(/^UPDATE fights SET status/, () => t.DB.prepare("UPDATE fights SET rev=rev+1 WHERE id=?").bind(id).run(), () => fichas > 0);
  const r = await t.api(t.dm, { kind: "fight", op: "close", fight: id, xp: 30 });
  assert.equal(truco.hecha, true, "el conflicto ocurrió");
  assert.equal(r.status, 409, "el DM ve que hay que repetir");
  assert.equal((await t.ficha(1)).xp, antes[0].xp + 30, "la primera ficha ya tenía su parte");
  await t.ok(t.dm, { kind: "fight", op: "close", fight: id, xp: 30 });
  const despues = [await t.ficha(1), await t.ficha(2)];
  assert.deepEqual(despues.map((s) => s.xp), antes.map((s) => s.xp + 30), "cada uno recibe su experiencia una vez");
  assert.equal(despues[0].dinero - antes[0].dinero, despues[1].dinero - antes[1].dinero, "las monedas llegan una vez a cada uno");
  assert.equal((await t.fila("SELECT status FROM fights WHERE id=?", id)).status, "end");
  t.done();
});

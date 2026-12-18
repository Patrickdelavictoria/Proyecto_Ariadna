// La pelea dentro del mapa: alcance, paredes, pasos, acercamiento de los enemigos y limpieza al terminar.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { battlefield, rangeOfAbility, FAR } from "../src/battlefield.js";
import { loadLore } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");

function arena(rows, fighters) {
  const cols = rows[0].length, flat = rows.join("");
  const m = { cols, rows: rows.length, fog: "1".repeat(flat.length), tiles: flat.replace(/[^w]/g, "a"), props: "", vision: 1, tokens: [] };
  const S = { fighters: [] };
  for (const [mark, side] of Object.entries(fighters)) {
    const i = flat.indexOf(mark);
    m.tokens.push({ id: mark, kind: side === "A" ? "ally" : "enemy", x: i % cols, y: Math.floor(i / cols) });
    S.fighters.push({ fid: mark, token: mark, side, e: {} });
  }
  return { F: battlefield(m, S), m, of: (k) => S.fighters.find((x) => x.fid === k) };
}

test("campo de batalla: alcance, línea de visión, pasos y acercamiento", () => {
  assert.equal(rangeOfAbility({ lado: "enemigo", alcanza: "vanguardia" }), 1);
  assert.equal(rangeOfAbility({ lado: "enemigo", alcanza: "ambas" }), FAR);
  assert.equal(rangeOfAbility({ lado: "enemigo", alcanza: "ambas", alcance: 3 }), 3);
  assert.equal(rangeOfAbility({ lado: "yo", alcance: 3 }), 0);

  const { F, m, of } = arena(["1..w..2", "...w...", "...w...", "......."], { 1: "A", 2: "B" });
  assert.equal(F.reaches(of("1"), of("2"), 6), false, "la pared tapa aunque esté a 6 casillas");
  assert.equal(F.step(of("1"), { x: 5, y: 0 }, 5), null, "hay que rodear la pared");
  assert.equal(F.step(of("1"), { x: 3, y: 0 }, 9), null, "no se entra en la pared");
  const to = F.towards(of("2"), [of("1")], 4);
  assert.ok(to && to.n <= 4, "avanza por el camino real");
  assert.equal(to.y, 3, "rodea por abajo en lugar de pegarse a la pared");
  assert.equal(F.step(of("2"), to, 4), to.n);
  assert.deepEqual([m.tokens[1].x, m.tokens[1].y], [to.x, to.y]);

  // Pasillo de una casilla: se pasa junto a un aliado, nunca a través de un enemigo en pie. Un caído no ocupa casilla.
  const hall = arena(["wwwwww", "1a.b..", "wwwwww"], { 1: "A", a: "A", b: "B" });
  assert.deepEqual(hall.F.cells(hall.of("1"), 5).map((c) => c.x), [2]);
  hall.of("b").e.dead = true;
  assert.deepEqual(hall.F.cells(hall.of("1"), 5).map((c) => c.x), [2, 3, 4, 5], "se puede quedar encima de un caído");
  assert.equal(hall.F.towards(hall.of("1"), [], 5), null);
});

test("campo de batalla: los caídos no encierran a nadie y quien se levanta debajo de otro se aparta", () => {
  // «t» queda rodeada de cuerpos; «x» la ataca desde lejos y antes no tenía dónde ponerse.
  const { m, of } = arena(["........", ".abc....", ".dte...x", ".fgh....", "........"], { t: "A", a: "B", b: "B", c: "A", d: "B", e: "A", f: "B", g: "B", h: "A", x: "B" });
  for (const k of "abcdefgh") of(k).e.dead = true;
  const F = battlefield(m, { fighters: [..."tabcdefghx"].map(of) }); // cada acción arma el campo con la pelea guardada
  const to = F.towards(of("x"), [of("t")], 6);
  assert.ok(to, "llega junto a la rodeada");
  assert.ok(Math.max(Math.abs(to.x - 2), Math.abs(to.y - 2)) <= 1, "se pone encima de un cuerpo pegado a ella");
  assert.ok(F.posts(of("x"), [of("t")], 1, 6).has("t"), "encuentra desde dónde golpearla");
  assert.equal(F.step(of("x"), to, 6), to.n);
  // El cuerpo sobre el que está «x» se levanta: se aparta a la casilla libre más cercana y nadie queda encimado.
  const bajo = m.tokens.find((t) => t.id !== "x" && t.x === to.x && t.y === to.y);
  of(bajo.id).e.dead = false;
  F.acomoda();
  assert.ok(F.dirty);
  const vivos = m.tokens.filter((t) => !of(t.id).e.dead);
  assert.equal(new Set(vivos.map((t) => t.x + "," + t.y)).size, vivos.length, "dos en pie nunca comparten casilla");
  assert.equal(Math.max(Math.abs(bajo.x - to.x), Math.abs(bajo.y - to.y)), 1, "queda al lado");
});

async function setup(mode) {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-campo-"));
  const raw = JSON.parse(fs.readFileSync(path.join(root, "lore/maple.json"), "utf8"));
  raw.rules = { ...raw.rules, esquiva: "0", rescate: "0", tirada: "10" };
  const loreFile = path.join(uploadsDir, "lore.json");
  fs.writeFileSync(loreFile, JSON.stringify(raw));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir, loreFile });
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
  const map = async () => (await ok(dm, { kind: "state", mapPlace: place })).map;
  // El DM ya no pone Pudercerdos en el mapa (por ahora solo andan las Virutas): estas pruebas de combate lo colocan directo.
  const foeAt = async (x, y, hidden = false) => {
    const tokens = JSON.parse((await DB.prepare("SELECT tokens FROM maps WHERE place=?").bind(place).first()).tokens);
    tokens.push({ id: crypto.randomBytes(5).toString("hex"), kind: "enemy", creature: pud.id, name: pud.nombre, img: pud.img || "", x, y, hidden });
    await DB.prepare("UPDATE maps SET tokens=?, rev=rev+1 WHERE place=?").bind(JSON.stringify(tokens), place).run();
  };
  return { DB, api, ok, dm, p1, p2, who: { 1: p1, 2: p2 }, place, map, foeAt, done: () => fs.rmSync(uploadsDir, { recursive: true, force: true }) };
}

test("pelea en el mapa: se mueven por turnos, los enemigos se acercan y el botín se reparte igual", async () => {
  const { api, ok, dm, p1, p2, who, place, map, foeAt, done } = await setup();
  const m0 = await map(), a = m0.tokens.find((t) => t.seat === 1);
  await foeAt(a.x + 8, a.y, true);
  const foe = (await map()).tokens.find((t) => t.kind === "enemy");
  let d = await ok(dm, { kind: "map", place, op: "fight", tokens: [foe.id], auto: false });
  let fight = d.fights[0];
  assert.equal(fight.grid, true);
  assert.equal(fight.fighters.find((x) => x.side === "B").token, foe.id);
  assert.ok((await ok(p1, { kind: "state" })).map.tokens.some((t) => t.id === foe.id), "el elegido sale de su escondite y se ve");
  assert.equal((await api(dm, { kind: "map", place, op: "remove", token: foe.id })).status, 400, "no se quita a quien pelea");
  assert.equal((await api(dm, { kind: "sheet", player: 1, rev: (await ok(dm, { kind: "state" })).sheets[1].rev, op: "move", place: 1 })).status, 409, "ni se traslada a un jugador");

  let moved = 0, far = 0, enemyWalk = 0;
  for (let step = 0; step < 1500; step++) {
    fight = (await ok(dm, { kind: "state" })).fights[0];
    if (fight.status !== "combat") break;
    if (fight.pending) {
      const t = fight.fighters.find((x) => x.fid === fight.pending.tgt);
      await ok(t.seat ? who[t.seat] : dm, { kind: "fight", op: "dodge", fight: fight.id, esquivar: false });
      continue;
    }
    const cur = fight.fighters.find((x) => x.fid === fight.turn);
    if (cur.side === "B") {
      const before = (await map()).tokens.find((t) => t.id === foe.id);
      await ok(dm, { kind: "fight", op: "enemy", fight: fight.id });
      const after = (await map()).tokens.find((t) => t.id === foe.id);
      if (before.x !== after.x || before.y !== after.y) { enemyWalk++; assert.ok(Math.max(Math.abs(before.x - after.x), Math.abs(before.y - after.y)) <= cur.pm, "no camina más que sus PM"); }
      continue;
    }
    const cookie = who[cur.seat], other = who[3 - cur.seat];
    const st = await ok(cookie, { kind: "state" }), me = st.fights[0].fighters.find((x) => x.fid === cur.fid);
    assert.ok(Array.isArray(me.cells), "recibe las casillas a las que llega");
    assert.equal((await api(other, { kind: "fight", op: "move", fight: fight.id, x: 0, y: 0 })).status, 400, "fuera de turno no se mueve nadie");
    const enemy = fight.fighters.find((x) => x.side === "B" && !x.dead);
    const ready = me.abilities.filter((x) => x.usable && x.lado === "enemigo" && x.tipo !== "invocacion");
    const hit = ready.find((x) => x.reach.includes(enemy.fid)), cold = ready.find((x) => !x.targets.includes(enemy.fid));
    if (cold) { far++; assert.equal((await api(cookie, { kind: "fight", op: "use", fight: fight.id, ab: cold.i, target: enemy.fid })).status, 400, "fuera de alcance"); }
    if (hit) await ok(cookie, { kind: "fight", op: "use", fight: fight.id, ab: hit.i, target: enemy.fid, approach: true });
    else {
      const mt = st.map.tokens, t = mt.find((x) => x.id === enemy.token), cols = st.map.cols;
      const best = me.cells.map((i) => ({ x: i % cols, y: Math.floor(i / cols) })).sort((p, q) => Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) - Math.max(Math.abs(q.x - t.x), Math.abs(q.y - t.y)))[0];
      if (best) {
        const r = await ok(cookie, { kind: "fight", op: "move", fight: fight.id, ...best });
        const now = r.fights[0].fighters.find((x) => x.fid === cur.fid);
        assert.ok(now.pm < me.pm, "caminar gasta PM");
        const tk = r.map.tokens.find((x) => x.mine);
        assert.deepEqual([tk.x, tk.y], [best.x, best.y], "la ficha del mapa es la posición de la pelea");
        moved++;
      }
      await ok(cookie, { kind: "fight", op: "end", fight: fight.id });
      continue;
    }
    const f2 = (await ok(cookie, { kind: "state" })).fights[0];
    if (f2.status === "combat" && !f2.pending && f2.turn === cur.fid) await ok(cookie, { kind: "fight", op: "end", fight: fight.id });
  }
  assert.equal(fight.status, "loot", "la pelea termina");
  assert.ok(moved + enemyWalk > 0 && far > 0, "hubo que acercarse");
  assert.ok((await map()).tokens.some((t) => t.id === foe.id), "el caído sigue en el suelo hasta repartir el botín");
  for (const l of fight.loot) { await ok(p1, { kind: "fight", op: "vote", fight: fight.id, loot: l.uid }); await ok(p2, { kind: "fight", op: "vote", fight: fight.id, loot: l.uid }); }
  const xp = (await ok(dm, { kind: "state" })).sheets[1].xp;
  d = await ok(dm, { kind: "fight", op: "close", fight: fight.id, xp: 10 });
  assert.equal(d.sheets[1].xp, xp + 10);
  assert.equal((await map()).tokens.some((t) => t.id === foe.id), false, "al cerrar, el caído sale del mapa");
  assert.ok((await map()).tokens.some((t) => t.seat === 1));
  done();
});

test("enemigos del formulario: entran cerca del grupo, atacan solos sin revisión y se van al cancelar", async () => {
  const { api, ok, dm, p1, who, place, map, done } = await setup();
  assert.equal((await api(dm, { kind: "fight", op: "create", place: 1, players: [1], enemies: [{ creature: pud.id }] })).status, 400, "hay que estar en ese nivel");
  const before = (await map()).tokens.length;
  let d = await ok(dm, { kind: "fight", op: "create", place, players: [1, 2], enemies: [{ creature: pud.id, n: 3 }], auto: true });
  let m = await map(), fight = d.fights[0];
  const foes = m.tokens.filter((t) => t.kind === "enemy"), party = m.tokens.filter((t) => t.kind === "player");
  assert.equal(m.tokens.length, before + 3);
  assert.equal(new Set(m.tokens.map((t) => t.x + "," + t.y)).size, m.tokens.length, "nadie encima de nadie");
  assert.ok(foes.every((t) => party.some((p) => Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) <= 14)));
  // Pasar los turnos: los enemigos se acercan y pegan sin que el DM haga nada.
  let hits = 0;
  for (let i = 0; i < 40 && !hits; i++) {
    fight = (await ok(dm, { kind: "state" })).fights[0];
    if (fight.pending) { hits++; break; }
    const cur = fight.fighters.find((x) => x.fid === fight.turn);
    assert.equal(cur.side, "A", "los enemigos no esperan al DM");
    await ok(who[cur.seat], { kind: "fight", op: "end", fight: fight.id });
  }
  assert.ok(hits, "terminan alcanzando al grupo");
  await ok(dm, { kind: "fight", op: "cancel", fight: fight.id });
  assert.equal((await map()).tokens.length, before, "lo que puso la pelea se retira");
  const me = (await ok(p1, { kind: "state" })).map.tokens.find((t) => t.mine);
  assert.notEqual((await api(p1, { kind: "map", place, op: "move", token: me.id, x: me.x, y: me.y - 1 })).data.error, "Estás en una pelea: muévete en tu turno.");
  done();
});

test("pelea declarada en el mapa: se declara una casilla y los ataques incluyen el acercamiento", async () => {
  const { api, ok, dm, p1, p2, place, map, done } = await setup();
  let fight = (await ok(dm, { kind: "fight", op: "create", mode: "declarada", place, players: [1, 2], enemies: [{ creature: pud.id }] })).fights[0];
  const st = await ok(p1, { kind: "state" }), me = st.fights[0].fighters.find((x) => x.seat === 1), cols = st.map.cols;
  const cell = { x: me.cells.at(-1) % cols, y: Math.floor(me.cells.at(-1) / cols) };
  assert.equal((await api(p1, { kind: "fight", op: "declare", fight: fight.id, fid: me.fid, accion: "mover", x: 0, y: 0 })).status, 400);
  await ok(p1, { kind: "fight", op: "declare", fight: fight.id, fid: me.fid, accion: "mover", ...cell });
  let status = "combat";
  const foe = fight.fighters.find((x) => x.side === "B");
  for (let i = 0; i < 40 && status === "combat"; i++) {
    const v = (await ok(p2, { kind: "state" })).fights[0], b = v.fighters.find((x) => x.seat === 2);
    if (!b.dead) await ok(p2, { kind: "fight", op: "declare", fight: fight.id, fid: b.fid, accion: "atacar", ab: b.abilities.find((x) => x.name === "Golpe").i, target: foe.fid });
    fight = (await ok(dm, { kind: "fight", op: "resolve", fight: fight.id })).fights[0];
    if (!i) assert.ok(fight.log.some((l) => /Vincere avanza/.test(l.text)), "Vincere camina a donde dijo");
    status = fight.status;
  }
  assert.equal(status, "loot");
  await ok(dm, { kind: "fight", op: "close", fight: fight.id, xp: 0 });
  assert.equal((await map()).tokens.some((t) => t.kind === "enemy" && foe.token === t.id && fight.fighters.find((x) => x.fid === foe.fid).dead), false);
  done();
});

test("varios golpes seguidos: quien los recibe puede decidirlos juntos y el DM cambia el ambiente", async () => {
  const { DB, api, ok, dm, p1, place, map, foeAt, done } = await setup();
  const a = (await map()).tokens.find((t) => t.seat === 1);
  await foeAt(a.x + 1, a.y);
  const foe = (await map()).tokens.find((t) => t.kind === "enemy");
  const fight = (await ok(dm, { kind: "map", place, op: "fight", tokens: [foe.id], auto: false })).fights[0];
  const row = await DB.prepare("SELECT state FROM fights WHERE id=?").bind(fight.id).first(), S = JSON.parse(row.state);
  const e = S.fighters.find((x) => x.side === "B"), me = S.fighters.find((x) => x.seat === 1);
  e.e.abilities = [{ ...e.e.abilities.at(-1), id: "r", name: "Ráfaga", base: "3", golpes: 4, alcance: 9, pa: 1 }];
  S.turn = S.order.indexOf(e.fid); e.e.cur.pa = 1; me.e.pasivas = [];
  await DB.prepare("UPDATE fights SET state=? WHERE id=?").bind(JSON.stringify(S), fight.id).run();
  let f = (await ok(dm, { kind: "fight", op: "enemy", fight: fight.id, ab: 0, target: me.fid })).fights[0];
  if (f.pending) { // con un 1 en el d20 falla y no hay nada que decidir
    assert.equal(f.pending.quedan, 4);
    f = (await ok(p1, { kind: "fight", op: "dodge", fight: fight.id, esquivar: false, todos: true })).fights[0];
    assert.equal(f.pending, null, "una decisión resuelve los cuatro");
  }
  f = (await ok(dm, { kind: "fight", op: "ambiente", fight: fight.id, valor: f.ambientes?.[0] || "sol" })).fights[0];
  assert.equal(f.ambiente.length, 1);
  assert.ok((await api(p1, { kind: "fight", op: "ambiente", fight: fight.id, valor: "sol" })).status >= 400, "el jugador no lo cambia");
  done();
});

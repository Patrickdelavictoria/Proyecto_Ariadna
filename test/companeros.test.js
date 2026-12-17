// Personajes que acompañan, pelea entre jugadores, ataques a NPC y jugadores automáticos de prueba.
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
import { mesa } from "../scripts/probar-razas.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";

async function table() {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-com-")) });
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(crypto.createHash("sha256").update(token).digest("base64url"), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const api = async (cookie, body, status = 200) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data.error || body));
    return data;
  };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  const sala = (await DB.prepare("INSERT INTO places(code,name,updated) VALUES('X1','Sala',1)").run()).meta.last_row_id, otra = (await DB.prepare("INSERT INTO places(code,name,updated) VALUES('X2','Otra',1)").run()).meta.last_row_id;
  const p = [];
  for (const n of [1, 2]) {
    await DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(n, "discord:" + (n + 1)).run();
    p[n] = await login("discord:" + (n + 1), String(n + 1));
    await api(dm, { kind: "sheet", player: n, rev: 0, op: "move", place: sala });
  }
  const map = async (place = sala) => (await api(dm, { kind: "state", mapPlace: place })).map;
  const tok = async (f, place) => (await map(place)).tokens.find(f);
  const put = async (f, x, y) => api(dm, { kind: "map", place: sala, op: "move", token: (await tok(f)).id, x, y });
  await map();
  await api(dm, { kind: "map", place: sala, op: "fog", all: true, reveal: true });
  await api(dm, { kind: "npc", op: "create", name: "Nora", title: "Guía", raza: "Kuma", description: "", secret: "espía" });
  const npc = (await api(dm, { kind: "state" })).npcs.find((n) => n.name === "Nora").id;
  await put((t) => t.seat === 1, 5, 5); await put((t) => t.seat === 2, 5, 6);
  await api(dm, { kind: "map", place: sala, op: "add", tokenKind: "npc", npc, x: 6, y: 5 });
  const ficha = (o, status) => api(dm, { kind: "companion", op: "ficha", npc, ficha: { nivel: 3, stats: { FUE: 14 }, dif: 1, ...o } }, status);
  const rev = async (n) => (await api(dm, { kind: "state" })).sheets[n].rev;
  return { DB, dm, p, api, map, tok, put, npc, sala, otra, ficha, rev };
}
const junto = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;

test("convencer y contratar: solo si el DM lo permite, junto al personaje y una vez al día", async () => {
  const { DB, dm, p, api, npc, ficha, put, rev } = await table();
  const pide = (op, status) => api(p[1], { kind: "companion", op, npc }, status), mio = async () => (await api(p[1], { kind: "state" })).npcs.find((n) => n.id === npc);
  await pide("ask", 400); // no se conocen
  await api(dm, { kind: "npc", op: "link", npc, player: 1, relation: "Neutral" });
  await pide("ask", 400); // el DM no lo ha permitido
  await pide("hire", 400);
  await api(p[1], { kind: "companion", op: "assign", npc, player: 1 }, 403);
  await api(p[1], { kind: "companion", op: "ficha", npc, ficha: { convencer: true } }, 403);
  await ficha({ dif: 99 }, 400); await ficha({ raza: "Dragón de juguete" }, 400);

  await ficha({ convencer: true, dif: 40, contratar: true, precio: 70, dias: 2 });
  let n = await mio();
  assert.deepEqual(n.puede, { convencer: true, intentado: false, contratar: 70, dias: 2 });
  assert.doesNotMatch(JSON.stringify(n), /espía|"dif"|stats|ficha/, "ni secreto, ni dificultad, ni estadísticas");
  await put((t) => t.seat === 1, 1, 1); await pide("ask", 409); await put((t) => t.seat === 1, 5, 5);
  const r = await pide("ask");
  assert.ok(r.dado >= 1 && r.dado <= 20 && r.ok === (r.dado === 20));
  assert.match((await api(dm, { kind: "state" })).dice[0].label, /Convencer a Nora/, "el DM ve la tirada");
  if (!r.ok) { await pide("ask", 400); assert.equal((await mio()).puede.intentado, true); } else await pide("leave");

  await pide("hire", 400); // sin dinero
  await api(dm, { kind: "sheet", player: 1, rev: await rev(1), op: "money", amount: 100 });
  await pide("hire");
  assert.equal((await api(p[1], { kind: "state" })).sheets[1].dinero, 30);
  n = await mio();
  assert.equal(n.sigue.mio, true); assert.ok(n.sigue.hasta > Date.now() + 47 * 3600e3);
  // Se acaba el plazo: se queda donde está y deja de seguirlo.
  await DB.prepare("UPDATE npc_companions SET hasta=1").run();
  const { map } = await api(p[1], { kind: "state" });
  assert.ok(map.tokens.some((t) => t.npc === npc && !t.sigue));
  assert.equal((await mio()).sigue, undefined);
});

test("un compañero camina con su jugador, se aparta, cambia de nivel con él y pelea a su lado", async () => {
  const { dm, p, api, map, tok, npc, sala, otra, ficha, rev } = await table();
  await ficha({});
  await api(dm, { kind: "companion", op: "assign", npc, player: 1 });
  await api(dm, { kind: "companion", op: "assign", npc, player: 2 }, 409);
  const yo = (t) => t.seat === 1, ella = (t) => t.npc === npc;
  const move = async (x, y) => api(p[1], { kind: "map", place: sala, op: "move", token: (await tok(yo)).id, x, y });
  await move(6, 5); // la casilla donde estaba Nora
  assert.ok(junto(await tok(yo), await tok(ella)));
  for (const x of [8, 10, 11]) { await move(x, 5); assert.ok(junto(await tok(yo), await tok(ella))); }
  await api(dm, { kind: "sheet", player: 1, rev: await rev(1), op: "move", place: otra });
  assert.equal(await tok(ella, sala), undefined);
  assert.ok(junto(await tok(yo, otra), await tok(ella, otra)));
  await api(dm, { kind: "sheet", player: 1, rev: await rev(1), op: "move", place: sala });
  assert.equal((await map(sala)).tokens.filter(ella).length, 1);

  const pud = (await api(dm, { kind: "state" })).catalog.creatures.find((c) => c.nombre === "Pudercerdo").id;
  await api(dm, { kind: "fight", op: "create", mode: "tactica", place: sala, players: [1], enemies: [{ creature: pud, n: 1 }], auto: true });
  let f = (await api(dm, { kind: "state" })).fights[0];
  const nora = f.fighters.find((x) => x.npc);
  assert.deepEqual([nora.side, nora.auto, nora.name, nora.seat], ["A", true, "Nora", null]);
  assert.ok(nora.abilities.length > 1, "trae las habilidades de su raza");
  const visto = (await api(p[1], { kind: "state" })).fights[0].fighters.find((x) => x.npc);
  assert.equal(visto.abilities, undefined, "el jugador no ve su ficha");
  await api(p[1], { kind: "companion", op: "leave", npc }, 409);
  await api(dm, { kind: "companion", op: "release", npc }, 409);
  // Si cae, queda fuera de combate hasta que el DM la recupere, y su ficha no sale del mapa.
  await api(dm, { kind: "fight", op: "finish", fight: f.id });
  f = (await api(dm, { kind: "state" })).fights[0];
  await api(dm, { kind: "fight", op: "close", fight: f.id, rev: f.rev, xp: 0 });
  assert.ok(await tok(ella));
  await api(p[1], { kind: "companion", op: "leave", npc });
  assert.ok(await tok((t) => ella(t) && !t.sigue), "se queda donde estaba");
});

test("atacar a otro jugador: lo aprueba el DM, cada quien juega su turno y un duelo no mata", async () => {
  const { DB, dm, p, api, tok, sala } = await table();
  const rival = await tok((t) => t.seat === 2);
  await api(p[1], { kind: "attack", op: "ask", token: rival.id });
  assert.equal((await api(p[2], { kind: "state" })).attacks.length, 0, "el otro no se entera");
  const [a] = (await api(dm, { kind: "state" })).attacks;
  assert.deepEqual([a.player, a.target], [1, 2]);
  await api(p[1], { kind: "attack", op: "accept", id: a.id }, 403);
  await api(dm, { kind: "attack", op: "reject", id: a.id });
  await api(dm, { kind: "attack", op: "accept", id: a.id }, 409);
  await api(p[1], { kind: "attack", op: "ask", token: rival.id });
  await api(dm, { kind: "attack", op: "accept", amistoso: true, id: (await api(dm, { kind: "state" })).attacks[0].id });
  const ver = async (n) => (await api(n ? p[n] : dm, { kind: "state" })).fights[0];
  let f = await ver(0);
  assert.deepEqual([f.pvp, f.amistoso, f.fighters.map((x) => x.side).join("")], [true, true, "AB"]);
  // El turno es del jugador que toca, aunque esté en el otro bando; nadie decide por él.
  const turno = f.fighters.find((x) => x.fid === f.turn).seat, otro = 3 - turno;
  await api(p[otro], { kind: "fight", op: "end", fight: f.id }, 400);
  await api(dm, { kind: "fight", op: "enemy", fight: f.id }, 400);
  assert.equal((await ver(otro)).fighters.find((x) => x.seat === turno).abilities, undefined, "no ve la ficha del rival");
  await api(p[turno], { kind: "fight", op: "end", fight: f.id });
  f = await ver(0);
  assert.equal(f.fighters.find((x) => x.fid === f.turn).seat, otro);
  // Deja al jugador 2 a 1 PV y que el 1 lo golpee hasta que caiga.
  const row = await DB.prepare("SELECT state FROM fights WHERE id=?").bind(f.id).first(), S = JSON.parse(row.state);
  S.fighters.find((x) => x.seat === 2).e.cur.pv = 1;
  await DB.prepare("UPDATE fights SET state=? WHERE id=?").bind(JSON.stringify(S), f.id).run();
  for (let i = 0; i < 400 && f.status === "combat"; i++) {
    f = await ver(0);
    if (f.status !== "combat") break;
    if (f.pending) { await api(p[f.fighters.find((x) => x.fid === f.pending.tgt).seat], { kind: "fight", op: "dodge", fight: f.id, esquivar: false }); continue; }
    const x = f.fighters.find((y) => y.fid === f.turn), g = x.abilities.find((k) => k.name === "Golpe"), t = f.fighters.find((y) => y !== x);
    await api(p[x.seat], x.seat === 1 && g.reach?.includes(t.fid) && x.pa ? { kind: "fight", op: "use", approach: true, fight: f.id, ab: g.i, target: t.fid } : { kind: "fight", op: "end", fight: f.id });
  }
  f = await ver(0);
  assert.deepEqual([f.status, f.ganan, f.loot.length], ["loot", "A", 0]);
  await api(dm, { kind: "fight", op: "close", fight: f.id, xp: 0 });
  const sh = (await api(dm, { kind: "state" })).sheets[2];
  assert.deepEqual([sh.cur.pv, !!sh.dead], [1, false]);
  assert.ok(await tok((t) => t.seat === 2), "su ficha sigue en el mapa");
  assert.equal((await ver(0)).place, sala);
});

test("atacar a un personaje: pasa a ser hostil, y al caer queda fuera de combate hasta que el DM lo recupere", async () => {
  const { DB, dm, p, api, tok, npc, put, ficha } = await table();
  await ficha({ convencer: true });
  await api(dm, { kind: "npc", op: "link", npc, player: 1, relation: "Aliado" });
  await api(p[1], { kind: "attack", op: "ask", token: (await tok((t) => t.npc === npc)).id });
  await api(dm, { kind: "attack", op: "accept", id: (await api(dm, { kind: "state" })).attacks[0].id });
  let f = (await api(dm, { kind: "state" })).fights[0];
  assert.equal(f.fighters.find((x) => x.npc).side, "B");
  assert.equal((await api(p[1], { kind: "state" })).npcs[0].relation, "Hostil");
  // La tregua del DM no mata a nadie.
  await api(dm, { kind: "fight", op: "finish", fight: f.id });
  f = (await api(dm, { kind: "state" })).fights[0];
  assert.deepEqual([f.tregua, f.fighters.some((x) => x.dead)], [true, false]);
  const S = JSON.parse((await DB.prepare("SELECT state FROM fights WHERE id=?").bind(f.id).first()).state);
  S.fighters.find((x) => x.npc).e.dead = true;
  await DB.prepare("UPDATE fights SET state=? WHERE id=?").bind(JSON.stringify(S), f.id).run();
  await api(dm, { kind: "fight", op: "close", fight: f.id, xp: 0 });
  const t = await tok((k) => k.npc === npc);
  assert.ok(t, "no desaparece del mapa");
  await put((k) => k.seat === 1, t.x === 1 ? 2 : t.x - 1, t.y);
  await api(p[1], { kind: "talk", op: "open", token: t.id }, 409);
  await api(dm, { kind: "companion", op: "assign", npc, player: 2 }, 400);
  await api(dm, { kind: "companion", op: "recover", npc });
  await api(dm, { kind: "companion", op: "assign", npc, player: 2 });
});

test("los jugadores automáticos pelean entre sí sin romper nada", async () => {
  const t = mesa();
  await t.pelea({ equipos: [["Tenshi", "Kuma"], ["Vampir"]], nivel: 5, rondas: 4 });
  await t.pelea({ equipos: [["Washi"], ["Hamusuta", "Rakun"]], nivel: 5, rondas: 4, mode: "declarada" });
  t.cerrar();
  assert.deepEqual([...t.fallos.keys()], []);
});

test("demo: el jugador de pruebas cambia de raza y entra ya peleando", async () => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8")), local = "http://localhost:3000", env = { ADMIN_EMAIL: "admin@demo.local", DEMO_MODE: "1" };
  const app = createApp({ DB, env, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-dem-")) });
  const dev = await setupDemo({ DB, app, origin: local, adminEmail: env.ADMIN_EMAIL });
  for (const [raza, contra, rivales] of [["Kuma", "criaturas", 2], ["Neko’s", "Vampir", 1], ["Oni", "nadie", 0]]) {
    const r = await dev.handle(new Request(local + "/dev/login?as=prueba&nivel=5&raza=" + encodeURIComponent(raza) + "&contra=" + contra));
    assert.equal(r.status, 303);
    const s = await (await app.fetch(new Request(local + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: local, Cookie: r.headers.get("set-cookie").split(";")[0] }, body: JSON.stringify({ kind: "state" }) }))).json();
    assert.deepEqual([s.seat, s.sheets[4].raza, s.demo], [4, raza, true]);
    const f = s.fights.find((k) => k.status === "combat");
    assert.equal(f ? f.fighters.filter((x) => x.side === "B").length : 0, rivales);
  }
  assert.equal((await dev.handle(new Request(local + "/dev/login?as=prueba&raza=Nada"))).status, 400);

  // Contra otra raza: el rival lo lleva la máquina o quien prueba, cambiando de lado sin rehacer la pelea.
  const entrar = async (url) => {
    const r = await dev.handle(new Request(local + url));
    assert.equal(r.status, 303, url);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    return (await app.fetch(new Request(local + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: local, Cookie: cookie }, body: JSON.stringify({ kind: "state" }) }))).json();
  };
  const rivalDe = (s) => s.fights.find((k) => k.status === "combat")?.fighters.find((x) => x.seat === 5);
  let s = await entrar("/dev/login?as=prueba&nivel=5&raza=Inu&contra=Kitsune");
  assert.deepEqual([s.lab, rivalDe(s)?.bot], [{ lado: "prueba" }, true], "por defecto el rival juega solo");
  s = await entrar("/dev/login?as=prueba&nivel=5&raza=Inu&contra=Kitsune&rival=manual");
  const pelea = s.fights.find((k) => k.status === "combat").id;
  assert.equal(rivalDe(s)?.bot, undefined, "en manual el rival espera a quien lo juegue");
  s = await entrar("/dev/lado?a=rival");
  assert.deepEqual([s.seat, s.lab.lado, s.sheets[5].raza, s.fights.find((k) => k.status === "combat")?.id], [5, "rival", "Kitsune", pelea]);
  s = await entrar("/dev/lado?a=prueba");
  assert.deepEqual([s.seat, s.lab.lado, s.sheets[4].raza, s.fights.find((k) => k.status === "combat")?.id], [4, "prueba", "Inu", pelea]);
  assert.equal(await dev.handle(new Request(local + "/dev/lado?a=patrick")), null, "solo cambia entre los dos lados del laboratorio");

  // Los 12 personajes ya hechos se juegan como copias: el original (Vincere, plaza 1) no cambia.
  const vincere = [...app.lore.characters.values()].find((c) => c.name === "Vincere");
  s = await entrar("/dev/login?as=prueba&personaje=" + vincere.id + "&contra=criaturas");
  assert.deepEqual([s.seat, s.sheets[4].name, s.sheets[4].template, s.fights.some((k) => k.status === "combat" && k.name === "Prueba: Vincere")], [4, "Vincere", vincere.id, true]);
  assert.ok(s.sheets[4].raza, "con su raza confirmada");
  assert.ok((await DB.prepare("SELECT 1 FROM seats WHERE seat=1").first()), "la plaza de Vincere sigue en su sitio");
});

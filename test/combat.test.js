// Reglas y combate portados del proyecto de Maple.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { evaluate, compile } from "../src/formula.js";
import { loadLore, sheetFromTemplate, current, applyOp, newSheet } from "../src/rules.js";
import { engine, tacticalFlow } from "../src/combat.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8"));
const lore = loadLore(path.join(root, "lore/maple.json"), catalog);
const template = (name) => [...lore.characters.values()].find((c) => c.name === name);

test("las fórmulas son seguras y dan los mismos números que la hoja de Maple", () => {
  for (const bad of ["process.exit(1)", "A.constructor", "this", "x=1", "[1]", '"a"', "eval(1)", "A.__proto__", "globalThis"]) assert.throws(() => compile(bad), undefined, bad);
  assert.equal(evaluate("max(1, DMG - floor(B.DEFF/10))", { B: { DEFF: 18 }, DMG: 7 }), 6);
  assert.equal(evaluate("B.AGI >= A.AGI ? DMG : 2*DMG", { A: { AGI: 11 }, B: { AGI: 9 }, DMG: 5 }), 10);
  const roll = evaluate("2d6+1");
  assert.ok(roll >= 3 && roll <= 13);
  // Vincere (de Patrick): 86 PV, 89 maná y 68 energía en su hoja.
  const v = sheetFromTemplate(template("Vincere"));
  const d = current(v, lore);
  assert.deepEqual([d.PV, d.PMA, d.PE], [86, 89, 68]);
});

test("inventario, equipo, consumibles y experiencia", () => {
  const s = sheetFromTemplate(template("Vincere"));
  const opts = { dm: false, lore };
  current(s, lore);
  const ring = s.inv.find((r) => lore.items.get(r.item).slot === "anillo");
  applyOp(s, { op: "equip", uid: ring.uid }, opts);
  assert.equal(s.equip.anillo1, ring.uid);
  assert.throws(() => applyOp(s, { op: "equip", uid: ring.uid }, opts), /Ya está equipado/);
  assert.throws(() => applyOp(s, { op: "equip", uid: ring.uid }, { ...opts, inFight: true }), /pelea/);
  s.cur.pv = 50;
  const band = s.inv.find((r) => lore.items.get(r.item).nombre.startsWith("Curitas"));
  assert.match(applyOp(s, { op: "use", uid: band.uid }, opts), /\+15 PV/);
  assert.equal(s.cur.pv, 65);
  assert.equal(s.inv.includes(band), false, "el consumible se gasta");
  assert.throws(() => applyOp(s, { op: "xp", amount: 50 }, opts), /no disponible/);
  applyOp(s, { op: "xp", amount: 250 }, { dm: true, lore });
  assert.deepEqual([s.nivel, s.xp, s.puntosLibres], [2, 50, 6]);
  // Ficha nueva: manzana → cinco razas → bono inicial de la raza.
  const n = newSheet();
  delete n.creacion; // ficha anterior al sistema de creación
  n.inv.push({ uid: "m", item: "apple", cant: 1 });
  current(n, lore);
  applyOp(n, { op: "apple" }, opts);
  assert.equal(n.offer.length, 5);
  applyOp(n, { op: "choose", race: n.offer[2] }, opts);
  assert.equal(n.bonos.reduce((t, b) => t + b.val, 0), 8);
});

// Para que las pruebas de pelea terminen siempre: nadie logra esquivar y el rescate nunca sale.
// (Con las reglas de Maple los golpes pequeños casi siempre se esquivan y las peleas se alargan mucho.)
function testLore(dir) {
  const raw = JSON.parse(fs.readFileSync(path.join(root, "lore/maple.json"), "utf8"));
  raw.rules = { ...raw.rules, esquiva: "0", rescate: "0", tirada: "10" };
  const file = path.join(dir, "lore.json");
  fs.writeFileSync(file, JSON.stringify(raw));
  return file;
}

async function setup() {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-pelea-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir, loreFile: testLore(uploadsDir) });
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
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3'),(3,'discord:4')").run();
  const p1 = await login("discord:2", "2"), p2 = await login("discord:3", "3"), p3 = await login("discord:4", "4");
  // El DM asigna dos personajes de Maple.
  for (const [seat, name] of [[1, "Vincere"], [2, "Dranx"]]) {
    const st = await api(dm, { kind: "state" });
    const r = await api(dm, { kind: "sheet", player: seat, rev: st.data.sheets[seat].rev, op: "adopt", template: template(name).id });
    assert.equal(r.status, 200, r.data.error);
  }
  return { api, dm, p1, p2, p3, uploadsDir };
}

test("el DM asigna personajes de Maple y no se pueden repetir", async () => {
  const { api, dm, p1, uploadsDir } = await setup();
  let r = await api(dm, { kind: "state" });
  assert.equal(r.data.sheets[1].name, "Vincere");
  assert.equal(r.data.sheets[2].raza, "Tora");
  assert.equal(r.data.templates.find((t) => t.name === "Vincere").seat, 1);
  r = await api(dm, { kind: "sheet", player: 3, rev: r.data.sheets[3].rev, op: "adopt", template: template("Vincere").id });
  assert.equal(r.status, 409);
  r = await api(p1, { kind: "state" });
  assert.equal(r.data.templates, undefined, "los jugadores no ven la lista de personajes");
  assert.equal(r.data.sheets[1].notes, undefined, "ni las notas de dirección");
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("pelea táctica completa: turnos, esquiva, enemigos con revisión del DM, botín y experiencia", async () => {
  const { api, dm, p1, p2, p3, uploadsDir } = await setup();
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  let r = await api(p1, { kind: "fight", op: "create", players: [1, 2], enemies: [{ creature: pud.id, n: 2 }] });
  assert.equal(r.status, 403, "solo el DM crea peleas");
  r = await api(dm, { kind: "fight", op: "create", name: "Entrenamiento", mode: "tactica", players: [1, 2], enemies: [{ creature: pud.id, n: 2 }] });
  assert.equal(r.status, 200, r.data.error);
  let fight = r.data.fights[0];
  assert.equal(fight.fighters.length, 4);
  assert.ok(fight.fighters.find((x) => x.side === "B").abilities, "el DM ve las habilidades enemigas");

  r = await api(p1, { kind: "fight", fight: fight.id, rev: fight.rev, op: "seguir" });
  assert.equal(r.status, 400, "no se puede reanudar una pelea que no está esperando");

  // Visibilidad: el jugador ve su pelea sin datos internos de los enemigos; quien no pelea, no la ve.
  r = await api(p1, { kind: "state" });
  const pv = r.data.fights[0];
  assert.equal(pv.plan, undefined);
  assert.equal(pv.fighters.find((x) => x.side === "B").abilities, undefined);
  assert.ok(pv.fighters.find((x) => x.seat === 1).abilities);
  assert.equal(pv.fighters.find((x) => x.seat === 2).abilities, undefined, "no ve las habilidades de su compañero");
  assert.equal((await api(p3, { kind: "state" })).data.fights.length, 0);

  // Mientras pelea no puede cambiar su equipo.
  r = await api(p1, { kind: "state" });
  const ring = r.data.sheets[1].inv.find((i) => i.slot === "anillo");
  r = await api(p1, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "equip", uid: ring.uid });
  assert.equal(r.status, 400);

  const who = { 1: p1, 2: p2 };
  for (let step = 0; step < 1500; step++) {
    fight = (await api(dm, { kind: "state" })).data.fights[0];
    if (fight.status !== "combat") break;
    if (fight.pending) {
      const target = fight.fighters.find((x) => x.fid === fight.pending.tgt);
      r = await api(target.seat ? who[target.seat] : dm, { kind: "fight", op: "dodge", fight: fight.id, esquivar: step % 3 === 0 });
    } else {
      const cur = fight.fighters.find((x) => x.fid === fight.turn);
      if (cur.side === "B") r = await api(dm, { kind: "fight", op: "enemy", fight: fight.id });
      else {
        const mine = (await api(who[cur.seat], { kind: "state" })).data.fights[0].fighters.find((x) => x.fid === cur.fid);
        const attack = mine.abilities.filter((a) => a.usable && a.lado === "enemigo" && a.tipo !== "invocacion").sort((a, b) => (a.name === "Golpe") - (b.name === "Golpe"))[0];
        const enemy = fight.fighters.find((x) => x.side === "B" && !x.dead);
        r = attack
          ? await api(who[cur.seat], { kind: "fight", op: "use", fight: fight.id, ab: attack.i, target: enemy.fid })
          : await api(who[cur.seat], { kind: "fight", op: "end", fight: fight.id });
        if (r.status === 200 && !(r.data.fights[0].pending) && r.data.fights[0].turn === cur.fid) r = await api(who[cur.seat], { kind: "fight", op: "end", fight: fight.id });
      }
    }
    assert.equal(r.status, 200, r.data.error);
  }
  assert.equal(fight.status, "loot", "la pelea termina");
  assert.ok(fight.log.some((l) => /Ronda \d/.test(l.text)));
  assert.ok(fight.fx.some((e) => e.type === "attack") && fight.fx.some((e) => e.type === "hit"), "la pelea registra efectos para animar");
  assert.ok(fight.fx.every((e, i, all) => i === 0 || e.k > all[i - 1].k), "en orden");

  // Botín: marcar y repartir con experiencia.
  for (const l of fight.loot) await api(p1, { kind: "fight", op: "vote", fight: fight.id, loot: l.uid });
  const before = (await api(dm, { kind: "state" })).data.sheets;
  r = await api(dm, { kind: "fight", op: "close", fight: fight.id, xp: 30 });
  assert.equal(r.status, 200, r.data.error);
  const after = r.data.sheets;
  const f1 = fight.fighters.find((x) => x.seat === 1), f2 = fight.fighters.find((x) => x.seat === 2);
  assert.equal(after[1].cur.pv, f1.pv, "la ficha guarda los PV del final de la pelea");
  assert.equal(after[2].cur.pv, f2.pv);
  assert.equal(after[1].xp, before[1].xp + 30);
  if (fight.loot.some((l) => !l.money)) assert.ok(after[1].inv.length > before[1].inv.length, "Vincere recibe el botín que marcó");
  assert.equal(r.data.fights[0].status, "end");
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("una pelea que la máquina juega sola no se traba al llegar al tope de pasos", () => {
  // Como cuando cae Sakury y solo quedan sus plantas: los dos bandos los lleva la máquina.
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  const f = { status: "combat", mode: "tactica", state: { fighters: [], seats: [], round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, auto: true, ambiente: [] } };
  const eng = engine(f, lore);
  for (let i = 0; i < 6; i++) {
    const x = eng.spawn(pud, "Pudercerdo " + i, i < 3 ? "A" : "B");
    if (x.side === "A") x.e.auto = true;
    f.state.fighters.push(x);
  }
  eng.newRound();
  eng.advance();
  let tandas = 0;
  while (f.status === "combat" && tandas < 2000) {
    tacticalFlow(eng, f, 3);
    tandas++;
    if (f.status !== "combat") break;
    assert.equal(f.state.sigue, true, "se para por el tope y avisa que sigue");
    assert.equal(f.state.pending.length, 0, "no deja golpes de la máquina sin resolver");
  }
  assert.notEqual(f.status, "combat", "la pelea termina reanudándola");
  assert.ok(tandas > 1, "hizo falta reanudarla");
});

test("pelea declarada: todos declaran y el DM resuelve la ronda", async () => {
  const { api, dm, p1, p2, uploadsDir } = await setup();
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  let r = await api(dm, { kind: "fight", op: "create", name: "Emboscada", mode: "declarada", players: [1, 2], enemies: [{ creature: pud.id, n: 1 }] });
  assert.equal(r.status, 200, r.data.error);
  let fight = r.data.fights[0];
  assert.ok(Object.values(fight.decl).some((d) => d.auto), "el enemigo ya propone su acción");
  // Otro jugador no puede declarar por Vincere.
  const vin = fight.fighters.find((x) => x.seat === 1);
  r = await api(p2, { kind: "fight", op: "declare", fight: fight.id, fid: vin.fid, accion: "nada" });
  assert.equal(r.status, 400);
  for (let round = 0; round < 30 && fight.status === "combat"; round++) {
    for (const [cookie, seat] of [[p1, 1], [p2, 2]]) {
      const view = (await api(cookie, { kind: "state" })).data.fights[0];
      const me = view.fighters.find((x) => x.seat === seat);
      if (me.dead) continue;
      const attack = me.abilities.find((a) => a.usable && a.lado === "enemigo" && a.tipo !== "invocacion") || me.abilities.find((a) => a.name === "Golpe");
      const enemy = view.fighters.find((x) => x.side === "B" && !x.dead);
      r = await api(cookie, { kind: "fight", op: "declare", fight: view.id, fid: me.fid, accion: "atacar", ab: attack.i, target: enemy.fid, esquivar: "auto" });
      assert.equal(r.status, 200, r.data.error);
    }
    r = await api(dm, { kind: "fight", op: "resolve", fight: fight.id });
    assert.equal(r.status, 200, r.data.error);
    fight = r.data.fights[0];
  }
  assert.equal(fight.status, "loot");
  r = await api(dm, { kind: "fight", op: "close", fight: fight.id, xp: 0 });
  assert.equal(r.status, 200, r.data.error);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("consumibles en pelea: cuestan PA (Reglas → consumoPA), curan a quien los usa y se gastan al cerrar", async () => {
  const { api, dm, p1, p2, uploadsDir } = await setup();
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  let r = await api(dm, { kind: "fight", op: "create", name: "Curitas", mode: "tactica", players: [1, 2], enemies: [{ creature: pud.id, n: 1 }] });
  assert.equal(r.status, 200, r.data.error);
  const who = { 1: p1, 2: p2 };
  let fight, used = false;
  for (let step = 0; step < 200 && !used; step++) {
    fight = (await api(dm, { kind: "state" })).data.fights[0];
    assert.equal(fight.status, "combat");
    if (fight.pending) { const t = fight.fighters.find((x) => x.fid === fight.pending.tgt); r = await api(t.seat ? who[t.seat] : dm, { kind: "fight", op: "dodge", fight: fight.id, esquivar: false }); continue; }
    const cur = fight.fighters.find((x) => x.fid === fight.turn);
    if (cur.side === "B") { r = await api(dm, { kind: "fight", op: "enemy", fight: fight.id }); continue; }
    if (cur.seat !== 1) { r = await api(who[cur.seat], { kind: "fight", op: "end", fight: fight.id }); continue; }
    const me = (await api(p1, { kind: "state" })).data.fights[0].fighters.find((x) => x.fid === cur.fid);
    const cur1 = me.abilities.find((a) => a.tipo === "consumo" && a.name.startsWith("Usar Curitas"));
    assert.ok(cur1, "las curitas aparecen como acción");
    assert.equal(cur1.pa, 2, "sin anillo dimensional equipado hay que sacarla de la mochila");
    assert.match(cur1.desc, /\+15 PV/);
    const pa = me.pa;
    r = await api(p1, { kind: "fight", op: "use", fight: fight.id, ab: cur1.i });
    assert.equal(r.status, 200, r.data.error);
    const after = r.data.fights[0].fighters.find((x) => x.fid === cur.fid);
    assert.equal(after.pa, pa - 2);
    assert.ok(r.data.fights[0].log.some((l) => /Vincere usa Curitas/.test(l.text)));
    used = true;
  }
  assert.ok(used, "Vincere llegó a su turno");
  const before = (await api(dm, { kind: "state" })).data.sheets[1].inv.filter((i) => i.nombre?.startsWith("Curitas")).reduce((t, i) => t + i.cant, 0);
  r = await api(dm, { kind: "fight", op: "finish", fight: fight.id });
  assert.equal(r.status, 200, r.data.error);
  r = await api(dm, { kind: "fight", op: "close", fight: fight.id, xp: 0 });
  assert.equal(r.status, 200, r.data.error);
  const left = r.data.sheets[1].inv.filter((i) => i.nombre?.startsWith("Curitas")).reduce((t, i) => t + i.cant, 0);
  assert.equal(left, before - 1, "la curita usada se descuenta de la ficha");
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

test("la consulta solo envía las fichas que cambiaron", async () => {
  const { api, dm, uploadsDir } = await setup();
  let r = await api(dm, { kind: "state" });
  const known = Object.fromEntries(Object.entries(r.data.sheets).map(([p, x]) => [p, x.key]));
  assert.ok(Object.keys(known).length >= 2);
  r = await api(dm, { kind: "state", known });
  assert.deepEqual(Object.keys(r.data.sheets), [], "nada cambió: no viaja ninguna ficha");
  assert.deepEqual(r.data.same.sort(), Object.keys(known).map(Number).sort());
  r = await api(dm, { kind: "sheet", player: 1, rev: r.data.same.includes(1) ? (await api(dm, { kind: "state" })).data.sheets[1].rev : 0, op: "xp", amount: 10, known });
  assert.equal(r.status, 200, r.data.error);
  assert.deepEqual(Object.keys(r.data.sheets), ["1"], "solo viaja la ficha que cambió");
  assert.equal(r.data.sheets[1].xp % 100, 10);
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

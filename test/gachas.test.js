// Gachas con vales y bandeja de dados.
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

test("gachas: probabilidades, vales, premios con efecto, segunda jugada y bandeja de dados", async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-gacha-"));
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

  // Los dos gachas iniciales; Rey Mimic coincide con su cartel (16 % dados 1d4, 1 % JoJoJo).
  let r = await api(p1, { kind: "state" });
  const mimic = r.data.gachas.find((g) => g.name.includes("Rey Mimic"));
  const especial = r.data.gachas.find((g) => g.name === "Ruleta Especial");
  assert.equal(r.data.gachas.length, 2);
  assert.equal(mimic.summary.find((x) => x.premio === "Dado de la Segunda Jugada" && x.cant === "1d4").pct, 16);
  assert.equal(mimic.summary.find((x) => x.cant === "6d7").pct, 1);
  assert.equal(mimic.summary.reduce((t, x) => t + x.numbers.length, 0), 100);

  // Sin estar junto a la máquina no se tira.
  r = await api(p1, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "gacha", gacha: especial.id });
  assert.equal(r.status, 403);
  // El DM da vales; el jugador no puede dárselos.
  r = await api(p1, { kind: "sheet", player: 1, rev: 0, op: "vales", gacha: especial.id, amount: 5 });
  assert.equal(r.status, 403);
  r = await api(dm, { kind: "sheet", player: 1, rev: 0, op: "vales", gacha: especial.id, amount: 30 });
  assert.equal(r.status, 200, r.data.error);
  r = await api(dm, { kind: "sheet", player: 1, rev: 1, op: "give", item: "dado_segunda", cant: 2 });
  assert.equal(r.status, 200, r.data.error);

  r = await api(p1, { kind: "state" });
  let sheet = r.data.sheets[1];
  assert.equal(sheet.vales[especial.id], 30);

  // Los gachas son máquinas de la Alianza, en el nivel 0: hay que estar junto a la suya.
  const pull = () => api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "gacha", gacha: especial.id });
  assert.equal((await pull()).status, 403, "sin nivel no hay máquina");
  const lobby = (await api(dm, { kind: "state" })).data.places.find((p) => p.code === "0").id;
  await api(dm, { kind: "sheet", player: 1, rev: sheet.rev, op: "move", place: lobby });
  r = await api(p1, { kind: "state" });
  sheet = r.data.sheets[1];
  assert.equal((await pull()).status, 403, "en el nivel pero lejos");
  let map = (await api(dm, { kind: "state", mapPlace: lobby })).data.map;
  const machines = map.tokens.filter((t) => t.gacha);
  assert.deepEqual(machines.map((t) => t.gacha).sort(), [mimic.id, especial.id].sort(), "una máquina por gacha abierto");
  const mine = machines.find((t) => t.gacha === especial.id), him = map.tokens.find((t) => t.seat === 1);
  assert.equal((await api(dm, { kind: "map", place: lobby, op: "remove", token: mine.id })).status, 400, "se retira cerrando el gacha");
  r = await api(dm, { kind: "map", place: lobby, op: "move", token: him.id, x: mine.x, y: mine.y + 1 });
  assert.equal(r.status, 200, r.data.error);
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "gacha", gacha: mimic.id })).status, 403, "la otra máquina queda más lejos");
  const his = machines.find((t) => t.gacha === mimic.id);
  await api(dm, { kind: "map", place: lobby, op: "move", token: him.id, x: his.x, y: his.y + 1 });
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "gacha", gacha: mimic.id })).status, 400, "junto a la máquina, pero sin vales");
  await api(dm, { kind: "map", place: lobby, op: "move", token: him.id, x: mine.x, y: mine.y + 1 });
  r = await api(dm, { kind: "gacha", op: "toggle", id: mimic.id, active: false });
  assert.deepEqual((await api(dm, { kind: "state", mapPlace: lobby })).data.map.tokens.filter((t) => t.gacha).map((t) => t.gacha), [especial.id], "al cerrarse, se va su máquina");
  await api(dm, { kind: "gacha", op: "toggle", id: mimic.id, active: true });

  r = await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "gacha", gacha: especial.id });
  assert.equal(r.status, 200, r.data.error);
  sheet = r.data.sheets[1];
  assert.equal(sheet.vales[especial.id], 29);
  const first = sheet.lastGacha;
  assert.ok(first.roll >= 1 && first.roll <= 100);
  assert.equal(first.nombre, especial.entries.find((e) => e.n === first.roll).premio);

  // Segunda jugada: devuelve el premio, gasta un dado (si el premio era un dado, se devuelve ese) y repite una sola vez.
  r = await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "reroll", gacha: especial.id });
  assert.equal(r.status, 200, r.data.error);
  sheet = r.data.sheets[1];
  assert.equal(sheet.lastGacha.rerolled, true);
  assert.equal(sheet.lastGacha.previous, first.roll);
  r = await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "reroll", gacha: especial.id });
  assert.equal(r.status, 400, "no es acumulable");

  // Tira hasta conseguir caramelos y úsalos: +1 permanente y punto libre asignable.
  for (let i = 0; i < 28; i++) {
    const rev = (await api(p1, { kind: "state" })).data.sheets[1].rev;
    r = await api(p1, { kind: "sheet", player: 1, rev, op: "gacha", gacha: especial.id });
    assert.equal(r.status, 200, r.data.error);
  }
  sheet = (await api(p1, { kind: "state" })).data.sheets[1];
  assert.equal(sheet.vales[especial.id], 1);
  // Historial: el jugador ve sus 29 tiradas más la segunda jugada; el DM, las estadísticas de su grupo.
  r = await api(p1, { kind: "gachaLog" });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.pulls.length, 30);
  assert.equal(r.data.pulls.filter((p) => p.reroll).length, 1);
  assert.equal(r.data.stats, null, "el jugador no recibe estadísticas");
  assert.ok(r.data.pulls.every((p) => p.player === 1 && p.gacha === especial.id && p.nombre));
  r = await api(dm, { kind: "gachaLog", gacha: especial.id });
  assert.equal(r.data.stats.total, 30);
  assert.equal(r.data.stats.byPlayer[0].n, 30);
  assert.equal(r.data.stats.byRareza.reduce((t, x) => t + x.n, 0), 30);
  const candy = sheet.inv.find((i) => i.efecto?.stat);
  if (candy) {
    const before = sheet.derived[candy.efecto.stat];
    r = await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "use", uid: candy.uid });
    assert.equal(r.status, 200, r.data.error);
    assert.equal(r.data.sheets[1].derived[candy.efecto.stat], before + 1);
    sheet = r.data.sheets[1];
  }
  const free = sheet.inv.find((i) => i.efecto?.libre);
  if (free) {
    r = await api(p1, { kind: "sheet", player: 1, rev: sheet.rev, op: "use", uid: free.uid });
    assert.equal(r.data.sheets[1].puntosLibres, 1);
    r = await api(p1, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "assign", stat: "INT" });
    assert.equal(r.status, 200, r.data.error);
    assert.equal(r.data.sheets[1].puntosLibres, 0);
  }

  // El DM crea un gacha de evento; mientras está inactivo los jugadores no lo ven.
  r = await api(p1, { kind: "gacha", op: "create", name: "Trampa", die: 2, table: "1-2: Caramelo de Fuerza" });
  assert.equal(r.status, 403);
  r = await api(dm, { kind: "gacha", op: "create", name: "Feria de enero", season: "Enero", die: 4, active: false, table: "1-3: Caramelo de Fuerza\n4: Caramelo de Nivel" });
  assert.equal(r.status, 200, r.data.error);
  const feria = r.data.gachas.find((g) => g.name === "Feria de enero");
  assert.deepEqual(feria.summary.map((x) => [x.premio, x.pct]), [["Caramelo de Fuerza", 75], ["Caramelo de Nivel", 25]]);
  assert.equal((await api(p1, { kind: "state" })).data.gachas.some((g) => g.id === feria.id), false);
  r = await api(dm, { kind: "gacha", op: "create", name: "Rota", die: 4, table: "1-3: Caramelo de Fuerza" });
  assert.equal(r.status, 400, "faltan números");
  r = await api(dm, { kind: "gacha", op: "create", name: "Rota", die: 2, table: "1: Espada inventada\n2: Caramelo de Fuerza" });
  assert.equal(r.status, 400, "premio que no existe");
  r = await api(dm, { kind: "gacha", op: "toggle", id: feria.id, active: true });
  assert.equal((await api(p1, { kind: "state" })).data.gachas.some((g) => g.id === feria.id), true);

  // Bandeja de dados: el DM ve las del grupo; un jugador de otro grupo no.
  r = await api(p1, { kind: "dice", count: 2, sides: 6, mod: 3, label: "Percepción" });
  assert.equal(r.status, 200, r.data.error);
  const roll = r.data.dice[0];
  assert.equal(roll.expr, "2d6+3");
  assert.equal(roll.total, roll.detail[0] + roll.detail[1] + 3);
  assert.equal((await api(dm, { kind: "state" })).data.dice[0].id, roll.id);
  assert.equal((await api(other, { kind: "state" })).data.dice.length, 0);
  r = await api(dm, { kind: "dice", count: 1, sides: 20, private: true, label: "Secreta" });
  assert.equal((await api(p1, { kind: "state" })).data.dice.some((d) => d.label === "Secreta"), false);
  r = await api(dm, { kind: "dice", count: 1, sides: 20, label: "Pública" });
  assert.equal((await api(p1, { kind: "state" })).data.dice.some((d) => d.label === "Pública"), true);
  assert.equal((await api(p1, { kind: "dice", count: 1, sides: 7 })).status, 400);

  // Logo y recursos públicos sin sesión.
  const logo = await app.fetch(new Request(origin + "/media/marca.webp"));
  assert.equal(logo.status, 200);
  assert.equal((await app.fetch(new Request(origin + "/media/niveles/nivel-0.webp"))).status, 200);
  assert.doesNotMatch(await (await app.fetch(new Request(origin + "/media/niveles/nivel-0.webp"))).text(), /RIFF/, "las imágenes de niveles siguen protegidas");
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

// Reglamento de combate de la DM (PA, PM, 1d20, consumibles) y habilidades raciales comprobadas contra su carta.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { engine, playerFighter } from "../src/combat.js";
import { battlefield } from "../src/battlefield.js";
import { loadLore, sheetFromTemplate, derive, newSheet, current, applyOp } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const sheet = (name) => sheetFromTemplate([...lore.characters.values()].find((c) => c.name === name));
const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");

// Dranx en (1,1) y enemigos donde se pida; la tirada universal sale siempre «tirada».
function duelo(foes, tirada, name = "Dranx") {
  const rules = { ...lore.rules, tirada: String(tirada), esquiva: "0", iniciativa: "A.NIVEL == 0 ? 99 : 1" };
  const m = { cols: 9, rows: 5, fog: "1".repeat(45), tiles: "a".repeat(45), props: "", vision: 1, tokens: [{ id: "d", kind: "player", seat: 2, x: 1, y: 1 }] };
  const S = { fighters: [playerFighter(2, sheet(name), lore)], seats: [2], round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, grid: true };
  const f = { status: "combat", mode: "tactica", state: S }, field = battlefield(m, S), eng = engine(f, { ...lore, rules }, field), x = S.fighters[0];
  for (const [i, [cx, cy]] of foes.entries()) {
    const y = eng.spawn(pud, "P" + i, "B", { meta: { token: "e" + i } });
    y.e.cur.pv = 1000;
    m.tokens.push({ id: "e" + i, kind: "enemy", x: cx, y: cy });
    S.fighters.push(y);
  }
  eng.newRound();
  S.order = S.fighters.map((y) => y.fid); S.turn = 0;
  Object.assign(x.e.cur, { pa: 4, pma: 100, pe: 100 });
  const ab = (re) => x.e.abilities.findIndex((a) => re.test(a.name));
  const hit = () => { while (S.pending.length) eng.react(false); };
  return { S, f, eng, x, foes: S.fighters.slice(1), ab, hit, text: () => S.log.map((l) => l.text).join("\n") };
}

test("PA y PM siguen la progresión del reglamento", () => {
  const at = (nivel, AGI) => derive({ nivel, stats: { AGI } }, lore.formulas);
  assert.deepEqual([0, 9, 10, 99, 100, 1000, 2000, 3000].map((n) => at(n, 0).PA), [4, 4, 5, 5, 6, 7, 8, 9]);
  assert.deepEqual([0, 99, 100, 500, 1000, 1499, 1500, 2000].map((a) => at(0, a).PM), [5, 5, 6, 7, 8, 8, 9, 10]);
});

test("1d20: el 1 falla gastando la acción y el 20 duplica el daño final", () => {
  const damage = (tirada) => {
    const g = duelo([[2, 1]], tirada);
    g.eng.use(g.x, g.ab(/^Arte Secreta/), g.foes[0].fid);
    return { n: g.S.pending.length, p: g.S.pending[0], pa: g.x.e.cur.pa, log: g.text() };
  };
  const bad = damage(1), normal = damage(10), crit = damage(20);
  assert.equal(bad.n, 0); assert.equal(bad.pa, 2); assert.match(bad.log, /falla: sacó un 1/);
  assert.equal(crit.p.final, normal.p.final * 2); assert.equal(crit.p.bruto, normal.p.bruto, "la dificultad de esquivar no cambia");
  assert.match(crit.log, /CRÍTICO/);
});

test("consumibles: 2 PA desde la mochila, 1 PA con el anillo dimensional equipado", () => {
  const s = sheet("Dranx"), pa = () => playerFighter(2, s, lore).e.abilities.find((a) => a.tipo === "consumo").pa;
  assert.equal(pa(), 2);
  current(s, lore);
  applyOp(s, { op: "equip", uid: s.inv.find((r) => /dimensional/i.test(lore.items.get(r.item)?.nombre)).uid }, { dm: false, lore });
  assert.equal(pa(), 1);
});

test("Tora: aullido en radio 2 con recarga, potenciación cuerpo a cuerpo y zarpazos en línea", () => {
  const g = duelo([[3, 1], [1, 3], [5, 1]], 10), howl = g.ab(/^Aullido/), claws = g.ab(/^Arte/);
  g.eng.use(g.x, howl, g.foes[0].fid);
  assert.equal(g.S.pending.length, 10, "5 pulsaciones a cada uno de los dos que están a 2 casillas");
  g.hit();
  assert.equal(g.x.e.st.length, 1);
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[howl]), /Se recarga: 5 turnos/);
  assert.throws(() => g.eng.use(g.x, howl, g.foes[0].fid), /Se recarga/);
  g.S.round += 5;
  assert.equal(g.eng.blocked(g.x.e, g.x.e.abilities[howl]), "");
  // Dos enemigos golpeados: sin duelo. Quedan el +50 % del espíritu y el doble por su raíz (Bestia) sobre el golpe final.
  g.x.e.cur.pa = 4;
  g.eng.use(g.x, claws, g.foes[0].fid);
  assert.ok(g.S.pending.every((p) => p.tgt === g.foes[0].fid), "solo el que está en esa dirección");
  assert.ok(g.S.pending.length >= 1 && g.S.pending.length <= 6);
  const plain = duelo([[3, 1], [2, 2]], 10); // mismo zarpazo sin potenciar ni duelo
  plain.x.e.pasivas = [];
  plain.eng.use(plain.x, claws, plain.foes[0].fid);
  assert.equal(g.S.pending[0].final, Math.floor(plain.S.pending[0].final * 1.5 * 2));
});

test("Tora: Duelo Justo suma 200 % (400 % con su raíz), se rompe al golpear a otro y vuelve al eliminarlo", () => {
  const g = duelo([[2, 1], [1, 2]], 10), claws = g.ab(/^Arte/), [a, b] = g.foes;
  const final = (t) => { g.x.e.cur.pa = 4; g.eng.use(g.x, claws, t.fid); const n = g.S.pending[0].final; g.hit(); return n; };
  const first = final(a), other = final(b), broken = final(a);
  // Las garras coinciden con su raíz (Bestia): 200 % sin duelo y 400 % con él. La DM lo aclaró: se suma, no llega a 600 %.
  assert.equal(first, other * 2); assert.equal(broken, other);
  b.e.dead = true;
  assert.equal(final(a), first);
});

test("Tora: el crítico invoca al gato al acabar el turno con la mitad del daño hecho", () => {
  const g = duelo([[2, 1]], 20), t = g.foes[0];
  t.e.cur.pv = 100000; // que sobreviva siempre: con poca vida, el gato no llega a hacer todo su daño
  g.eng.use(g.x, g.ab(/^Arte/), t.fid);
  g.hit();
  const dealt = g.x.e.dealt, before = t.e.cur.pv, B = g.eng.D(t.e);
  t.e.st = []; // sin el sangrado, para medir solo los proyectiles
  g.eng.advance();
  assert.match(g.text(), /gato espiritual de Dranx/);
  assert.equal(before - t.e.cur.pv, Math.max(1, Math.floor(dealt / 2) - Math.floor(B.DEFM / 10)));
  assert.equal(g.x.e.dealt, 0);
});

test("Ex-Machina no sangra ni se envenena; estrenar raza entrega sus habilidades", () => {
  const st = (nombre) => [{ cuando: "al_golpear", hacer: [{ estado: { nombre, turnos: 3 } }] }];
  const g = duelo([[2, 1]], 10, "Vincere"), foe = g.foes[0];
  foe.e.abilities = [{ id: "x", name: "Mordida", tipo: "fisico", base: "5", lado: "enemigo", objetivo: "uno", efectos: [...st("Sangrado"), ...st("Miedo")] }];
  Object.assign(foe.e.cur, { pa: 4 });
  g.eng.use(foe, 0, g.x.fid);
  g.hit();
  assert.deepEqual(g.x.e.st.map((s) => s.nombre), ["Miedo"]);

  const n = newSheet(), tora = [...lore.races.entries()].find(([, r]) => r.name === "Tora")[0];
  current(n, lore);
  n.offer = [tora];
  applyOp(n, { op: "choose", race: tora }, { dm: false, lore });
  assert.equal(n.abilities.length, 4); assert.equal(n.abEquip.length, 4);
  assert.deepEqual(playerFighter(2, n, lore).e.abilities.filter((a) => a.recarga || a.cac).map((a) => a.name), ["Aullido del Trueno Carmesí", "Arte Secreta: Danza de las Siete Garras"]);
});

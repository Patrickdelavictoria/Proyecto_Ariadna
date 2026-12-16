// Fichas del bestiario: totales, resistencias escritas como en las cartas, invocaciones de los jefes y peleas completas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { engine } from "../src/motor.js";
import { battlefield } from "../src/battlefield.js";
import { cleanCreature } from "../src/content.js";
import { loadLore, derive } from "../src/rules.js";
import { mesa as simulador, RAZAS } from "../scripts/probar-razas.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const bicho = (n) => [...lore.creatures.values()].find((c) => c.nombre === n) || assert.fail("falta " + n);
const nuevas = [...lore.creatures.values()].filter((c) => c.id >= 1001 && c.id <= 1016);

// Uno del bando A en (4,4) y otro del B en (5,4); sin críticos, fallos ni esquivas salvo que se pida.
function duelo(a, b, { tirada = "10", x = 5 } = {}) {
  const cols = 30, rows = 10, n = cols * rows, m = { cols, rows, fog: "1".repeat(n), tiles: "a".repeat(n), props: "", vision: 1, tokens: [] };
  const S = { fighters: [], seats: [], round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, grid: true };
  const f = { status: "combat", mode: "tactica", state: S }, eng = engine(f, { ...lore, rules: { ...lore.rules, tirada, esquiva: "0" } }, battlefield(m, S));
  [[a, "A", 4], [b, "B", x]].forEach(([c, side, cx], i) => { S.fighters.push(eng.spawn(c, c.nombre + " " + side, side, { meta: { token: "t" + i } })); m.tokens.push({ id: "t" + i, kind: "enemy", x: cx, y: 4 }); });
  eng.newRound();
  const [p, q] = S.fighters;
  S.order = [p.fid, q.fid]; S.turn = 0;
  for (const y of [p, q]) Object.assign(y.e.cur, { pa: 4, pm: 5 });
  return { S, f, m, eng, p, q, golpe: (ab) => { p.e.abilities = [{ id: "x", name: "X", tipo: "fisico", pa: 0, pm: 0, mana: 0, en: 0, base: "100", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno", alcance: 9, efectos: [], ...ab }]; eng.use(p, 0, q.fid); const { final } = S.pending[0]; S.pending = []; return final; } };
}

test("las 16 fichas nuevas tienen imagen, totales correctos y crecen por nivel", () => {
  assert.equal(nuevas.length, 16);
  const pv = Object.fromEntries(nuevas.map((c) => [c.nombre, derive({ stats: c.stats, nivel: 1, pasivas: c.pasivas, mult: c.recursos_mult }, lore.formulas)]));
  for (const c of nuevas) {
    assert.ok(fs.existsSync(path.join(root, "lore/img", c.img)), c.nombre);
    assert.ok(Object.values(c.crecimiento).reduce((a, b) => a + b) > 0, c.nombre);
    for (const h of c.habilidades) if (h.invoca) bicho(h.invoca);
  }
  // Totales impresos en las fichas que cuadran con su propia fórmula.
  for (const [n, ...t] of [["Teléfaxoro", 191, 196, 142], ["Chizanida", 88, 103, 88], ["Sirebux", 90, 108, 102], ["Confitero CupCakeus", 112, 116, 86], ["Confitero Applepie", 1084, 852, 1052], ["Confitero Donus", 438, 312, 447], ["Don Cambio", 3650, 2890, 2650], ["Don Decibel", 4650, 4950, 4560], ["Coffe-Kraken", 7140, 7070, 7070], ["Don Cannoli", 8260, 8085, 7448]])
    assert.deepEqual([pv[n].PV, pv[n].PMA, pv[n].PE], t, n);
});

test("las resistencias y debilidades escritas con palabras y porcentaje se aplican", () => {
  const base = { ...bicho("Sirebux"), stats: { FUE: 0, CON: 0, AGI: 0, DES: 0, INT: 0, SAB: 0, CAR: 0 } };
  const dano = (def, ab) => duelo(base, { ...base, resistencias: [], debilidades: [], inmunidades: [], ...def }).golpe(ab);
  const neto = dano({}, {});
  assert.equal(neto, 100);
  assert.equal(dano({ resistencias: ["20% de reducción al daño de Fuego."] }, { elem: "fuego" }), 80);
  assert.equal(dano({ resistencias: ["20% de reducción al daño de Fuego."] }, { elem: "agua" }), 100);
  assert.equal(dano({ resistencias: ["20% de reducción al daño Eléctrico."] }, { elem: "electricidad" }), 80);
  assert.equal(dano({ resistencias: ["Resistencia a la magia: 10%.", "Resistencia a los ataques físicos: 30%."] }, { tipo: "fisico" }), 70);
  assert.equal(dano({ resistencias: ["20% de reducción al daño mágico.", "50% de reducción al daño de Hielo."] }, { tipo: "magico", elem: "hielo" }), 40);
  assert.equal(dano({ debilidades: ["Daño de Agua."] }, { elem: "agua" }), 200);
  assert.equal(dano({ debilidades: ["Daño perforante."] }, {}), 100);
  assert.equal(dano({ inmunidades: ["Daño de Agua."] }, { elem: "agua" }), 0);
  // Sin porcentaje, como siempre: la mitad.
  assert.equal(dano({ resistencias: ["Fuego"] }, { elem: "fuego" }), 50);
});

test("el Coffe-Kraken no recibe daño crítico y quien es inmune a un estado no lo sufre", () => {
  const s = bicho("Sirebux"), k = bicho("Coffe-Kraken");
  assert.equal(duelo(s, k, { tirada: "20" }).golpe({}), duelo(s, k).golpe({}));
  assert.ok(duelo(s, s, { tirada: "20" }).golpe({}) > duelo(s, s).golpe({}));
  const sangra = { tipo: "efecto", efectos: [{ cuando: "al_usar", a: "objetivo", si: {}, hacer: [{ estado: { nombre: "Sangrado", turnos: 2, por_turno: { dano: "1", curar: 0, mana: 0, energia: 0 }, mods: {} } }] }] };
  for (const [c, n] of [[bicho("Sirebux Espresso"), 0], [s, 1]]) {
    const t = duelo(s, c);
    t.p.e.abilities = [{ id: "s", name: "S", pa: 0, pm: 0, mana: 0, en: 0, base: "0", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno", alcance: 9, ...sangra }];
    t.eng.use(t.p, 0, t.q.fid);
    assert.equal((t.q.e.st || []).filter((e) => e.nombre === "Sangrado").length, n, c.nombre);
  }
});

test("los jefes invocan solos a los suyos, una vez por recarga, y dejan las variantes fuertes al DM", () => {
  for (const [jefe, quien, n] of [["Papa Jhons", "Chizanida", 3], ["Coffe-Kraken", "Sirebux", 3], ["Sirebux Espresso", "Sirebux", 2]]) {
    const t = duelo(bicho(jefe), bicho("Chizanida")), plan = t.eng.aiPlan(t.p);
    assert.equal(t.p.e.abilities[plan.ab].invoca, quien, jefe);
    t.eng.use(t.p, plan.ab, plan.target);
    const suyos = t.S.fighters.filter((y) => y.summon && y.side === "A");
    assert.equal(suyos.length, n); assert.ok(suyos.every((y) => y.e.name.startsWith(quien)));
    t.p.e.cur.pa = 4;
    assert.ok(!t.p.e.abilities[t.eng.aiPlan(t.p).ab]?.invoca, jefe + " no repite hasta recargar");
    // Lejos de todos no gasta la invocación.
    const lejos = duelo(bicho(jefe), bicho("Chizanida"), { x: 25 }), otro = lejos.eng.aiPlan(lejos.p);
    assert.ok(!otro || otro.ab == null);
  }
});

test("Don Decibel se potencia, abre su pista y alcanza a distancia", () => {
  const t = duelo(bicho("Don Decibel"), bicho("Hidra Chizanida")), usa = (re) => { const i = t.p.e.abilities.findIndex((a) => re.test(a.name)); t.p.e.cur.pa = 4; t.eng.use(t.p, i, t.p.e.abilities[i].lado === "yo" ? t.p.fid : t.q.fid); };
  const antes = t.eng.D(t.p.e).ATKM;
  usa(/Última canción/); assert.equal(t.eng.D(t.p.e).ATKM, antes + 100);
  usa(/Pista de baile/); assert.equal(t.S.zones.length, 1);
  usa(/Bajo aplastante/); assert.equal(t.S.pending.length, 1); t.S.pending = [];
  const l = duelo(bicho("Don Decibel"), bicho("Hidra Chizanida"), { x: 10 }), i = l.p.e.abilities.findIndex((a) => /Disco/.test(a.name));
  l.eng.use(l.p, i, l.q.fid); assert.equal(l.S.pending.length, 1);
});

test("editar una criatura en el catálogo conserva lo que el formulario no enseña", () => {
  const d = bicho("Don Decibel"), copia = JSON.parse(JSON.stringify(d));
  for (const h of copia.habilidades) for (const k of ["zona", "recarga", "abre"]) delete h[k];
  assert.deepEqual(cleanCreature(copia, d, d.id).habilidades, d.habilidades);
});

test("cada criatura nueva pelea hasta el final sin errores", async () => {
  for (const c of nuevas) {
    const t = simulador();
    await t.pelea({ equipos: [RAZAS.slice(0, 3)], criaturas: [{ id: c.id }], nivel: 5, rondas: 6 });
    assert.deepEqual([...t.fallos.keys()], [], c.nombre);
  }
});

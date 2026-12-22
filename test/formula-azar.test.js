// Ariadna Core · fase 1: el azar de las fórmulas viaja con cada evaluación.
// Sin fuente se tira con crypto.randomInt como siempre; con una, solo se usa esa.
import test from "node:test";
import assert from "node:assert/strict";
import { compile, evaluate, azarDeLista, azarDeSemilla } from "../src/formula.js";

test("sin fuente de azar todo sigue igual: dados en su rango y registro", () => {
  for (let i = 0; i < 200; i++) {
    const rolls = [], v = evaluate("2d6 + d(4) + dd(2, 3) + 1", {}, rolls);
    assert.ok(v >= 6 && v <= 24, String(v));
    assert.equal(rolls.length, 3);
    assert.match(rolls[0], /^2d6=\d\+\d$/);
    assert.match(rolls[1], /^d4=\d$/);
    assert.match(rolls[2], /^2d3=\d\+\d$/);
  }
});

test("con una lista, cada dado literal, d() y dd() toma su cara en orden", () => {
  const azar = azarDeLista([5, 2, 6, 4, 1, 3]), rolls = [];
  assert.equal(evaluate("d20 + 2d6 + d(4) + dd(2, 3)", {}, rolls, azar), 5 + 2 + 6 + 4 + 1 + 3);
  assert.deepEqual(rolls, ["d20=5", "2d6=2+6", "d4=4", "2d3=1+3"]);
  assert.equal(azar.consumidas(), 6);
  assert.equal(azar.quedan(), 0);
});

test("las ramas que no se evalúan no gastan dados", () => {
  const azar = azarDeLista([2, 7]);
  assert.equal(evaluate("1 ? d6 : d20", {}, [], azar), 2);
  assert.equal(evaluate("0 && d6", {}, [], azar), 0);
  assert.equal(evaluate("1 || d6", {}, [], azar), 1);
  assert.equal(evaluate("A.FUE > 10 ? d100 : d8", { A: { FUE: 3 } }, [], azar), 7);
  assert.equal(azar.quedan(), 0);
});

test("dos mesas con la misma fórmula compilada no se roban tiradas", () => {
  const src = "d20 + floor(A.FUE/10) + dd(2, 6)";
  assert.equal(compile(src), compile(src), "la fórmula compilada se comparte");
  const mesa1 = azarDeLista([1, 1, 1, 20, 6, 6]), mesa2 = azarDeLista([20, 6, 6, 1, 1, 1]);
  const r1 = [], r2 = [], A = { FUE: 30 };
  const seguidas = [evaluate(src, { A }, r1, mesa1), evaluate(src, { A }, r2, mesa2), evaluate(src, { A }, r1, mesa1), evaluate(src, { A }, r2, mesa2)];
  assert.deepEqual(seguidas, [6, 35, 35, 6]);
  assert.deepEqual(r1, ["d20=1", "2d6=1+1", "d20=20", "2d6=6+6"]);
  assert.deepEqual(r2, ["d20=20", "2d6=6+6", "d20=1", "2d6=1+1"]);
  assert.deepEqual([mesa1.quedan(), mesa2.quedan()], [0, 0]);
  // Una evaluación sin fuente en medio no toca ninguna de las dos.
  const otra = azarDeLista([4, 4, 4]);
  evaluate(src, { A }, [], otra); evaluate(src, { A });
  assert.equal(otra.quedan(), 0);
});

test("la fuente se valida: un dado de más o una cara que no cabe es un error", () => {
  assert.throws(() => evaluate("d6 + d6", {}, [], azarDeLista([3])), /d6 de más/);
  assert.throws(() => evaluate("d6", {}, [], azarDeLista([7])), /no cabe en un d6/);
  assert.throws(() => evaluate("d6", {}, [], () => 6), /dio 6 para un d6/);
  assert.throws(() => evaluate("d6", {}, [], () => 1.5), /dio 1.5/);
  assert.throws(() => evaluate("d6", {}, [], () => -1), /dio -1/);
});

test("una fórmula no puede leer la fuente ni el registro", () => {
  const azar = azarDeLista([]);
  assert.equal(evaluate("ROLLS + AZAR", { ROLLS: 0 }, [], azar), 0);
  assert.throws(() => compile("azar"), /no conozco/);
  assert.throws(() => compile("rolls"), /no conozco/);
});

test("la misma semilla da la misma secuencia, en rango, y otra semilla otra", () => {
  const a = azarDeSemilla(42), b = azarDeSemilla(42), c = azarDeSemilla(43);
  const tira = (azar) => Array.from({ length: 300 }, (_, i) => evaluate(`d${[2, 6, 20, 100][i % 4]}`, {}, [], azar));
  const ta = tira(a), tb = tira(b), tc = tira(c);
  assert.deepEqual(tb, ta);
  assert.notDeepEqual(tc, ta);
  ta.forEach((v, i) => assert.ok(v >= 1 && v <= [2, 6, 20, 100][i % 4]));
  const caras = new Set(Array.from({ length: 600 }, () => evaluate("d6", {}, [], a)));
  assert.equal(caras.size, 6, "salen todas las caras");
});

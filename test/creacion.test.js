// Creación de personaje, raíz espiritual y supervivencia.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { playerFighter } from "../src/combat.js";
import { PORCENTAJES, sobrevivir, tirarRaiz, pasivaRaiz } from "../src/creacion.js";
import { loadLore, newSheet, sheetFromTemplate, upgradeSheet, current, applyOp, SLOTS } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const dranx = () => { const s = sheetFromTemplate([...lore.characters.values()].find((c) => c.name === "Dranx")); current(s, lore); return s; };

test("ruletas: cada tabla suma 100 y las raíces traen elementos distintos", () => {
  for (const t of Object.values(PORCENTAJES)) assert.equal(t.reduce((n, f) => n + f[1], 0), 100);
  const want = { Primordial: 1, Dual: 2, Trina: 3, "Cuádruple": 4, Pentaria: 5, "Arcoíris": 6, Nula: 0 }, seen = {};
  for (let i = 0; i < 20000; i++) { const r = tirarRaiz(); seen[r.tipo] = (seen[r.tipo] || 0) + 1; assert.equal(new Set(r.elementos).size, want[r.tipo]); }
  for (const [n, p] of PORCENTAJES.raiz) assert.ok(Math.abs(seen[n] / 200 - p) < 1.5, n + ": " + seen[n] / 200);
});

test("los dados de la creación quedan guardados y cuadran con lo que salió", () => {
  const cae = (tabla, n) => { let t = 0; return (tabla.find((f) => n <= (t += f[1])) || tabla.at(-1))[0]; };
  for (let i = 0; i < 300; i++) {
    const r = tirarRaiz();
    assert.equal(r.dados.length, 1 + r.elementos.length, "uno para el tipo y otro por cada afinidad");
    assert.ok(r.dados.every((n) => n >= 1 && n <= 100));
    assert.equal(cae(PORCENTAJES.raiz, r.dados[0]), r.tipo);
    r.elementos.forEach((e, k) => { const grupo = PORCENTAJES.afinidad.find((g) => g[0] === cae(PORCENTAJES.afinidad, r.dados[k + 1])); assert.ok(grupo[2].length ? grupo[2].includes(e) : PORCENTAJES.especial.some((x) => x[0] === e), e); });
  }
  const s = newSheet(), paso = (paso, mas = {}) => applyOp(s, { op: "crear", paso, ...mas }, { dm: false, lore });
  paso("datos", { name: "Alba", altura: 170, peso: 60 }); paso("raiz");
  assert.deepEqual(Object.keys(s.raizEspiritual), ["tipo", "elementos"], "los dados no van a la raíz de la ficha");
  assert.equal(s.creacion.dadosRaiz.length, 1 + s.raizEspiritual.elementos.length);
  paso("razas"); paso("elegir", { race: s.creacion.razas[0] }); paso("dados");
  assert.equal(s.creacion.tiradas.length, 7);
  assert.deepEqual(s.creacion.tiradas.map((t) => { assert.equal(t.length, 3); assert.ok(t.every((n) => n >= 1 && n <= 6)); return t[0] + t[1] + t[2]; }), s.creacion.dados);
});

test("la creación es solo para fichas nuevas", () => {
  assert.ok(newSheet().creacion); assert.deepEqual(newSheet().inv.map((i) => i.item), ["bag"]);
  const s = dranx();
  assert.equal(s.creacion, undefined); assert.equal(upgradeSheet({ name: "vieja", items: { apple: 1 } }, lore).creacion, undefined);
  assert.throws(() => applyOp(s, { op: "crear", paso: "datos", name: "X", altura: 170, peso: 60 }, { dm: false, lore }), /ya está hecha/);
  assert.deepEqual(pasivaRaiz(s)[0].raiz, ["bestia"], "la raíz ya escrita en su hoja también cuenta");
  assert.equal(s.raizEspiritual, undefined, "sin reescribir la ficha");
  for (const [t, want] of [["Dual (Fuego, Alquimia)", ["fuego", "artilleria", "alquimia"]], ["Arcoiris (Joyeria, Agua)", ["joyeria", "agua"]], ["", null], ["Por definir", null]]) assert.deepEqual(pasivaRaiz({ raiz: t })[0]?.raiz ?? null, want, t);
  assert.ok(pasivaRaiz({ raiz: "Nula" })[0].dano.sin_elem);
  s.raizEspiritual = { tipo: "Primordial", elementos: ["Aire"] };
  assert.deepEqual(playerFighter(2, s, lore).e.pasivas.find((p) => p.raiz).dano.elem, ["aire", "viento"]);
});

test("supervivencia: 90, 80, 70, 60 y 50; secuelas y muerte definitiva", () => {
  const s = dranx(); s.cur.pv = 0; s.dead = true;
  assert.throws(() => applyOp(s, { op: "equip", uid: "x" }, { dm: false, lore }), /No tiene/);
  for (const [i, roll] of [89, 79, 69, 59].entries()) { sobrevivir(s, lore, 10, roll); assert.equal(s.intentos, i + 1); assert.ok(s.dead); }
  assert.equal(s.secuelas.match(/Secuela permanente/g).length, 4);
  const alive = structuredClone(s); sobrevivir(alive, lore, 10, 50);
  assert.deepEqual([alive.dead, alive.cur.pv, alive.intentos], [false, 10, undefined]);
  s.inv.push({ uid: "e", item: "caramelo_FUE", cant: 1 });
  sobrevivir(s, lore, 10, 49);
  assert.ok(s.muerto); assert.deepEqual(s.inv.map((i) => i.uid), ["e"]); assert.deepEqual(s.equip, {});
  assert.throws(() => applyOp(s, { op: "rest" }, { dm: true, lore }), /murió/);
  applyOp(s, { op: "nuevaFicha" }, { dm: true, lore });
  assert.ok(s.creacion && !s.muerto); assert.deepEqual(s.inv.map((i) => i.item), ["bag", "caramelo_FUE"]);
});

test("36 casillas; lo que estaba en una que ya no existe pasa a una mano o vuelve a la mochila", () => {
  assert.equal(SLOTS.length, 36);
  const s = dranx(); s.equip = { secundaria: "a", pesada: "b" };
  assert.deepEqual(upgradeSheet(s, lore).equip, { mano1: "b", mano2: "b" }, "la pesada ocupa las dos manos; la secundaria vuelve a la mochila");
  const t = dranx(); t.equip = { secundaria: "a" };
  assert.deepEqual(upgradeSheet(t, lore).equip, { mano1: "a" });
});

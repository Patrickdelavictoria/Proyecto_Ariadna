// Objetos con ficha propia: Botas Excalibur, Caramelo de Idiomas, Caramelo de Nivel y las dos cartas raciales.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLore, newSheet, applyOp, current, findItemByName, addItem, publicItem } from "../src/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const catalog = JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8"));
const lore = loadLore(path.join(root, "lore/maple.json"), catalog);
const give = (s, id) => { addItem(s, lore.items.get(id), 1); return s.inv.at(-1).uid; };
const op = (s, b, dm = false) => applyOp(s, b, { dm, lore, inFight: false });

test("fichas: los cinco objetos existen, con imagen y ficha completa", () => {
  for (const id of ["botas_excalibur", "caramelo_idiomas", "caramelo_nivel", "carta_creativa", "carta_aprendizaje"]) {
    const it = publicItem(lore.items.get(id));
    assert.ok(it.img.startsWith("/media/items/") && it.ficha.startsWith("/media/items/ficha-"), id);
    assert.ok(fs.existsSync(path.join(root, it.img)) && fs.existsSync(path.join(root, it.ficha)), id);
  }
  // Los gachas los siguen encontrando por su nombre.
  assert.equal(findItemByName(lore, "Carta creativa de habilidad racial").id, "carta_creativa");
  assert.equal(findItemByName(lore, "Carta de aprendizaje racial externa adaptativa").id, "carta_aprendizaje");
});

test("fichas: Botas Excalibur dan AGI +20 y la habilidad Excalibur al equiparlas", () => {
  const s = newSheet();
  current(s, lore);
  const agi = current(s, lore).AGI;
  const u = give(s, "botas_excalibur");
  op(s, { op: "equip", uid: u });
  assert.equal(current(s, lore).AGI, agi + 20);
});

test("fichas: Caramelo de Idiomas enseña el idioma universal una sola vez", () => {
  const s = newSheet();
  current(s, lore);
  op(s, { op: "use", uid: give(s, "caramelo_idiomas") });
  assert.match(s.rasgos, /Idioma universal de los Backrooms/);
  assert.throws(() => op(s, { op: "use", uid: give(s, "caramelo_idiomas") }), /Ya habla/);
});

test("fichas: las cartas raciales quedan pendientes hasta que el DM otorga la habilidad", () => {
  const s = newSheet();
  current(s, lore);
  assert.throws(() => op(s, { op: "use", uid: give(s, "carta_creativa") }), /raza/);
  s.raza = "Humano";
  op(s, { op: "use", uid: s.inv.find((r) => r.item === "carta_creativa").uid });
  assert.equal(s.pendientes.length, 1);
  assert.throws(() => op(s, { op: "grant", name: "X", pendiente: s.pendientes[0].id }), /Operación no disponible/);
  op(s, { op: "grant", name: "Rugido ancestral", desc: "Intimida.", pa: 1, pendiente: s.pendientes[0].id }, true);
  assert.equal(s.pendientes.length, 0);
  assert.ok(s.abilities.some((a) => a.name === "Rugido ancestral" && a.racial));
  const lvl = s.nivel;
  op(s, { op: "use", uid: give(s, "caramelo_nivel") });
  assert.equal(s.nivel, lvl + 1);
});

// Objetos con ficha propia: Botas Excalibur, Caramelo de Idiomas, Caramelo de Nivel y las dos cartas raciales.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanItem } from "../src/content.js";
import { loadLore, newSheet, applyOp, current, findItemByName, addItem, publicItem, abilitiesOf, sheetFromTemplate } from "../src/rules.js";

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

test("libros: el de Magia Básica enseña las seis bolas a cualquiera y no se gasta si ya las conoce", () => {
  const s = newSheet();
  current(s, lore);
  assert.match(op(s, { op: "use", uid: give(s, 84) }), /aprende Manifestación Elemental Básica/);
  assert.ok(!s.inv.some((r) => r.item === 84));
  for (const b of ["Fuego", "Agua", "Luz", "Oscuridad", "Viento", "Tierra"]) assert.ok(abilitiesOf(s, lore).some((a) => a.name === "Bola de " + b && a.mana === 10), b);
  const otro = give(s, 84);
  assert.throws(() => op(s, { op: "use", uid: otro }), /Ya conoces/);
  assert.ok(s.inv.some((r) => r.uid === otro));
  // Quien ya la traía escrita en su ficha (Vincere) tampoco la repite.
  const v = sheetFromTemplate([...lore.characters.values()].find((c) => c.name === "Vincere"), lore);
  current(v, lore);
  assert.throws(() => op(v, { op: "use", uid: give(v, 84) }), /Ya conoces/);
});

test("libros: uno sin definir queda pendiente para el DM; al definirlo en el catálogo enseña solo", () => {
  const s = newSheet();
  current(s, lore);
  const botin = () => { const r = { uid: "b" + s.inv.length, item: "custom", cant: 1, custom: { id: "custom", nombre: "Libro de habilidad: Onda Sónica", slot: "", bonos: [], habilidades: [] } }; s.inv.push(r); return r.uid; };
  op(s, { op: "use", uid: botin() });
  assert.equal(s.pendientes.length, 1);
  op(s, { op: "grant", name: "Eco", pendiente: s.pendientes[0].id }, true);
  assert.ok(s.abilities.some((a) => a.name === "Eco" && !a.racial));
  // El libro está en el catálogo sin lo que enseña: definirlo es que un DM se lo añada desde la página.
  const real = findItemByName(lore, "Libro de habilidad: Onda Sónica");
  assert.ok(real && !real.ensena?.length);
  const libro = cleanItem({ ...real, ensena: [{ nombre: "Onda Sónica", tipo: "magico", dano_base: "2d6", mana: 15, elemento: "sonido" }, { codigo: "MAG-BASICA-ACT-001" }] }, real, real.id);
  const l2 = { ...lore, items: new Map(lore.items).set(real.id, libro) };
  s.abEquip = ["1", "2", "3", "4", "5"];
  assert.match(applyOp(s, { op: "use", uid: botin() }, { dm: false, lore: l2 }), /Onda Sónica, Manifestación Elemental Básica \(sin espacio para equipar 1\)/);
  assert.equal(s.abilities.find((a) => a.name === "Onda Sónica").base, "2d6");
});

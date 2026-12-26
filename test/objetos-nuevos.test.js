// Los 64 objetos que sueltan las criaturas del Nivel 6 (90 a 153) y los modelos 3D de inventario.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadLore, findItemByName, publicItem, slotKeys, newSheet, addItem, applyOp, current, derived } from "../src/rules.js";
import { cleanItem, imageOk } from "../src/content.js";

const ruta = (r) => new URL("../" + r, import.meta.url);
const lore = loadLore(ruta("lore/maple.json"), JSON.parse(fs.readFileSync(ruta("src/catalog.json"), "utf8")));
const crudo = JSON.parse(fs.readFileSync(ruta("lore/maple.json"), "utf8"));
const NUEVOS = Array.from({ length: 64 }, (_, i) => 90 + i);

test("Objetos nuevos · los 64 están en el catálogo, con icono, y un DM puede editarlos sin perder nada", () => {
  for (const id of NUEVOS) {
    const it = crudo.items.find((i) => i.id === id);
    assert.ok(it, "falta el " + id);
    assert.equal(it.img, "/media/items/3d/" + id + ".webp");
    assert.ok(imageOk(it.img) && fs.statSync(ruta(it.img.slice(1))).size > 300, it.nombre);
    assert.ok(it.descripcion.length > 20 && it.rareza && it.identificador, it.nombre);
    if (it.slot) assert.ok(slotKeys(it.slot).length > 0, it.nombre + " no cabe en ninguna casilla: " + it.slot);
    // Guardarlo desde Catálogo lo deja como estaba.
    const { ensena, ...limpio } = cleanItem(it, it, id);
    assert.deepEqual(ensena, []);
    assert.deepEqual(limpio, it, it.nombre);
    assert.equal(publicItem(lore.items.get(id)).nombre, it.nombre);
  }
  // Nada de la hoja de trabajo de quien los transcribió, ni enlaces a los documentos de dirección.
  const texto = JSON.stringify(crudo.items);
  assert.doesNotMatch(texto, /_ficha|drive_id|imagen_original|https?:\/\/|docs\.google|drive\.google/);
});

test("Objetos nuevos · el botín de las 16 criaturas encuentra su objeto, con su misma rareza", () => {
  // Lo que todavía no es un objeto: las monedas son dinero y la cafetera no tiene carta.
  const SIN = ["Monedas de cobre", "Monedas de plata", "Monedas de oro", "Cafetera deluxe Marca Sirebux"], sueltos = new Set(), faltan = [];
  for (const c of [...lore.creatures.values()].filter((c) => c.id >= 1001 && c.id <= 1016)) for (const l of c.loot) {
    const it = findItemByName(lore, l.objeto);
    if (!it) { faltan.push(l.objeto); continue; }
    assert.equal(it.rareza, l.rareza, c.nombre + " · " + l.objeto);
    sueltos.add(it.id);
  }
  assert.deepEqual([...new Set(faltan)].sort(), [...SIN].sort());
  assert.deepEqual(NUEVOS.filter((id) => !sueltos.has(id)), [], "objetos que no suelta nadie");
});

test("Objetos nuevos · se equipan en su casilla con sus bonos, y lo que aún no tiene mecánica avisa al usarlo", () => {
  const s = newSheet();
  current(s, lore);
  const antes = derived(s, lore), uid = (id) => s.inv.find((i) => i.item === id).uid, op = (b) => applyOp(s, b, { dm: false, lore });
  for (const id of [153, 124, 125, 117, 97, 143, 131, 98]) { addItem(s, lore.items.get(id), 1); op({ op: "equip", uid: uid(id) }); }
  const en = Object.fromEntries(Object.entries(s.equip).map(([k, u]) => [k, s.inv.find((i) => i.uid === u).item]));
  assert.deepEqual(en, { armadura: 153, hombro_i: 124, hombro_d: 125, mano1: 117, mano2: 97, anillo1: 143, cara: 131, casco: 98 });
  const d = derived(s, lore);
  // Gabardina +40 CON, DES y SAB y +20 a las dos defensas; hombreras +7 a seis atributos; escudo +30 CON; Mostacho +44 CAR y +10 a daño y defensa; casco +3 y +2.
  assert.deepEqual(["CON", "DES", "SAB", "CAR", "FUE", "INT"].map((k) => d[k] - antes[k]), [77, 40, 47, 51, 7, 7]);
  assert.ok(d.DEFF > antes.DEFF + 33 && d.DEFM > antes.DEFM + 32 && d.ATKF > antes.ATKF + 10);
  // La tarta cura lo que dice su carta; la rebanada pide un dado y se lo deja al DM.
  s.cur.pv = 1;
  addItem(s, lore.items.get(116), 1); addItem(s, lore.items.get(92), 1);
  assert.match(op({ op: "use", uid: uid(116) }), /\+20 PV/);
  assert.match(op({ op: "use", uid: uid(92) }), /su efecto lo aplica el DM/);
  assert.ok(!s.inv.some((i) => i.item === 92 || i.item === 116));
  // Un libro sin definir queda pendiente, como los demás.
  addItem(s, lore.items.get(151), 1);
  assert.match(op({ op: "use", uid: uid(151) }), /el DM registrará/);
});

test("Objetos nuevos · cada modelo de inventario es de un objeto del catálogo y está entero", () => {
  const dir = ruta("media/items/3d/"), modelos = fs.readdirSync(dir).filter((f) => f.endsWith(".glb") && !f.startsWith("caja-carton"));
  assert.ok(modelos.length >= 130);
  for (const f of modelos) {
    const clave = f.slice(0, -4), id = /^\d+$/.test(clave) ? +clave : clave, it = lore.items.get(id);
    assert.match(clave, /^[A-Za-z0-9_]{1,40}$/);
    assert.ok(it, "modelo sin objeto: " + f);
    const b = fs.readFileSync(new URL(f, dir));
    assert.equal(b.toString("ascii", 0, 4), "glTF");
    assert.equal(b.readUInt32LE(8), b.length);
    const fin = 20 + b.readUInt32LE(12), g = JSON.parse(b.subarray(20, fin));
    assert.equal(g.nodes[0].name, it.nombre, f);
    // Una malla de una pieza, con su color por vértice y sin nada fuera del archivo: es lo que sabe pintar Objeto3D.gd.
    assert.deepEqual([g.nodes.length, g.meshes.length, g.meshes[0].primitives.length, g.buffers.length, g.buffers[0].uri, g.images, g.textures, g.skins, g.animations], [1, 1, 1, 1, undefined, undefined, undefined, undefined, undefined], f);
    const p = g.meshes[0].primitives[0], pos = g.accessors[p.attributes.POSITION], ind = g.accessors[p.indices];
    assert.ok(p.attributes.COLOR_0 != null && p.attributes.NORMAL != null, f);
    assert.ok(pos.max.every((v, i) => v > pos.min[i]) && pos.max.every((v, i) => v - pos.min[i] < 2), f + " mide algo raro");
    assert.equal(g.accessors[p.attributes.COLOR_0].count, pos.count);
    assert.equal(ind.count % 3, 0);
    const lee = ind.componentType === 5125 ? (o) => b.readUInt32LE(o) : (o) => b.readUInt16LE(o), paso = ind.componentType === 5125 ? 4 : 2, inicio = fin + 8 + (g.bufferViews[ind.bufferView].byteOffset || 0) + (ind.byteOffset || 0);
    for (let i = 0; i < ind.count; i++) assert.ok(lee(inicio + i * paso) < pos.count, f);
  }
  // Los 64 nuevos tienen modelo: es de donde sale su icono (arte3d/objetos/iconos.gd).
  for (const id of NUEVOS) assert.ok(modelos.includes(id + ".glb"), "sin modelo: " + id);
});

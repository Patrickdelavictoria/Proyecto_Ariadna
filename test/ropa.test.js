// La ropa que trae puesta cada personaje 3D es un objeto más: Común, sin efecto, y quien la lleva equipada se ve con ella.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLore, newSheet, addItem, applyOp, vestido, slotKeys, publicItem, bonosOf, abilitiesOf, pasivasOf, SLOTS } from "../src/rules.js";
import { cleanItem } from "../src/content.js";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lee = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const lore = loadLore(path.join(root, "lore/maple.json"), lee("src/catalog.json")), ROPA = lee("lore/ropa.json").personajes;
const prendas = Object.entries(ROPA).flatMap(([de, p]) => p.prendas.map((x) => ({ ...x, de })));
const TROZOS = ["coronilla", "torso", "cintura", "cadera", ...["brazo", "antebrazo", "mano", "muslo", "pierna", "tobillo", "pie"].flatMap((t) => [t, t + "_izq", t + "_der"])];

test("Ropa · cada prenda es un objeto Común, sin efecto, con su casilla y su icono", () => {
  assert.ok(prendas.length >= 57);
  assert.equal(new Set(prendas.map((p) => p.id)).size, prendas.length, "dos prendas con el mismo id");
  for (const p of prendas) {
    const it = lore.items.get(p.id);
    assert.ok(it, p.id + " no está en el catálogo");
    assert.deepEqual([it.nombre, it.tipo, it.rareza, it.slot, it.prenda], [p.nombre, "Ropa", "Común", p.ranura, p.de]);
    assert.ok(slotKeys(it.slot).length, p.id + ": la casilla «" + it.slot + "» no existe");
    assert.deepEqual([it.bonos, it.habilidades, it.pasivas, it.efectos, it.efecto ?? null, it.consumible ?? null], [[], [], [], [], null, null], p.id + " no debe dar nada");
    assert.match(p.id, /^[a-z0-9_]+$/);
    assert.ok(fs.existsSync(path.join(root, "media/3d", p.de + ".glb")), p.id + ": no hay modelo de " + p.de);
    assert.match(it.img, /^\/media\/items\/ropa\/[a-z0-9-]+\.webp$/);
    assert.ok(fs.existsSync(path.join(root, it.img.slice(1))), p.id + " no tiene icono: node arte3d/taller/iconos.mjs");
    for (const t of p.tapa) assert.ok(TROZOS.includes(t), p.id + " tapa «" + t + "», que no es un trozo del cuerpo base");
    // La piel que su dueño enseña con la prenda va aparte de la tela: sustituye otros trozos y no pasa a quien se la ponga.
    for (const t of p.piel?.tapa ?? []) assert.ok(TROZOS.includes(t) && !p.tapa.includes(t), p.id + ": su piel sustituye «" + t + "», que no es un trozo o ya lo tapa la tela");
    assert.ok(p.piezas.length && (!p.piel || (p.piel.piezas.length && p.piel.tapa.length)), p.id + " no tiene tela, o dice «piel» sin piezas o sin trozos");
    assert.ok(!prendas.some((x) => "piel_" + x.id === p.id), p.id + " se llama como la piel de otra prenda");
    assert.equal(publicItem(it).slot, p.ranura);
  }
  assert.equal(typeof lore.items.get(lee("lore/maple.json").items[0].id)?.id, "number", "los objetos de siempre siguen ahí");
});

test("Ropa · nadie trae de origen más prendas de las que caben en una casilla", () => {
  for (const [de, p] of Object.entries(ROPA)) {
    const cuenta = {};
    for (const x of p.prendas) cuenta[x.ranura] = (cuenta[x.ranura] || 0) + 1;
    for (const [r, n] of Object.entries(cuenta)) assert.ok(n <= SLOTS.filter((s) => s.type === r).length, `${de} trae ${n} prendas de «${r}»`);
  }
});

test("Ropa · equiparla no cambia ningún número de la ficha y «vestido» dice lo que lleva", () => {
  const s = newSheet(), antes = JSON.stringify([bonosOf(s, lore), abilitiesOf(s, lore).map((a) => a.nombre), pasivasOf(s, lore)]);
  for (const id of ["boina_de_vincere", "botas_de_alice", "bag"]) addItem(s, lore.items.get(id), 1);
  assert.deepEqual(vestido(s, lore), []);
  for (const id of ["boina_de_vincere", "botas_de_alice"]) applyOp(s, { op: "equip", uid: s.inv.find((i) => i.item === id).uid }, { dm: false, lore });
  assert.deepEqual(vestido(s, lore).sort(), ["boina_de_vincere", "botas_de_alice"]);
  assert.deepEqual([s.equip.casco, s.equip.botas].map((u) => s.inv.find((i) => i.uid === u).item), ["boina_de_vincere", "botas_de_alice"]);
  assert.equal(JSON.stringify([bonosOf(s, lore), abilitiesOf(s, lore).map((a) => a.nombre), pasivasOf(s, lore)]), antes);
  applyOp(s, { op: "unequip", slot: "casco" }, { dm: false, lore });
  assert.deepEqual(vestido(s, lore), ["botas_de_alice"]);
});

test("Ropa · un DM que la retoca en Catálogo no le quita la figura", () => {
  const vieja = lore.items.get("boina_de_vincere"), nueva = cleanItem({ ...vieja, descripcion: "La boina de alguien que toma mucho café." }, vieja, vieja.id, new Set());
  assert.deepEqual([nueva.prenda, nueva.slot, nueva.img, nueva.descripcion], ["vincere", "casco", "/media/items/ropa/boina-de-vincere.webp", "La boina de alguien que toma mucho café."]);
});

test("Ropa · lo que alguien lleva puesto lo ven los demás en su ficha del mapa", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa), estado = async (p) => (await mesa.api(p, { kind: "state" })).data;
  await mesa.colocar({ 1: [x, y], 2: [x + 1, y] });
  const suya = async () => (await estado(2)).map.tokens.find((t) => t.kind === "player" && !t.mine);
  assert.equal((await suya()).viste, undefined, "sin nada equipado no viaja nada: cada quien va con su ropa de origen");
  let s = (await estado(1)).sheets[1];
  s = (await mesa.api(19, { kind: "sheet", player: 1, rev: s.rev, op: "give", item: "boina_de_vincere", cant: 1 })).data.sheets[1];
  const boina = s.inv.find((i) => i.id === "boina_de_vincere");
  const icono = await mesa.app.fetch(new Request("https://mesa.test" + boina.img));
  assert.deepEqual([icono.status, icono.headers.get("Content-Type")], [200, "image/webp"], "la mesa no sirve el icono de una prenda");
  assert.deepEqual([boina.tipo, boina.rareza, boina.slot], ["Ropa", "Común", "casco"]);
  const puesta = await mesa.api(1, { kind: "sheet", player: 1, rev: s.rev, op: "equip", uid: boina.uid });
  assert.equal(puesta.status, 200, puesta.data.error);
  assert.deepEqual((await suya()).viste, ["boina_de_vincere"]);
  assert.deepEqual((await estado(1)).map.tokens.find((t) => t.mine).viste, ["boina_de_vincere"]);
  s = puesta.data.sheets[1];
  assert.equal((await mesa.api(1, { kind: "sheet", player: 1, rev: s.rev, op: "unequip", slot: "casco" })).status, 200);
  assert.equal((await suya()).viste, undefined);
});

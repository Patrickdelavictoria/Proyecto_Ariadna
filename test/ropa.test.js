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
  // Lo que se dibuja pieza a pieza viaja con su casilla: la lanza en la mano en que la lleve.
  s = (await mesa.api(19, { kind: "sheet", player: 1, rev: s.rev, op: "give", item: 97, cant: 1 })).data.sheets[1];
  const lanza = await mesa.api(1, { kind: "sheet", player: 1, rev: s.rev, op: "equip", uid: s.inv.find((i) => i.id === 97).uid, slot: "mano2" });
  assert.equal(lanza.status, 200, lanza.data.error);
  assert.deepEqual((await suya()).viste, ["boina_de_vincere", "97@mano2"]);
  s = lanza.data.sheets[1];
  assert.equal((await mesa.api(1, { kind: "sheet", player: 1, rev: s.rev, op: "unequip", slot: "mano2" })).status, 200);
  s = (await estado(1)).sheets[1];
  assert.equal((await mesa.api(1, { kind: "sheet", player: 1, rev: s.rev, op: "unequip", slot: "casco" })).status, 200);
  assert.equal((await suya()).viste, undefined);
});

// Lo que se equipa y se dibuja pieza a pieza (la gabardina, un anillo, la lanza): dónde va en cada cuerpo lo dice lore/equipo3d.json.
const EQUIPO = lee("lore/equipo3d.json");

test("Equipo con figura · la tabla habla de objetos que existen, de sus casillas y de piezas que están", () => {
  const tipos = new Set(SLOTS.map((s) => s.type));
  assert.ok(lore.figuras.size >= 28 && Object.keys(EQUIPO.objetos).every((id) => lore.figuras.has(id)));
  for (const [id, o] of Object.entries(EQUIPO.objetos)) {
    const it = lore.items.get(/^\d+$/.test(id) ? +id : id);
    assert.ok(it, "el objeto " + id + " no está en el catálogo");
    assert.equal(it.slot, o.ranura, id + ": la tabla y el catálogo no dicen la misma casilla");
    assert.ok(!it.prenda, id + " ya es una prenda de ropa.json");
    for (const r of o.quita || []) assert.ok(tipos.has(r), id + " quita «" + r + "», que no es una casilla");
    for (const t of [...(o.tapa || []), ...(o.forra || []).flatMap((f) => f.trozos)]) assert.ok(TROZOS.includes(t), id + ": «" + t + "» no es un trozo del cuerpo base");
    for (const f of o.forra || []) assert.match(f.color, /^[0-9a-f]{6}$/);
  }
  assert.deepEqual(Object.keys(EQUIPO.personajes).sort(), Object.keys(ROPA).sort(), "la tabla no tiene los mismos cuerpos que ropa.json");
  const usadas = new Set();
  for (const [q, t] of Object.entries(EQUIPO.personajes)) for (const [id, filas] of Object.entries(t)) {
    const o = EQUIPO.objetos[id];
    assert.ok(o && filas.length, q + ": " + id + " no está en «objetos» o no tiene piezas");
    const deMano = ["mano", "secundaria"].includes(o.ranura), casillas = deMano ? ["der", "izq"] : slotKeys(o.ranura);
    for (const [pieza, hueso, base, origen, variante] of filas) {
      assert.match(pieza, /^[A-Za-z0-9_-]{1,40}$/);
      assert.ok(fs.existsSync(path.join(root, "media/items/3d/equipo", pieza + ".glb")), id + ": falta la pieza " + pieza);
      usadas.add(pieza + ".glb");
      assert.match(hueso, /^[a-z]+(_izq|_der)?$/);
      assert.ok(base.length === 9 && origen.length === 3 && [...base, ...origen].every(Number.isFinite), id + " en " + q + ": sitio mal escrito");
      if (variante !== undefined) assert.ok(casillas.includes(variante), id + ": «" + variante + "» no es una casilla de " + o.ranura);
    }
    // Lo que va en una mano sirve para las dos, y lo que cambia de sitio tiene piezas para todas sus casillas.
    const variantes = [...new Set(filas.map((f) => f[4]).filter(Boolean))].sort();
    if (deMano || variantes.length) assert.deepEqual(variantes, [...casillas].sort(), id + " en " + q + ": le faltan casillas");
  }
  // Los dos cortes de la capa no salen en la tabla: los elige Godot cuando va sobre la gabardina o el vestido.
  for (const f of fs.readdirSync(path.join(root, "media/items/3d/equipo"))) assert.ok(usadas.has(f) || /^101-capa-(maid|gabardina)\.glb$/.test(f), f + " no la usa nadie");
});

test("Equipo con figura · «vestido» da cada cosa con su casilla, una vez, y calla lo que no tiene figura", () => {
  const s = newSheet(), poner = (mundo, id, slot) => {
    addItem(s, mundo.items.get(id), 1);
    applyOp(s, { op: "equip", uid: s.inv.find((i) => i.item === id).uid, slot }, { dm: false, lore: mundo });
  };
  for (const [id, slot] of [[117, "mano2"], [97, "mano1"], [120, "anillo3"], [143, "anillo7"], [108, "hombro_d"], ["botas_excalibur"], [153], ["boina_de_vincere"], [63]]) poner(lore, id, slot);
  assert.deepEqual(vestido(s, lore), ["boina_de_vincere", "153@armadura", "108@hombro_d", "botas_excalibur@botas", "120@anillo3", "143@anillo7", "97@mano1", "117@mano2", "63@talisman1"]);
  // Los tenis de Caldemora se equipan pero no tienen figura: se quedan fuera, y con ellos las Excalibur que desplazan.
  poner(lore, "tenis_no_paso_nada");
  assert.ok(!vestido(s, lore).some((x) => /botas|tenis/.test(x)));
  // Un arma de dos manos llena las dos casillas con el mismo objeto y se cuenta una vez.
  const mandoble = { ...lore.items.get(97), id: 9001, nombre: "Mandoble de prueba", slot: "dosmanos" };
  const mundo = { ...lore, items: new Map([...lore.items, [9001, mandoble]]), figuras: new Set([...lore.figuras, "9001"]) };
  poner(mundo, 9001);
  assert.deepEqual([s.equip.mano1, s.equip.mano2].map((u) => s.inv.find((i) => i.uid === u).item), [9001, 9001]);
  assert.deepEqual(vestido(s, mundo).filter((x) => x.includes("@mano")), ["9001@mano1"]);
  // Sin la tabla (una instalación a medias) todo sigue: solo viajan las prendas.
  assert.deepEqual(vestido(s, { ...lore, figuras: undefined }), ["boina_de_vincere"]);
});

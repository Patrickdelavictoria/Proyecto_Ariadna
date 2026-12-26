// Los modelos 3D del juego (media/3d) salen de los proyectos de Blockbench de arte3d y cumplen lo mismo todos.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { apodo, esBorrador, huella, JUEGO, RAIZ, TOPE } from "../arte3d/taller/a_glb.mjs";
import { apodo as apodoDelJuego } from "../godot/llegada.mjs";

const modelos = () => fs.readdirSync(JUEGO).filter((f) => f.endsWith(".glb"));      // las carpetas de al lado son de muebles y superficies
const lee = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "..", "..", f), "utf8"));
const proyectos = fs.readdirSync(RAIZ).map((n) => path.join(RAIZ, n, n + ".bbmodel")).filter((f) => fs.existsSync(f) && !esBorrador(f));
const abre = (f) => {
  const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  assert.equal(b.toString("latin1", 0, 4), "glTF");
  return { j, bin, kb: b.length / 1024 };
};
const delJuego = (proyecto) => path.join(JUEGO, apodo(JSON.parse(fs.readFileSync(proyecto.replace(/bbmodel$/, "json"), "utf8")).nombre) + ".glb");

test("Personajes 3D · cada modelo del juego sale de su proyecto de Blockbench tal como está", () => {
  assert.ok(proyectos.length >= 4);
  assert.deepEqual(modelos().sort(), proyectos.map((f) => path.basename(delJuego(f))).sort());
  for (const f of proyectos) assert.equal(abre(delJuego(f)).j.asset.extras.huella, huella(f), `${path.basename(f)} cambió y no se pasó al juego: node arte3d/taller/a_glb.mjs ${path.basename(f, ".bbmodel")}`);
});

test("Personajes 3D · mismo tope de vértices, movimientos, imagen y peso para todos", () => {
  for (const f of proyectos) {
    const quien = path.basename(f, ".bbmodel"), { j, bin, kb } = abre(delJuego(f)), v = j.bufferViews[j.images[0].bufferView];
    assert.ok(j.asset.extras.vertices <= TOPE, `${quien} tiene ${j.asset.extras.vertices} vértices`);
    for (const k of ["pose", "reposo", "caminar", "correr", "golpe"]) assert.ok(j.animations.some((a) => a.name === k), `${quien} no tiene «${k}»`);
    assert.deepEqual([j.images.length, bin.readUInt32BE(v.byteOffset + 16), bin.readUInt32BE(v.byteOffset + 20)], [1, 1024, 1024], quien);
    assert.ok(j.nodes[0].extras.andar.caminar > 0 && j.nodes[0].extras.andar.correr > j.nodes[0].extras.andar.caminar, `${quien}: sin velocidad de paso`);
    assert.ok(kb < 1200, `${quien} pesa ${Math.round(kb)} KB`);
  }
});

test("Personajes 3D · los proyectos no llevan rutas del equipo de nadie", () => {
  for (const f of proyectos) assert.doesNotMatch(fs.readFileSync(f, "utf8"), /[a-z]:[\\/]+(users|documents)|\/(home|Users)\//i, path.basename(f));
});

test("Personajes 3D · el nombre del archivo lleva a alguien que existe", () => {
  const gente = new Set([...lee("lore/npcs.json").map((n) => n.name), ...lee("lore/maple.json").characters.map((c) => c.name)].map(apodoDelJuego));
  for (const f of modelos()) assert.ok(gente.has(path.basename(f, ".glb")), `Nadie se llama como ${f}`);
  for (const n of ["Shiro Lin", "Sebastián", " Kaien  Arashi "]) assert.equal(apodo(n), apodoDelJuego(n));
});

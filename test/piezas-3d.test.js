// Los muebles (media/3d/piezas) salen de los proyectos de Blockbench de arte3d/piezas, y los suelos y paredes son las imágenes de media/3d/superficies.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DESTINO, huellaDe, PIEZAS, TOPE_PIEZA } from "../arte3d/taller/piezas.mjs";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const nombres = (dir, fin) => fs.readdirSync(dir).filter((f) => f.endsWith(fin)).map((f) => path.basename(f, fin)).sort();
const proyectos = nombres(PIEZAS, ".bbmodel");
const abre = (n) => {
  const b = fs.readFileSync(path.join(DESTINO, n + ".glb")), largo = b.readUInt32LE(12);
  assert.equal(b.toString("latin1", 0, 4), "glTF", n);
  return { j: JSON.parse(b.subarray(20, 20 + largo)), bin: b.subarray(28 + largo) };
};
// Lado mayor de una imagen PNG o JPEG.
const mide = (b) => {
  if (b[0] === 0x89) return Math.max(b.readUInt32BE(16), b.readUInt32BE(20));
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return Math.max(b.readUInt16BE(i + 5), b.readUInt16BE(i + 7));
};

test("Piezas 3D · cada mueble del juego sale de su proyecto de Blockbench tal como está", () => {
  assert.ok(proyectos.length >= 60);
  assert.deepEqual(nombres(DESTINO, ".glb"), proyectos);
  for (const n of proyectos) assert.equal(abre(n).j.asset.extras.huella, huellaDe(path.join(PIEZAS, n + ".bbmodel")), `${n} cambió y no se pasó al juego: node arte3d/taller/piezas.mjs ${n}`);
});

test("Piezas 3D · ligeras, con una sola imagen y sin rutas del equipo de nadie", () => {
  for (const n of proyectos) {
    const { j, bin } = abre(n), v = j.bufferViews[j.images[0].bufferView], lado = mide(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength));
    assert.ok(j.asset.extras.triangulos <= TOPE_PIEZA, `${n} tiene ${j.asset.extras.triangulos} triángulos`);
    assert.equal(j.images.length, 1, n);
    assert.ok(lado <= (["sello", "gran-estandarte"].includes(n) ? 1024 : 512), `${n}: imagen de ${lado}`);
    assert.doesNotMatch(fs.readFileSync(path.join(PIEZAS, n + ".bbmodel"), "utf8"), /[a-z]:[\\/]+(users|documents)|\/(home|Users)\//i, n);
  }
});

test("Piezas 3D · Godot solo pide muebles que existen", () => {
  const poner = lee("godot/Piezas.gd").match(/^func poner[\s\S]*?^ return false/m)[0], pedidas = new Set([...poner.matchAll(/(?<=una\(|else )"([a-z0-9-]+)"/g)].map((m) => m[1]));
  for (const m of poner.matchAll(/:"([a-z-]+)"/g)) pedidas.add(m[1]);
  for (const m of (lee("godot/Piezas.gd") + lee("godot/Escenario.gd") + lee("godot/Lobby.gd")).matchAll(/(?:una|suelta|modelo)\("([a-z0-9-]+)"/g)) pedidas.add(m[1]);
  for (const l of "abcdefgh") pedidas.add("placa-" + l);
  for (let i = 0; i < 5; i++) pedidas.add("gacha-" + i);
  for (const n of ["marco", "marco-medio", "marco-portal", "marco-portal-medio", "puerta", "portal", "archivero-2", "maquina-2", "radio", "mochila"]) pedidas.add(n);
  assert.deepEqual([...pedidas].filter((n) => !proyectos.includes(n)), []);
  assert.deepEqual(proyectos.filter((n) => !pedidas.has(n)), [], "sobran modelos que nadie usa");
});

test("Superficies · cada suelo, pared y techo de Godot tiene su imagen de 512 px", () => {
  const g = lee("godot/Escenario.gd"), de = (c) => Object.values(JSON.parse(g.match(new RegExp(`^const ${c}=(\\{.*\\})`, "m"))[1])), dir = path.join(DESTINO, "..", "superficies");
  const pide = [...de("SUELO").map((n) => "suelo-" + n), ...de("PARED").map((n) => "pared-" + n), ...[...g.matchAll(/imagen\.call\("([a-z-]+)"\)/g)].map((m) => m[1]), "manchas"].sort();
  assert.deepEqual(nombres(dir, ".jpg"), pide);
  for (const n of pide) assert.equal(mide(fs.readFileSync(path.join(dir, n + ".jpg"))), 512, n);
});

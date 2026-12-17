// Planos oficiales de los niveles 4 y 6 (scripts/plano-nivel4.py y plano-nivel6.py): se caminan enteros y
// tienen puerta de vuelta al Nivel 0, igual que el Lobby tiene puerta hacia ellos.
import test from "node:test";
import assert from "node:assert/strict";
import { levelTemplate } from "../src/maps.js";
import { expandirLobby } from "../src/sectores.js";
import { validLayer, walkable, TILES, PROPS } from "../src/tiles.js";

function recorrido(m, from) {
  const seen = new Set([from.y * m.cols + from.x]), q = [from];
  while (q.length) {
    const { x, y } = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: x + dx, y: y + dy }, i = n.y * m.cols + n.x;
      if (n.x < 0 || n.y < 0 || n.x >= m.cols || n.y >= m.rows || seen.has(i) || !walkable(m, n.x, n.y)) continue;
      seen.add(i); q.push(n);
    }
  }
  return seen;
}

for (const [code, nombre] of [["4", "Oficinas Abandonadas"], ["6", "La Cafetería Infinita"]]) {
  test(`plano del Nivel ${code}: paredes, suelo y puerta de vuelta al Nivel 0`, () => {
    const m = levelTemplate(code);
    assert.ok(m, "existe lore/niveles/" + code + ".json");
    assert.ok(m.name.includes(nombre));
    assert.equal(m.tiles.length, m.cols * m.rows);
    assert.equal(m.props.length, m.cols * m.rows);
    assert.ok(validLayer("tiles", m.tiles) && validLayer("props", m.props), "solo piezas que existen");
    assert.ok(![...m.tiles].includes("."), "todo el suelo está construido, no queda la imagen de fondo");
    for (let x = 0; x < m.cols; x++) for (const y of [0, m.rows - 1]) assert.ok(TILES[m.tiles[y * m.cols + x]].wall, "borde cerrado");
    for (let y = 0; y < m.rows; y++) for (const x of [0, m.cols - 1]) assert.ok(TILES[m.tiles[y * m.cols + x]].wall, "borde cerrado");
    assert.deepEqual(m.doors.map((d) => d.code), ["0"]);
    const [d] = m.doors;
    assert.equal(m.props[d.y * m.cols + d.x], "J");
    assert.ok(walkable(m, d.x, d.y) && walkable(m, m.spawn.x, m.spawn.y));
    assert.ok(Math.abs(m.spawn.x - d.x) <= 1 && Math.abs(m.spawn.y - d.y) <= 1, "se aparece junto a la puerta");
    const llega = recorrido(m, m.spawn);
    for (let i = 0; i < m.cols * m.rows; i++) if (walkable(m, i % m.cols, Math.floor(i / m.cols))) assert.ok(llega.has(i), "se llega a " + (i % m.cols) + "," + Math.floor(i / m.cols));
    for (const t of m.tokens) assert.ok(walkable(m, t.x, t.y) && m.props[t.y * m.cols + t.x] === ".", JSON.stringify(t));
  });
}

test("el Lobby, pequeño o ampliado, tiene puerta a los niveles 4 y 6", () => {
  const lobby = levelTemplate("0");
  assert.deepEqual(lobby.doors.map((d) => d.code).sort(), ["4", "6"]);
  assert.deepEqual(expandirLobby(lobby).doors.map((d) => d.code).sort(), ["4", "6"]);
});

test("el Nivel 4 tiene las zonas de sus letreros y su mobiliario de oficina", () => {
  const m = levelTemplate("4"), textos = m.labels.map((l) => l.text).join(" · ");
  for (const zona of ["Zona de entrenamiento", "Campamento A", "Cafetería", "Sala de impresión", "Archivo"]) assert.ok(textos.includes(zona), zona);
  for (const pieza of ["y", "C", "G", "D", "j", "H", "M", "5"]) assert.ok(m.tiles.includes(pieza) || m.props.includes(pieza), pieza);
  const cuenta = (k) => m.tokens.filter((t) => t.container === k).length;
  assert.ok(cuenta("archivero") >= 2 && cuenta("caja-carton") >= 3 && cuenta("maquina-expendedora") >= 1, "contenedores de oficina");
  for (const zona of ["Planta este", "Despachos", "Archivo muerto", "Planta sur", "Bodega de suministros"]) assert.ok(textos.includes(zona), zona);
  assert.ok(m.cols * m.rows >= 4 * 72 * 48, "el doble de ancho y de alto que el primer plano");
});

test("el Nivel 6 es un diner grande con neón de los 80 que da luz", () => {
  const m = levelTemplate("6");
  assert.ok(m.cols >= 120 && m.rows >= 50, m.cols + " × " + m.rows);
  assert.ok(m.props.includes("r") && PROPS.r.light, "rocolas");
  assert.ok(m.props.includes("x") && PROPS.x.light && PROPS.x.walk, "el neón colgante alumbra y se pasa por debajo");
  for (const k of ["N", "O", "P"]) {
    assert.ok(m.tiles.includes(k), "pared " + k);
    assert.ok(TILES[k].wall && TILES[k].light, "la pared con neón " + k + " alumbra");
  }
  assert.ok(m.labels.some((l) => l.text.includes("se repite")));
});

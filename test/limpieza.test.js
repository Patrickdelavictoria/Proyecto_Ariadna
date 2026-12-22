// Arreglos del 22 de diciembre de 2026: historial del Mundo vivo con límite, botín agrupado, pestañas de peleas viejas,
// avisos del constructor solo al nivel que cambia y creación de personaje antes de jugar.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mesaViva } from "../scripts/simular-mundo.js";
import { S, activos, claro, hay, pasear } from "../scripts/ayuda-mundo.js";
import { GUARDA } from "../src/mundo/mundo.js";
import { fileURLToPath } from "node:url";
import { loadLore } from "../src/rules.js";
import { engine } from "../src/combat.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));

const DIA = 864e5;
const huellas = { id: "huellas", nombre: "Huellas", tipo: "ambiental", alcance: "personal", probabilidad: 1, duracion_s: [60, 60], enfriamiento_s: 0, maximo: 2, efectos: [{ tipo: "rastro", pieza: "W", largo: [5, 5] }], presentacion: { titulo: "Huellas", texto: "Alguien pasó por aquí." } };
const RITMO = { pulso_s: 7, quieto_s: 40, descanso_min: 10, sube_min: 10, baja_quieto_min: 6, baja_campamento_min: 40, umbral_tension: 35, umbral_peligro: 70, herido: .35, respiro_s: 0, novedad: 1, novedad_minima: 1, por_nivel: 4,
  fases: Object.fromEntries(["calma", "tension", "peligro", "recuperacion"].map((f) => [f, { dura_s: [60, 60], espera_s: f === "recuperacion" ? null : [20, 21], intensidad: [0, 3] }])) };
const eventos = () => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-poda-")), "eventos.json"); fs.writeFileSync(f, JSON.stringify({ ritmo: RITMO, lugares: {}, eventos: [huellas] })); return f; };

test("Mundo vivo · el historial se poda a los 30 días sin olvidar cuántas veces se vivió cada cosa", async () => {
  const mesa = await mesaViva({ jugadores: 1, eventosFile: eventos() });
  const [x, y] = await claro(mesa), n = async (t) => (await mesa.sql("SELECT count(*) n FROM " + t).first()).n;
  await mesa.colocar({ 1: [x, y] });
  // Dos vivencias terminadas: el máximo de «huellas» ya se cumplió.
  for (let i = 0; i < 2; i++) {
    assert.equal((await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "huellas", jugador: 1 })).status, 200);
    const s = (await activos(mesa))[0];
    assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id: s.id })).status, 200);
  }
  assert.equal(await n("mundo_vividos"), 2);
  const t0 = Date.now();
  await mesa.app.latido({ now: t0 + 2 * S, presentes: [] });
  assert.equal(await n("mundo_eventos"), 2, "lo reciente se queda");

  // Un encargo en curso aceptado antes del corte protege lo que todavía puede contar.
  await mesa.sql("INSERT INTO expediciones(place,plantilla,origen,estado,datos,creada,aceptada) VALUES(1,'x','dm','en_curso','{}',?,?)", t0 - DIA, t0 - DIA).run();
  await mesa.app.latido({ now: t0 + GUARDA + 2 * 3600e3, presentes: [] });
  assert.equal(await n("mundo_vividos"), 2, "un encargo en curso aún las cuenta");
  await mesa.sql("UPDATE expediciones SET estado='pagada'").run();

  await mesa.app.latido({ now: t0 + GUARDA + 4 * 3600e3, presentes: [] });
  assert.equal(await n("mundo_vividos"), 0);
  assert.equal(await n("mundo_eventos"), 0, "lo terminado hace más de un mes se borra");
  assert.deepEqual({ ...await mesa.sql("SELECT jugador,evento,veces FROM mundo_vividos_cuenta").first() }, { jugador: 1, evento: "huellas", veces: 2 });

  // El director sigue sabiendo que ya lo vivió dos veces: con máximo 2 no vuelve a sacar «huellas»; con máximo 3, sí.
  const desde = t0 + GUARDA + 5 * 3600e3;
  assert.equal(await pasear(mesa, { desde, seg: 150, sitios: { 1: [x, y] }, ya: hay(mesa) }), null, "máximo cumplido aunque las filas viejas ya no estén");
  assert.equal((await mesa.api(19, { kind: "mundo", op: "configurar", evento: "huellas", cambios: { maximo: 3 } })).status, 200);
  assert.ok(await pasear(mesa, { desde: desde + 160 * S, seg: 150, sitios: { 1: [x, y] }, ya: hay(mesa) }), "la tercera vez sí sale");
  mesa.cerrar();
});

test("Botín · lo mismo de varias criaturas va en una línea y cada parte se sortea aparte", () => {
  const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
  const fijo = { ...pud, loot: [{ objeto: "Patas de Pudercerdo", probabilidad: 100, cantidad: 1, max: 1 }, { objeto: "Monedas de cobre", probabilidad: 100, cantidad: 3, max: 3 }] };
  const f = { status: "combat", mode: "tactica", state: { fighters: [], seats: [], round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, ambiente: [] } };
  const eng = engine(f, { ...lore, creatures: new Map(lore.creatures).set(pud.id, fijo) });
  f.state.fighters.push(eng.spawn(fijo, "Aliado", "A"), eng.spawn(fijo, "Pudercerdo 1", "B"), eng.spawn(fijo, "Pudercerdo 2", "B"));
  for (const x of f.state.fighters.filter((y) => y.side === "B")) x.e.dead = true;
  eng.checkEnd();
  assert.equal(f.status, "loot");
  const patas = f.state.loot.filter((l) => l.nombre === "Patas de Pudercerdo"), cobre = f.state.loot.find((l) => l.money);
  assert.equal(patas.length, 1, "una sola línea");
  assert.deepEqual([patas[0].cant, patas[0].partes], [2, [1, 1]]);
  assert.deepEqual([cobre.cant, cobre.money], [6, 6], "las monedas también se suman");
  assert.match(f.state.log.at(-1).text, /Patas de Pudercerdo ×2/);
});

test("Mesa · el constructor avisa solo al nivel que cambia y la lista de peleas no acumula las terminadas", async () => {
  const avisos = [];
  const mesa = await mesaViva({ jugadores: 1, ampliar: false, notify: (c) => avisos.push(c) });
  const m = await mesa.mapa(), dm = (b) => mesa.api(19, b), ultimo = () => avisos.at(-1);
  const libre = m.props.indexOf("."), x = libre % m.cols, y = Math.floor(libre / m.cols);
  for (const b of [{ op: "label", x, y, text: "Recepción" }, { op: "fog", cells: [libre], reveal: true }, { op: "paint", tiles: [[libre, "a"]] }]) {
    avisos.length = 0;
    const r = await dm({ kind: "map", place: m.place, ...b });
    assert.equal(r.status, 200, b.op + ": " + r.data.error);
    assert.deepEqual(ultimo(), { place: m.place }, b.op + " avisa solo a quien mira ese nivel");
  }
  avisos.length = 0;
  const rev = (await dm({ kind: "state" })).data.sheets[1].rev, r = await dm({ kind: "sheet", player: 1, rev, op: "money", amount: 5 });
  assert.equal(r.status, 200, r.data.error);
  assert.deepEqual(ultimo(), {}, "lo demás sigue refrescando la mesa");

  // Cada prueba del laboratorio cancela la anterior: solo la última terminada se lista hasta que empieza otra.
  const pud = (await dm({ kind: "state" })).data.catalog.creatures.find((c) => c.nombre === "Pudercerdo");
  const crear = async (name) => { const r = await dm({ kind: "fight", op: "create", name, mode: "tactica", players: [1], enemies: [{ creature: pud.id, n: 1 }] }); assert.equal(r.status, 200, r.data.error); return r.data.fights[0].id; };
  for (let i = 1; i <= 3; i++) assert.equal((await dm({ kind: "fight", op: "cancel", fight: await crear("Prueba " + i) })).status, 200);
  let lista = (await dm({ kind: "state" })).data.fights;
  assert.deepEqual(lista.map((f) => [f.name, f.status]), [["Prueba 3", "end"]], "queda la última, para leer cómo acabó");
  await crear("Prueba 4");
  lista = (await mesa.api(1, { kind: "state" })).data.fights;
  assert.deepEqual(lista.map((f) => f.name), ["Prueba 4"], "al empezar otra, las terminadas dejan de salir");
  mesa.cerrar();
});

// Mundo vivo, fase 2: los acontecimientos oficiales de lore/eventos.json, uno a uno y sobre la mesa de verdad.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ajuste, leerDefiniciones, limpiar } from "../src/mundo/definiciones.js";
import { mesaViva, simular } from "../scripts/simular-mundo.js";
import { S, activos, claro } from "../scripts/ayuda-mundo.js";
import { azar } from "../src/mundo/azar.js";
import { readMap } from "../src/maps.js";
import { PROPS, TILES } from "../src/tiles.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const oficial = leerDefiniciones(path.join(root, "lore/eventos.json"));
const TODOS = ["apagon-parcial", "pasos-desconocidos", "migracion-virutas", "mochila-abandonada", "radio-extrana", "rastros-alfombra", "puerta-anomala", "telefono-distante", "patrulla-alianza", "habitacion-alterada", "caldemora-y-el-poste"];

const vista = async (mesa, p = 1) => (await mesa.api(p, { kind: "state" })).data.map;
async function lanzar(mesa, evento, donde) {
  const r = await mesa.api(19, { kind: "mundo", op: "lanzar", evento, ...donde });
  assert.equal(r.status, 200, evento + ": " + r.data.error);
  return r.data.mundo.suceso;
}
const datos = async (mesa, id) => JSON.parse((await mesa.sql("SELECT datos FROM mundo_eventos WHERE id=?", id).first()).datos);
const junto = async (mesa, p, x, y) => { await mesa.colocar({ [p]: [x, y] }); return vista(mesa, p); };
// Una casilla libre pegada a (x, y).
async function alLado(mesa, x, y) {
  const m = await readMap(mesa.sql, 1);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const i = (y + b) * m.cols + x + a;
    if (TILES[m.tiles[i]].walk && PROPS[m.props[i]].walk && !m.tokens.some((t) => t.x === x + a && t.y === y + b)) return [x + a, y + b];
  }
  throw Error("sin sitio");
}

test("Eventos · todos tienen identificador estable, condiciones, límites, cierre y regla al desconectarse", () => {
  assert.deepEqual([...oficial.defs.keys()].sort(), [...TODOS].sort());
  for (const d of oficial.defs.values()) {
    assert.deepEqual(d.condiciones.niveles, ["0"], d.id);
    assert.ok(d.condiciones.campamento[0] > 0, d.id + " no ocurre dentro del campamento");
    assert.ok(d.probabilidad > 0 && d.probabilidad < 1 && d.duracion_s[1] <= 300 && d.enfriamiento_s >= 900, d.id);
    assert.ok(d.alcance === "personal" || d.enfriamiento_lugar_s >= 600, d.id + ": lo compartido también descansa por sector");
    assert.ok(d.nota && d.efectos.length && ["pausar", "seguir", "terminar"].includes(d.al_desconectar), d.id);
    assert.ok(d.presentacion.titulo && d.presentacion.texto || d.id === "mochila-abandonada", d.id + " se anuncia");
  }
  const conPremio = [...oficial.defs.values()].filter((d) => /"premio":\{/.test(JSON.stringify(d))).map((d) => d.id);
  assert.deepEqual(conPremio, ["mochila-abandonada"], "solo uno premia, con tope diario");
  assert.equal(oficial.defs.get("mochila-abandonada").interaccion.opciones[0].resultado.premio.por_dia, 1);
});

test("Eventos · las reglas nuevas se revisan al arrancar", () => {
  const e = { id: "prueba", nombre: "Prueba", tipo: "narrativo", alcance: "personal", duracion_s: [10, 20], efectos: [{ tipo: "ficha", nombre: "Cosa" }], interaccion: { opciones: [{ id: "ver", texto: "Ver", libre: true, resultado: { texto: "Nada." } }] } };
  const opcion = (o) => ({ ...e, interaccion: { opciones: [{ ...e.interaccion.opciones[0], ...o }] } });
  assert.equal(limpiar(e).interaccion.opciones[0].libre, true);
  for (const d of oficial.defs.values()) assert.deepEqual(ajuste(d, { probabilidad: d.probabilidad }), { probabilidad: d.probabilidad }, d.id + " se puede ajustar");
  assert.throws(() => limpiar(opcion({ resultado: { texto: "x", premio: { cobre: [1, 1] } } })), /libre .* no puede/);
  assert.throws(() => limpiar(opcion({ prueba: { stat: "INT", dif: 5 } })), /libre .* no puede/);
  assert.throws(() => limpiar({ ...e, efectos: [{ tipo: "sonido", clave: "a", junto: "ficha" }, ...e.efectos] }), /necesita ese efecto antes/);
  assert.throws(() => limpiar({ ...e, efectos: [...e.efectos, { tipo: "alterar", pone: ["C"] }] }), /se pisan/);
  assert.throws(() => limpiar({ ...e, efectos: [...e.efectos, { tipo: "alterar", suelo: "w" }] }), /no sirve/);
  assert.throws(() => limpiar({ ...e, presentacion: { titulo: "T", texto: ["uno", ""] } }), /versión vacía/);
});

test("Eventos · cada uno empieza en el Lobby, llega a quien lo vive, no toca el mapa guardado y al cancelarlo no deja nada", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa);
  await mesa.app.wander(() => .5); // las bandadas se agrupan en el primer paso
  const m0 = await readMap(mesa.sql, 1), viruta = m0.tokens.find((t) => t.bandada && t.y > 200);
  for (const id of TODOS) {
    const def = oficial.defs.get(id), sitio = id === "migracion-virutas" ? await alLado(mesa, viruta.x, viruta.y) : [x, y];
    await mesa.colocar({ 1: sitio, 2: [150, 165] });
    const antes = await vista(mesa), guardado = await mesa.mapa();
    const s = await lanzar(mesa, id, { jugador: 1 });
    const v = await vista(mesa), e = v.mundo?.eventos.find((k) => k.id === s.id);
    assert.ok(e, id + " le llega");
    assert.equal(e.evento, id);
    assert.doesNotMatch(JSON.stringify([v.cine, v.mundo]), /\{rumbo\}|"premio"|"to":|"marca"/, id + " no enseña su interior");
    if (def.presentacion.cine) assert.equal(v.cine.id, "mundo-" + s.id);
    assert.equal((await vista(mesa, 2)).mundo, undefined, id + " no molesta a quien está lejos");
    const ahora = await mesa.mapa();
    assert.ok(ahora.tiles === guardado.tiles && ahora.props === guardado.props && ahora.doors === guardado.doors, id + " no cambia el plano");
    assert.ok(!ahora.tokens.some((t) => String(t.id).startsWith("mundo-")));
    assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id: s.id })).status, 200);
    const fin = await vista(mesa), limpio = (k) => [k.tiles, k.props, k.doors, k.sight, k.tokens.filter((t) => t.kind !== "enemy")];
    assert.deepEqual(limpio(fin), limpio(antes), id + " se va sin dejar rastro");
  }
  mesa.cerrar();
});

test("Eventos · puerta anómala: se cruza como cualquiera, solo a donde ya se podía ir, y sin destino abierto no aparece", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [150, 165] });
  const s = await lanzar(mesa, "puerta-anomala", { jugador: 1 }), d = (await datos(mesa, s.id)).efectos[0];
  let v = await vista(mesa);
  assert.ok(v.doors.some((p) => p.x === d.x && p.y === d.y));
  assert.equal(v.props[d.y * v.cols + d.x], "J", "los clientes la dibujan como las demás puertas");
  assert.equal((await mesa.api(1, { kind: "map", op: "cross", place: 1, x: d.x, y: d.y })).status, 400, "hay que acercarse");
  await junto(mesa, 1, ...await alLado(mesa, d.x, d.y));

  // Con las puertas del nivel cerradas por el DM, esta tampoco se abre.
  const guardadas = (await readMap(mesa.sql, 1)).doors;
  await mesa.sql("UPDATE maps SET doors=? WHERE place=1", JSON.stringify(guardadas.map((p) => ({ ...p, locked: true })))).run();
  assert.equal((await mesa.api(1, { kind: "map", op: "cross", place: 1, x: d.x, y: d.y })).status, 409);
  await mesa.colocar({ 2: [x, y + 2] });
  const otra = await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "puerta-anomala", jugador: 2 });
  assert.equal(otra.status, 409, "sin destino abierto no cabe");
  assert.equal((await activos(mesa)).length, 1, "y no se cancela nada por intentarlo");
  await mesa.sql("UPDATE maps SET doors=? WHERE place=1", JSON.stringify(guardadas)).run();

  const r = await mesa.api(1, { kind: "map", op: "cross", place: 1, x: d.x, y: d.y });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.sheets[1].place, d.to);
  assert.ok(guardadas.some((p) => p.to === d.to));
  assert.equal(r.data.map.place, d.to);
  assert.ok(r.data.map.tokens.some((t) => t.mine));
  assert.equal((await mesa.sql("SELECT decision FROM mundo_vividos WHERE suceso=? AND jugador=1", s.id).first()).decision, "cruzar");
  assert.ok(await mesa.sql("SELECT 1 FROM mundo_marcas WHERE jugador=1 AND marca='cruzo-puerta-anomala'").first());
  assert.equal((await activos(mesa)).length, 1, "sigue abierta para los demás");
  mesa.cerrar();
});

test("Eventos · patrulla: pasa andando, espera a quien se le acerca, conversa y se va sola", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  const s = await lanzar(mesa, "patrulla-alianza", { jugador: 1 });
  let now = Date.now(), d;
  const paso = async () => { await mesa.app.latido({ now: now += 1400, presentes: [1] }); return d = (await datos(mesa, s.id)).efectos[0]; };
  await paso(); await paso();
  assert.equal(d.paso, 2);
  // Se acerca: la patrulla se para y se le puede hablar.
  const guia = d.ruta[d.paso];
  const v = await junto(mesa, 1, ...await alLado(mesa, guia % 300, Math.floor(guia / 300)));
  const gente = v.tokens.filter((t) => String(t.id).startsWith("mundo-" + s.id));
  assert.equal(gente.length, 2);
  assert.ok(gente.every((t) => t.kind === "npc" && t.name === "Patrulla de la Alianza" && t.look?.colors.ropa === "azul" && t.ropa === undefined));
  await paso();
  assert.equal(d.paso, 2, "espera");
  const ataque = await mesa.api(1, { kind: "attack", op: "ask", token: gente[0].id });
  assert.equal(ataque.status, 400);
  assert.match(ataque.data.error, /decide tu DM/);
  const token = v.mundo.eventos[0].interaccion.ficha, charla = (b) => mesa.api(1, { kind: "talk", token, ...b });
  let r = await charla({ op: "open" });
  assert.equal(r.status, 200, r.data.error);
  assert.equal(r.data.talk.name, "Patrulla de la Alianza");
  assert.deepEqual(r.data.talk.options.map((o) => o.text), ["¿Hay novedades?", "¿Qué hay más allá?", "Seguir mi camino"]);
  for (let n = 0; n < 3; n++) { r = await charla({ op: "choose", node: r.data.talk.node, i: 0 }); assert.equal(r.data.talk.options.length, 3, "preguntar no gasta nada"); }
  r = await charla({ op: "choose", node: r.data.talk.node, i: 2 });
  assert.match(r.data.talk.text, /vuelve a la muralla/);
  assert.deepEqual(r.data.talk.options.map((o) => o.i), [0, 1], "la despedida solo se da una vez");
  assert.equal((await charla({ op: "choose", node: "otro", i: 0 })).status, 409);
  assert.equal((await charla({ op: "end" })).data.talk, null);
  // Su paciencia tiene un límite: nadie puede retenerla para siempre.
  for (let n = 0; n < 20; n++) await paso();
  assert.ok(d.paso > 2);
  await mesa.colocar({ 1: [x, y] });
  for (let n = 0; n < 60 && (await activos(mesa)).length; n++) await mesa.app.latido({ now: now += 1400, presentes: [1] });
  assert.equal((await mesa.sql("SELECT resultado FROM mundo_eventos WHERE id=?", s.id).first()).resultado, "llegó");
  mesa.cerrar();
});

test("Eventos · migración: las Virutas que ya existen se van por su ruta, sin crear ni perder ninguna", async () => {
  const mesa = await mesaViva({ jugadores: 1 });
  await mesa.app.wander(() => .5);
  const m = await readMap(mesa.sql, 1), t = m.tokens.find((k) => k.bandada && k.y > 200);
  await mesa.colocar({ 1: await alLado(mesa, t.x, t.y) });
  const s = await lanzar(mesa, "migracion-virutas", { jugador: 1 }), d = (await datos(mesa, s.id)).efectos[0], b = d.bandadas[0];
  const centro = (mapa) => { const g = mapa.tokens.filter((k) => k.bandada === b.id); return { n: g.length, x: g.reduce((a, k) => a + k.x, 0) / g.length, y: g.reduce((a, k) => a + k.y, 0) / g.length }; };
  const falta = (c) => Math.max(Math.abs(c.x - d.fin.x), Math.abs(c.y - d.fin.y)), a = centro(await mesa.mapa());
  const rnd = azar("migracion");
  let n = 0, z = a;
  for (; n < 110 && falta(z) > 4; n++) { await mesa.app.wander(rnd); z = centro(await mesa.mapa()); }
  assert.equal(z.n, 5);
  assert.ok(falta(a) > 15 && falta(z) <= 4, "llegan: quedaban " + falta(a) + " casillas y quedan " + falta(z) + " tras " + n + " pasos");
  assert.equal((await mesa.mapa()).tokens.filter((k) => k.kind === "enemy").length, 45);
  mesa.cerrar();
});

test("Eventos · habitación alterada: cambia lo que se ve, nunca por dónde se pasa", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  const guardado = await readMap(mesa.sql, 1), s = await lanzar(mesa, "habitacion-alterada", { jugador: 1 }), d = (await datos(mesa, s.id)).efectos[0];
  const m = { ...await mesa.mapa() };
  await mesa.sql("UPDATE maps SET fog=? WHERE place=1", "1".repeat(90000)).run();
  const v = await vista(mesa);
  let cambios = 0;
  for (let i = 0; i < 90000; i++) {
    if (v.tiles[i] === m.tiles[i] && v.props[i] === m.props[i]) continue;
    cambios++;
    for (const k of ["walk", "sight"]) assert.equal(TILES[v.tiles[i]][k] && PROPS[v.props[i]][k], TILES[m.tiles[i]][k] && PROPS[m.props[i]][k], "casilla " + i + " " + k);
  }
  assert.ok(cambios >= 6);
  assert.ok(Math.max(Math.abs(d.fin.x - x), Math.abs(d.fin.y - y)) >= 6, "ocurre fuera de la vista");
  assert.equal(guardado.tiles, m.tiles);
  const reloj = v.tokens.find((t) => t.id === "mundo-" + s.id);
  assert.deepEqual([reloj.x, reloj.y, reloj.kind], [d.fin.x, d.fin.y, "object"]);
  mesa.cerrar();
});

test("Eventos · rastro, teléfono y radio: el sonido lleva hasta el objeto y escuchar no gasta la decisión", async () => {
  const mesa = await mesaViva({ jugadores: 2 }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [x, y + 2] });
  let s = await lanzar(mesa, "telefono-distante", { jugador: 1 }), [f, son] = (await datos(mesa, s.id)).efectos;
  assert.deepEqual([son.x, son.y], [f.x, f.y]);
  let v = await vista(mesa), e = v.mundo.eventos[0];
  assert.match(v.cine.texto, /al (norte|sur|este|oeste|nor|sur)/);
  assert.equal(e.efectos.some((k) => k.tipo === "ficha"), v.tokens.some((t) => t.id === "mundo-" + s.id), "el objeto solo se sabe dónde está si se ha descubierto");
  assert.equal(e.interaccion, undefined);
  assert.equal((await vista(mesa, 2)).mundo, undefined, "solo lo oye quien lo vive");
  v = await junto(mesa, 1, ...await alLado(mesa, f.x, f.y));
  assert.deepEqual(v.mundo.eventos[0].interaccion.opciones.map((o) => o.id), ["descolgar", "dejar"]);
  let r = await mesa.api(1, { kind: "act", last: 0, interact: { place: 1, token: "mundo-" + s.id, x: f.x, y: f.y } });
  assert.equal(r.status, 200, r.data.error);
  assert.match(r.data.turns.at(-1).action, /Teléfono: Descolgar/);
  assert.equal((await activos(mesa)).length, 0);

  await mesa.colocar({ 1: [x, y] });
  s = await lanzar(mesa, "rastros-alfombra", { jugador: 1 });
  const [rastro, final] = (await datos(mesa, s.id)).efectos;
  assert.deepEqual([final.x, final.y], [rastro.fin.x, rastro.fin.y]);
  await mesa.api(19, { kind: "mundo", op: "cancelar", id: s.id });

  s = await lanzar(mesa, "radio-extrana", { jugador: 1 });
  [f] = (await datos(mesa, s.id)).efectos;
  await junto(mesa, 1, ...await alLado(mesa, f.x, f.y));
  const hacer = (p, opcion) => mesa.api(p, { kind: "mundo", op: "interactuar", id: s.id, opcion });
  for (let n = 0; n < 3; n++) assert.equal((await hacer(1, "escuchar")).status, 200);
  assert.equal((await hacer(1, "sintonizar")).data.mundo.tirada.stat, "INT");
  assert.equal((await hacer(1, "sintonizar")).status, 409, "una sola tirada");
  assert.deepEqual((await vista(mesa)).mundo.eventos[0].interaccion.opciones.map((o) => o.id), ["escuchar"], "lo que queda por hacer");
  await mesa.colocar({ 2: await alLado(mesa, f.x, f.y) });
  assert.equal((await hacer(2, "apagar")).status, 200, "otra persona decide lo suyo");
  assert.equal((await hacer(1, "escuchar")).status, 409, "ya no hay radio");
  mesa.cerrar();
});

test("Eventos · quien vive algo no recibe otra cosa encima, y cada uno tensa o calma", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), [x, y] = await claro(mesa), t0 = Date.now();
  await mesa.colocar({ 1: [x, y] });
  await mesa.app.latido({ now: t0, presentes: [1] });
  const ritmo = async () => JSON.parse((await mesa.sql("SELECT datos FROM mundo_ritmo WHERE jugador=1").first()).datos);
  await mesa.sql("UPDATE mundo_ritmo SET datos=json_set(datos,'$.tension',50) WHERE jugador=1").run();
  await lanzar(mesa, "patrulla-alianza", { jugador: 1 });
  assert.equal(Math.round((await ritmo()).tension), 20);
  await lanzar(mesa, "rastros-alfombra", { jugador: 1 });
  assert.equal(Math.round((await ritmo()).tension), 24);
  for (let s = 7; s < 100; s += 7) {
    await mesa.colocar({ 1: [x + s / 7 % 2, y] });
    await mesa.app.latido({ now: Date.now() + s * S, presentes: [1] });
  }
  assert.equal((await mesa.sql("SELECT count(*) n FROM mundo_eventos WHERE causa='director'").first()).n, 0);
  mesa.cerrar();
});

test("Eventos · en una sesión larga nadie cobra más de una vez al día y el dinero cuadra", async () => {
  const r = await simular({ jugadores: 6, horas: 3, semilla: 77 });
  const suma = r.premios.reduce((n, p) => n + Number(/(\d+) de cobre/.exec(p.premio)[1]), 0), porJugador = {};
  for (const p of r.premios) porJugador[p.jugador] = (porJugador[p.jugador] || 0) + 1;
  assert.ok(r.premios.length > 0, "alguien encontró una mochila");
  assert.equal(r.ganado, suma + r.encargos.cobre);
  assert.ok(r.encargos.cobros >= 6 && r.encargos.cobros <= 6 * 4, "encargos cobrados, sin pasar de cuatro por persona: " + r.encargos.cobros);
  assert.ok(Object.values(porJugador).every((n) => n === 1), JSON.stringify(porJugador));
  assert.ok(Object.keys(r.porTipo).length >= 7, "variedad: " + JSON.stringify(r.porTipo));
  assert.ok(r.planoIntacto);
});

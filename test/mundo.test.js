// Mundo vivo, fase 1: el director de eventos, sobre la mesa de verdad (API, SQLite y el Lobby de 300 × 300).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ajuste, leerDefiniciones, limpiar } from "../src/mundo/definiciones.js";
import { chocan, impedimento, pulso, ritmoNuevo } from "../src/mundo/director.js";
import { mesaViva, simular } from "../scripts/simular-mundo.js";
import { huellaPlano, radioVision, readMap } from "../src/maps.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const oficial = leerDefiniciones(path.join(root, "lore/eventos.json"));
const S = 1000;
const base = { tipo: "narrativo", probabilidad: 1, duracion_s: [60, 60], enfriamiento_s: 0 };
// Eventos de laboratorio: cubren cada alcance, los premios y los choques.
const EVENTOS = [
  { ...base, id: "huellas", nombre: "Huellas", tipo: "ambiental", alcance: "personal", efectos: [{ tipo: "rastro", pieza: "W", largo: [5, 5] }, { tipo: "sonido", clave: "goteo", distancia: [30, 30] }], presentacion: { cine: "anomalia", titulo: "Huellas", texto: "Alguien pasó por aquí." } },
  { ...base, id: "bulto", nombre: "Bulto", tipo: "interactivo", alcance: "personal", efectos: [{ tipo: "ficha", nombre: "Bulto", distancia: [1, 1] }],
    interaccion: { opciones: [{ id: "mirar", texto: "Mirar dentro", resultado: { texto: "Hay unas monedas.", marca: "miro-el-bulto", premio: { cobre: [5, 5] } } }, { id: "forzar", texto: "Forzarlo", prueba: { stat: "FUE", dif: 12 }, exito: { texto: "Cede." }, fallo: { texto: "No cede.", termina: false } }] } },
  { ...base, id: "bolsa", nombre: "Bolsa", tipo: "interactivo", alcance: "compartido", efectos: [{ tipo: "ficha", nombre: "Bolsa", distancia: [1, 1] }], interaccion: { opciones: [{ id: "abrir", texto: "Abrirla", resultado: { texto: "Monedas.", premio: { cobre: [7, 7] } } }] } },
  { ...base, id: "apagon", nombre: "Apagón", tipo: "ambiental", alcance: "sector", grupo: "luz", efectos: [{ tipo: "luces", vision: -2 }], al_desconectar: "terminar" },
  { ...base, id: "destello", nombre: "Destello", tipo: "ambiental", alcance: "nivel", grupo: "luz", efectos: [{ tipo: "sonido", clave: "destello" }] },
  { ...base, id: "secuela", nombre: "Secuela", tipo: "ambiental", alcance: "personal", efectos: [], condiciones: { requiere: ["miro-el-bulto"] } }
];
const RITMO = { pulso_s: 7, quieto_s: 40, descanso_min: 10, sube_min: 10, baja_quieto_min: 6, baja_campamento_min: 40, umbral_tension: 35, umbral_peligro: 70, herido: .35, respiro_s: 0, novedad: 1, novedad_minima: 1, por_nivel: 4,
  fases: Object.fromEntries(["calma", "tension", "peligro", "recuperacion"].map((f) => [f, { dura_s: [60, 60], espera_s: f === "recuperacion" ? null : [20, 21], intensidad: [0, 3] }])) };
const archivo = (eventos) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-ev-")), "eventos.json"); fs.writeFileSync(f, JSON.stringify({ ritmo: RITMO, lugares: {}, eventos })); return f; };
const solo = (...ids) => archivo(EVENTOS.filter((e) => ids.includes(e.id)));

// Pasea a los jugadores entre dos casillas y deja pasar el reloj hasta «seg» segundos o hasta que «ya» se cumpla.
async function pasear(mesa, { desde, seg, sitios, presentes = Object.keys(sitios).map(Number), ya = () => false }) {
  for (let s = 0; s <= seg; s += 7) {
    const d = s / 7 % 2;
    await mesa.colocar(Object.fromEntries(Object.entries(sitios).map(([p, [x, y]]) => [p, [x + d, y]])));
    await mesa.app.latido({ now: desde + s * S, presentes });
    if (await ya()) return desde + s * S;
  }
  return null;
}
const activos = (mesa) => mesa.sql("SELECT * FROM mundo_eventos WHERE estado='activo' ORDER BY id").all().then((r) => r.results);
const hay = (mesa) => async () => (await activos(mesa)).length > 0;
// Un claro del Lobby lejos del campamento, con sitio alrededor.
async function claro(mesa) {
  const m = await mesa.mapa(), libre = (x, y) => m.tiles[y * 300 + x] === "a" && ".L".includes(m.props[y * 300 + x]);
  for (let y = 210; y < 290; y++) for (let x = 100; x < 290; x++) {
    let ok = true;
    for (let j = -3; j <= 3 && ok; j++) for (let i = -3; i <= 4 && ok; i++) ok = libre(x + i, y + j);
    if (ok) return [x, y];
  }
  throw Error("no hay claro");
}

test("Mundo · las definiciones oficiales valen y las mal escritas se rechazan con su motivo", () => {
  assert.ok(oficial.defs.size >= 2);
  for (const def of oficial.defs.values()) {
    assert.deepEqual(ajuste(def, { duracion_s: def.duracion_s, probabilidad: def.probabilidad }), { duracion_s: def.duracion_s, probabilidad: def.probabilidad }, "una definición revisada se puede volver a revisar: " + def.id);
    if (def.tipo === "ambiental") assert.doesNotMatch(JSON.stringify(def), /"premio":\{/, def.id + " es ambiental y no premia");
  }
  const malo = (cambio, motivo) => assert.throws(() => limpiar({ ...EVENTOS[1], ...cambio }), motivo);
  malo({ tipo: "ambiental" }, /ambiental no da premios/);
  malo({ color: "rojo" }, /no entiende «color»/);
  malo({ condiciones: { luna: true } }, /no entiende «luna»/);
  malo({ probabilidad: 3 }, /de 0 a 1/);
  malo({ duracion_s: [90, 10] }, /mínimo pasa del máximo/);
  malo({ efectos: [{ tipo: "explosion" }] }, /efecto desconocido/);
  malo({ efectos: [{ tipo: "rastro", pieza: "C" }] }, /se pisan/);
  malo({ efectos: [] }, /hace falta un efecto «ficha»/);
  assert.throws(() => leerDefiniciones(archivo([{ ...EVENTOS[0], excluye: ["nada"] }])), /no existe/);
});

const CTX = { jugador: 1, place: 1, code: "0", x: 0, y: 0, sector: "galeria-de-columnas", peligro: 1, campamento: 80, salud: 1, energia: 1, muerto: false, creando: false, tutorial: true, estados: [], enPelea: false, ultimaPelea: 0, peleaEnNivel: false, cerca: 0, enemigos: 0, ambiente: { suelo: "a", bruma: false, humedo: false, luz: true } };
const vacio = () => ({ jugador: new Map(), marcas: new Set(), lugar: new Map() });
// Una sesión del director sin base de datos ni mapa.
function sesion({ semilla, horas, ctx = () => ({}) }) {
  const historial = vacio(), out = [], fases = [], cfg = oficial.ritmo, inicio = 1e12;
  let ritmo = ritmoNuevo(inicio, semilla, 1, cfg), vivo = null;
  for (let t = cfg.pulso_s; t < horas * 3600; t += cfg.pulso_s) {
    const now = inicio + t * S;
    if (vivo && vivo.termina <= now) vivo = null;
    const r = pulso({ ritmo, ctx: { ...CTX, x: t, ...ctx(t) }, cfg, defs: oficial.defs, historial, activos: vivo ? [vivo] : [], now, semilla });
    ritmo = r.ritmo;
    if (fases.at(-1)?.[0] !== ritmo.fase) fases.push([ritmo.fase, t]);
    const def = r.salen[0];
    if (!def) continue;
    vivo = { evento: def.id, alcance: def.alcance, jugador: 1, jugadores: [1], grupo: def.grupo, excluye: def.excluye, sector: CTX.sector, termina: now + def.duracion_s[1] * S };
    ritmo = { ...ritmo, ultimo: now, previo: def.id, golpe: ritmo.golpe || def.intensidad >= 2 };
    historial.jugador.set(def.id, { veces: (historial.jugador.get(def.id)?.veces || 0) + 1, ultimo: now });
    historial.lugar.set(def.id + "@" + CTX.sector, now);
    out.push([def.id, t, ritmo.fase]);
  }
  return { out, fases };
}

test("Director · alterna calma, tensión, peligro y recuperación, y nunca satura", () => {
  const { out, fases } = sesion({ semilla: 7, horas: 12 });
  assert.deepEqual([...new Set(fases.map(([f]) => f))].sort(), ["calma", "peligro", "recuperacion", "tension"]);
  const sigue = { calma: ["tension"], tension: ["peligro", "calma"], peligro: ["recuperacion"], recuperacion: ["calma"] };
  for (let i = 1; i < fases.length; i++) assert.ok(sigue[fases[i - 1][0]].includes(fases[i][0]), fases[i - 1][0] + " → " + fases[i][0]);
  assert.ok(out.length > 12, "pasan cosas: " + out.length);
  assert.ok(out.length < 12 * 15, "sin saturar: " + out.length);
  for (let i = 1; i < out.length; i++) assert.ok(out[i][1] - out[i - 1][1] >= 40, "siempre hay un respiro");
  assert.ok(out.every(([, , f]) => f !== "recuperacion"), "en recuperación no pasa nada");
});

test("Director · la misma semilla repite la sesión y otra semilla la cambia", () => {
  const a = sesion({ semilla: 1701, horas: 6 }), b = sesion({ semilla: 1701, horas: 6 }), c = sesion({ semilla: 1702, horas: 6 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.out, c.out);
});

test("Director · volver al campamento, estar herido o salir de una pelea da recuperación; quieto no pasa nada", () => {
  const fases = (ctx) => sesion({ semilla: 7, horas: 1, ctx }).fases.map(([f]) => f);
  const tenso = sesion({ semilla: 7, horas: 1 }).fases.find(([f]) => f === "tension")[1];
  for (const cambio of [{ campamento: 0 }, { salud: .2 }]) assert.equal(fases((t) => (t > tenso ? cambio : {}))[2], "recuperacion", JSON.stringify(cambio));
  assert.equal(fases((t) => (t > 100 && t < 200 ? { enPelea: true } : {}))[1], "recuperacion", "tras una pelea");
  assert.equal(sesion({ semilla: 7, horas: 3, ctx: () => ({ x: 5 }) }).out.length, 0, "esperar sin explorar no trae nada");
  assert.equal(sesion({ semilla: 7, horas: 3, ctx: () => ({ creando: true }) }).out.length, 0);
  assert.equal(sesion({ semilla: 7, horas: 3, ctx: () => ({ muerto: true }) }).out.length, 0);
});

test("Director · cada condición, enfriamiento y límite se cumple", () => {
  const no = (condiciones, ctx = {}, mas = {}) => impedimento(limpiar({ ...EVENTOS[0], condiciones, ...mas.def }), { ctx: { ...CTX, sesion: 600 * S, ...ctx }, fase: "calma", cfg: oficial.ritmo, historial: { ...vacio(), ...mas.historial }, activos: mas.activos || [], now: 1e12 });
  assert.equal(no({}), "");
  for (const [condiciones, ctx] of [
    [{ niveles: ["4"] }], [{ sectores: ["depositos"] }], [{ fases: ["peligro"] }], [{ campamento: [90, null] }], [{ campamento: [0, 10] }], [{ explorado_s: [900, null] }],
    [{ peligro: [2, 5] }], [{ salud: [.5, 1] }, { salud: .2 }], [{ energia: [.5, 1] }, { energia: .1 }], [{ jugadores_cerca: [1, null] }], [{ enemigos_cerca: [0, 0] }, { enemigos: 2 }],
    [{ sin_pelea_s: 60 }, { ultimaPelea: 1e12 - 30 * S }], [{ suelo: ["j"] }], [{ bruma: true }], [{ luz: false }], [{ tutorial: false }], [{ estados: ["Miedo"] }], [{ sin_estados: ["Miedo"] }, { estados: ["Miedo"] }], [{ requiere: ["abrio"] }]
  ]) assert.notEqual(no(condiciones, ctx), "", JSON.stringify(condiciones));
  const abrio = { historial: { marcas: new Set(["abrio"]) } };
  assert.match(no({ evita: ["abrio"] }, {}, abrio), /decisión/);
  assert.equal(no({ requiere: ["abrio"] }, {}, abrio), "");
  const vivido = (hace, veces = 1) => ({ jugador: new Map([["huellas", { veces, ultimo: 1e12 - hace * S }]]) });
  assert.match(no({}, {}, { def: { enfriamiento_s: 300 }, historial: vivido(299) }), /enfriamiento del jugador/);
  assert.equal(no({}, {}, { def: { enfriamiento_s: 300 }, historial: vivido(300) }), "");
  assert.match(no({}, {}, { def: { maximo: 2 }, historial: vivido(9e5, 2) }), /ya lo vivió/);
  assert.match(no({}, {}, { def: { enfriamiento_lugar_s: 300 }, historial: { lugar: new Map([["huellas@" + CTX.sector, 1e12 - 100 * S]]) } }), /enfriamiento del lugar/);
  assert.match(no({}, { peleaEnNivel: true }, { def: { alcance: "sector" } }), /pelea en el nivel/);
  assert.match(no({}, {}, { def: { activo: false } }), /desactivado/);
});

test("Director · exclusiones: el mismo grupo no se pisa en un sector, pero sí en sectores o jugadores distintos", () => {
  const def = (id) => limpiar(EVENTOS.find((e) => e.id === id)), otro = { jugador: 1, sector: "depositos" };
  const s = { evento: "apagon", grupo: "luz", excluye: [], alcance: "sector", sector: "depositos", jugador: null, jugadores: [] };
  assert.equal(chocan(def("destello"), s, otro), true, "uno de nivel choca con cualquiera de su grupo");
  assert.equal(chocan(def("apagon"), s, { ...otro, sector: "garaje-interior" }), false);
  assert.equal(chocan(def("huellas"), s, otro), false);
  assert.equal(chocan(def("huellas"), { ...s, evento: "huellas", grupo: "", alcance: "personal", jugador: 2 }, otro), false, "el de otro jugador no estorba");
});

test("Mundo · un evento personal nace solo, se ve, no toca el mapa guardado y nadie más lo recibe", async () => {
  const avisos = [], mesa = await mesaViva({ jugadores: 2, eventosFile: solo("huellas"), notify: (c) => avisos.push(c) });
  const [x, y] = await claro(mesa), desde = Date.now();
  await mesa.colocar({ 1: [x, y], 2: [x, y + 2] });
  const huella = huellaPlano(await mesa.mapa());
  assert.equal((await mesa.api(1, { kind: "state" })).data.map.mundo, undefined, "sin nada en marcha no viaja nada");
  avisos.length = 0;
  const cuando = await pasear(mesa, { desde, seg: 60, sitios: { 1: [x, y], 2: [x, y + 2] }, presentes: [1], ya: hay(mesa) });
  assert.ok(cuando, "el director lo empezó sin DM");
  const [s] = await activos(mesa), datos = JSON.parse(s.datos);
  assert.equal(s.jugador, 1);
  assert.equal(s.causa, "director");
  assert.deepEqual(avisos, [{ place: 1 }], "avisa en vivo a quien mira ese nivel, y solo una vez");

  const uno = (await mesa.api(1, { kind: "state" })).data, dos = (await mesa.api(2, { kind: "state" })).data, dm = (await mesa.api(19, { kind: "state", mapPlace: 1 })).data;
  const e = uno.map.mundo.eventos[0];
  assert.equal(e.evento, "huellas");
  assert.deepEqual(uno.map.cine, { id: "mundo-" + s.id, tipo: "anomalia", titulo: "Huellas", texto: "Alguien pasó por aquí." }, "la web ya sabe dibujar esta escena");
  const rastro = datos.efectos.find((d) => d.tipo === "rastro").celdas.map(([i]) => i);
  assert.ok(rastro.length >= 3 && rastro.every((i) => uno.map.props[i] === "W"), "su plano trae el rastro");
  assert.equal(dos.map.mundo, undefined);
  assert.equal(dos.map.cine, undefined);
  assert.ok(rastro.every((i) => dos.map.props[i] !== "W" && dm.map.props[i] !== "W"), "el otro jugador y el DM ven el plano real");
  assert.equal(dm.map.mundo.eventos[0].jugador, 1, "el DM sí sabe que ocurre");
  assert.equal(dm.map.plano, huella, "la huella que usa el DM para remodelar no cambia");
  // El sonido viene de una casilla sin explorar: rumbo sí, coordenadas no.
  const son = e.efectos.find((d) => d.tipo === "sonido"), real = datos.efectos.find((d) => d.tipo === "sonido"), m = await mesa.mapa();
  assert.equal(m.fog[real.y * 300 + real.x], "0");
  assert.ok(son.rumbo && son.distancia === "lejos" && !("x" in son), "no revela lo que tapa la niebla");
  assert.doesNotMatch(JSON.stringify(uno.map.mundo), /"termina"|zona|fase|tension/, "ni el ritmo ni cuándo acabará llegan al jugador");

  await mesa.app.latido({ now: cuando + 61 * S, presentes: [1] });
  assert.equal((await activos(mesa)).length, 0);
  const luego = (await mesa.api(1, { kind: "state" })).data.map;
  assert.ok(rastro.every((i) => luego.props[i] !== "W"), "al terminar desaparece sin dejar restos");
  assert.deepEqual(luego.mundo?.terminados.map((t) => t.id), [s.id], "y se anuncia el final");
  assert.equal(huellaPlano(await mesa.mapa()), huella, "el mapa guardado nunca cambió");
  mesa.cerrar();
});

test("Mundo · un apagón de sector alcanza a todos los de dentro, acorta la vista y al cancelarlo todo vuelve", async () => {
  const mesa = await mesaViva({ jugadores: 3, eventosFile: solo("apagon", "destello") }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [x + 1, y], 3: [150, 154] });
  const antes = (await mesa.api(1, { kind: "state" })).data.map;
  assert.equal((await mesa.api(1, { kind: "mundo", op: "lanzar", evento: "apagon", place: 1, x, y })).status, 403, "un jugador no dirige");
  let r = await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "apagon", place: 1, x, y });
  assert.equal(r.status, 200, r.data.error);
  assert.deepEqual(r.data.mundo.suceso.jugadores.sort(), [1, 2]);
  const uno = (await mesa.api(1, { kind: "state" })).data.map, tres = (await mesa.api(3, { kind: "state" })).data.map;
  const luces = (m) => [...m.props].filter((p) => p === "L").length;
  assert.ok(luces(antes) > luces(uno), "su plano llega sin esas lámparas");
  assert.ok(uno.sight < antes.sight && uno.sight >= antes.sight - 4);
  assert.equal(uno.mundo.eventos[0].efectos[0].vision, -2);
  assert.equal(tres.mundo, undefined, "quien está en otro sector no lo vive");
  // Al moverse a oscuras se descubre menos, de verdad.
  const m = await readMap(mesa.sql, 1), t = m.tokens.find((k) => k.seat === 1);
  assert.equal(radioVision(m, t), uno.sight);
  assert.equal(radioVision({ ...m, sucesos: m.sucesos.map((s) => ({ ...s, efectos: s.efectos.map((e) => ({ ...e, vision: -6 })) })) }, t), 2, "nunca deja a ciegas");

  // Otro del mismo grupo lo sustituye: manda la dirección.
  r = await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "destello", place: 1, x, y });
  assert.equal(r.data.mundo.cancelados.length, 1);
  assert.deepEqual((await activos(mesa)).map((s) => s.evento), ["destello"]);
  assert.equal(luces((await mesa.api(1, { kind: "state" })).data.map), luces(antes));
  const id = r.data.mundo.suceso.id;
  assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id })).status, 200);
  assert.equal((await mesa.api(19, { kind: "mundo", op: "cancelar", id })).status, 409, "cancelar dos veces no hace nada");
  mesa.cerrar();
});

test("Mundo · la recompensa se cobra una sola vez, aunque lleguen varias peticiones a la vez", async () => {
  const mesa = await mesaViva({ jugadores: 2, eventosFile: solo("bulto", "bolsa", "secuela") }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y], 2: [x + 2, y] });
  const dinero = async (p) => (await mesa.api(p, { kind: "state" })).data.sheets[p].dinero, inicio = [await dinero(1), await dinero(2)];
  const lanzar = async (evento, extra) => { const r = await mesa.api(19, { kind: "mundo", op: "lanzar", evento, ...extra }); assert.equal(r.status, 200, r.data.error); return r.data.mundo.suceso; };

  let s = await lanzar("bulto", { jugador: 1 });
  const v = (await mesa.api(1, { kind: "state" })).data.map, ficha = v.tokens.find((t) => t.id === "mundo-" + s.id);
  assert.equal(ficha.name, "Bulto");
  assert.equal(ficha.kind, "object");
  assert.deepEqual(v.mundo.eventos[0].interaccion, { ficha: "mundo-" + s.id, opciones: [{ id: "mirar", texto: "Mirar dentro", tirada: false }, { id: "forzar", texto: "Forzarlo", tirada: true }] });
  assert.ok(!(await mesa.api(2, { kind: "state" })).data.map.tokens.some((t) => t.id === ficha.id));
  assert.equal((await mesa.api(2, { kind: "mundo", op: "interactuar", id: s.id, opcion: "mirar" })).status, 409, "el ajeno no se puede tocar ni adivinando su número");
  const r = await Promise.all([1, 2, 3].map(() => mesa.api(1, { kind: "mundo", op: "interactuar", id: s.id, opcion: "mirar", premio: { cobre: 999 }, dado: 20 })));
  assert.deepEqual(r.map((q) => q.status).sort(), [200, 409, 409]);
  assert.equal(r.find((q) => q.status === 200).data.mundo.premio.cobre, 5, "lo que mande el cliente sobre premios o dados se ignora");
  assert.equal(await dinero(1), inicio[0] + 5);
  const turno = (await mesa.api(1, { kind: "state" })).data.turns.at(-1);
  assert.match(turno.final, /Hay unas monedas\. Obtienes 5 de cobre\./);
  assert.equal(turno.dm, 0);

  // Límite diario: se puede volver a encontrar, pero ya no da nada. Esta vez con el botón «Examinar» de siempre.
  s = await lanzar("bulto", { jugador: 1 });
  const t = (await mesa.api(1, { kind: "state" })).data, f = t.map.tokens.find((k) => k.id === "mundo-" + s.id);
  const act = (last) => mesa.api(1, { kind: "act", last, interact: { place: 1, token: f.id, x: f.x, y: f.y } });
  assert.equal((await act(0)).status, 409, "una pantalla atrasada no actúa");
  const q = await act(t.turns.at(-1).seq);
  assert.equal(q.status, 200, q.data.error);
  assert.match(q.data.turns.at(-1).final, /Ya no queda nada de valor/);
  assert.equal(await dinero(1), inicio[0] + 5);

  // Uno compartido: dos personas a la vez y un solo premio.
  await mesa.colocar({ 1: [x, y], 2: [x, y] });
  s = await lanzar("bolsa", { place: 1, x, y });
  const dos = await Promise.all([1, 2].map((p) => mesa.api(p, { kind: "mundo", op: "interactuar", id: s.id, opcion: "abrir" })));
  assert.deepEqual(dos.map((k) => k.status).sort(), [200, 409]);
  assert.equal(await dinero(1) + await dinero(2), inicio[0] + inicio[1] + 5 + 7);
  assert.equal((await mesa.sql("SELECT count(*) n FROM mundo_marcas WHERE jugador=1 AND marca='miro-el-bulto'").first()).n, 1, "la decisión queda guardada para lo que venga");
  mesa.cerrar();
});

test("Mundo · las tiradas las hace el servidor y un fallo deja el objeto, pero no otro intento", async () => {
  const mesa = await mesaViva({ jugadores: 1, eventosFile: solo("bulto") }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  let exitos = 0, fallos = 0;
  for (let n = 0; n < 40 && !(exitos && fallos); n++) {
    const { data } = await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "bulto", jugador: 1 }), id = data.mundo.suceso.id;
    const { status, data: d } = await mesa.api(1, { kind: "mundo", op: "interactuar", id, opcion: "forzar", tirada: { dado: 20 } }), t = d.mundo.tirada;
    assert.equal(status, 200);
    assert.ok(t.dado >= 1 && t.dado <= 20);
    assert.equal(t.total, t.dado + t.mod);
    assert.equal(t.exito, t.dado === 20 || t.dado !== 1 && t.total >= 12);
    assert.equal(d.mundo.texto, t.exito ? "Cede." : "No cede.");
    if (t.exito) { exitos++; continue; }
    fallos++;
    assert.equal((await activos(mesa)).length, 1, "sigue ahí");
    assert.equal((await mesa.api(1, { kind: "mundo", op: "interactuar", id, opcion: "mirar" })).status, 409, "pero ese jugador ya decidió");
  }
  assert.ok(exitos && fallos);
  mesa.cerrar();
});

test("Mundo · se pausa al desconectarse, sigue al volver y sobrevive a un reinicio del servidor", async () => {
  const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-mundo-")), "mesa.db"), eventosFile = solo("huellas", "apagon");
  let mesa = await mesaViva({ jugadores: 1, eventosFile, dbFile });
  const [x, y] = await claro(mesa), t0 = Date.now();
  await mesa.colocar({ 1: [x, y] });
  await mesa.api(19, { kind: "mundo", op: "configurar", evento: "apagon", cambios: { activo: false } }); // solo a mano
  await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "huellas", jugador: 1 });
  const uno = async () => (await activos(mesa))[0], { id, termina } = await uno();
  await mesa.app.latido({ now: t0 + 20 * S, presentes: [] });
  assert.equal((await uno()).termina, null, "en pausa");
  const resto = JSON.parse((await uno()).datos).pausa;
  assert.equal(resto, termina - t0 - 20 * S);
  await mesa.app.latido({ now: t0 + 3600 * S, presentes: [] });
  assert.equal((await uno()).id, id, "una hora fuera no lo gasta");
  const semilla = (await mesa.sql("SELECT value FROM meta WHERE key='mundo_semilla'").first()).value;
  mesa.cerrar();

  mesa = await mesaViva({ jugadores: 1, eventosFile, dbFile });
  assert.equal((await mesa.api(19, { kind: "mundo", op: "ver" })).data.mundo.semilla, Number(semilla));
  const vuelta = t0 + 7200 * S;
  await mesa.app.latido({ now: vuelta, presentes: [1] });
  assert.equal((await uno()).id, id, "es el mismo");
  assert.equal((await uno()).termina, vuelta + resto, "con el tiempo que le quedaba");
  assert.equal((await mesa.api(1, { kind: "state" })).data.map.mundo.eventos[0].id, id);
  await mesa.app.latido({ now: vuelta + resto, presentes: [1] });
  assert.equal(await uno(), undefined);
  assert.equal((await mesa.sql("SELECT count(*) n FROM mundo_vividos").first()).n, 1, "una sola vivencia");

  // Uno que pide terminar si no queda nadie, y uno abandonado mucho tiempo.
  const ultimo = () => mesa.sql("SELECT estado,resultado FROM mundo_eventos ORDER BY id DESC LIMIT 1").first();
  await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "apagon", place: 1, x, y });
  await mesa.app.latido({ now: Date.now(), presentes: [] });
  assert.equal((await ultimo()).resultado, "desconectado");
  await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "huellas", jugador: 1 });
  await mesa.app.latido({ now: t0, presentes: [] });
  await mesa.app.latido({ now: t0 + 13 * 3600 * S, presentes: [] });
  assert.equal((await ultimo()).estado, "cancelado");
  mesa.cerrar();
});

test("Mundo · con el mapa bloqueado, en pausa, con visión manual o en una pelea no empieza nada", async () => {
  const mesa = await mesaViva({ jugadores: 1, eventosFile: solo("huellas") }), [x, y] = await claro(mesa);
  let desde = Date.now();
  const sale = async () => { const r = await pasear(mesa, { desde, seg: 90, sitios: { 1: [x, y] }, ya: hay(mesa) }); desde += 97 * S; return !!r; };
  const ajustes = (b) => mesa.api(19, { kind: "map", place: 1, op: "settings", ...b });
  await ajustes({ locked: true });
  assert.equal(await sale(), false, "bloqueado");
  await ajustes({ locked: false, vision: false });
  assert.equal(await sale(), false, "visión manual");
  await ajustes({ vision: true });
  assert.deepEqual((await mesa.api(19, { kind: "mundo", op: "pausa", place: 1 })).data.mundo.pausas, [1]);
  assert.equal(await sale(), false, "en pausa");
  await mesa.api(19, { kind: "mundo", op: "pausa", place: 1, pausa: false });
  await mesa.sql("INSERT INTO fights(director,status,mode,place,name,state,rev,created,updated) VALUES(19,'combat','tactica',1,'x','{\"seats\":[1]}',1,?,?)", desde, desde).run();
  assert.equal(await sale(), false, "peleando");
  await mesa.sql("DELETE FROM fights").run();
  // La pelea deja un rato de recuperación. Después vuelve la vida normal.
  assert.equal(await sale() || await sale() || await sale(), true, "y luego sigue");
  mesa.cerrar();
});

test("Mundo · el DM ajusta probabilidad y duración, o apaga un evento, y puede volver al original", async () => {
  const mesa = await mesaViva({ jugadores: 1, eventosFile: solo("huellas") }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  const ver = async () => (await mesa.api(19, { kind: "mundo", op: "ver" })).data.mundo, uno = async () => (await ver()).eventos[0];
  assert.equal((await mesa.api(1, { kind: "mundo", op: "ver" })).status, 403);
  const configurar = (cambios, mas) => mesa.api(19, { kind: "mundo", op: "configurar", evento: "huellas", cambios, ...mas });
  const r = await configurar({ activo: false, duracion_s: [300, 300] });
  assert.equal(r.status, 200, r.data.error);
  assert.equal((await uno()).activo, false);
  assert.equal(await pasear(mesa, { desde: Date.now(), seg: 120, sitios: { 1: [x, y] }, ya: hay(mesa) }), null, "apagado no sale solo");
  const s = (await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "huellas", jugador: 1 })).data.mundo.suceso;
  assert.equal(s.termina - s.empezo, 300 * S, "a mano sí, con su duración nueva");
  for (const cambios of [{ probabilidad: 9 }, { efectos: [] }, { id: "otro" }]) assert.equal((await configurar(cambios)).status, 400);
  assert.equal((await configurar({}, { editado: 1 })).status, 409, "dos DM a la vez");
  await configurar(null);
  assert.equal((await uno()).activo, true);
  assert.equal((await uno()).editado, 0);
  assert.equal((await ver()).jugadores[0].fase, "calma");
  mesa.cerrar();
});

test("Mundo · una decisión anterior abre otro evento", async () => {
  const mesa = await mesaViva({ jugadores: 1, eventosFile: solo("bulto", "secuela") }), [x, y] = await claro(mesa);
  await mesa.colocar({ 1: [x, y] });
  await mesa.api(19, { kind: "mundo", op: "configurar", evento: "bulto", cambios: { activo: false } });
  const desde = Date.now(), ya = async () => (await activos(mesa)).some((s) => s.evento === "secuela");
  assert.equal(await pasear(mesa, { desde, seg: 90, sitios: { 1: [x, y] }, ya }), null);
  await mesa.colocar({ 1: [x, y] });
  const { id } = (await mesa.api(19, { kind: "mundo", op: "lanzar", evento: "bulto", jugador: 1 })).data.mundo.suceso;
  assert.equal((await mesa.api(1, { kind: "mundo", op: "interactuar", id, opcion: "mirar" })).status, 200);
  assert.ok(await pasear(mesa, { desde: desde + 100 * S, seg: 200, sitios: { 1: [x, y] }, ya }));
  mesa.cerrar();
});

test("Mundo · partidas sin el Lobby ampliado: el director también funciona", async () => {
  const mesa = await mesaViva({ jugadores: 1, ampliar: false });
  assert.equal((await mesa.mapa()).cols, 96);
  await mesa.api(1, { kind: "state" });
  const t = (await mesa.mapa()).tokens.find((k) => k.seat === 1);
  assert.ok(await pasear(mesa, { desde: Date.now(), seg: 2400, sitios: { 1: [t.x, t.y] }, ya: hay(mesa) }), "empieza algún evento oficial");
  assert.match((await activos(mesa))[0].sector, /^bloque-/);
  mesa.cerrar();
});

for (const jugadores of [1, 5, 10, 20]) test("Mundo · simulación con " + jugadores + (jugadores > 18 ? " personas (18 jugadores y 2 DM)" : " jugador" + (jugadores > 1 ? "es" : "")), async () => {
  const horas = jugadores === 1 ? 6 : jugadores === 5 ? 1.5 : .75, r = await simular({ jugadores, horas });
  assert.ok(r.sucesos > 0, "pasan cosas");
  assert.ok(r.porJugadorHora < 15, "sin saturar: " + r.porJugadorHora);
  assert.ok(r.planoIntacto, "el mapa guardado no cambia");
  assert.ok(r.activos <= 18 + 4);
  assert.ok(r.ms.media < 60, "coste medio de un latido: " + r.ms.media + " ms");
  if (jugadores === 5) assert.deepEqual((await simular({ jugadores, horas })).secuencia, r.secuencia, "la misma semilla repite la sesión entera");
});

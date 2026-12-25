// El contrato del mundo vivo con los clientes: docs/CONTRATO-MUNDO.md dice lo que el servidor manda de verdad, y a un
// jugador no le llega nada que deba ignorar. Si falla la primera prueba, ejecuta «npm run contrato» y revisa la diferencia.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DOCUMENTO, ejemplos, escribir, leer } from "../scripts/contrato-mundo.js";
import { EFECTOS } from "../src/mundo/efectos.js";
import { alcanzables } from "../src/mundo/lugar.js";
import { mesa } from "../godot/mesa.mjs";
import { panel } from "../godot/paneles.mjs";
import { remota } from "../godot/remota.mjs";

const documento = fs.readFileSync(DOCUMENTO, "utf8").replaceAll("\r\n", "\n");
const CASOS = ["inicio", "actualizacion", "fin", "ambiental", "sonido", "iluminacion", "criatura", "interaccion", "encargo", "cumplido"];
// Lo que decide el servidor y un jugador no debe saber.
const SECRETO = ["fase", "tension", "zona", "centro", "termina", "causa", "jugador", "jugadores", "decidieron", "semilla", "ruta", "rutas", "fin", "to", "dif", "prueba", "exito", "fallo", "resultado", "premio", "marca", "confianza", "peligro", "gente", "creador", "puntos", "en", "paciencia_s", "frases", "bandada", "eco", "creature"];
const recibidos = [], casos = await ejemplos({ alRecibir: (map, m) => recibidos.push({ map, m }) });

// Solo la forma: nombres y tipos. Los textos y los números pueden cambiar sin romper a nadie.
const forma = (v) => (v === null ? "nada" : Array.isArray(v) ? [...new Set(v.map((e) => JSON.stringify(forma(e))))].sort() : typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, forma(v[k])])) : typeof v);
function recorrer(v, ver, clave = "") {
  if (v === null || typeof v !== "object") return;
  ver(v, clave);
  for (const [k, e] of Object.entries(v)) recorrer(e, ver, Array.isArray(v) ? clave : k);
}

test("los ejemplos del documento son lo que el servidor manda", () => {
  const escritos = leer(documento);
  assert.deepEqual(Object.keys(escritos).sort(), [...CASOS].sort());
  for (const caso of CASOS) {
    assert.ok(escritos[caso].length, caso);
    assert.deepEqual(escritos[caso].map(({ de, json }) => ({ de, forma: forma(json) })), casos[caso].map(({ de, json }) => ({ de, forma: forma(json) })), caso + ": ejecuta «npm run contrato»");
  }
  // Escribirlo legible no cambia nada.
  for (const l of Object.values(casos)) for (const { json } of l) assert.deepEqual(JSON.parse(escribir(json)), json);
});

test("cada caso enseña lo que promete", () => {
  const mapa = (caso, n = 0) => casos[caso].filter((x) => x.json.map).at(n).json.map, efecto = (caso, tipo) => mapa(caso).mundo.eventos[0].efectos.find((e) => e.tipo === tipo);
  assert.equal(mapa("inicio").mundo.eventos[0].id, mapa("fin").mundo.terminados[0].id);
  assert.deepEqual(mapa("fin").mundo.eventos, []);
  assert.deepEqual(mapa("actualizacion").tokens.map((t) => t.id), efecto("actualizacion", "patrulla").fichas);
  // La sala cambia de verdad en el plano, y solo donde se dice.
  const { patch } = mapa("ambiental"), dichas = new Set(efecto("ambiental", "alterar").casillas.map(([x, y]) => y * 300 + x));
  assert.ok(patch.tiles.length && patch.props.length);
  assert.ok(patch.tiles.some(([i, t]) => [...t].some((_, k) => dichas.has(i + k))));
  assert.equal(efecto("sonido", "sonido").x, undefined);
  assert.ok(efecto("sonido", "sonido").rumbo);
  assert.ok(mapa("iluminacion").sight < 5 && efecto("iluminacion", "luces").luces.length);
  assert.ok(mapa("criatura").tokens.every((t) => t.animo === "migra"));
  assert.ok(mapa("interaccion").mundo.eventos[0].interaccion.opciones.length > 1);
  assert.equal(mapa("encargo", -1).expediciones.mias[0].estado, "en_curso");
  assert.equal(mapa("cumplido").expediciones.mias[0].cobrar, true);
  assert.deepEqual(casos.cumplido.filter((x) => x.de.startsWith("Respuesta")).map((x) => x.de), ["Respuesta 200", "Respuesta 200", "Respuesta 409"]);
});

test("a un jugador no le llega nada secreto ni casillas bajo la niebla", () => {
  assert.ok(recibidos.length > 20);
  let vistas = 0;
  for (const { map, m } of recibidos) {
    const abierta = (x, y) => { vistas++; assert.equal(m.fog[y * m.cols + x], "1", "casilla tapada " + x + "," + y); };
    const del = map.tokens.filter((t) => /^(mundo-|exp-|tablon$)/.test(t.id) || t.kind === "enemy");
    recorrer({ mundo: map.mundo, expediciones: map.expediciones, fichas: del }, (v, clave) => {
      if (Array.isArray(v)) { if (["luces", "casillas", "celdas"].includes(clave) && typeof v[0] === "number") abierta(v[0], v[1]); return; }
      for (const k of SECRETO) assert.ok(v[k] === undefined, "llegó «" + k + "» en " + clave);
      if (v.x !== undefined) abierta(v.x, v.y);
    });
  }
  assert.ok(vistas > 100);
});

test("el documento nombra todos los efectos y todos los sonidos, y cómo suenan", () => {
  for (const tipo of Object.keys(EFECTOS)) assert.match(documento, new RegExp("^\\| `" + tipo + "` \\|", "m"));
  const { eventos } = JSON.parse(fs.readFileSync(new URL("../lore/eventos.json", import.meta.url), "utf8"));
  const suenan = eventos.flatMap((e) => e.efectos.filter((x) => x.tipo === "sonido").map((x) => "| `" + x.clave + "` | `" + e.id + "` | " + (x.continuo ? "Continuo" : x.cada_s ? "Se repite" : "Una vez") + ". |"));
  const tabla = documento.split("\n").filter((l) => /^\| `[a-z-]+` \| `[a-z-]+` \| (Continuo|Se repite|Una vez)\. \|$/.test(l));
  assert.deepEqual(tabla.sort(), suenan.sort());
  assert.equal(EFECTOS.sonido.limpiar({ clave: "x", continuo: true }).continuo, true);
  assert.throws(() => EFECTOS.sonido.limpiar({ clave: "x", continuo: true, cada_s: [1, 2] }), /continuo/);
});

// Por la red de verdad, con el puente que usa Godot en la mesa compartida. No prueba lo que dibuja la escena.
test("los avisos llegan solos por /live, y el puente de Godot recibe las fichas y habla con el tablón", async (t) => {
  const a = await mesa();
  t.after(() => a.close());
  const cerca = await remota(a.origin, { como: "kael" }), otro = await remota(a.origin, { como: "lyra" });
  t.after(() => { cerca.close(); otro.close(); });
  const hasta = async (q, ver) => { for (let n = 0; n < 150; n++) { const e = await q.accion(), r = !e.aviso && ver(e); if (r) return r; await new Promise((ok) => setTimeout(ok, 40)); } assert.fail("No llegó a tiempo"); };
  const entrada = await fetch(a.origin + "/dev/login?as=patrick&papel=dm", { redirect: "manual" }), Cookie = entrada.headers.get("set-cookie").split(";")[0];
  // El sitio sale al azar y alguna vez no cabe: se vuelve a pedir, como haría el DM.
  const lanzar = async (evento, veces = 9) => {
    const r = await fetch(a.origin + "/api", { method: "POST", headers: { Cookie, Origin: a.origin, "X-Mesa": "1", "Content-Type": "application/json" }, body: JSON.stringify({ kind: "mundo", op: "lanzar", evento, jugador: cerca.seat }) }), d = await r.json();
    if (r.status === 409 && veces) return lanzar(evento, veces - 1);
    assert.equal(r.status, 200, d.error);
    return { id: "mundo-" + d.mundo.suceso.id, ...d.mundo.suceso.efectos.find((e) => ["ficha", "visita"].includes(e.tipo)) };
  };
  // Los pone al lado de una casilla, con el nivel descubierto, y avisa como lo haría cualquier cambio.
  const poner = (c, ...quienes) => {
    const m = a.base.prepare("SELECT cols,rows,tiles,props,tokens FROM maps WHERE place=1").get(), fichas = JSON.parse(m.tokens), sitios = alcanzables({ ...m, tokens: [] }, c, 1).slice(1);
    quienes.forEach((q, n) => Object.assign(fichas.find((k) => k.seat === q.seat), { x: sitios[n].x, y: sitios[n].y }));
    a.base.prepare("UPDATE maps SET tokens=?,fog=?,rev=rev+1 WHERE place=1").run(JSON.stringify(fichas), "1".repeat(m.cols * m.rows));
    a.notificar(1);
  };
  const suya = (id) => (e) => e.actores.find((k) => k.id === id);
  await hasta(cerca, () => true); await hasta(otro, () => true); // los dos con el socket abierto
  // Compartido: les llega a los dos sin preguntar.
  const radio = await lanzar("radio-extrana");
  poner(radio, cerca, otro);
  assert.equal((await hasta(cerca, suya(radio.id))).clase, "object");
  assert.ok(await hasta(otro, suya(radio.id)));
  // Personal: solo a su dueño, aunque el otro esté al lado.
  const rastro = await lanzar("rastros-alfombra");
  poner(rastro, cerca, otro);
  assert.ok(await hasta(cerca, suya(rastro.id)));
  const { map } = await otro.jugador({ kind: "state" });
  assert.equal(map.tokens.some((k) => k.id === rastro.id) || !!map.mundo?.eventos.some((e) => "mundo-" + e.id === rastro.id), false);
  // Quien viene de visita trae su cuerpo y su gesto aunque no se sepa quién es, y se le habla como a cualquiera.
  const visita = await lanzar("caldemora-y-el-poste");
  poner(visita, cerca);
  const e = await hasta(cerca, (k) => k.npc === visita.id && k), quien = suya(visita.id)(e);
  assert.deepEqual([quien.clase, quien.nombre, quien.tipo, quien.gesto, e.velocidad], ["npc", "Desconocido", "caldemora", "gesto_poste", 0]);
  const hola = await panel(cerca, { accion: "open", token: visita.id });
  assert.deepEqual([hola.tipo, hola.known, hola.name], ["Charla", false, "Desconocido"]);
  assert.doesNotMatch(JSON.stringify(hola), /tenis/i);
  // El tablón se atiende con las mismas peticiones de charla.
  poner(map.expediciones.tablon, cerca);
  await hasta(cerca, (e) => e.npc === "tablon");
  const charla = await panel(cerca, { accion: "open", token: "tablon" });
  assert.equal(charla.tipo, "Charla");
  assert.ok(charla.text && charla.options.length);
});

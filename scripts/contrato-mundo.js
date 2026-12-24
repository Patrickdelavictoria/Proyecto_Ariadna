// Saca de una mesa de verdad los mensajes que recibe un cliente del mundo vivo y los pone en docs/CONTRATO-MUNDO.md.
// Nada está escrito a mano: se lanza cada acontecimiento por /api, se anda y se copia lo que entrega el servidor,
// recortado a lo que hace falta para entenderlo. test/contrato.test.js comprueba que el documento no se queda viejo.
// Uso: npm run contrato
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { claro } from "./ayuda-mundo.js";
import { mesaViva } from "./simular-mundo.js";
import { tablonEn } from "../src/expediciones/vista.js";
import { azar } from "../src/mundo/azar.js";
import { alcanzables } from "../src/mundo/lugar.js";

export const DOCUMENTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../docs/CONTRATO-MUNDO.md");
const HORA = Date.UTC(2026, 11, 22, 18), PASO = 1400;
const LIVE = "Servidor, por `/live`", PIDE = "Cliente, `POST /api`", RESPONDE = "Respuesta ";
const ENCARGO = {
  tipo: "localizacion", titulo: "No ha vuelto", texto: "Salió hace rato y ya debería estar aquí.", al_cumplir: "«Menos mal. Siéntate un rato.»",
  premio: { cobre: [9, 9] }, limite_min: 45, objetivos: [{ tipo: "localizar", nombre: "Persona perdida", distancia: [60, 90] }]
};

// Quita lo que no viene al caso: la niebla del plano, el arte de las fichas y las que no son del ejemplo.
function recortar(map, fichas, mas) {
  const out = { place: map.place, rev: map.rev, shape: map.shape };
  if (map.shapeSame) out.shapeSame = true;
  if (map.patch) out.patch = { from: map.patch.from, tiles: map.patch.tiles, props: map.patch.props };
  for (const k of mas) if (map[k] !== undefined) out[k] = map[k];
  const l = map.tokens.filter(fichas).map(({ look, sprite, container, mine, img, seat, ...t }) => ({ ...t, look: look && { colors: { ropa: look.colors.ropa } } }));
  if (l.length) out.tokens = l;
  for (const k of ["cine", "mundo"]) if (map[k] !== undefined) out[k] = map[k];
  if (map.expediciones && mas.includes("expediciones")) out.expediciones = { ...map.expediciones, ofertas: map.expediciones.ofertas?.slice(-2) };
  return JSON.parse(JSON.stringify(out));
}

// Devuelve los diez casos: { caso: [{ de, json }, …] }. «alRecibir» ve cada mapa entero, tal como sale del servidor.
export async function ejemplos({ semilla = 1701, alRecibir = () => {} } = {}) {
  const antes = Date.now, casos = {};
  let reloj = HORA, shape = "";
  Date.now = () => reloj;
  const mesa = await mesaViva({ jugadores: 1, semilla }), rnd = azar(semilla, "contrato");
  try {
    const [x, y] = await claro(mesa), plano = async () => ({ ...await mesa.mapa(), tokens: [] });
    const dm = async (body) => { const r = await mesa.api(19, { place: 1, ...body }); if (r.status !== 200) throw Error(JSON.stringify(body) + ": " + r.data.error); return r.data; };
    const ver = async (map) => { alRecibir(map, await mesa.mapa()); shape = map.shape; return map; };
    const llega = async (fichas = () => false, mas = []) => { const m = await mesa.envivo(1, shape); return { de: LIVE, json: { type: m.type, seat: m.seat, map: recortar(await ver(m.map), fichas, mas) } }; };
    const pide = async (body) => { const { status, data } = await mesa.api(1, body); return [{ de: PIDE, json: body }, { de: RESPONDE + status, json: data }]; };
    // El último paso hasta una casilla, con la petición que mandan los clientes al andar.
    const llegarA = async (c, fichas) => {
      const m = await plano(), cerca = alcanzables(m, c, 2), junto = cerca.find((p) => p.d === 1), antes = cerca.find((p) => p.d === 2 && Math.max(Math.abs(p.x - junto.x), Math.abs(p.y - junto.y)) === 1);
      await mesa.colocar({ 1: [junto.x, junto.y] }); await llega();
      await mesa.colocar({ 1: [antes.x, antes.y] }); await llega();
      const token = (await mesa.mapa()).tokens.find((t) => t.seat === 1).id, body = { kind: "map", op: "move", place: 1, token, path: [[junto.x, junto.y]], mapOnly: true, mapShape: shape };
      const { status, data } = await mesa.api(1, body);
      return [{ de: PIDE, json: body }, { de: RESPONDE + status, json: { map: recortar(await ver(data.map), fichas, []) } }];
    };
    const pasa = async (n) => { for (let i = 0; i < n; i++) { reloj += PASO; await mesa.app.wander(rnd, { now: reloj }); await mesa.app.latido({ now: reloj, presentes: [1] }); } };
    const lanza = async (evento) => (await dm({ kind: "mundo", op: "lanzar", evento, jugador: 1 })).mundo.suceso;
    const suya = (s) => (t) => t.id === "mundo-" + s.id || t.id.startsWith("mundo-" + s.id + "-");
    const limpio = async (s) => { await dm({ kind: "mundo", op: "cancelar", id: s.id }).catch(() => {}); reloj += 21e3; await mesa.colocar({ 1: [x, y] }); await llega(); };

    await dm({ kind: "mundo", op: "pausa", pausa: true }); // solo ocurre lo que se lanza aquí
    await mesa.colocar({ 1: [x, y] });
    await llega();

    let s = await lanza("radio-extrana");
    casos.inicio = [await llega(suya(s))];
    casos.interaccion = [...await llegarA(s.efectos.find((e) => e.tipo === "ficha"), suya(s)), ...await pide({ kind: "mundo", op: "interactuar", id: s.id, opcion: "escuchar" })];
    await mesa.api(1, { kind: "mundo", op: "interactuar", id: s.id, opcion: "apagar" });
    casos.fin = [await llega(suya(s))];
    await limpio(s);

    s = await lanza("patrulla-alianza");
    await pasa(3); await llega(); await pasa(1);
    casos.actualizacion = [await llega(suya(s))];
    await limpio(s);

    s = await lanza("telefono-distante");
    casos.sonido = [await llega(suya(s))];
    await limpio(s);

    s = await lanza("apagon-parcial");
    casos.iluminacion = [await llega(() => false, ["sight"])];
    await limpio(s);

    // Con la zona ya explorada se ve lo que cambia en la sala.
    const { cols } = await plano(), cells = [];
    for (let j = y - 24; j <= y + 24; j++) for (let i = x - 24; i <= x + 24; i++) cells.push(j * cols + i);
    await dm({ kind: "map", op: "fog", reveal: true, cells, rev: (await mesa.mapa()).rev });
    await llega();
    s = await lanza("habitacion-alterada");
    casos.ambiental = [await llega(suya(s))];
    await limpio(s);

    const { tokens } = await mesa.mapa(), lider = tokens.find((t) => t.bandada), grupo = new Set(tokens.filter((t) => t.bandada === lider.bandada).map((t) => t.id));
    const al = alcanzables(await plano(), lider, 2).find((c) => c.d === 2);
    await mesa.colocar({ 1: [al.x, al.y] });
    s = await lanza("migracion-virutas");
    await llega(); await pasa(1);
    casos.criatura = [await llega((t) => grupo.has(t.id))];
    await limpio(s);

    const t = tablonEn(await mesa.mapa()), { id } = (await dm({ kind: "expedicion", op: "crear", encargo: ENCARGO })).expedicion;
    await mesa.colocar({ 1: [t.x + 1, t.y] });
    casos.encargo = [await llega((k) => k.id === "tablon", ["expediciones"]), ...await pide({ kind: "expedicion", op: "aceptar", id }), await llega(() => false, ["expediciones"])];
    const donde = JSON.parse((await mesa.sql("SELECT datos FROM expediciones WHERE id=?", id).first()).datos).objetivos[0], ficha = "exp-" + id + "-0-0";
    await llegarA(donde, () => false);
    casos.cumplido = [...await pide({ kind: "talk", op: "choose", token: ficha, node: ficha, i: 0 }), await llega((k) => k.id === ficha, ["expediciones"])];
    await mesa.colocar({ 1: [t.x + 1, t.y] });
    casos.cumplido.push(...await pide({ kind: "expedicion", op: "cobrar", id }), ...await pide({ kind: "expedicion", op: "cobrar", id }));
    return JSON.parse(JSON.stringify(casos));
  } finally { Date.now = antes; mesa.cerrar(); }
}

// JSON legible: lo que cabe en una línea va en una línea, y las listas de casillas se reparten en renglones.
const ANCHO = 116;
const enLinea = (v) => (v === null || typeof v !== "object" ? JSON.stringify(v) : Array.isArray(v) ? "[" + v.map(enLinea).join(", ") + "]" : "{ " + Object.entries(v).map(([k, e]) => JSON.stringify(k) + ": " + enLinea(e)).join(", ") + " }");
const hondo = (v) => (v === null || typeof v !== "object" ? 0 : 1 + Math.max(0, ...Object.values(v).map(hondo)));
export function escribir(v, sangria = "", usado = 0) {
  const corto = enLinea(v);
  if (v === null || typeof v !== "object" || hondo(v) <= 3 && sangria.length + usado + corto.length <= ANCHO) return corto;
  const dentro = sangria + "  ", lista = Array.isArray(v);
  let l;
  if (lista && v.every((e) => Array.isArray(e) && hondo(e) === 1)) {
    l = [];
    for (const e of v.map(enLinea)) l.length && dentro.length + l.at(-1).length + e.length + 3 <= ANCHO ? l.push(l.pop() + ", " + e) : l.push(e);
  } else l = lista ? v.map((e) => escribir(e, dentro)) : Object.entries(v).map(([k, e]) => JSON.stringify(k) + ": " + escribir(e, dentro, k.length + 5));
  return (lista ? "[" : "{") + "\n" + l.map((e) => dentro + e).join(",\n") + "\n" + sangria + (lista ? "]" : "}");
}

const BLOQUE = /<!-- ejemplo: ([a-z]+) -->\n([\s\S]*?)<!-- fin -->/g;
export const poner = (texto, casos) => texto.replace(BLOQUE, (_, caso) => {
  if (!casos[caso]) throw Error("El documento pide un ejemplo que no existe: " + caso);
  return "<!-- ejemplo: " + caso + " -->\n" + casos[caso].map(({ de, json }) => de + ":\n\n```json\n" + escribir(json) + "\n```\n").join("\n") + "<!-- fin -->";
});
export const leer = (texto) => Object.fromEntries([...texto.matchAll(BLOQUE)].map(([, caso, dentro]) => [caso, [...dentro.matchAll(/(.+):\n\n```json\n([\s\S]*?)\n```/g)].map(([, de, json]) => ({ de, json: JSON.parse(json) }))]));

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const casos = await ejemplos();
  fs.writeFileSync(DOCUMENTO, poner(fs.readFileSync(DOCUMENTO, "utf8").replaceAll("\r\n", "\n"), casos));
  console.log("Ejemplos escritos: " + Object.keys(casos).join(", "));
}

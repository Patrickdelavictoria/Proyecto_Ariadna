// Mapas de exploración: una cuadrícula sobre la imagen de cada nivel del mundo, que el DM puede construir
// casilla por casilla (suelos, paredes y objetos de escenario: src/tiles.js) con pincel, módulos o el generador.
// Las paredes bloquean el paso y la vista; los jugadores se mueven por rutas que las rodean.
// Cada jugador mueve su ficha; el DM mueve todo, coloca enemigos y objetos, y revela la niebla.
// La niebla se filtra en el servidor: un jugador nunca recibe fichas que estén en zonas ocultas.
import { trazarAgujero } from "./agujeros.js";
import { abrirAlianza, campamento, CLINICA, descubrir, enAlianza, esPlaza, MAQUINAS } from "./campamento.js";
import { poblar, rondar, cupo } from "./virutas.js";
import { expandirLobby, ORIGEN } from "./sectores.js";
import crypto from "node:crypto";
import { CAIDO, upgradeSheet } from "./rules.js";
import fs from "node:fs";
import { openGachas } from "./gachas.js";
import { layer, walkable, seeThrough, validLayer, resizeLayer, tileDefs, propAt } from "./tiles.js";
import { destinosDe } from "./mundo/efectos.js";
import { capaDe, penumbra, puertaDe, rutasDe, sucesosDe, visitaEn } from "./mundo/vista.js";
import { capaExpediciones, expedicionesDe } from "./expediciones/vista.js";

export const MOVE = 6;      // casillas por movimiento de un jugador
export const VISION = 2;    // radio que se revela alrededor de los jugadores (si la visión automática está activa)
const MAX_TOKENS = 300;
// Cinemáticas que lanza un DM: pasajeras, así que viven en memoria y no en la base de datos.
const CINES = new Map(), CINE_MS = 20_000, CINE_TYPES = ["revelacion", "jefe", "temblor", "apagon", "anomalia"];
const cineOf = (place) => { const c = CINES.get(place); return c && Date.now() - c.at < CINE_MS ? { id: c.id, tipo: c.tipo, titulo: c.titulo, texto: c.texto } : undefined; };
const MAX_LABELS = 600;
export const MAX_COLS = 500, MAX_ROWS = 500;
// Huella corta de un texto (FNV-1a), para saber si el cliente ya tiene el plano.
const fnv = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

// ---------- plano en la red: solo viaja lo que cambió ----------
// Lo que ve un jugador de una capa: «?» donde no ha explorado.
function veil(src, fog) {
  if (!fog.includes("0")) return src;
  const out = [], n = fog.length;
  for (let i = 0; i < n;) {
    const on = fog[i] === "1", end = fog.indexOf(on ? "0" : "1", i), j = end < 0 ? n : end;
    out.push(on ? src.slice(i, j) : "?".repeat(j - i));
    i = j;
  }
  return out.join("");
}
// Quienes miran el mismo nivel ven el mismo plano: se calcula una vez por cambio, no una por persona.
// «firma» separa a quien tiene encima algo del mundo vivo (un apagón, un rastro que solo ve su dueño).
const PLANOS = new Map(), PLANOS_MAX = 40;
// Huella del plano (medidas, suelos y objetos). No cambia cuando solo se mueven fichas, así que sirve para
// saber si el DM remodela sobre el mismo plano que vio aunque las Virutas sigan andando.
export const huellaPlano = (m) => fnv(m.cols + "x" + m.rows + "|" + (m.tiles || "") + "|" + (m.props || ""));
function planOf(m, dm, firma = "") {
  const id = m.place + (dm ? "d" : "j") + firma, was = PLANOS.get(id), tiles = m.tiles || "", props = m.props || "";
  if (was && was.src[0] === tiles && was.src[1] === props && was.src[2] === m.fog) return was;
  const shape = (s) => (/^\.*$/.test(s) ? "" : dm ? s : veil(s, m.fog));
  const plan = { src: [tiles, props, m.fog], tiles: shape(tiles), props: shape(props), fog: m.fog };
  plan.hash = fnv(plan.tiles + "|" + plan.props + "|" + plan.fog);
  if (dm) plan.huella = huellaPlano(m);
  PLANOS.delete(id);
  PLANOS.set(id, plan);
  if (PLANOS.size > PLANOS_MAX) PLANOS.delete(PLANOS.keys().next().value);
  return plan;
}
// Últimos planos entregados, para mandar al siguiente solo la diferencia.
const SENT = new Map(), SENT_MAX = 40;
// Tramos [inicio, texto] que cambian, uno por fila; si cambió casi todo, la capa completa.
function diff(a, b, cols) {
  if (a === b) return undefined;
  if (!a || !b) return b;
  const runs = [];
  let size = 0;
  for (let i = 0; i < b.length; i += cols) {
    const p = a.slice(i, i + cols), q = b.slice(i, i + cols);
    if (p === q) continue;
    let x = 0, z = cols - 1;
    while (p[x] === q[x]) x++;
    while (p[z] === q[z]) z--;
    runs.push([i + x, q.slice(x, z + 1)]);
    size += z - x + 9;
  }
  return size > b.length / 2 ? b : runs;
}
// Repeticiones abreviadas («a<1k>» = la letra a, 56 veces en base 36). El cliente las deshace en keepShape (public/app.js).
const pack = (s) => (typeof s === "string" ? s.replace(/(.)\1{5,}/g, (r, c) => c + "<" + r.length.toString(36) + ">") : s);
const PACK_FROM = 4000; // casillas a partir de las que compensa abreviar

// Planos oficiales de los niveles (lore/niveles/<número>.json): un mapa nuevo de ese nivel empieza con su plano
// y el DM puede volver a cargarlo desde el constructor.
const TEMPLATES = new Map();
export function habilitarPruebas(plano){ TEMPLATES.set("PRUEBAS",plano); }
try {
  const dir = new URL("../lore/niveles/", import.meta.url);
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".json")) { const t = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")); TEMPLATES.set(String(t.code), t); }
} catch {}
export const levelTemplate = (code) => TEMPLATES.get(String(code)) || null;

// Fichas que trae el plano: NPCs (por nombre) y contenedores de loot. No repite las que ya están.
async function templateTokens(sql, m, t) {
  for (const k of t.tokens || []) {
    if (!inside(m, k.x, k.y) || occupied(m, k.x, k.y)) continue;
    if (k.npc) {
      const n = await sql("SELECT id,name,img,updated FROM npcs WHERE name=? COLLATE NOCASE", k.npc).first();
      if (!n || m.tokens.some((x) => x.kind === "npc" && x.npc === n.id)) continue;
      m.tokens.push({ id: id(), kind: "npc", npc: n.id, name: n.name, img: n.img ? "/npc/" + n.id + "?v=" + n.updated : "", x: k.x, y: k.y });
    } else if (k.container) {
      m.tokens.push({ id: id(), kind: "object", container: k.container, name: k.name || k.container, img: "", x: k.x, y: k.y });
    }
  }
}
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const id = () => crypto.randomBytes(5).toString("hex");
export const tokenId = id;
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export { load as loadMap };
async function load(sql, place) {
  const row = await sql("SELECT * FROM maps WHERE place=?", place).first();
  const code = (await sql("SELECT code FROM places WHERE id=?", place).first())?.code;
  const t = levelTemplate(code);
  // spawn: dónde aparecen los recién llegados al nivel (si el plano oficial lo indica).
  const doors = await doorsOf(sql, t, row);
  const spawn = row?.spawn ? JSON.parse(row.spawn) : t?.spawn && row && t.cols === row.cols && t.rows === row.rows ? t.spawn : !row ? t?.spawn : null;
  if (row) return { ...row, tiles: row.tiles || "", props: row.props || "", labels: row.labels ? JSON.parse(row.labels) : [], tokens: JSON.parse(row.tokens), doors, rawDoors: row.doors || "", rawSpawn: row.spawn || "", spawn, code, fresh: false, sucesos: await sucesosDe(sql, place), expediciones: await expedicionesDe(sql, place) };
  if (t) {
    const m = { place, cols: t.cols, rows: t.rows, fog: "0".repeat(t.cols * t.rows), tiles: t.tiles, props: t.props, labels: t.labels || [], tokens: [], doors, rawDoors: "", spawn, code, locked: 0, vision: 1, rev: 0, fresh: true };
    await templateTokens(sql, m, t);
    return m;
  }
  const cols = 24, rows = 14;
  return { place, cols, rows, fog: "0".repeat(cols * rows), tiles: "", props: "", labels: [], tokens: [], doors: [], rawDoors: "", code, locked: 0, vision: 1, rev: 0, fresh: true };
}

// Puertas que llevan a otro nivel: [{x, y, to, locked}]. Si ningún DM las tocó valen las del plano oficial, que
// señala el destino por su número. Una puerta borrada del plano deja de contar.
const isDoor = (m, x, y) => layer(m, "props")[y * m.cols + x] === "J" || ["d", "e"].includes(layer(m, "tiles")[y * m.cols + x]);
async function doorsOf(sql, t, row) {
  const m = row || t;
  let list = [];
  if (row?.doors) list = JSON.parse(row.doors);
  else if (t?.doors && m.cols === t.cols && m.rows === t.rows) {
    const ids = new Map((await sql("SELECT id,code FROM places ORDER BY id DESC").all()).results.map((p) => [String(p.code), p.id]));
    list = t.doors.map((d) => ({ x: d.x, y: d.y, to: ids.get(String(d.code)) ?? null, locked: false }));
  }
  return list.filter((d) => inside(m, d.x, d.y) && isDoor(m, d.x, d.y));
}

export async function saveMap(sql, m) {
  return save(sql, m);
}
async function save(sql, m) {
  const now = Date.now();
  if (m.fresh) {
    const r = await sql("INSERT OR IGNORE INTO maps(place,cols,rows,fog,tiles,props,labels,tokens,doors,spawn,locked,vision,rev,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?)", m.place, m.cols, m.rows, m.fog, m.tiles || "", m.props || "", JSON.stringify(m.labels || []), JSON.stringify(m.tokens), m.rawDoors || "", m.rawSpawn || "", m.locked, m.vision, now).run();
    if (!r.meta.changes) fail("El mapa cambió. Vuelve a intentarlo.", 409);
    return;
  }
  const r = await sql("UPDATE maps SET cols=?,rows=?,fog=?,tiles=?,props=?,labels=?,tokens=?,doors=?,spawn=?,locked=?,vision=?,rev=rev+1,updated=? WHERE place=? AND rev=?", m.cols, m.rows, m.fog, m.tiles || "", m.props || "", JSON.stringify(m.labels || []), JSON.stringify(m.tokens), m.rawDoors || "", m.rawSpawn || "", m.locked, m.vision, now, m.place, m.rev).run();
  if (!r.meta.changes) fail("El mapa cambió. Vuelve a intentarlo.", 409);
}

export const inside = (m, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.cols && y < m.rows;
export const revealed = (m, x, y) => m.fog[y * m.cols + x] === "1";
// Revela alrededor de (cx, cy) lo que se ve: una pared tapa lo que hay detrás (se ve la pared, no lo de atrás).
// La memoria es compartida y permanente. En los sectores grandes la luz
// deja cartografiar más lejos. Cada paso en bruma consume visión adicional.
// Percepción provisional basada en SAB base. Solo el radio propio sale del servidor.
export function radioVision(m,t) {
  const base = Number.isFinite(t.sab) ? Math.max(3,Math.min(8,3+Math.floor(t.sab/5)))
    : m.code==="0" && m.cols>=300 && m.rows>=300 ? 5 : VISION;
  const { menos, apagada } = penumbra(m,t); // un apagón del mundo vivo acorta la vista, sin dejar a nadie a ciegas
  return Math.max(Math.min(base,VISION), base + menos) + (propAt(m,t.x,t.y).light && !apagada ? 2 : 0);
}
// La vista limitada es solo para explorar (Patrick, 22 de diciembre de 2026). En la Alianza se ve todo el
// campamento y en una pelea, todo lo que rodea a cada jugador.
export const VISTA_PELEA = 20;
const CLARO = 3; // lo que alumbra a su alrededor quien está de visita (src/mundo/)
export const verPelea = (m,t) => descubrir(m,null,t.x-VISTA_PELEA,t.y-VISTA_PELEA,t.x+VISTA_PELEA,t.y+VISTA_PELEA);
export const vistaTotal = enAlianza;
export function explorar(m,cx,cy) {
  if(enAlianza(m,{x:cx,y:cy})) abrirAlianza(m);
  const t=m.tokens?.find(k=>k.kind==="player"&&k.x===cx&&k.y===cy);
  reveal(m,cx,cy,radioVision(m,t||{x:cx,y:cy}),true);
}
export function reveal(m, cx, cy, r, auto=false) {
  const y0 = Math.max(0, cy - r), y1 = Math.min(m.rows - 1, cy + r), x0 = Math.max(0, cx - r), x1 = Math.min(m.cols - 1, cx + r), out = [];
  let from = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * m.cols + x;
    if (m.fog[i] === "1" || !lineOfSight(m, cx, cy, x, y)) continue;
    if(auto){
      const n=Math.max(Math.abs(x-cx),Math.abs(y-cy));
      let coste=Math.hypot(x-cx,y-cy);
      for(let j=0;j<n;j++) if(m.tiles?.[Math.round(cy+(y-cy)*j/n)*m.cols+Math.round(cx+(x-cx)*j/n)]==="j") coste+=2;
      if(coste>r && Math.hypot(x-cx,y-cy)>2)continue;
    }
    out.push(m.fog.slice(from, i), "1");
    from = i + 1;
  }
  if (from) m.fog = out.join("") + m.fog.slice(from);
}
export function lineOfSight(m, x0, y0, x1, y1) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    if ((x !== x0 || y !== y0) && !seeThrough(m, x, y)) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}
// Pasos que hacen falta para llegar (8 direcciones, sin cortar esquinas de pared ni atravesar fichas); Infinity si no hay ruta.
export function steps(m, from, to, { limit = Infinity, except = null, fogged = false } = {}) {
  if (from.x === to.x && from.y === to.y) return 0;
  const free = (x, y) => inside(m, x, y) && walkable(m, x, y) && !occupied(m, x, y, except) && (!fogged || revealed(m, x, y));
  if (!free(to.x, to.y)) return Infinity;
  const seen = new Map([[from.y * m.cols + from.x, 0]]), queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], n = seen.get(c.y * m.cols + c.x);
    if (n >= limit) continue;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = c.x + ax, y = c.y + ay, k = y * m.cols + x;
      if (seen.has(k) || !free(x, y)) continue;
      if (ax && ay && (!(inside(m, c.x + ax, c.y) && walkable(m, c.x + ax, c.y)) || !(inside(m, c.x, c.y + ay) && walkable(m, c.x, c.y + ay)))) continue;
      if (x === to.x && y === to.y) return n + 1;
      if (fogged && propAt(m,x,y).hole) continue;
      seen.set(k, n + 1);
      queue.push({ x, y });
    }
  }
  return Infinity;
}
// «ignora» deja fuera fichas que no estorban: en una pelea, las de los caídos.
export const occupied = (m, x, y, except, ignora) => m.tokens.some((t) => t.id !== except && !ignora?.(t) && Math.max(Math.abs(t.x-x), Math.abs(t.y-y)) <= (t.radio || 0)) || visitaEn(m, x, y);
// Tamaño del cuerpo, 2 × radio + 1 casillas por lado (Patrick, 22 de diciembre de 2026): jefe 3 × 3 y semijefe 1,5 × 1,5.
// Solo un jefe de rango S (amenaza extrema) llega a 9 × 9.
export const radioDe = cr => /semi[- ]?boss/i.test(cr.tipo) ? .25 : /\bboss\b/i.test(cr.tipo) ? (/extrema/i.test(cr.clasificacion) ? 4 : 1) : 0;
// Casillas enteras que ocupa hacia cada lado. El medio cuerpo de un semijefe solo se dibuja: para las reglas pisa una.
export const huella = t => Math.floor(t.radio || 0);
export const separacion = (a,b) => Math.max(0, dist(a,b) - huella(a) - huella(b));
export function cabe(m, x, y, cuerpo, except, ignora) {
  const radio = Math.floor(cuerpo);
  if (!inside(m,x-radio,y-radio) || !inside(m,x+radio,y+radio)) return false;
  if (m.tokens.some(t => t.id !== except && !ignora?.(t) && separacion(t,{x,y,radio}) === 0)) return false;
  for (let j=y-radio;j<=y+radio;j++) for (let i=x-radio;i<=x+radio;i++)
    if (!walkable(m,i,j) || propAt(m,i,j).hole) return false;
  return true;
}
export function freeCell(m, near = { x: 1, y: 1 }) {
  for (let r = 0; r < Math.max(m.cols, m.rows); r++)
    for (let y = near.y - r; y <= near.y + r; y++)
      for (let x = near.x - r; x <= near.x + r; x += y === near.y - r || y === near.y + r || !r ? 1 : 2 * r) if (inside(m, x, y) && walkable(m, x, y) && !occupied(m, x, y)) return { x, y };
  fail("El mapa está lleno.");
}

// Fichas encimadas: un caído que se levanta debajo de otra, o el final de una pelea en que se pisaban cuerpos.
// Las grandes se quedan, luego las que «quieta» elige; cada pequeña de «solo» que pise a otra ya colocada pasa a la
// casilla libre más cercana.
export function separar(m, solo, ignora = () => false, quieta = () => false) {
  const vivas = m.tokens.filter((t) => !ignora(t)), puestas = [], peso = (t) => (t.radio ? 0 : quieta(t) ? 1 : 2);
  let movio = false;
  for (const t of vivas.sort((a, b) => peso(a) - peso(b))) {
    if (!t.radio && solo.has(t.id) && puestas.some((o) => Math.max(Math.abs(o.x-t.x), Math.abs(o.y-t.y)) <= (o.radio || 0))) {
      const antes = { x: t.x, y: t.y };
      t.x = t.y = -9;
      Object.assign(t, freeCell(m, antes));
      movio = true;
    }
    puestas.push(t);
  }
  return movio;
}

// Criaturas que andan sueltas por el mapa de exploración. Por ahora solo las Virutas (Patrick, 16 de diciembre
// de 2026): las demás entran al mapa solo con una pelea (pestaña Peleas), que queda para pruebas de combate.
export const MAP_CREATURES = ["Viruta"];
export const roams = (cr) => !!cr && MAP_CREATURES.includes(cr.nombre);
export const WANDER_MS = 1400;   // cada cuánto dan un paso
const WANDER_GROUP = 3;          // separación máxima con otra de su grupo: andan juntas
const WANDER_SIGHT = 8;          // más lejos ya no cuentan como su grupo: una Viruta sola deambula libre

// Un paso de las criaturas sueltas: cada una, con la mitad de probabilidad, pasa a una casilla vecina libre sin cortar
// esquinas ni pisar puertas o agujeros, y sin alejarse más de WANDER_GROUP casillas de su grupo (las que tiene a
// WANDER_SIGHT o menos). Si se separó, vuelve hacia la más cercana. No pelean ni hacen daño: solo deambulan.
// Devuelve si alguna se movió.
export function wander(m, isRoamer, rnd = Math.random, capacidades=new Map(), eco) {
  if(m.code==="0"){
    const grupo=m.tokens.filter(t=>t.kind==="enemy"&&!t.hidden&&isRoamer(t));
    const libres=grupo.filter(t=>!t.bandada);
    // Las Virutas que coloca el DM se agrupan por cercanía.
    while(libres.length){
      const primera=libres.shift();
      primera.bandada=primera.id;
      libres.sort((a,b)=>dist(a,primera)-dist(b,primera));
      for(const t of libres.splice(0,4))t.bandada=primera.id;
    }
    return rondar(m,grupo,capacidades,rnd,lineOfSight,rutasDe(m),eco);
  }
  const herd = m.tokens.filter((t) => t.kind === "enemy" && isRoamer(t));
  let moved = false;
  for (const t of herd) {
    if (rnd() < 0.5) continue;
    const mates = herd.filter((o) => o !== t && dist(t, o) <= WANDER_SIGHT);
    const near = (p) => !mates.length || mates.some((o) => dist(p, o) <= WANDER_GROUP);
    const free = (x, y) => inside(m, x, y) && walkable(m, x, y);
    const options = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = t.x + dx, y = t.y + dy;
      if (!free(x, y) || occupied(m, x, y) || isDoor(m, x, y) || propAt(m, x, y).hole) continue;
      if (dx && dy && (!free(t.x + dx, t.y) || !free(t.x, t.y + dy))) continue;
      options.push({ x, y });
    }
    let pick = options.filter(near);
    if (!pick.length && !near(t)) {
      const goal = mates.reduce((a, b) => (dist(t, a) <= dist(t, b) ? a : b));
      pick = options.filter((p) => dist(p, goal) < dist(t, goal));
    }
    if (!pick.length) continue;
    Object.assign(t, pick[Math.floor(rnd() * pick.length)]);
    moved = true;
  }
  return moved;
}

// Da un paso en cada nivel donde hay jugadores, el mapa no está bloqueado y no hay pelea. Devuelve los niveles que cambiaron.
// ecologia: los recuerdos de las bandadas (src/ecologia.js). presentes: quién está conectado; sin él, cuentan todos.
export async function wanderAll(sql, isRoamer, rnd, lore, { ecologia, presentes, batch, now = Date.now() } = {}) {
  ecologia?.paso();
  const rows = (await sql("SELECT place FROM maps m WHERE locked=0 AND EXISTS(SELECT 1 FROM json_each(m.tokens) t WHERE json_extract(t.value,'$.kind')='enemy') AND EXISTS(SELECT 1 FROM json_each(m.tokens) t WHERE json_extract(t.value,'$.kind')='player') AND NOT EXISTS(SELECT 1 FROM fights f WHERE f.place=m.place AND f.status IN ('combat','loot'))").all()).results;
  const changed = [];
  for (const { place } of rows) {
    const m = await readMap(sql, place);
    if (!m || m.locked || !m.tokens.some((t) => t.kind === "player")) continue;
    // Si todos los de este nivel se fueron y no hay un DM mirando, nada se mueve ni se escribe.
    if (presentes && !m.tokens.some((t) => t.kind === "player" && presentes.has(t.seat)) && ![...presentes].some((s) => s > 18)) continue;
    const capacidades=lore&&m.code==="0"?await cuposDe(sql,m,lore,ecologia?.cupos,now):new Map();
    const eco=ecologia&&m.code==="0"?await ecologia.abrir(sql,m,{now,presentes}):undefined;
    const movio=wander(m,isRoamer,rnd,capacidades,eco),recuerdos=eco?ecologia.guardar(sql,m,eco):[];
    if(!movio){if(recuerdos.length)await batch(recuerdos);continue;}
    try {
      // Un paso de las criaturas solo mueve fichas: no hace falta reescribir el plano entero (90 000 casillas por capa en el Lobby).
      const r = await sql("UPDATE maps SET tokens=?,rev=rev+1,updated=? WHERE place=? AND rev=?", JSON.stringify(m.tokens), Date.now(), m.place, m.rev).run();
      if (!r.meta.changes) fail("El mapa cambió. Vuelve a intentarlo.", 409);
      if (recuerdos.length) await batch(recuerdos);
      changed.push(place);
    } catch (error) {
      if (error.status !== 409) throw error; // alguien movió algo a la vez: lo intentan en el siguiente paso
    }
  }
  return changed;
}

// Cuántas Virutas atrae cada jugador del nivel. La ficha solo se vuelve a leer si cambió o al minuto: el Carisma
// también depende de estados que caducan y del catálogo.
async function cuposDe(sql, m, lore, guardados = new Map(), now) {
  const seats = m.tokens.filter((t) => t.kind === "player").map((t) => t.seat), out = new Map();
  if (!seats.length) return out;
  const revs = (await sql("SELECT player,max(rev) rev FROM character_events WHERE player IN (" + seats.map(() => "?").join(",") + ") GROUP BY player", ...seats).all()).results;
  for (const { player, rev } of revs) {
    let c = guardados.get(player);
    if (!c || c.rev !== rev || now - c.leido > 60e3 || now < c.leido) {
      const row = await sql("SELECT sheet FROM character_events WHERE player=? AND rev=?", player, rev).first();
      guardados.set(player, c = { rev, leido: now, n: cupo(upgradeSheet(JSON.parse(row.sheet), lore, 0), lore) });
    }
    out.set(player, c.n);
  }
  return out;
}

// Las fichas de jugador siguen a las fichas de personaje: quien está en este nivel aparece; quien se fue, desaparece.
async function syncPlayers(sql, m) {
  const rows = (await sql("SELECT player, sheet FROM character_events e WHERE rev=(SELECT max(rev) FROM character_events WHERE player=e.player) AND json_extract(sheet,'$.place')=?", m.place).all()).results;
  const here = new Map(rows.map((r) => [r.player, JSON.parse(r.sheet)]));
  let changed = false;
  const before = m.tokens.length;
  m.tokens = m.tokens.filter((t) => t.kind !== "player" || here.has(t.seat));
  if (m.tokens.length !== before) changed = true;
  const ref = m.tokens.find((t) => t.kind === "player") || m.spawn || { x: 1, y: Math.floor(m.rows / 2) };
  const anchor = { x: Math.min(Math.max(ref.x, 0), m.cols - 1), y: Math.min(Math.max(ref.y, 0), m.rows - 1) };
  for (const [seat, s] of here) {
    let t = m.tokens.find((x) => x.kind === "player" && x.seat === seat);
    const sab = s.stats?.SAB ?? 10;
    const name = s.name || "Explorador " + String(seat).padStart(2, "0"), img = s.img || "";
    if (!t) {
      t = { id: id(), kind: "player", seat, name, img, sab, ...freeCell(m, anchor) };
      m.tokens.push(t);
      if (m.vision) explorar(m, t.x, t.y);
      changed = true;
    } else if (t.name !== name || t.img !== img || t.sab !== sab) {
      const ajusta = t.sab !== sab;
      Object.assign(t, { name, img, sab });
      if (ajusta && m.vision) explorar(m,t.x,t.y);
      changed = true;
    }
  }
  // La criatura domesticada de cada quien (src/mascotas.js) está a su lado y en ningún otro nivel.
  const vistas = new Set(), n = m.tokens.length;
  m.tokens = m.tokens.filter((t) => !t.mascota || here.get(t.mascota)?.mascota && !vistas.has(t.mascota) && vistas.add(t.mascota));
  if (m.tokens.length !== n) changed = true;
  for (const [seat, { mascota }] of here) if (mascota && !vistas.has(seat)) {
    const dueno = m.tokens.find((t) => t.kind === "player" && t.seat === seat);
    m.tokens.push({ id: id(), kind: "ally", creature: mascota.creature, name: mascota.nombre, img: mascota.img, color: mascota.color, mascota: seat, sigue: seat, ...beside(m, dueno, dueno) });
    changed = true;
  }
  return changed;
}

// Casilla libre pegada a «t», a la que se llega a pie; la más cercana a donde estaba quien va a ocuparla.
function beside(m, t, from) {
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => ({ x: t.x + x, y: t.y + y }))
    .filter((c) => inside(m, c.x, c.y) && steps(m, t, c, { limit: 1 }) === 1 && !propAt(m, c.x, c.y).hole).sort((a, b) => dist(a, from) - dist(b, from));
  return near[0] || freeCell(m, t);
}
// Los personajes que acompañan están donde esté su jugador, y en ningún otro nivel (src/companeros.js los une y los separa).
async function syncCompanions(sql, m) {
  const all = (await sql("SELECT c.npc,c.player,c.hasta,n.name,n.img,n.updated FROM npc_companions c JOIN npcs n ON n.id=c.npc").all()).results;
  if (!all.length && !m.tokens.some((t) => t.sigue)) return false;
  const now = Date.now(), leader = (c) => m.tokens.find((t) => t.kind === "player" && t.seat === c.player);
  let changed = false;
  for (const c of all) if (c.hasta && c.hasta <= now && leader(c)) {
    // Se acabó el plazo: se queda donde está, pero nunca a media pelea.
    if (await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1", m.place).first()) continue;
    const t = m.tokens.find((k) => k.npc === c.npc);
    if (t?.sigue) delete t.sigue;
    // La fila se borra después de guardar el mapa (readMap): si el guardado choca con otro, el reintento
    // vuelve a encontrarla y el personaje no desaparece del mapa.
    (m.vencidos ||= []).push(c);
    changed = true;
    c.fin = true;
  }
  const by = new Map(all.filter((c) => !c.fin).map((c) => [c.npc, c])), seen = new Set(), before = m.tokens.length;
  m.tokens = m.tokens.filter((t) => {
    if (t.kind !== "npc") return true;
    const c = by.get(t.npc);
    if (c ? !leader(c) || seen.has(t.npc) : t.sigue) return false;
    seen.add(t.npc);
    return true;
  });
  if (m.tokens.length !== before) changed = true;
  for (const c of by.values()) {
    const lead = leader(c);
    if (!lead) continue;
    const t = m.tokens.find((k) => k.npc === c.npc);
    if (!t) m.tokens.push({ id: id(), kind: "npc", npc: c.npc, sigue: c.player, name: c.name, img: c.img ? "/npc/" + c.npc + "?v=" + c.updated : "", ...beside(m, lead, lead) });
    else if (t.sigue !== c.player) { t.sigue = c.player; delete t.hidden; }
    else continue;
    changed = true;
  }
  return changed;
}

// Las máquinas de gacha están en la Alianza, en el nivel 0: una por cada gacha abierto, alrededor del pabellón.
// El DM puede moverlas; se retiran solas cuando el gacha se cierra.
const MACHINE_LEVEL = "0";
const MACHINE_SPOTS = [[62, 7], [66, 6], [62, 9], [66, 9], [62, 11], [66, 11], [61, 6], [67, 6], [62, 13], [66, 13]];
async function syncMachines(sql, m) {
  if (m.code !== MACHINE_LEVEL) return false;
  const open = new Map((await openGachas(sql)).map((g) => [g.id, g.name]));
  const before = m.tokens.length;
  m.tokens = m.tokens.filter((t) => !t.gacha || open.has(t.gacha));
  let changed = m.tokens.length !== before;
  for (const [gacha, name] of open) {
    const t = m.tokens.find((x) => x.gacha === gacha);
    if (t) { if (t.name !== name) { t.name = name; changed = true; } continue; }
    const spots = esPlaza(m) ? MAQUINAS : m.cols===300 && m.rows===300 ? MACHINE_SPOTS.map(([x,y])=>[x+ORIGEN.x,y+ORIGEN.y]) : MACHINE_SPOTS;
    const spot = spots.find(([x, y]) => inside(m, x, y) && walkable(m, x, y) && !occupied(m, x, y));
    m.tokens.push({ id: id(), kind: "object", gacha, name, img: "", ...(spot ? { x: spot[0], y: spot[1] } : freeCell(m, m.spawn || undefined)) });
    changed = true;
  }
  return changed;
}
// Para usar un gacha hay que estar junto a su máquina.
export async function requireMachine(sql, { seat, place, gacha }) {
  const m = place ? await readMap(sql, place) : null;
  const me = m?.tokens.find((t) => t.kind === "player" && t.seat === seat), t = m?.tokens.find((x) => x.gacha === gacha && !x.hidden);
  if (!me || !t || dist(me, t) > 1) fail("Acércate a la máquina de ese gacha: están en la Alianza, en el nivel 0.", 403);
}

export async function readMap(sql, place) {
  if (!Number.isSafeInteger(place) || !(await sql("SELECT 1 FROM places WHERE id=?", place).first())) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const m = await load(sql, place);
    const players = await syncPlayers(sql, m), friends = await syncCompanions(sql, m), machines = await syncMachines(sql, m);
    if (!players && !friends && !machines && !m.fresh) return m;
    try {
      await save(sql, m);
      for (const c of m.vencidos || []) await sql("DELETE FROM npc_companions WHERE npc=? AND hasta=?", c.npc, c.hasta).run();
      return await load(sql, place);
    } catch (error) {
      if (error.status !== 409) throw error;
    }
  }
  return load(sql, place);
}

// Lo que recibe cada quien. Jugadores: solo fichas visibles en zonas reveladas; de los enemigos, nombre e imagen.
export function mapView(m, { dm, seat, types, knownNpcs = new Set(), modules, code, shapeKnown, tablon }) {
  // Un NPC que el jugador no conoce aparece sin nombre ni retrato.
  const rostro = (t) => (t.kind === "npc" && t.npc && !dm && !knownNpcs.has(t.npc) ? { ...t, name: "Desconocido", img: "" } : t);
  const tokens = m.tokens
    .filter((t) => dm || (!t.hidden && revealed(m, t.x, t.y)) || t.seat === seat)
    .map((t) => ({ id: t.id, kind: t.kind, seat: t.seat ?? null, name: t.name, img: t.img || "", x: t.x, y: t.y, radio: t.radio || undefined, danza:t.danza||undefined, animo:t.animo||undefined, hidden: dm ? !!t.hidden : undefined, creature: dm ? t.creature ?? null : undefined, mine: t.seat === seat, enEscena:t.seat!==seat&&t.enEscenaHasta>Date.now()||undefined, container: t.container && types?.has(t.container) ? { key: t.container, opened: !!t.opened, brokenUntil: t.brokenUntil || null } : null, npc: t.npc ?? undefined, sigue: t.sigue, mascota: t.mascota === seat || undefined, gacha: t.gacha ?? undefined, fell: t.fell || undefined, from: t.from && (dm || revealed(m, t.from.x, t.from.y)) ? t.from : undefined }))
    .map(rostro);
  // Mundo vivo (src/mundo/): lo que pasa ahora se pinta encima de esta vista. El mapa guardado no cambia.
  const capa = capaDe(m, { dm, seat }), encargos = capaExpediciones(m, { dm, seat, tablon });
  for (const t of [...(capa?.tokens || []), ...(encargos?.tokens || [])]) if (dm || revealed(m, t.x, t.y)) tokens.push(rostro({ ...t, seat: null, img: t.npc ? t.img : "", mine: false, container: null }));
  const pintado = capa?.suelo === undefined && capa?.plano === undefined && !capa?.claros.length ? m : { ...m, tiles: capa.suelo ?? m.tiles, props: capa.plano ?? m.props };
  if (!dm) for (const c of capa?.claros || []) reveal(pintado, c.x, c.y, CLARO, true);
  // El plano (niebla, suelos, objetos, rótulos y módulos) solo viaja cuando cambió, y entonces solo lo que cambió.
  // Los jugadores solo reciben la forma del nivel en lo que ya exploraron.
  const plan = planOf(pintado, dm, capa?.firma), labels = (m.labels || []).filter((l) => dm || revealed(m, l.x, l.y)), template = dm ? !!levelTemplate(code) : undefined;
  const mods = modules ? fnv(JSON.stringify(modules)) : "", base = m.place + ":" + m.cols + "x" + m.rows + ":" + (dm ? "d" : "j");
  const key = base + ":" + plan.hash + fnv(JSON.stringify(labels) + "|" + mods + "|" + template), old = SENT.get(shapeKnown);
  SENT.delete(key);
  SENT.set(key, { base, plan, mods });
  if (SENT.size > SENT_MAX) SENT.delete(SENT.keys().next().value);
  let body;
  if (shapeKnown === key) body = { shapeSame: true };
  else if (old?.base === base) body = { patch: { from: shapeKnown, ...Object.fromEntries(["fog", "tiles", "props"].map((k) => [k, diff(old.plan[k], plan[k], m.cols)])) }, labels, template, modules: old.mods === mods ? undefined : modules };
  else {
    const small = typeof shapeKnown === "string" && m.cols * m.rows >= PACK_FROM; // solo el cliente dice qué plano tiene
    body = { fog: plan.fog, tiles: plan.tiles, props: plan.props, labels, modules, template, defs: tileDefs() };
    if (small) Object.assign(body, { packed: true, fog: pack(plan.fog), tiles: pack(plan.tiles), props: pack(plan.props) });
  }
  // El jugador solo sabe si una puerta ya explorada se abre, no a dónde lleva.
  const doors = (m.doors || []).filter((d) => dm || (d.to && !d.locked && revealed(m, d.x, d.y))).map((d) => (dm ? d : { x: d.x, y: d.y })).concat((capa?.doors || []).filter((d) => revealed(m, d.x, d.y)));
  const me = !dm && m.vision && m.tokens.find(t=>t.kind==="player"&&t.seat===seat);
  const total = !!me && vistaTotal(m,me);
  return { sight:me && !total ? radioVision(m,me) : undefined, total:total || undefined, doors, place: m.place, cols: m.cols, rows: m.rows, shape: key, ...body, tokens, plano: dm ? plan.huella : undefined, spawn: dm ? m.spawn || undefined : undefined, locked: !!m.locked, vision: !!m.vision, rev: m.rev, move: MOVE, cine: cineOf(m.place) || encargos?.cine || capa?.cine, mundo: capa?.mundo, expediciones: encargos?.datos };
}

export async function mapAction(sql, ctx) {
  if (ctx.b.op === "module" || ctx.b.op === "moduleDelete") return moduleAction(sql, ctx);
  // Con el movimiento por teclado llegan muchas jugadas seguidas: si otro cambió el mapa a la vez, se reintenta.
  for (let attempt = 0; ; attempt++) {
    try { return await mapActionOnce(sql, ctx); } catch (error) { if (error.status !== 409 || attempt >= 4) throw error; }
  }
}
// Revisa un plano que viene de fuera. Solo pasa lo conocido y dentro del mapa.
function cleanPlan(p, types) {
  if (!p || typeof p !== "object" || !Number.isInteger(p.cols) || !Number.isInteger(p.rows) || p.cols < 6 || p.rows < 4 || p.cols > MAX_COLS || p.rows > MAX_ROWS) fail("El mapa tiene que medir de 6×4 a " + MAX_COLS + "×" + MAX_ROWS + " casillas.");
  for (const k of ["tiles", "props"]) if (typeof p[k] !== "string" || p[k].length !== p.cols * p.rows || !validLayer(k, p[k])) fail("El plano del mapa no es válido.");
  const list = (v, max, what) => { const l = (Array.isArray(v) ? v : []).filter((o) => o && inside(p, o.x, o.y)); if (l.length > max) fail("El mapa tiene demasiados " + what + " (máximo " + max + ")."); return l; };
  const text = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return {
    cols: p.cols, rows: p.rows, tiles: p.tiles, props: p.props,
    labels: list(p.labels, MAX_LABELS, "rótulos").map((l) => ({ x: l.x, y: l.y, text: text(l.text, 60) })).filter((l) => l.text),
    doors: list(p.doors, 200, "destinos de puerta").map((d) => ({ x: d.x, y: d.y, code: text(d.code, 40), locked: !!d.locked })),
    tokens: list(p.tokens, 200, "personajes y contenedores").map((t) => ({ x: t.x, y: t.y, npc: text(t.npc, 80) || undefined, container: types?.has(t.container) ? t.container : undefined, name: types?.get(t.container)?.name })).filter((t) => t.npc || t.container),
    spawn: p.spawn && inside(p, p.spawn.x, p.spawn.y) ? { x: p.spawn.x, y: p.spawn.y } : null
  };
}
// Cambia el nivel entero por un plano: lo cubre de niebla y deja a cada ficha en una casilla libre.
async function usePlan(sql, m, t) {
  const blank = (s) => (/^\.*$/.test(s) ? "" : s);
  Object.assign(m, { cols: t.cols, rows: t.rows, tiles: blank(t.tiles), props: blank(t.props), labels: t.labels || [], rawDoors: "", rawSpawn: t.spawn ? JSON.stringify(t.spawn) : "", fog: "0".repeat(t.cols * t.rows) });
  for (const tk of m.tokens) if (!inside(m, tk.x, tk.y) || !walkable(m, tk.x, tk.y)) { const near = { x: Math.min(Math.max(tk.x, 0), t.cols - 1), y: Math.min(Math.max(tk.y, 0), t.rows - 1) }; tk.x = tk.y = -9; Object.assign(tk, freeCell(m, near)); }
  await templateTokens(sql, m, t);
  if (m.vision) for (const tk of m.tokens) if (tk.kind === "player") explorar(m, tk.x, tk.y);
}
// Una casilla cualquiera del mismo nivel, lejos de donde está. Si no hay ninguna, nada.
function alAzar(m, t) {
  const valido = ({x,y}) => dist(t,{x,y}) > MOVE && walkable(m,x,y) && !propAt(m,x,y).hole && !occupied(m,x,y,t.id);
  for(let i=0;i<32;i++){
    const p={x:crypto.randomInt(m.cols),y:crypto.randomInt(m.rows)};
    if(valido(p)) return p;
  }
  // Muestreo uniforme sin reservar un objeto por casilla en planos casi llenos.
  let n=0,destino;
  for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++)if(valido({x,y}) && crypto.randomInt(++n)===0) destino={x,y};
  return destino;
}
// Deja a un jugador en otro punto de su nivel, con quienes lo acompañan. «campamento» es la clínica de la Alianza, donde la
// hay. Si no, una casilla al azar.
export async function reubicar(sql, { place, seat, destino }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const m = await readMap(sql, place), t = m?.tokens.find((k) => k.kind === "player" && k.seat === seat);
    const a = t && (destino === "campamento" && esPlaza(m) ? freeCell(m, CLINICA) : alAzar(m, t));
    if (!a) return;
    const friends = m.tokens.filter((k) => k.sigue === seat);
    for (const k of friends) k.x = k.y = -99;
    delete t.from; // los clientes lo ponen en su sitio sin la animación de caer por un agujero
    Object.assign(t, a, { fell: Date.now() });
    for (const k of friends) Object.assign(k, beside(m, t, t));
    if (m.vision) explorar(m, t.x, t.y);
    try { return await save(sql, m); } catch (error) { if (error.status !== 409) throw error; }
  }
}
// Lleva una ficha a una casilla con todas sus consecuencias. Devuelve si cayó por un agujero.
function walkTo(m, t, to, dm, single) {
  if (!inside(m, to.x, to.y)) fail("Esa casilla está fuera del mapa.");
  // Quienes lo acompañan se apartan para dejarlo pasar y luego se ponen a su lado.
  const friends = t.kind === "player" ? m.tokens.filter((k) => k.sigue === t.seat).map((k) => ({ k, from: { x: k.x, y: k.y } })) : [];
  for (const { k } of friends) k.x = k.y = -99;
  try {
    if (t.radio && !cabe(m,to.x,to.y,t.radio,t.id)) fail("No cabe la criatura.");
    if (occupied(m, to.x, to.y, t.id)) fail("Esa casilla está ocupada.");
    if (!dm) {
      if (!revealed(m, to.x, to.y)) fail("No puedes entrar a una zona sin explorar.");
      if (dist(t, to) > MOVE) fail("Solo puedes avanzar " + MOVE + " casillas por movimiento.");
      if (!walkable(m, to.x, to.y)) fail("Ahí no se puede pasar.");
      const limit = single ? 1 : MOVE;
      if (steps(m, t, to, { limit, except: t.id, fogged: true }) > limit) fail("No hay camino hasta ahí (las paredes no se atraviesan).");
    }
  } catch (error) {
    for (const { k, from } of friends) Object.assign(k, from);
    throw error;
  }
  t.x = to.x;
  t.y = to.y;
  let fell = false;
  // Agujero de desplazamiento: quien cae aparece en otra casilla al azar del mismo nivel (sin daño).
  if (t.kind === "player" && propAt(m, t.x, t.y).hole) {
    const destino=alAzar(m,t);
    if(destino){t.from={x:t.x,y:t.y};Object.assign(t,destino);t.fell=Date.now();fell=true;}
  }
  if (t.kind === "player" && m.vision) explorar(m, t.x, t.y);
  for (const { k, from } of friends) Object.assign(k, dist(from, t) === 1 && steps(m, t, from, { limit: 1 }) === 1 ? from : beside(m, t, from));
  return fell;
}
async function mapActionOnce(sql, { seat, dm, b, lore, types }) {
  const m = await readMap(sql, b.place);
  if (!m) fail("Ese nivel no existe.", 404);
  if (!dm) {
    const me = await sql("SELECT json_extract(sheet,'$.place') place, json_extract(sheet,'$.dead') caido FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", seat).first();
    if (me?.place !== m.place) fail("No estás en ese nivel.", 403);
    if (b.op === "move" && me.caido) fail(CAIDO);
  }
  const token = (tid) => m.tokens.find((t) => t.id === tid) || fail("Esa ficha ya no está en el mapa.", 404);
  switch (b.op) {
    case "move": {
      const t = token(b.token);
      if (!dm) {
        if (t.seat !== seat) fail("Solo puedes mover tu propia ficha.", 403);
        if (m.locked) fail("El DM bloqueó el mapa por ahora.");
        if (await sql("SELECT 1 FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status='combat' AND json_extract(s.value,'$.seat')=? AND coalesce(json_extract(s.value,'$.fled'),0)=0", seat).first()) fail("Estás en una pelea: muévete en tu turno.");
      }
      // Andando con el teclado pueden llegar varias casillas juntas. Cada una se valida; si una falla, se queda en la anterior.
      const path = b.path === undefined ? [[b.x, b.y]] : b.path;
      if (!Array.isArray(path) || !path.length || path.length > MOVE || !path.every((c) => Array.isArray(c) && c.length === 2)) fail("Camino inválido.");
      for (const [i, [x, y]] of path.entries()) {
        try {
          if (b.path && (!inside(m, x, y) || dist(t, { x, y }) !== 1)) fail("El camino tiene que ir de casilla en casilla.");
          if (walkTo(m, t, { x, y }, dm, b.path || b.walk)) break;
        } catch (error) {
          if (!i || !error.status) throw error;
          break;
        }
      }
      break;
    }
    case "fog": {
      if (!dm) fail("Solo el DM controla la niebla.", 403);
      if (b.all) m.fog = (b.reveal ? "1" : "0").repeat(m.cols * m.rows);
      else {
        if (!Array.isArray(b.cells) || b.cells.length > m.cols * m.rows || !b.cells.every((i) => Number.isInteger(i) && i >= 0 && i < m.cols * m.rows)) fail("Casillas inválidas.");
        const f = m.fog.split("");
        for (const i of b.cells) f[i] = b.reveal ? "1" : "0";
        m.fog = f.join("");
      }
      break;
    }
    case "add": {
      if (!dm) fail("Solo el DM coloca fichas.", 403);
      if (m.tokens.length >= MAX_TOKENS) fail("Hay demasiadas fichas en el mapa.");
      if (!inside(m, b.x, b.y) || occupied(m, b.x, b.y)) fail("Elige una casilla libre.");
      if (!walkable(m, b.x, b.y)) fail("Ahí hay una pared u objeto que no deja pasar.");
      if (b.tokenKind === "enemy") {
        const cr = lore.creatures.get(b.creature) || fail("Esa criatura no está en el bestiario.");
        if (!roams(cr)) fail("Por ahora solo las Virutas andan por el mapa. " + cr.nombre + " queda para pruebas de combate: créala desde Peleas.");
        const radio = radioDe(cr);
        if (radio && !cabe(m,b.x,b.y,radio)) fail("Necesitas un espacio libre de " + (2*radio+1) + " × " + (2*radio+1) + ".");
        const n = m.tokens.filter((t) => t.creature === cr.id).length;
        const cinco=esPlaza(m)&&!b.hidden;
        const grupo=cinco?id():undefined;
        const celdas=[{x:b.x,y:b.y}];
        if(cinco){
          if(m.tokens.length+5>MAX_TOKENS)fail("No caben cinco Virutas más en el mapa.");
          if(isDoor(m,b.x,b.y)||propAt(m,b.x,b.y).hole)fail("Elige un suelo sin puertas ni agujeros.");
          for(const origen of celdas){
            for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
              const x=origen.x+dx,y=origen.y+dy;
              if(celdas.length>=5||!inside(m,x,y)||!walkable(m,x,y)||isDoor(m,x,y)||propAt(m,x,y).hole||occupied(m,x,y)||celdas.some(p=>p.x===x&&p.y===y))continue;
              celdas.push({x,y});
            }
          }
          if(celdas.length!==5)fail("Necesitas cinco casillas conectadas para la bandada.");
        }
        celdas.forEach((celda,i)=>m.tokens.push({ id:id(),kind:"enemy",radio,creature:cr.id,bandada:grupo,
          name:cr.nombre+(n+i?" "+(n+i+1):""),img:cr.img||"",...celda,hidden:!!b.hidden }));
      } else if (b.tokenKind === "container") {
        const type = types?.get(b.container) || fail("Ese contenedor no existe.");
        m.tokens.push({ id: id(), kind: "object", container: type.key, name: type.name, img: "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else if (b.tokenKind === "npc") {
        if (!Number.isInteger(b.npc)) fail("Elige un personaje.");
        const n = (await sql("SELECT id,name,img,updated FROM npcs WHERE id=?", b.npc).first()) || fail("Ese personaje no existe.", 404);
        if (m.tokens.some((t) => t.kind === "npc" && t.npc === n.id)) fail(n.name + " ya está en este mapa.");
        m.tokens.push({ id: id(), kind: "npc", npc: n.id, name: n.name, img: n.img ? "/npc/" + n.id + "?v=" + n.updated : "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else if (b.tokenKind === "object") {
        const name = String(b.name || "").trim().slice(0, 40) || fail("Ponle nombre al objeto.");
        m.tokens.push({ id: id(), kind: "object", name, img: "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else fail("Tipo de ficha inválido.");
      break;
    }
    case "remove": {
      if (!dm) fail("Solo el DM retira fichas.", 403);
      const t = token(b.token);
      if (t.kind === "player") fail("Las fichas de jugador se quitan moviendo al jugador a otro nivel.");
      if (t.gacha) fail("Esa máquina se retira cerrando su gacha.");
      if (await sql("SELECT 1 FROM fights f, json_each(f.state,'$.fighters') s WHERE f.status='combat' AND f.place=? AND json_extract(s.value,'$.token')=?", m.place, t.id).first()) fail(t.name + " está peleando: termina o cancela la pelea antes de quitarlo.");
      m.tokens = m.tokens.filter((x) => x !== t);
      break;
    }
    case "hide": {
      if (!dm) fail("Solo el DM oculta fichas.", 403);
      const t = token(b.token);
      if (t.kind === "player") fail("Los jugadores no se ocultan.");
      t.hidden = !!b.hidden;
      break;
    }
    // Construcción: casillas sueltas (pincel, rectángulo, módulos) o el nivel completo (generador).
    case "agujero": {
      if(!dm)fail("Solo el DM crea agujeros.",403);
      if(!inside(m,b.x,b.y))fail("Elige una casilla del mapa.");
      if(await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1",m.place).first())fail("Termina la pelea y el reparto antes de modificar el terreno.");
      const props=[...layer(m,"props")];
      const celdas=trazarAgujero({...m,props,tiles:layer(m,"tiles")},b.y*m.cols+b.x,n=>crypto.randomInt(n));
      if(!celdas.length)fail("Elige suelo libre o un agujero aislado, lejos de pasos obligados.");
      for(const i of celdas)props[i]="6";
      m.props=props.join("");
      break;
    }
    case "paint": {
      if (!dm) fail("Solo el DM construye el nivel.", 403);
      const n = m.cols * m.rows;
      for (const name of ["tiles", "props"]) {
        const edits = b[name];
        if (edits === undefined) continue;
        if (!Array.isArray(edits) || edits.length > n) fail("Casillas inválidas.");
        const cells = layer(m, name).split("");
        for (const e of edits) {
          if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < 0 || e[0] >= n || typeof e[1] !== "string" || e[1].length !== 1 || !validLayer(name, e[1])) fail("Pieza inválida.");
          cells[e[0]] = e[1];
        }
        m[name] = cells.join("");
      }
      break;
    }
    case "layout": {
      if (!dm) fail("Solo el DM construye el nivel.", 403);
      for (const name of ["tiles", "props"]) {
        const v = b[name];
        if (typeof v !== "string" || (v !== "" && v.length !== m.cols * m.rows) || !validLayer(name, v)) fail("El plano del nivel no es válido.");
        m[name] = /^\.*$/.test(v) ? "" : v;
      }
      if (b.fog === "hide") m.fog = "0".repeat(m.cols * m.rows);
      // Las fichas que quedaron dentro de una pared se mueven a la casilla libre más cercana.
      for (const t of m.tokens) if (!walkable(m, t.x, t.y)) { const near = { x: t.x, y: t.y }; t.x = t.y = -9; Object.assign(t, freeCell(m, near)); }
      if (m.vision) for (const t of m.tokens) if (t.kind === "player") explorar(m, t.x, t.y);
      break;
    }
    // Rótulos de zona («Recepción», «Archivos»…): se ven en el suelo cuando la casilla está explorada.
    case "label": {
      if (!dm) fail("Solo el DM pone rótulos.", 403);
      if (!inside(m, b.x, b.y)) fail("Esa casilla está fuera del mapa.");
      const text = String(b.text ?? "").trim().slice(0, 40);
      m.labels = (m.labels || []).filter((l) => l.x !== b.x || l.y !== b.y);
      if (text) {
        if (m.labels.length >= MAX_LABELS) fail("Hay demasiados rótulos en este mapa.");
        m.labels.push({ x: b.x, y: b.y, text });
      }
      break;
    }
    // Destino de una puerta. Sin destino, o con llave, el jugador solo puede pedirle al DM que la resuelva.
    case "door": {
      if (!dm) fail("Solo el DM configura las puertas.", 403);
      if (!inside(m, b.x, b.y) || !isDoor(m, b.x, b.y)) fail("Ahí no hay una puerta.");
      if (b.to !== null && (!Number.isSafeInteger(b.to) || !(await sql("SELECT 1 FROM places WHERE id=?", b.to).first()))) fail("Ese nivel no existe.", 404);
      if (b.to === m.place) fail("La puerta tiene que llevar a otro nivel.");
      m.doors = [...m.doors.filter((d) => d.x !== b.x || d.y !== b.y), { x: b.x, y: b.y, to: b.to, locked: !!b.locked }];
      m.rawDoors = JSON.stringify(m.doors);
      break;
    }
    case "campamento": {
      if(!dm)fail("Solo el DM remodela el campamento.",403);
      if(b.plano?b.plano!==huellaPlano(m):m.rev!==b.rev)fail("El mapa cambió. Revisa el plano y vuelve a intentarlo.");
      if(await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1",m.place).first())fail("Termina la pelea y el reparto antes de remodelar.");
      if(m.tokens.some(t=>t.radio && t.x>=100-t.radio && t.x<200+t.radio && t.y>=100-t.radio && t.y<200+t.radio))fail("Retira las criaturas grandes del sector central antes de remodelar.");
      Object.assign(m,campamento(m));
      poblar(m,[...lore.creatures.values()].find(roams),id);
      m.rawDoors=JSON.stringify(m.doors);
      m.rawSpawn=JSON.stringify(m.spawn);
      if(m.vision)for(const t of m.tokens)if(t.kind==="player")explorar(m,t.x,t.y);
      break;
    }
    case "sectores": {
      if (!dm) fail("Solo el DM amplía el Lobby.",403);
      if (b.plano ? b.plano!==huellaPlano(m) : m.rev!==b.rev) fail("El mapa cambió. Repite la vista previa.");
      if (await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1",m.place).first()) fail("Termina la pelea y el reparto antes de ampliar.");
      Object.assign(m,expandirLobby(m,b.seed));
      m.rawDoors=JSON.stringify(m.doors);
      m.rawSpawn=m.spawn?JSON.stringify(m.spawn):"";
      if(m.vision)for(const t of m.tokens)if(t.kind==="player") explorar(m,t.x,t.y);
      break;
    }
    case "template": {
      if (!dm) fail("Solo el DM carga el plano oficial.", 403);
      const code = (await sql("SELECT code FROM places WHERE id=?", m.place).first())?.code;
      const t = levelTemplate(code) || fail("Este nivel no tiene plano oficial.", 404);
      if(code==="0" && m.cols===300 && m.rows===300){
        if (await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1",m.place).first()) fail("Termina la pelea antes de restaurar.");
        const plan=campamento(expandirLobby(t));
        // El plano original puede haber dejado cajas en otras coordenadas.
        // Conservar las que ya están en la mesa, incluso si están abiertas.
        const previas=m.tokens.filter(t=>t.container && t.x>=100&&t.x<200&&t.y>=100&&t.y<200);
        plan.tokens=plan.tokens.filter(t=>{
          if(!t.container)return true;
          const i=previas.findIndex(o=>o.container===t.container);
          if(i<0)return true;
          previas.splice(i,1);return false;
        });
        await usePlan(sql,m,plan);
        m.spawn=plan.spawn;
        Object.assign(m,campamento({...m,doors:await doorsOf(sql,plan,null)}));
        m.rawDoors=JSON.stringify(m.doors);
        poblar(m,[...lore.creatures.values()].find(roams),id);
        if(m.vision)for(const t of m.tokens)if(t.kind==="player")explorar(m,t.x,t.y);
      } else await usePlan(sql, m, { ...t, spawn: null });
      break;
    }
    // Un mapa hecho en Tiled y convertido por public/tiled.js. Tiene la misma forma que un plano oficial.
    case "import": {
      if (!dm) fail("Solo el DM importa mapas.", 403);
      if (await sql("SELECT 1 FROM fights WHERE place=? AND status IN ('combat','loot') LIMIT 1", m.place).first()) fail("Hay una pelea en este nivel: termínala antes de cambiar el mapa.");
      const t = cleanPlan(b.plan, types), codes = new Map((await sql("SELECT id,code FROM places ORDER BY id DESC").all()).results.map((p) => [String(p.code), p.id]));
      await usePlan(sql, m, t);
      m.rawDoors = JSON.stringify(t.doors.map((d) => ({ x: d.x, y: d.y, to: codes.get(d.code) === m.place ? null : codes.get(d.code) ?? null, locked: d.locked })));
      break;
    }
    case "cine": {
      if (!dm) fail("Solo el DM lanza cinemáticas.", 403);
      const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
      const titulo = text(b.titulo, 60);
      if (!CINE_TYPES.includes(b.tipo)) fail("Ese tipo de cinemática no existe.");
      if (!titulo) fail("La cinemática necesita un título.");
      // Guardar el mapa sube su revisión, y con eso llega a todos al momento.
      CINES.set(m.place, { id: id(), tipo: b.tipo, titulo, texto: text(b.texto, 240), at: Date.now() });
      break;
    }
    case "settings": {
      if (!dm) fail("Solo el DM configura el mapa.", 403);
      if (b.locked !== undefined) m.locked = b.locked ? 1 : 0;
      if (b.vision !== undefined) m.vision = b.vision ? 1 : 0;
      if (b.cols !== undefined || b.rows !== undefined) {
        const cols = b.cols ?? m.cols, rows = b.rows ?? m.rows;
        if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 6 || rows < 4 || cols > MAX_COLS || rows > MAX_ROWS) fail("La cuadrícula va de 6×4 a " + MAX_COLS + "×" + MAX_ROWS + ".");
        const f = [];
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) f.push(x < m.cols && y < m.rows ? m.fog[y * m.cols + x] : "0");
        m.fog = f.join("");
        m.tiles = resizeLayer(m.tiles, m.cols, m.rows, cols, rows);
        m.props = resizeLayer(m.props, m.cols, m.rows, cols, rows);
        m.labels = (m.labels || []).filter((l) => l.x < cols && l.y < rows);
        m.cols = cols;
        m.rows = rows;
        for (const t of m.tokens) if (!inside(m, t.x, t.y)) Object.assign(t, freeCell(m, { x: Math.min(t.x, cols - 1), y: Math.min(t.y, rows - 1) }));
        // Un punto de llegada que quedó fuera haría fallar la entrada al nivel: se olvida y se busca casilla libre.
        if (m.spawn && !inside(m, m.spawn.x, m.spawn.y)) { m.spawn = null; m.rawSpawn = ""; }
      }
      break;
    }
    default:
      fail("Acción de mapa desconocida.");
  }
  if (m.tokens.some(t => t.radio && !cabe(m,t.x,t.y,t.radio,t.id))) fail("El cambio invade el espacio de un jefe o semijefe.");
  await save(sql, m);
  return m;
}

// Cruzar una puerta abierta: el jugador pasa solo al otro nivel. Aparece junto a la puerta de vuelta, si la hay.
// Si es una del mundo vivo devuelve su suceso. Esas solo llevan a donde el nivel ya tiene una puerta abierta.
export async function crossDoor(sql, { seat, b, email, readSheet, writeSheet }) {
  const m = await readMap(sql, b.place);
  const me = m?.tokens.find((t) => t.kind === "player" && t.seat === seat) || fail("No estás en ese nivel.", 403);
  const rara = puertaDe(m, seat, b), door = m.doors.find((d) => d.x === b.x && d.y === b.y && d.to && !d.locked) || (rara && destinosDe(m).includes(rara.to) ? rara : null);
  if (dist(me, b) > 1 || !revealed(m, b.x, b.y)) fail("Acércate primero a la puerta.");
  if (!door) fail("La puerta no se abre.", 409);
  if (m.locked) fail("El DM bloqueó el mapa por ahora.");
  const name = async (p) => { const r = await sql("SELECT code,name FROM places WHERE id=?", p).first(); return r && "Nivel " + r.code + " " + r.name; };
  const target = (await name(door.to)) || fail("La puerta no lleva a ninguna parte.", 409);
  const { rev, sheet } = await readSheet(sql, seat);
  if (sheet.place !== m.place) fail("Tu ubicación cambió.", 409);
  if (sheet.dead) fail(CAIDO);
  sheet.place = door.to;
  if (!(await writeSheet(sql, { p: seat, rev, sheet, message: "Cruzó una puerta · " + (await name(m.place)) + " → " + target, seat, email, dm: false }))) fail("La ficha cambió. Vuelve a intentarlo.", 409);
  for (let attempt = 0; attempt < 5; attempt++) {
    const d = await readMap(sql, door.to), t = d.tokens.find((x) => x.kind === "player" && x.seat === seat), back = d.doors.find((x) => x.to === m.place);
    if (!t || !back) return door.suceso;
    t.x = t.y = -9;
    const side = [[0, 1], [-1, 0], [1, 0], [0, -1]].map(([x, y]) => ({ x: back.x + x, y: back.y + y })).find((c) => inside(d, c.x, c.y) && walkable(d, c.x, c.y) && !occupied(d, c.x, c.y));
    const friends = d.tokens.filter((k) => k.sigue === seat);
    for (const k of friends) k.x = k.y = -99;
    Object.assign(t, side || freeCell(d, back));
    for (const k of friends) Object.assign(k, beside(d, t, t));
    if (d.vision) explorar(d, t.x, t.y);
    try { await save(sql, d); break; } catch (error) { if (error.status !== 409) throw error; }
  }
  return door.suceso;
}

// Una interacción inicia el turno habitual. Solo el DM puede resolverla o trasladar al personaje.
export function describeInteraction(map, target) {
  const me = map?.tokens.find(t => t.mine);
  if (!me || target?.place !== map.place) fail("Tu ubicación cambió.", 409);
  const { x, y } = target;
  if (!inside(map, x, y) || !revealed(map, x, y) || dist(me, { x, y }) > 1) fail("Acércate primero.");
  if (target.token) {
    const t = map.tokens.find(t => t.id === target.token && t.x === x && t.y === y);
    if (!t || t.container || t.gacha || !["npc", "object"].includes(t.kind)) fail("Ese encuentro ya no está disponible.", 409);
    return t.kind === "npc" ? "Intento hablar con " + (t.name === "Desconocido" ? "la figura desconocida" : t.name) + "." : "Examino " + t.name + ".";
  }
  const i = y * map.cols + x;
  if (!["d", "e"].includes(map.tiles[i]) && map.props[i] !== "J") fail("Aquí no hay una puerta.");
  return "Inspecciono la puerta en (" + (x + 1) + ", " + (y + 1) + ") e intento cruzarla.";
}

// Para empezar una pelea desde el mapa: los jugadores del grupo que están en el nivel y los enemigos elegidos
// (sin elegir, los que estén a la vista y cerca del grupo). Todos pelean desde donde están.
const NEARBY = 20;
export async function fightFromMap(sql, { b, group }) {
  const m = await readMap(sql, b.place);
  if (!m) fail("Ese nivel no existe.", 404);
  const chosen = new Set(Array.isArray(b.tokens) ? b.tokens : []);
  const party = m.tokens.filter((t) => t.kind === "player" && group.includes(t.seat));
  if (!party.length) fail("No hay jugadores de tu grupo en este nivel.");
  let enemies = m.tokens.filter((t) => t.kind === "enemy" && t.creature != null && (chosen.size ? chosen.has(t.id) : !t.hidden));
  if (!chosen.size) { const near = enemies.filter((t) => party.some((p) => separacion(p, t) <= NEARBY)); if (near.length) enemies = near; }
  if (!enemies.length) fail("Elige al menos un enemigo del mapa.");
  const players = party.map((t) => t.seat);
  return { op: "create", name: String(b.name || "").trim() || "Pelea en el mapa", mode: b.mode === "declarada" ? "declarada" : "tactica", place: m.place, players, tokens: enemies.map((t) => t.id), auto: !!b.auto };
}


// ---------- módulos guardados por los DM (piezas de nivel reutilizables, compartidas entre DM) ----------
export async function listModules(sql) {
  return (await sql("SELECT id,name,w,h,tiles,props,by FROM map_modules ORDER BY name COLLATE NOCASE").all()).results;
}
async function moduleAction(sql, { seat, dm, b }) {
  if (!dm) fail("Solo los DM guardan módulos.", 403);
  if (b.op === "moduleDelete") {
    if (!Number.isInteger(b.id)) fail("Módulo inválido.");
    await sql("DELETE FROM map_modules WHERE id=?", b.id).run();
    return null;
  }
  const name = String(b.name || "").trim().slice(0, 40) || fail("Ponle nombre al módulo.");
  const w = b.w, h = b.h;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 30 || h > 30) fail("Un módulo mide de 1×1 a 30×30.");
  for (const k of ["tiles", "props"]) if (typeof b[k] !== "string" || b[k].length !== w * h || !/^[^\s]*$/.test(b[k]) || !validLayer(k, b[k].replaceAll(" ", "."))) fail("El módulo no es válido.");
  if ((await sql("SELECT count(*) n FROM map_modules").first()).n >= 200) fail("Ya hay 200 módulos guardados; borra alguno.");
  await sql("INSERT INTO map_modules(name,w,h,tiles,props,by,updated) VALUES (?,?,?,?,?,?,?)", name, w, h, b.tiles, b.props, seat, Date.now()).run();
  return null;
}

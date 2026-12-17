// Jugadores automáticos, uno por cada raza del catálogo, que pelean solos para encontrar fallos: npm run razas
// Juegan por las mismas rutas que una persona (src/combat.js): ven solo lo que vería su jugador, se mueven, usan todas sus
// habilidades, esquivan y terminan. Después de cada jugada se revisa que la pelea siga teniendo sentido.
//   npm run razas -- --raza "Neko’s" --rondas 12 --veces 3 --detalle
// No toca la partida: usa una base de datos en memoria.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { AMBIENTES, engine, fightAdmin, fightsFor } from "../src/combat.js";
import { battlefield } from "../src/battlefield.js";
import { loadMap } from "../src/maps.js";
import { codeOf, racialesDe } from "../src/raciales.js";
import { fichaDePrueba } from "../src/dev.js";
import { loadLore, newSheet, norm, upgradeSheet } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (p) => fs.readFileSync(path.join(root, p), "utf8");
export const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(leer("src/catalog.json")));
export const RAZAS = [...lore.races.values()].map((r) => r.name);
const DM = 19, GRUPO = [1, 2, 3, 4, 5, 6], azar = (l) => l[Math.floor(Math.random() * l.length)];

const ficha = (raza, nivel) => fichaDePrueba(raza, nivel, lore);

// Números rotos en cualquier rincón del estado: NaN e infinitos se pierden al guardar en JSON.
function rotos(v, donde = "", out = []) {
  if (typeof v === "number" && !Number.isFinite(v)) out.push(donde);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) rotos(x, donde + "." + k, out);
  return out;
}

export function mesa() {
  const DB = openDatabase(":memory:", leer("db/schema.sql")), sql = (q, ...a) => DB.prepare(q).bind(...a);
  const fallos = new Map(), avisos = new Map(), usadas = new Map();
  const suma = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const readSheet = async (_, p) => { const r = await sql("SELECT rev,sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", p).first(); return { rev: r?.rev || 0, sheet: upgradeSheet(r ? JSON.parse(r.sheet) : newSheet(), lore) }; };
  const writeSheet = async (_, { p, rev, sheet, message }) => {
    for (const k of rotos(sheet)) suma(fallos, "Ficha con número roto en " + k);
    return !!(await sql("INSERT OR IGNORE INTO character_events(player,rev,sheet,message,actor,created) VALUES(?,?,?,?,?,?)", p, rev + 1, JSON.stringify(sheet), message, DM, Date.now()).run()).meta.changes;
  };

  async function pelea({ equipos, criaturas = [], nivel = 5, nivelCriaturas = nivel, mode = "tactica", rondas = 12, fichas = {} }) {
    const [A, B = []] = equipos, nombres = [...A, ...B], quien = nombres.join(" + ") + (B.length ? " (" + A.join("+") + " contra " + B.join("+") + ")" : "");
    const anota = (m, texto) => suma(m, "[" + quien + " · " + (mode === "tactica" ? "táctico" : "declarado") + "] " + texto);
    const place = (await sql("INSERT INTO places(code,name,updated) VALUES('prueba','Sala de pruebas',1)").run()).meta.last_row_id;
    // El mapa normal de 24 × 14 no admite tres jefes de 9 × 9.
    if (criaturas.some(c => /boss/i.test(lore.creatures.get(c.id)?.tipo)))
      await sql("INSERT INTO maps(place,cols,rows,fog,tokens,updated) VALUES(?,36,24,?,'[]',1)",place,"1".repeat(36*24)).run();
    for (let i = 0; i < nombres.length; i++) {
      const { rev } = await readSheet(sql, i + 1), sheet = fichas[nombres[i]] || ficha(nombres[i], nivel);
      sheet.place = place;
      await writeSheet(sql, { p: i + 1, rev, sheet, message: "prueba" });
    }
    const pide = async (seat, b) => {
      let r;
      try { r = await fightAdmin(sql, { seat, dm: seat > 18, group: GRUPO, email: "", b, lore, readSheet, writeSheet }); }
      catch (error) { anota(fallos, "Error del programa al hacer «" + b.op + "»: " + error.message + " · " + String(error.stack).split("\n")[1]?.trim().replace(/file:.*\/(?=src)/, "")); return { grave: true }; }
      return r ? { error: (await r.json()).error, status: r.status } : {};
    };
    const de = (n) => Array.from({ length: n }, (_, i) => i + 1);
    const made = await pide(DM, { op: "create", name: quien, mode, place, auto: true, players: de(A.length), rivals: de(B.length).map((i) => i + A.length), enemies: criaturas.map((c) => ({ creature: c.id, n: c.n || 1, nivel: nivelCriaturas })), ambiente: [azar(AMBIENTES)] });
    if (made.error) return anota(fallos, "No se pudo empezar: " + made.error);
    if (made.grave) return;
    const { id } = await sql("SELECT max(id) id FROM fights").first();
    const ver = async (seat) => (await fightsFor(sql, { seat, dm: seat > 18, lore })).find((f) => f.id === id);
    const cruda = async () => { const r = await sql("SELECT * FROM fights WHERE id=?", id).first(); return { ...r, state: JSON.parse(r.state) }; };
    let visto = 0;
    const revisa = async () => {
      const f = await cruda(), v = await ver(DM);
      for (const k of rotos(v)) anota(fallos, "Número roto a la vista en " + k.replace(/\.\d+/g, ""));
      const eng = engine({ ...f, state: structuredClone(f.state) }, lore, battlefield(await loadMap(sql, f.place), f.state));
      for (const x of f.state.fighters) {
        for (const k of ["pv", "pma", "pe", "pa", "pm"]) if (typeof x.e.cur[k] !== "number") anota(fallos, x.e.name + ": " + k + " vale " + x.e.cur[k]);
        const tope = !f.state.zones.length && eng.D(x.e); // una zona cambia el máximo al pisarla, pero cuenta desde la ronda siguiente
        for (const k of ["pa", "pm"]) if (f.status === "combat" && tope && x.e.cur[k] > Math.floor(tope[k.toUpperCase()])) anota(fallos, x.e.name + ": más " + k + " que su máximo (" + x.e.cur[k] + ")");
        for (const k of ["pma", "pe", "pa", "pm"]) if (x.e.cur[k] < 0) anota(fallos, x.e.name + ": " + k + " negativo (" + x.e.cur[k] + ")");
        const y = v.fighters.find((k) => k.fid === x.fid);
        if (x.e.cur.pv > y.maxPv + 1e-6) anota(fallos, x.e.name + ": más vida que su máximo (" + x.e.cur.pv + " de " + y.maxPv + ")");
        if (f.status === "combat" && !x.e.dead && !x.fled && x.e.cur.pv <= 0 && !(x.e.pasivas.some((p) => p.aferra) && x.e.cur.pe + x.e.cur.pma > 0)) anota(fallos, x.e.name + ": sigue en pie con " + x.e.cur.pv + " PV");
      }
      for (const l of f.state.log.slice(-visto || undefined)) if (/NaN|undefined|\bnull\b|\[object|Infinity/.test(l.text)) anota(fallos, "Texto roto en el registro: " + l.text.slice(0, 140));
      for (const x of f.state.fighters) x.e.abilities.forEach((a, i) => { const c = codeOf(a); if (c) codigos.set(x.fid + i, c); });
      visto = 12;
      return f;
    };
    const codigos = new Map(), claveDe = (x, a) => codigos.get(x.fid + a.i) || a.name;
    const apunta = (x, a) => { if (!usadas.has(x.name)) usadas.set(x.name, new Map()); suma(usadas.get(x.name), claveDe(x, a)); };
    // Elige como una persona curiosa: primero lo que menos ha probado, sobre alguien a quien llegue.
    const opciones = (x, f) => x.abilities.filter((a) => a.usable && a.tipo !== "pasiva").sort((p, q) => (usadas.get(x.name)?.get(claveDe(x, p)) || 0) - (usadas.get(x.name)?.get(claveDe(x, q)) || 0) || Math.random() - 0.5)
      .map((a) => ({ a, target: a.lado === "yo" ? x.fid : azar((a.reach || []).filter((k) => !f.fighters.find((y) => y.fid === k)?.dead)) })).filter((o) => o.target);
    const cantidades = (a) => a.pide && { cant: a.pide.lista.map((o, i) => Math.min(o.max, Math.max(a.pide.cant[i], Math.floor(Math.random() * Math.min(4, o.max + 1))))) };
    const casilla = (a, f, cols) => (a.spots?.length && Math.random() < 0.7 ? (({ c }) => ({ x: c % cols, y: Math.floor(c / cols) }))({ c: azar(a.spots) }) : {});
    const cols = (await sql("SELECT cols FROM maps WHERE place=?", place).first()).cols;
    // Lo que la pantalla ofrece y el servidor rechaza confunde a quien juega: se avisa.
    const normal = (a, e) => a.pide && /No te (alcanza|quedan PV)/.test(e); // pidió más de lo que puede pagar

    let f = await revisa();
    for (let paso = 0; paso < 900 && f.status === "combat" && f.state.round <= rondas; paso++) {
      if (mode === "declarada") {
        for (const seat of de(nombres.length)) {
          const v = await ver(seat), x = v.fighters.find((y) => y.seat === seat);
          if (!x || x.dead || x.fled) continue;
          const o = opciones(x, v)[0];
          const r = await pide(seat, { op: "declare", fight: id, fid: x.fid, esquivar: azar(["auto", "si", "no"]), ...(o ? { accion: "atacar", ab: o.a.i, target: o.target, ...cantidades(o.a), ...casilla(o.a, v, cols) } : { accion: "nada" }) });
          if (r.error && !(o && normal(o.a, r.error))) anota(avisos, "«" + (o?.a.name || "nada") + "» se ofrecía y se rechazó al declarar: " + r.error); else if (o && !r.error) apunta(x, o.a);
          if (r.grave) return;
        }
        if ((await pide(DM, { op: "resolve", fight: id })).grave) return;
      } else {
        const p = f.state.pending[0], dueno = p && f.state.fighters.find((y) => y.fid === p.tgt), turno = f.state.fighters.find((y) => y.fid === f.state.order[f.state.turn]);
        const seat = (dueno || turno)?.seat;
        if (!seat) { anota(fallos, "La pelea se quedó esperando a " + ((dueno || turno)?.e.name || "nadie") + ", que no lo lleva ningún jugador"); break; }
        const v = await ver(seat);
        if (p) {
          if (!v.pending?.mine) { anota(fallos, "Quien recibe el ataque no puede responder"); break; }
          const r = await pide(seat, { op: "dodge", fight: id, esquivar: v.pending.puede && Math.random() < 0.5, todos: Math.random() < 0.3 });
          if (r.error) { anota(fallos, "No se pudo responder a un ataque: " + r.error); break; }
          if (r.grave) return;
        } else {
          const x = v.fighters.find((y) => y.seat === seat);
          if (!x.abilities) { anota(fallos, x.name + " no puede ver sus habilidades en su turno"); break; }
          let hecho = false;
          if (paso % 7 && x.pa > 0) for (const o of opciones(x, v).slice(0, 3)) {
            const r = await pide(seat, { op: "use", fight: id, ab: o.a.i, target: o.target, approach: true, ...cantidades(o.a), ...casilla(o.a, v, cols) });
            if (r.grave) return;
            if (!r.error) {
              apunta(x, o.a); hecho = true;
              // Los PA que bajan son los que anunciaba el botón, salvo que la propia jugada cambie su máximo.
              const g = await cruda(), y = g.state.fighters.find((k) => k.fid === x.fid), w = (await ver(seat)).fighters.find((k) => k.fid === x.fid);
              if (g.state.round === f.state.round && w.maxPa === x.maxPa && y.e.cur.pa !== x.pa - o.a.pa) anota(fallos, "«" + o.a.name + "» anunciaba " + o.a.pa + " PA y pasó de " + x.pa + " a " + y.e.cur.pa);
              break;
            }
            if (!normal(o.a, r.error)) anota(avisos, "«" + o.a.name + "» se ofrecía y se rechazó: " + r.error);
          }
          // Sin nadie al alcance: se acerca al rival más próximo.
          if (!hecho && x.cells?.length && x.pm > 0) {
            const m = JSON.parse((await sql("SELECT tokens FROM maps WHERE place=?", place).first()).tokens), tok = (y) => m.find((t) => t.id === y.token);
            const meta = v.fighters.filter((y) => y.side !== x.side && !y.dead && !y.fled).map(tok).filter(Boolean), mio = tok(x);
            const gap = (c) => Math.min(...meta.map((t) => Math.max(Math.abs(t.x - c.x), Math.abs(t.y - c.y))));
            const c = meta.length && x.cells.map((n) => ({ x: n % cols, y: Math.floor(n / cols) })).sort((q, r) => gap(q) - gap(r))[0];
            if (c && gap(c) < gap(mio)) { const r = await pide(seat, { op: "move", fight: id, ...c }); if (r.grave) return; if (r.error) anota(avisos, "No pudo moverse a una casilla ofrecida: " + r.error); else hecho = true; }
          }
          if (!hecho) { const r = await pide(seat, { op: "end", fight: id }); if (r.grave) return; if (r.error) { anota(fallos, "No se pudo terminar el turno: " + r.error); break; } }
        }
      }
      f = await revisa();
    }
    const final = { ronda: f.state.round, estado: f.status, derrota: !!f.state.defeat };
    if (f.status === "combat") { if (f.state.round <= rondas) anota(fallos, "La pelea no avanza (ronda " + f.state.round + ")"); if ((await pide(DM, { op: "finish", fight: id })).error) anota(fallos, "El DM no pudo terminarla"); await revisa(); }
    const r = await pide(DM, { op: "close", fight: id, xp: 10 });
    if (r.error) anota(fallos, "No se pudo cerrar: " + r.error);
    for (const p of de(nombres.length)) if ((await readSheet(sql, p)).sheet.cur.pv === null) anota(fallos, "Quedó sin vida definida al cerrar");
    return final;
  }
  return { pelea, fallos, avisos, usadas, cerrar: () => DB.close() };
}

// Cada raza: contra criaturas en los dos modos, y contra la raza siguiente y otra al azar (pelea entre jugadores).
export async function probar({ razas = RAZAS, veces = 1, rondas = 10, niveles = [1, 20], avance = () => {} } = {}) {
  const t = mesa(), bichos = [...lore.creatures.values()];
  for (const raza of razas) {
    for (let v = 0; v < veces; v++) for (const nivel of niveles) {
      const otra = azar(RAZAS.filter((r) => r !== raza)), sig = RAZAS[(RAZAS.indexOf(raza) + 1 + v) % RAZAS.length];
      await t.pelea({ equipos: [[raza]], criaturas: [{ id: azar(bichos).id, n: 2 }], nivel, rondas });
      await t.pelea({ equipos: [[raza, otra]], criaturas: [{ id: azar(bichos).id, n: 3 }], nivel, rondas, mode: "declarada" });
      await t.pelea({ equipos: [[raza], [sig]], nivel, rondas });
      await t.pelea({ equipos: [[raza, sig], [otra, raza]], nivel, rondas, mode: azar(["tactica", "declarada"]) });
    }
    avance(raza);
  }
  const sinUsar = razas.map((r) => [r, racialesDe(r).filter((a) => !a.pasiva && !t.usadas.get(r)?.has(codeOf(a))).map((a) => a.name)]).filter(([, l]) => l.length);
  t.cerrar();
  return { fallos: t.fallos, avisos: t.avisos, sinUsar };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, def) => { const i = process.argv.indexOf("--" + n); return i < 0 ? def : process.argv[i + 1]; };
  const una = arg("raza"), razas = una ? RAZAS.filter((r) => norm(r).startsWith(norm(una))) : RAZAS;
  if (!razas.length) { console.error("No hay ninguna raza que empiece por «" + una + "»."); process.exit(1); }
  const ini = Date.now(), r = await probar({ razas, veces: +arg("veces", 1), rondas: +arg("rondas", 10), avance: (n) => process.stdout.write(n + " · ") });
  const lista = (titulo, m, max) => { console.log("\n" + titulo + ": " + m.size); for (const [k, n] of [...m].sort((a, b) => b[1] - a[1]).slice(0, max)) console.log("  ×" + n + " " + k); if (m.size > max) console.log("  … y " + (m.size - max) + " más (--detalle)"); };
  const max = process.argv.includes("--detalle") ? Infinity : 25;
  console.log("\n\n" + razas.length + " razas en " + Math.round((Date.now() - ini) / 1000) + " s");
  lista("Fallos", r.fallos, max);
  lista("Avisos (la pantalla lo ofrece y el servidor lo rechaza)", r.avisos, max);
  console.log("\nHabilidades que nadie llegó a usar: " + (r.sinUsar.map(([n, l]) => n + " (" + l.join(", ") + ")").join("; ") || "ninguna"));
  process.exitCode = r.fallos.size ? 1 : 0;
}

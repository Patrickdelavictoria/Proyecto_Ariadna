// Las razas del catálogo: todas sus habilidades se pueden usar y las mecánicas principales dan los números de su carta.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { engine, playerFighter } from "../src/combat.js";
import { battlefield } from "../src/battlefield.js";
import { compile, azarDeLista, azarDeSemilla } from "../src/formula.js";
import { RACIALES, racialesDe } from "../src/raciales.js";
import { loadLore, newSheet, addItem, gastarItem, abilitiesOf, pasivasOf, current, applyOp, basico, upgradeSheet, sheetFromTemplate, hoy, DIA, derive } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8"));
const lore = loadLore(path.join(root, "lore/maple.json"), catalog);
const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
const raceId = (name) => [...lore.races.values()].find((r) => r.name === name).id;

function ficha(raza, stats = {}) {
  const s = newSheet();
  s.name = raza; Object.assign(s.stats, stats);
  if (raza === "Rakun") s.estructuras = [{ id: "torre", nombre: "Torre", max: 300, defensa: 30, viva: false }];
  if (raza === "Hobbit") s.inv.push({ uid: "tributo", item: "custom", cant: 1, custom: { id: "custom", nombre: "Tributo Dorado", rango: "4", tipo: "Comida", slot: "", bonos: [], habilidades: [], pasivas: [] } });
  current(s, lore);
  s.offer = [raceId(raza)];
  applyOp(s, { op: "choose", race: raceId(raza) }, { dm: false, lore });
  current(s, lore);
  return s;
}
// Un jugador de cada raza pedida en la columna 4 y los enemigos donde se diga; nadie falla ni esquiva salvo que se pida.
function mesa(razas, foes, { tirada = "10", esquiva = "0", reglas = {}, stats = {}, fichas = [] } = {}) {
  const rules = { ...lore.rules, tirada, esquiva, rescate: "0", ...reglas }, cols = 40, rows = 12, n = cols * rows;
  const m = { cols, rows, fog: "1".repeat(n), tiles: "a".repeat(n), props: "", vision: 1, tokens: [] };
  const S = { fighters: [], seats: razas.map((_, i) => i + 1), round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, grid: true };
  const f = { status: "combat", mode: "tactica", state: S }, field = battlefield(m, S), eng = engine(f, { ...lore, rules }, field);
  razas.forEach((r, i) => {
    const x = playerFighter(i + 1, fichas[i] || ficha(r, stats), lore);
    x.e.abilities.forEach((a) => a); S.fighters.push(x);
    m.tokens.push({ id: "p" + i, kind: "player", seat: i + 1, x: 4, y: 4 + i });
  });
  foes.forEach(([x, y], i) => {
    const k = eng.spawn(pud, "P" + i, "B", { meta: { token: "e" + i } });
    k.e.bonos = [{ stat: "PV", val: 100000 }]; k.e.cur.pv = eng.D(k.e).PV;
    m.tokens.push({ id: "e" + i, kind: "enemy", x, y }); S.fighters.push(k);
  });
  eng.newRound();
  S.order = S.fighters.map((y) => y.fid); S.turn = 0; S.primero = null;
  const full = (x) => { Object.assign(x.e.cur, { pa: 20, pm: 10, pma: 5000, pe: 5000, pv: eng.D(x.e).PV }); x.e.cd = {}; };
  S.fighters.forEach(full);
  const x = S.fighters[0], ab = (re, y = x) => { const i = y.e.abilities.findIndex((a) => re.test(a.name) && !a.pasiva); assert.ok(i >= 0, "falta " + re); return i; };
  return { S, f, m, eng, x, full, ab, foes: S.fighters.slice(razas.length), hit: () => { while (S.pending.length) eng.react(false); }, go: (re, t, o) => eng.use(x, ab(re), t?.fid, o), text: () => S.log.map((l) => l.text).join("\n") };
}
const quita = (t, run) => { const before = t.e.cur.pv; run(); return before - t.e.cur.pv; };

test("cada raza del catálogo tiene sus habilidades y todas sus fórmulas son válidas", () => {
  for (const r of lore.races.values()) {
    const l = racialesDe(r.name);
    if (r.name === "Ryūzoku") { assert.equal(l.length, 0); continue; }
    assert.ok(l.filter((a) => a.pasiva).length === 2 && l.length === (r.name === "Ex-Machina" ? 2 : 4), r.name + ": " + l.length);
  }
  const FORM = ["base", "dano", "curar", "curar_mana", "curar_energia", "escudo", "vida", "radio", "max", "si", "vence", "pv", "cantidad", "senuelos", "bucle", "veces", "en", "pct", "centro"];
  const walk = (o, where) => {
    if (Array.isArray(o)) return o.forEach((v) => walk(v, where));
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string" && FORM.includes(k) && v !== "BASICO") assert.doesNotThrow(() => compile(v.replace(/DUENO\.\w+/g, "1")), where + "." + k + ": " + v);
      else walk(v, where + "." + k);
    }
  };
  for (const [k, a] of Object.entries(RACIALES)) walk(a, k);
});

test("todas las activas de todas las razas se pueden usar sin errores, incluidos los turnos siguientes", () => {
  for (const r of lore.races.values()) {
    const n = mesa([r.name, "Kuma"], [[6, 4], [5, 4]]).x.e.abilities.length;
    for (let i = 0; i < n; i++) for (let turn = 0; turn < 3; turn++) {
      const g = mesa([r.name, "Kuma"], [[6, 4], [5, 4], [4, 2]]), a = g.x.e.abilities[i];
      if (a.tipo === "consumo") continue;
      g.x.e.reservas = { cinetica: 100, tormenta: 100, pesadillas: 1, colas: 9 };
      if (a.requiere) g.x.e.st.push({ nombre: a.requiere === "Armadura de" ? "Armadura de Luz" : a.requiere, turnos: 9, cupo: { pv: 5, pma: 5, pe: 5 }, con: g.S.fighters[1].fid, forma_arma: a.requiere === "Forma de arma" || undefined });
      if (a.objetivo_con) g.foes.forEach((y) => y.e.st.push({ nombre: "Miedo", turnos: 9 }));
      if (a.solo_con === "planta|lanzadora") g.go(/^Planta Lanza/, g.x);
      const list = g.eng.targetsFor(g.x, a), why = g.eng.blocked(g.x.e, a);
      assert.equal(why, "", r.name + " · " + a.name);
      assert.ok(list.length, r.name + " · " + a.name + " no llega a nadie");
      try { g.eng.use(g.x, i, list.at(-1).fid); g.hit(); for (let k = 0; k < 12 && g.f.status === "combat"; k++) { g.eng.advance(); g.hit(); } } catch (e) { e.message = r.name + " · " + a.name + ": " + e.message; throw e; }
      for (const y of g.S.fighters) for (const v of Object.values(y.e.cur)) assert.ok(Number.isFinite(v), r.name + " · " + a.name + " deja un valor roto en " + y.e.name);
    }
  }
});

test("golpe básico por nivel", () => {
  assert.deepEqual([0, 5, 6, 11, 16, 20, 21, 26, 31, 36, 41, 91, 96, 100, 500].map(basico), ["1d4", "1d4", "1d6", "1d10", "1d4+1d6", "1d4+1d6", "2d6", "1d6+1d10", "3d6", "2d6+1d10", "4d6", "9d6", "8d6+1d10", "8d6+1d10", "8d6+1d10"]);
});

test("iniciativa: empieza la más alta, 1d20 en empates y doble en emboscada", () => {
  const g = mesa(["Kuma", "Kuma"], [[8, 4]]), foe = g.foes[0];
  g.S.fighters[0].e.stats.AGI = 50; foe.e.stats = { ...foe.e.stats, AGI: 400 };
  g.eng.newRound();
  assert.equal(g.S.order[0], foe.fid);
  foe.e.stats.AGI = 0; g.S.fighters[1].e.stats.AGI = 50;
  g.eng.newRound();
  assert.match(g.S.log.at(-1).text, /empate, 1d20/);
  const k = mesa(["Kuma"], [[8, 4]]);
  k.x.e.stats.AGI = 60; k.foes[0].e.stats = { ...k.foes[0].e.stats, AGI: 40, SAB: 0 }; k.S.round = 0; k.S.emboscada = "B";
  k.eng.newRound();
  assert.equal(k.S.order[0], k.foes[0].fid);
});

test("Duelo Justo: solo habilidades activas de daño, ni golpe básico ni armas", () => {
  const g = mesa(["Tora"], [[5, 4]]), [t] = g.foes;
  g.x.e.abilities.push({ id: "arma-x", name: "Atacar con X", tipo: "fisico", base: "10", lado: "enemigo", objetivo: "uno" }, { id: "otra", name: "De otro origen", tipo: "fisico", base: "10", lado: "enemigo", objetivo: "uno" });
  const p = (re) => { g.full(g.x); g.go(re, t); const n = g.S.pending[0].final; g.S.pending = []; return n; };
  assert.equal(p(/^De otro/), 3 * p(/^Atacar con X/));
});

test("los estados que pone otro duran los turnos completos del afectado; los propios, hasta el propio turno", () => {
  const g = mesa(["Hebi"], [[5, 4]]), [t] = g.foes;
  t.e.st = []; t.e.abilities = [{ id: "m", name: "M", tipo: "efecto", pa: 1, base: "0", lado: "enemigo", objetivo: "uno", efectos: [{ cuando: "al_golpear", hacer: [{ estado: { nombre: "Miedo", turnos: 1, no_ataca: true } }] }] }];
  g.eng.advance(); g.eng.use(t, 0, g.x.fid);
  g.eng.advance();
  g.S.order = [g.x.fid, t.fid]; g.S.turn = 0;
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/^Escupitajo/)]), /Miedo/, "sigue en su turno");
  g.x.e.fin = 0; g.eng.advance();
  assert.equal(g.x.e.st.length, 0);
});

test("áreas: franja, cono, estallido, oleadas y empujón", () => {
  const g = mesa(["Kōmori"], [[6, 4], [6, 5], [6, 7], [2, 4]], { stats: { FUE: 100 } });
  g.go(/^Batida/, g.foes[0]);
  assert.deepEqual(g.S.pending.map((p) => p.tgt), [g.foes[0].fid, g.foes[1].fid]);
  g.hit();
  assert.equal(g.m.tokens.find((k) => k.id === "e0").x, 8);
  const h = mesa(["Mamútida", "Kuma"], [[6, 4], [7, 4], [8, 4]]);
  h.go(/^Cólera/, h.foes[0]);
  const bases = (y) => h.S.pending.filter((p) => p.tgt === y.fid).map((p) => p.bruto - Math.floor(h.eng.D(h.x.e).ATKF / 10));
  assert.deepEqual(bases(h.foes[0]), [10, 20]); assert.deepEqual(bases(h.foes[1]), [20]); assert.deepEqual(bases(h.foes[2]), []);
  assert.deepEqual(bases(h.S.fighters[1]), [5, 10, 20], "también a los aliados");
  const u = mesa(["Umikage-zoku"], [[10, 4], [11, 5], [13, 4]]);
  u.go(/^Devorador/, u.foes[0]);
  assert.equal(u.S.pending.length, 2);
});

test("Tauruzoku solo ofrece blancos que puede alcanzar y pagar", () => {
  const g = mesa(["Tauruzoku"], [[9,4],[4,5]]), i = g.ab(/^Embestida del Toro/);
  g.x.e.cur.pe = 20;
  assert.equal(g.eng.reachPlan(g.x,i,g.foes[0].fid),null);
  assert.ok(g.eng.reachPlan(g.x,i,g.foes[1].fid));
  g.x.e.cur.pe = 35;
  assert.ok(g.eng.reachPlan(g.x,i,g.foes[0].fid));
});

test("cargas: daño y energía según las casillas corridas; en línea recta cuando la carta lo pide", () => {
  const g = mesa(["Uma"], [[9, 4]]), [t] = g.foes;
  g.x.e.pasivas = g.x.e.pasivas.filter((p) => p.zancada);
  const plan = g.eng.reachPlan(g.x, g.ab(/^Embestida/), t.fid), pe = g.x.e.cur.pe;
  g.eng.act(g.x, plan);
  assert.equal(g.S.pending[0].bruto, 7 + 3 * 3 + Math.floor(g.eng.D(g.x.e).ATKF / 10)); assert.equal(pe - g.x.e.cur.pe, 10 + 4 * 3);
  assert.equal(g.x.e.cur.pm, 8, "dos casillas por PM");
  const m = mesa(["Mamútida"], [[8, 4], [8, 6]]), i = m.ab(/^Embestida/);
  assert.equal(m.eng.reachPlan(m.x, i, m.foes[1].fid), null);
  m.eng.act(m.x, m.eng.reachPlan(m.x, i, m.foes[0].fid));
  assert.equal(m.S.pending[0].bruto, 21 + Math.floor(m.eng.D(m.x.e).ATKF / 10));
});

test("pasivas de daño, defensa y estadísticas", () => {
  const raw = (raza, re, prep = () => {}) => { const g = mesa([raza], [[5, 4]]); prep(g); g.go(re, g.foes[0]); return g.S.pending[0].lleno; };
  const plain = (raza, re) => raw(raza, re, (g) => { g.x.e.pasivas = []; });
  assert.equal(raw("Fénix", /^Pluma/), 2 * plain("Fénix", /^Pluma/));
  assert.equal(raw("Elfo", /^Flechas/), plain("Elfo", /^Flechas/));
  assert.equal(raw("Elfo", /^Flechas/, (g) => { g.S.ambiente = ["naturaleza"]; }), 4 * plain("Elfo", /^Flechas/));
  assert.equal(raw("Gorirā", /^Puños/), 2 * plain("Gorirā", /^Puños/));
  const a = mesa(["Ankylosaurusu"], [[5, 4]]), d = a.eng.D(a.x.e).PV; a.x.e.pasivas = []; assert.equal(d, 3 * a.eng.D(a.x.e).PV);
  const k = mesa(["Kuma"], [[5, 4]]), fue = k.eng.D(k.x.e).FUE; k.x.e.pasivas = []; assert.equal(fue, Math.floor(k.eng.D(k.x.e).FUE * 1.5));
  const t = mesa(["Tenshi"], [[5, 4], [6, 4]]), def = t.eng.D(t.x.e).DEFF; t.x.e.pasivas = []; assert.equal(def, Math.floor(t.eng.D(t.x.e).DEFF * 1.1));
  const m = mesa(["Mamútida"], [[5, 4]]); m.foes[0].e.abilities = [{ id: "x", name: "X", tipo: "fisico", base: "100", lado: "enemigo", objetivo: "uno" }];
  m.eng.use(m.foes[0], 0, m.x.fid); const f = m.S.pending[0].final, pv = m.x.e.cur.pv;
  m.x.e.bonos.push({ stat: "PV", val: 1000 }); m.x.e.cur.pv = pv + 1000; m.hit();
  assert.equal(pv + 1000 - m.x.e.cur.pv, Math.floor(f * 0.8));
});

test("el siguiente ataque potenciado se gasta; las cargas del toro se suman", () => {
  const g = mesa(["Tauruzoku"], [[5, 4]]), golpe = () => { g.full(g.x); g.go(/^Golpe$/, g.foes[0]); const n = g.S.pending[0].lleno / g.S.pending[0].bruto; g.S.pending = []; return n; };
  g.go(/^Carga/); g.go(/^Carga/);
  assert.equal(golpe(), 2); assert.equal(golpe(), 1);
});

test("Fénix renace una vez; Tenshi aguanta a 0 PV; Hebi reduce el daño al bajar de la mitad", () => {
  const g = mesa(["Fénix"], [[5, 4]]); g.foes[0].e.abilities = [{ id: "x", name: "X", tipo: "verdadero", base: "9999", lado: "enemigo", objetivo: "uno" }];
  const pega = (z) => { z.eng.use(z.foes[0], 0, z.x.fid); z.hit(); };
  pega(g); assert.ok(g.x.e.cur.pv > 0 && !g.x.e.dead); g.full(g.foes[0]); pega(g); assert.ok(g.x.e.dead);
  // Al renacer pierde los estados pasajeros y, con ellos, lo que le daban de más esa ronda (salió en npm run razas, con «The Best»).
  const r = mesa(["Fénix"], [[5, 4]]); r.foes[0].e.abilities = g.foes[0].e.abilities;
  (r.x.e.st ||= []).push({ nombre: "The Best", turnos: 3, mult: { PA: 2, PM: 2 } });
  const doble = r.eng.D(r.x.e); Object.assign(r.x.e.cur, { pa: Math.floor(doble.PA), pm: Math.floor(doble.PM) });
  pega(r); const queda = r.eng.D(r.x.e);
  assert.ok(!r.x.e.dead && Math.floor(queda.PA) < Math.floor(doble.PA));
  assert.ok(r.x.e.cur.pa <= Math.floor(queda.PA) && r.x.e.cur.pm <= Math.floor(queda.PM), "renace sin los PA ni el movimiento del estado que perdió");
  const t = mesa(["Tenshi"], [[5, 4]]); t.foes[0].e.abilities = [{ id: "x", name: "X", tipo: "verdadero", base: "1000", lado: "enemigo", objetivo: "uno" }];
  pega(t); assert.equal(t.x.e.cur.pv, 0); assert.ok(!t.x.e.dead); assert.ok(t.x.e.cur.pe < 5000);
  for (let i = 0; i < 12; i++) { t.full(t.foes[0]); if (t.f.status === "combat") pega(t); }
  assert.ok(t.x.e.dead);
  // Si gasta él mismo lo último que le queda, también cae (salió en npm run razas, modo declarado).
  const u = mesa(["Tenshi"], [[5, 4]]); u.foes[0].e.abilities = t.foes[0].e.abilities;
  pega(u); assert.ok(!u.x.e.dead && u.x.e.cur.pv === 0);
  Object.assign(u.x.e.cur, { pe: 0, pma: 0 }); u.go(/^Golpe/, u.foes[0]); u.hit();
  assert.ok(u.x.e.dead, "a 0 PV y sin energía ni maná no sigue en pie");
});

test("invocaciones: actúan solas, respetan su máximo y las estructuras no sostienen la pelea", () => {
  const g = mesa(["Ninfa"], [[10, 4]]), n = g.ab(/^Planta/);
  for (let i = 0; i < 3; i++) g.eng.use(g.x, n);
  assert.equal(g.eng.blocked(g.x.e, g.x.e.abilities[n]), "Ya tienes el máximo");
  const p = g.S.fighters.find((y) => y.e.tipoInv);
  assert.equal(g.eng.budget(p), 0);
  p.e.cur.pa = 4;
  g.eng.act(p, g.eng.aiPlan(p)); assert.equal(g.S.pending.length, 2);
  const s = mesa(["Shika"], [[10, 4]]); s.go(/^Santuario/); s.S.pending = [];
  const arbol = s.S.fighters.at(-1); assert.equal(arbol.e.cur.pv, 2 * Math.floor(s.eng.D(s.x.e).PV * 0.6));
  s.x.e.dead = true; s.eng.checkEnd(); assert.equal(s.S.defeat, true);
});

test("Buki: el portador gana el 30 % de sus estadísticas y el arma triplica PV y multiplica defensas", () => {
  const g = mesa(["Buki", "Kuma"], [[9, 4]]), k = g.S.fighters[1], fue = g.eng.D(k.e).CON, B = g.eng.D(g.x.e);
  g.go(/^Tomar forma/, k);
  assert.equal(g.eng.D(k.e).CON - fue, Math.floor(B.CON * 0.3)); assert.equal(g.eng.D(g.x.e).PV, 3 * B.PV); assert.equal(g.eng.D(g.x.e).DEFF, 10 * B.DEFF);
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/^Golpe$/)]), /arma/);
  g.go(/^Volver/);
  assert.equal(g.eng.D(k.e).CON, fue); assert.equal(g.x.e.st.length, 0); assert.equal(g.x.e.cur.pv, B.PV);
});

test("Ex-Machina: observa, aprende y conserva su eficacia del 90 %", () => {
  const g = mesa(["Ex-Machina", "Fénix"], [[9, 4]]), f = g.S.fighters[1], i = g.ab(/^Pluma/, f);
  for (let n = 0; n < 9; n++) { g.full(f); g.eng.use(f, i, g.foes[0].fid); g.S.pending = []; }
  assert.equal(g.x.e.aprendido, undefined);
  g.full(f); g.eng.use(f, i, g.foes[0].fid);
  assert.deepEqual(g.x.e.aprendido.map((a) => [a.name, a.eficacia, a.codigo]), [["Pluma Ígnea", 90, "RAC-FENIX-ACT-002"]]);
});

test("Ankylosaurusu guarda el 20 % del daño recibido y lo libera", () => {
  const g = mesa(["Ankylosaurusu"], [[5, 4]]); g.foes[0].e.abilities = [{ id: "x", name: "X", tipo: "verdadero", base: "100", lado: "enemigo", objetivo: "uno" }];
  g.x.e.bonos.push({ stat: "PV", val: 1000 }); g.full(g.x);
  g.eng.use(g.foes[0], 0, g.x.fid); g.hit();
  assert.equal(g.x.e.reservas.cinetica, 20);
  g.go(/Puñetazo sísmico \(50/, g.foes[0]);
  assert.equal(g.S.pending[0].bruto, 10 + Math.floor(g.eng.D(g.x.e).ATKF / 10)); assert.equal(g.x.e.reservas.cinetica, 10);
});

test("las zonas afectan solo a quien está dentro y se acaban", () => {
  const g = mesa(["Kitsune"], [[6, 4], [30, 4]], { stats: { INT: 200, SAB: 200 } });
  g.go(/^Jardín/); const falla = (t) => { let n = 0; for (let i = 0; i < 200; i++) { g.full(t); t.e.abilities = [{ id: "x", name: "X", tipo: "fisico", base: "1", alcance: 40, lado: "enemigo", objetivo: "uno" }]; g.S.pending = []; g.eng.use(t, 0, g.x.fid); n += !g.S.pending.length; } return n; };
  const dentro = falla(g.foes[0]); assert.ok(dentro > 60 && dentro < 140, String(dentro)); assert.equal(falla(g.foes[1]), 0);
  g.S.pending = []; for (let i = 0; i < 12; i++) { g.eng.advance(); g.S.pending = []; }
  assert.equal(g.S.zones.length, 0);
});

test("quien ya tenía raza recibe las raciales que le falten, sin tocar lo demás y una sola vez", () => {
  const s = newSheet(); s.raza = "Kuma"; s.stats.FUE = 33;
  const before = structuredClone({ stats: s.stats, inv: s.inv, bonos: s.bonos, cur: s.cur });
  upgradeSheet(s, lore); upgradeSheet(s, lore);
  assert.equal(s.abilities.length, 4); assert.equal(s.abEquip.length, 4);
  assert.deepEqual({ stats: s.stats, inv: s.inv, bonos: s.bonos, cur: s.cur }, before);
});

test("la raza confirmada por la mesa llega a la ficha con sus bonos, una sola vez y sin pisar otra", () => {
  const sakury = [...lore.characters.values()].find((c) => c.name === "Sakury"), ninfa = [...lore.races.values()].find((r) => r.name === "Ninfa");
  const s = sheetFromTemplate(sakury), stats = structuredClone(s.stats), inv = structuredClone(s.inv);
  upgradeSheet(s, lore); const una = structuredClone(s); upgradeSheet(s, lore);
  assert.deepEqual(s, una);
  assert.equal(s.raza, "Ninfa"); assert.equal(s.abilities.length, 4); assert.equal(s.abEquip.length, 4);
  assert.equal(s.bonos.reduce((t, b) => t + b.val, 0), ninfa.bonus.reduce((t, n) => t + n, 0));
  assert.deepEqual([s.stats, s.inv], [stats, inv]);
  const otra = sheetFromTemplate(sakury); otra.raza = "Kuma"; upgradeSheet(otra, lore); assert.equal(otra.raza, "Kuma");
  const todas = Object.fromEntries([...lore.characters.values()].map((c) => { const k = sheetFromTemplate(c); upgradeSheet(k, lore); return [c.name, k.raza]; }));
  for (const [n, r] of [["Richard", "Hamusuta"], ["Mirec", "Shika"], ["tapsy", "Vampir"], ["Wallers", "Wani"], ["Yanj", "Phantasma"]]) assert.equal(Object.entries(todas).find(([k]) => k.startsWith(n))?.[1], r, n);
});

// ---------- Shiro Lin, Kitzuri, Blue y Vincere ----------
const importado = (name) => { const s = sheetFromTemplate([...lore.characters.values()].find((c) => c.name.startsWith(name))); upgradeSheet(s, lore); return s; };

test("Buki: transformarse cuesta 1 PA y 5 de maná, y comparte recursos sin pasar de la resonancia", () => {
  const g = mesa(["Buki", "Kuma"], [[9, 4]], { tirada: "10" }), k = g.S.fighters[1], d = g.eng.D(g.x.e), m = g.eng.D(k.e);
  Object.assign(g.x.e.cur, { pa: 3, pma: 50, pe: 40 }); Object.assign(k.e.cur, { pv: 1, pma: 0, pe: 0 });
  const antes = { ...g.x.e.cur };
  g.go(/^Tomar forma/, k);
  assert.equal(g.x.e.cur.pa, 2); assert.equal(g.x.e.cur.pma, 45);
  const s = g.x.e.st.find((y) => y.forma_arma), res = k.e.st[0].dano.pct;
  assert.deepEqual(s.cupo, { pv: Math.floor(antes.pv * res / 100), pma: Math.floor(45 * res / 100), pe: Math.floor(40 * res / 100) }, "cuenta sus PV sin triplicar");
  s.cupo = { pv: 12, pma: 15, pe: 0 };
  const pv = g.x.e.cur.pv;
  g.go(/^Compartir 10 de vida/); g.go(/^Compartir toda la vida/);
  assert.equal(k.e.cur.pv, 1 + Math.min(12, m.PV - 1)); assert.equal(pv - g.x.e.cur.pv, k.e.cur.pv - 1);
  g.go(/^Compartir todo el maná/);
  assert.equal(k.e.cur.pma, 15); assert.equal(g.x.e.cur.pma, 30);
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/^Compartir 10 de energía/)]), /resonancia/);
  assert.equal(g.x.e.cur.pa, 2, "compartir es gratis"); assert.ok(d.PV > 0);
});

test("Buki: si los elementos chocan, la explosión daña al portador tanto como su arma", () => {
  const g = mesa(["Buki", "Kuma"], [[9, 4]]), k = g.S.fighters[1];
  g.x.e.raiz = "Primordial (Fuego)"; k.e.raiz = "Primordial (Agua)";
  k.e.abilities.push({ id: "arma-x", name: "Arma", tipo: "fisico", base: "7", lado: "enemigo" });
  g.go(/^Tomar forma/, k);
  let falla = 0, va = 0;
  for (let i = 0; i < 80; i++) { g.full(g.x); g.full(k); const pv = k.e.cur.pv; g.go(/^Infusión/); const n = pv - k.e.cur.pv; assert.ok(n === 0 || n === 7, String(n)); n ? falla++ : va++; }
  assert.ok(falla > 0 && va > 0);
});

test("Fukurō: los búhos se reparten entre los enemigos elegidos y dormir recupera el triple", () => {
  const g = mesa(["Fukurō"], [[8, 4], [9, 6], [35, 4]]), [a, b, lejos] = g.foes, i = g.ab(/^Danza/);
  g.x.e.abilities[i].golpes = 5;
  g.eng.use(g.x, i, a.fid, { otros: [b.fid, lejos.fid, a.fid, "nadie"] });
  const n = (t) => g.S.pending.filter((p) => p.tgt === t.fid).length;
  assert.deepEqual([n(a), n(b), n(lejos)], [3, 2, 0]);
  g.S.pending = []; g.full(g.x);
  g.eng.use(g.x, i, b.fid); assert.deepEqual([n(a), n(b)], [0, 5]);
  g.S.pending = []; g.full(g.x);
  g.go(/^Réquiem/); g.full(g.x); g.eng.use(g.x, i, a.fid, { otros: [b.fid] });
  assert.deepEqual([n(a), n(b)], [6, 4], "la repetición del Réquiem también se reparte");

  const duerme = (s) => { const d = current(s, lore); s.cur = { pv: 1, pma: 0, pe: 0 }; s.dead = false; applyOp(s, { op: "dormir", pct: 20 }, { dm: true, lore }); return [s.cur, d]; };
  const [k, dk] = duerme(importado("Kitzuri")); assert.deepEqual(k, { pv: 1 + Math.floor(dk.PV * 60 / 100), pma: Math.floor(dk.PMA * 60 / 100), pe: Math.floor(dk.PE * 60 / 100) });
  const [m, dm] = duerme(importado("Dranx")); assert.equal(m.pma, Math.floor(dm.PMA * 20 / 100));
  assert.throws(() => applyOp(importado("Dranx"), { op: "dormir", pct: 20 }, { dm: false, lore }));
});

test("Rakun: la Prensa hace 20, y 30 solo a quien queda en medio", () => {
  const g = mesa(["Rakun"], [[8, 4], [9, 5], [10, 4]]), plus = Math.floor(g.eng.D(g.x.e).ATKF / 10);
  g.go(/^Prensa/, g.foes[0]);
  assert.deepEqual(g.S.pending.map((p) => [p.tgt, p.bruto - plus]), [[g.foes[0].fid, 30], [g.foes[1].fid, 20]]);
});

test("Rakun: solo anima lo que construyó, pagando el 5 % de su vida", () => {
  const s = importado("Blue"), dm = { dm: true, lore }, usar = () => playerFighter(1, s, lore).e.abilities.filter((a) => a.anima);
  assert.equal(usar().length, 1); assert.equal(usar()[0].crea.estructura, undefined);
  const g = mesa(["Rakun"], [[20, 4]]), sin = g.x.e.abilities.findIndex((a) => a.anima);
  delete g.x.e.abilities[sin].crea.estructura; assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[sin]), /construida/);
  applyOp(s, { op: "estructura", nombre: "Muro", pv: 100, defensa: 10 }, dm);
  assert.deepEqual([s.estructuras[0].max, s.estructuras[0].defensa], [300, 30], "Ingeniería Reforzada triplica");
  assert.equal(usar()[0].vida, "15"); assert.match(usar()[0].name, /Muro/);
  for (const bad of [{ nombre: "", pv: 5 }, { nombre: "X", pv: 0 }, { nombre: "X", pv: 5, defensa: -1 }]) assert.throws(() => applyOp(s, { op: "estructura", ...bad }, dm));
  assert.throws(() => applyOp(s, { op: "estructura", nombre: "X", pv: 5 }, { dm: false, lore }));
  assert.throws(() => applyOp(importado("Dranx"), { op: "estructura", nombre: "X", pv: 5 }, dm), /Rakun/);
  for (let i = 1; i < 8; i++) applyOp(s, { op: "estructura", nombre: "E" + i, pv: 5 }, dm);
  assert.throws(() => applyOp(s, { op: "estructura", nombre: "E9", pv: 5 }, dm), /8/);
  applyOp(s, { op: "estructura", quitar: s.estructuras[0].id }, dm); assert.equal(s.estructuras.length, 7);

  const h = mesa(["Rakun"], [[20, 4]]), i = h.ab(/^Ladrillo/), pv = h.x.e.cur.pv, A = h.eng.D(h.x.e);
  h.eng.use(h.x, i, h.x.fid);
  const t = h.S.fighters.find((y) => y.summon), sola = h.eng.D({ ...t.e, fijo: {} });
  assert.equal(pv - h.x.e.cur.pv, 15); assert.equal(t.e.cur.pv, sola.PV + 300); assert.equal(t.e.stats.FUE, Math.floor(A.FUE * 1.2)); assert.match(t.e.name, /^Torre de/);
  assert.match(h.eng.blocked(h.x.e, h.x.e.abilities[i]), /Ya está/);
  t.e.dead = true; assert.match(h.eng.blocked(h.x.e, h.x.e.abilities[i]), /destruyeron/);
});

test("Vincere: elige entre seis elementos, mantiene la Bola de Luz y solo resiste hasta el rango 4", () => {
  const e = playerFighter(1, importado("Vincere"), lore).e, bolas = e.abilities.filter((a) => /^Bola de/.test(a.name) && a.lado === "enemigo");
  assert.deepEqual(bolas.map((a) => a.elem), ["fuego", "agua", "luz", "oscuridad", "viento", "tierra"]);
  assert.ok(bolas.every((a) => a.mana === 10 && a.pa === 1 && a.alcance === 6 && a.base === "3"));
  const g = mesa(["Ex-Machina"], [[8, 4]]);
  g.x.e.abilities.push(...e.abilities.filter((a) => /Bola de/.test(a.name)));
  g.go(/^Bola de Tierra/, g.foes[0]); assert.equal(g.S.pending[0].tipo, "tierra"); g.S.pending = [];
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/^Apagar/)]), /Bola de Luz/);
  g.go(/^Bola de Luz suspendida/); assert.equal(g.x.e.st[0].luz, 6);
  let pma = g.x.e.cur.pma; g.eng.advance(); g.hit(); while (g.eng.current() !== g.x) { g.eng.advance(); g.hit(); }
  assert.equal(g.x.e.st.some((s) => s.luz), true); assert.ok(g.S.log.some((l) => /Bola de Luz: −5 maná/.test(l.text)));
  g.go(/^Apagar/); assert.equal(g.x.e.st.some((s) => s.luz), false);

  const veneno = (rango) => { const k = mesa(["Ex-Machina"], [[5, 4]]); k.foes[0].e.abilities = [{ id: "v", name: "V", tipo: "fisico", base: "1", rango, lado: "enemigo", objetivo: "uno", efectos: [{ cuando: "al_golpear", hacer: [{ estado: { nombre: "Veneno", turnos: 3 } }] }] }]; k.full(k.x); k.eng.use(k.foes[0], 0, k.x.fid); k.hit(); return k.x.e.st.some((s) => s.nombre === "Veneno"); };
  assert.deepEqual([undefined, "3", "4", "5"].map(veneno), [false, false, false, true]);
});

test("Ex-Machina: retira habilidades una vez cada 24 horas, con 10 minutos para reorganizarse", () => {
  const s = importado("Vincere"), [a, b] = s.abEquip, op = (id, dm = false) => applyOp(s, { op: "ability", id }, { dm, lore });
  op(a); op(a); op(b); op(b);
  s.reorganizada -= 11 * 60e3; assert.throws(() => op(a), /24 h/);
  op(a, true); op(a); // el DM sí puede, y equipar en un hueco libre no cuenta
  s.reorganizada -= 864e5; op(a);
  const t = importado("Dranx"); t.reorganizada = Date.now() - 11 * 60e3; applyOp(t, { op: "ability", id: t.abEquip[0] }, { dm: false, lore });
});

// ---------- razas programadas en diciembre de 2026 ----------
const golpeFijo = (y, base = "999") => { y.e.abilities.push({ id: "prueba-" + base, name: "Golpe de prueba", tipo: "verdadero", base, lado: "enemigo", objetivo: "uno", alcance: 30, pa: 0, efectos: [] }); return y.e.abilities.length - 1; };
const bola = (y) => { y.e.abilities.push({ id: "bola", name: "Bola de prueba", tipo: "magico", base: "10", lado: "enemigo", objetivo: "uno", alcance: 8, estalla: 1, pa: 0, efectos: [] }); return y.e.abilities.length - 1; };

test("Neko's: inmune a emboscadas, también al doble de iniciativa", () => {
  const k = mesa(["Neko’s"], [[8, 4]]);
  k.x.e.stats.AGI = 60; k.foes[0].e.stats = { ...k.foes[0].e.stats, AGI: 40, SAB: 0 }; k.S.round = 0; k.S.emboscada = "B";
  k.eng.newRound();
  assert.equal(k.S.order[0], k.x.fid);
});

test("Hebi: mientras aprieta solo puede morder", () => {
  const g = mesa(["Hebi"], [[5, 4]], { stats: { FUE: 200 } }), [t] = g.foes;
  g.go(/Constricción/, t); g.hit();
  assert.ok(t.e.st.some((s) => s.nombre === "Constricción"));
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Escupitajo/)]), /solo puedes morder/);
  assert.equal(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Constricción/)]), "");
  t.e.st = [];
  assert.equal(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Escupitajo/)]), "", "suelta y vuelve a todo");
});

test("Gekkō Penguin: el Bastión desvía proyectiles pequeños; sacrificando PV máximos, también los de área", () => {
  for (const sacrifica of [false, true]) {
    const g = mesa(["Gekkō Penguin"], [[7, 4]]), [t] = g.foes, pv = g.eng.D(g.x.e).PV;
    g.go(sacrifica ? /sacrificando/ : /^Bastión de los Pingüinos Lunares$/, g.x);
    assert.equal((g.x.e.permanentes || []).reduce((n, p) => n + p.val, 0), sacrifica ? -Math.floor(pv * 0.1) : 0);
    g.S.order = [t.fid, g.x.fid]; g.S.turn = 0; g.full(t);
    const vida = g.x.e.cur.pv;
    g.eng.use(t, bola(t), g.x.fid); g.hit();
    assert.equal(g.x.e.cur.pv < vida, !sacrifica, sacrifica ? "desvía la bola de área" : "la bola de área entra");
    assert.equal(g.eng.D(g.x.e).PV, sacrifica ? pv - Math.floor(pv * 0.1) : pv);
  }
});

test("Kitsune: una cola cada 7 días hasta nueve; sacrificarlas multiplica su siguiente racial y sin colas llega la Fuga de Maná", () => {
  const s = ficha("Kitsune");
  assert.equal(s.reservas.colas, 1);
  s.colasDesde -= 15 * DIA; current(s, lore);
  assert.equal(s.reservas.colas, 3);
  s.colasDesde -= 100 * DIA; current(s, lore);
  assert.equal(s.reservas.colas, 9);
  const g = mesa(["Kitsune"], [[6, 4]]), [t] = g.foes;
  g.x.e.reservas.colas = 3;
  g.go(/Sacrificar todas/, g.x);
  assert.equal(g.x.e.reservas.colas, 0);
  assert.equal(g.x.e.st.find((k) => k.nombre === "Colas sacrificadas").colas, 3);
  const fuga = g.x.e.st.find((k) => k.nombre === "Fuga de Maná");
  assert.ok(fuga.caduca > Date.now() + 27 * DIA, "dura un mes");
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Sacrificar una/)]), /No te quedan colas/);
  g.go(/Fuegos Fatuos/, t);
  assert.match(g.text(), /daño ×9/, "×2 por cola (×6) y su +50 % de Fuego");
  assert.ok(!g.x.e.st.some((k) => k.nombre === "Colas sacrificadas"));
});

test("Fénix y Arashigarasu: el debilitamiento y la inconsciencia duran días y pasan de una pelea a otra", () => {
  const g = mesa(["Fénix"], [[6, 4]]), [t] = g.foes;
  g.S.order = [t.fid, g.x.fid]; g.S.turn = 0; g.full(t);
  g.eng.use(t, golpeFijo(t), g.x.fid); g.hit();
  const debil = g.x.e.st.find((k) => k.nombre === "Renacer debilitado");
  assert.ok(debil && debil.caduca > Date.now() + 2.9 * DIA && debil.caduca < Date.now() + 3.1 * DIA);
  t.e.cur.pv = 0; t.e.dead = true; g.eng.checkEnd();
  assert.deepEqual(g.x.e.st.map((k) => k.nombre), ["Renacer debilitado"], "sigue después de la pelea");

  const a = mesa(["Arashigarasu"], [[6, 4]]);
  a.x.e.reservas.tormenta = 100;
  a.go(/Juicio/, a.foes[0]); a.hit();
  const ko = a.x.e.st.find((k) => k.nombre === "Inconsciente");
  assert.ok(ko.pierde_turno && ko.caduca > Date.now() + 6.9 * DIA);
  assert.ok(!a.x.e.st.find((k) => k.nombre === "Debilidad Extrema").caduca, "el triple de daño es solo de la pelea");

  const s = ficha("Fénix");
  s.st = [{ nombre: "Sigue", turnos: 999, caduca: Date.now() + DIA, de: "x" }, { nombre: "Pasó", turnos: 999, caduca: Date.now() - 1 }, { nombre: "De la pelea", turnos: 2 }];
  assert.deepEqual(playerFighter(1, s, lore).e.st.map((k) => k.nombre), ["Sigue"]);
  assert.equal(applyOp(s, { op: "quitarEstado", nombre: "Sigue" }, { dm: true, lore }), "Ya no tiene Sigue");
  assert.deepEqual(s.st, []);
});

test("Gorirā: la resistencia ganada se conserva hasta el final del día", () => {
  const s = ficha("Gorirā");
  s.adapta = { dia: hoy(), tipos: { fisico: 12 } };
  assert.deepEqual(playerFighter(1, s, lore).e.adapta, { fisico: 12 });
  s.adapta.dia = "2000-01-01";
  assert.equal(playerFighter(1, s, lore).e.adapta, undefined);
});

test("Elfo: las raíces tienen sus PV máximos y, si las rompen, liberan al atrapado", () => {
  const g = mesa(["Elfo"], [[6, 4]]), [t] = g.foes;
  g.go(/Prisión/, t);
  const roots = g.S.fighters.find((y) => y.e.prision);
  assert.equal(roots.e.cur.pv, g.eng.D(g.x.e).PV);
  assert.ok(t.e.st.some((k) => k.nombre === "Prisión de Raíces" && k.atado === roots.fid));
  g.S.order = [t.fid, ...g.S.order]; g.S.turn = 0; g.full(t);
  g.eng.use(t, golpeFijo(t, "99999"), roots.fid); g.hit();
  assert.ok(roots.e.dead);
  assert.ok(!t.e.st.some((k) => k.nombre === "Prisión de Raíces"), "queda libre");
  assert.match(g.text(), /Las raíces se rompen/);
});

test("Chōzoku: purificar un Error de Anomalía tiene un 10 % de corromper a quien lo intenta", () => {
  const g = mesa(["Kuma"], [[6, 4]]), [t] = g.foes;
  g.x.e.abilities.push({ id: "purga", name: "Purga", tipo: "efecto", lado: "cualquiera", objetivo: "uno", alcance: 10, pa: 0, efectos: [{ cuando: "al_usar", a: "objetivo", hacer: [{ quitar_estado: "malos" }] }] });
  let n = 0;
  for (let i = 0; i < 300; i++) {
    t.e.st = [{ nombre: "Error de Anomalía", turnos: 5, malo: true }]; g.x.e.st = []; g.full(g.x);
    g.eng.use(g.x, g.x.e.abilities.length - 1, t.fid);
    if (g.x.e.st.some((k) => k.nombre === "Corrupción anómala")) n++;
    assert.ok(!t.e.st.length);
  }
  assert.ok(n > 5 && n < 80, "salió " + n + " de 300");
});

test("Hobbit: el Tributo Viviente gasta el tributo y su rango da la fuerza; el almacén saca a los que guardó", () => {
  const sin = mesa(["Hobbit"], [[6, 4]]);
  sin.x.e.abilities.filter((a) => /Tributo/.test(a.name)).forEach((a) => assert.equal(sin.eng.blocked(sin.x.e, a), ""));
  const s = ficha("Hobbit");
  s.inv = s.inv.filter((r) => r.uid !== "tributo");
  s.inv.push({ uid: "t2", item: "custom", cant: 2, custom: { id: "custom", nombre: "Tributo Dorado (rango 2)", tipo: "Comida", slot: "", bonos: [], habilidades: [], pasivas: [] } });
  s.monstruos = [{ id: "m1", nombre: "Monstruo gastronómico 1", stats: { FUE: 9, CON: 9, AGI: 9, DES: 9, INT: 9, SAB: 9, CAR: 9 }, max: 50, vida: 20 }];
  const x = playerFighter(1, s, lore), tributo = x.e.abilities.find((a) => /Tributo Viviente/.test(a.name));
  assert.equal(tributo.crea.pct, 20); assert.equal(tributo.item, "t2");
  const g = mesa(["Hobbit"], [[6, 4]]);
  g.x.e.abilities = x.e.abilities;
  g.go(/Tributo Viviente/, g.x);
  assert.equal(g.x.e.used.t2, 1, "gasta un tributo");
  assert.ok(g.S.fighters.some((y) => y.e.guardable && !y.e.guardado));
  g.go(/Sacar Monstruo gastronómico 1/, g.x);
  const m = g.S.fighters.find((y) => y.e.guardado === "m1");
  assert.deepEqual([m.e.cur.pv, g.eng.D(m.e).PV], [20, 50]);
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Sacar Monstruo/)]), /Ya está en la pelea/);
  const nada = ficha("Hobbit"); nada.inv = nada.inv.filter((r) => r.uid !== "tributo");
  assert.equal(playerFighter(1, nada, lore).e.abilities.find((a) => /Tributo/.test(a.name)).falta, "Necesitas un Tributo Dorado");
});

test("Shironezumi: fabrica en pelea las pociones que conoce y las hace llover sobre su grupo", () => {
  const pocion = [...lore.items.values()].find((i) => i.nombre === "Poción de Maná (A.C.)");
  lore.recipes.set(990001, { id: 990001, nombre: "Poción de prueba", ingredientes: [{ objeto: "Hierba de prueba", cant: 2 }], resultado: { objeto: pocion.nombre, cant: 1 } });
  const s = ficha("Shironezumi");
  s.recetas.push(990001);
  s.inv.push({ uid: "hierba", item: "custom", cant: 3, custom: { id: "custom", nombre: "Hierba de prueba", tipo: "Material", slot: "", bonos: [], habilidades: [], pasivas: [] } });
  const x = playerFighter(1, s, lore);
  const g = mesa(["Shironezumi", "Kuma"], [[8, 4]]);
  g.x.e.abilities = x.e.abilities;
  g.go(/Medicina de Emergencia: Poción/, g.x);
  assert.equal(g.x.e.used.hierba, 2);
  assert.ok(g.x.e.abilities.some((a) => a.tipo === "consumo" && a.name === "Usar " + pocion.nombre));
  assert.deepEqual(g.x.e.creados.map((c) => c.item), [pocion.id]);
  assert.match(g.eng.blocked(g.x.e, g.x.e.abilities[g.ab(/Medicina de Emergencia: Poción/)]), /faltan ingredientes/);
  const kuma = g.S.fighters[1];
  kuma.e.cur.pma = 0;
  g.go(/Lluvia de Elixires: Poción/, kuma);
  assert.equal(kuma.e.cur.pma, 15);
  lore.recipes.delete(990001);
});

test("Hada, Kōmori, Inu y Usagi: polvo diario, mordida fuera de combate y tiradas de rastreo y detección", () => {
  const h = ficha("Hada"), polvo = () => h.inv.find((r) => r.custom?.polvo).cant;
  assert.equal(polvo(), 100);
  current(h, lore);
  assert.equal(polvo(), 100, "una vez al día");
  h.polvoDia = hoy(Date.now() - 3 * DIA); current(h, lore);
  assert.equal(polvo(), 400);

  const k = ficha("Kōmori");
  k.cur.pv = 1;
  assert.match(applyOp(k, { op: "morder", extrae: 12 }, { dm: true, lore }), /recupera 4 PV/);
  assert.equal(k.cur.pv, 5);
  assert.throws(() => applyOp(ficha("Kuma"), { op: "morder", extrae: 12 }, { dm: true, lore }), /Kōmori/);
  assert.throws(() => applyOp(k, { op: "tirada", tipo: "rastreo" }, { dm: false, lore }), /no disponible/);

  assert.match(applyOp(ficha("Inu"), { op: "tirada", tipo: "rastreo" }, { dm: true, lore }), /^Tirada de rastreo: (\d+) ×3 = \d+$/);
  assert.match(applyOp(ficha("Usagi"), { op: "tirada", tipo: "deteccion" }, { dm: true, lore }), /^Tirada de detección: \d+ ×2 = \d+ · hasta 13 casillas$/);
  assert.match(applyOp(ficha("Kuma"), { op: "tirada", tipo: "rastreo" }, { dm: true, lore }), /^Tirada de rastreo: \d+$/);
});

// ---------- Notas de Diana (la DM) ----------
test("esquiva: solo a vida o muerte y una vez por pelea; Usagi, Hebi y Neko's conservan la suya", () => {
  const golpe = (g, base) => { const [t] = g.foes; t.e.abilities = [{ id: "x", name: "X", tipo: "verdadero", base: String(base), lado: "enemigo", objetivo: "uno" }]; g.full(t); g.eng.use(t, 0, g.x.fid); return g.S.pending[0]; };
  const g = mesa(["Kuma"], [[5, 4]], { esquiva: "1000000" }), pv = g.x.e.cur.pv;
  assert.equal(g.eng.canDodge(golpe(g, 5)), false);
  g.eng.settle(() => assert.fail("un golpe leve no se pregunta")); assert.equal(g.x.e.cur.pv, pv - 5);
  golpe(g, 5); g.eng.react(true); assert.equal(g.x.e.cur.pv, pv - 10, "pedirlo no sirve");
  g.x.e.st = [{ nombre: "Escudo", turnos: 9, escudo: 50 }];
  assert.equal(g.eng.canDodge(golpe(g, pv)), false, "el escudo lo salva"); g.S.pending = []; g.x.e.st = [];
  const p = golpe(g, pv); assert.equal(g.eng.canDodge(p), true); assert.equal(g.eng.preview(p).mortal, true); assert.equal(g.eng.preview(p).unica, true); assert.equal(g.eng.aiDodge(p), true);
  g.eng.react(true); assert.equal(g.x.e.cur.pv, pv - 10);
  assert.equal(g.eng.canDodge(golpe(g, pv)), false, "ya gastó la suya");
  for (const r of ["Usagi", "Hebi"]) { const u = mesa([r], [[5, 4]], { esquiva: "1000000" }); for (let i = 0; i < 2; i++) { assert.equal(u.eng.canDodge(golpe(u, 5)), true, r); u.eng.react(true); } }
  const n = mesa(["Neko’s"], [[5, 4]], { esquiva: "1000000" }); assert.equal(n.eng.canDodge(golpe(n, 5)), true); n.eng.react(true); assert.equal(n.eng.canDodge(golpe(n, 5)), false);
});

test("invocar: con un 20 salen el doble de fuertes; con un 1, nada. Beber también puede fallar", () => {
  const planta = (tirada, re = /^Planta Lanza/) => { const g = mesa(["Ninfa"], [[8, 4]], { tirada }); g.go(re, g.x); return [g, g.S.fighters.find((y) => y.summon)]; };
  const [a, normal] = planta("10"), [b, doble] = planta("20");
  for (const k of ["PV", "DEFF", "DEFM"]) assert.equal(b.eng.D(doble.e)[k], 2 * a.eng.D(normal.e)[k], k);
  assert.equal(doble.e.cur.pv, 2 * normal.e.cur.pv); assert.match(b.text(), /CRÍTICO! El doble de fuerte/);
  const dano = (g, y) => { g.full(y); g.eng.use(y, 0, g.foes[0].fid); const n = g.S.pending[0].lleno / g.S.pending[0].bruto; g.S.pending = []; return n; };
  assert.equal(dano(b, doble) / 2, 2 * dano(a, normal), "su ataque también es crítico aquí: 2 × 2");
  assert.equal(planta("1")[1], undefined);

  const bebe = (tirada) => { const g = mesa(["Ninfa"], [[8, 4]], { tirada }); g.x.e.abilities.push({ id: "c", name: "Usar Curita", tipo: "consumo", pa: 1, mana: 0, en: 0, lado: "yo", restore: { pv: 5, pma: 0, pe: 0 }, item: "u", cant: 3 }); g.x.e.cur.pv = 1; g.go(/^Usar Curita/); return [g.x.e.cur.pv, g.x.e.used.u]; };
  assert.deepEqual(["1", "10", "20"].map(bebe), [[1, 1], [6, 1], [11, 1]]);
});

test("pistolagrapadoras: gastan grapas, marcan y Six seguido de Seven hace 67 de daño verdadero", () => {
  const s = newSheet(), caja = lore.items.get(60);
  addItem(s, lore.items.get(61), 1); addItem(s, lore.items.get(62), 1); addItem(s, caja, 1);
  current(s, lore);
  assert.throws(() => applyOp(s, { op: "use", uid: s.inv.find((i) => i.item === 60).uid }, { dm: false, lore }), /munición/);
  for (const id of [61, 62]) applyOp(s, { op: "equip", uid: s.inv.find((i) => i.item === id).uid }, { dm: false, lore });
  assert.equal(Object.keys(s.equip).length, 2, "una en cada mano");
  const t = mesa(["Sin raza"], [[8, 4]], { fichas: [s] }), foe = t.foes[0], uid = s.inv.find((i) => i.item === 60).uid;
  const tiro = (re) => quita(foe, () => { t.go(re, foe); t.hit(); });
  const six = tiro(/Six/);
  assert.ok(foe.e.st.some((k) => k.nombre === "Six"));
  assert.equal(tiro(/Six/), six, "repetir Six no hace el combo");
  const combo = tiro(/Seven/);
  assert.ok(combo > 67 && !foe.e.st.some((k) => /Six|Seven/.test(k.nombre)), "67 además del disparo, y gasta las marcas");
  const solo = tiro(/Seven/);
  assert.equal(combo - solo, 67);
  assert.ok(foe.e.st.some((k) => k.nombre === "Seven"));
  assert.ok(tiro(/Six/) < 67, "el orden es Six y luego Seven");
  assert.equal(t.x.e.used[uid], 5);
  t.x.e.used[uid] = 67;
  assert.throws(() => t.go(/Six/, foe), /sin munición/);
  // La caja guarda los tiros que quedan; al agotarse, desaparece.
  const r = s.inv.find((i) => i.uid === uid);
  r.cant = 2; gastarItem(s, r, caja, 5);
  assert.deepEqual([r.cant, r.gastado], [2, 5]);
  gastarItem(s, r, caja, 70);
  assert.deepEqual([r.cant, r.gastado], [1, 8]);
  gastarItem(s, r, caja, 59);
  assert.ok(!s.inv.includes(r));
  assert.match(abilitiesOf(s, lore).find((a) => /Six/.test(a.name)).falta, /munición/);
});

test("armas y casco del Nivel 6: la lanza empiza, el casco atrapa, el Espresso Shooter gasta granos y la Cannoli-Nator dispara 1d10", () => {
  const con = (...ids) => {
    const s = newSheet();
    for (const id of ids) addItem(s, lore.items.get(id), 1);
    current(s, lore);
    for (const id of ids) if (lore.items.get(id).slot) applyOp(s, { op: "equip", uid: s.inv.find((i) => i.item === id).uid }, { dm: false, lore });
    return s;
  };
  const arma = (s) => abilitiesOf(s, lore).find((a) => String(a.id).startsWith("arma-"));
  // Lanza de Chizanida: 5d6 a 2 casillas; quien la recibe pierde el 30 % de movimiento e iniciativa durante 3 turnos.
  let s = con(97), t = mesa(["Sin raza"], [[6, 4], [7, 4]], { fichas: [s] }), foe = t.foes[0];
  assert.deepEqual([arma(s).base, arma(s).alcance, arma(s).pa, arma(s).en], ["5d6", 2, 1, 5]);
  const antes = t.eng.D(foe.e);
  t.go(/Lanza/, foe); t.hit();
  assert.equal(foe.e.st.find((k) => k.nombre === "Empizado")?.turnos, 3);
  assert.deepEqual([t.eng.D(foe.e).PM, t.eng.D(foe.e).INI], [Math.floor(antes.PM * 0.7), Math.floor(antes.INI * 0.7)]);
  t.full(t.x);
  assert.throws(() => t.go(/Lanza/, t.foes[1]), /no llega/, "a 3 casillas ya no alcanza");
  // Casco de Chizanida Pesado: +3 y +2 de defensa, y un 5 % de dejar inmóvil a quien golpea a su portador.
  s = con(98);
  assert.equal(pasivasOf(s, lore).find((p) => p.nombre === "Quesaraña").efectos[0].si.prob, 5);
  t = mesa(["Sin raza"], [[5, 4]], { fichas: [s] }); foe = t.foes[0];
  let atrapado = false;
  for (let i = 0; i < 800 && !atrapado; i++) { t.full(t.x); t.full(foe); t.eng.use(foe, 0, t.x.fid); t.hit(); atrapado = foe.e.st.some((k) => k.nombre === "Quesaraña" && k.inmovil); }
  assert.ok(atrapado, "el atacante acaba atrapado");
  // Espresso Shooter: 6d6 a 18 casillas por 2 PA y 5 de energía, y un grano del paquete (50) por disparo.
  s = con(105);
  assert.match(arma(s).falta, /munición: Paquete de Granos Pesados/);
  addItem(s, lore.items.get(103), 1);
  const granos = s.inv.find((i) => i.item === 103).uid;
  assert.deepEqual([arma(s).name, arma(s).base, arma(s).alcance, arma(s).pa, arma(s).en, arma(s).cant], ["Disparar Espresso Shooter", "6d6", 18, 2, 5, 50]);
  assert.throws(() => applyOp(s, { op: "use", uid: granos }, { dm: false, lore }), /munición/);
  t = mesa(["Sin raza"], [[22, 4], [23, 4]], { fichas: [s] });
  t.go(/Espresso/, t.foes[0]); t.hit();
  assert.equal(t.x.e.used[granos], 1);
  t.full(t.x);
  assert.throws(() => t.go(/Espresso/, t.foes[1]), /no llega/, "a 19 casillas ya no alcanza");
  // Cannoli-Nator: de 1 a 10 cannolis de 10d4 a 20 casillas, sin munición mientras Diana no diga otra cosa.
  s = con(149);
  assert.deepEqual([arma(s).name, arma(s).base, arma(s).golpes, arma(s).alcance, arma(s).pa, arma(s).en, arma(s).falta], ["Atacar con Cannoli-Nator", "10d4", "1d10", 20, 1, 5, undefined]);
  const vistos = new Set();
  for (let i = 0; i < 80; i++) { t = mesa(["Sin raza"], [[24, 4]], { fichas: [s] }); t.go(/Cannoli/, t.foes[0]); let n = 0; while (t.S.pending.length) { t.eng.react(false); n++; } vistos.add(n); }
  assert.ok(vistos.size > 3 && [...vistos].every((n) => n >= 1 && n <= 10), "golpes: " + [...vistos]);
});

test("el Heptaclípso suelta objetos que existen en el catálogo", () => {
  const h = [...lore.creatures.values()].find((c) => c.nombre === "Heptaclípso");
  for (const l of h.loot) assert.ok([...lore.items.values()].some((i) => i.nombre === l.objeto), l.objeto);
});

// ---------- objetos con mecánica propia (src/objetos.js) ----------
const conObjetos = (ids, equipa = []) => {
  const s = newSheet();
  for (const id of ids) addItem(s, lore.items.get(id), 1);
  current(s, lore);
  for (const id of equipa) applyOp(s, { op: "equip", uid: s.inv.find((i) => i.item === id).uid }, { dm: false, lore });
  current(s, lore);
  return s;
};
const tirador = (t, extra = {}) => { const k = t.foes[0]; k.e.abilities.push({ id: "flecha", name: "Flecha", tipo: "fisico", pa: 1, pm: 0, mana: 0, en: 0, base: "40", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno", alcance: 8, efectos: [], ...extra }); return k.e.abilities.length - 1; };

test("Espada de Micelunara: el quinto golpe impide recuperar energía y el sueño aguanta su propio golpe", () => {
  const t = mesa(["x"], [[5, 4]], { fichas: [conObjetos([51], [51])] }), foe = t.foes[0], tiene = (n) => foe.e.st?.some((k) => k.nombre === n);
  let dormido = false;
  for (let i = 1; i <= 5; i++) {
    const antes = tiene("Sueño");
    t.go(/Micelunara/, foe); t.hit();
    dormido ||= tiene("Sueño") && !antes;
    assert.equal(!!tiene("Infección de Micelunara"), i === 5, "golpe " + i);
  }
  for (let i = 0; i < 400 && !dormido; i++) { t.full(t.x); const antes = tiene("Sueño"); t.go(/Micelunara/, foe); t.hit(); dormido = tiene("Sueño") && !antes; }
  assert.ok(dormido, "duerme alguna vez");
  // Quien tiene la infección no gana energía ni bebiendo.
  const s = conObjetos([80]), u = mesa(["x"], [[9, 4]], { fichas: [s] });
  u.x.e.cur.pe = 1; u.x.e.st = [{ nombre: "Infección de Micelunara", turnos: 999, malo: true, sin_recuperar_en: true }];
  u.go(/Barrita/, u.x);
  assert.equal(u.x.e.cur.pe, 1);
  u.x.e.st = []; u.full(u.x); u.x.e.cur.pe = 1; u.x.e.used = {};
  u.go(/Barrita/, u.x);
  assert.equal(u.x.e.cur.pe, 16);
});

test("Escudo de Plástico: desvía un 5 % de los ataques a distancia de rareza baja, nunca los de cerca", () => {
  const prueba = (extra, n) => {
    const t = mesa(["x"], [[5, 4]], { fichas: [conObjetos([58], [58])] }), i = tirador(t, extra);
    for (let k = 0; k < n; k++) { t.full(t.foes[0]); t.full(t.x); t.S.log.length = 0; t.eng.use(t.foes[0], i, t.x.fid); t.hit(); if (/desvía el proyectil/.test(t.text())) return true; }
    return false;
  };
  assert.ok(prueba({}, 600));
  assert.ok(!prueba({ alcance: 1 }, 200), "cuerpo a cuerpo");
  assert.ok(!prueba({ rareza: "Superior" }, 200), "rareza mayor que la suya");
});

test("Botas Excalibur: devuelve el 10 % más 10 % por casilla, cuesta 1 PA y el 15 % de la vida, dos veces", () => {
  const t = mesa(["x"], [[8, 4]], { fichas: [conObjetos(["botas_excalibur"], ["botas_excalibur"])] }), foe = t.foes[0], i = tirador(t);
  assert.throws(() => t.go(/Excalibur/, t.x), /guarda 1 PA/);
  const ataca = () => { t.full(foe); t.full(t.x); t.eng.use(foe, i, t.x.fid); };
  ataca();
  const p = t.S.pending[0], pv = t.x.e.cur.pv, coste = Math.floor(t.eng.D(t.x.e).PV * 0.15), antes = foe.e.cur.pv;
  assert.equal(t.eng.preview(p).contra.vuelve, Math.floor(p.lleno * 0.5), "4 casillas: 50 %");
  assert.equal(t.eng.settle(() => null), false, "se detiene a preguntar");
  t.eng.react("contra");
  assert.equal(antes - foe.e.cur.pv, Math.floor(p.lleno * 0.5));
  assert.deepEqual([pv - t.x.e.cur.pv, t.x.e.cur.pa, t.S.pending.length], [coste, 19, 0]);
  ataca(); t.eng.react("contra");
  ataca();
  assert.equal(t.eng.counter(t.S.pending[0]), null, "solo dos veces");
  t.hit();
  // Con un 1 falla: paga y recibe el golpe.
  const u = mesa(["x"], [[8, 4]], { fichas: [conObjetos(["botas_excalibur"], ["botas_excalibur"])] }), j = tirador(u);
  u.eng.use(u.foes[0], j, u.x.fid);
  const q = u.S.pending[0], v = u.x.e.cur.pv, c = u.eng.counter(q).vida;
  const malo = engine(u.f, { ...lore, rules: { ...lore.rules, tirada: "1", esquiva: "0" } }, null);
  malo.react("contra");
  assert.equal(v - u.x.e.cur.pv, c + q.final);
  // De cerca no se puede.
  const w = mesa(["x"], [[5, 4]], { fichas: [conObjetos(["botas_excalibur"], ["botas_excalibur"])] }), k = tirador(w, { alcance: 1 });
  w.eng.use(w.foes[0], k, w.x.fid);
  assert.equal(w.eng.counter(w.S.pending[0]), null);
});

test("Tenis Aquí No Pasó Nada: cada acción devuelve el 10 % de sus PA; se junta, vuelve de uno en uno y nada sale gratis", () => {
  const con = (puestos) => {
    const t = mesa(["x"], [[5, 4]], { fichas: [conObjetos(["tenis_no_paso_nada"], puestos)] }), e = t.x.e;
    const i = e.abilities.push({ id: "pesada", name: "Pesada", tipo: "fisico", pa: 3, pm: 0, mana: 0, en: 0, base: "1", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno", alcance: 1, efectos: [] }) - 1;
    return { t, e, golpe: () => { const antes = e.cur.pa; t.eng.use(t.x, i, t.foes[0].fid); t.hit(); return antes - e.cur.pa; } };
  };
  const { t, e, golpe } = con(["tenis_no_paso_nada"]);
  assert.deepEqual([golpe(), golpe(), golpe()], [3, 3, 3], "los costes siguen enteros");
  assert.equal(e.ahorroPa, 90);
  assert.doesNotMatch(t.text(), /ahorró/);
  assert.equal(golpe(), 2, "a los 10 PA gastados vuelve uno");
  assert.equal(e.ahorroPa, 20);
  assert.match(t.text(), /recupera 1 PA por lo que ahorró/);
  // Lo ahorrado no sirve hasta completar 1 PA, y aguanta el cambio de ronda.
  e.cur.pa = 2;
  assert.throws(golpe, /PA/);
  t.eng.newRound(); t.full(t.x);
  assert.deepEqual([e.ahorroPa, golpe(), golpe(), golpe()], [20, 3, 3, 2]);
  // En la mochila no hacen nada.
  const sin = con([]);
  for (let k = 0; k < 6; k++) assert.equal(sin.golpe(), 3);
  assert.equal(sin.e.ahorroPa, undefined);
});

test("Carta del Tarot XVII: restaura a todo el grupo a 5 casillas y tiene 3 usos", () => {
  const s = conObjetos([87]), t = mesa(["x", "y"], [[9, 4]], { fichas: [s, conObjetos([])] });
  for (const x of t.S.fighters.slice(0, 2)) Object.assign(x.e.cur, { pv: 1, pma: 0, pe: 0 });
  t.go(/Estrella/, t.x);
  for (const x of t.S.fighters.slice(0, 2)) { const d = t.eng.D(x.e); assert.deepEqual([x.e.cur.pv, x.e.cur.pma, x.e.cur.pe], [d.PV, d.PMA, d.PE]); }
  const r = s.inv.find((i) => i.item === 87);
  for (const left of [2, 1]) { applyOp(s, { op: "use", uid: r.uid }, { dm: false, lore }); assert.equal(3 - r.gastado, left); }
  applyOp(s, { op: "use", uid: r.uid }, { dm: false, lore });
  assert.ok(!s.inv.includes(r));
});

test("Caja de Galletas: cada color tiene su cuenta, la verde cura el 40 % y el tiburón dura 3 turnos", () => {
  const s = conObjetos([88]), r = s.inv.find((i) => i.item === 88), t = mesa(["x", "y"], [[12, 4]], { fichas: [s, conObjetos([])] }), [x, y] = t.S.fighters;
  assert.throws(() => applyOp(s, { op: "use", uid: r.uid }, { dm: false, lore }), /durante una pelea/);
  x.e.cur.pv = y.e.cur.pv = 1;
  t.go(/Verde/, x);
  for (const k of [x, y]) assert.equal(k.e.cur.pv, 1 + Math.floor(t.eng.D(k.e).PV * 0.4));
  t.go(/Roja/, x);
  assert.match(t.text(), /Brando aparece/);
  t.go(/Roja/, x);
  assert.throws(() => t.go(/Roja/, x), /Ya no te quedan/);
  t.go(/Azul/, x);
  const tib = t.S.fighters.at(-1);
  assert.deepEqual([tib.e.cur.pv, tib.e.cur.pma, tib.e.auto, tib.side], [1000, 500, true, "A"]);
  for (let i = 0; i < 2; i++) t.eng.newRound();
  assert.ok(!tib.e.dead);
  t.eng.newRound();
  assert.ok(tib.e.dead);
  for (const [k, n] of Object.entries(x.e.used)) { const [, tipo] = k.split("#"); gastarItem(s, r, lore.items.get(88), n, tipo); }
  assert.deepEqual(r.gastos, { "galleta-verde": 1, "galleta-roja": 2, "galleta-azul": 1 });
  gastarItem(s, r, lore.items.get(88), 7, "galleta-azul");
  gastarItem(s, r, lore.items.get(88), 3, "galleta-verde");
  assert.ok(!s.inv.includes(r), "la caja vacía desaparece");
});

test("Collar Heptaclípso: hay que llevarlo puesto, da 6 o 7 usos y se activa de uno en uno", () => {
  const s = conObjetos([63]), r = s.inv.find((i) => i.item === 63), op = { op: "suerte", uid: r.uid }, ctx = { dm: false, lore };
  assert.throws(() => applyOp(s, op, ctx), /Equípalo/);
  applyOp(s, { op: "equip", uid: r.uid }, ctx);
  applyOp(s, op, ctx);
  assert.equal(s.suerte, 67);
  assert.ok([5, 6].includes(r.usos));
  assert.throws(() => applyOp(s, op, ctx), /Ya está activo/);
  let n = 1;
  for (; r.usos; n++) { delete s.suerte; applyOp(s, op, ctx); }
  assert.ok(n === 6 || n === 7);
  delete s.suerte;
  assert.throws(() => applyOp(s, op, ctx), /no le quedan/);
});

// ---------- lo que no dependía de Diana: Vampir, Hamusuta y Rakun ----------
test("Vampir: mezcla armas de sangre en un solo uso, las reparte y paga la suma", () => {
  const t = mesa(["Vampir"], [[8, 4], [8, 6]]), { x, foes: [a, b] } = t;
  const i = x.e.abilities.findIndex((k) => k.name === "Armamento de Sangre");
  x.e.cur.pv = 200;
  const antes = { ...x.e.cur };
  t.eng.act(x, { ab: i, target: a.fid, otros: [b.fid], cant: [3, 1, 1, 0] });
  assert.deepEqual([antes.pv - x.e.cur.pv, antes.pma - x.e.cur.pma, antes.pa - x.e.cur.pa], [105, 50, 4]);
  assert.deepEqual(t.S.pending.map((p) => [p.ab, p.tgt === a.fid ? "a" : "b"]), [["Espada Carmesí", "a"], ["Espada Carmesí", "b"], ["Espada Carmesí", "a"], ["Mazo Empalador", "b"], ["Lanza Hemorrágica", "a"]]);
  t.S.pending.length = 0; t.full(x);
  x.e.cur.pv = 60;
  assert.throws(() => t.eng.act(x, { ab: i, target: a.fid, cant: [0, 0, 0, 1] }), /PV para pagarla/);
  assert.equal(x.e.cur.pv, 60, "si no alcanza, no cobra nada");
  assert.deepEqual(t.eng.opciones(x, x.e.abilities[i]).lista.map((o) => o.max), [5, 2, 1, 0]);
});

test("Vampir: elige cuánta sangre carga el cañón y cuánto maná y energía convierte", () => {
  const t = mesa(["Vampir"], [[8, 4]]), { x, foes: [a] } = t, idx = (n) => x.e.abilities.findIndex((k) => k.name === n && !k.pasiva);
  const tira = (n) => { x.e.cur.pv = 90; t.S.pending.length = 0; t.eng.act(x, { ab: idx("Cañón de Sangre"), target: a.fid, cant: [n] }); assert.equal(x.e.cur.pv, 90 - n); return t.S.pending[0].bruto; };
  const uno = tira(10);
  assert.equal(tira(37) - uno, 27, "1 de daño más por cada PV de más");
  t.S.pending.length = 0;
  Object.assign(x.e.cur, { pv: 1, pma: 20, pe: 20 });
  t.eng.act(x, { ab: idx("Regeneración Sanguínea"), target: x.fid, cant: [7, 5] });
  assert.deepEqual([x.e.cur.pma, x.e.cur.pe, x.e.cur.pv], [13, 15, 13]);
});

test("Hamusuta: la personalidad decide la ruleta, dura 12 horas y el botón se tira con 1d10", () => {
  const s = ficha("Hamusuta"), ruletas = () => abilitiesOf(s, lore).filter((a) => /Ruleta/.test(a.name)).map((a) => a.name), ctx = { dm: false, lore };
  assert.deepEqual(ruletas(), ["Ruleta del Destino (adorable)"]);
  applyOp(s, { op: "dualidad" }, ctx);
  assert.deepEqual(ruletas(), ["Ruleta del Destino (Hámster del Mal)"]);
  assert.throws(() => applyOp(s, { op: "dualidad" }, ctx), /faltan 12 h/);
  s.dualidad.desde -= 12 * 36e5;
  applyOp(s, { op: "dualidad" }, ctx);
  assert.deepEqual(ruletas(), ["Ruleta del Destino (adorable)"]);
  assert.throws(() => applyOp(s, { op: "boton" }, ctx), /no disponible/);
  for (let i = 0; i < 60; i++) { const r = applyOp(s, { op: "boton" }, { dm: true, lore }), n = +/: (\d+) en/.exec(r)[1]; assert.ok(n >= 1 && n <= 10); assert.equal(/resiste/.test(r), n === 10); }
  assert.throws(() => applyOp(newSheet(), { op: "dualidad" }, ctx), /Solo un Hamusuta/);
});

test("Rakun: guarda hasta 50 tipos de materiales aparte, y siguen sirviendo para fabricar", () => {
  const s = ficha("Rakun"), ctx = { dm: false, lore };
  addItem(s, lore.items.get(56), 3); addItem(s, lore.items.get(79), 1);
  const chatarra = s.inv.find((r) => r.item === 56), curitas = s.inv.find((r) => r.item === 79);
  applyOp(s, { op: "almacen", uid: chatarra.uid }, ctx);
  assert.ok(chatarra.almacen);
  addItem(s, lore.items.get(56), 2);
  assert.equal(chatarra.cant, 5, "lo nuevo se apila en el almacén");
  assert.throws(() => applyOp(s, { op: "almacen", uid: curitas.uid }, ctx), /materiales y herramientas/);
  applyOp(s, { op: "almacen", uid: chatarra.uid }, ctx);
  assert.ok(!chatarra.almacen);
  for (let i = 0; i < 50; i++) s.inv.push({ uid: "m" + i, item: 52, cant: 1, almacen: true });
  assert.throws(() => applyOp(s, { op: "almacen", uid: chatarra.uid }, ctx), /ya guarda 50/);
  const otro = newSheet(); addItem(otro, lore.items.get(56), 1);
  assert.throws(() => applyOp(otro, { op: "almacen", uid: otro.inv.at(-1).uid }, ctx), /Solo un Rakun/);
});

test("perder PV máximos para siempre nunca deja a nadie sin vida máxima", () => {
  const { eng, S, go, full } = mesa(["Tenshi", "Kuma"], [[10, 4]]);
  const y = S.fighters[1];
  for (let i = 0; i < 12; i++) { S.fighters.forEach(full); go(/50 PV/, y); }
  assert.ok(eng.D(y.e).PV >= 1);
  const perdido = y.e.permanentes.reduce((n, b) => n - b.val, 0), limpia = { ...y.e, st: [], bonos: y.e.bonos.filter((b) => b.src !== "Reforzamiento Pecaminoso") };
  assert.ok(perdido <= derive(limpia, lore.formulas).PV, "no acumula más pérdida de la que tenía");
});

test("una habilidad que gasta los PM reserva los que necesita al acercarse", () => {
  const { eng, x, ab, foes } = mesa(["Washi"], [[10, 4]]);
  x.e.cur.pm = 6; // a 5 pasos: llegaría con 1 PM, pero la picada pide 2
  assert.equal(eng.reachPlan(x, ab(/Picada/), foes[0].fid), null);
  x.e.cur.pm = 7;
  assert.ok(eng.reachPlan(x, ab(/Picada/), foes[0].fid));
});

// Ariadna Core · fase 0. Mismo corte JSON que saveFight, junto con el mapa
// que en producción se guarda por separado. Solo se fijan las reglas del ensayo.
function reanudarMesa(g, cambios = {}, azar) {
  const { f, m } = JSON.parse(JSON.stringify({ f: g.f, m: g.m }));
  const S = f.state, field = battlefield(m, S);
  const rules = { ...lore.rules, tirada: "10", esquiva: "0", rescate: "0" };
  const eng = engine(f, { ...lore, rules, ...cambios }, field, { azar });
  return { f, m, S, eng, x: eng.byId(g.x.fid) };
}

test("Core: al reanudar un golpe pendiente, el escudo absorbe parte del daño una sola vez", () => {
  const g = mesa(["Kuma"], [[5, 4]]), [rival] = g.foes;
  g.x.e.st = [{ nombre: "Escudo", turnos: 2, escudo: 3 }];
  rival.e.abilities = [{ id: "prueba", name: "Prueba", tipo: "verdadero", base: "8", lado: "enemigo", objetivo: "uno" }];
  const pv = g.x.e.cur.pv;
  g.eng.use(rival, 0, g.x.fid);
  assert.equal(g.S.pending.length, 1);
  const h = reanudarMesa(g);
  assert.equal(h.eng.canDodge(h.S.pending[0]), false);
  h.eng.settle(() => assert.fail("golpe no mortal"));
  assert.equal(h.x.e.cur.pv, pv - 5);
  assert.equal(h.S.pending.length, 0);
  const fin = reanudarMesa(h);
  fin.eng.settle(() => assert.fail("sin reacciones pendientes"));
  assert.equal(fin.x.e.cur.pv, pv - 5);
  assert.equal(g.x.e.cur.pv, pv);
});

test("Core: el muro impide un paso sin gastar PM y la posición válida se conserva", () => {
  const g = mesa(["Kuma"], [[8, 4]]);
  const i = 4 * g.m.cols + 5;
  g.m.tiles = g.m.tiles.slice(0, i) + "w" + g.m.tiles.slice(i + 1);
  const h = reanudarMesa(g), pm = h.x.e.cur.pm;
  assert.throws(() => h.eng.walk(h.x, { x: 5, y: 4 }), /No llegas/);
  assert.equal(h.x.e.cur.pm, pm);
  assert.equal(h.eng.walk(h.x, { x: 4, y: 3 }), 1);
  const fin = reanudarMesa(h), token = fin.m.tokens.find(t => t.seat === 1);
  assert.deepEqual([token.x, token.y, fin.x.e.cur.pm], [4, 3, pm - 1]);
});

test("Core: se conserva el orden de iniciativa y la planta sigue ligada a su Ninfa", () => {
  const g = mesa(["Ninfa"], [[8, 4]]);
  g.go(/^Planta Lanza/, g.x);
  g.foes[0].e.stats = { ...g.foes[0].e.stats, AGI: 400 };
  g.eng.newRound();
  const h = reanudarMesa(g);
  assert.equal(h.S.order[0], g.foes[0].fid);
  assert.deepEqual(h.S.order, g.S.order);
  const plantas = h.S.fighters.filter(y => y.summon);
  assert.equal(plantas.length, 1);
  assert.equal(plantas[0].dueno, h.x.fid);
  assert.ok(h.eng.alive(plantas[0]));
});

test("Core: una victoria reanudada conserva el botín sin volver a sortearlo", () => {
  const g = mesa(["Kuma"], [[5, 4], [8, 4]]);
  const creatures = new Map(lore.creatures);
  creatures.set(pud.id, { ...pud, loot: [
    { objeto: "Monedas de plata", cantidad: 2, max: 2, probabilidad: 100 },
    { objeto: "Monedas de oro", cantidad: 1, max: 1, probabilidad: 0 }
  ] });
  g.foes[0].e.dead = true;
  g.foes[0].e.cur.pv = 0;
  g.foes[1].fled = true;
  const h = reanudarMesa(g, { creatures });
  h.eng.checkEnd();
  assert.equal(h.f.status, "loot");
  assert.deepEqual(h.S.loot.map(l => [l.cant, l.money]), [[2, 200]]);
  const fin = reanudarMesa(h, { creatures });
  fin.eng.checkEnd();
  assert.deepEqual(fin.S.loot, h.S.loot);
});

test("Core: guardar antes de un impacto mortal permite comparar defensa y esquiva sin mezclar estados", () => {
  const g = mesa(["Kuma"], [[5, 4]]), [rival] = g.foes;
  g.x.e.cur.pv = 1;
  rival.e.abilities = [{ id: "golpe", name: "Golpe", tipo: "fisico", base: "100", lado: "enemigo", objetivo: "uno" }];
  g.eng.use(rival, 0, g.x.fid);
  const rules = { ...lore.rules, tirada: "10", esquiva: "100", esquivaMeta: "50", rescate: "0" };
  const defensa = reanudarMesa(g, { rules }), esquiva = reanudarMesa(g, { rules });
  const [p] = defensa.S.pending;
  assert.ok(p.final > 0 && p.final < p.lleno, "la defensa física reduce el daño");
  assert.equal(defensa.eng.canDodge(p), true);
  defensa.eng.react(false);
  assert.equal(defensa.S.defeat, true);
  assert.deepEqual(defensa.S.loot, []);
  esquiva.eng.react(true);
  assert.equal(esquiva.x.e.cur.pv, 1);
  assert.equal(esquiva.f.status, "combat");
  assert.equal(esquiva.S.pending.length, 0);
  assert.equal(reanudarMesa(esquiva).x.e.esquivo, true);
  assert.equal(g.S.pending.length, 1);
});

// Ariadna Core · fase 1. Cada pelea tira de su propia fuente (engine(..., { azar })).
// anotada() envuelve una fuente y apunta cada dado pedido (n) con su resultado.
const anotada = (fuente) => { const vistos = []; const azar = (n) => { const v = fuente(n); vistos.push([n, v]); return v; }; azar.vistos = vistos; return azar; };

function golpeDeDados(base) {
  const g = mesa(["Kuma"], [[5, 4]]), [rival] = g.foes;
  rival.e.abilities = [{ id: "dados", name: "Dados", tipo: "verdadero", base, lado: "enemigo", objetivo: "uno" }];
  return g;
}
const golpear = (h) => { const rival = h.S.fighters.find((y) => y.e.abilities?.[0]?.id === "dados"); h.eng.use(rival, 0, h.x.fid); h.eng.settle(() => {}); return h; };
const textoDe = (h) => h.S.log.map((l) => l.text).join("\n");

test("Core fase 1: dos mesas con la misma semilla dan la misma pelea aunque otra tire en medio", () => {
  const g = golpeDeDados("3d6"), pv = g.x.e.cur.pv;
  const sa = anotada(azarDeSemilla(7)), sb = anotada(azarDeSemilla(7)), sc = anotada(azarDeSemilla(99));
  const a = reanudarMesa(g, {}, sa), b = reanudarMesa(g, {}, sb), c = reanudarMesa(g, {}, sc);
  golpear(a); golpear(c); golpear(b);
  assert.deepEqual(sb.vistos, sa.vistos);
  assert.deepEqual(b.S.log, a.S.log);
  assert.equal(b.x.e.cur.pv, a.x.e.cur.pv);
  assert.ok(a.x.e.cur.pv < pv, "el golpe hizo daño");
  assert.equal(g.x.e.cur.pv, pv, "la mesa original no cambia");
});

test("Core fase 1: cada mesa consume solo sus dados y el registro muestra los que eligió", () => {
  const g = golpeDeDados("3d6"), mira = anotada(azarDeSemilla(1));
  golpear(reanudarMesa(g, {}, mira));
  assert.deepEqual(mira.vistos.map(([n]) => n), [6, 6, 6], "con estas reglas el golpe solo pide su 3d6");
  const baja = azarDeLista([1, 1, 1]), alta = azarDeLista([6, 6, 6]);
  const x = reanudarMesa(g, {}, baja), y = reanudarMesa(g, {}, alta), pv = x.x.e.cur.pv;
  golpear(y); golpear(x);
  assert.deepEqual([baja.quedan(), alta.quedan()], [0, 0]);
  assert.equal(pv - x.x.e.cur.pv, 3);
  assert.equal(pv - y.x.e.cur.pv, 18);
  assert.match(textoDe(x), /3d6=1\+1\+1/);
  assert.match(textoDe(y), /3d6=6\+6\+6/);
});

test("Core fase 1: un dado de más se nota aunque el daño coincida", () => {
  const justo = azarDeLista([]);
  const a = golpear(reanudarMesa(golpeDeDados("2"), {}, justo)), pv = a.x.e.cur.pv;
  assert.equal(justo.consumidas(), 0);
  // Mismo daño, pero la fórmula pide un d4 que no cuenta: la lista preparada se queda corta.
  assert.throws(() => golpear(reanudarMesa(golpeDeDados("2 + 0 * d4"), {}, azarDeLista([]))), /d4 de más/);
  const sobra = golpear(reanudarMesa(golpeDeDados("2 + 0 * d4"), {}, azarDeLista([3])));
  assert.equal(sobra.x.e.cur.pv, pv);
});

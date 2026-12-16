// Las razas del catálogo: todas sus habilidades se pueden usar y las mecánicas principales dan los números de su carta.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { engine, playerFighter } from "../src/combat.js";
import { battlefield } from "../src/battlefield.js";
import { compile } from "../src/formula.js";
import { RACIALES, racialesDe } from "../src/raciales.js";
import { loadLore, newSheet, current, applyOp, basico, upgradeSheet, sheetFromTemplate } from "../src/rules.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8"));
const lore = loadLore(path.join(root, "lore/maple.json"), catalog);
const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
const raceId = (name) => [...lore.races.values()].find((r) => r.name === name).id;

function ficha(raza, stats = {}) {
  const s = newSheet();
  s.name = raza; Object.assign(s.stats, stats);
  if (raza === "Rakun") s.estructuras = [{ id: "torre", nombre: "Torre", max: 300, defensa: 30, viva: false }];
  current(s, lore);
  s.offer = [raceId(raza)];
  applyOp(s, { op: "choose", race: raceId(raza) }, { dm: false, lore });
  return s;
}
// Un jugador de cada raza pedida en la columna 4 y los enemigos donde se diga; nadie falla ni esquiva salvo que se pida.
function mesa(razas, foes, { tirada = "10", esquiva = "0", reglas = {}, stats = {} } = {}) {
  const rules = { ...lore.rules, tirada, esquiva, rescate: "0", ...reglas }, cols = 40, rows = 12, n = cols * rows;
  const m = { cols, rows, fog: "1".repeat(n), tiles: "a".repeat(n), props: "", vision: 1, tokens: [] };
  const S = { fighters: [], seats: razas.map((_, i) => i + 1), round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, grid: true };
  const f = { status: "combat", mode: "tactica", state: S }, field = battlefield(m, S), eng = engine(f, { ...lore, rules }, field);
  razas.forEach((r, i) => {
    const x = playerFighter(i + 1, ficha(r, stats), lore);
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
      g.x.e.reservas = { cinetica: 100, tormenta: 100, pesadillas: 1 };
      if (a.requiere) g.x.e.st.push({ nombre: a.requiere === "Armadura de" ? "Armadura de Luz" : a.requiere, turnos: 9, cupo: { pv: 5, pma: 5, pe: 5 }, con: g.S.fighters[1].fid, forma_arma: a.requiere === "Forma de arma" || undefined });
      if (a.objetivo_con) g.foes.forEach((y) => y.e.st.push({ nombre: "Miedo", turnos: 9 }));
      if (a.solo_con) g.S.fighters[1].e.name = "Planta";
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
  const t = mesa(["Tenshi"], [[5, 4]]); t.foes[0].e.abilities = [{ id: "x", name: "X", tipo: "verdadero", base: "1000", lado: "enemigo", objetivo: "uno" }];
  pega(t); assert.equal(t.x.e.cur.pv, 0); assert.ok(!t.x.e.dead); assert.ok(t.x.e.cur.pe < 5000);
  for (let i = 0; i < 12; i++) { t.full(t.foes[0]); if (t.f.status === "combat") pega(t); }
  assert.ok(t.x.e.dead);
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

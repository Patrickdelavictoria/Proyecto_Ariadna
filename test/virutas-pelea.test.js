// Las Virutas en pelea, según el documento de Diana: mansas hasta que las agreden, toda la bandada contra quien empezó y
// cuatro golpes básicos por turno. Con el motor a solas y con la mesa de verdad.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { battlefield } from "../src/battlefield.js";
import { playerFighter, tacticalFlow } from "../src/combat.js";
import { criaturaVisual } from "../src/chibi.js";
import { cleanCreature, overlay } from "../src/content.js";
import { engine } from "../src/motor.js";
import { loadLore, newSheet } from "../src/rules.js";
import { alcanzables } from "../src/mundo/lugar.js";
import { colorDe } from "../src/virutas.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lore = loadLore(path.join(root, "lore/maple.json"), JSON.parse(fs.readFileSync(path.join(root, "src/catalog.json"), "utf8")));
const viruta = lore.creatures.get(21), pudercerdo = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");

// Campo de 24 × 12 sin paredes: jugadores a la izquierda y criaturas a la derecha. Con «tirada» fija nadie falla ni duplica.
function campo({ jugadores = 1, virutas = 5, otras = [], auto = true, tirada = "10", nivel } = {}) {
  const m = { cols: 24, rows: 12, tiles: "a".repeat(288), props: ".".repeat(288), fog: "1".repeat(288), vision: 1, tokens: [] };
  const S = { fighters: [], order: [], turn: -1, round: 0, pending: [], log: [], loot: [], decl: {}, seq: 0, auto };
  const f = { status: "combat", mode: "tactica", state: S }, field = battlefield(m, S);
  const eng = engine(f, { ...lore, rules: { ...lore.rules, tirada, esquiva: "0", rescate: "0" } }, field);
  const pon = (x, t) => { S.fighters.push(x); m.tokens.push(t); return x; };
  const gente = Array.from({ length: jugadores }, (_, n) => {
    const x = playerFighter(n + 1, { ...newSheet(), creacion: undefined, name: "Prueba " + (n + 1), place: 1 }, lore);
    x.e.cur.pv = 5000; x.e.bonos.push({ stat: "PV", plano: 5000 });
    return pon(x, { id: "p" + n, kind: "player", seat: n + 1, x: 4, y: 3 + n * 2 });
  });
  const bandada = Array.from({ length: virutas }, (_, n) => pon(eng.spawn(viruta, "Viruta " + (n + 1), "B", { ...(nivel ? { nivel } : {}), meta: { token: "v" + n } }), { id: "v" + n, kind: "enemy", creature: 21, x: 7, y: 2 + n }));
  const extra = otras.map((cr, n) => pon(eng.spawn(cr, cr.nombre, "B", { meta: { token: "o" + n } }), { id: "o" + n, kind: "enemy", creature: cr.id, x: 12, y: 5 + n }));
  return { m, S, f, eng, field, gente, bandada, extra };
}
const basico = (x) => x.e.abilities.findIndex((a) => a.id === "golpe-basico");
const texto = (S) => S.log.map((l) => l.text).join("\n");
// Juega la ronda entera: a los jugadores les toca pasar, salvo lo que haga «turno».
function ronda({ eng, f, S }, turno = () => {}) {
  const n = S.round;
  for (let k = 0; k < 60 && f.status === "combat" && S.round === n; k++) {
    tacticalFlow(eng, f);
    const x = eng.current();
    if (!x?.seat) break;
    turno(x);
    tacticalFlow(eng, f);
    if (eng.current() === x) eng.advance();
  }
}
const empezar = (c) => { c.eng.newRound(); c.eng.advance(); };

test("Virutas en pelea · su ficha es la de Diana: cuatro PA, cinco PM y cuatro golpes", () => {
  const { eng, bandada } = campo(), d = eng.D(bandada[0].e);
  assert.deepEqual([Math.floor(d.PA), Math.floor(d.PM), viruta.especie.golpes], [4, 5, 4]);
  assert.equal(viruta.raza, "Bestia");
  assert.equal(Object.values(viruta.crecimiento).reduce((a, b) => a + b, 0), 4, "cuatro puntos por nivel");
});

test("Virutas en pelea · mientras nadie las toca pasan su turno solas y el DM no tiene nada que confirmar", () => {
  for (const auto of [true, false]) {
    const c = campo({ auto });
    empezar(c);
    const antes = c.m.tokens.map((t) => t.x + "," + t.y).join();
    for (let n = 0; n < 3; n++) ronda(c);
    assert.ok(c.S.round >= 3, "la pelea avanza: ronda " + c.S.round);
    assert.equal(c.S.plan, null);
    assert.equal(c.gente[0].e.cur.pv, 5000);
    assert.equal(c.m.tokens.map((t) => t.x + "," + t.y).join(), antes, "ni se acercan");
    assert.doesNotMatch(texto(c.S), /no actúa/, "sin llenar el registro");
  }
});

test("Virutas en pelea · si atacan a una, van todas contra quien empezó, con cuatro golpes cada una", () => {
  const c = campo({ jugadores: 2 }), [uno, dos] = c.gente;
  empezar(c);
  let pegado = false;
  const pega = (x) => { if (x === uno && !pegado) { pegado = true; c.eng.act(x, c.eng.reachPlan(x, basico(x), c.bandada[2].fid)); } };
  ronda(c, pega);
  assert.ok(pegado);
  assert.match(texto(c.S), /Toda la bandada se vuelve contra Prueba 1, que atacó primero/);
  assert.equal(texto(c.S).match(/se vuelve contra/g).length, 1, "se dice una vez");
  assert.ok(c.bandada.every((x) => x.e.contra === uno.fid));
  const antes = uno.e.cur.pv, k = c.S.log.length;
  ronda(c); ronda(c);
  const golpes = c.S.log.slice(k).filter((l) => /^Viruta \d usa Golpe/.test(l.text));
  assert.ok(golpes.length >= 5 && golpes.every((l) => l.text.includes("(4 golpes)")), golpes[0]?.text);
  assert.ok(uno.e.cur.pv < antes, "a quien empezó le duele");
  assert.equal(dos.e.cur.pv, 5000, "al otro no lo tocan");
  // Otro jugador se suma: siguen contra el primero.
  ronda(c, (x) => { if (x === dos) c.eng.act(x, c.eng.reachPlan(x, basico(x), c.bandada[0].fid)); });
  assert.ok(c.bandada.filter((x) => !x.e.dead).every((x) => x.e.contra === uno.fid));
  // Si quien empezó cae, se calman hasta que alguien vuelva a agredirlas.
  uno.e.dead = true;
  const m = c.S.log.length;
  ronda(c);
  assert.equal(c.S.log.slice(m).filter((l) => /^Viruta \d usa/.test(l.text)).length, 0);
  ronda(c, (x) => { if (x === dos) c.eng.act(x, c.eng.reachPlan(x, basico(x), c.bandada[0].fid)); });
  assert.ok(c.bandada.filter((x) => !x.e.dead).every((x) => x.e.contra === dos.fid));
});

test("Virutas en pelea · gastan un PA por golpe: con menos PA pegan menos veces", () => {
  const c = campo({ virutas: 1 }), [v] = c.bandada, i = basico(v);
  empezar(c);
  v.e.cur.pa = 4;
  assert.deepEqual([c.eng.shape(v, v.e.abilities[i]).golpes, c.eng.cost(v, v.e.abilities[i] && c.eng.shape(v, v.e.abilities[i])).pa], [4, 4]);
  v.e.cur.pa = 2;
  assert.deepEqual([c.eng.shape(v, v.e.abilities[i]).golpes, c.eng.shape(v, v.e.abilities[i]).pa], [2, 2]);
  assert.equal(c.eng.canPay(v.e, v.e.abilities[i]), true);
  v.e.cur.pa = 0;
  assert.equal(c.eng.canPay(v.e, v.e.abilities[i]), false);
  // Los demás siguen con un golpe por uso.
  const [p] = c.gente;
  p.e.cur.pa = 4;
  assert.equal(c.eng.shape(p, p.e.abilities[basico(p)]).golpes, 1);
});

test("Virutas en pelea · otra criatura no se contagia, y lo que hace una invocación lo empezó quien la mandó", () => {
  const c = campo({ otras: [pudercerdo] }), [p] = c.gente, [cerdo] = c.extra;
  empezar(c);
  ronda(c);
  assert.ok(p.e.cur.pv < 5000 || c.m.tokens.find((t) => t.id === "o0").x < 12, "el Pudercerdo pelea como siempre");
  assert.ok(c.bandada.every((x) => c.eng.agresor(x) === null), "las Virutas siguen tranquilas");
  assert.equal(c.eng.agresor(cerdo), undefined);
  assert.equal(c.eng.agresor(p), undefined);
  // Una planta del jugador las ataca.
  const bicho = c.eng.spawn(pudercerdo, "Mascota", "A", { meta: { token: "i", summon: true, dueno: p.fid } });
  c.S.fighters.push(bicho);
  c.m.tokens.push({ id: "i", kind: "ally", x: 8, y: 3 });
  bicho.e.cur.pa = 5; bicho.e.cur.pm = 5;
  c.eng.act(bicho, c.eng.reachPlan(bicho, basico(bicho), c.bandada[0].fid));
  assert.ok(c.bandada.every((x) => x.e.contra === p.fid));
  // Una Viruta que obedece a alguien no es mansa: pelea con su bando.
  const suya = c.eng.spawn(viruta, "Viruta de Prueba", "A", { meta: { summon: true, dueno: p.fid } });
  assert.equal(c.eng.agresor(suya), undefined);
});

test("Virutas en pelea · botín: con cada nivel de más sube el 1 % de lo raro y sueltan una Pelusa más", () => {
  const cuenta = (nivel, veces) => {
    let pelusas = 0, hilos = 0;
    for (let n = 0; n < veces; n++) {
      const c = campo({ virutas: 1, nivel });
      empezar(c);
      Object.assign(c.bandada[0].e, { dead: true });
      c.eng.checkEnd();
      for (const l of c.S.loot) if (/Pelusa/.test(l.nombre)) pelusas += l.cant; else hilos += l.cant;
    }
    return [pelusas / veces, hilos / veces];
  };
  assert.equal(cuenta(1, 20)[0], 1);
  assert.equal(cuenta(5, 20)[0], 5);
  // Nivel 100 para no depender de la suerte: 1 % + 99 % es seguro, pero sigue siendo uno.
  assert.deepEqual(cuenta(100, 5), [100, 1]);
});

test("Catálogo · editar la Viruta no le quita la conducta de su especie", () => {
  const editada = cleanCreature({ ...viruta, especie: { mansa: false }, descripcion: "Otra" }, viruta, 21, new Set());
  assert.equal(editada.descripcion, "Otra");
  assert.deepEqual(editada.especie, viruta.especie, "no se cambia desde la página");
  const { especie, ...vieja } = editada;
  const junto = overlay(lore, [], [{ type: "creature", key: "21", data: JSON.stringify(vieja) }]).lore.creatures.get(21);
  assert.deepEqual([junto.descripcion, junto.especie], ["Otra", viruta.especie], "una edición antigua toma la del original");
});

test("Virutas · las hay blancas y ceniza: mismos datos, otro color, y cada una conserva el suyo", () => {
  const cuenta = {};
  for (let n = 0; n < 4000; n++) { const c = colorDe({ id: "t" + n }, viruta); cuenta[c] = (cuenta[c] || 0) + 1; }
  assert.deepEqual(Object.keys(cuenta).sort(), ["blanca", "ceniza", "negra"]);
  assert.ok(cuenta.negra / 4000 > .75 && cuenta.blanca / 4000 > .07 && cuenta.ceniza / 4000 > .07, JSON.stringify(cuenta));
  assert.equal(colorDe({ id: "t1", color: "blanca" }, viruta), "blanca");
  assert.equal(colorDe({ id: "t1" }, pudercerdo), "");
  for (const c of Object.keys(cuenta)) {
    const { url } = criaturaVisual(21, null, c).anims.quieto;
    assert.equal(url.includes(c), c !== "negra");
    assert.ok(fs.existsSync(path.join(root, url)), url);
  }
});

// ---------- con la mesa de verdad ----------
async function conPelea(datos = {}) {
  const mesa = await mesaViva({ jugadores: 1, semilla: 5 }), [x, y] = await claro(mesa), m = await mesa.mapa();
  const id = m.tokens.find((t) => t.bandada).bandada, sitios = alcanzables({ ...m, tokens: [] }, { x, y }, 3), suyas = m.tokens.filter((t) => t.bandada === id);
  suyas.forEach((t, k) => Object.assign(t, { x: sitios[k].x, y: sitios[k].y }));
  await mesa.sql("UPDATE maps SET tokens=? WHERE place=1", JSON.stringify(m.tokens)).run();
  await mesa.colocar({ 1: [x, y - 3] });
  const r = await mesa.api(19, { kind: "map", place: 1, op: "fight", mode: "tactica", tokens: [suyas[2].id], auto: true, ...datos });
  assert.equal(r.status, 200, r.data.error);
  const op = async (b, seat = 19) => { const q = await mesa.api(seat, { kind: "fight", fight: r.data.fights[0].id, ...b }); assert.equal(q.status, 200, q.data.error); return q.data; };
  return { mesa, id, suyas, pelea: r.data.fights[0], op };
}

test("Virutas en pelea · elegir a una mete a la bandada entera, y si el DM cierra la pelea las que quedan se van vivas", async () => {
  const { mesa, id, suyas, pelea, op } = await conPelea();
  assert.deepEqual(pelea.fighters.filter((x) => x.side === "B").map((x) => x.token).sort(), suyas.map((t) => t.id).sort());
  const visto = (await mesa.api(1, { kind: "state" })).data.map.tokens, dibujo = (x) => x.sprite.anims.quieto.url;
  for (const x of pelea.fighters.filter((k) => k.side === "B")) assert.equal(dibujo(x), dibujo(visto.find((t) => t.id === x.token)), "en la pelea es del mismo color que en el mapa");
  const fin = (await op({ op: "finish" })).fights[0];
  assert.equal(fin.status, "loot");
  assert.deepEqual(fin.loot, []);
  assert.ok(fin.fighters.filter((x) => x.side === "B").every((x) => x.fled && !x.dead));
  await op({ op: "close", xp: 0 });
  assert.equal((await mesa.mapa()).tokens.filter((t) => t.bandada === id).length, 5);
  mesa.cerrar();
});

test("Virutas en pelea · modo declarado: si las agreden antes de su turno, contestan en esa misma ronda", async () => {
  for (let n = 0, visto = false; !visto; n++) {
    assert.ok(n < 12, "alguna vez el jugador actúa antes que ellas");
    const { mesa, suyas, pelea, op } = await conPelea({ mode: "declarada" }), yo = pelea.fighters.find((x) => x.seat === 1);
    const golpe = yo.abilities.find((a) => a.name === "Golpe"), a = pelea.fighters.find((x) => x.token === suyas[2].id);
    // Sin agredirlas, la ronda pasa sin que nadie haga nada.
    let d = await op({ op: "resolve" });
    assert.doesNotMatch(d.fights[0].log.map((l) => l.text).join("\n"), /Viruta \d+ (usa|no actúa)/);
    await op({ op: "declare", fid: yo.fid, accion: "atacar", ab: golpe.i, target: a.fid }, 1);
    d = await op({ op: "resolve" });
    const log = d.fights[0].log.map((l) => l.text), k = log.findIndex((t) => /se vuelve contra/.test(t));
    if (k >= 0 && log.slice(k).some((t) => /^Viruta \d+ usa Golpe/.test(t))) visto = true;
    mesa.cerrar();
  }
});

test("Mimics · el nivel de más que da su contenedor llega a la pelea", async () => {
  const mesa = await mesaViva({ jugadores: 1, semilla: 5 }), [x, y] = await claro(mesa), m = await mesa.mapa();
  await mesa.colocar({ 1: [x, y] });
  const { tokens } = await mesa.mapa(), hueco = alcanzables({ ...m, tokens }, { x, y }, 3).at(-1);
  tokens.push({ id: "mimic", kind: "enemy", creature: 24, name: "Cartomimic", nivel: 6, x: hueco.x, y: hueco.y });
  await mesa.sql("UPDATE maps SET tokens=? WHERE place=1", JSON.stringify(tokens)).run();
  const r = await mesa.api(19, { kind: "map", place: 1, op: "fight", mode: "tactica", tokens: ["mimic"] });
  assert.equal(r.status, 200, r.data.error);
  const S = JSON.parse((await mesa.sql("SELECT state FROM fights").first()).state), e = S.fighters.find((k) => k.token === "mimic").e;
  assert.equal(e.nivel, 6);
  assert.equal(e.abilities.at(-1).base, "1d6", "su golpe es el de nivel 6");
  mesa.cerrar();
});

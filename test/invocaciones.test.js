// Torretas de la Ninfa y demás invocaciones: elegir la casilla, disparo, límites, limpieza y arte reemplazable.
import vm from "node:vm";
import {engine} from "../src/motor.js";
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { loadInvocaciones, slugDe } from "../src/invocaciones.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test", place = 1;

// Sakury, ya Ninfa, contra un Pudercerdo. «tirada» fija el d20; nadie esquiva.
async function setup({ mode = "tactica", tirada = "10", invocacionesDir, quien = "Sakury", antes } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-inv-")), raw = JSON.parse(fs.readFileSync(path.join(root, "lore/maple.json"), "utf8"));
  raw.rules = { ...raw.rules, esquiva: "0", rescate: "0", tirada };
  fs.writeFileSync(path.join(dir, "lore.json"), JSON.stringify(raw));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: dir, loreFile: path.join(dir, "lore.json"), ...(invocacionesDir ? { invocacionesDir } : {}) });
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(crypto.createHash("sha256").update(token).digest("base64url"), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const api = async (cookie, body, status = 200) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    const data = await res.json();
    assert.equal(res.status, status, data.error || JSON.stringify(body));
    return data;
  };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2"), state = (who = p1) => api(who, { kind: "state", mapPlace: place });
  const sheet = async (b) => api(dm, { kind: "sheet", player: 1, rev: (await state(dm)).sheets[1].rev, ...b });
  let s = await state(dm);
  await sheet({ op: "adopt", template: s.templates.find((t) => t.name.startsWith(quien)).id });
  if (antes) await antes(sheet);
  await sheet({ op: "move", place });
  s = await state(dm);
  await api(dm, { kind: "map", place, op: "move", token: s.map.tokens.find((t) => t.seat === 1).id, x: 64, y: 18 });
  await api(dm, { kind: "fight", op: "create", mode, place, players: [1], enemies: [{ creature: s.catalog.creatures.find((c) => c.nombre === "Pudercerdo").id, nivel: 3 }] });
  const fight = async (who = p1) => (await state(who)).fights[0];
  const act = async (b, who = p1, status = 200) => { const f = await fight(); const r = await api(who, { kind: "fight", fight: f.id, rev: f.rev, ...b }, status); return r.fights?.[0] || r; };
  const me = (f) => f.fighters.find((x) => x.seat === 1), ab = (f, name) => me(f).abilities.find((a) => a.name === name);
  return { DB, app, p1, dm, state, fight, act, me, ab, api, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
const cell = (i, cols) => ({ x: i % cols, y: Math.floor(i / cols) });

test("torretas: se colocan en la casilla elegida, disparan solas y se retiran al cerrar", async () => {
  const g = await setup();
  await g.act({ op: "auto", on: true }, g.dm);
  let f = await g.fight(), map = (await g.state()).map;
  const pea = g.ab(f, "Planta Lanzaguisantes"), mine = map.tokens.find((t) => t.seat === 1);
  assert.ok(pea.spots.length > 0, "el jugador recibe las casillas libres");
  assert.equal(g.ab(f, "Golpe").spots, undefined, "solo las invocaciones llevan casillas");
  for (const i of pea.spots) { const c = cell(i, map.cols); assert.ok(Math.max(Math.abs(c.x - mine.x), Math.abs(c.y - mine.y)) <= 2); assert.ok(!map.tokens.some((t) => t.x === c.x && t.y === c.y)); }

  // Casillas que no valen: sin gastar nada.
  const antes = { pa: g.me(f).pa, pma: g.me(f).pma };
  for (const bad of [{ x: mine.x, y: mine.y }, { x: mine.x + 9, y: mine.y }, { x: -1, y: 3 }]) await g.act({ op: "use", ab: pea.i, target: g.me(f).fid, ...bad }, g.p1, 400);
  f = await g.fight();
  assert.deepEqual({ pa: g.me(f).pa, pma: g.me(f).pma }, antes);

  const spot = cell(pea.spots.at(-1), map.cols);
  f = await g.act({ op: "use", ab: pea.i, target: g.me(f).fid, approach: true, ...spot });
  map = (await g.state()).map;
  const plant = f.fighters.find((x) => x.auto), tok = map.tokens.find((t) => t.id === plant.token);
  assert.deepEqual([tok.x, tok.y], [spot.x, spot.y]);
  assert.equal(g.me(f).pma, antes.pma - 20);
  assert.ok(plant.torreta && plant.tiro?.url, "dispara desde su sitio y con su dibujo");
  assert.ok(tok.sprite?.anims.quieto.url, "el mapa recibe su dibujo");
  assert.ok(!g.ab(f, "Planta Lanzaguisantes").spots.includes(spot.y * map.cols + spot.x), "esa casilla ya no está libre");

  // Sin casilla (pantallas antiguas) sigue apareciendo al lado.
  f = await g.act({ op: "use", ab: pea.i, target: g.me(f).fid });
  assert.equal(f.fighters.filter((x) => x.auto).length, 2);

  for (let i = 0; i < 30 && f.status === "combat"; i++) f = await g.act(f.pending ? { op: "dodge", esquivar: false } : { op: "end" });
  assert.equal(f.status, "loot", "las plantas ganan solas");
  const disparo=f.fx.findIndex(e=>e.type==="attack" && f.fighters.some(x=>x.torreta && x.fid===e.from));
  assert.ok(disparo>=0);
  const secuencia=f.fx.slice(disparo,disparo+3);
  assert.deepEqual(secuencia.map(e=>e.type),["attack","guard","hit"]);
  assert.ok(secuencia.every(e=>e.from===secuencia[0].from && e.to===secuencia[0].to));
  assert.ok(f.log.some((l) => /Planta lanzaguisantes de Sakury usa Guisantes \(2 golpes\)/.test(l.text)));
  assert.deepEqual([tok.x, tok.y], (({ x, y }) => [x, y])((await g.state()).map.tokens.find((t) => t.id === plant.token)), "no se mueven");
  await g.act({ op: "close", xp: 0 }, g.dm);
  assert.equal((await g.state(g.dm)).map.tokens.some((t) => t.kind === "ally"), false);
  g.done();
});

test("torretas: un 1 natural gasta la acción sin plantar y hay un máximo por persona", async () => {
  const g = await setup({ tirada: "1" });
  let f = await g.fight(), map = (await g.state()).map;
  const col = g.ab(f, "Lanzadora de Coles"), pma = g.me(f).pma;
  f = await g.act({ op: "use", ab: col.i, target: g.me(f).fid, ...cell(col.spots[0], map.cols) });
  assert.equal(f.fighters.some((x) => x.auto), false);
  assert.equal(g.me(f).pma, pma - 30);
  g.done();

  const h = await setup();
  f = await h.fight();
  const use = { op: "use", ab: h.ab(f, "Planta Lanzaguisantes").i, target: h.me(f).fid };
  for (let i = 0; i < 3; i++) f = await h.act(use);
  assert.equal(f.fighters.filter((x) => x.auto).length, 3);
  assert.match((await h.act(use, h.p1, 400)).error, /máximo/);
  h.done();
});

test("torretas en modo declarado: la casilla se declara y, si se ocupa, se usa la libre más cercana", async () => {
  const g = await setup({ mode: "declarada" });
  let f = await g.fight(), map = (await g.state()).map;
  const pea = g.ab(f, "Planta Lanzaguisantes"), spot = cell(pea.spots[0], map.cols), d = { op: "declare", fid: g.me(f).fid, accion: "atacar", ab: pea.i, target: g.me(f).fid, esquivar: "no" };
  await g.act({ ...d, x: 0, y: 0 }, g.p1, 400);
  f = await g.act({ ...d, ...spot });
  assert.deepEqual([f.decl[g.me(f).fid].x, f.decl[g.me(f).fid].y], [spot.x, spot.y]);
  f = await g.act({ op: "resolve" }, g.dm);
  const at = async (n) => { const x = (await g.fight()).fighters.filter((y) => y.auto)[n]; const t = (await g.state()).map.tokens.find((k) => k.id === x.token); return [t.x, t.y]; };
  assert.deepEqual(await at(0), [spot.x, spot.y]);
  // Declara otra casilla y el DM deja algo encima antes de resolver.
  f = await g.fight();
  const otra = cell(g.ab(f, "Planta Lanzaguisantes").spots[0], map.cols);
  await g.act({ ...d, ...otra });
  await g.api(g.dm, { kind: "map", place, op: "add", tokenKind: "object", name: "Caja", ...otra });
  await g.act({ op: "resolve" }, g.dm);
  const [x, y] = await at(1);
  assert.notDeepEqual([x, y], [otra.x, otra.y]);
  g.done();
});

test("estructuras del Rakun: siguen vivas tras la pelea con sus PV, salen gratis otro día y se pierden si las destruyen", async () => {
  const g = await setup({ quien: "Blue", antes: (sheet) => sheet({ op: "estructura", nombre: "Torre", pv: 50 }) });
  const ficha = async () => (await g.state()).sheets[1], otra = async () => { const s = await g.state(g.dm); await g.api(g.dm, { kind: "fight", op: "create", mode: "tactica", place, players: [1], enemies: [{ creature: s.catalog.creatures.find((c) => c.nombre === "Pudercerdo").id, nivel: 3 }] }); };
  const cierra = async () => { await g.act({ op: "finish" }, g.dm); await g.act({ op: "close", xp: 0 }, g.dm); };
  let f = await g.fight();
  const a = g.ab(f, "Ladrillo Dorado: Torre"), pv = g.me(f).pv;
  assert.equal(a.vida, 8);
  f = await g.act({ op: "use", ab: a.i, target: g.me(f).fid });
  const t = f.fighters.find((x) => x.auto);
  assert.equal(pv - g.me(f).pv, 8); assert.ok(t.pv > 150);
  await cierra();
  const [e] = (await ficha()).estructuras;
  assert.equal(e.viva, true); assert.ok(e.vida > 0 && e.vida <= t.pv);
  await otra(); f = await g.fight();
  const saca = g.ab(f, "Sacar Torre");
  assert.deepEqual([saca.pa, saca.mana, saca.vida], [0, 0, 0]);
  f = await g.act({ op: "use", ab: saca.i, target: g.me(f).fid });
  assert.equal(f.fighters.find((x) => x.auto).pv, e.vida, "conserva el daño");
  // La destruyen: se marca caída en la pelea guardada y, al cerrar, deja libre su hueco.
  const row = await g.DB.prepare("SELECT id,state FROM fights WHERE status='combat'").first(), S = JSON.parse(row.state);
  S.fighters.find((x) => x.e.estructura).e.dead = true;
  await g.DB.prepare("UPDATE fights SET state=? WHERE id=?").bind(JSON.stringify(S), row.id).run();
  await cierra(); assert.deepEqual((await ficha()).estructuras, []);
  g.done();
});

test("arte de invocaciones: se sirve, se cuentan los cuadros y lo que falta o está roto no rompe nada", async () => {
  assert.equal(slugDe("Árbol santuario"), "arbol-santuario");
  const art = loadInvocaciones(path.join(root, "media/invocaciones"));
  for (const k of ["planta-lanzaguisantes", "lanzadora-de-coles"]) assert.ok(art.get(k).sprite.anims.quieto.frames === 4 && art.get(k).tiro, k);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-arte-")), sub = (n) => { fs.mkdirSync(path.join(dir, n), { recursive: true }); return path.join(dir, n); };
  fs.writeFileSync(path.join(sub("planta-lanzaguisantes"), "quieto.png"), "esto no es un png");
  fs.copyFileSync(path.join(root, "media/invocaciones/lanzadora-de-coles/quieto.png"), path.join(sub("abeja-obrera"), "quieto.png"));
  fs.writeFileSync(path.join(dir, "ajustes.json"), "{ roto");
  const { warn } = console; console.warn = () => {};
  let g;
  try {
    const own = loadInvocaciones(dir);
    assert.equal(own.has("planta-lanzaguisantes"), false, "un archivo dañado se ignora");
    assert.equal(own.get("abeja-obrera").sprite.anims.quieto.frames, 4, "sin ajustes, los cuadros salen del tamaño");
    assert.equal(loadInvocaciones(path.join(dir, "no-existe")).size, 0);
    g = await setup({ invocacionesDir: dir });
  } finally { console.warn = warn; }
  let f = await g.fight();
  f = await g.act({ op: "use", ab: g.ab(f, "Planta Lanzaguisantes").i, target: g.me(f).fid });
  const plant = f.fighters.find((x) => x.auto);
  assert.equal(plant.tiro, undefined);
  assert.equal((await g.state()).map.tokens.find((t) => t.id === plant.token).sprite, null, "sin dibujo: la pantalla usa la inicial");

  const url = art.get("planta-lanzaguisantes").sprite.anims.quieto.url, res = await g.app.fetch(new Request(origin + url));
  assert.equal(res.status, 200); assert.equal(res.headers.get("content-type"), "image/png");
  assert.doesNotMatch(await (await g.app.fetch(new Request(origin + "/media/invocaciones/ajustes.json"))).text(), /_nota/, "los ajustes no se publican");
  g.done(); fs.rmSync(dir, { recursive: true, force: true });
});

test("Sakury ve los usos de Esteroides y necesita una planta viva", async t => {
  const g = await setup();
  t.after(g.done);
  let f = await g.fight();
  const buff = () => g.ab(f,"Esteroides Vegetales");
  assert.equal(buff().blocked,"Sin plantas vivas");
  assert.equal(buff().usable,false);
  assert.equal(buff().usos,10);
  f = await g.act({op:"use",ab:g.ab(f,"Planta Lanzaguisantes").i,target:g.me(f).fid});
  const plant = f.fighters.find(x=>x.torreta);
  assert.ok(buff().usable);
  assert.ok(buff().targets.includes(plant.fid));
  f = await g.act({op:"use",ab:buff().i,target:plant.fid});
  assert.equal(buff().usos,9);
  assert.ok(f.fighters.find(x=>x.torreta).st.includes("Esteroides"));
  assert.equal(buff().usable,false);
  assert.match(buff().blocked,/una sola dosis/);
  await g.act({op:"use",ab:buff().i,target:plant.fid},g.p1,400);
  f = await g.act({op:"use",ab:g.ab(f,"Planta Lanzaguisantes").i,target:g.me(f).fid});
  const segunda = f.fighters.find(x=>x.torreta && x.fid!==plant.fid);
  assert.deepEqual(buff().targets,[segunda.fid]);
  assert.equal(buff().usos,9);
  f = await g.act({op:"use",ab:buff().i,target:segunda.fid});
  assert.equal(buff().usos,8);
  const row = await g.DB.prepare("SELECT state FROM fights WHERE id=?").bind(f.id).first();
  const state = JSON.parse(row.state), planta=state.fighters.find(x=>x.fid===plant.fid);
  assert.equal(planta.e.dosisVegetal,true);
  const eng=engine({state,status:"combat"},JSON.parse(fs.readFileSync(path.join(root,"lore/maple.json"))));
  const ninfa=state.fighters.find(x=>x.seat===1), ab=ninfa.e.abilities[buff().i];
  planta.e.st=[];
  assert.equal(eng.targetsFor(ninfa,ab).length,0);
  delete planta.e.dosisVegetal;
  planta.e.st=[{nombre:"Agotamiento"}];
  assert.equal(eng.targetsFor(ninfa,ab).length,0);
});

test("Sakury caída no termina la pelea mientras viva su torreta", async t => {
  const g = await setup();
  t.after(g.done);
  let f = await g.fight();
  f = await g.act({op:"use",ab:g.ab(f,"Planta Lanzaguisantes").i,target:g.me(f).fid});
  const row = await g.DB.prepare("SELECT state FROM fights WHERE id=?").bind(f.id).first();
  const state = JSON.parse(row.state), sakury=state.fighters.find(x=>x.seat===1);
  sakury.e.dead=true;
  sakury.e.cur.pv=0;
  const fight={state,status:"combat"};
  const eng=engine(fight,JSON.parse(fs.readFileSync(path.join(root,"lore/maple.json"))));
  eng.checkEnd();
  assert.equal(fight.status,"combat");
  const plant=state.fighters.find(x=>x.e.torreta);
  plant.e.dead=true;
  plant.e.cur.pv=0;
  eng.checkEnd();
  assert.equal(fight.status,"loot");
  assert.equal(state.defeat,true);
});

const plantas = vm.runInNewContext(fs.readFileSync(path.join(root,"public/battle.js"),"utf8")+"\nplantas",{matchMedia:()=>({matches:false})});
test("las torretas se orientan por radio, vida y cercanía y giran para atacar", () => {
  const t={x:0,y:0}, x={fid:0,side:"A",st:[]};
  const tokens=[{id:1,x:0,y:1},{id:2,x:2,y:0},{id:3,x:-5,y:-5,radio:4}];
  const foes=tokens.map(b=>({token:b.id,fid:b.id,side:"B",maxPv:10}));
  const pose=e=>plantas.pose(t,x,foes,tokens,e);
  assert.equal(pose().rumbo,3);
  assert.equal(pose({type:"attack",from:0,to:2}).rumbo,6);
  assert.equal(pose().rumbo,3);
  foes[2].dead=true;
  assert.equal(pose().rumbo,0);
  foes[1].maxPv++;
  assert.equal(pose().rumbo,6);
  x.st=["Agotamiento"];
  assert.equal(pose().estado,"marchita");
  x.st.push("Esteroides");
  assert.equal(pose().estado,"soldado");
  for(let i=0;i<8;i++){
    tokens[1].x=-Math.sin(i*Math.PI/4); tokens[1].y=Math.cos(i*Math.PI/4);
    assert.equal(pose().rumbo,i);
  }
});
test("ambas plantas tienen 3 hojas, tiros graduados, esquirlas y límite de vuelo", () => {
  const art=loadInvocaciones(path.join(root,"media/invocaciones"));
  for(const [slug,speed] of [["planta-lanzaguisantes",12],["lanzadora-de-coles",8]]) {
    const {sprite,tiro}=art.get(slug);
    for(const variante of ["normal","soldado","marchita"]){
      const png=fs.readFileSync(path.join(root,"media/invocaciones",slug,variante+".png"));
      assert.equal(sprite.vistas[variante].frames,4);
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[192,768]);
    }
    assert.ok(tiro.tonos);
    const shot=(x,amount=0,y=0,radio=0)=>plantas.vuelo({x:0,y:0},{x,y,radio},tiro,amount);
    assert.ok(shot(1,0,1).cerca && shot(5,0,5,4).cerca);
    assert.equal(shot(2).cerca,false);
    assert.equal(shot(4).dur,4000/speed);
    assert.equal(shot(30).dur,1250);
    assert.deepEqual([9,10,29,30].map(n=>shot(5,n).tono),[0,1,1,2]);
  }
});

test("cada fase conserva su hoja mientras carga y usa una única fila por acción", () => {
  const js=fs.readFileSync(path.join(root,"public/chibi.js"),"utf8");
  const frame=vm.runInNewContext(js+"\nspriteFrame",{loadImg:()=>null,requestAnimationFrame:()=>{}});
  for(const {sprite} of loadInvocaciones(path.join(root,"media/invocaciones")).values()){
    if(!sprite?.vistas) continue;
    for(const estado of ["normal","soldado","marchita"])for(let rumbo=0;rumbo<8;rumbo++){
      for(const anim of ["quieto","distancia","fuerte"]){
        const f=frame(sprite,{estado,rumbo,anim,t:0,k:.5});
        assert.equal(f.a,sprite.vistas[estado]);
        assert.equal(f.row,rumbo+(anim==="quieto"?0:8));
        assert.equal(f.col,anim==="quieto"?0:2);
      }
    }
    delete sprite.vistas.soldado;
    assert.equal(frame(sprite,{estado:"soldado",t:0}).a,sprite.vistas.normal);
  }
});

test("al morir una planta, su reemplazo de la misma especie recibe su propia dosis", async t => {
  const g=await setup();
  t.after(g.done);
  let f=await g.fight();
  const plantar=()=>g.act({op:"use",ab:g.ab(f,"Planta Lanzaguisantes").i,target:g.me(f).fid});
  const dosis=()=>g.ab(f,"Esteroides Vegetales");
  f=await plantar();
  const anterior=f.fighters.find(x=>x.torreta);
  f=await g.act({op:"use",ab:dosis().i,target:anterior.fid});
  const row=await g.DB.prepare("SELECT state FROM fights WHERE id=?").bind(f.id).first();
  const state=JSON.parse(row.state), vieja=state.fighters.find(x=>x.fid===anterior.fid);
  vieja.e.dead=true;
  vieja.e.cur.pv=0;
  await g.DB.prepare("UPDATE fights SET state=?, rev=rev+1 WHERE id=?").bind(JSON.stringify(state),f.id).run();
  f=await plantar();
  const nueva=f.fighters.find(x=>x.torreta && !x.dead);
  assert.notEqual(nueva.fid,anterior.fid);
  assert.deepEqual(dosis().targets,[nueva.fid]);
  f=await g.act({op:"use",ab:dosis().i,target:nueva.fid});
  assert.ok(f.fighters.find(x=>x.fid===nueva.fid).st.includes("Esteroides"));
  assert.equal(dosis().usos,8);
  assert.equal(dosis().usable,false);
});

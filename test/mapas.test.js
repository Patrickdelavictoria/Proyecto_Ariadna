// Mapas enormes (solo viaja lo que cambia), caminos de varias casillas, pincel del constructor y mapas de Tiled.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { tileDefs } from "../src/tiles.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const source = (f) => fs.readFileSync(path.join(root, "public", f), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v)); // lo que sale de otro contexto de JavaScript no compara igual
// keepShape y splice, tal como los usa el navegador.
const client = vm.runInNewContext(/function splice[\s\S]*?\nfunction keepShape[\s\S]*?\n}\n/.exec(source("app.js").replaceAll("\r\n", "\n"))[0] + "({keepShape,splice})");
const tiled = () => vm.runInNewContext(source("tiled.js") + "\ntiled", { Blob, Response, DecompressionStream, TextEncoder, atob, Uint8Array, Uint32Array, console });

async function table() {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-mapas-")) });
  await DB.prepare("UPDATE places SET code='0-prueba' WHERE id=1").run();
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(crypto.createHash("sha256").update(token).digest("base64url"), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const api = async (cookie, body, status = 200) => {
    const res = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    const raw = await res.text(), data = JSON.parse(raw);
    assert.equal(res.status, status, JSON.stringify(data.error || body).slice(0, 300));
    data.size = data.map ? JSON.stringify(data.map).length : raw.length;
    return data;
  };
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  await api(dm, { kind: "sheet", player: 1, rev: 0, op: "move", place: 1 });
  // Carga un plano y deja al jugador en la casilla donde aparecerían los recién llegados.
  const load = async (plan) => {
    const { map } = await api(dm, { kind: "map", place: 1, op: "import", plan });
    await api(dm, { kind: "map", place: 1, op: "move", token: map.tokens.find((t) => t.seat === 1).id, ...plan.spawn });
  };
  return { DB, dm, p1, api, load };
}
const plano = (cols, rows, k = "a") => ({ cols, rows, tiles: k.repeat(cols * rows), props: ".".repeat(cols * rows), labels: [], doors: [], tokens: [], spawn: { x: 10, y: 10 } });

test("mapa de 500 × 500: un paso viaja en unos cientos de bytes y el cliente reconstruye lo mismo que el servidor", async () => {
  const { dm, p1, api, load } = await table();
  const big = plano(500, 500);
  big.props = big.props.slice(0, 10 * 500 + 14) + "L" + big.props.slice(10 * 500 + 15);
  big.labels = [{ x: 14, y: 11, text: "Cruce" }];
  await load(big);
  await api(dm, { kind: "map", place: 1, op: "import", plan: plano(501, 500) }, 400);
  await api(p1, { kind: "map", place: 1, op: "import", plan: plano(10, 10) }, 403);

  const first = await api(p1, { kind: "state", mapShape: "" });
  assert.ok(first.size < 20000, "el plano casi vacío viaja abreviado: " + first.size);
  let map = client.keepShape(first.map, null);
  assert.equal(map.tiles.length, 250000);
  const full = async () => (await api(p1, { kind: "state" })).map; // sin «mapShape» llega entero
  const same = async (m) => { const f = await full(); for (const k of ["fog", "tiles", "props", "shape"]) assert.equal(m[k], f[k], k); assert.deepEqual(plain(m.labels), f.labels); };
  await same(map);

  const me = () => map.tokens.find((t) => t.mine);
  assert.deepEqual([me().x, me().y], [10, 10]);
  for (let i = 0; i < 3; i++) {
    const { x, y, id } = me();
    const r = await api(p1, { kind: "map", place: 1, op: "move", token: id, x: x + 1, y, mapOnly: true, mapShape: map.shape });
    assert.ok(r.size < 2500, "el paso pesa " + r.size);
    assert.ok(r.map.patch && r.map.tiles === undefined);
    map = client.keepShape(r.map, map);
    await same(map);
  }
  assert.equal(map.props[10 * 500 + 14], "L", "descubrió la lámpara");
  assert.equal(map.labels[0].text, "Cruce");
  assert.ok(!map.tiles.slice(0, 499).includes("a"), "lo no explorado no se envía");

  // Volver a cubrir una zona también llega, y un plano desconocido obliga a pedirlo entero.
  await api(dm, { kind: "map", place: 1, op: "fog", all: true, reveal: false });
  map = client.keepShape((await api(p1, { kind: "state", mapShape: map.shape })).map, map);
  await same(map);
  assert.equal((await api(p1, { kind: "state", mapShape: "otro" })).map.patch, undefined);
  const lost = client.keepShape({ place: 1, cols: 500, rows: 500, shape: "b", patch: { from: "a" } }, { shape: "z" });
  assert.deepEqual([lost.shape, lost.tiles, lost.fog.length], ["", "", 250000]);
});

test("el DM no pierde lo que pinta mientras el servidor responde, ni se queda con lo rechazado", () => {
  const prev = { shape: "s1", fog: "1111", tiles: "abaa", props: "....", labels: [], base: { tiles: "aaaa", props: "...." } };
  const same = client.keepShape({ shapeSame: true, shape: "s1", cols: 2, rows: 2 }, prev);
  assert.equal(same.tiles, "aaaa", "vuelve a lo que el servidor tiene guardado");
  const next = client.keepShape({ shape: "s2", cols: 2, rows: 2, labels: [], patch: { from: "s1", tiles: [[1, "b"], [3, "c"]], props: "" } }, prev);
  assert.deepEqual([next.tiles, next.props, next.fog], ["abac", "", "1111"]);
});

test("el pincel manda cada casilla con su pieza", async () => {
  const sent = [];
  const box = { console, Math, WeakMap, performance: { now: () => 0 }, Image: class {}, BIG_PROPS: { p: {} }, busy: false, setTimeout, splice: client.splice };
  vm.createContext(box);
  const code = source("stage.js");
  vm.runInContext(code + "\nthis.MapScene=MapScene", box);
  const s = Object.create(box.MapScene.prototype);
  Object.assign(s, { edits: [], saving: false, data: { place: 1, cols: 4, rows: 1, tiles: "", props: "", shape: "x" }, onAction: async (a) => { sent.push(plain(a)); } });
  s.drag={cells:new Map()};s.build={radius:1,k:"w"};
  s.brushAt({x:0,y:0});s.brushAt({x:3,y:0});
  assert.deepEqual([...s.drag.cells.keys()],[0,1,2,3]);
  s.sendEdits({ tiles: [[2, "w"]] });
  assert.equal(s.data.tiles, "..w.", "se ve al momento");
  assert.equal(s.data.shape, "x");
  s.sendEdits({ tiles: [[0, "a"]], props: [[1, "L"]] });
  while (s.saving) await new Promise((r) => setTimeout(r, 5));
  assert.equal(s.data.tiles, "a.w.");
  assert.deepEqual(sent.flatMap((a) => a.tiles || []).sort(), [[0, "a"], [2, "w"]]);
  assert.ok(/\[\.\.\.g\.cells\.values\(\)\]/.test(code), "se mandan las casillas, no sus claves");
});

test("varias casillas en un envío: se validan una a una y se queda en la última buena", async () => {
  const { p1, api, load } = await table();
  const p = plano(20, 20);
  p.tiles = p.tiles.slice(0, 10 * 20 + 13) + "w" + p.tiles.slice(10 * 20 + 14);
  await load(p);
  let me = (await api(p1, { kind: "state" })).map.tokens.find((t) => t.mine);
  const go = async (walk, status) => { const r = await api(p1, { kind: "map", place: 1, op: "move", token: me.id, x: 0, y: 0, path: walk, mapOnly: true }, status); if (r.map) me = r.map.tokens.find((t) => t.mine); };
  await go([[12, 10]], 400);
  await go([[11, 10], [11, 11], [12, 11]]);
  assert.deepEqual([me.x, me.y], [12, 11]);
  await go([[12, 10], [13, 10], [14, 10]]);
  assert.deepEqual([me.x, me.y], [12, 10], "se detiene ante la pared");
  await go([[11, 10], [10, 10], [9, 10], [8, 10], [7, 10], [6, 10], [5, 10]], 400);
  await go([], 400);
});

test("Tiled: lo exportado se vuelve a importar igual y se aceptan sus otros formatos", async () => {
  const { dm, api } = await table();
  const defs = tileDefs(), t = tiled();
  const lobby = JSON.parse(fs.readFileSync(path.join(root, "lore/niveles/0.json"), "utf8"));
  const map = { ...lobby, doors: lobby.doors.map((d) => ({ x: d.x, y: d.y, to: +d.code, locked: d.x === 93 && d.y === 9 })), tokens: [{ kind: "npc", npc: 3, name: "x", x: 5, y: 6 }, { kind: "npc", npc: 4, name: "y", sigue: 1, x: 7, y: 6 }, { kind: "object", name: "Caja", container: { key: "caja" }, x: 8, y: 6 }, { kind: "player", x: 1, y: 1 }] };
  const file = plain(t.exportMap(map, { 4: "4", 6: "6" }, { 3: "Brando" }));
  const { plan, notes } = plain(await t.importMap(JSON.stringify(file), defs));
  assert.deepEqual(notes, []);
  for (const k of ["cols", "rows", "tiles", "props", "spawn"]) assert.deepEqual(plan[k], lobby[k], k);
  assert.deepEqual(plan.labels, lobby.labels);
  assert.deepEqual(plan.doors, [{ x: 93, y: 9, code: "4", locked: true }, { x: 93, y: 15, code: "6", locked: false }]);
  assert.deepEqual(plan.tokens, [{ npc: "Brando", x: 5, y: 6 }, { container: "caja", x: 8, y: 6 }]);

  // Base64 comprimido, mapa infinito por trozos y giro de una pieza.
  const bytes = async (list, kind) => { const raw = new Uint8Array(new Uint32Array(list).buffer), s = kind ? new Blob([raw]).stream().pipeThrough(new CompressionStream(kind)) : new Blob([raw]); return Buffer.from(await new Response(s).arrayBuffer()).toString("base64"); };
  const small = (over, layer) => JSON.stringify({ width: 6, height: 4, tilewidth: 48, tileheight: 48, orientation: "orthogonal", tilesets: [{ firstgid: 1, source: "ariadna-piezas.tsj" }], ...over, layers: [{ type: "tilelayer", name: "S", width: 6, height: 4, ...layer }] });
  const cells = Array(24).fill(1); cells[3] = (2 | 0x80000000) >>> 0;
  for (const kind of ["", "deflate", "gzip"]) {
    const r = plain(await t.importMap(small({}, { encoding: "base64", compression: { deflate: "zlib" }[kind] || kind, data: await bytes(cells, kind) }), defs));
    assert.equal(r.plan.tiles, "aaaba" + "a".repeat(19));
  }
  const inf = plain(await t.importMap(small({ infinite: true }, { chunks: [{ x: -16, y: 0, width: 16, height: 16, data: Array(256).fill(1) }, { x: 0, y: 0, width: 16, height: 16, data: Array(256).fill(1 + 64 + "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKL".indexOf("L")) }] }), defs)).plan;
  assert.deepEqual([inf.cols, inf.rows, inf.tiles[0], inf.props[16]], [32, 16, "a", "L"]);

  const bad = (text, re) => assert.rejects(() => t.importMap(text, defs), re);
  await bad("hola", /no es un mapa de Tiled/);
  await bad(small({ width: 501 }, { data: cells }), /Tiene que ir de/);
  await bad(small({ tilesets: [{ firstgid: 1, source: "otras.tsj" }] }, { data: cells }), /no son las de la mesa/);
  await bad(small({}, { data: Array(24).fill(0) }), /vacío/);

  // El servidor lo guarda, resuelve los destinos por número de nivel y descarta lo que no conoce.
  const place = (await api(dm, { kind: "state" })).places.find((p) => p.id !== 1);
  const r = (await api(dm, { kind: "map", place: 1, op: "import", plan: { ...plan, doors: [{ x: 93, y: 9, code: String(place.code) }, { x: 93, y: 15, code: "no existe" }], tokens: [...plan.tokens, { npc: "Nadie", x: 9, y: 9 }, { container: "inventado", x: 10, y: 9 }] } })).map;
  assert.deepEqual([r.cols, r.rows, r.tiles, r.spawn], [lobby.cols, lobby.rows, lobby.tiles, lobby.spawn]);
  assert.deepEqual(r.doors, [{ x: 93, y: 9, to: place.id, locked: false }, { x: 93, y: 15, to: null, locked: false }]);
  assert.equal(r.tokens.filter((k) => k.kind === "npc").length, 1);
  assert.ok(!r.tokens.some((k) => k.kind === "object"));
  await api(dm, { kind: "map", place: 1, op: "import", plan: { ...plan, tiles: plan.tiles.slice(1) + "$" } }, 400);
});

import { expandirLobby } from "../src/sectores.js";
import { explorar, levelTemplate, revealed } from "../src/maps.js";
import { walkable } from "../src/tiles.js";

test("Lobby · sectores conectados a pie, puertas, servicios y archivo de Tiled",async()=>{
  const base=levelTemplate("0"), id=t=>t.y*300+t.x;
  for(const seed of [1,17,1701,999999]){
    const m=expandirLobby(base,seed);
    const visto=new Set([id(m.spawn)]);
    for(const i of visto)for(const j of [i-1,i+1,i-300,i+300]){
      if(m.props[j]!=="6" && walkable(m,j%300,Math.floor(j/300)))visto.add(j);
    }
    for(const p of [...m.tokens,...m.doors,...m.labels.slice(-9)])assert.ok(visto.has(id(p)),JSON.stringify(p));
    assert.ok(visto.size>70000);
    assert.ok(m.props.includes("6") && m.tiles.includes("j"));
    assert.equal(m.tokens.length,base.tokens.length);
    if(seed!==1701)continue;
    assert.equal(m.tiles,expandirLobby(base).tiles);
    const t=tiled();
    const file=t.exportMap({...m,doors:m.doors.map(d=>({...d,to:d.code})),tokens:m.tokens.map(p=>({...p,kind:p.npc?"npc":"object",name:p.npc||p.name,container:p.container && {key:p.container}}))},{4:"4",6:"6"},{});
    const {plan,notes}=plain(await t.importMap(JSON.stringify(file),tileDefs()));
    assert.deepEqual(notes,[]);
    for(const key of ["tiles","props","labels","spawn"])assert.deepEqual(plan[key],m[key]);
    assert.deepEqual(plan.doors.map(d=>d.code),["4","6"]);
    assert.equal(plan.tokens.length,12);
  }
});

test("Lobby · la bruma acorta la visión, la luz la amplía y los muros la detienen",()=>{
  const m={code:"0",cols:300,rows:300,props:".",tiles:"a".repeat(90000)};
  function mirar(){
    m.fog="0".repeat(90000);
    explorar(m,0,0);
  }
  mirar();assert.ok(revealed(m,5,0)&&!revealed(m,6,0));
  m.props="L";mirar();assert.ok(revealed(m,7,0)&&!revealed(m,8,0));
  m.tiles="j".repeat(90000);mirar();assert.ok(revealed(m,2,0)&&!revealed(m,3,0));
  m.tiles="aw"+"a".repeat(89998);mirar();assert.ok(!revealed(m,2,0));
  explorar(m,10,10);assert.ok(revealed(m,0,0));
});

test("Lobby · vista previa privada, revisión y ampliación sin revelar el exterior",async()=>{
  const {DB,dm,p1,api}=await table();
  await DB.prepare("UPDATE places SET code='0' WHERE id=1").run();
  await api(dm,{kind:"map",op:"template",place:1});
  const body={kind:"map",place:1,op:"previewSectores",seed:1701};
  await api(p1,body,403);
  const p=await api(dm,body);
  const act={...body,op:"sectores",rev:p.rev};
  await api(dm,{...act,rev:p.rev-1},400);
  const before=await DB.prepare("SELECT * FROM maps WHERE place=1").first();
  assert.equal(before.cols,96);
  await api(dm,act);
  const after=await DB.prepare("SELECT * FROM maps WHERE place=1").first();
  assert.equal(after.tiles,p.tiles);assert.equal(after.props,p.props);
  assert.equal(JSON.parse(after.doors).length,2);
  for(const old of JSON.parse(before.tokens)){
    const t=JSON.parse(after.tokens).find(t=>t.id===old.id);
    assert.deepEqual([t.x,t.y],[old.x+102,old.y+118]);
  }
  const player=await api(p1,{kind:"state",mapPlace:1});
  assert.equal(client.keepShape(player.map,null).tiles[0],"?");
});

import { campamento, MAQUINAS } from "../src/campamento.js";
import { cupo, poblar } from "../src/virutas.js";
import { wander } from "../src/maps.js";
import { newSheet, loadLore } from "../src/rules.js";

test("A0 B0 · cuatro vías, servicios accesibles y nueve bandadas de cinco",()=>{
  const original=expandirLobby(levelTemplate("0"));
  const m=campamento(original);
  const id=t=>t.y*300+t.x;
  const seen=new Set([id(m.spawn)]);
  for(const a of seen)for(const b of [a-300,a+300,a-1,a+1]){
    if(walkable(m,b%300,Math.floor(b/300))&&m.props[b]!=="6")seen.add(b);
  }
  for(const t of [...m.tokens,...m.doors])assert.ok(seen.has(id(t)),JSON.stringify(t));
  for(const [x,y] of [...MAQUINAS,[99,150],[200,150],[150,99],[150,200],[135,156],[164,156],[164,139]])assert.ok(seen.has(y*300+x));
  assert.deepEqual(m.doors.map(d=>d.code),["4","6"]);
  for(let i=0;i<90000;i++){
    if(i%300>=100&&i%300<200&&Math.floor(i/300)>=100&&Math.floor(i/300)<200)continue;
    assert.equal(m.tiles[i],original.tiles[i]);assert.equal(m.props[i],original.props[i]);
  }
  let n=0;
  const seed=()=>poblar(m,{id:21,nombre:"Viruta"},()=>String(++n));
  seed();seed();
  const v=m.tokens.filter(t=>t.creature===21);
  assert.equal(v.length,45);
  for(const t of v)assert.equal(v.filter(p=>p.bandada===t.bandada).length,5);
  for(let i=0;i<50;i++){
    wander(m,t=>t.creature===21);
    assert.equal(new Set(m.tokens.map(id)).size,m.tokens.length);
    for(const t of v)assert.ok(walkable(m,t.x,t.y)&&m.props[id(t)]!=="6");
  }
});

test("A0 B0 · tiendas, compras con saldo, distancia, repetición y permisos",async()=>{
  const {DB,dm,p1,api}=await table();
  await DB.prepare("UPDATE places SET code='0' WHERE id=1").run();
  const accion=(op,extra={})=>({kind:"map",place:1,op,...extra});
  const {map}=await api(dm,accion("template"));
  const ampliado=await api(dm,accion("sectores",{rev:map.rev}));
  const plaza=accion("campamento",{rev:ampliado.map.rev});
  await api(p1,plaza,403);
  const final=await api(dm,plaza);
  const token=final.map.tokens.find(t=>t.seat===1).id;
  const bandada=await api(dm,accion("add",{tokenKind:"enemy",creature:21,x:150,y:115}));
  assert.equal(bandada.map.tokens.filter(t=>t.creature===21).length,50);
  const leer=()=>api(p1,{kind:"state",mapPlace:1});
  const compra={kind:"comprar",item:"lamp",x:135,y:157};
  const inicio=(await leer()).sheets[1];
  await api(p1,{...compra,rev:inicio.rev},403);
  await api(dm,accion("move",{token,x:135,y:156}));
  await api(p1,{...compra,rev:inicio.rev},400);
  await api(dm,{kind:"sheet",player:1,op:"money",rev:inicio.rev,amount:80});
  for(const [x,y,item,precio] of [[135,156,"lamp",25],[164,139,80,8],[164,156,79,10]]){
    await api(dm,accion("move",{token,x,y}));
    const antes=await leer(),oferta=antes.map.compras.find(o=>o.item===item);
    assert.equal(oferta.precio,precio);
    assert.ok("img" in oferta&&"rareza" in oferta&&"descripcion" in oferta);
    const b={kind:"comprar",item,x:oferta.x,y:oferta.y,precio:0,rev:antes.sheets[1].rev};
    await api(p1,b);
    await api(p1,b,409);
    const s=(await leer()).sheets[1];
    assert.equal(s.dinero,antes.sheets[1].dinero-precio);
    assert.ok(s.inv.some(t=>t.id===item));
  }
});

test("Virutas · raíz múltiple, Carisma, órbita de Bestia y danza de cartón",()=>{
  const lore=loadLore(path.join(root,"lore/maple.json"),JSON.parse(fs.readFileSync(path.join(root,"src/catalog.json")))),s=newSheet();
  assert.equal(cupo(s,lore),0);
  s.raizEspiritual={tipo:"Dual",elementos:["Agua","Bestia"]};
  assert.equal(cupo(s,lore),5);
  s.stats.CAR=20;assert.equal(cupo(s,lore),10);
  for(const centro of [{kind:"player",seat:1},{kind:"object",container:"caja-carton"}]){
    const t={kind:"enemy",x:8,y:8,id:"a"};
    const m={...plano(21,21),code:"0",tokens:[t,{...centro,x:10,y:10}]};
    const recorrido=new Set();
    for(let i=0;i<16;i++){
      wander(m,()=>true,()=>.7,new Map([[1,1]]));
      recorrido.add(t.y*21+t.x);
      assert.equal(Math.max(Math.abs(t.x-10),Math.abs(t.y-10)),2);
    }
    assert.equal(recorrido.size,16);
    assert.deepEqual([t.x,t.y],[8,8]);
  }
});

import { trazarAgujero } from "../src/agujeros.js";
import { steps } from "../src/maps.js";

test("Agujeros · siete tamaños conexos, sin mezclar filas, tapar pasos ni borrar objetos",()=>{
  const m=plano(24,24);
  m.spawn={x:23,y:23};
  for(let n=1;n<=7;n++){
    let primera=true;
    const celdas=trazarAgujero(m,23,k=>{
      if(primera){primera=false;assert.equal(k,7);return n-1;}
      return k-1;
    });
    assert.equal(new Set(celdas).size,n);
    for(const [i,j] of celdas.entries()){
      if(i)assert.ok(celdas.slice(0,i).some(k=>Math.abs(k%24-j%24)+Math.abs(Math.floor(k/24)-Math.floor(j/24))===1));
      assert.ok(j%24>=17);
    }
  }
  m.props="6L"+".".repeat(574);
  for(const i of [1,24,575])assert.deepEqual(trazarAgujero(m,i,()=>0),[]);
  const pasillo={...plano(10,3),tiles:"w".repeat(10)+"a".repeat(10)+"w".repeat(10)};
  assert.deepEqual(trazarAgujero(pasillo,14,()=>0),[]);
  pasillo.props=".".repeat(14)+"66"+".".repeat(14);
  pasillo.fog="1".repeat(30);
  assert.equal(steps(pasillo,{x:3,y:1},{x:4,y:1},{fogged:true}),1);
  assert.equal(steps(pasillo,{x:3,y:1},{x:6,y:1},{fogged:true}),Infinity);
});

test("Agujeros · el DM estampa y todas las casillas conectadas teletransportan",async()=>{
  const {api,dm,p1,load}=await table();
  await load(plano(28,28));
  const b={kind:"map",place:1,op:"agujero",x:15,y:15};
  await api(p1,b,403);
  const {map}=await api(dm,b);
  const cantidad=[...map.props].filter(k=>k==="6").length;
  assert.ok(cantidad>=1&&cantidad<=7);
  const token=map.tokens.find(t=>t.seat===1).id;
  const props=Array(784).fill(".");
  for(let x=10;x<17;x++)props[14*28+x]="6";
  await api(dm,{kind:"map",place:1,op:"layout",tiles:"a".repeat(784),props:props.join("")});
  for(let x=10;x<17;x++){
    const r=await api(dm,{kind:"map",place:1,op:"move",token,x,y:14});
    const t=r.map.tokens.find(t=>t.id===token);
    assert.deepEqual(t.from,{x,y:14});
    assert.notEqual(props[t.y*28+t.x],"6");
  }
});

test("Agujeros · el borde respeta diagonales, niebla y límites de fila",()=>{
  const codigo=source("tiles.js").split("function bordeAgujero(mask)")[0];
  const img=vm.runInNewContext(codigo+'\n;({mirar:agujeroImg})',{document:{},Image:class{},bordeAgujero:m=>m});
  const celdas=new Map(),s={inside:(x,y)=>x>=0&&x<4&&y>=0&&y<4,chr:(_,x,y)=>celdas.get(x+4*y)||"."};
  celdas.set(1,"6");celdas.set(6,"6");celdas.set(2,"?");
  assert.equal(img.mirar(s,1,1),3);
  celdas.set(2,"6");assert.equal(img.mirar(s,1,1),19);
  celdas.set(3,"6");assert.equal(img.mirar(s,0,0),2);
});

test("Percepción circular por SAB, con mínimo, tope y memoria compartida",()=>{
  const t={kind:"player",id:"p",seat:1,x:12,y:12,sab:0};
  const m={cols:25,rows:25,tiles:"a".repeat(625),props:"",tokens:[t],vision:1,fog:"0".repeat(625)};
  explorar(m,12,12);
  assert.ok(revealed(m,15,12)&&!revealed(m,15,13));
  t.sab=10;
  explorar(m,12,12);
  assert.ok(revealed(m,15,16)&&!revealed(m,16,16));
  t.sab=999;
  explorar(m,12,12);
  assert.ok(revealed(m,20,12)&&!revealed(m,21,12));
  t.sab=0;
  m.tiles="j".repeat(625);
  explorar(m,12,12);
  assert.ok(revealed(m,20,12));
  m.fog="0".repeat(625);
  explorar(m,12,12);
  assert.ok(revealed(m,14,12)&&!revealed(m,15,12));
});

test("Los pasos distinguen materiales y comparten el timbre de su familia",()=>{
  const src=fs.readFileSync(path.join(root,"public/sound.js"),"utf8");
  const calls=[],box={noise:(...args)=>calls.push(["noise",...args]),tone:(...args)=>calls.push(["tone",...args]),Math:{random:()=>.5}};
  vm.runInNewContext(src.slice(src.indexOf("function pisada("),src.indexOf("function sfx(")),box);
  const sonido=k=>{calls.length=0;box.pisada(k);return JSON.stringify(calls)};
  assert.equal(sonido("a"),sonido("u"));
  assert.equal(sonido("b"),sonido("v"));
  assert.equal(new Set([..."ambsrnthic"].map(sonido)).size,10);
});

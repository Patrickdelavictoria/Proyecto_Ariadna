// Chibis por piezas y animaciones dibujadas de criaturas.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (t) => crypto.createHash("sha256").update(t).digest("base64url");
const png = fs.readFileSync(path.join(root, "media/chibi/pelo-corto/pelo.png"));

async function setup() {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-chibi-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir });
  const login = async (email, id) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, id).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), id, email, Date.now() + 3600e3).run();
    return "__Host-mesa=" + token;
  };
  const req = (cookie, p, init = {}) => app.fetch(new Request(origin + p, { ...init, headers: { "X-Mesa": "1", Origin: origin, Cookie: cookie, ...(init.headers || {}) } }));
  const api = async (cookie, body) => {
    const res = await req(cookie, "/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
  };
  const upload = async (cookie) => (await (await req(cookie, "/api/imagen", { method: "POST", headers: { "Content-Type": "image/png" }, body: png })).json()).image;
  const dm = await login("admin@example.com", "1");
  await api(dm, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2')").run();
  const p1 = await login("discord:2", "2");
  const sheet = async (who) => (await api(who, { kind: "state" })).data.sheets[1];
  return { api, req, dm, p1, upload, sheet };
}

test("chibi: el jugador arma su chibi y el equipo cambia su aspecto", async () => {
  const { api, req, dm, p1, sheet } = await setup();
  const kitRes = await req(p1, "/chibi/kit");
  const kit = await kitRes.json();
  assert.ok(kit.pieces.length >= 10 && kit.layers.length >= 20);
  assert.deepEqual(kit.frame, [48, 48]);
  assert.deepEqual(kit.anims.caminar.seq, [0, 1, 2, 1]);
  assert.equal(kit.izquierda, "dibujada");
  assert.match(kit.pieces[0].layers[0].url, /^\/media\/chibi\//);
  assert.equal((await req("", "/media/chibi/pelo-corto/pelo.png")).status, 200);

  let s = await sheet(p1);
  assert.deepEqual(s.look.parts,kit.default.parts);
  assert.equal((await api(p1,{kind:"sheet",player:1,rev:s.rev,op:"avatar",avatar:null})).status,400);
  s = await desbloquear(api,dm,p1,s);
  // Falta una ranura obligatoria.
  assert.match((await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: { parts: { cara: "cara-basica" } } })).data.error, /cuerpo/i);
  // Pieza en la ranura equivocada.
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: { parts: { cuerpo: "cuerpo-humano", cara: "pelo-corto" } } })).status, 400);
  // Un sprite completo puede ser solo el cuerpo (sin cara ni ropa aparte).
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: { parts: { cuerpo: "cuerpo-humano" } } })).status, 200);
  s = await sheet(p1);
  const ok = await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: { parts: { ...kit.default.parts, cola: "cola-neko" }, colors: { pelo: "rojo", piel: "clara" } } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  s = ok.data.sheets[1];
  assert.equal(s.look.parts.cola, "cola-neko");
  assert.equal(s.look.colors.pelo, "rojo");
  assert.equal(s.look.colors.piel, "clara");

  // Al equipar las Botas Excalibur, el chibi las lleva puestas.
  const given = await api(dm, { kind: "sheet", player: 1, rev: s.rev, op: "give", item: "botas_excalibur", cant: 1 });
  s = given.data.sheets[1];
  const boots = s.inv.find((i) => i.id === "botas_excalibur");
  const eq = await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "equip", uid: boots.uid });
  assert.equal(eq.data.sheets[1].look.parts.calzado, "botas-excalibur");
  // Vista del personaje: solo la pone el DM.
  s = eq.data.sheets[1];
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "vista", img: "up-" + "a".repeat(24) + ".png" })).status, 403);
  const v = await api(dm, { kind: "sheet", player: 1, rev: s.rev, op: "vista", img: "up-" + "a".repeat(24) + ".png" });
  assert.equal(v.data.sheets[1].vista, "up-" + "a".repeat(24) + ".png");
  assert.equal((await api(dm, { kind: "sheet", player: 1, rev: v.data.sheets[1].rev, op: "vista", img: "../x.png" })).status, 400);
  // Volver al retrato.
  s = v.data.sheets[1];
  assert.equal((await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: null })).data.sheets[1].look, null);
});

test("chibi: el DM sube piezas y tiras de jefe; no se borra lo que está en uso", async () => {
  const { api, dm, p1, upload, sheet } = await setup();
  const img = await upload(dm);
  assert.match(img, /^up-/);
  assert.equal((await api(p1, { kind: "content", op: "save", type: "piece", data: { name: "X", slot: "pelo", layers: [{ layer: "pelo", file: img }] } })).status, 403);
  assert.match((await api(dm, { kind: "content", op: "save", type: "piece", data: { name: "Mal", slot: "pelo", layers: [{ layer: "camisa", file: img }] } })).data.error, /no corresponde/);
  const made = await api(dm, { kind: "content", op: "save", type: "piece", data: { name: "Coleta alta", slot: "pelo", razas: "Neko’s", layers: [{ layer: "pelo", file: img }, { layer: "pelo_atras", file: img }] } });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const id = made.data.saved;
  assert.equal(id, "dm-coleta-alta");
  const cat = made.data.catalog;
  const piece = cat.pieces.find((p) => p.id === id);
  assert.ok(piece.edit.created && piece.layers === 2);

  let s = await sheet(p1);
  s = await desbloquear(api,dm,p1,s);
  const kitDefault = { cuerpo: "cuerpo-humano", cara: "cara-basica" };
  s = (await api(p1, { kind: "sheet", player: 1, rev: s.rev, op: "avatar", avatar: { parts: { ...kitDefault, pelo: id } } })).data.sheets[1];
  assert.equal(s.look.parts.pelo, id);
  assert.equal((await api(dm, { kind: "content", op: "delete", type: "piece", id })).status, 409);

  // Una pieza original se puede ocultar si nadie la usa, y restaurar.
  assert.equal((await api(dm, { kind: "content", op: "delete", type: "piece", id: "capa-viaje" })).status, 200);
  assert.equal((await api(dm, { kind: "content", op: "restore", type: "piece", id: "capa-viaje" })).status, 200);
  // Un objeto ligado a una pieza que no existe se rechaza.
  assert.match((await api(dm, { kind: "content", op: "save", type: "item", data: { nombre: "Sombrero raro", slot: "casco", pieza: "no-existe" } })).data.error, /no existe/);

  // Animación dibujada para un jefe.
  const cr = await api(dm, { kind: "content", op: "save", type: "creature", data: { nombre: "Rey Mimic", nivel: 10, stats: { FUE: 30 }, sprite: { escala: 1.5, anims: { quieto: { img, frames: 4, fps: 6 }, ataque: { img, frames: 6, fps: 12 } } } } });
  assert.equal(cr.status, 200, JSON.stringify(cr.data));
  const full = (await api(dm, { kind: "content", op: "get", type: "creature", id: cr.data.saved })).data.data;
  assert.deepEqual(Object.keys(full.sprite.anims), ["quieto", "ataque"]);
  assert.match((await api(dm, { kind: "content", op: "save", type: "creature", data: { nombre: "Sin quieto", sprite: { anims: { ataque: { img, frames: 6 } } } } })).data.error, /quieto/);
});

test("chibi: las fichas importadas traen su sprite y su vista (Dranx)", async () => {
  const { api, dm, p1, sheet } = await setup();
  const adopt = await api(dm, { kind: "sheet", player: 1, rev: (await sheet(dm)).rev, op: "adopt", template: 71 });
  assert.equal(adopt.status, 200, JSON.stringify(adopt.data));
  const s = adopt.data.sheets[1];
  assert.equal(s.look.parts.cuerpo, "dranx");
  assert.equal(s.vista, "/media/vistas/dranx.png");
  const kit = await (await (await import("node:fs")).promises.readFile(path.join(root, "media/chibi/kit.json"), "utf8"));
  assert.ok(JSON.parse(kit).pieces.some((p) => p.id === "dranx"));
  void p1;
});

async function desbloquear(api,dm,p1,s) {
  const op = (who,rev,op)=>api(who,{kind:"sheet",player:1,rev,op});
  const c = await op(dm,s.rev,"creacionLista");
  assert.equal(c.status,200);
  const rev=c.data.sheets[1].rev;
  assert.notEqual((await op(p1,rev,"tutorialListo")).status,200);
  const t=await op(dm,rev,"tutorialListo");
  assert.equal(t.status,200);
  return t.data.sheets[1];
}

import vm from "node:vm";
import { cleanAvatar, loadKit, kitForClient, subidaVisible } from "../src/chibi.js";
import { applyOp, newSheet, loadLore, subirNivel } from "../src/rules.js";
const kit=loadKit(path.join(root,"media/chibi/kit.json"));

test("Taller · manzana conserva pelo, cara y tonos ajenos a la plantilla",()=>{
 const lore=loadLore(path.join(root,"lore/maple.json"),JSON.parse(fs.readFileSync(path.join(root,"src/catalog.json"))));
 lore.chibi=kit;
 assert.equal(lore.races.size,50);
 for(const race of lore.races.values()){
  const t=kit.plantillas[race.name],s=newSheet();
  delete s.creacion;
  s.avatar=structuredClone(kit.default);
  s.avatar.parts.pelo="pelo-largo";s.avatar.colors.ojos="#124589";
  s.razaElegida=race.id;s.inv.push({item:"apple",uid:"a",cant:1});
  applyOp(s,{op:"apple"},{dm:false,lore});
  assert.equal(s.avatar.parts.pelo,"pelo-largo");
  assert.equal(s.avatar.colors.ojos,"#124589");
  for(const [k,v] of Object.entries(t.parts))assert.equal(s.avatar.parts[k],v);
  assert.ok(t.sugeridas.every(id=>kit.pieces.has(id)));
 }
});
test("Taller · tonos válidos, contraste y cinco combinaciones persistentes",async()=>{
 const avatar=pelo=>({...kit.default,colors:{pelo}});
 for(const c of ["#123","ff4422","#12345z",["#abcdef"],"nope",{}])assert.throws(()=>cleanAvatar(avatar(c),kit));
 const ramp=["#000000","#335577","#99aacc","#faffff"];
 assert.notEqual(cleanAvatar(avatar(ramp),kit).colors.pelo[0],"#000000");
 const {api,dm,p1,sheet}=await setup();
 const s=await desbloquear(api,dm,p1,await sheet(p1));
 const save=n=>api(p1,{kind:"sheet",op:"avatar",player:1,rev:s.rev,avatar:avatar("#ff5588"),misColores:Array(n).fill({pelo:ramp})});
 assert.equal((await save(6)).status,400);
 assert.equal((await save(5)).status,200);
 assert.equal((await sheet(p1)).misColores.length,5);
});
test("Taller · permisos, edición y revisión de plantilla",async()=>{
 const {api,dm,p1,req}=await setup();
 const data={parts:{cola:"t-cola-2"},colors:{aura:"#cc44ee"},sugeridas:["t-pelo-4"]};
 const edit=who=>api(who,{kind:"content",op:"save",type:"plantilla",id:"Tora",updated:0,data});
 assert.equal((await edit(p1)).status,403);
 assert.equal((await edit(dm)).status,200);
 assert.equal((await edit(dm)).status,409);
 assert.deepEqual((await (await req(p1,"/chibi/kit")).json()).plantillas.Tora,data);
});
test("Taller · la subida solo corresponde al mapa original y caduca",()=>{
 const s=newSheet();s.place=3;subirNivel(s);
 const at=s.celebracion.at;
 assert.equal(subidaVisible(s,3,at),at);
 assert.equal(subidaVisible(s,2,at),undefined);
 assert.equal(subidaVisible(s,3,at+4000),undefined);
 s.place=2;assert.equal(subidaVisible(s,3,at),undefined);
});
test("Taller · hojas cortas, reposo direccional, nivel en dos filas y movimiento reducido",()=>{
 const k=kitForClient(kit);
 k.pieceMap=Object.fromEntries(k.pieces.map(p=>[p.id,p]));
 k.order=Object.fromEntries(k.layers.map((l,i)=>[l.key,i]));
 let reduce=false;
 const api=vm.runInNewContext(fs.readFileSync(path.join(root,"public/chibi.js"),"utf8")+
  "\nchibiKit=k;({chibiFrame,drawChibi})",{k,requestAnimationFrame(){},matchMedia:()=>({matches:reduce}),loadImg:url=>({naturalHeight:url.includes("dranx")?192:url.includes("pelo-largo")?384:816})});
 assert.equal(api.chibiFrame("reposo","arriba",0,500).row,11);
 assert.equal(api.chibiFrame("nivel","abajo",1,0).row,16);
 const calls=[],ctx=new Proxy({drawImage:(img,x,y)=>calls.push([img.naturalHeight,y])},{get:(o,k)=>o[k]??(()=>{})});
 const draw=(cuerpo,anim)=>{calls.length=0;api.drawChibi(ctx,{parts:{cuerpo,pelo:"pelo-largo"}},0,0,48,{anim,k:1,t:100});assert.ok(calls.length>=2);assert.ok(calls.every(([h,y])=>y<h));};
 draw("dranx","distancia");draw("t-cuerpo-0","nivel");assert.equal(calls[1][1],768);
 reduce=true;draw("t-cuerpo-0","nivel");assert.ok(calls.every(([,y])=>y===0));
});
test("Taller · las vistas retro de NPC mantienen permisos de relación y quien va solo en 3D no tiene",async()=>{
 const {api,dm,p1,req}=await setup();
 const npcs=(await api(dm,{kind:"state"})).data.npcs;
 assert.deepEqual(npcs.filter(n=>!n.retro).map(n=>n.name),["Caldemora"]);
 assert.equal(npcs.length,21);
 for(const n of npcs.filter(n=>n.retro)){
  assert.equal((await req(p1,n.retro)).status,404);
  assert.equal((await req(dm,n.retro)).headers.get("Content-Type"),"image/png");
 }
});

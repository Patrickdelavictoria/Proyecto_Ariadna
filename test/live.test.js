import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import vm from "node:vm";
import { once } from "node:events";
import { WebSocket } from "ws";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { attachLive } from "../src/live.js";
import { describeInteraction } from "../src/maps.js";

test("interacción: solo con un objetivo visible y cercano, sin descubrir NPC ni destinos", () => {
  const me = { x:0, y:0, mine:true };
  const map = { place:1, cols:3, rows:2, fog:"111101", tiles:".d....", props:"...J..",
    tokens:[me, {id:"a", name:"Desconocido", kind:"npc", x:1, y:0}, {id:"b", name:"Espejo", kind:"object", x:0,y:1}] };
  const target = { place:1, x:1, y:0 };
  assert.match(describeInteraction(map, {...target,token:"a"}), /hablar con la figura desconocida/);
  assert.match(describeInteraction(map, {...target,token:"b",x:0,y:1}), /Examino Espejo/);
  assert.match(describeInteraction(map, target), /puerta/);
  assert.match(describeInteraction(map, {...target,x:0,y:1}), /puerta/);
  for (const bad of [{place:2},{token:"oculto"},{x:2},{y:1},{x:0}])
    assert.throws(()=>describeInteraction(map, {...target,...bad}));
});

test("en vivo: sesiones, origen, filtros por nivel, pasos, revisión de DM y revocación", {timeout:12000}, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"ariadna-live-"));
  const DB = openDatabase(":memory:",fs.readFileSync(new URL("../db/schema.sql",import.meta.url),"utf8"));
  DB.db.exec("UPDATE places SET code='plain' WHERE id=1");
  let live;
  const app = createApp({DB, env:{ADMIN_EMAIL:"admin@example.com"}, assetsDir:path.resolve("public"),
    uploadsDir:path.join(dir,"niveles"), notify:c=>live?.notify(c)});
  const server = http.createServer();
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin = "http://127.0.0.1:"+server.address().port;
  const url = origin.replace("http:","ws:")+"/live";
  t.after(()=>{
    live?.close(); server.close(); DB.close();
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const logIn = n => {
    const email=n===19?"admin@example.com":"discord:"+n;
    const token=crypto.randomBytes(32).toString("base64url");
    DB.db.prepare("INSERT INTO members(email,discord_id) VALUES(?,?)").run(email,String(n));
    DB.db.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)")
      .run(crypto.createHash("sha256").update(token).digest("base64url"),String(n),email,Date.now()+60000);
    DB.db.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").run(n,email);
    return "__Host-mesa="+token;
  };
  const dm=logIn(19), player=logIn(1), other=logIn(2);
  const api = async(cookie,body,status=200) => {
    const res = await app.fetch(new Request(origin+"/api",{method:"POST",headers:{Cookie:cookie,Origin:origin,"X-Mesa":"1"},body:JSON.stringify(body)}));
    const data = await res.json();
    assert.equal(res.status,status,data.error);
    return data;
  };
  for(const n of [1,2]) await api(dm,{kind:"sheet",player:n,rev:0,op:"move",place:n});
  await api(dm,{kind:"map",place:1,op:"add",tokenKind:"object",name:"Oculto",hidden:true,x:3,y:7});
  const p = await api(player,{kind:"state"});
  const me=p.map.tokens.find(x=>x.mine);
  assert.ok(me);
  const ref=(cookie)=>new Request(origin+"/live",{headers:{Cookie:cookie}});
  assert.equal(await app.liveMap(ref(other),{seat:2,place:1}),null);
  assert.equal(await app.liveMap(ref(player),{seat:19,place:1}),null);
  live=attachLive(server,app,origin);
  for(const opts of [{origin},{origin:"https://wrong.test",headers:{Cookie:player}}]) {
    const unauth=new WebSocket(url,opts);
    const [err]=await once(unauth,"error");
    assert.match(err.message,/403/);
  }
  const sockets=[];
  const connect = async cookie => {
    const ws=new WebSocket(url,{origin,headers:{Cookie:cookie}});
    const [first]=await once(ws,"message");
    assert.equal(JSON.parse(first).type,"ready");
    sockets.push(ws);
    return ws;
  };
  const reader=await connect(player), master=await connect(dm);
  assert.deepEqual(live.seats().sort((a,b)=>a-b),[1,19]); // presencia para el mundo vivo, aunque el cliente no mande pulso
  const receive = (ws, type) => new Promise(resolve => {
    const listen = raw => {
      const msg = JSON.parse(raw);
      if(msg.type===type) {ws.off("message",listen);resolve(msg);}
    };
    ws.on("message",listen);
  });
  const pending=receive(reader,"map"), seen=receive(master,"map");
  for(const ws of sockets)ws.send(JSON.stringify({type:"watch",place:1,rev:p.map.rev}));
  const cmd={kind:"map",op:"move",token:me.id,place:1,mapOnly:true,x:me.x+1,y:me.y};
  await api(other,cmd,403);
  const moved=await api(player,cmd);
  assert.deepEqual(Object.keys(moved),["map"]);
  const [visible,full]=await Promise.all([pending,seen]);
  assert.equal(visible.map.rev,moved.map.rev);
  assert.equal(visible.map.tokens.find(t=>t.mine).x,cmd.x);
  assert.ok(!visible.map.tokens.some(t=>t.name==="Oculto"));
  assert.ok(full.map.tokens.some(t=>t.name==="Oculto"));
  const refresh=receive(reader,"refresh");
  const box=await api(dm,{kind:"map",place:1,op:"add",tokenKind:"object",name:"Buzón",x:cmd.x,y:cmd.y-1});
  assert.deepEqual(await refresh,{type:"refresh"});
  const target=box.map.tokens.find(t=>t.name==="Buzón");
  const state=await api(player,{kind:"act",last:0,interact:{place:1,token:target.id,x:target.x,y:target.y}});
  assert.equal(state.turns.at(-1).action,"Examino Buzón.");
  assert.equal(state.turns.at(-1).final,null);
  await api(dm,{kind:"map",place:1,op:"settings",locked:true});
  const blocked=await api(player,{...cmd,x:me.x},400);
  assert.match(blocked.error,/bloqueó/);
  // Las 21 plazas escuchan simultáneamente. Antes de abrir la sala, terminamos las
  // escrituras de preparación para que ningún aviso anterior interfiera en la prueba.
  const logins = Array.from({length:21}, (_,i) => i+1).map(n => {
    if(n === 1) return player;
    if(n === 2) return other;
    if(n === 19) return dm;
    const cookie=logIn(n);
    if(n<=18) DB.db.prepare("INSERT INTO character_events(player,rev,sheet,actor,created,message) SELECT ?,1,sheet,actor,created,message FROM character_events WHERE player=1 AND rev=1").run(n);
    return cookie;
  });
  const unlocked = await api(dm,{kind:"map",place:1,op:"settings",locked:false});
  const clients=await Promise.all(logins.map((cookie,i)=>i===0 ? reader : i===18 ? master : connect(cookie)));
  assert.equal(clients.length,21);
  const updates=clients.map(ws=>receive(ws,"refresh"));
  await api(player,{kind:"roll",seq:state.turns.at(-1).seq});
  for (const event of await Promise.all(updates)) assert.deepEqual(event,{type:"refresh"});
  const subscribers=clients.filter((_,index)=>index!==1);
  const views=subscribers.map(ws=>receive(ws,"map"));
  for (const ws of subscribers) ws.send(JSON.stringify({type:"watch",place:1,rev:unlocked.map.rev}));
  const destination = [[1,0],[0,1],[-1,0],[1,1],[-1,1]].map(([dx,dy])=>({x:cmd.x+dx,y:cmd.y+dy}))
    .find(p=>!unlocked.map.tokens.some(tok=>tok.x===p.x&&tok.y===p.y));
  // El DM mueve la ficha a una casilla libre, incluso cuando el grupo rodea al jugador.
  const openCell=destination||{x:8,y:8};
  const result = await api(dm,{...cmd,...openCell});
  for(const msg of await Promise.all(views)) {
    assert.equal(msg.map.rev,result.map.rev);
    assert.equal(msg.map.tokens.some(t=>t.name==="Oculto"),msg.seat>18);
    assert.equal(msg.map.tokens.some(t=>t.mine),msg.seat<=18);
  }
  DB.db.exec("DELETE FROM sessions WHERE discord_id='1'");
  assert.equal(await app.liveMap(ref(player),{seat:1,place:1}),null);
  const closed=once(master,"close");
  master.send(JSON.stringify({type:"move"}));
  assert.equal((await closed)[0],1008);
});

test("cliente: con el canal caído mantiene la consulta, al volver recupera el nivel sin repetir escrituras", async () => {
  const connections = [], timers = new Map(), writes = [], watches = [];
  let interval, reads = 0, count = 0;
  class Channel {
    static OPEN = 1;
    readyState = 1;
    constructor(url) { this.url = url.href; connections.push(this); }
    send(data) { watches.push(JSON.parse(data)); }
    close() { this.onclose(); }
    ready() { this.onmessage({data: JSON.stringify({type:"ready"})}); }
  }
  const ctx = vm.createContext({
    seat:3, worldMap:{ place:2, shape:"oficinas", rev:7 }, page:"mesa",
    location:new URL("https://mesa.test/"), busy:false, URL, AbortSignal, queueMicrotask,
    window:{WebSocket:Channel,addEventListener(){}}, WebSocket:Channel,
    document:{hidden:false,addEventListener(){}}, world:{connection(){},update(){}},
    setInterval(fn,ms){interval={fn,ms};return interval;}, clearInterval(){},
    setTimeout(fn){timers.set(++count,fn);return count;},clearTimeout(key){timers.delete(key);},
    sync:async()=>{reads++;}, keepShape:m=>m,
    fetch:async(url,init)=>{
      writes.push(JSON.parse(init.body));
      return {ok:true,json:async()=>({map:{place:2,rev:8,shape:"oficinas"}})};
    }
  });
  const code = fs.readFileSync(new URL("../public/live.js",import.meta.url),"utf8");
  const live = vm.runInContext(code+"\nlive",ctx);
  live.start(); live.updated();
  const ws=connections[0];
  assert.equal(ws.url,"wss://mesa.test/live");
  ws.ready();
  await Promise.resolve();
  assert.equal(interval.ms,16000);
  await live.move({token:"demo",x:1,y:2});
  ws.close();
  assert.equal(interval.ms,2000);
  const poll=interval;
  timers.get(count)();
  connections[1].close();
  assert.equal(poll,interval,"un reintento fallido no aplaza la consulta de respaldo");
  const initial=reads;
  poll.fn(); await Promise.resolve();
  assert.equal(reads,initial+1);
  timers.get(count)();
  connections[2].ready();
  await Promise.resolve();
  assert.equal(reads,initial+2);
  assert.equal(watches.at(-1).rev,8);
  assert.equal(watches.at(-1).place,2);
  assert.equal(interval.ms,16000);
  assert.equal(writes.length,1);
  assert.equal(live.mergeMap({rev:7,place:2},ctx.worldMap).rev,8);
});

test("cliente: la ficha se adelanta al servidor, junta los pasos en espera y vuelve si uno no vale", async () => {
  const sent = [], answers = [];
  let reads = 0;
  const ctx = vm.createContext({
    seat:3, worldMap:{ place:2, shape:"s", rev:1, tokens:[{id:"yo",x:0,y:0}] }, page:"mesa", busy:false, AbortSignal, queueMicrotask,
    document:{hidden:false,addEventListener(){}}, window:{addEventListener(){}}, world:{connection(){},update(){}}, $:()=>({}),
    setInterval(){}, clearInterval(){}, setTimeout(){}, clearTimeout(){}, sync:async()=>{reads++;}, keepShape:m=>m,
    fetch:(url,init)=>{ sent.push(JSON.parse(init.body)); return new Promise(done=>answers.push(done)); }
  });
  const live = vm.runInContext(fs.readFileSync(new URL("../public/live.js",import.meta.url),"utf8")+"\nlive",ctx);
  const tick = () => new Promise(setImmediate);
  const reply = (x,rev,ok=true) => answers.shift()({ok,json:async()=>ok?{map:{place:2,shape:"s",rev,tokens:[{id:"yo",x,y:0}]}}:{error:"Esa casilla está ocupada."}});
  const step = x => live.move({walk:true,token:"yo",x,y:0});
  for (let x=1;x<=5;x++) step(x);
  assert.equal(live.full,true,"no se aleja más de cuatro casillas");
  assert.equal(live.ahead("yo").x,4);
  assert.equal(live.ahead("otra"),null);
  assert.equal(sent.length,1,"una petición a la vez");
  reply(1,2); await tick();
  assert.deepEqual(sent[1].path,[[2,0],[3,0],[4,0]]);
  assert.equal(ctx.worldMap.tokens[0].x,1);
  // Alguien se cruzó: se quedó en la 2 y lo que faltaba deja de valer.
  step(5); reply(2,3); await tick();
  assert.equal(live.ahead("yo"),null);
  assert.equal(sent.length,2,"el paso que salía de una casilla falsa no se envía");
  const before = reads;
  step(3); reply(0,0,false); await tick();
  assert.equal(live.ahead("yo"),null);
  assert.ok(reads>before,"tras un error vuelve a consultar la posición real");
});

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/d1.js";
import { TerrainLayer, mountTerrain } from "../public/phaser-terrain.js";
import { CharacterLayer } from "../public/phaser-characters.js";
import { ParticleLayer, curve } from "../public/phaser-particles.js";

test("Phaser se entrega bajo sesión, por separado y sin publicar node_modules", async t => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-phaser-test-"));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  t.after(() => DB.db.close());
  const email = "admin@example.com", id = "900000000000000001";
  const app = createApp({DB, env:{ADMIN_EMAIL:email}, assetsDir:path.join(root,"public"), uploadsDir:path.join(dir,"niveles")});
  const token = crypto.randomBytes(32).toString("base64url");
  const digest = crypto.createHash("sha256").update(token).digest("base64url");
  DB.db.prepare("INSERT INTO members(email,discord_id) VALUES(?,?)").run(email,id);
  DB.db.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").run(digest,id,email,Date.now()+60000);
  const get = (url, session=true) => app.fetch(new Request("https://mesa.test"+url, {
    headers:session ? {Cookie:"__Host-mesa="+token} : {}
  }));
  assert.doesNotMatch(await (await get("/")).text(), /vendor\/phaser|phaser-(terrain|characters|particles)/);
  for (const url of ["/vendor/phaser.js", "/phaser-terrain.js", "/phaser-characters.js", "/phaser-particles.js"]) {
    assert.match(await (await get(url,false)).text(), /Mesa privada/);
    const response = await get(url);
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/javascript/);
    assert.match(response.headers.get("cache-control"),/private/);
    const source = await response.text();
    if (url.startsWith("/vendor")) {
      assert.match(source,/MIT License/);
      assert.match(source,/4\.3\.0/);
    } else assert.match(source,/export (function mountTerrain|class (CharacterLayer|ParticleLayer))/);
  }
  assert.equal((await get("/node_modules/phaser/package.json")).status,404);
});

test("el terreno sigue la cámara y recicla solo los bloques visibles y vigentes", () => {
  const created = [], removed = [], destroyed = [];
  let scroll;
  const scene = {
    cameras:{main:{setScroll:(x,y) => { scroll = [x,y]; }}},
    textures:{
      addCanvas(key,source) { created.push([key,source]); return { refresh(){source.uploads++} }; },
      remove:key => removed.push(key)
    },
    add:{image:(x,y,key) => ({
      setOrigin(){return this;}, setDepth(){return this;},
      setPosition(x,y){this.pos=[x,y];return this;},
      setDisplaySize(w,h){this.size=[w,h];return this;},
      destroy(){destroyed.push(key);}
    })}
  };
  const blocks = [{cells:[16,8]}, {cells:[3,8]}];
  const map = {cam:{x:4.6,y:2.1},data:{tiles:"?"},chunk:cx=>blocks[cx]};
  const layer = new TerrainLayer(scene,map);
  const frame = {s:20, x0:0,y0:0,x1:18,y1:7};
  layer.render(frame);
  layer.render(frame);
  assert.deepEqual(scroll,[5,2]);
  assert.equal(created.length,2);
  // Al descubrir suelo nuevo solo se actualiza la textura del bloque modificado.
  Object.assign(blocks[0],{version:2,uploads:0});
  layer.render(frame);
  layer.render(frame);
  assert.equal(blocks[0].uploads,1);
  assert.equal(created.length,2);
  const edge = layer.parts.get("bloque-1-0").image;
  assert.deepEqual(edge.pos,[320,0]);
  assert.deepEqual(edge.size,[60,160]);
  layer.render({...frame,x0:16,s:30});
  assert.deepEqual(edge.pos,[480,0]);
  assert.deepEqual(removed,["bloque-0-0"]);
  blocks[1] = {cells:[3,8]};
  layer.render({...frame,x0:16});
  assert.equal(created.length,3);
  assert.equal(created[2][1],blocks[1]);
  map.data = {};
  layer.render(frame);
  assert.equal(layer.parts.size,0);
  assert.deepEqual(removed,["bloque-0-0","bloque-1-0","bloque-1-0"]);
  assert.deepEqual(destroyed,removed);
});

test("la escena toma un solo reloj y lo devuelve incluso si se pierde WebGL", t => {
  const host = {style:{},setAttribute(){},remove(){this.removed=true;}};
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  globalThis.document = {createElement:() => host,hidden:false};
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,"document",previous);
    else delete globalThis.document;
  });
  const clock = [], renderers = [], errors = [], sizes = [];
  let scene, destroys = 0, frames = 0;
  const Phaser = {
    Scene:class {}, Scale:{NONE:0}, WEBGL:2, AUTO:0,
    Game:class {
      constructor(config) {
        this.canvas = new EventTarget();
        this.renderer = {type:2};
        scene = new config.scene();
        scene.game = this;
        scene.scale = {width:config.width,height:config.height,resize(w,h){this.width=w;this.height=h;sizes.push([w,h]);}};
        scene.cameras = {main:{setOrigin(){return this;},setZoom(z){this.zoom=z;return this;},setSize(){}}};
        scene.create();
      }
      destroy(){destroys++;}
    }
  };
  const surface = {
    el:{isConnected:true,prepend(){}},data:{},w:480,h:320,resize(){},
    externalLoop:enabled=>clock.push(enabled),
    draw(){frames++;}
  };
  const dispose = mountTerrain(Phaser,surface,label=>renderers.push(label),error=>{
    errors.push(error);
    dispose();
  });
  assert.deepEqual(clock,[]);
  scene.update();
  scene.update();
  assert.deepEqual(clock,[true]);
  assert.deepEqual(renderers,["WebGL"]);
  assert.deepEqual([scene.scale.width,scene.scale.height,scene.cameras.main.zoom],[480,320,1]);
  // La escena sigue la densidad de la pantalla sin pasar del tope de píxeles.
  surface.dpr = 2;
  scene.update();
  assert.deepEqual([sizes.at(-1),scene.cameras.main.zoom],[[960,640],2]);
  Object.assign(surface,{w:1920,h:1080});
  scene.update();
  assert.ok(sizes.at(-1)[0]*sizes.at(-1)[1] <= 2560*1440 && scene.cameras.main.zoom > 1);
  scene.game.canvas.dispatchEvent(new Event("webglcontextlost"));
  dispose();
  scene.update();
  assert.equal(host.removed,true);
  assert.equal(errors.length,1);
  assert.equal(frames,4);
  assert.equal(destroys,1);
  assert.deepEqual(clock,[true,false]);
});

// Lienzo mínimo: cuenta lo que se pinta sin dibujar nada.
const fakeCanvas = () => ({width:0,height:0,getContext(){return {setTransform(){},clearRect(){}};}});
function characters(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis,"document");
  globalThis.document = {createElement:fakeCanvas};
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,"document",previous);
    else delete globalThis.document;
  });
  const textures = new Map(), images = new Set();
  const scene = {
    cameras:{main:{zoom:1}},
    textures:{
      addCanvas(key){assert.ok(!textures.has(key),"textura duplicada: "+key);const x={uploads:1,refresh(){this.uploads++;}};textures.set(key,x);return x;},
      remove:key => textures.delete(key)
    },
    add:{image:(x,y,key) => {
      const image={key,setOrigin(){return this;},setScrollFactor(n){this.scroll=n;return this;},setDepth(n){this.depth=n;return this;},
        setPosition(x,y){this.pos=[x,y];return this;},setDisplaySize(w,h){this.size=[w,h];return this;},destroy(){images.delete(this);}};
      images.add(image);
      return image;
    }}
  };
  const surface = {w:200,h:100,data:{place:1}}, layer = new CharacterLayer(scene);
  const draw = views => { layer.under(surface); layer.render(views); };
  const order = () => [...images].sort((a,b)=>a.depth-b.depth).map(x=>x.key.split("/").slice(2).join(" ")||x.key);
  return {layer,surface,scene,textures,images,draw,order};
}

test("las fichas respetan el orden, se repintan al cambiar y no dejan duplicados ni texturas sueltas", t => {
  const {surface,scene,textures,images,draw,order} = characters(t);
  let painted = 0;
  const ficha = (id,look,x=0) => ({id,pieces:["anillo","cuerpo"].map(key => ({key,x,y:0,w:48,h:48,density:1,stamp:()=>key==="cuerpo"?look:"",paint(){painted++;}}))});
  draw([ficha("a","rojo"),ficha("b","azul")]);
  assert.deepEqual(order(),["efectos","a anillo","a cuerpo","b anillo","b cuerpo"]);
  assert.equal(painted,4);
  draw([ficha("b","azul",30),ficha("a","rojo")]);
  assert.deepEqual(order(),["efectos","b anillo","b cuerpo","a anillo","a cuerpo"]);
  assert.equal(painted,4,"moverse o cambiar de orden no repinta");
  assert.deepEqual([...images].find(x=>x.key==="ficha/1/b/cuerpo").pos,[30,0]);
  draw([ficha("b","azul"),ficha("a","verde")]);
  assert.equal(painted,5,"solo se repinta el aspecto que cambió");
  assert.equal(textures.get("ficha/1/a/cuerpo").uploads,2);
  assert.equal(textures.get("efectos").uploads,3);
  draw([ficha("b","azul")]);
  assert.equal(images.size,3);
  assert.deepEqual([...textures.keys()].filter(k=>k.includes("/a/")),[]);
  surface.data = {place:2};
  draw([ficha("b","azul")]);
  assert.deepEqual([...textures.keys()].sort(),["efectos","ficha/2/b/anillo","ficha/2/b/cuerpo"]);
  scene.cameras.main.zoom = 2;
  draw([]);
  assert.deepEqual([...textures.keys()],["efectos"]);
  assert.deepEqual([...images][0].size,[200,100]);
});

test("el mapa entrega las mismas fichas a los dos motores y pinta cada una una sola vez", () => {
  const calls = [];
  let pose = null;
  const ctx = name => new Proxy({name,measureText:()=>({width:1})},{get:(o,k)=>o[k]??(()=>({addColorStop(){}})),set:()=>true});
  const box = {calls,console,Math,WeakMap,BIG_PROPS:{p:{}},performance:{now:()=>1000},Image:class{},pic:x=>x,
    chibiKit:{frame:[48,48],foot:[24,45]},chibiFrame:()=>({row:0,col:0,flip:false}),lookStamp:look=>JSON.stringify(look),
    groundRing:c=>calls.push([c.name,"anillo"]),drawChibi:(c,look)=>calls.push([c.name,look.id]),
    world:{bossView:()=>null,light(){},air(){},container(){}},arena:{pose:()=>pose,destinos:(s,c)=>calls.push([c.name,"destinos"]),ground:(s,c)=>calls.push([c.name,"casillas"]),over:(s,c)=>calls.push([c.name,"barras"])},cine:{view:()=>null,offset:()=>({x:0,y:0})}};
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(new URL("../public/stage.js",import.meta.url),"utf8")+"\nthis.MapScene=MapScene",box);
  const scene = Object.create(box.MapScene.prototype);
  Object.defineProperty(scene,"cell",{value:50});
  const token = (id,x,y) => ({id,x,y,kind:"player",name:id,look:{id}});
  Object.assign(scene,{ctx:ctx("propio"),w:200,h:200,dpr:1,immersive:true,dm:false,cam:{x:0,y:0},sel:null,hover:null,walk:[],tap:null,
    pos:{},data:{cols:4,rows:4,fog:"1".repeat(16),tokens:[token("delante",1,3),token("detras",1,1)]}});
  scene.follow = () => {}; scene.fogImg = () => ({});
  scene.draw(1000);
  assert.deepEqual(calls.splice(0),[["propio","casillas"],["propio","anillo"],["propio","detras"],["propio","anillo"],["propio","delante"],["propio","barras"],["propio","destinos"]]);
  let views;
  scene.draw(1000,() => {},{under:()=>ctx("intermedio"),render:v=>{views=v;}});
  assert.deepEqual(calls.splice(0),[["intermedio","casillas"],["propio","barras"],["propio","destinos"]],"con la capa de personajes, Canvas no las repite");
  assert.equal(scene.ctx.name,"propio");
  assert.deepEqual(Array.from(views,v=>v.id),["detras","delante"]);
  const body = views[0].pieces[1];
  assert.deepEqual([body.key,body.w,Math.round(body.w*body.density)],["cuerpo",50,48]);
  // En pelea el gesto desplaza la ficha y usa una caja con margen, con la misma densidad exacta de la hoja.
  pose = {anim:"ataque",k:.5,dx:.4,dy:0,turn:true};
  const hit = scene.tokenViews(50,1000)[0].pieces[1];
  assert.deepEqual([hit.w,Math.round(hit.w*hit.density),hit.density],[150,144,body.density]);
  assert.ok(hit.x < body.x && hit.x+hit.w > body.x+body.w+20, "la estocada cabe en la caja");
  pose = {anim:"caido",k:1,dx:0,dy:0};
  assert.deepEqual(Array.from(scene.tokenViews(50,1000)[0].pieces,p=>p.key),["cuerpo"], "un caído no lleva anillo");
});

test("las partículas salen solo de lo explorado, siguen el zoom, se limitan y se limpian", t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis,"document");
  const ctx = new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});
  globalThis.document = {createElement:()=>({getContext:()=>ctx})};
  t.after(() => { if (previous) Object.defineProperty(globalThis,"document",previous); else delete globalThis.document; });
  const textures = new Set(), emitters = [];
  const scene = {textures:{addCanvas:k=>textures.add(k),remove:k=>textures.delete(k)},add:{particles:(x,y,key,config)=>{
    const e = {key,config,shots:[],setDepth(d){this.depth=d;return this;},setScale(s){this.scale=s;},emitParticleAt(x,y,n){this.shots.push([x,y,n]);},killAll(){this.shots=[];this.kills=(this.kills||0)+1;},destroy(){this.gone=true;}};
    emitters.push(e); return e;
  }}};
  const layer = new ParticleLayer(scene,()=>0); // 0: todas las fuentes sueltan en cada cuadro
  assert.ok(emitters.every(e => e.config.emitting === false && e.config.maxAliveParticles > 0));
  const cols = 4, tiles = "aaaaaaaa", props = "y..y....", fog = "11101110"; // la segunda forja está sin explorar
  const map = {cell:50,w:200,h:100,cam:{x:0,y:0},pos:{},data:{place:1,shape:"a",cols,rows:2,fog,tokens:[]},
    open:(x,y)=>fog[y*cols+x]==="1",walkable:()=>true,chr:(l,x,y)=>(l==="tiles"?tiles:props)[y*cols+x],at:p=>p};
  layer.render(map,1000,16);
  assert.deepEqual([...new Set(layer.sources.map(o=>Math.floor(o.x)))],[0]);
  assert.ok(emitters.every(e => e.scale === 50));
  map.cell = 70; layer.render(map,1016,16);
  assert.ok(emitters.every(e => e.scale === 70), "el zoom no reinicia las partículas");
  const total = () => emitters.reduce((n,e)=>n+e.shots.length,0);
  let before = total(); layer.hit({type:"hit",crit:false},{x:0,y:0},{x:1,y:0},300,1016); const normal = total()-before;
  before = total(); layer.hit({type:"hit",crit:true},{x:0,y:0},{x:1,y:0},300,1016);
  assert.ok(total()-before > normal, "un crítico se nota más");
  before = total(); layer.hit({type:"hit"},null,null,300,1016); assert.equal(total(),before,"sin ficha visible no se ve nada");
  map.data = {...map.data,place:2}; layer.render(map,1032,16);
  assert.ok(emitters.every(e => e.kills === 2), "al cambiar de nivel no queda nada del anterior");
  layer.destroy();
  assert.equal(textures.size,0); assert.ok(emitters.every(e=>e.gone));
  assert.deepEqual([0,.25,.5,1].map(x=>curve([[0,0],[.5,1],[1,0]],x)),[0,.5,1,0]);
});

test("la luz se detiene en las paredes y en lo que no se ha explorado", () => {
  const box = {Math,matchMedia:()=>({matches:false}),document:{}};
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(new URL("../public/light.js",import.meta.url),"utf8")+"\nthis.luz=luz",box);
  const rows = ["aaaaaaa","aaawaaa","a?aaaaa"], walkT = {a:{sight:true},w:{sight:false}};
  const s = {walkT,walkP:{},inside:(x,y)=>x>=0&&y>=0&&x<7&&y<3,chr:(l,x,y)=>l==="tiles"?rows[y][x]:"."};
  const ray = (x,y,a) => +box.luz.ray(s,x,y,a,5).toFixed(2);
  assert.equal(ray(1.5,1.5,0),2.3,"la pared de la columna 3 la corta y solo se ilumina su cara");
  assert.equal(ray(1.5,.5,0),5,"sin obstáculos llega hasta su alcance");
  assert.equal(ray(1.5,1.5,Math.PI/2),0.15,"la luz se desvanece antes de la zona sin terreno");
});


test("La exploración enciende la luz sin dibujar niebla por casillas en ambos motores",()=>{
  const box={BIG_PROPS:{},arena:{combat:false,ground(){}},cine:{view:()=>null},world:{scale:()=>48,light(){}}};
  vm.runInNewContext(fs.readFileSync(new URL("../public/stage.js",import.meta.url),"utf8")+"\nthis.M=MapScene",box);
  const s=Object.create(box.M.prototype),ctx=new Proxy({},{get:()=>()=>{}});
  let masks=0;
  Object.assign(s,{immersive:true,dm:false,data:{tokens:[{mine:true}],cols:5,rows:5,sight:5,vision:true},
    cam:{x:0,y:0},w:160,h:160,fogImg:()=>{masks++;return {}},open:()=>true});
  for(const engine of [undefined,()=>{}])s.drawGround(ctx,48,1,engine);
  assert.equal(masks,0);
  for(const key of ["dm","bg"]){
    s[key]=true;assert.equal(s.lightingOnly(),false);s[key]=false;
  }
  s.data.vision=false;s.drawGround(ctx,48,1);
  s.data.vision=true;box.arena.combat=true;s.drawGround(ctx,48,1);
  assert.equal(masks,2);
});

test("Phaser reduce la textura de iluminación sin reducir la resolución del personaje",t=>{
  const {layer,surface,images,draw}=characters(t);
  Object.assign(surface,{w:1920,h:1080,lightingOnly:()=>true});
  draw([]);
  assert.equal(layer.dpr,1);
  assert.deepEqual([layer.canvas.width,layer.canvas.height],[480,270]);
  assert.deepEqual([...images][0].size,[1920,1080]);
  surface.lightingOnly=()=>false;draw([]);
  assert.equal(layer.canvas.width,1920);
});

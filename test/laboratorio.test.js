import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import { lore, RAZAS } from "../scripts/probar-razas.js";
import { RACIALES } from "../src/raciales.js";
import pruebas from "../src/efectos-lab.json" with { type:"json" };
import { tarjetaRaza } from "../src/dev.js";
import { battlefield } from "../src/battlefield.js";
import { cabe, occupied, radioDe, steps } from "../src/maps.js";

function tablero(radio) {
  const p={id:"p",kind:"player",seat:1,x:2,y:7}, t={id:"j",kind:"enemy",x:7,y:7,radio};
  const m={cols:16,rows:16,tiles:"a".repeat(256),props:"",fog:"1".repeat(256),tokens:[p,t]};
  const x={seat:1,side:"A",fid:"p",e:{}}, y={token:"j",fid:"j",side:"B",e:{}};
  return {m,p,t,x,y,F:battlefield(m,{fighters:[x,y]})};
}
test("El laboratorio cubre el catálogo y no da por buenas cartas ausentes o manuales",()=>{
  assert.deepEqual(Object.keys(pruebas).sort(),Object.keys(RACIALES).sort());
  for(const [id,v] of Object.entries(pruebas)){
    assert.equal(v.efectos.length===0,v.estado==="pendiente",id);
    if(RACIALES[id].nota || RACIALES[id].manual) assert.notEqual(v.estado,"verificada",id);
  }
  assert.match(tarjetaRaza("Ryūzoku"),/Sin habilidades/);
  assert.match(tarjetaRaza("Neko’s"),/class="parcial"/);
  assert.match(tarjetaRaza("Hebi"),/class="verificada"/);
  assert.equal(RAZAS.map(tarjetaRaza).join("").match(/<p class=/g).length,194);
});
test("Los seis jefes del catálogo tienen huella y los demás ocupan una casilla",()=>{
  assert.deepEqual([...lore.creatures.values()].filter(radioDe).map(c=>[c.id,radioDe(c)]),
    [[1011,.25],[1012,.25],[1013,1],[1014,1],[1015,4],[1016,1]]);
  // 1015 es el único jefe de rango S. Un semijefe mide 1,5 y pisa una sola casilla.
  for(const cuerpo of [.25,1,4]){
    const {m,p,t,x,y,F}=tablero(cuerpo), r=Math.floor(cuerpo);
    p.x=t.x-r-1;
    assert.equal([...m.tiles].filter((_,k)=>occupied(m,k%16,k>>4,p.id)).length,(r*2+1)**2);
    assert.equal(F.gap(x,y),1);
    assert.equal(F.gapTo(y,{x:p.x,y:p.y,radio:1}),1);
    assert.ok(F.reaches(x,y,1)&&F.reaches(y,x,1));
    p.y-=r;
    assert.equal(F.charge(x,y,1)?.n,0);
    p.y+=r;
    assert.equal(F.step(x,{x:p.x+1,y:p.y},6),null);
    assert.equal(F.step(y,{x:6,y:7},6),null);
    assert.equal(F.push(x,y,9),15-7-r);
  }
});
test("No se recorta el cuerpo contra paredes, bordes ni en arenas pequeñas",()=>{
  const {m,F,x,y,p}=tablero(4);
  assert.ok(cabe(m,7,7,4,"j"));
  assert.ok(!cabe(m,3,7,4,"j"));
  m.tiles=m.tiles.slice(0,60)+"w"+m.tiles.slice(61);
  assert.equal(F.step(y,{x:8,y:7},2),null);
  assert.throws(()=>F.enter({radio:4,e:{name:"Jefe"},side:"B"},[p]),/No hay espacio/);
  assert.ok(F.spots(y).every(c=>!occupied(m,c.x,c.y)));
  assert.equal(F.step(x,{x:17,y:6},4),null);
});
test("Ocho direcciones cuestan un paso, sin atravesar esquinas",()=>{
  const {m,p,x,F}=tablero(2);
  assert.equal(F.cells(x,1).length,8);
  assert.equal(steps(m,p,{x:3,y:8},{limit:1}),1);
  const k=7*m.cols+3;
  m.tiles=m.tiles.slice(0,k)+"w"+m.tiles.slice(k+1);
  assert.equal(steps(m,p,{x:3,y:8},{limit:1}),Infinity);
  assert.equal(F.step(x,{x:3,y:8},1),null);
});
test("Teclado, toque, pérdida de foco y selección desde el borde del jefe",()=>{
  const arena={combat:false}, ctx={arena,pic:()=>"",world:{blocked:()=>false},BIG_PROPS:{a:{}},performance:{now:()=>0}};
  const scene=vm.runInNewContext(fs.readFileSync(new URL("../public/stage.js",import.meta.url),"utf8")+"\nObject.create(MapScene.prototype)",ctx);
  const pasos=[];
  Object.assign(scene,{pos:{},walk:[],data:tablero(4).m,walker:()=>null,step:(x,y)=>pasos.push([x,y])});
  assert.equal(scene.tokenAt({x:3,y:3}).id,"j");
  const vista=scene.tokenViews(20,0).find(v=>v.id==="j");
  const huella=vista.pieces.find(p=>p.key==="huella");
  assert.deepEqual([huella.x,huella.y,huella.w,huella.h],[60,60,180,180]);
  scene.press("w");scene.press("arrowright");scene.stride(50);
  scene.lift("w");scene.stride(210);scene.lift();
  scene.press("sw");scene.lift("sw");scene.stride(400);
  scene.press("d");scene.lift();scene.stride(600);
  arena.combat=true;
  scene.press("s");scene.press("a");scene.stride(800);scene.stride(1000);
  assert.deepEqual(pasos,[[1,-1],[1,0],[-1,1],[-1,1]]);
});

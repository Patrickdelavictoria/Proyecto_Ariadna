import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function sonido(){
  const boss={side:"B",jefe:{grado:"A",pizza:true}};
  const box={director:false,seat:1,sheets:{},addEventListener(){},
    fights:[{id:1,status:"combat",fighters:[{seat:1},boss,{side:"B",sprite:{}}]}]};
  vm.runInNewContext(fs.readFileSync("public/sound.js","utf8")+"\nplayMusic=w=>globalThis.track=w",box);
  return {box,boss};
}
test("El tema de Papa Jhons respeta la pista del DM y cesa cuando solo quedan esbirros",()=>{
  const {box,boss}=sonido();
  box.updateSound({});
  assert.equal(box.track.theme,"pizza");
  box.updateSound({sound:{pistas:{jefe:{url:"/sonido/dm.mp3"}}}});
  assert.equal(box.track.url,"/sonido/dm.mp3");
  boss.dead=true;
  box.updateSound({sound:{pistas:{}}});
  assert.equal(box.track.theme,"pelea");
  boss.dead=false;boss.jefe={grado:"S"};
  box.updateSound({});
  assert.equal(box.track.theme,"jefe");
});
test("El arreglo en 6/8 completa un ciclo con notas válidas y vuelve al primer compás",()=>{
  const {box}=sonido(),notes=[];
  box.tone=(n,d)=>{assert.ok(n>0&&d>0);notes.push(n)};
  box.noise=()=>{};
  const count=vm.runInNewContext("pizzaScore.length*6",box);
  for(let i=0;i<count;i++)box.pizzaBeat(i,.14,0,null);
  assert.ok(notes.length>count);
  const first=notes[0];
  notes.length=0;
  box.pizzaBeat(count,.14,0,null);
  assert.equal(notes[0],first);
});

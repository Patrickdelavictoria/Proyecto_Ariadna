import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {recorrido,llegada} from '../godot/llegada.mjs'
import {loadMap,dist} from '../src/maps.js'
import {propAt,walkable} from '../src/tiles.js'

test('Llegada · cien entradas conectadas sin puertas, vacío ni ocupantes',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const m=await loadMap(a.sql,1),sitios=new Set()
 assert.equal(m.cols*m.rows,90000)
 for(let i=0;i<100;i++){
  const {inicio,caja,patrulla,alrededor}=recorrido(m,()=>i/100)
  sitios.add(inicio.y*300+inicio.x)
  assert.ok(dist(inicio,caja)>=4)
  for(const p of [inicio,caja,patrulla,...alrededor]){
   assert.ok(walkable(m,p.x,p.y)&&!propAt(m,p.x,p.y).hole)
   assert.ok(!m.tokens.some(o=>dist(o,p)===0))
  }
 }
 assert.ok(sitios.size>90)
})
for(const ruta of [0,1])test('Llegada · prueba con Dranx, opción '+(ruta+1),async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await llegada(a,()=>ruta?0.23:0.7)
 let v=await q.accion()
 assert.equal(v.nombre,'Dranx')
 assert.ok(v.cupo>0&&v.cupo<5)
 const falso=await q.accion({op:'elegir',rev:v.rev,n:0})
 assert.equal(falso.rev,0)
 for(let n=0;n<350&&!v.fin;n++){
  const orden={op:v.opciones.length?'elegir':'andar',dx:v.dx,dy:v.dy,n:v.opciones.length===2?ruta:0,rev:v.rev}
  v=await q.accion(orden)
  if(n===0)assert.equal((await q.accion(orden)).rev,v.rev)
  if(n%10===0||v.aviso||(!v.dx&&!v.dy))await a.app.wander(()=>0.31)
 }
 assert.ok(v.fin,JSON.stringify([q.banderas,v.x,v.y,v.aviso]))
 assert.equal(!!q.banderas.abierta,!!ruta)
 assert.equal(!!q.banderas.senas,!!ruta)
 assert.equal(!!a.ficha().rasgos?.includes('Idioma universal de los Backrooms'),!ruta)
 await q.accion({op:'elegir',n:0,rev:v.rev})
 for(const item of [78,84])assert.equal(a.ficha().inv.filter(i=>i.item===item).reduce((s,i)=>s+i.cant,0),1)
})

test('La caja de bienvenida conserva la ronda hasta que se resuelve el encuentro',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await llegada(a,()=>0.41)
 const m=await loadMap(a.sql,1)
 const grupo=m.tokens.filter(t=>t.rondaInicial)
 assert.equal(grupo.length,5)
 assert.equal(new Set(grupo.map(t=>t.bandada)).size,1)
 assert.ok(grupo.every(t=>dist(t,q.recorrido.caja)<=2))
 await a.app.wander(()=>0.37)
 const despues=await loadMap(a.sql,1)
 assert.ok(despues.tokens.filter(t=>t.rondaInicial).every(t=>t.danza))
})

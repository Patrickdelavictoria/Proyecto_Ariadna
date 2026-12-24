import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import {readFileSync} from 'node:fs'
import {guiones,registro} from '../godot/escenas.mjs'
import {mesa} from '../godot/mesa.mjs'
import {llegada,apodo} from '../godot/llegada.mjs'
test('Cine · una vez por ficha y sin efectos sobre el progreso',()=>{
 const db=new Database(':memory:'),p={x:1,y:1}
 const emitir=registro(db,'primera')
 const f=Object.freeze({contacto:true,idioma:true})
 const lista=guiones(f,p,{patrulla:p,caja:p})
 assert.ok(lista.every(e=>e.duracion>=3&&e.duracion<=8&&e.pasos.every(s=>s.t+s.d<=e.duracion+.001)))
 assert.deepEqual(emitir(lista).map(e=>e.id),lista.map(e=>e.id))
 assert.deepEqual(emitir(lista),[])
 assert.equal(registro(db,'otra')(lista).length,lista.length)
 db.close()
})

test('Cine · una partida nueva vuelve a mostrar la caída',async()=>{
 for(let vez=0;vez<2;vez++){
  const a=await mesa()
  try{
   a.estrenos=registro(a.base,'demo:'+a.seat)
   const v=await (await llegada(a,()=>.7)).accion()
   assert.deepEqual(v.escenas.map(e=>e.id),['Caida','Despertar'])
  }finally{a.close()}
 }
 // Un registro en disco sobreviviría a la partida y dejaría la siguiente sin escenas.
 assert.doesNotMatch(readFileSync(new URL('../godot/servidor.mjs',import.meta.url),'utf8'),/escenas\.db/)
})

test('Godot · cada NPC con retrato encuentra su archivo',()=>{
 assert.equal(apodo('Kaien Arashi'),'kaien-arashi')
 assert.equal(apodo('Sebastián'),'sebastian')
})

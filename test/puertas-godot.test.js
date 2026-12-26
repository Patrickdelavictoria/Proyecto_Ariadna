import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {llegada} from '../godot/llegada.mjs'
import {loadMap,saveMap,explorar} from '../src/maps.js'
for(const [x,nivel] of [[139,4],[161,6]])test('Godot · puerta al nivel '+nivel,async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await llegada(a,()=>.7)
 const m=await loadMap(a.sql,1),p=m.tokens.find(t=>t.seat===a.seat)
 Object.assign(p,{x,y:130})
 explorar(m,x,130)
 await saveMap(a.sql,m)
 const v=await q.accion()
 assert.deepEqual(v.puerta,{x,y:129})
 const res=await q.accion({op:'cruzar',rev:v.rev,...v.puerta})
 assert.equal(+res.nivel,nivel,res.aviso)
 // De otro nivel se parte de cero: el plano llega entero.
 assert.ok(res.plano.tiles&&!res.plano.patch)
 assert.deepEqual(res.opciones,[])
})

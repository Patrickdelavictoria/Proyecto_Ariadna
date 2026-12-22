import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import {guiones,registro} from '../godot/escenas.mjs'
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

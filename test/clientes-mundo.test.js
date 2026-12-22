import test from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {remota} from '../godot/remota.mjs'
import {panel} from '../godot/paneles.mjs'
import {loadMap,saveMap,explorar} from '../src/maps.js'
import {entorno} from '../godot/mundo.mjs'

test('Las opciones de la radio se conservan y solo se manda la que se eligió', async()=>{
 const opciones=['escuchar','sintonizar','apagar'].map(id=>({id,texto:id}))
 const m={tokens:[],mundo:{eventos:[{id:31,interaccion:{opciones}}]}}
 const v=entorno(m,{x:1,y:1})
 assert.equal(v.acciones.length,3)
 let orden
 const r=await panel({jugador:async b=>{orden=b;return {mundo:{texto:'Silencio'}}}}, {...v.acciones[2],seat:19})
 assert.deepEqual(orden,{kind:'mundo',op:'interactuar',id:31,opcion:'apagar'})
 assert.equal(r.text,'Silencio')
})

test('Mesa compartida · leer, aceptar y volver a consultar el diario de Dranx',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const m=await loadMap(a.sql,1)
 Object.assign(m.tokens.find(p=>p.seat===a.seat),{x:147,y:156})
 explorar(m,147,156)
 await saveMap(a.sql,m)
 await a.app.latido({now:Date.now(),presentes:new Set([a.seat])})
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 const v=await q.accion()
 assert.ok(v.junto)
 const {id}=v.expediciones.ofertas[0]
 await panel(q,{accion:'aceptar',id})
 const e=(await q.accion()).expediciones.mias.find(e=>e.id===id)
 assert.ok(e.objetivos.length)
 await assert.rejects(panel(q,{accion:'aceptar',id}))
})

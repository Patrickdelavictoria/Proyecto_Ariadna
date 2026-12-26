// Al explorar, Godot anda suelto por el plano que ya tiene y le cuenta a la mesa qué casillas pisó. Aquí se comprueba lo que comparten los dos.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mesa} from '../godot/mesa.mjs'
import {remota} from '../godot/remota.mjs'
import {camino,encara} from '../godot/llegada.mjs'
import {tablas} from '../godot/tablas.mjs'
import {MOVE} from '../src/maps.js'
import {walkable} from '../src/tiles.js'

test('Godot · sabe por dónde se pasa igual que el servidor',()=>{
 const horneadas=JSON.parse(readFileSync(new URL('../media/godot/piezas.json',import.meta.url),'utf8'))
 for(const [k,v] of Object.entries(tablas()))assert.deepEqual(horneadas[k],v,k+': corre node godot/tablas.mjs')
})

test('Godot · el recorrido que avisa tiene que empezar donde está y no saltar',()=>{
 const p={x:5,y:7}
 assert.deepEqual(camino({dx:1,dy:-1},p),[[6,6]])
 assert.deepEqual(camino({desde:[5,7],camino:[[1,0],[1,1],[0,1]]},p),[[6,7],[7,8],[7,9]])
 assert.equal(camino({desde:[4,7],camino:[[1,0]]},p),null)
 for(const malo of [[],[[2,0]],[[0,0]],[['1',0]],'mal',Array(MOVE+1).fill([1,0])])assert.equal(camino({camino:malo},p),null)
 assert.deepEqual([[0,1],[-1,0],[1,0],[0,-1]].map(d=>encara({camino:[[1,1],d]})),[0,1,2,3])
})

test('Godot · varias casillas de una vez llegan a la mesa en un solo aviso',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 let e
 for(const fin=Date.now()+6000;(e=await q.accion()).aviso;await new Promise(r=>setTimeout(r,40)))assert.ok(Date.now()<fin,e.aviso)
 const m=e.plano,ocupa=(x,y)=>e.actores.some(k=>k.x===x&&k.y===y)
 const d=[[0,1],[0,-1],[1,0],[-1,0]].find(([dx,dy])=>[1,2,3].every(k=>walkable(m,e.x+dx*k,e.y+dy*k)&&!ocupa(e.x+dx*k,e.y+dy*k)))
 assert.ok(d,'hay tres casillas libres en línea')
 const v=await q.accion({op:'andar',rev:e.rev,desde:[e.x,e.y],camino:[d,d,d]})
 assert.deepEqual([v.x,v.y,v.aviso],[e.x+3*d[0],e.y+3*d[1],''])
 // Si la mesa ya lo tenía en otro sitio, el recorrido no vale.
 const w=await q.accion({op:'andar',rev:v.rev,desde:[e.x,e.y],camino:[d]})
 assert.deepEqual([w.x,w.y],[v.x,v.y])
})

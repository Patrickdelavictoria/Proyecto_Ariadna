// Lo que Godot necesita saber de cada pieza de src/tiles.js y no se ve en su dibujo: por dónde no se pasa, qué tapa la vista,
// qué es pared y qué alumbra. Vive en media/godot/piezas.json. Al cambiar una pieza: node godot/tablas.mjs
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {TILES,PROPS} from '../src/tiles.js'
const claves=(o,fn)=>Object.entries(o).filter(([,d])=>fn(d)).map(([k])=>k).join('')
const luces=o=>Object.fromEntries(Object.entries(o).filter(([,d])=>d.light).map(([k,d])=>[k,d.light]))
export const tablas=()=>({
 opacas:{suelos:claves(TILES,d=>!d.sight),objetos:claves(PROPS,d=>!d.sight)},
 firmes:{suelos:claves(TILES,d=>!d.walk),objetos:claves(PROPS,d=>!d.walk)},
 // Las placas de los edificios son un tramo de pared con su rótulo.
 paredes:claves(TILES,d=>d.wall||!d.walk&&!d.sight),
 luces:{suelos:luces(TILES),objetos:luces(PROPS)},
})
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const ruta=fileURLToPath(new URL('../media/godot/piezas.json',import.meta.url))
 writeFileSync(ruta,JSON.stringify({...JSON.parse(readFileSync(ruta,'utf8')),...tablas()})+'\n')
 console.log('Tablas al día en media/godot/piezas.json')
}

import {mesa} from '../godot/mesa.mjs'
import {loadMap} from '../src/maps.js'
import {navegador} from '../godot/vista.mjs'
import {writeFileSync} from 'node:fs'
const a=await mesa()
let w
try{
 const {tiles,props,cols}=await loadMap(a.sql,1)
 w=await navegador(a.origin)
 const {keys,png}=w.atlas
 writeFileSync('atlas.png',Buffer.from(png,'base64'))
 writeFileSync('map.json',JSON.stringify({tiles,props,cols,keys}))
}finally{await w?.browser.close();a.close()}

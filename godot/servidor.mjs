import {panel} from "./paneles.mjs"
import {writeFileSync,readFileSync,unlinkSync} from "node:fs"
import Database from 'better-sqlite3'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {registro} from "./escenas.mjs"
import {banco} from "./sonidos.mjs"
import {WebSocketServer} from 'ws'
import {mesa} from './mesa.mjs'
import {llegada} from './llegada.mjs'
import {navegador} from './vista.mjs'
import {WANDER_MS} from '../src/maps.js'
const [puerto,clave,ensayo]=process.argv.slice(2)
if(!clave||!Number.isInteger(+puerto))throw Error('Inicia el proyecto desde Godot')
const wss=new WebSocketServer({host:'127.0.0.1',port:+puerto,maxPayload:4096})
let cliente,a,web,vistas,modo='mapa',cerrando=false
const salir=async()=>{
 if(cerrando)return
 cerrando=true
 try{const f=join(homedir(),'.ariadna','mesa-local');if(ensayo!=='prueba'&&readFileSync(f,'utf8')===a?.origin)unlinkSync(f)}catch{}
 await web?.browser.close().catch(()=>{})
 vistas?.close()
 a?.close()
 process.exit()
}
const limite=setTimeout(salir,30000)
process.on('SIGTERM',salir)
wss.on('connection',(ws,req)=>{
 if(cliente||req.headers.origin||req.headers.authorization!=='Bearer '+clave)return ws.close()
 cliente=ws
 clearTimeout(limite)
 ws.on('close',salir)
 const enviar=o=>{if(ws.readyState===1)ws.send(JSON.stringify(o))}
 let q,cola=Promise.resolve(),imagen=false,ultimo=Date.now(),teclas=new Set()
 function serie(fn){
  cola=cola.then(fn).catch(e=>{console.error(e.message);enviar({error:e.message})})
 }
 const actualizar=async b=>enviar({estado:await q.accion(b)})
 async function cambiar(v){
  if(!['mapa','mesa'].includes(v))return
  for(const key of teclas)await web.page.keyboard.up(key)
  teclas.clear()
  await web.page.mouse.up()
  modo=v
  enviar({modo})
  if(v==='mapa')await actualizar({})
 }
 ws.on('message',raw=>serie(async()=>{
  const b=JSON.parse(raw)
  ultimo=Date.now()
  if(b.op==='salir')return salir()
  if(!q||!web)return
  if(b.op==='modo')return cambiar(b.valor)
  if(modo==='mapa'){
   if(b.op==='panel')return enviar({panel:await panel(a,b)})
   if(['andar','cruzar','elegir','ver','finCine'].includes(b.op))await actualizar(b)
  }else if(b.op==='entrada'){
   if(b.tipo==='tecla')teclas.add(b.key)
   if(b.tipo==='soltar')teclas.delete(b.key)
   await web.entrada(b)
  }else if(b.op==='cuadro'&&!imagen){
   imagen=true
   web.page.screenshot({type:'jpeg',quality:82,timeout:4000}).then(bytes=>{
    if(modo!=='mapa'&&ws.readyState===1)ws.send(bytes)
   }).catch(()=>enviar({reintentar:true})).finally(()=>{imagen=false})
  }
 }))
 serie(async()=>{
  a=await mesa()
  if(ensayo!=="prueba"){
   const dir=join(homedir(),".ariadna")
   mkdirSync(dir,{recursive:true})
   writeFileSync(join(dir,'mesa-local'),a.origin,{mode:0o600})
   vistas=new Database(join(dir,"escenas.db"))
  }
  a.estrenos=registro(vistas||a.base,"demo:"+a.seat+":"+a.ficha().template)
  q=await llegada(a,ensayo==="prueba"?()=>0.7:Math.random)
  web=await navegador(a.origin)
  enviar({atlas:web.atlas})
  try{enviar({audio:await banco(web.page.context())})}catch(e){console.error(e);enviar({error:"No se pudo preparar el audio"})}
  await actualizar({})
  setInterval(()=>serie(async()=>{
   if(Date.now()-ultimo>60000)return salir()
   await a.app.wander()
   if(modo==='mapa')await actualizar({})
   else if(modo==='mesa'){
    const v=await q.accion({})
    if(v.escenas?.length)await web.page.evaluate(escenas=>cine.personales(escenas),v.escenas)
   }
  }),WANDER_MS)
 })
})

import {panel} from "./paneles.mjs"
import {writeFileSync,readFileSync,unlinkSync} from "node:fs"
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {registro} from "./escenas.mjs"
import {WebSocketServer} from 'ws'
import {mesa} from './mesa.mjs'
import {llegada} from './llegada.mjs'
import {WANDER_MS} from '../src/maps.js'
// Solo la Llegada de prueba: una mesa en memoria con su misión. Sin navegador: las piezas y los sonidos
// ya vienen horneados (godot/hornear.mjs). Una mesa compartida o real se abre con --mesa y Godot entra solo.
const [puerto,clave,ensayo]=process.argv.slice(2)
if(!clave||!Number.isInteger(+puerto))throw Error('Inicia el proyecto desde Godot')
const wss=new WebSocketServer({host:'127.0.0.1',port:+puerto,maxPayload:4096})
let cliente,a,cerrando=false
const salir=async()=>{
 if(cerrando)return
 cerrando=true
 try{const f=join(homedir(),'.ariadna','mesa-local');if(ensayo!=='prueba'&&readFileSync(f,'utf8')===a?.origin)unlinkSync(f)}catch{}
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
 let q,cola=Promise.resolve(),ultimo=Date.now()
 function serie(fn){
  cola=cola.then(fn).catch(e=>{console.error(e.message);enviar({error:e.message})})
 }
 // Godot guarda el plano que ya recibió: solo viaja lo que cambió. Con «ver» pide otra vez todo.
 let plano=''
 const actualizar=async b=>{
  if(b.op==='ver')plano=''
  const v=await q.accion({...b,plano})
  if(v.plano)plano=v.plano.shape
  enviar({estado:v})
 }
 ws.on('message',raw=>serie(async()=>{
  const b=JSON.parse(raw)
  ultimo=Date.now()
  if(b.op==='salir')return salir()
  if(!q)return
  if(b.op==='panel')return enviar(b.fondo?{pelea:await panel(a,b)}:{panel:await panel(a,b)})
  if(['andar','cruzar','elegir','ver','finCine','soltar'].includes(b.op))await actualizar(b)
 }))
 serie(async()=>{
  a=await mesa()
  if(ensayo!=="prueba"){
   const dir=join(homedir(),".ariadna")
   mkdirSync(dir,{recursive:true})
   writeFileSync(join(dir,'mesa-local'),a.origin,{mode:0o600})
  }
  // Vive en la misma base que la ficha: si la partida empieza de cero, las escenas también.
  a.estrenos=registro(a.base,"demo:"+a.seat+":"+a.ficha().template)
  q=await llegada(a,ensayo==="prueba"?()=>0.7:Math.random)
  // F2 abre esta misma mesa en el navegador del equipo, con el mismo personaje.
  enviar({web:a.origin+'/dev/login?as=kael'})
  await actualizar({})
  setInterval(()=>serie(async()=>{
   if(Date.now()-ultimo>60000)return salir()
   await a.app.wander()
   await actualizar({})
  }),WANDER_MS)
 })
})

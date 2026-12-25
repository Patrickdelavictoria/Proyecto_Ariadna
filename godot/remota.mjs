import {entorno} from './mundo.mjs'
// Une Godot a una mesa compartida por la misma vía que la web: POST /api para actuar y /live para enterarse.
// Solo maneja lo que el servidor ya filtró para este jugador. No abre la base de datos ni decide reglas.
import {WebSocket} from 'ws'
import {apodo} from './llegada.mjs'
import {dist,lineOfSight} from '../src/maps.js'

// El acceso sin Discord existe solo en la demostración local.
export const esLocal=o=>/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o||'')
const CORTE='Sin conexión con la mesa. Reintentando…'

function coser(texto,tramos){
 let en=0
 const out=[]
 for(const [i,t] of tramos){out.push(texto.slice(en,i),t);en=i+t.length}
 return out.join('')+texto.slice(en)
}
// Mismo trato que keepShape en public/app.js. Devuelve null si el plano parte de otro que aquí no se tiene.
export function unirMapa(nuevo,previo){
 const desde=nuevo.shapeSame?nuevo.shape:nuevo.patch?.from
 if(desde!==undefined&&desde!==previo?.shape)return null
 const m={...nuevo}
 for(const k of ['fog','tiles','props']){
  if(m.packed)m[k]=m[k].replace(/(.)<([0-9a-z]+)>/g,(_,c,n)=>c.repeat(parseInt(n,36)))
  const p=m.patch?.[k]
  if(p!==undefined)m[k]=typeof p==='string'?p:coser(previo[k],p)
  else if(m[k]===undefined)m[k]=previo[k]
 }
 delete m.packed;delete m.patch
 return m
}

const hoja=t=>Object.values(t.sprite?.anims||{})[0]?.url||''
// Hay Virutas de otros colores, cada uno con su hoja: enemigo_21_blanca_hoja.
const color=t=>/enemigo_\d+_([a-z]+)_hoja/.exec(hoja(t))?.[1]||''
// A 0 PV fuera de una pelea: qué intento le toca. null si está en pie.
export const caida=s=>s.muerto?{muerto:true}:s.dead?{muerto:false,intento:(s.intentos||0)+1}:null
function tipo(t){
 if(t.gacha)return 'gacha'+t.gacha%5
 if(t.container)return {archivero:'archivo','maquina-expendedora':'maquina'}[t.container.key]||'caja'
 // «figura» dice qué cuerpo tiene alguien a quien todavía no se conoce por su nombre.
 if(t.kind==='npc')return apodo(t.figura||t.name)
 if(t.kind==='player')return 'jugador'
 const n=/enemigo_(\d+)_/.exec(hoja(t))?.[1]
 return n==='21'?'viruta':n?'enemigo_'+n:'otro'
}

export async function remota(origin,{como,cookie,alCambiar=()=>{}}={}){
 if(!cookie){
  if(!esLocal(origin))throw Error('Entrar sin Discord solo funciona en una mesa de este equipo.')
  const r=await fetch(origin+'/dev/login?as='+encodeURIComponent(como),{redirect:'manual',signal:AbortSignal.timeout(8000)})
  if(r.status!==303)throw Error('La mesa no reconoce a «'+como+'».')
  cookie=r.headers.get('set-cookie').split(';')[0]
 }
 let mesa={},mapa=null,seat,pedido=0,puesto=0,cerrado=false,enVivo=false,direccion=0,revision=0
 async function pedir(body){
  const n=++pedido
  let r
  try{
   r=await fetch(origin+'/api',{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Cookie:cookie,Origin:origin,'X-Mesa':'1','Content-Type':'application/json'},body:JSON.stringify({...body,mapShape:mapa?.shape||''})})
  }catch{throw Object.assign(Error(CORTE),{status:503})}
  const data=await r.json().catch(()=>({}))
  if(!r.ok)throw Object.assign(Error(data.error||'La mesa no respondió.'),{status:r.status})
  // Una respuesta que se quedó atrás no pisa a otra más nueva.
  if(data.sheets&&n>puesto){puesto=n;mesa=data;seat=data.seat}
  if(!poner(data.map,!!data.sheets&&n===puesto))await releer()
  return data
 }
 function poner(nuevo,cambiaNivel=false){
  if(!nuevo)return true
  if(mapa&&nuevo.place!==mapa.place&&!cambiaNivel)return true
  if(mapa?.place===nuevo.place&&nuevo.rev<mapa.rev)return true
  const m=unirMapa(nuevo,mapa)
  if(!m)return false
  mapa=m
  mirar()
  return true
 }
 async function releer(){mapa=null;await pedir({kind:'state'})}

 // Tiempo real. Los avisos juntos se atienden con una sola lectura y una caída se reintenta sola.
 let ws,espera=900,reloj,leyendo=false,otra=false,vista=''
 function mirar(){
  if(ws?.readyState!==WebSocket.OPEN||!mapa)return
  const clave=mapa.place+'/'+mapa.shape
  if(clave===vista)return
  vista=clave
  ws.send(JSON.stringify({type:'watch',place:mapa.place,shape:mapa.shape,rev:mapa.rev}))
 }
 async function leer(){
  if(leyendo){otra=true;return}
  leyendo=true
  try{do{otra=false;await pedir({kind:'state'})}while(otra&&!cerrado)}
  catch(e){if(e.status!==503)console.error(e.message)}
  finally{leyendo=false}
  if(!cerrado)alCambiar()
 }
 function conectar(){
  if(cerrado)return
  const actual=ws=new WebSocket(origin.replace(/^http/,'ws')+'/live',{headers:{Cookie:cookie},origin})
  actual.on('message',raw=>{
   const d=JSON.parse(raw)
   if(d.type==='ready'){enVivo=true;espera=900;vista='';mirar();leer()}
   else if(d.type==='refresh')leer()
   else if(d.type==='map'&&d.seat===seat){if(poner(d.map))alCambiar();else leer()}
  })
  actual.on('error',()=>{})
  actual.on('close',()=>{
   if(cerrado)return
   if(enVivo){enVivo=false;alCambiar()}
   reloj=setTimeout(conectar,espera)
   espera=Math.min(15000,espera*2)
  })
 }

 await pedir({kind:'state'})
 if(!mesa.sheets?.[seat]||mesa.map===null||seat>18)throw Error('Ese acceso no es de un jugador con personaje.')
 conectar()

 async function accion(b={}){
  let aviso=''
  const yo=()=>mapa?.tokens.find(t=>t.mine)
  const enPelea=()=>mesa.fights?.find(f=>f.status!=='end'&&f.fighters.some(x=>x.seat===seat))
  if(b.rev===revision&&!enPelea()&&yo()){
   const p=yo(),{dx,dy}=b
   try{
    if(b.op==='cruzar'){
     await pedir({kind:'map',op:'cross',place:mapa.place,x:b.x,y:b.y})
     await pedir({kind:'state'})
     revision++
    }
    if(b.op==='andar'&&[-1,0,1].includes(dx)&&[-1,0,1].includes(dy)&&(dx||dy)){
     direccion=dx<0?1:dx>0?2:dy<0?3:0
     await pedir({kind:'map',op:'move',token:p.id,path:[[p.x+dx,p.y+dy]],place:mapa.place,mapOnly:true})
     revision++
    }
   }catch(e){
    if(!e.status)throw e
    aviso=e.message
   }
  }
  const p=yo(),ficha=mesa.sheets[seat],m=mapa
  if(!p)return {fuera:true}
  const pelea=enPelea(),alcance=m.sight||5
  // Con visión manual no hay círculo: se ve lo que el DM haya descubierto.
  const total=!!pelea||!!m.total||!m.vision
  const abierta=t=>m.fog[t.y*m.cols+t.x]==='1'
  const visible=t=>total?Math.abs(t.x-p.x)<=20&&Math.abs(t.y-p.y)<=14&&abierta(t):dist(t,p)<=alcance+1&&lineOfSight(m,p.x,p.y,t.x,t.y)
  const cerca=m.tokens.filter(t=>t!==p&&visible(t)),zona=[]
  for(let y=p.y-14;y<=p.y+14;y++)for(let x=p.x-20;x<=p.x+20;x++){
   const i=y*m.cols+x
   zona.push(x>=0&&y>=0&&x<m.cols&&y<m.rows&&m.fog[i]==='1'?m.tiles[i]+m.props[i]:'  ')
  }
  const caidos=new Set(pelea?.fighters.filter(f=>f.dead).map(f=>f.token))
  const puerta=m.doors.find(d=>dist(p,d)<=1&&abierta(d))
  const lugar=mesa.place?.id===m.place?mesa.place:null
  return {
   ...entorno(m,p),peleaRev:pelea?.rev,pelea:pelea?.id,cols:m.cols,nivel:lugar?.code||'',puerta:puerta?{x:puerta.x,y:puerta.y}:null,
   npc:cerca.find(t=>t.kind==='npc'&&dist(p,t)<=1)?.id,domas:cerca.filter(t=>t.doma).map(t=>t.id),caida:pelea?null:caida(ficha),rescate:ficha.rescate||null,confirmacion:b.op==='andar',compartida:true,
   titulo:lugar?.name||'Exploración',linea:'',opciones:[],
   actores:cerca.map(t=>({id:t.id,x:t.x,y:t.y,clase:t.kind,radio:t.radio||0,enEscena:!!t.enEscena,tipo:tipo(t),color:color(t),danza:!!t.danza,caido:caidos.has(t.id),
    animo:t.animo,gesto:t.gesto,especial:!!(t.suceso||t.expedicion||t.id==="tablon"),nombre:t.kind==="player"||t.suceso||t.expedicion||t.id==="tablon"?t.name:undefined,look:t.look})),
   look:p.look,x:p.x,y:p.y,dx:0,dy:0,rev:revision,alcance,total,direccion,aviso:aviso||(enVivo?'':CORTE),
   nombre:ficha.name,velocidad:ficha.velocidad||0,cur:ficha.cur,max:[ficha.max.pv,ficha.max.pma,ficha.max.pe],fin:false,zona
  }
 }
 return {origin,cookie,get seat(){return seat},jugador:pedir,accion,leer,close(){cerrado=true;clearTimeout(reloj);ws?.terminate()}}
}

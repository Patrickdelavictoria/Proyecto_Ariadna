import {activeFightOf} from '../src/combat.js'
import {guiones} from "./escenas.mjs"
import {readMap,loadMap,saveMap,explorar,dist,lineOfSight,radioVision,vistaTotal,tokenId,mapAction,mapView,MOVE} from '../src/maps.js'
import {walkable,propAt} from '../src/tiles.js'
import {cupo} from '../src/virutas.js'
import {upgradeSheet,current,vestido} from '../src/rules.js'

// Solo se dibujan los objetos de las manos de la ficha propia. Las copias se distinguen por uid.
export function manos({equip,inv}){
 return ['mano1','mano2'].map((slot,i)=>{
  const uid=equip?.[slot]
  if(!uid||i===1&&uid===equip.mano1)return 0
  const ref=inv.find(r=>r.uid===uid)
  const id=Number(ref?.item??ref?.id)
  return Number.isSafeInteger(id)?id:0
 })
}

// Llegada conoce la clave sin resolver. La mesa compartida recibe el contenedor público.
export function carton(t){
 const c=t.container
 if(t.kind!=='object'||(c?.key??c)!=='caja-carton')return {}
 return {cartonAbierto:!!(typeof c==='string'?t.opened:c.opened)}
}

const cama={x:134,y:137},alice={x:150,y:133}
const punto=(m,i)=>({x:i%m.cols,y:Math.floor(i/m.cols)})
const indice=(m,p)=>p.y*m.cols+p.x
const libre=(m,i)=>i>=0&&i<m.tiles.length&&walkable(m,i%m.cols,Math.floor(i/m.cols))&&!propAt(m,i%m.cols,Math.floor(i/m.cols)).hole&&m.props[i]!=='J'
// Nombre del archivo de media/npcs que corresponde a un personaje.
export const apodo=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,'-')
// Godot anda suelto y avisa de las casillas que pisa: «camino» son las que lleva desde la última que le confirmaron. Con dx y dy, una.
// Devuelve la ruta en casillas del mapa, o null si no vale.
export function camino(b,p){
 const pasos=b.camino??[[b.dx,b.dy]]
 if(!Array.isArray(pasos)||!pasos.length||pasos.length>MOVE||b.desde&&(b.desde[0]!==p.x||b.desde[1]!==p.y))return null
 let {x,y}=p
 const ruta=[]
 for(const [dx,dy] of pasos){
  if(![-1,0,1].includes(dx)||![-1,0,1].includes(dy)||!dx&&!dy)return null
  ruta.push([x+=dx,y+=dy])
 }
 return ruta
}
// Hacia dónde mira su figura tras el último paso: 0 al sur, 1 al oeste, 2 al este y 3 al norte.
export function encara(b){
 const [dx,dy]=b.camino?.at(-1)??[b.dx,b.dy]
 return dx<0?1:dx>0?2:dy<0?3:0
}
// A cuántas casillas se ve a alguien donde la vista es total: el campamento y las peleas.
export const LEJOS=30
const vecinos=(m,i)=>[i-m.cols,i+m.cols,...(i%m.cols?[i-1]:[]),...(i%m.cols<m.cols-1?[i+1]:[])]

// Un único recorrido desde alojamiento. El origen y las pistas pertenecen a la misma componente.
export function recorrido(m,azar=Math.random){
 const ocupados=new Set(m.tokens.map(t=>indice(m,t)))
 const raiz=indice(m,cama)+m.cols,cola=[raiz],prev=new Map([[raiz,null]]),candidatos=[]
 for(const i of cola){
  const p=punto(m,i),d=dist(p,{x:150,y:150})
  if(d>=34&&d<=77&&m.tiles[i]==='a'&&vecinos(m,i).every(k=>libre(m,k)&&!ocupados.has(k)))candidatos.push(i)
  for(const k of vecinos(m,i))if(!prev.has(k)&&libre(m,k)&&!ocupados.has(k)){
   prev.set(k,i);cola.push(k)
  }
 }
 while(candidatos.length){
  const [n]=candidatos.splice(Math.floor(azar()*candidatos.length),1),ruta=[]
  for(let i=n;i!=null;i=prev.get(i))ruta.push(i)
  if(ruta.length<24)continue
  for(let j=5;j<10;j++){
   const centro=ruta[j],c=vecinos(m,centro).find(i=>prev.has(i)&&!ruta.includes(i)&&dist(punto(m,i),punto(m,n))>=4)
   if(c==null)continue
   const caja=punto(m,c),alrededor=[]
   for(let y=caja.y-2;y<=caja.y+2;y++)for(let x=caja.x-2;x<=caja.x+2;x++){
    const k=y*m.cols+x
    if(k!==c&&!ruta.includes(k)&&prev.has(k)&&lineOfSight(m,caja.x,caja.y,x,y))alrededor.push({x,y})
   }
   if(alrededor.length>=5)return {inicio:punto(m,n),caja,patrulla:punto(m,ruta[j+10]),alrededor:alrededor.slice(0,5)}
  }
 }
 throw Error('No hay una entrada segura en este plano.')
}

// Solo el primer paso de la ruta. Las criaturas móviles se apartan en el siguiente turno.
export function guia(m,p,meta){
 const a=indice(m,p),b=indice(m,meta),cola=[a],prev=new Map([[a,null]])
 const ocupados=new Set(m.tokens.filter(t=>t!==p).map(t=>indice(m,t)))
 for(const i of cola){
  if(i===b||dist(punto(m,i),meta)===1&&lineOfSight(m,i%m.cols,Math.floor(i/m.cols),meta.x,meta.y)){
   let k=i
   while(k!==a&&prev.get(k)!==a)k=prev.get(k)
   return punto(m,k)
  }
  for(const k of vecinos(m,i))if(!prev.has(k)&&!ocupados.has(k)&&libre(m,k)){prev.set(k,i);cola.push(k)}
 }
 return p
}

export async function llegada(a,azar){
 const {sql,seat,app}=a,m=await readMap(sql,1)
 const yo=m=>m.tokens.find(t=>t.kind==='player'&&t.seat===seat)
 const r=recorrido(m,azar),id=tokenId()
 Object.assign(yo(m),r.inicio)
 explorar(m,r.inicio.x,r.inicio.y)
 const colonia=m.tokens.filter(t=>t.kind==='enemy'&&t.creature===21)
 const lider=colonia.sort((x,y)=>dist(x,r.caja)-dist(y,r.caja))[0]
 const grupo=colonia.filter(t=>t.bandada===lider.bandada).slice(0,5)
 grupo.forEach((t,i)=>Object.assign(t,r.alrededor[i],{bandada:grupo[0].id,rondaInicial:id}))
 m.tokens.push({id,kind:'object',container:'caja-carton',name:'Caja de cartón',...r.caja})
 await saveMap(sql,m)
 const f={pasos:0},registro=()=>loadMap(sql,a.ficha().place)
 let aviso='',direccion=0,revision=0,suelta=null
 const texto=()=>{
  if(f.fin)return ['Bajo los fluorescentes  ·  Completada','El libro está en tu anillo. Alice te espera para la práctica. Puedes seguir explorando.']
  if(f.paquete)return ['Anillo de almacenamiento','Concéntrate en el anillo. Comprueba el contenido de tu mochila.',['Examinar el anillo']]
  if(f.alice)return ['Alice  ·  Asistencia', (f.senas?'Alice te muestra un dibujo. ':'')+'«Guarda tus cosas en el anillo. Aquí tienes el Libro de Magia Básica. Cuídalo.»',['Recibir suministros']]
  if(f.descanso)return ['Una mañana sin sol','Siguen encendidas las mismas luces. En recepción, una pequeña mamútida te hace señas.']
  if(f.catre)return ['El catre libre','El zumbido llega amortiguado hasta la almohada. Por primera vez puedes cerrar los ojos.']
  if(f.campamento)return ['Alojamiento','Al otro lado del mercado hay un catre libre. Acércate para descansar.']
  if(f.escolta)return ['Alianza de Criaturas','Dos pitidos anuncian el regreso. Sigue la ruta de la patrulla hacia el alojamiento del campamento.']
  if(f.idioma)return ['El neko','«Estás en el Lobby. Las pelusas son virutas. Si te siguen es porque quieren. Vamos al campamento.»',['Seguir a la patrulla']]
  if(f.contacto)return ['Primer contacto','Un minotauro te ofrece un caramelo. El hada contiene una carcajada. El neko señala el emblema de la Alianza.',['Probar el caramelo','Entenderse por señas']]
  if(f.ronda)return ['La ronda','Cinco pares de ojos rojos te miran. Una pelusa apoya la frente sobre el cartón.',['Observar sin tocar','Levantar la tapa']]
  if(f.caja)return ['Voces entre las luces',f.abierta?'La caja se desvanece. Una viruta baja la cabeza. Al fondo oyes voces.':'Las virutas reanudan su baile. Algo más se oye tras el zumbido.']
  return ['Bajo los fluorescentes',f.pasos>=2?'Algo corre sobre la moqueta. Detrás del tabique oyes un roce de cartón.':'Humedad en las manos. Luz amarilla hasta donde alcanza la vista. Empieza a caminar.']
 }
 const meta=()=>f.fin?null:f.descanso?alice:f.escolta?cama:f.caja?r.patrulla:r.caja
 function activar(m,p){
  const cerca=(t,n)=>dist(t,p)<=n&&lineOfSight(m,p.x,p.y,t.x,t.y)
  if(!f.caja){
   const caja=m.tokens.find(t=>t.id===id)
   if(!caja||caja.opened){f.caja=f.abierta=true;f.ronda=false}
   else f.ronda=cerca(r.caja,2)
  }
  if(!f.escolta&&!cerca(r.patrulla,2)){f.contacto=false;f.idioma=false}
  if(!f.descanso)f.catre=false
  if(!f.paquete)f.alice=false
  if(f.caja&&!f.escolta&&cerca(r.patrulla,2)){
   f.contacto=true
   if(a.ficha().rasgos?.includes('Idioma universal de los Backrooms'))f.idioma=true
  }
  if(f.escolta&&dist(p,{x:150,y:150})<=21)f.campamento=true
  if(f.escolta&&cerca(cama,1))f.catre=true
  if(f.descanso&&cerca(alice,1))f.alice=true
 }
 async function elegir(m,n){
  if(!texto()[2]?.[n]&&!(n===0&&f.catre&&!f.descanso))return
  if(f.paquete)f.fin=true
  else if(f.alice){
   await a.objeto(78);await a.objeto(84);f.paquete=true
  }else if(f.catre)f.descanso=true
  else if(f.idioma)f.escolta=true
  else if(f.contacto){
   if(n===0){await a.objeto('caramelo_idiomas',true);f.idioma=true}
   else f.senas=f.escolta=true
  }else if(f.ronda){
   // Mientras descubres la caja, el grupo baila. Después decide con las reglas de la mesa.
   for(const t of m.tokens)if(t.rondaInicial===id)delete t.rondaInicial
   if(n===1)m.tokens=m.tokens.filter(t=>t.id!==id)
   await saveMap(sql,m)
   f.abierta=n===1
   f.ronda=false;f.caja=true
  }
 }
 async function accion(b={}){
  let m=await registro(),p=yo(m)
  if(!p)return {fuera:true}
  aviso=''
  // La pelea que tiene en pantalla. Quien huyó ya no está dentro, y de la que ya se vio acabar solo queda el reparto.
  if(b.op==='soltar')suelta=b.pelea
  const lid=await activeFightOf(sql,seat)
  const fila=lid&&await sql("SELECT rev,status,(SELECT json_extract(x.value,'$.fled') FROM json_each(state,'$.fighters') x WHERE json_extract(x.value,'$.seat')=?) fled FROM fights WHERE id=?",seat,lid.id).first()
  const botin=fila?.status==='loot'&&lid.id===suelta?{id:lid.id,rev:fila.rev}:null
  const pelea=fila&&!fila.fled&&!botin?lid:null
  let lobby=m.place===1
  if(lobby)activar(m,p)
  if(b.rev===revision&&!pelea){
   if(b.op==='cruzar'&&(!lobby||!texto()[2])){
    try{
     await a.jugador({kind:'map',op:'cross',place:m.place,x:b.x,y:b.y})
     revision++
    }catch(e){aviso=e.message}
   }
   if(lobby&&b.op==='elegir'&&Number.isInteger(b.n)&&(texto()[2]?.[b.n]||b.n===0&&f.catre&&!f.descanso)){await elegir(m,b.n);revision++}
   if(b.op==='andar'&&(!lobby||(!texto()[2]&&!(f.catre&&!f.descanso)))){
    const path=camino(b,p)
    if(path){
     try{
      await mapAction(sql,{seat,dm:false,b:{op:'move',token:p.id,path,place:m.place},lore:app.lore})
      direccion=encara(b);f.pasos+=path.length;revision++
     }catch(e){if(!e.status)throw e;aviso=e.message}
    }
   }
   m=await registro();p=yo(m)
   a.notificar(m.place)
  }
  lobby=m.place===1
  if(lobby)activar(m,p)
  const [titulo,linea,opciones=[]]=lobby?texto():['Exploración','Encuentra una puerta para cambiar de nivel.'],dest=lobby?meta():null
  if(lobby&&f.catre&&!f.descanso)opciones.push('Descansar')
  const paso=dest?guia(m,p,dest):p
  const alcance=radioVision(m,p)
  // En pelea y en la Alianza se ve todo lo descubierto alrededor. Al explorar, solo lo que alcanza la luz.
  const total=!!pelea||vistaTotal(m,p)
  const visible=t=>total?dist(t,p)<=LEJOS&&m.fog[indice(m,t)]==='1':dist(t,p)<=alcance+1&&lineOfSight(m,p.x,p.y,t.x,t.y)
  const actores=m.tokens.filter(t=>t!==p&&!t.hidden&&visible(t)).map(t=>({
   ...carton(t),id:t.id,x:t.x,y:t.y,clase:t.kind,radio:t.radio||0,enEscena:t.enEscenaHasta>Date.now(),tipo:t.creature===21?'viruta':t.gacha?'gacha'+t.gacha%5:t.container?({archivero:'archivo','maquina-expendedora':'maquina'}[t.container]||'caja'):t.kind==='npc'?apodo(t.name):t.kind==='player'?'jugador':t.creature?'enemigo_'+t.creature:'otro',danza:!!t.danza,mio:t.sigue===seat||undefined
  }))
  if(lobby&&f.caja&&!f.escolta&&visible(r.patrulla))actores.push({...r.patrulla,id:'patrulla',tipo:'patrulla'})
  if(lobby&&f.descanso&&visible(alice))actores.push({...alice,id:'alice',tipo:'alice',clase:'npc'})
  // Quien espera una respuesta: la cámara se le acerca.
  const habla=!lobby?undefined:f.descanso?f.alice&&!f.paquete?'alice':undefined:f.escolta?undefined:f.contacto?'patrulla':f.ronda?id:undefined
  const ficha=a.ficha(),datos=upgradeSheet(ficha,app.lore,0)
  const max=current(datos,app.lore)
  // El plano viaja como en la web: entero la primera vez y luego solo lo que cambió. Godot dice cuál tiene.
  const {place,cols,rows,shape,shapeSame,packed,patch,fog,tiles,props}=mapView(m,{dm:false,seat,shapeKnown:b.plano||''})
  const npcs=m.tokens.filter(t=>t.kind==='npc'&&!t.hidden&&visible(t)&&dist(p,t)<=1).map(t=>t.id)
  const puerta=m.doors.find(d=>d.to&&!d.locked&&dist(p,d)<=1&&m.fog[indice(m,d)]==='1')
  const vista={peleaRev:pelea?fila.rev:undefined,pelea:pelea?.id,fase:pelea?fila.status:undefined,botin,huyo:!!fila?.fled,cols:m.cols,nivel:m.code,puerta:puerta?{x:puerta.x,y:puerta.y}:null,npc:npcs[0],npcs,habla,confirmacion:b.op==='andar',titulo,linea,opciones,actores,x:p.x,y:p.y,dx:paso.x-p.x,dy:paso.y-p.y,rev:revision,alcance,total,direccion,aviso,
   nombre:ficha.name,manos:manos(datos),viste:vestido(datos,app.lore),cur:ficha.cur,max:[max.PV,max.PMA,max.PE],cupo:cupo(datos,app.lore),fin:!!f.fin,plano:{place,cols,rows,shape,shapeSame,packed,patch,fog,tiles,props}}
  if(lobby&&a.estrenos)vista.escenas=a.estrenos(guiones(f,p,r))
  if(vista.escenas?.length||b.op==='finCine'){
   p.enEscenaHasta=b.op==='finCine'?0:Date.now()+1000*vista.escenas.reduce((d,e)=>d+e.duracion,1)
   await saveMap(sql,m)
   a.notificar(m.place)
  }
  return vista
 }
 return {accion,banderas:f,recorrido:r}
}

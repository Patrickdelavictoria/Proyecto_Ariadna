// Una sola ventana modal. El servidor valida cada elección de nuevo.
const vidaLobby=(()=>{
 let dialog,ocupado=false
 const focos=new Map(),sonidos=new Map()
 // Lo que se oye con el gesto de quien llega. Aquí el gesto no se dibuja: suena al terminar la escena.
 const GESTOS={gesto_poste:['poste-golpe',4000]}
 function ventana(titulo){
  if(!dialog?.open){
   dialog=document.createElement('dialog')
   dialog.className='editor mundoVivo'
   const d=dialog
   d.onclose=()=>d.remove()
   document.body.append(d)
   d.showModal()
  }
  dialog.replaceChildren()
  boton('Cerrar',()=>dialog.close()).className='cerrarVivo'
  linea(titulo,'h2')
  return dialog
 }
 function linea(t,tag='p'){
  const n=document.createElement(tag)
  n.textContent=t
  dialog.append(n)
  return n
 }
 function boton(t,fn){
  const b=linea(t,'button')
  b.onclick=async()=>{
   if(ocupado)return
   const raiz=dialog
   ocupado=b.disabled=true
   try{await fn()}
   catch(e){if(raiz.open){const aviso=document.createElement('p');aviso.textContent=e.message;aviso.role='alert';raiz.prepend(aviso)}}
   finally{ocupado=b.disabled=false}
  }
  return b
 }
 async function pedir(kind,op,b={}){
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind,op,...b}),signal:AbortSignal.timeout(10000)})
  const d=await r.json()
  if(!r.ok)throw Error(d.error||'No se pudo completar la acción.')
  return d[kind]
 }
 async function ejecutar(kind,op,b){
  const d=await pedir(kind,op,b)
  ventana(d.nombre||d.titulo||'Expediciones')
  if(d.tirada)linea(d.tirada.stat+' · '+d.tirada.total+' contra '+d.tirada.dif,'strong')
  linea(d.texto||'Encargo actualizado.')
  if(d.paga?.texto)linea(d.paga.texto)
  if(d.premio?.texto)linea(d.premio.texto)
  await sync()
  if(kind==='expedicion')boton('Volver al diario',diario)
 }
 function examinar(t){
  const e=worldMap?.mundo?.eventos.find(e=>e.interaccion?.ficha===t.id)
  if(!e&&!t.expedicion)return false
  ventana(t.name)
  if(e){
   if(e.texto)linea(e.texto)
   for(const o of e.interaccion.opciones)boton(o.texto+(o.tirada?'  ·  Dado':''),()=>ejecutar('mundo','interactuar',{id:e.id,opcion:o.id}))
  }else boton('Examinar',()=>ejecutar('expedicion','interactuar',{ficha:t.id}))
  return true
 }
 function diario(){
  const m=worldMap,x=m?.expediciones||{},p=m?.tokens.find(t=>t.mine)
  const junto=p&&x.tablon&&Math.max(Math.abs(p.x-x.tablon.x),Math.abs(p.y-x.tablon.y))<=1
  ventana('Diario de expediciones')
  if(!junto)linea('Acércate al tablón del campamento para aceptar encargos o cobrar.')
  for(const k of ['mias','ofertas']){
   linea(k==='mias'?'Mis encargos':'En el tablón','h3')
   if(!x[k]?.length)linea(k==='mias'?'Sin encargos activos.':'Sin ofertas a la vista.')
   for(const e of x[k]||[]){
    linea(e.titulo+'  ·  '+e.paga,'strong')
    linea(e.texto)
    linea([e.sector,e.estado?.replace('_',' '),e.quedan_s!=null?Math.ceil(e.quedan_s/60)+' min':null].filter(Boolean).join('   ·   '),'small')
    for(const o of e.objetivos||[])linea((o.listo?'✓ ':'◇ ')+o.texto+'   '+o.hecho+'/'+o.total+(o.rumbo?'  ·  '+o.rumbo+' / '+o.distancia:''))
    if(junto&&(k==='ofertas'||e.cobrar))boton(e.cobrar?'Cobrar':'Aceptar',()=>ejecutar('expedicion',e.cobrar?'cobrar':'aceptar',{id:e.id}))
   }
  }
 }
 async function dirigir(){
  if(!director)return
  const place=worldMap?.place
  const d=ventana('Mundo vivo')
  try{
   if(!place)throw Error('Elige primero un nivel.')
   const m=await pedir('mundo','ver',{place})
   if(!d.open)return
   const actuar=async(op,b)=>{await pedir('mundo',op,{place,...b});await dirigir()}
   const pausa=m.pausas.includes(place)
   boton(pausa?'Reanudar director':'Pausar director',()=>actuar('pausa',{pausa:!pausa}))
   linea('En curso · '+m.activos.length,'h3')
   for(const e of m.activos)boton('Cancelar · '+e.evento+' #'+e.id,()=>actuar('cancelar',{id:e.id}))
   linea('Lanzar acontecimiento','h3')
   const sel=linea('','select')
   sel.ariaLabel='Jugador de referencia'
   sel.add(new Option('En el nivel',''))
   for(const j of m.jugadores)sel.add(new Option(sheets[j.jugador]?.name||'Jugador '+j.jugador,j.jugador))
   for(const e of m.eventos)boton(e.nombre+'   ·   '+e.alcance,()=>actuar('lanzar',{evento:e.id,...(sel.value?{jugador:+sel.value}:{})}))
   const t=await pedir('expedicion','ver',{place})
   if(!d.open)return
   linea('Tablón del nivel','h3')
   const campo=(nombre,tipo='text')=>{
    const label=linea(nombre,'label'),i=document.createElement('input')
    i.type=tipo;i.required=true;i.maxLength=70
    label.append(i)
    return i
   }
   const titulo=campo('Título'),obj=campo('Objeto perdido'),paga=campo('Cobre por jugador','number')
   paga.min=0;paga.value=5
   boton('Publicar recuperación',async()=>{
    if(![titulo,obj,paga].every(i=>i.reportValidity()))return
    const encargo={tipo:'recuperacion',titulo:titulo.value,texto:'Recupera '+obj.value+' y vuelve al tablón.',objetivos:[{tipo:'recuperar',nombre:obj.value}],premio:{cobre:[+paga.value,+paga.value]}}
    await pedir('expedicion','crear',{place,encargo})
    await dirigir()
   })
   for(const e of t.encargos||[])if(['ofrecida','en_curso'].includes(e.estado)){
    linea(e.titulo+' · '+e.estado.replace('_',' '))
    if(e.estado==='en_curso')boton('Dar por cumplido',async()=>{if(confirm('¿Validar '+e.titulo+'?')){await pedir('expedicion','cumplir',{id:e.id,place});await dirigir()}})
    boton('Retirar',async()=>{if(confirm('¿Retirar '+e.titulo+'?')){await pedir('expedicion','retirar',{id:e.id,place});await dirigir()}})
   }
  }catch(e){if(d.open)linea(e.message)}
 }
 function actualizar(m){
  focos.clear()
  const activos=new Set()
  for(const e of m?.eventos||[])for(const f of e.efectos){
   if(f.tipo==='luces')for(const [x,y] of f.luces)focos.set(x+','+y,f.parpadeo)
   const gesto=f.tipo==='visita'&&GESTOS[worldMap?.tokens.find(t=>t.id===f.ficha)?.gesto]
   if(!gesto&&(f.tipo!=='sonido'||!Object.hasOwn(timbresMundo,f.clave)))continue
   const clave=gesto?gesto[0]:f.clave,id=e.id+'/'+clave
   activos.add(id)
   if(sonidos.has(id)){sonidos.get(id).fx=f;continue}
   if(!f.continuo&&!f.cada_s&&m.ahora-e.empezo>20000)continue
   const entrada={fx:f}
   sonidos.set(id,entrada)
   function tocar(){
    const s=entrada.fx
    if(!SND.ctx||SND.ctx.state!=='running'){
     entrada.timer=setTimeout(tocar,500)
     return
    }
    const pan=entrada.pan??=SND.ctx.createStereoPanner()
    if(!entrada.ganancia){
     entrada.ganancia=SND.ctx.createGain()
     entrada.ganancia.connect(pan).connect(SND.sfx)
    }
    pan.pan.value=s.rumbo?.includes('oeste')?-.65:s.rumbo?.includes('este')?.65:0
    entrada.ganancia.gain.value=s.volumen??.6
    timbresMundo[clave](entrada.ganancia)
    if(s.continuo||s.cada_s){
     const [a,b]=s.cada_s||[1,1]
     entrada.timer=setTimeout(tocar,1000*(a+Math.random()*(b-a)))
    }
   }
   if(gesto)entrada.timer=setTimeout(tocar,gesto[1]);else tocar()
  }
  for(const [id,s] of sonidos)if(!activos.has(id)){
   clearTimeout(s.timer);s.pan?.disconnect();sonidos.delete(id)
  }
 }
 return {examinar,diario,dirigir,actualizar,focos}
})()

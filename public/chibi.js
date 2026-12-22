// Chibis en pixel art por piezas: hojas de cuadros de 48 × 48 (4 direcciones y animaciones de pelea),
// colores por paletas y rampas libres, armador del jugador y tiras dibujadas para jefes. Formato: docs/CHIBI.md.
let chibiKit=null,chibiKitKey='',chibiLoading=null
function ensureKit(key){
 if(!key)return
 if(key===chibiKitKey||chibiLoading)return
 chibiLoading=fetch('/chibi/kit').then(r=>r.json()).then(k=>{
  if(k){
   k.pieceMap=Object.fromEntries(k.pieces.map(p=>[p.id,p]))
   k.order=Object.fromEntries(k.layers.map((l,i)=>[l.key,i]))
   // Colores clave: la primera paleta de cada canal es la que usa el dibujo original.
   k.keyRgb=Object.fromEntries(Object.entries(k.palettes).map(([ch,p])=>[ch,p.presets[0].colors.map(hexInt)]))
  }
  chibiKit=k;chibiKitKey=key;chibiLoading=null;bookKey='';if(page==='sheet'||page==='catalog')showBook()
 }).catch(()=>{chibiLoading=null})
}
const hexInt=h=>parseInt(h.slice(1),16)

// ---------- cambio de paleta: cada color clave se reemplaza por el de la paleta elegida ----------
const SWAP={}
function swapMap(colors){
 const k=chibiKit,m=new Map();let sig=''
 for(const [ch,pal] of Object.entries(k.palettes)){
  const want=colors?.[ch],preset=pal.presets.find(p=>p.id===want)
  const ramp=preset?.colors||((Array.isArray(want)||/^#[0-9a-f]{6}$/i.test(want))?tonosChibi(want):null)
  if(!ramp||preset===pal.presets[0])continue
  sig+=ch+':'+want+';'
  k.keyRgb[ch].forEach((from,i)=>m.set(from,hexInt(ramp[i]??ramp.at(-1))))
 }
 return{m,sig}
}
function recolored(url,colors){
 const img=loadImg(url);if(!img)return null
 const {m,sig}=swapMap(colors);if(!sig)return img
 const key=url+'|'+sig;if(SWAP[key])return SWAP[key]
 const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight
 const x=c.getContext('2d');x.drawImage(img,0,0)
 try{
  const d=x.getImageData(0,0,c.width,c.height),a=d.data
  for(let i=0;i<a.length;i+=4){if(!a[i+3])continue;const to=m.get(a[i]<<16|a[i+1]<<8|a[i+2]);if(to!==undefined){a[i]=to>>16;a[i+1]=to>>8&255;a[i+2]=to&255}}
  x.putImageData(d,0,0)
 }catch{}
 if(Object.keys(SWAP).length>96)delete SWAP[Object.keys(SWAP)[0]]
 return SWAP[key]=c
}

// ---------- qué cuadro toca ----------
// Cada animación es una fila (o una por dirección) y una secuencia de columnas.
const blinkMs=3000+Math.floor(Math.random()*3000)
const reduceChibi=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function chibiFrame(anim,dir,k,t){
 const kit=chibiKit,A=kit.anims
 const name=anim==='caido'?'caer':A[anim]?anim:'quieto',a=A[name],seq=a.seq||[0]
 let row=a.row,flip=false
 if(a.dir){
  let d=dir||'abajo'
  if(d==='izquierda'&&kit.izquierda==='espejo'){d='derecha';flip=true}
  row=(a.row||0)+(kit.dirs[d]??0)
 }
 const i=anim==='caido'?seq.length-1:a.loop?Math.floor(t/1000*a.fps)%seq.length:Math.min(seq.length-1,Math.floor(k*seq.length))
 if(name==='reposo')return{row,col:t%blinkMs<145?2:Math.floor(t*3/1000)%2,flip,optional:true}
 return{row:row+Math.floor(seq[i]/3),col:seq[i]%3,flip,optional:!!a.optional}
}
// Movimiento por código cuando la hoja no trae las filas de pelea: el cuadro «de pie» mirando
// al frente de la pelea, con desplazamientos de píxeles enteros (y una caída de 90°, que es exacta).
function fallbackMove(anim,k,t,sc){
 const q=Math.sin(Math.PI*Math.min(1,k)),px=v=>Math.round(v)*sc
 if(anim==='reposo')return{dy:px(-Math.floor(t/1000)%2)}
 if(anim==='defensa')return{shrink:true}
 if(anim==='nivel')return{dy:px(-7*q)}
 if(anim==='ataque')return{dx:px(6*q)}
 if(anim==='magia')return{dy:px(-4*q),flash:q>.5}
 if(anim==='golpe')return{dx:px(k<.5?-3:-1),flash:k<.35}
 if(anim==='esquiva')return{dx:px(-6*q),dy:px(-5*q)}
 if(anim==='caer'||anim==='caido')return{fall:anim==='caido'?1:Math.min(1,k*1.4)}
 if(anim==='victoria')return{dy:px(-3*Math.abs(Math.sin(t/220)))}
 return{}
}

// Dibuja un chibi con los pies en (x, y). h = altura aproximada en pantalla: se usa el múltiplo entero
// más cercano del cuadro para que los píxeles se vean nítidos.
function drawChibi(ctx,look,x,y,h,{anim='quieto',dir='abajo',k=0,t=performance.now(),flip=false,alpha=1,gray=false,scale=0}={}){
 const kit=chibiKit;if(!kit||!look)return false
 const [FW,FH]=kit.frame,sc=scale||Math.max(1,Math.round(h/FH)),parts=look.parts||{}
 const glow=anim==='nivel',heavy=anim==='fuerte'
 if(reduceChibi()&&(glow||anim==='reposo'))anim='quieto'
 let fr=chibiFrame(anim,dir,k,t),move={}
 const draws=[]
 for(const id of Object.values(parts)){const p=look.pieces?.[id]||kit.pieceMap[id];if(!p)continue;for(const l of p.layers)if(l.url)draws.push([kit.order[l.layer]??99,l,p.slot])}
 draws.sort((a,b)=>a[0]-b[0])
 if(fr.optional){
  // ¿La hoja del cuerpo trae esa fila? Si no, se usa el cuadro de pie mirando a la derecha y se mueve por código.
  const body=draws.find(d=>d[2]==='cuerpo'),img=body&&loadImg(body[1].url)
  if(img&&img.naturalHeight<(fr.row+1)*FH&&['distancia','fuerte'].includes(anim)){
   fr=chibiFrame('ataque',dir,k,t)
   anim='ataque'
  }
  if(anim==='reposo'||anim==='nivel'){
   if(img&&img.naturalHeight<(fr.row+1)*FH){move=fallbackMove(anim,k,t,sc);fr=chibiFrame('quieto',dir,0,t)}
  }
  else if(img&&img.naturalHeight<(fr.row+1)*FH){const side=chibiFrame('quieto',dir==='izquierda'?'izquierda':'derecha',0,t);move=fallbackMove(anim,k,t,sc);fr=side;if(dir==='izquierda'&&!side.flip&&move.dx)move.dx=-move.dx}
  else if(dir==='izquierda')fr={...fr,flip:true}
 }
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha
 ctx.translate(Math.round(x)+(move.dx||0)*(flip!==fr.flip?-1:1),Math.round(y)+(move.dy||0));if(flip!==fr.flip)ctx.scale(-1,1)
 if(move.shrink)ctx.scale(1,47/48)
 if(move.fall)ctx.rotate(-Math.PI/2*move.fall)
 if(glow)groundRing(ctx,0,0,14*sc,'#ffda77',8)
 if(anim==='defensa'){ctx.strokeStyle='#a0ecff';ctx.lineWidth=sc;ctx.beginPath();ctx.arc(2*sc,-18*sc,16*sc,-1.2,1.2);ctx.stroke()}
 const flash=(heavy&&k>.25&&k<.55)||move.flash||(anim==='golpe'&&k<.35&&!move.dx)
 if(gray||flash)ctx.filter=gray?'grayscale(1) brightness(.6)':'brightness(2.2)'
 const dx=-kit.foot[0]*sc,dy=-(kit.foot[1]+1)*sc
 for(const [,l] of draws){
  const img=recolored(l.url,look.colors);if(!img)continue
  const f=(img.naturalHeight||img.height)>=(fr.row+1)*FH?fr:chibiFrame('quieto',fr.flip?'derecha':dir,0,t)
  ctx.drawImage(img,f.col*FW,f.row*FH,FW,FH,dx,dy,FW*sc,FH*sc)
 }
 ctx.restore();return true
}

// Huella del cuadro que pintaría drawChibi en el mapa: cambia con el aspecto, la pose o al terminar de cargar una pieza.
// Los gestos de pelea avanzan con k; se redondea para no repintar más de lo que se nota.
const LOOK_TEXT=new WeakMap()
const gestureStamp=({anim,dir,k=0,gray,flip})=>[anim,dir,Math.round(k*16),!!gray,!!flip].join()
function lookStamp(look,{anim,dir,t,k=0,gray}){
 let text=LOOK_TEXT.get(look);if(!text)LOOK_TEXT.set(look,text=JSON.stringify(look))
 const fr=chibiFrame(anim,dir,k,t);let ready=''
 for(const id of Object.values(look.parts||{}))for(const l of(look.pieces?.[id]||chibiKit.pieceMap[id])?.layers||[])if(l.url)ready+=loadImg(l.url)?1:0
 return[chibiKitKey,anim==='reposo'?Math.floor(t/1000)%2:0,fr.row,fr.col,fr.flip,ready,fr.optional?gestureStamp({anim,dir,k,gray}):'',text].join('|')
}
// Una única selección de cuadro para el caché de Phaser y el dibujo de Canvas.
function spriteFrame(sprite,{anim='quieto',dir='abajo',rumbo=0,estado='normal',k=0,t=performance.now()}){
 if(sprite.vistas){
  // Elegir la fase por el estado, nunca por el orden en que descargan los PNG.
  const a=sprite.vistas[estado]||sprite.vistas.normal
  const ataque=['ataque','distancia','fuerte'].includes(anim)
  if(a)return {a,rows:16,row:rumbo+(ataque?8:0),col:ataque?Math.min(3,Math.floor(k*4)):(anim==='caer'?0:Math.floor(t*a.fps/1000)%4)}
 }
 if(['fuerte','distancia'].includes(anim)&&!sprite.anims[anim])anim='ataque'
 const a=sprite.anims[anim]||sprite.anims.quieto
 if(!a)return null
 const frame=Math.min(a.frames-1,Math.max(0,Math.floor(k*a.frames)))
 if(!sprite.filas){
  const once=anim!=='quieto'&&sprite.anims[anim]
  return {a,row:0,col:once?frame:Math.floor(t/1000*a.fps)%a.frames}
 }
 // La columna 0 es reposo. Al andar alterna apoyo, pie izquierdo, apoyo y pie derecho.
 const side=['abajo','izquierda','derecha','arriba'].indexOf(dir)
 const row=Math.max(0,side)
 if(anim==='caminar')return {a,row,col:[1,0,2,0][Math.floor(t*a.fps/1000)%4]}
 if(sprite.filas===6){
  if(anim==='ataque'||anim==='magia')return {a,row:4,col:frame}
  if(anim==='golpe'||anim==='caer')return {a,row:5,col:frame}
 }
 return {a,row,col:['ataque','magia','golpe','esquiva'].includes(anim)?[1,2,0][frame]:0}
}
function spriteStamp(sprite,pose){
 const f=spriteFrame(sprite,pose)
 return f?[f.a.url,!!loadImg(f.a.url),sprite.escala,f.row,f.col,!!pose.flip,!!pose.gray].join('|'):''
}
function drawSprite(ctx,sprite,x,y,h,pose={}){
 const {flip=false,alpha=1,gray=false,fit=false}=pose
 const frame=spriteFrame(sprite,pose)
 if(!frame)return false
 const {a,row,col}=frame,img=loadImg(a.url)
 if(!img)return true
 const fw=img.naturalWidth/a.frames,fh=img.naturalHeight/(frame.rows||sprite.filas||1)
 // fit: que el cuadro quepa en h (una casilla del mapa) aunque la escala no sea entera.
 const sc=fit?h*(sprite.escala||1)/Math.max(fw,fh):Math.max(1,Math.round(h*(sprite.escala||1)/fh)),dw=fw*sc,dh=fh*sc
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha;if(gray)ctx.filter='grayscale(1) brightness(.6)';ctx.translate(Math.round(x),Math.round(y));if(flip)ctx.scale(-1,1)
 ctx.drawImage(img,col*fw,row*fh,fw,fh,Math.round(-dw/2),-dh,dw,dh);ctx.restore();return true
}
function groundRing(ctx,x,y,r,color,glow=0){ctx.save();ctx.globalAlpha*=.9;if(glow){ctx.shadowColor=color;ctx.shadowBlur=glow}ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(x,y,r,r*.32,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();ctx.restore()}

// ---------- vistas pequeñas (ficha, armador, catálogo) ----------
const chibiViews=new Set()
// Lienzo animado: dibuja un chibi (getLook) o lo que haga opts.draw(ctx, w, h, now).
function chibiView(canvas,getLook,opts={}){const v={canvas,getLook,opts};chibiViews.add(v);return v}
;(function loop(now){
 for(const v of chibiViews){
  if(!v.canvas.isConnected){chibiViews.delete(v);continue}
  if(v.canvas.closest('dialog:not([open])'))continue
  const c=v.canvas,dpr=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight
  if(!w||!h||!chibiKit)continue
  if(c.hasAttribute('data-piece')){
   const rect=c.getBoundingClientRect()
   if(rect.bottom<0||rect.top>innerHeight)continue
  }
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height)
  const o=v.opts
  if(o.draw){x.setTransform(dpr,0,0,dpr,0,0);o.draw(x,w,h,now);continue}
  const look=v.getLook();if(!look)continue
  const anim=o.anim||'quieto',a=chibiKit.anims[anim],period=a&&!a.loop?Math.max(900,(a.seq||[0]).length/a.fps*1000+500):0,k=period?Math.min(1,(now%period)/(period-500)):0
  const [FW,FH]=chibiKit.frame,sc=Math.max(1,Math.floor(Math.min(c.width/FW,c.height/FH)))
  const fy=Math.round(c.height/2+(chibiKit.foot[1]+1-FH/2)*sc)
  groundRing(x,c.width/2,fy,sc*9,'#f3cf6466')
  drawChibi(x,look,c.width/2,fy,0,{anim,dir:o.dir||'abajo',k,t:now,scale:sc})
 }
 requestAnimationFrame(loop)
})(0)

// ---------- armador (jugador o DM) ----------
let misColores=[]
let armDraft=null,armAnim='quieto',armDir='abajo',armPlayer=0
function defaultAvatar(){const k=chibiKit;return{parts:{...k.default.parts},colors:{...k.default.colors}}}
function openArmador(player){
 if(!chibiKit){$('notice').textContent='Cargando las piezas… intenta en un momento.';return}
 armPlayer=player;const s=sheets[player];misColores=structuredClone(s.misColores||[]);armDraft=structuredClone(s.avatar||defaultAvatar());armAnim='quieto';armDir='abajo'
 let dlg=$('armador');if(!dlg){dlg=document.createElement('dialog');dlg.id='armador';dlg.className='editor';document.body.append(dlg)}
 armRender();dlg.showModal()
}
function armRender(){
 const k=chibiKit,s=sheets[armPlayer],raza=s?.raza||''
 const plantilla=k.plantillas[raza],rank=p=>plantilla?.sugeridas.includes(p.id)?2:p.razas?.includes(raza)?1:0
 const rows=k.slots.map(sl=>{
  const opts=k.pieces.filter(p=>p.slot===sl.key).sort((a,b)=>rank(b)-rank(a)||a.name.localeCompare(b.name))
  return `<label>${esc(sl.label)}<select onchange="armSet('${sl.key}',this.value)">${sl.required?'':'<option value="">— Ninguno —</option>'}${opts.map(p=>'<option value="'+ea(p.id)+'"'+(armDraft.parts[sl.key]===p.id?' selected':'')+'>'+esc(p.name)+(p.razas?.length?' · '+esc(p.razas.join(', ')):'')+'</option>').join('')}</select></label>`}).join('')
 const colors=Object.entries(k.palettes).map(([ch,pal])=>`<div class="palrow"><span>${esc(pal.label)}</span><div class="swatches">${pal.presets.map(p=>`<button title="${ea(p.name)}" aria-label="${ea(pal.label+': '+p.name)}" class="swatch${(armDraft.colors[ch]||k.default.colors[ch])===p.id?' chosen':''}" onclick="armDraft.colors['${ch}']='${p.id}';armRender()" style="background:linear-gradient(90deg,${p.colors.map((c,i,a)=>c+' '+(i/a.length*100)+'% '+((i+1)/a.length*100)+'%').join(',')})"></button>`).join('')}${colorLibre(ch,pal)}</div></div>`).join('')
 const anims=Object.entries(k.anims).map(([a,v])=>'<button class="'+(a===armAnim?'chosen':'')+'" onclick="armAnim=\''+a+'\';armRender()">'+esc(v.label.replace(/ \(.*/,''))+'</button>').join('')
 const dirs=[['abajo','↓'],['arriba','↑'],['izquierda','←'],['derecha','→']].map(([d,l])=>'<button aria-label="Mirar '+d+'" class="'+(d===armDir?'chosen':'')+'" onclick="armDir=\''+d+'\';armRender()">'+l+'</button>').join('')
 $('armador').innerHTML=`<div class="row"><h2>Sprite de ${esc(s?.name||'personaje')}</h2><button onclick="$('armador').close()">Cerrar</button></div>
 <div class="armgrid"><div><canvas id="armPrev" class="chibiPrev big"></canvas><div class="row chips">${dirs}</div><div class="row chips">${anims}</div><p class="muted small">Quieto y caminar se ven en las 4 direcciones; las animaciones de pelea, de lado. Si la hoja no trae filas de pelea, el juego mueve el cuadro de pie.</p></div>
 <div>${plantilla?'<button onclick="reiniciarRaza()">Volver a la plantilla de mi raza</button>':''}${sec('Piezas',`<div class="edgrid">${rows}</div>`)}${sec('Colores',colors+combinaciones())}</div></div>
 <p class="muted small">Lo que tengas equipado puede cambiar tu chibi (por ejemplo, unas botas especiales).</p>
 <div class="row edfoot"><span id="armState" class="warn"></span>${s?.avatar?'<button onclick="if(confirm(\'¿Volver a usar el retrato en el mapa y en las peleas?\')){$(\'armador\').close();modify(\'avatar\',{avatar:null})}">Usar retrato</button>':''}<span style="flex:1"></span><button onclick="$('armador').close()">Cancelar</button><button class="primary" onclick="$('armador').close();modify('avatar',{avatar:armDraft,misColores})">Guardar sprite</button></div>`
 chibiView($('armPrev'),()=>armDraft,{get anim(){return armAnim},get dir(){return armDir}})
}
function armSet(slot,id){
 if(slot==='cuerpo'&&chibiKit.pieceMap[id]?.name.includes('sprite completo')){armDraft.parts={cuerpo:id};armRender();return}
 if(id)armDraft.parts[slot]=id;else delete armDraft.parts[slot]}

// Tarjeta en la ficha: la vista (ilustración de cuerpo completo) y el sprite jugable animado.
function chibiCard(n,s){
 if(!chibiKit&&!s.vista)return ''
 const dm=director
 const vista=s.vista?`<img class="vista" alt="Vista de ${ea(s.name||'personaje')}" src="${ea(pic(s.vista))}">`:''
 const sprite=s.look?`<canvas class="chibiPrev" data-chibi="${n}" title="Sprite jugable"></canvas>`:''
 const tools=`${s.aparienciaCerrada?(director&&!s.creacion?`<button onclick="modify('tutorialListo')">Terminar tutorial</button>`:'Apariencia disponible tras el tutorial'):chibiKit?`<button onclick="openArmador(${n})">${s.avatar?'Editar sprite':'Crear sprite'}</button>`:''}${dm?`<button onclick="this.nextElementSibling.click()">${s.vista?'Cambiar vista':'Subir vista'}</button><input type="file" hidden accept="image/png,image/webp" onchange="uploadVista(this.files[0])">${s.vista?'<button onclick="modify(\'vista\',{img:\'\'})">Quitar vista</button>':''}`:''}`
 return `<article class="chibiCard"><div class="row"><h2>Personaje</h2><div class="row">${tools}</div></div>${vista||sprite?`<div class="chibiShow">${vista}${sprite}</div>`:'<p class="muted">Sin sprite: en el mapa y en las peleas se usa el retrato.</p>'}</article>`
}
async function uploadVista(file){
 if(!file)return
 try{$('notice').textContent='Subiendo la vista…';modify('vista',{img:await edUploadRaw(file)})}
 catch(e){$('notice').textContent='No se subió la vista: '+e.message}
}
function mountChibiCards(){for(const c of document.querySelectorAll('canvas[data-chibi]')){if(c.dataset.mounted)continue;c.dataset.mounted=1;const n=+c.dataset.chibi;chibiView(c,()=>sheets[n]?.look)}}

function reiniciarRaza(){
 const t=chibiKit.plantillas[sheets[armPlayer].raza]
 armDraft=defaultAvatar()
 Object.assign(armDraft.parts,t.parts)
 Object.assign(armDraft.colors,t.colors)
 armRender()
}
function colorLibre(ch,pal){
 const v=armDraft.colors[ch]||chibiKit.default.colors[ch]
 const ramp=pal.presets.find(p=>p.id===v)?.colors||tonosChibi(v)
 return `<input aria-label="Color libre de ${esc(pal.label)}" type="color" value="${ramp[1]}" oninput="armDraft.colors['${ch}']=this.value;actualizarTonos('${ch}',this.value)">
 <details><summary>Avanzado</summary><div id="tonos-${ch}">${ramp.map((c,i)=>`<input type="color" aria-label="${esc(pal.label)} · ${['Sombra','Base','Luz','Brillo'][i]}" value="${c}" oninput="armDraft.colors['${ch}']=Array.from(this.parentNode.children,x=>x.value)">`).join('')}</div></details>`
}
function actualizarTonos(ch,v){
 tonosChibi(v).forEach((c,i)=>$('tonos-'+ch).children[i].value=c)
}
function combinaciones(){
 return '<h3>Mis colores · '+misColores.length+'/5</h3><div class="row">'+misColores.map((p,i)=>`<button onclick="armDraft.colors=structuredClone(misColores[${i}]);armRender()">Aplicar ${i+1}</button><button aria-label="Quitar combinación ${i+1}" onclick="misColores.splice(${i},1);armRender()">×</button>`).join('')+(misColores.length<5?'<button onclick="misColores.push(structuredClone(armDraft.colors));armRender()">Añadir combinación</button>':'')+'</div><small>Se conservan al guardar el sprite.</small>'
}
function editorPlantillas(){
 const nombres=Object.keys(chibiKit.plantillas)
 return sec('Plantillas por raza',`<select aria-label="Raza de plantilla" id="razaVisual" onchange="editarPlantilla()">${nombres.map(r=>'<option>'+esc(r)+'</option>').join('')}</select> <button onclick="editarPlantilla()">Editar plantilla</button><div id="detallePlantilla"></div>`,false)
}
function editarPlantilla(){
 const raza=$('razaVisual').value,t=chibiKit.plantillas[raza],k=chibiKit
 const opciones=(lista,v)=>lista.map(p=>`<option value="${ea(p.id)}" ${p.id===v?'selected':''}>${esc(p.name)}</option>`).join('')
 $('detallePlantilla').innerHTML=`<p>Las casillas vacías conservan la elección del jugador.</p><div class="edgrid">${k.slots.map(s=>`<label>${esc(s.label)}<select data-parte="${s.key}"><option value="">Conservar</option>${opciones(k.pieces.filter(p=>p.slot===s.key),t.parts[s.key])}</select></label>`).join('')}
 ${Object.entries(k.palettes).map(([ch,p])=>`<label>${esc(p.label)}<input data-color="${ch}" placeholder="#rrggbb" value="${ea(t.colors[ch]||'')}"></label>`).join('')}</div>
 <label>Piezas sugeridas<select multiple id="sugerencias">${k.pieces.map(p=>opciones([p],t.sugeridas.includes(p.id)?p.id:'')).join('')}</select></label>
 <button onclick="guardarPlantilla()">Guardar plantilla</button><span id="estadoPlantilla"></span>`
}
async function guardarPlantilla(){
 const id=$('razaVisual').value
 const campos=k=>Object.fromEntries(Array.from(document.querySelectorAll('#detallePlantilla [data-'+k+']')).filter(el=>el.value).map(el=>[el.dataset[k],el.value]))
 const data={parts:campos('parte'),colors:campos('color'),sugeridas:Array.from($('sugerencias').selectedOptions,o=>o.value)}
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'content',type:'plantilla',op:'save',id,data,updated:library.versionesPlantilla[id],activeSeat:seat})})
 const d=await r.json()
 if(!r.ok){$('estadoPlantilla').textContent=d.error;return}
 $('notice').textContent='Plantilla guardada · '+id
 edAfter(d)
}

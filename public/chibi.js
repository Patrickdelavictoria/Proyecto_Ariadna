// Chibis por piezas: dibujo con esqueleto y animaciones por código, armador del jugador
// y tiras de animación dibujadas para jefes. Formato del juego de piezas: docs/CHIBI.md.
let chibiKit=null,chibiKitKey='',chibiLoading=null
function ensureKit(key){
 if(!key)return
 if(key===chibiKitKey||chibiLoading)return
 chibiLoading=fetch('/chibi/kit').then(r=>r.json()).then(k=>{
  if(k){k.pieceMap=Object.fromEntries(k.pieces.map(p=>[p.id,p]));k.order=Object.fromEntries(k.layers.map((l,i)=>[l.key,i]));k.boneOf=Object.fromEntries(k.layers.map(l=>[l.key,l.bone]))}
  chibiKit=k;chibiKitKey=key;chibiLoading=null;bookKey=''
 }).catch(()=>{chibiLoading=null})
}

// ---------- teñido (multiplicar: el gris toma el color, las líneas negras quedan negras) ----------
const TINT={}
function tinted(url,color){
 const img=loadImg(url);if(!img)return null
 if(!color)return img
 const key=url+'|'+color
 if(TINT[key])return TINT[key]
 const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight
 const x=c.getContext('2d');x.drawImage(img,0,0);x.globalCompositeOperation='multiply';x.fillStyle=color;x.fillRect(0,0,c.width,c.height)
 x.globalCompositeOperation='destination-in';x.drawImage(img,0,0)
 return TINT[key]=c
}

// ---------- poses (ángulos en radianes; negativo = hacia adelante, a la derecha) ----------
const ez=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
function chibiPose(anim,k,t){
 const B={},s=Math.sin(t/420),set=(b,v)=>B[b]={...(B[b]||{}),...v}
 let alpha=1,flash=0
 set('cuerpo',{sy:1+.014*s});set('cabeza',{r:.03*Math.sin(t/760),y:-1.6*s});set('brazo_frente',{r:.05*s});set('brazo_atras',{r:-.05*s});set('cola',{r:.12*Math.sin(t/300)})
 if(anim==='caminar'){const w=Math.sin(t/105);set('pierna_frente',{r:.5*w});set('pierna_atras',{r:-.5*w});set('brazo_frente',{r:-.4*w});set('brazo_atras',{r:.4*w});set('raiz',{y:-7*Math.abs(w)});set('cuerpo',{r:-.05})}
 if(anim==='ataque'){
  const wind=k<.35?ez(k/.35):1,hit=k<.35?0:k<.6?ez((k-.35)/.25):1,back=k<.6?0:ez((k-.6)/.4)
  set('brazo_frente',{r:(.95*wind-3*hit)*(1-back)});set('cuerpo',{r:(.1*wind-.24*hit)*(1-back)});set('cabeza',{r:-.08*hit*(1-back)})
  set('pierna_frente',{r:-.35*hit*(1-back)});set('pierna_atras',{r:.3*hit*(1-back)});set('raiz',{x:22*hit*(1-back)})
 }
 if(anim==='magia'){const up=Math.sin(Math.PI*Math.min(1,k*1.1));set('brazo_frente',{r:-2.5*up});set('brazo_atras',{r:-2.2*up});set('cabeza',{r:-.12*up});set('raiz',{y:-10*up});flash=.25*up}
 if(anim==='golpe'){const q=Math.sin(Math.PI*k);set('cuerpo',{r:.28*q});set('cabeza',{r:.25*q});set('raiz',{x:-16*q});set('brazo_frente',{r:.6*q});flash=1-k}
 if(anim==='esquiva'){const q=Math.sin(Math.PI*k);set('raiz',{x:-34*q,y:-34*q});set('cuerpo',{r:.22*q});set('pierna_frente',{r:-.5*q});set('pierna_atras',{r:.4*q})}
 if(anim==='caer'||anim==='caido'){const q=anim==='caido'?1:ez(k);set('raiz',{r:-1.45*q,y:-6*Math.sin(Math.PI*q)});set('brazo_frente',{r:.7*q});set('brazo_atras',{r:1*q});set('cabeza',{r:-.2*q});alpha=anim==='caido'?.75:1}
 if(anim==='victoria'){set('brazo_frente',{r:-2.8});set('raiz',{y:-14*Math.abs(Math.sin(t/220))})}
 return{B,alpha,flash}
}

// Dibuja un chibi con los pies en (x, y) y una altura h. look = {parts, colors}.
function drawChibi(ctx,look,x,y,h,{anim='quieto',k=0,t=performance.now(),flip=false,alpha=1,gray=false}={}){
 const kit=chibiKit;if(!kit||!look)return false
 const [W,H]=kit.size,sc=h/H,pose=chibiPose(anim,k,t),parts=look.parts||{}
 const draws=[]
 for(const [slot,id] of Object.entries(parts)){const p=look.pieces?.[id]||kit.pieceMap[id];if(!p)continue;for(const l of p.layers)draws.push([kit.order[l.layer]??99,l])}
 draws.sort((a,b)=>a[0]-b[0])
 ctx.save();ctx.globalAlpha*=alpha*pose.alpha;ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.scale(sc,sc);ctx.translate(-W/2,-kit.ground)
 if(gray||pose.flash)ctx.filter=(gray?'grayscale(1) brightness(.6) ':'')+(pose.flash?'brightness('+(1+pose.flash*1.6)+')':'')
 const base=ctx.getTransform()
 for(const [,l] of draws){
  const img=tinted(l.url,l.tint?(look.colors?.[l.tint]||kit.tints.find(x=>x.key===l.tint)?.default):'');if(!img)continue
  const chain=[];let b=kit.boneOf[l.layer];while(b){chain.unshift(b);b=kit.bones[b]?.parent}
  ctx.setTransform(base)
  for(const bn of chain){const pv=kit.bones[bn].pivot,q=pose.B[bn]||{};ctx.translate(pv[0]+(q.x||0),pv[1]+(q.y||0));if(q.r)ctx.rotate(q.r);if(q.sx||q.sy)ctx.scale(q.sx||1,q.sy||1);ctx.translate(-pv[0],-pv[1])}
  ctx.drawImage(img,0,0,W,H)
 }
 ctx.restore();return true
}

// Tiras de animación dibujadas (jefes): cada animación es una fila de cuadros del mismo tamaño.
function drawSprite(ctx,sprite,x,y,h,{anim='quieto',k=0,t=performance.now(),flip=false,alpha=1,gray=false}={}){
 const a=sprite?.anims?.[anim]||sprite?.anims?.quieto;if(!a)return false
 const img=loadImg(a.url);if(!img)return !!sprite
 const fw=img.naturalWidth/a.frames,fh=img.naturalHeight,once=anim!=='quieto'&&sprite.anims[anim]
 const i=once?Math.min(a.frames-1,Math.floor(k*a.frames)):Math.floor(t/1000*a.fps)%a.frames
 const dh=h*(sprite.escala||1),dw=dh*fw/fh
 ctx.save();ctx.globalAlpha*=alpha;if(gray)ctx.filter='grayscale(1) brightness(.6)';ctx.translate(x,y);if(flip)ctx.scale(-1,1)
 ctx.drawImage(img,i*fw,0,fw,fh,-dw/2,-dh,dw,dh);ctx.restore();return true
}
function groundRing(ctx,x,y,r,color,glow=0){ctx.save();ctx.globalAlpha*=.9;if(glow){ctx.shadowColor=color;ctx.shadowBlur=glow}ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(x,y,r,r*.32,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();ctx.restore()}

// ---------- vistas pequeñas (ficha, armador, catálogo) ----------
const chibiViews=new Set()
// Lienzo animado: dibuja un chibi (getLook) o lo que haga opts.draw(ctx, w, h, now).
function chibiView(canvas,getLook,opts={}){const v={canvas,getLook,opts};chibiViews.add(v);return v}
;(function loop(now){
 for(const v of chibiViews){
  if(!v.canvas.isConnected){chibiViews.delete(v);continue}
  const c=v.canvas,dpr=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight
  if(!w||!h)continue
  if(c.width!==w*dpr||c.height!==h*dpr){c.width=w*dpr;c.height=h*dpr}
  const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h)
  const o=v.opts
  if(o.draw){o.draw(x,w,h,now);continue}
  const look=v.getLook();if(!look)continue
  const period=o.anim&&!['quieto','caminar','victoria'].includes(o.anim)?1300:0,k=period?(now%period)/period*1.25:0
  groundRing(x,w/2,h*.93,w*.2,'#f3cf6466')
  drawChibi(x,look,w/2,h*.93,h*.88,{anim:o.anim||'quieto',k:Math.min(1,k),t:now,flip:o.flip})
 }
 requestAnimationFrame(loop)
})(0)

// ---------- armador (jugador o DM) ----------
let armDraft=null,armAnim='quieto',armPlayer=0
function defaultAvatar(){const k=chibiKit;return{parts:{...k.default},colors:Object.fromEntries(k.tints.map(t=>[t.key,t.default])),flip:false}}
function openArmador(player){
 if(!chibiKit){$('notice').textContent='Cargando las piezas… intenta en un momento.';return}
 armPlayer=player;const s=sheets[player];armDraft=structuredClone(s.avatar||defaultAvatar());armAnim='quieto'
 let dlg=$('armador');if(!dlg){dlg=document.createElement('dialog');dlg.id='armador';dlg.className='editor';document.body.append(dlg)}
 armRender();dlg.showModal()
}
function armRender(){
 const k=chibiKit,s=sheets[armPlayer],raza=s?.raza||''
 const rows=k.slots.map(sl=>{
  const opts=k.pieces.filter(p=>p.slot===sl.key).sort((a,b)=>(b.razas?.includes(raza)?1:0)-(a.razas?.includes(raza)?1:0)||a.name.localeCompare(b.name))
  return `<label>${esc(sl.label)}<select onchange="armSet('${sl.key}',this.value)">${sl.required?'':'<option value="">— Ninguno —</option>'}${opts.map(p=>'<option value="'+ea(p.id)+'"'+(armDraft.parts[sl.key]===p.id?' selected':'')+'>'+esc(p.name)+(p.razas?.length?' · '+esc(p.razas.join(', ')):'')+'</option>').join('')}</select></label>`}).join('')
 const colors=k.tints.map(t=>`<label>${esc(t.label)}<input type="color" value="${ea(armDraft.colors[t.key]||t.default)}" oninput="armDraft.colors['${t.key}']=this.value"></label>`).join('')
 const anims=[['quieto','Quieto'],['caminar','Caminar'],['ataque','Atacar'],['magia','Magia'],['golpe','Golpe'],['esquiva','Esquiva'],['caer','Caer'],['victoria','Victoria']]
 $('armador').innerHTML=`<div class="row"><h2>Chibi de ${esc(s?.name||'personaje')}</h2><button onclick="$('armador').close()">Cerrar</button></div>
 <div class="armgrid"><div><canvas id="armPrev" class="chibiPrev big"></canvas><div class="row chips">${anims.map(([a,l])=>'<button class="'+(a===armAnim?'chosen':'')+'" onclick="armAnim=\''+a+'\';armRender()">'+l+'</button>').join('')}</div><label class="inline"><input type="checkbox" ${armDraft.flip?'checked':''} onchange="armDraft.flip=this.checked"> Mirar hacia el otro lado en el mapa</label></div>
 <div>${sec('Piezas',`<div class="edgrid">${rows}</div>`)}${sec('Colores',`<div class="edgrid">${colors}</div><p class="muted small">Solo se tiñen las piezas dibujadas en gris; las de color fijo (como las Botas Excalibur) se ven tal cual.</p>`)}</div></div>
 <p class="muted small">Lo que tengas equipado puede cambiar tu chibi (por ejemplo, unas botas especiales).</p>
 <div class="row edfoot"><span id="armState" class="warn"></span>${s?.avatar?'<button onclick="if(confirm(\'¿Volver a usar el retrato en el mapa y en las peleas?\')){$(\'armador\').close();modify(\'avatar\',{avatar:null})}">Usar retrato</button>':''}<span style="flex:1"></span><button onclick="$('armador').close()">Cancelar</button><button class="primary" onclick="$('armador').close();modify('avatar',{avatar:armDraft})">Guardar chibi</button></div>`
 chibiView($('armPrev'),()=>armDraft,{get anim(){return armAnim}})
}
function armSet(slot,id){if(id)armDraft.parts[slot]=id;else delete armDraft.parts[slot]}

// Tarjeta en la ficha.
function chibiCard(n,s){
 if(!chibiKit)return ''
 return `<article class="chibiCard"><div class="row"><h2>Chibi</h2><button onclick="openArmador(${n})">${s.avatar?'Editar chibi':'Crear chibi'}</button></div>${s.look?`<canvas class="chibiPrev" data-chibi="${n}"></canvas>`:'<p class="muted">Sin chibi: en el mapa y en las peleas se usa el retrato.</p>'}</article>`
}
function mountChibiCards(){for(const c of document.querySelectorAll('canvas[data-chibi]')){if(c.dataset.mounted)continue;c.dataset.mounted=1;const n=+c.dataset.chibi;chibiView(c,()=>sheets[n]?.look)}}

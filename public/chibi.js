// Chibis en pixel art por piezas: hojas de cuadros de 48 × 48 (4 direcciones y animaciones de pelea),
// colores por paletas fijas, armador del jugador y tiras dibujadas para jefes. Formato: docs/CHIBI.md.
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
  chibiKit=k;chibiKitKey=key;chibiLoading=null;bookKey=''
 }).catch(()=>{chibiLoading=null})
}
const hexInt=h=>parseInt(h.slice(1),16)

// ---------- cambio de paleta: cada color clave se reemplaza por el de la paleta elegida ----------
const SWAP={}
function swapMap(colors){
 const k=chibiKit,m=new Map();let sig=''
 for(const [ch,pal] of Object.entries(k.palettes)){
  const want=colors?.[ch],preset=pal.presets.find(p=>p.id===want)
  if(!preset||preset===pal.presets[0])continue
  sig+=ch+':'+want+';'
  k.keyRgb[ch].forEach((from,i)=>m.set(from,hexInt(preset.colors[i]??preset.colors.at(-1))))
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
 return SWAP[key]=c
}

// ---------- qué cuadro toca ----------
function chibiFrame(anim,dir,k,t){
 const kit=chibiKit,A=kit.anims
 let name=anim==='caido'?'caer':anim,a=A[name]||A.quieto,flip=false
 if(!A[name])name='quieto'
 let row=a.row
 if(a.dir){
  let d=dir||'abajo'
  if(d==='izquierda'&&kit.izquierda==='espejo'){d='derecha';flip=true}
  row=kit.dirs[d]??0
 }
 const i=anim==='caido'?a.frames-1:a.loop||a.dir?Math.floor(t/1000*a.fps)%a.frames:Math.min(a.frames-1,Math.floor(k*a.frames))
 return{row,col:a.col+i,flip}
}

// Dibuja un chibi con los pies en (x, y). h = altura aproximada en pantalla: se usa el múltiplo entero
// más cercano del cuadro para que los píxeles se vean nítidos.
function drawChibi(ctx,look,x,y,h,{anim='quieto',dir='abajo',k=0,t=performance.now(),flip=false,alpha=1,gray=false,scale=0}={}){
 const kit=chibiKit;if(!kit||!look)return false
 const [FW,FH]=kit.frame,sc=scale||Math.max(1,Math.round(h/FH)),fr=chibiFrame(anim,dir,k,t),parts=look.parts||{}
 const draws=[]
 for(const id of Object.values(parts)){const p=look.pieces?.[id]||kit.pieceMap[id];if(!p)continue;for(const l of p.layers)if(l.url)draws.push([kit.order[l.layer]??99,l])}
 draws.sort((a,b)=>a[0]-b[0])
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha
 ctx.translate(Math.round(x),Math.round(y));if(flip!==fr.flip)ctx.scale(-1,1)
 const flash=anim==='golpe'&&k<.35
 if(gray||flash)ctx.filter=gray?'grayscale(1) brightness(.6)':'brightness(2.2)'
 const dx=-kit.foot[0]*sc,dy=-(kit.foot[1]+1)*sc
 for(const [,l] of draws){const img=recolored(l.url,look.colors);if(img)ctx.drawImage(img,fr.col*FW,fr.row*FH,FW,FH,dx,dy,FW*sc,FH*sc)}
 ctx.restore();return true
}

// Tiras de animación dibujadas (jefes): cada animación es una fila de cuadros del mismo tamaño, mirando a la izquierda.
function drawSprite(ctx,sprite,x,y,h,{anim='quieto',k=0,t=performance.now(),flip=false,alpha=1,gray=false}={}){
 const a=sprite?.anims?.[anim]||sprite?.anims?.quieto;if(!a)return false
 const img=loadImg(a.url);if(!img)return !!sprite
 const fw=img.naturalWidth/a.frames,fh=img.naturalHeight,once=anim!=='quieto'&&sprite.anims[anim]
 const i=once?Math.min(a.frames-1,Math.floor(k*a.frames)):Math.floor(t/1000*a.fps)%a.frames
 const sc=Math.max(1,Math.round(h*(sprite.escala||1)/fh)),dw=fw*sc,dh=fh*sc
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha;if(gray)ctx.filter='grayscale(1) brightness(.6)';ctx.translate(Math.round(x),Math.round(y));if(flip)ctx.scale(-1,1)
 ctx.drawImage(img,i*fw,0,fw,fh,Math.round(-dw/2),-dh,dw,dh);ctx.restore();return true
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
  if(!w||!h||!chibiKit)continue
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height)
  const o=v.opts
  if(o.draw){x.setTransform(dpr,0,0,dpr,0,0);o.draw(x,w,h,now);continue}
  const look=v.getLook();if(!look)continue
  const anim=o.anim||'quieto',a=chibiKit.anims[anim],period=a&&!a.loop&&!a.dir?Math.max(900,a.frames/a.fps*1000+500):0,k=period?Math.min(1,(now%period)/(period-500)):0
  const [FW,FH]=chibiKit.frame,sc=Math.max(1,Math.floor(Math.min(c.width/FW,c.height/FH)))
  const fy=Math.round(c.height/2+(chibiKit.foot[1]+1-FH/2)*sc)
  groundRing(x,c.width/2,fy,sc*9,'#f3cf6466')
  drawChibi(x,look,c.width/2,fy,0,{anim,dir:o.dir||'abajo',k,t:now,scale:sc})
 }
 requestAnimationFrame(loop)
})(0)

// ---------- armador (jugador o DM) ----------
let armDraft=null,armAnim='quieto',armDir='abajo',armPlayer=0
function defaultAvatar(){const k=chibiKit;return{parts:{...k.default.parts},colors:{...k.default.colors}}}
function openArmador(player){
 if(!chibiKit){$('notice').textContent='Cargando las piezas… intenta en un momento.';return}
 armPlayer=player;const s=sheets[player];armDraft=structuredClone(s.avatar||defaultAvatar());armAnim='quieto';armDir='abajo'
 let dlg=$('armador');if(!dlg){dlg=document.createElement('dialog');dlg.id='armador';dlg.className='editor';document.body.append(dlg)}
 armRender();dlg.showModal()
}
function armRender(){
 const k=chibiKit,s=sheets[armPlayer],raza=s?.raza||''
 const rows=k.slots.map(sl=>{
  const opts=k.pieces.filter(p=>p.slot===sl.key).sort((a,b)=>(b.razas?.includes(raza)?1:0)-(a.razas?.includes(raza)?1:0)||a.name.localeCompare(b.name))
  return `<label>${esc(sl.label)}<select onchange="armSet('${sl.key}',this.value)">${sl.required?'':'<option value="">— Ninguno —</option>'}${opts.map(p=>'<option value="'+ea(p.id)+'"'+(armDraft.parts[sl.key]===p.id?' selected':'')+'>'+esc(p.name)+(p.razas?.length?' · '+esc(p.razas.join(', ')):'')+'</option>').join('')}</select></label>`}).join('')
 const colors=Object.entries(k.palettes).map(([ch,pal])=>`<div class="palrow"><span>${esc(pal.label)}</span><div class="swatches">${pal.presets.map(p=>`<button title="${ea(p.name)}" aria-label="${ea(pal.label+': '+p.name)}" class="swatch${(armDraft.colors[ch]||k.default.colors[ch])===p.id?' chosen':''}" onclick="armDraft.colors['${ch}']='${p.id}';armRender()" style="background:linear-gradient(90deg,${p.colors.map((c,i,a)=>c+' '+(i/a.length*100)+'% '+((i+1)/a.length*100)+'%').join(',')})"></button>`).join('')}</div></div>`).join('')
 const anims=Object.entries(k.anims).map(([a,v])=>'<button class="'+(a===armAnim?'chosen':'')+'" onclick="armAnim=\''+a+'\';armRender()">'+esc(v.label.replace(/ \(.*/,''))+'</button>').join('')
 const dirs=[['abajo','↓'],['arriba','↑'],['izquierda','←'],['derecha','→']].map(([d,l])=>'<button aria-label="Mirar '+d+'" class="'+(d===armDir?'chosen':'')+'" onclick="armDir=\''+d+'\';armRender()">'+l+'</button>').join('')
 $('armador').innerHTML=`<div class="row"><h2>Chibi de ${esc(s?.name||'personaje')}</h2><button onclick="$('armador').close()">Cerrar</button></div>
 <div class="armgrid"><div><canvas id="armPrev" class="chibiPrev big"></canvas><div class="row chips">${dirs}</div><div class="row chips">${anims}</div><p class="muted small">Caminar y quieto se ven en las 4 direcciones; las animaciones de pelea, de lado.</p></div>
 <div>${sec('Piezas',`<div class="edgrid">${rows}</div>`)}${sec('Colores',colors)}</div></div>
 <p class="muted small">Lo que tengas equipado puede cambiar tu chibi (por ejemplo, unas botas especiales).</p>
 <div class="row edfoot"><span id="armState" class="warn"></span>${s?.avatar?'<button onclick="if(confirm(\'¿Volver a usar el retrato en el mapa y en las peleas?\')){$(\'armador\').close();modify(\'avatar\',{avatar:null})}">Usar retrato</button>':''}<span style="flex:1"></span><button onclick="$('armador').close()">Cancelar</button><button class="primary" onclick="$('armador').close();modify('avatar',{avatar:armDraft})">Guardar chibi</button></div>`
 chibiView($('armPrev'),()=>armDraft,{get anim(){return armAnim},get dir(){return armDir}})
}
function armSet(slot,id){if(id)armDraft.parts[slot]=id;else delete armDraft.parts[slot]}

// Tarjeta en la ficha.
function chibiCard(n,s){
 if(!chibiKit)return ''
 return `<article class="chibiCard"><div class="row"><h2>Chibi</h2><button onclick="openArmador(${n})">${s.avatar?'Editar chibi':'Crear chibi'}</button></div>${s.look?`<canvas class="chibiPrev" data-chibi="${n}"></canvas>`:'<p class="muted">Sin chibi: en el mapa y en las peleas se usa el retrato.</p>'}</article>`
}
function mountChibiCards(){for(const c of document.querySelectorAll('canvas[data-chibi]')){if(c.dataset.mounted)continue;c.dataset.mounted=1;const n=+c.dataset.chibi;chibiView(c,()=>sheets[n]?.look)}}

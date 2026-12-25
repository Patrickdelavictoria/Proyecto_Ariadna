// Motor visual en canvas (sin librerías): el mapa, donde se explora y se pelea.
const IMG={}
// Una sola consulta de «reducir movimiento»: crear una por ficha y por cuadro genera basura en cada dibujo.
let consultaMovimiento
function movimientoReducido(){return !!(consultaMovimiento||=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'))?.matches}
function loadImg(src){
 if(!src)return null
 if(!IMG[src]){const im=new Image();im.decoding='async';im.src=src;IMG[src]=im}
 const im=IMG[src];return im.complete&&im.naturalWidth?im:null
}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
const lerp=(a,b,t)=>a+(b-a)*t
class Stage{
 constructor(className){
 this.el=document.createElement('div');this.el.className='stage '+className
 this.canvas=document.createElement('canvas');this.el.append(this.canvas)
 this.ctx=this.canvas.getContext('2d');this.w=0;this.h=0;this.t=0
 new ResizeObserver(()=>this.resize()).observe(this.el)
 // El motor activo es el único dueño del ciclo de dibujo.
 const frame=now=>{
   this.frameId=requestAnimationFrame(frame)
   if(this.el.isConnected&&!document.hidden){this.t=now;this.resize();this.draw(now)}
 }
 this.frameId=requestAnimationFrame(frame)
 this.externalLoop=enabled=>{
   if(enabled){cancelAnimationFrame(this.frameId);this.frameId=null}
   else if(this.frameId===null)this.frameId=requestAnimationFrame(frame)
 }
 }
 ratio(){return .5625}
 resize(){
 const w=Math.max(this.minWidth||0,Math.round(this.el.clientWidth||0));if(!w)return
 const h=Math.round(w*this.ratio(w)),dpr=Math.min(2,window.devicePixelRatio||1)
 if(w===this.w&&h===this.h&&this.dpr===dpr)return
 this.w=w;this.h=h;this.dpr=dpr;this.canvas.width=w*dpr;this.canvas.height=h*dpr;this.canvas.style.height=h+'px';this.canvas.style.width=w+'px'
 this.ctx.setTransform(dpr,0,0,dpr,0,0)
 }
 cover(img,x,y,w,h){
 const r=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*r,ih=img.naturalHeight*r
 this.ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih)
 }
 portrait(src,x,y,r,ring,{alpha=1,gray=false,dashed=false,glow=0,label=''}={}){
 const c=this.ctx;c.save();c.globalAlpha=alpha
 if(glow){c.shadowColor=ring;c.shadowBlur=glow}
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#16151d';c.fill();c.shadowBlur=0
 const img=loadImg(src)
 if(img){c.save();c.beginPath();c.arc(x,y,Math.max(0,r-2),0,Math.PI*2);c.clip();if(gray)c.filter='grayscale(1) brightness(.6)';this.cover(img,x-r,y-r,2*r,2*r);c.restore()}
 else{c.fillStyle=ring;c.font='bold '+Math.round(r*.9)+'px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText((label||'?')[0].toUpperCase(),x,y+1)}
 c.lineWidth=Math.max(2,r*.12);c.strokeStyle=ring;if(dashed)c.setLineDash([4,4]);c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
 c.restore()
 }
 text(s,x,y,{size=13,color='#eee',weight='',align='center',alpha=1,stroke=true}={}){
 const c=this.ctx;c.save();c.globalAlpha=alpha;c.font=weight+' '+size+'px Arial,sans-serif';c.textAlign=align;c.textBaseline='middle'
 if(stroke){c.lineWidth=3;c.strokeStyle='#000b';c.strokeText(s,x,y)}
 c.fillStyle=color;c.fillText(s,x,y);c.restore()
 }
 point(e){const r=this.canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
}

// ---------- mapa de exploración ----------
// Cada casilla puede tener suelo o pared y un objeto de escenario (public/tiles.js). La huella de una ficha mide 2 × radio + 1 por lado.
// Con zoom la cámara sigue a tu ficha; WASD o las flechas la mueven de casilla en casilla.
const STEP_MS=160 // lo que tarda tu ficha en cruzar una casilla
const MAP_DIRS={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0],nw:[-1,-1],ne:[1,-1],sw:[-1,1],se:[1,1]}
function direccion(keys){
 const dirs=keys.map(k=>MAP_DIRS[k])
 return [0,1].map(i=>Number(dirs.some(d=>d[i]>0))-Number(dirs.some(d=>d[i]<0)))
}
const BIG_RE=new RegExp('['+Object.keys(BIG_PROPS).join('')+']','g')
class MapScene extends Stage{
 constructor(){
  super('mapStage');this.minWidth=320;this.data=null;this.pos={};this.mode='mover';this.sel=null;this.paint=null;this.hover=null;this.onAction=()=>{}
  this.zoom=(()=>{try{return +localStorage.getItem('ariadna-zoom')}catch{return NaN}})();this.cam={x:0,y:0};this.manualCam=0
  this.build={layer:'tiles',k:'a',floor:'a',wall:'w',module:0,rot:0};this.edits=[];this.drag=null;this.lastStep=0;this.walk=[];this.tap=null;this.reachKey='';this.reach=new Set()
  this.fingers=new Map();this.hand=null;this.pinch=null;this.glide=null
  const c=this.canvas
  c.addEventListener('pointerdown',e=>{if(!this.grab(e))this.down(e)});c.addEventListener('pointermove',e=>{if(!this.pull(e))this.move(e)});c.addEventListener('pointerup',e=>{if(!this.release(e))this.up(e)})
  c.addEventListener('pointercancel',e=>{this.fingers.delete(e.pointerId);this.hand=this.pinch=this.paint=this.drag=null})
  c.addEventListener('pointerleave',()=>{this.hover=null;if(this.paint||this.drag)this.up()})
  c.addEventListener('contextmenu',e=>{if(this.roams())e.preventDefault()})
  c.addEventListener('wheel',e=>{if(this.data&&this.roams()){e.preventDefault();if(e.shiftKey)this.pan(-(e.deltaX||e.deltaY),0);else{const p=this.point(e);world.zoomAt(p.x,p.y,Math.exp(-Math.max(-120,Math.min(120,e.deltaY*(e.deltaMode?30:1)))*.0016))}return}
   if(!this.data||this.worldW()<=this.w+1&&this.worldH()<=this.h+1)return;e.preventDefault();this.cam.x+=e.shiftKey?e.deltaY:e.deltaX;this.cam.y+=e.shiftKey?0:e.deltaY;this.manualCam=performance.now()+5000;this.clampCam()},{passive:false})
  document.addEventListener('keydown',e=>this.key(e));document.addEventListener('keyup',e=>this.lift(e.key.toLowerCase()))
  window.addEventListener('blur',()=>this.lift())
 }
 // ---------- medidas y cámara ----------
 cellSize(w=this.w){if(!this.data)return 1;if(this.immersive)return world.scale(this);const fit=w/this.data.cols;return this.zoom>0?Math.max(fit,this.zoom):fit}
 get cell(){return this.cellSize()}
 worldW(){return this.data.cols*this.cell}
 worldH(){return this.data.rows*this.cell}
 ratio(w){if(this.immersive&&w)return (this.el.clientHeight||innerHeight)/w;if(!this.data||!w)return .5625;const full=this.data.rows*this.cellSize(w),max=Math.max(320,Math.round(innerHeight*.72));return Math.min(full,max)/w}
 setZoom(z){this.zoom=z;try{localStorage.setItem('ariadna-zoom',String(z))}catch{};this.w=0;this.resize()}
 clampCam(){if(this.immersive)return world.clamp(this);this.cam.x=Math.max(0,Math.min(this.cam.x,this.worldW()-this.w));this.cam.y=Math.max(0,Math.min(this.cam.y,this.worldH()-this.h))}
 // ---------- cámara libre de dirección ----------
 // Arrastrar desplaza el mapa, la rueda o dos dedos acercan, y con «Mover» se arrastra una ficha hasta su casilla.
 // Se decide al soltar: sin arrastre, es un toque normal. El botón derecho o central desplaza con cualquier herramienta.
 roams(){return !!(this.immersive&&this.dm)}
 pan(dx,dy){this.cam.x-=dx;this.cam.y-=dy;this.manualCam=Infinity;this.glide=null;this.clampCam()}
 grab(e){
  if(!this.data||!this.roams()||world.panel)return false
  const p=this.point(e);this.fingers.set(e.pointerId,p)
  if(this.fingers.size===2){const[a,b]=[...this.fingers.values()];this.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};this.hand=this.paint=this.drag=null;return true}
  if(this.pinch)return true
  const side=e.button===1||e.button===2
  if(!side&&!world.pans())return false
  if(side)e.preventDefault()
  const cell=this.cellAt(e),tok=!side&&world.mode==='mover'&&this.tokenAt(cell)
  this.hand={id:e.pointerId,x:p.x,y:p.y,lx:p.x,ly:p.y,side,token:tok||null,moved:false}
  this.canvas.setPointerCapture?.(e.pointerId);return true
 }
 pull(e){
  if(!this.fingers.has(e.pointerId))return false
  const p=this.point(e);this.fingers.set(e.pointerId,p)
  if(this.pinch){
   if(this.fingers.size<2)return true
   const[a,b]=[...this.fingers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2
   this.pan(x-this.pinch.x,y-this.pinch.y);if(this.pinch.d>8)world.zoomAt(x,y,d/this.pinch.d);this.pinch={d,x,y};return true
  }
  const h=this.hand;if(!h||h.id!==e.pointerId)return false
  if(!h.moved&&Math.hypot(p.x-h.x,p.y-h.y)<(e.pointerType==='touch'?9:5))return true
  h.moved=true;this.hover=this.cellAt(e)
  if(!h.token){this.canvas.style.cursor='grabbing';this.pan(p.x-h.lx,p.y-h.ly)}
  h.lx=p.x;h.ly=p.y;return true
 }
 release(e){
  this.fingers.delete(e.pointerId)
  if(this.pinch){if(!this.fingers.size)this.pinch=null;return true}
  const h=this.hand;if(!h||h.id!==e.pointerId)return false
  this.hand=null;this.canvas.style.cursor=''
  if(!h.moved){if(!h.side)this.down(e)}
  else if(h.token){const cell=this.cellAt(e);if(cell&&!this.tokenAt(cell))this.onAction({op:'move',token:h.token.id,x:cell.x,y:cell.y})}
  return true
 }
 follow(now){
  const C=this.immersive&&cine.view() // una cinemática lleva la cámara
  if(C){const s=this.cell;this.cam.x=(C.x+.5)*s-this.w/2;this.cam.y=(C.y+.5)*s-this.h/2;return}
  if(this.glide){
   const g=this.glide
   if(g.close){g.close=false;world.closeUp()}
   const s=this.cell,tx=(g.x+.5)*s-this.w/2+world.offset(this),ty=(g.y+.5)*s-this.h/2+world.lift(),dx=tx-this.cam.x,dy=ty-this.cam.y
   this.cam.x+=dx*.16;this.cam.y+=dy*.16;this.clampCam();if(Math.abs(dx)+Math.abs(dy)<2||now>g.end)this.glide=null;return
  }
  const t=this.data.tokens.find(t=>t.id===this.sel)||this.data.tokens.find(t=>t.mine);if(!t||now<this.manualCam){this.clampCam();return}
  const p=this.overview||this.at(this.pos[t.id]||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now),s=this.cell
  const tx=(p.x+.5)*s-this.w/2+(this.immersive?world.offset(this):0),ty=(p.y+.5)*s-this.h/2+(this.immersive?world.lift():0)
  if(this.snap){this.cam.x=tx;this.cam.y=ty;this.snap=false}
  // Igual de suave a 60 que a 144 imágenes por segundo.
  const q=1-Math.exp(-Math.min(100,Math.max(0,now-(this.camAt??now-16)))/84)
  this.camAt=now;this.cam.x+=(tx-this.cam.x)*q;this.cam.y+=(ty-this.cam.y)*q;this.clampCam()
 }
 // ---------- datos ----------
 set(data,{dm,bg}){
  const now=performance.now()
  // La predicción es solo visual. Nunca se cambian las coordenadas recibidas.
  if(this.data?.place!==data.place){this.sel=null;this.pos={};this.snap=true;this.reachKey='';this.manualCam=0;this.glide=null}
  for(const k of data.tokens){
   // Lo que ya anduviste y el servidor aún no confirma no se deshace en pantalla.
   const p=this.pos[k.id],a=p&&!p.sink&&(!k.fell||k.fell===p.fell)&&live.ahead(k.id),t=a?{...k,x:a.x,y:a.y}:k
   if(!p)this.pos[t.id]={quietSince:now,x:t.x,y:t.y,fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0,dir:'abajo',fell:t.fell,seen:true}
   else if(t.fell&&t.fell!==p.fell){p.fell=t.fell;if(t.from)this.sink(t,p,now);else Object.assign(p,{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0})}
   else if(p.sink?p.sink.x!==t.x||p.sink.y!==t.y:p.tx!==t.x||p.ty!==t.y){if(p.sink)this.land(p);this.slide(t,p,now,undefined,data)}
  }
  for(const t of data.tokens){
   const p=this.pos[t.id]
   if(t.subida && p.subida!==t.subida){
    p.subida=t.subida;p.celebra=now
    if(!t.mine)sfx('nivel')
   }
  }
  if(data.defs){this.walkT=Object.fromEntries(data.defs.tiles.map(d=>[d.k,d]));this.walkP=Object.fromEntries(data.defs.props.map(d=>[d.k,d]))}
  this.data=data;this.dm=dm
  // Un nivel totalmente embaldosado no necesita cargar la ilustración de fondo.
  this.bg=data.tiles&&!data.tiles.includes('.')?null:bg;this.applyEdits(data)
  if(!dm&&!this.sel)this.sel=data.tokens.find(t=>t.mine)?.id||null
  if(this.sel&&!data.tokens.some(t=>t.id===this.sel))this.sel=null
 }
 slide(t,p,now,ms,map=this.data){
  const cur=this.at(p,now),dx=t.x-p.tx,dy=t.y-p.ty,n=Math.max(Math.abs(t.x-cur.x),Math.abs(t.y-cur.y))
  p.dir=Math.abs(dx)>=Math.abs(dy)?(dx<0?'izquierda':'derecha'):(dy<0?'arriba':'abajo')
  const viruta=t.kind==='enemy'&&/^Viruta(?: |$)/i.test(t.name)&&n<2
  p.trote=viruta&&!movimientoReducido()
  if(p.trote)ms=1160
  Object.assign(p,{fx:cur.x,fy:cur.y,tx:t.x,ty:t.y,at:now,dur:ms||(n<2?190:Math.min(420,n*120))})
  if(this.immersive&&t.kind==='enemy'&&t.radio&&n>0&&n<=12&&map?.place===this.data?.place){
   sfx('pisoton',t.radio,'pasos')
  }
  if(t.kind==='player'&&map&&n>0){
   const piso=map.tiles?.[t.y*map.cols+t.x]
   sfx('paso',piso)
   if(n>1.5)setTimeout(()=>{if(this.data?.place===map.place&&p.at===now)sfx('paso',piso)},170)
  }
 }
 // Caer por un agujero: la ficha anda hasta él, se encoge y aparece en el sitio nuevo.
 sink(t,p,now){
  const to={x:t.x,y:t.y};this.slide({...t,...t.from},p,now);p.sink={...to,t0:now,ms:1100,cut:.5}
  if(t.mine&&this.immersive&&!this.dm&&cine.fall(t.from,to,()=>this.land(p)))p.sink.ms=2900
  else{sfx('magia');if(t.mine)$('notice').textContent='Caíste en un agujero y apareciste en otra parte del nivel.'}
 }
 land(p){const s=p.sink;if(!s||s.down)return;s.down=true;Object.assign(p,{fx:s.x,fy:s.y,tx:s.x,ty:s.y,at:0});this.snap=true;s.t0=performance.now()-s.ms*s.cut}
 // Tamaño de la ficha mientras cae (1 = normal, 0 = dentro del agujero).
 sunk(p,now){
  const s=p?.sink;if(!s)return 1
  const k=(now-s.t0)/s.ms;if(k>=s.cut&&!s.down)this.land(p)
  if(k>=.74){p.sink=null;return 1}
  return k<.14?1:k<.36?1-ease((k-.14)/.22):k<.6?0:ease((k-.6)/.14)
 }
 at(p,now){const k=p.at?Math.min(1,(now-p.at)/(p.dur||350)):1;return{x:lerp(p.fx,p.tx,p.dur&&p.dur<200?k:ease(k)),y:lerp(p.fy,p.ty,p.dur&&p.dur<200?k:ease(k))}}
 cellAt(e){const p=this.point(e),c=this.cell,x=Math.floor((p.x+this.cam.x)/c),y=Math.floor((p.y+this.cam.y)/c);return this.data&&x>=0&&y>=0&&x<this.data.cols&&y<this.data.rows?{x,y}:null}
 // Quien estorba el paso de «t»: cualquiera menos quien lo acompaña, que se aparta.
 inWay(x,y,t){const k=this.tokenAt({x,y});return !!k&&k.id!==t?.id&&!(t?.seat&&k.sigue===t.seat)}
 // En pelea un caído no ocupa su casilla: tocarla es tocar el suelo o a quien esté encima.
 tokenAt(cell){return cell&&this.data.tokens.find(t=>Math.max(Math.abs(t.x-cell.x),Math.abs(t.y-cell.y))<=(t.radio||0)&&!(this.immersive&&arena.caido(t)))}
 open(x,y){return this.data.fog[y*this.data.cols+x]==='1'}
 // Alguna de las cuatro vecinas está explorada (sin crear arreglos por casilla en cada cuadro).
 abiertaJunto(x,y){const v=(a,b)=>this.inside(a,b)&&this.open(a,b);return v(x+1,y)||v(x-1,y)||v(x,y+1)||v(x,y-1)}
 chr(layer,x,y){return (this.data[layer]||'')[y*this.data.cols+x]||'.'}
 walkable(x,y){const t=this.chr('tiles',x,y),p=this.chr('props',x,y);if(t==='?')return false;return (this.walkT?.[t]?.walk??true)&&(this.walkP?.[p]?.walk??true)}
 inside(x,y){return x>=0&&y>=0&&x<this.data.cols&&y<this.data.rows}
 // Casillas a las que llega la ficha elegida en un movimiento (rodeando paredes y fichas, sin cortar esquinas).
 reachable(x,y){
  const t=this.data.tokens.find(t=>t.id===this.sel);if(!t)return false
  if(this.dm)return !this.tokenAt({x,y})
  if(!t.mine||this.data.locked)return false
  const key=[this.data.rev,t.x,t.y,this.data.tokens.length,this.data.fog.length,this.data.tiles.length].join('/')
  if(key!==this.reachKey){this.reachKey=key;this.reach=this.flood(t)}
  return this.reach.has(y*this.data.cols+x)
 }
 flood(t){
  const d=this.data,seen=new Map([[t.y*d.cols+t.x,0]]),q=[{x:t.x,y:t.y}],out=new Set()
  const free=(x,y)=>this.inside(x,y)&&this.open(x,y)&&this.walkable(x,y)&&!this.inWay(x,y,t)
  for(let i=0;i<q.length;i++){const c=q[i],n=seen.get(c.y*d.cols+c.x);if(n>=d.move)continue
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=c.x+a,y=c.y+b,k=y*d.cols+x
    if(seen.has(k)||!free(x,y))continue
    if(a&&b&&(!(this.inside(c.x+a,c.y)&&this.walkable(c.x+a,c.y))||!(this.inside(c.x,c.y+b)&&this.walkable(c.x,c.y+b))))continue
    seen.set(k,n+1);out.add(k);if(!this.walkP?.[this.chr('props',x,y)]?.hole)q.push({x,y})}}
  return out
 }
 // ---------- teclado: WASD o flechas, una casilla por paso; con la tecla pulsada anda sin parar ----------
 key(e){
  if(!this.el.isConnected||!this.data||world.blocked()||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.target?.closest?.('input,textarea,select,[contenteditable],dialog'))return
  const k=e.key.toLowerCase()
  if(k==='r'&&this.dm&&this.mode==='modulo'){this.build.rot=(this.build.rot+1)%4;this.onBuild?.();e.preventDefault();return}
  const d=MAP_DIRS[k];if(!d)return
  e.preventDefault()
  if(e.repeat)return
  this.press(k)
 }
 // Una pausa corta al arrancar reúne las dos teclas de una diagonal en un solo paso.
 press(k){
  if(!this.walk.length)this.startAt=performance.now()+45
  if(!this.walk.includes(k))this.walk.push(k)
  this.tap=direccion(this.walk)
  this.combatTap=arena.combat
 }
 lift(k){
  if(!k){this.tap=null;this.walk=[];return}
  this.walk=this.walk.filter(x=>x!==k)
 }
 // En cada cuadro: al acabar una casilla empieza la siguiente en el mismo instante, sin pausa.
 stride(now){
  if(!this.tap&&!this.walk.length)return
  if(world.blocked()||!!this.combatTap!==!!arena.combat){this.lift();return}
  if(now<this.startAt)return
  const d=this.tap||direccion(this.walk)
  if(arena.combat){
   if(this.tap&&d.some(Boolean))this.step(...d)
   this.tap=null
   return
  }
  const t=this.walker(),p=t&&this.pos[t.id],end=p?.at?p.at+(p.dur||350):0
  if(now<end)return
  this.tap=null;if(d.some(Boolean))this.step(...d,now-end<50?end:now)
 }
 walker(){return this.data.tokens.find(t=>t.id===this.sel&&(this.dm||t.mine))||(!this.dm&&this.data.tokens.find(t=>t.mine))}
 step(dx,dy,at=0){
  if(cine.crossing||Object.values(this.pos).some(p=>p.sink&&this.data.tokens.some(t=>t.mine&&this.pos[t.id]===p)))return
  const now=performance.now(),t=this.walker()
  // Unos buenos tenis acortan cada paso.
  const prisa=1+(!this.dm&&sheets[seat]?.velocidad||0)/100
  if(!t||!at&&now-this.lastStep<140/prisa)return
  if(arena.step(dx,dy)){this.lastStep=now;return}
  if(!this.dm&&fighting(seat)){$('notice').textContent='Estás en una pelea: podrás moverte cuando termine.';return}
  if(!this.dm&&sheets[seat]?.dead){$('notice').textContent='Estás a 0 PV: abre tu ficha para la tirada de supervivencia.';return}
  const p=this.pos[t.id];if(p)p.dir=dx<0?'izquierda':dx>0?'derecha':dy<0?'arriba':'abajo'
  // El paso sale de la última casilla andada, aunque el servidor todavía no la haya confirmado.
  const from=live.ahead(t.id)||t,x=from.x+dx,y=from.y+dy
  if(!this.inside(x,y)||dx&&dy&&(!this.walkable(x,from.y)||!this.walkable(from.x,y)))return
  if(live.full||this.walkP?.[this.chr('props',from.x,from.y)]?.hole&&from!==t)return
  if(!this.walkable(x,y)||this.inWay(x,y,t)||(!this.dm&&(!this.open(x,y)||this.data.locked)))return
  this.lastStep=now;this.manualCam=0
  if(p)this.slide({...t,x,y},p,at||now,STEP_MS/prisa)
  this.onAction({op:'move',walk:true,token:t.id,x,y})
 }
 // ---------- ratón ----------
 down(e){
  const cell=this.cellAt(e);if(!cell||!this.data)return
  const tok=this.tokenAt(cell),d=this.data
  if(this.immersive&&world.touch(cell,tok))return
  if(this.dm&&(this.mode==='revelar'||this.mode==='ocultar')){this.paint=new Set([cell.y*d.cols+cell.x]);this.canvas.setPointerCapture?.(e.pointerId);return}
  if(this.dm&&this.mode==='agujero'){this.onAction({op:'agujero',x:cell.x,y:cell.y});return}
  if(this.dm&&this.mode==='pincel'&&e.altKey){
   this.build.k=this.chr(this.build.layer,cell.x,cell.y);this.onBuild?.();return
  }
  if(this.dm&&this.mode==='pincel'){this.drag={kind:'pincel',cells:new Map()};this.brushAt(cell);this.canvas.setPointerCapture?.(e.pointerId);return}
  if(this.dm&&['rect','cuarto','copiar'].includes(this.mode)){this.drag={kind:this.mode,a:cell,b:cell};this.canvas.setPointerCapture?.(e.pointerId);return}
  if(this.dm&&this.mode==='modulo'){this.stamp(cell);return}
  if(this.dm&&this.mode==='rotulo'){this.onLabel?.(cell,(d.labels||[]).find(l=>l.x===cell.x&&l.y===cell.y));return}
  if(this.dm&&this.mode==='enemigo'){if(!tok)this.onAction({op:'add',tokenKind:'enemy',x:cell.x,y:cell.y});return}
  if(this.dm&&this.mode==='npc'){if(!tok)this.onAction({op:'add',tokenKind:'npc',x:cell.x,y:cell.y});return}
  if(this.dm&&this.mode==='objeto'){if(!tok)this.onAction({op:'add',tokenKind:'object',x:cell.x,y:cell.y});return}
  if(this.dm&&this.mode==='contenedor'){if(!tok)this.onAction({op:'add',tokenKind:'container',x:cell.x,y:cell.y});return}
  if(!this.dm&&tok?.container){this.onContainer?.(tok);return}
  if(this.dm&&this.mode==='borrar'){if(tok&&tok.kind!=='player')this.onAction({op:'remove',token:tok.id});return}
  if(this.dm&&this.mode==='esconder'){if(tok&&tok.kind!=='player')this.onAction({op:'hide',token:tok.id,hidden:!tok.hidden});return}
  if(tok&&(this.dm||tok.mine)){this.sel=tok.id;if(!this.roams())this.manualCam=0;else this.manualCam=Infinity;this.onSelect?.(tok);return}
  if(this.sel&&this.reachable(cell.x,cell.y)){const t=this.data.tokens.find(t=>t.id===this.sel);this.onAction({op:'move',token:t.id,x:cell.x,y:cell.y})}
 }
 move(e){
  const cell=this.cellAt(e);this.hover=cell
  if(this.paint&&cell)this.paint.add(cell.y*this.data.cols+cell.x)
  if(this.drag&&cell){if(this.drag.kind==='pincel')this.brushAt(cell);else this.drag.b=cell}
 }
 up(){
  if(this.paint){const cells=[...this.paint];this.paint=null;this.onAction({op:'fog',cells,reveal:this.mode==='revelar'});return}
  const g=this.drag;if(!g)return;this.drag=null
  if(g.kind==='pincel'){if(g.cells.size)this.sendEdits({[this.build.layer]:[...g.cells.values()]});return}
  const x0=Math.min(g.a.x,g.b.x),x1=Math.max(g.a.x,g.b.x),y0=Math.min(g.a.y,g.b.y),y1=Math.max(g.a.y,g.b.y),cols=this.data.cols
  if(g.kind==='copiar'){
   const w=x1-x0+1,h=y1-y0+1;let tiles='',props=''
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){tiles+=this.chr('tiles',x,y);props+=this.chr('props',x,y)}
   this.onCopy?.({w,h,tiles,props});return
  }
  const tiles=[],props=[]
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const i=y*cols+x
   if(g.kind==='cuarto'){const edge=x===x0||x===x1||y===y0||y===y1;tiles.push([i,edge?this.build.wall:this.build.floor]);props.push([i,'.'])}
   else (this.build.layer==='tiles'?tiles:props).push([i,this.build.k])
  }
  this.sendEdits({tiles:tiles.length?tiles:undefined,props:props.length?props:undefined})
 }
 // Interpolar el trazo evita huecos cuando el puntero salta entre dos cuadros.
 brushAt(cell){
  const g=this.drag,a=g.last||cell,dx=cell.x-a.x,dy=cell.y-a.y,n=Math.max(1,Math.abs(dx),Math.abs(dy))
  const r=this.build.radius||0
  for(let i=0;i<=n;i++){
   const cx=a.x+Math.round(dx*i/n),cy=a.y+Math.round(dy*i/n)
   for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)if(this.inside(x,y)){
    const j=y*this.data.cols+x
    g.cells.set(j,[j,this.build.k])
   }
  }
  g.last=cell
 }
 moduleCells(){const m=this.modules?.[this.build.module];if(!m)return null;let c=moduleCells(m,this.build.floor,this.build.wall);for(let r=0;r<this.build.rot;r++)c=rotateCells(c);return c}
 stamp(cell){
  const c=this.moduleCells();if(!c)return
  const cols=this.data.cols,tiles=[],props=[]
  for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++){const X=cell.x+x,Y=cell.y+y,j=y*c.w+x;if(!this.inside(X,Y)||c.tiles[j]===' ')continue;tiles.push([Y*cols+X,c.tiles[j]]);props.push([Y*cols+X,c.props[j]])}
  if(tiles.length)this.sendEdits({tiles,props})
 }
 // Se ve al instante. Lo que aún no se ha guardado se vuelve a pintar encima de cada respuesta del servidor,
 // y se envía de una vez en cuanto termina lo anterior: pintar deprisa no pierde ni hace parpadear casillas.
 sendEdits(edits){
  this.edits.push({place:this.data.place,...edits});this.applyEdits(this.data);this.flushEdits()
 }
 applyEdits(d){
  this.edits=this.edits.filter(e=>e.place===d.place);if(!this.edits.length)return
  d.base||={tiles:d.tiles,props:d.props} // si el servidor rechaza el cambio, la siguiente respuesta parte de aquí
  for(const layer of ['tiles','props']){const lists=this.edits.map(e=>e[layer]).filter(Boolean);if(!lists.length)continue;const all=new Map(lists.flat());d[layer]=splice(d[layer]||'.'.repeat(d.cols*d.rows),[...all].sort((a,b)=>a[0]-b[0]))}
 }
 async flushEdits(){
  if(this.saving)return;this.saving=true
  try{while(this.edits.length){
   while(busy)await new Promise(r=>setTimeout(r,30))
   const sent=[...this.edits],join=l=>{const m=new Map(sent.flatMap(e=>e[l]||[]));return m.size?[...m]:undefined}
   if(!sent.length)break
   this.edits=[] // la respuesta ya los trae; si no, vuelve lo que hay guardado
   await this.onAction({op:'paint',place:sent[0].place,tiles:join('tiles'),props:join('props')})
  }}finally{this.saving=false}
 }
 // Qué casillas forman piezas grandes (se recalcula solo cuando cambia el plano).
 bigBlocks(){
  const d=this.data,props=d.props||'';if(this._bigSrc===props&&this._bigCols===d.cols)return this._big
  const out=new Map(),P=(x,y)=>this.inside(x,y)?props[y*d.cols+x]:''
  for(const{0:k,index:n}of props.matchAll(BIG_RE)){
   const x=n%d.cols,y=Math.floor(n/d.cols),B=BIG_PROPS[k];if(out.has(n))continue
   let ok=true;for(let j=0;j<B.h&&ok;j++)for(let i=0;i<B.w;i++)if(P(x+i,y+j)!==k||out.has((y+j)*d.cols+x+i)){ok=false;break}
   if(!ok)continue
   for(let j=0;j<B.h;j++)for(let i=0;i<B.w;i++)out.set((y+j)*d.cols+x+i,{anchor:!i&&!j})
  }
  this._bigSrc=props;this._bigCols=d.cols;return this._big=out
 }
 // Lo que hay en un rectángulo del plano, en un texto: si no cambia, lo dibujado sigue valiendo.
 region(x0,y0,x1,y1){
  const d=this.data,a=Math.max(0,x0),b=Math.min(d.cols,x1+1),out=[]
  for(const l of ['tiles','props'])if(d[l])for(let y=Math.max(0,y0);y<=Math.min(d.rows-1,y1);y++)out.push(d[l].slice(y*d.cols+a,y*d.cols+b))
  return out.join('/')
 }
 // Incluye un borde (paredes, sombras y luces vecinas) y cómo quedan armadas las piezas grandes.
 // Cerca del jugador una revelación pequeña no debe subir 16 × 16 baldosas a la GPU.
 get chunkSize(){return this.immersive&&!this.dm&&this.cell>=32?8:16}
 chunkSig(cx,cy){
  const CH=this.chunkSize,d=this.data
  // Las luces del jugador son dinámicas. El suelo solo depende de sus vecinos
  // inmediatos, salvo los objetos grandes que pueden ocupar hasta 3 × 3.
  const pad=this.immersive&&!this.dm?1:3
  let x0=cx*CH-pad,y0=cy*CH-pad,x1=cx*CH+CH+pad-1,y1=cy*CH+CH+pad-1,sig=this.region(x0,y0,x1,y1)
  if(sig.search(BIG_RE)<0)return sig
  if(pad===1){x0--;y0--;x1++;y1++;sig=this.region(x0,y0,x1,y1)}
  const big=this.bigBlocks();let s=sig+'#'
  for(let y=Math.max(0,y0);y<=Math.min(d.rows-1,y1);y++)for(let x=Math.max(0,x0);x<=Math.min(d.cols-1,x1);x++){const b=big.get(y*d.cols+x);if(b)s+=b.anchor?'A':'b'}
  return s
 }
 // ---------- caché del dibujo ----------
 // El suelo, las paredes, los objetos y sus luces se dibujan una vez en trozos de 8 × 8 o 16 × 16 casillas y se reutilizan
 // hasta que cambia el plano o el zoom. Cada casilla del trozo mide como mucho 48 píxeles (la resolución del arte).
 chunk(cx,cy,s){
  const d=this.data,CH=this.chunkSize,want=Math.round(s*(this.dpr||1)),cs=want<16?[4,6,8,12,16].find(n=>n>=want):Math.min(48,want)
  const key=CH+'|'+cs+'|'+d.place+'|'+d.cols+'x'+d.rows+(this.dm?'d':'j')
  if(this._chunkKey!==key){this._chunks=new Map();this._chunkKey=key}
  const id=cx+','+cy;let ch=this._chunks.get(id)
  const reuse=ch
  // Al cambiar el plano solo se repinta el trozo en el que cambió algo.
  if(ch&&(ch.tiles!==d.tiles||ch.props!==d.props)){if(ch.sig===this.chunkSig(cx,cy)){ch.tiles=d.tiles;ch.props=d.props}else ch=null}
  if(ch){this._chunks.delete(id);this._chunks.set(id,ch);return ch} // lo más reciente queda al final
  const w=Math.min(CH,d.cols-cx*CH),h=Math.min(CH,d.rows-cy*CH)
  // Al explorar se actualiza el lienzo existente y Phaser conserva la textura.
  ch=reuse||document.createElement('canvas')
  if(!reuse){ch.width=w*cs;ch.height=h*cs}
  const g=ch.getContext('2d',{willReadFrequently:true});g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,ch.width,ch.height)
  g.save();g.translate(-cx*CH*cs,-cy*CH*cs)
  this.drawLayers(g,cs,cx*CH,cy*CH,cx*CH+w-1,cy*CH+h-1,0,{static:true})
  g.restore();ch.version=(ch.version||0)+1
  Object.assign(ch,{cells:[w,h],tiles:d.tiles,props:d.props,sig:this.chunkSig(cx,cy)});this._chunks.delete(id);this._chunks.set(id,ch)
  while(this._chunks.size>(this._chunkMax||24))this._chunks.delete(this._chunks.keys().next().value)
  return ch
 }
 drawCached(c,s,x0,y0,x1,y1){
  const CH=this.chunkSize,X0=Math.floor(x0/CH),X1=Math.floor(x1/CH),Y0=Math.floor(y0/CH),Y1=Math.floor(y1/CH),n=(X1-X0+1)*(Y1-Y0+1),d=this.data;c.save();c.imageSmoothingEnabled=s*(this.dpr||1)<16
  // De lejos caben cientos de trozos: se juntan en una sola imagen del nivel, que se completa en varios cuadros
  // y solo repinta los trozos en los que cambió algo.
  if(n>48){
   this._chunkMax=24
   // Tope de 4096 px por lado: Safari no crea lienzos mayores y en escritorio evita cientos de MB por un zoom.
   const tope=[4,6,8,12,16].filter(k=>Math.max(d.cols,d.rows)*k<=4096).pop()||4
   const cs=Math.min(tope,[4,6,8,12,16].find(k=>k>=Math.round(s*(this.dpr||1)))||16),key=CH+'|'+cs+'|'+d.place+'|'+d.cols+'x'+d.rows+(this.dm?'d':'j')
   let o=this._ov;if(o?.key!==key){const cv=document.createElement('canvas');cv.width=d.cols*cs;cv.height=d.rows*cs;o=this._ov={key,cv,g:cv.getContext('2d'),cs,done:new Map()};o.g.fillStyle='#2a2519';o.g.fillRect(0,0,cv.width,cv.height)}
   const stop=performance.now()+10
   for(let cy=Y0;cy<=Y1;cy++)for(let cx=X0;cx<=X1;cx++){
    const id=cx+','+cy,had=o.done.get(id);if(had&&had.tiles===d.tiles&&had.props===d.props)continue
    if(performance.now()>stop)continue
    const sig=this.chunkSig(cx,cy);if(had?.sig===sig){had.tiles=d.tiles;had.props=d.props;continue}
    const ch=this.chunk(cx,cy,s),w=ch.cells[0]*cs,h=ch.cells[1]*cs;o.g.clearRect(cx*CH*cs,cy*CH*cs,w,h);o.g.drawImage(ch,cx*CH*cs,cy*CH*cs,w,h)
    o.done.set(id,{sig,tiles:d.tiles,props:d.props})
   }
   const a=X0*CH,b=Y0*CH,w=Math.min(d.cols,(X1+1)*CH)-a,h=Math.min(d.rows,(Y1+1)*CH)-b
   c.drawImage(o.cv,a*cs,b*cs,w*cs,h*cs,a*s,b*s,w*s,h*s);c.restore();return
  }
  this._chunkMax=Math.max(24,n+12)
  for(let cy=Y0;cy<=Y1;cy++)for(let cx=X0;cx<=X1;cx++){const ch=this.chunk(cx,cy,s);c.drawImage(ch,cx*CH*s,cy*CH*s,ch.cells[0]*s,ch.cells[1]*s)}
  c.restore()
 }

 // Niebla: un píxel por casilla, estirado con suavizado; así el borde sale difuminado sin coste por cuadro.
 fogImg(){
  const d=this.data,key=(this.dm?'d':'p')+d.cols+'x'+d.rows,old=this._fogSrc
  if(this._fogKey===key&&old===d.fog)return this._fog
  const fresh=this._fogKey!==key||!old,c=this._fog||document.createElement('canvas'),g=c.getContext('2d')
  if(fresh){c.width=d.cols;c.height=d.rows;this._fogImg=g.createImageData(d.cols,d.rows)}
  // Solo se rehacen las filas que cambiaron: en un nivel enorme, cada paso revela unas pocas.
  const img=this._fogImg,a=img.data,W=d.cols
  let first=d.rows,last=-1
  for(let y=0;y<d.rows;y++){
   if(!fresh&&old.slice(y*W,y*W+W)===d.fog.slice(y*W,y*W+W))continue
   for(let i=y*W;i<y*W+W;i++){const o=i*4;if(d.fog[i]==='1')a[o+3]=0;else{a[o]=7;a[o+1]=6;a[o+2]=11;a[o+3]=this.dm?140:255}}
   first=Math.min(first,y);last=y
  }
  if(last>=first)g.putImageData(img,0,0,0,first,W,last-first+1)
  this._fogKey=key;this._fogSrc=d.fog;return this._fog=c
 }

 // ---------- dibujo ----------
 // static: para el caché por trozos (sin animaciones ni parpadeo; las luces de las casillas vecinas se incluyen).
 // anim: solo lo animado (espíritus y drones), encima del caché.
 drawLayers(c,s,x0,y0,x1,y1,now,{static:still=false,anim=false}={}){
  const d=this.data;if(!d.tiles&&!d.props)return
  if(anim){
   if(s<10)return // de tan lejos no se aprecia
   c.imageSmoothingEnabled=false
   if(d.tiles&&s>=24)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=this.chr('tiles',x,y);if(k==='h'||k==='p')suelo.water(c,k,x,y,s,now)}
   this.drawDoors(c,s,x0,y0,x1,y1,now)
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=this.chr('props',x,y);if(k!=='e'&&k!=='d')continue
    const h=cellHash(x,y),sp=k==='d'?1400:2600,ox=Math.sin(now/sp+h)*s*(k==='d'?.6:.35),oy=Math.cos(now/(sp*.7)+h)*s*.15-(k==='d'?s*.25:0);c.save();c.globalAlpha=k==='e'?.7+.3*Math.sin(now/400+x):1;c.drawImage(propImg(k),Math.floor(x*s+ox),Math.floor(y*s+oy),Math.ceil(s),Math.ceil(s));c.restore()}
   return
  }
  c.imageSmoothingEnabled=false
  const wall=(x,y)=>this.inside(x,y)&&this.walkT?.[this.chr('tiles',x,y)]?.wall
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const k=this.chr('tiles',x,y);if(k==='.'||k==='?')continue
   if(this.walkT?.[k]?.wall&&WALL[k]){
    if(s<8&&k==='w'){c.fillStyle='#493634';c.fillRect(x*s,y*s,s,s);continue}
    // Pared: cara visible si debajo hay suelo; filos claros donde termina.
    const mask=(wall(x,y-1)?0:1)|(wall(x+1,y)?0:2)|(wall(x,y+1)?0:4)|(wall(x-1,y)?0:8)
    c.drawImage(wallImg(k,x,y,mask,!wall(x,y+1)),Math.floor(x*s),Math.floor(y*s),Math.ceil(s)+1,Math.ceil(s)+1)
    continue
   }
   c.drawImage(tileImg(k==='j'&&this.immersive&&!this.dm&&s>=8?'a':k,x,y),Math.floor(x*s),Math.floor(y*s),Math.ceil(s)+1,Math.ceil(s)+1)
   if(s>=10)suelo.detail(this,c,k,x,y,s)
   if(s<8)continue
   // Sombra que proyecta la pared de arriba sobre el suelo.
   if(wall(x,y-1)){const g=c.createLinearGradient(0,y*s,0,(y+.4)*s);g.addColorStop(0,'rgba(0,0,0,.38)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x*s,y*s,s,s*.4)}
   if(wall(x-1,y)){const g=c.createLinearGradient(x*s,0,(x+.18)*s,0);g.addColorStop(0,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x*s,y*s,s*.18,s)}
  }
  // Piezas grandes: un bloque completo (pabellón 3 × 3, auto o furgoneta 2 × 1) se dibuja como una sola imagen.
  const blocks=this.bigBlocks()
  for(let y=Math.max(0,y0-2);y<=y1;y++)for(let x=Math.max(0,x0-2);x<=x1;x++){const k=this.chr('props',x,y);if(k==='.'||k==='?'||(k==='L'&&!this.dm))continue // Solo el DM ve el marcador del techo.
   const b=blocks.get(y*d.cols+x)
   if(b){if(b.anchor)c.drawImage(BIG_PROPS[k].img(),Math.floor(x*s),Math.floor(y*s),Math.ceil(BIG_PROPS[k].w*s),Math.ceil(BIG_PROPS[k].h*s));continue}
   if(x<x0||y<y0)continue
   // Espíritus que flotan y drones que patrullan alrededor de su casilla; carpas de varios colores.
   if(k==='e'||k==='d'){if(!still)this.drawLayers(c,s,x,y,x,y,now,{anim:true});continue}
   if(k==='7'){c.drawImage(tentImg(cellHash(x,y)%4),Math.floor(x*s),Math.floor(y*s),Math.ceil(s),Math.ceil(s));continue}
   const img=k==='6'?agujeroImg(this,x,y):propImg(k)
   c.drawImage(img,Math.floor(x*s),Math.floor(y*s),Math.ceil(s),Math.ceil(s))}
  // Luces: lámparas, letreros y salidas iluminan alrededor (las fluorescentes parpadean de vez en cuando).
  // En el mundo del jugador las pone public/light.js, con las paredes tapándolas.
  if(this.immersive&&!this.dm)return
  c.save();c.globalCompositeOperation='lighter'
  const m=still?3:0
  for(let y=Math.max(0,y0-m);y<=Math.min(d.rows-1,y1+m);y++)for(let x=Math.max(0,x0-m);x<=Math.min(d.cols-1,x1+m);x++){
   const pk=this.chr('props',x,y),tk=this.chr('tiles',x,y),col=this.walkP?.[pk]?.light||this.walkT?.[tk]?.light;if(!col)continue
   const flick=!still&&pk==='L'&&Math.sin(now/90+cellHash(x,y))>.985?.25:1,g=c.createRadialGradient((x+.5)*s,(y+.5)*s,0,(x+.5)*s,(y+.5)*s,s*2.6)
   g.addColorStop(0,col+'33');g.addColorStop(1,col+'00');c.globalAlpha=flick;c.fillStyle=g;c.fillRect((x-3)*s,(y-3)*s,s*6,s*6)
  }
  c.restore()
 }
 // Puertas: la hoja se abre cuando hay alguien al lado. Las de otro nivel solo se abren si tienen paso.
 drawDoors(c,s,x0,y0,x1,y1,now){
  const d=this.data,D=this._doors||(this._doors=new Map()),dt=Math.min(60,now-(this._doorsAt||now));this._doorsAt=now
  if(this._doorsPlace!==d.place){D.clear();this._doorsPlace=d.place}
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const inner=this.chr('tiles',x,y)==='d',gate=this.chr('props',x,y)==='J';if(!inner&&!gate)continue
   const i=y*d.cols+x,free=inner||(d.doors||[]).some(o=>o.x===x&&o.y===y&&(!this.dm||o.to&&!o.locked))
   const near=free&&d.tokens.some(t=>{if(t.kind==='object')return false;const p=this.pos[t.id],q=p?this.at(p,now):t;return Math.max(Math.abs(q.x-x),Math.abs(q.y-y))<1.3})
   const was=D.get(i)??+near,k=Math.max(0,Math.min(1,was+(near?1:-1)*dt/260));D.set(i,k)
   if(near&&!was&&dt&&!this.dm)sfx('puerta')
   if(inner)doorLeaf(c,'d',x*s,y*s,s,ease(k),this.vano(x,y));else if(gate)doorLeaf(c,'J',x*s,y*s,s,ease(k))
  }
 }
 // Hacia dónde mira una puerta interior, según las paredes que la sostienen, y qué piso se ve al abrirla.
 vano(x,y){
  const firme=(a,b)=>{const k=this.chr('tiles',a,b);return k==='d'||!!this.walkT?.[k]?.wall}
  const eje=!(firme(x-1,y)&&firme(x+1,y))&&firme(x,y-1)&&firme(x,y+1)?'v':'h'
  const lados=eje==='v'?[[1,0],[-1,0]]:[[0,1],[0,-1]]
  const [a,b]=lados.map(([i,j])=>[x+i,y+j]).find(([i,j])=>this.inside(i,j)&&this.open(i,j)&&!firme(i,j)&&this.walkable(i,j))||[]
  const k=a===undefined?'a':this.chr('tiles',a,b)
  const igual=(i,j)=>this.chr('tiles',x+i,y+j)==='d',otra=eje==='v'?igual(0,-1)&&!igual(0,1):igual(-1,0)&&!igual(1,0)
  return{eje,otra,piso:tileImg(k==='j'?'a':k,x,y)}
 }
 drawGhost(c,s){
  const h=this.hover;if(!h||!this.dm)return
  c.save();c.globalAlpha=.55
  if(this.mode==='agujero')c.drawImage(propImg('6'),h.x*s,h.y*s,s,s)
  if(this.mode==='pincel'){
   const r=this.build.radius||0
   c.strokeStyle='#fff3ac';c.lineWidth=2;c.strokeRect((h.x-r)*s,(h.y-r)*s,(2*r+1)*s,(2*r+1)*s)
   c.fillStyle='#ffcf6355'
   if(this.drag?.cells)for(const i of this.drag.cells.keys())c.fillRect((i%this.data.cols)*s,Math.floor(i/this.data.cols)*s,s,s)
   const k=this.build.k;if(this.build.layer==='tiles'&&k!=='.')c.drawImage(tileImg(k,h.x,h.y),h.x*s,h.y*s,s,s);else if(k!=='.')c.drawImage(propImg(k),h.x*s,h.y*s,s,s)}
  if(this.mode==='modulo'){const m=this.moduleCells();if(m)for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const j=y*m.w+x,X=h.x+x,Y=h.y+y;if(!this.inside(X,Y)||m.tiles[j]===' ')continue;if(m.tiles[j]!=='.')c.drawImage(tileImg(m.tiles[j],X,Y),X*s,Y*s,s,s);if(m.props[j]!=='.')c.drawImage(propImg(m.props[j]),X*s,Y*s,s,s)}
   c.globalAlpha=1;c.strokeStyle='#f3cf64';c.lineWidth=2;if(m)c.strokeRect(h.x*s,h.y*s,m.w*s,m.h*s)}
  c.restore()
  const g=this.drag;if(g&&g.a){const x0=Math.min(g.a.x,g.b.x),y0=Math.min(g.a.y,g.b.y),w=Math.abs(g.a.x-g.b.x)+1,hh=Math.abs(g.a.y-g.b.y)+1;c.save();c.setLineDash([6,4]);c.lineWidth=2;c.strokeStyle=g.kind==='copiar'?'#62a8e6':'#f3cf64';c.fillStyle=g.kind==='copiar'?'rgba(98,168,230,.15)':'rgba(243,207,100,.15)';c.fillRect(x0*s,y0*s,w*s,hh*s);c.strokeRect(x0*s,y0*s,w*s,hh*s);c.restore();this.text(w+' × '+hh,(x0+w/2)*s,y0*s-10,{size:12,color:'#fff3cf'})}
 }
 // terrain y actors son opcionales (public/phaser-terrain.js y public/phaser-characters.js). Sin ellos todo se pinta aquí.
 // Orden fijo: terreno, efectos y niebla, fichas, nombres y ambiente.
 draw(now,terrain=null,actors=null){
  const c=this.ctx,d=this.data;c.clearRect(0,0,this.w,this.h)
  if(!d)return
  this.overview=this.immersive&&world.bossView(this)
  this.stride(now)
  const s=this.cell
  this.follow(now)
  const still=this.cam,j=this.immersive&&cine.offset()
  if(j&&(j.x||j.y))this.cam={x:still.x+j.x*s,y:still.y+j.y*s} // la sacudida no mueve la cámara guardada
  if(actors)this.paintOn(actors.under(this),g=>this.drawGround(g,s,now,terrain))
  else this.drawGround(c,s,now,terrain)
  const views=this.tokenViews(s,now,actors?.dpr)
  c.save();c.translate(-Math.round(this.cam.x),-Math.round(this.cam.y))
  // Cada ficha se pinta una sola vez: en la capa de personajes o en este lienzo.
  if(actors)actors.render(views)
  else for(const v of views)for(const{paint,fit}of v.pieces){if(!fit)paint(c);else{c.save();c.translate(fit.x,fit.y);c.scale(fit.q,fit.q);c.translate(-fit.x,-fit.y);paint(c);c.restore()}}
  for(const{label,pieces}of views)if(label&&pieces.length)this.text(...label)
  if(this.immersive)arena.over(this,c,s,now)
  this.drawGhost(c,s)
  c.restore()
  if(this.immersive){world.air(this,c,now);arena.destinos(this,c,s)}
  this.cam=still
  if(!this.immersive&&d.locked&&!this.dm)this.text('Mapa bloqueado por el DM',this.w/2,18,{size:14,color:'#f0a35e',weight:'bold'})
 }
 // Los métodos de dibujo usan this.ctx: se cambia solo mientras dura fn.
 paintOn(c,fn){const own=this.ctx;this.ctx=c;try{fn(c)}finally{this.ctx=own}}
 // Sin círculo de luz: en pelea y dentro de la Alianza. La vista limitada es solo para explorar.
 vistaTotal(){return !!this.immersive&&!!(arena.combat||this.data?.total)}
 lightingOnly(){
  return this.immersive&&!this.dm&&this.data.vision&&this.data.sight&&!this.bg&&!arena.combat&&!cine.view()&&this.data.tokens.some(t=>t.mine)
 }
 drawGround(c,s,now,terrain){
  const d=this.data,img=loadImg(this.bg),W=this.worldW(),H=this.worldH()
  if(!terrain){c.fillStyle='#16140f';c.fillRect(0,0,this.w,this.h)}
  c.save();c.translate(-Math.round(this.cam.x),-Math.round(this.cam.y))
  const x0=Math.max(0,Math.floor(this.cam.x/s)),y0=Math.max(0,Math.floor(this.cam.y/s)),x1=Math.min(d.cols-1,Math.ceil((this.cam.x+this.w)/s)),y1=Math.min(d.rows-1,Math.ceil((this.cam.y+this.h)/s))
  // Contrato del terreno. La capa superior siempre conserva la niebla y las fichas.
  if(terrain)terrain({s,img,W,H,x0,y0,x1,y1})
  else {
    if(this.immersive){c.fillStyle='#090911';c.fillRect(this.cam.x,this.cam.y,this.w,this.h)}
    if(img){c.save();c.beginPath();c.rect(0,0,W,H);c.clip();this.cover(img,0,0,W,H);c.restore()}
    if(d.tiles||d.props)this.drawCached(c,s,x0,y0,x1,y1)
  }
  if(d.tiles||d.props)this.drawLayers(c,s,x0,y0,x1,y1,now,{anim:true})
  if(this.immersive)world.light(this,c,s,now)
  // Rótulos de zona: solo para quien dirige. Al jugador le quitan inmersión (Patrick, 22/12/2026).
  if(this.dm)for(const l of d.labels||[]){if(this.immersive&&s<16||l.x<x0-8||l.x>x1+8||l.y<y0-1||l.y>y1+1)continue;c.save();c.font='bold '+Math.round(Math.max(10,Math.min(15,s*.34)))+'px Arial,sans-serif';const tw=c.measureText(l.text).width+12,cx=(l.x+.5)*s,cy=(l.y+.5)*s;c.fillStyle='rgba(15,28,59,.78)';c.fillRect(cx-tw/2,cy-s*.28,tw,s*.56);c.strokeStyle='#d4af37';c.lineWidth=1;c.strokeRect(cx-tw/2+.5,cy-s*.28+.5,tw-1,s*.56-1);c.restore();this.text(l.text,cx,cy+1,{size:Math.round(Math.max(10,Math.min(15,s*.34))),color:'#f3dd86',weight:'bold',stroke:false})}
  // cuadrícula
  if(!this.immersive||this.dm){
  c.strokeStyle=d.tiles?'rgba(255,240,200,.07)':'rgba(255,240,200,.14)';c.lineWidth=1;c.beginPath()
  if(s>=7){const l=x0*s,r=Math.min(W,(x1+1)*s),t=y0*s,b=Math.min(H,(y1+1)*s)
  for(let x=Math.max(1,x0);x<=x1;x++){c.moveTo(x*s+.5,t);c.lineTo(x*s+.5,b)}
  for(let y=Math.max(1,y0);y<=y1;y++){c.moveTo(l,y*s+.5);c.lineTo(r,y*s+.5)}}
  c.stroke()
  }
  // casillas alcanzables
  const sel=d.tokens.find(t=>t.id===this.sel)
  if(sel&&!this.dm&&sel.mine&&!this.immersive){c.fillStyle='rgba(243,207,100,.16)';for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(this.reachable(x,y))c.fillRect(x*s+1,y*s+1,s-2,s-2)}
  // La exploración usa la luz continua. Conservar la máscara para el editor,
  // los fondos de imagen, el combate y los niveles con revelado manual.
  if(!this.lightingOnly()){
   c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
   if(!this.dm){c.fillStyle='#07060b';c.fillRect(-s,-s,W+2*s,s);c.fillRect(-s,H,W+2*s,s);c.fillRect(-s,0,s,H);c.fillRect(W,0,s,H)}
   // Solo la parte que se ve, con dos casillas de margen para que el borde difuminado no cambie.
   const fx=Math.max(0,x0-2),fy=Math.max(0,y0-2),fw=Math.min(d.cols,x1+3)-fx,fh=Math.min(d.rows,y1+3)-fy
   if(fw>0&&fh>0)c.drawImage(this.fogImg(),fx,fy,fw,fh,fx*s,fy*s,fw*s,fh*s)
   // Las casillas ocultas quedan del todo tapadas para el jugador (el suavizado solo afecta al borde).
   if(!this.dm){c.fillStyle='#07060b';for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(!this.open(x,y)&&!this.abiertaJunto(x,y))c.fillRect(x*s,y*s,s+.6,s+.6)}
   c.restore()
  }
  if(this.immersive)arena.ground(this,c,s,now)
  if(this.hand?.moved&&this.hand.token&&this.hover){const t=this.hand.token,ok=!this.tokenAt(this.hover);c.save();c.strokeStyle=ok?'#f3cf64':'#e05656';c.lineWidth=3;c.setLineDash([6,5]);c.beginPath();c.moveTo((t.x+.5)*s,(t.y+.5)*s);c.lineTo((this.hover.x+.5)*s,(this.hover.y+.5)*s);c.stroke();c.restore()}
  if(this.paint)for(const i of this.paint){const x=i%d.cols,y=Math.floor(i/d.cols);c.fillStyle=this.mode==='revelar'?'rgba(120,220,160,.35)':'rgba(10,8,14,.8)';c.fillRect(x*s,y*s,s,s)}
  if(this.hover&&this.dm&&!['pincel','modulo'].includes(this.mode)){c.strokeStyle='rgba(243,207,100,.7)';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
  else if(this.hover&&sel&&!this.dm&&this.reachable(this.hover.x,this.hover.y)){c.strokeStyle='#f3cf64';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
  c.restore()
 }
 // Fichas de atrás hacia delante, con lo necesario para pintarlas en cualquier motor. Cada personaje ocupa una casilla.
 // Una pieza tiene su caja en píxeles CSS del mundo, la densidad de su textura, paint(c) en coordenadas del mundo y
 // stamp(), que solo cambia cuando hay que volver a pintarla.
 tokenViews(s,now,dpr=this.dpr||1){
  const d=this.data,pulse=.5+.5*Math.sin(now/300)
  // En pelea se puede pisar a un caído: en la misma fila, los caídos van debajo.
  const abajo=t=>this.immersive&&arena.caido(t)?0:1
  return [...d.tokens].sort((a,b)=>a.y-b.y||abajo(a)-abajo(b)).map(t=>{
   const cell=s, radio=t.radio||0, size=cell*(1+2*radio)
   return this.tokenView(t,cell,size,radio,now,dpr,pulse)
  })
 }
 tokenView(t,cell,s,radio,now,dpr,pulse){
   const d=this.data
   const P=this.pos[t.id],seed=[...t.id].reduce((n,ch)=>n+ch.charCodeAt(0)*37,0)%5000
   const B=this.immersive?arena.pose(t,now):null // en pelea: gesto, desplazamiento y caída
   const p=this.at(P||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now),left=(p.x-radio+(B?.dx||0))*cell,top=(p.y-radio+(B?.dy||0))*cell,cx=left+s/2,cy=top+s/2,r=s*.42
   const ring=t.kind==='player'?(t.mine?'#ffe08a':'#d8b560'):t.kind==='enemy'?'#e05656':t.kind==='npc'?'#b48cf0':t.kind==='ally'?'#7fd6a0':'#62a8e6'
   const chosen=B?B.turn:t.id===this.sel,alpha=t.hidden?.45:B?.faded?.4:1,down=B?.anim==='caido',beat=Math.round(pulse*20),pieces=[]
   const add=(key,paint,stamp,box)=>pieces.push({key,paint,stamp,...(box||{x:left-28,y:top-28,w:s+56,h:s+56,density:dpr})})
   if(radio)add('huella',c=>{
    c.save();c.globalAlpha=alpha;c.fillStyle='#e0565626';c.fillRect(left,top,s,s)
    c.strokeStyle=ring;c.lineWidth=2;c.strokeRect(left+1,top+1,s-2,s-2);c.restore()
   },()=>[s,ring,alpha].join('|'),{x:left,y:top,w:s,h:s,density:dpr})
   const halo=glow=>add('anillo',c=>groundRing(c,cx,top+s*.9,s*.36,ring,glow),()=>ring+'|'+Math.round(glow*2))
   if(t.gacha)add('objeto',c=>world.machine(c,t,left,top,s,pulse),()=>['gacha',t.gacha,alpha,beat].join('|'))
   else if(this.immersive && t.container && s>=30)add('objeto',c=>world.container(c,t,left,top,s,pulse),()=>[t.container.key,!!t.container.opened,t.container.brokenUntil>Date.now(),alpha,beat].join('|'))
   else if(t.kind==='object'&&t.container){
    const k=t.container,broken=k.brokenUntil&&k.brokenUntil>Date.now(),col=k.opened?'#7d7a72':broken?'#b04b4b':'#d9a441'
    add('objeto',c=>{
    c.save();c.globalAlpha=alpha;c.shadowColor=col;c.shadowBlur=k.opened?0:8+6*pulse;c.fillStyle=col;c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*1.05);c.shadowBlur=0;c.fillStyle='#00000055';c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*.3);c.fillStyle='#fff3cf';c.fillRect(cx-r*.12,cy-r*.2,r*.24,r*.3);if(broken){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(cx-r*.5,cy-r*.3);c.lineTo(cx+r*.5,cy+r*.5);c.stroke()}c.restore()
    },()=>[col,!!broken,alpha,k.opened?0:beat].join('|'))
   }
   else if(t.kind==='object')add('objeto',c=>{c.save();c.globalAlpha=alpha;c.translate(cx,cy);c.rotate(Math.PI/4);c.fillStyle='#62a8e6';c.shadowColor='#62a8e6';c.shadowBlur=10;c.fillRect(-r*.55,-r*.55,r*1.1,r*1.1);c.restore()},()=>'rombo|'+alpha)
   else if(t.look&&chibiKit){
    const moving=P&&P.at&&now-P.at<(P.dur||350)+30,[FW,FH]=chibiKit.frame,[fx,fy]=chibiKit.foot,sc=s/FH
    const act=B&&B.anim!=='quieto',side=P?.dir==='izquierda'?'izquierda':'derecha'
    const nivel=!act&&P?.celebra!=null&&now-P.celebra<1750
    const idle=!B?.turn&&now-(P?.at?P.at+(P.dur||350):P?.quietSince||0)>2000
    const pose={scale:sc,anim:act?B.anim:nivel?'nivel':moving?'caminar':idle?'reposo':'quieto',dir:act?side:nivel?'abajo':P?.dir||'abajo',k:nivel?Math.min(1,(now-P.celebra)/750):B?.k||0,gray:down,t:now+seed,alpha},foot=top+s*(fy+1)/FH,flip=chibiFrame(pose.anim,pose.dir,0,pose.t).flip
    if(!down)halo(chosen?14+10*pulse:t.mine?6:0)
    // Los gestos de pelea (y la caída) se salen del cuadro: su caja es más grande, con la misma densidad exacta.
    if(act||nivel)add('cuerpo',c=>drawChibi(c,t.look,cx,foot,0,pose),()=>lookStamp(t.look,pose)+'|'+alpha,{x:Math.round(cx)-FW*1.5*sc,y:Math.round(foot)-Math.round(FH*1.3)*sc,w:FW*3*sc,h:FH*2*sc,density:1/sc})
    else
    // La textura guarda el cuadro original (48 × 48), así que no depende del zoom ni de la densidad de la pantalla.
    add('cuerpo',c=>drawChibi(c,t.look,cx,foot,0,pose),()=>lookStamp(t.look,pose)+'|'+alpha,
     {x:Math.round(cx)-(flip?FW-fx:fx)*sc,y:Math.round(foot)-(fy+1)*sc,w:FW*sc,h:FH*sc,density:1/sc})
   }
   else if(t.sprite){
    const at=now+seed,big=s*Math.max(1,t.sprite.escala||1)+4,pose={fit:true,t:at,alpha,anim:down?'caer':B?.anim||'quieto',k:B?.k||0,gray:down&&!t.sprite.anims?.caer,flip:!!B&&P?.dir==='derecha'}
    if(t.sprite.vistas){
     // Preparar las tres fases desde la primera aparición, incluso en Phaser.
     for(const hoja of Object.values(t.sprite.vistas))loadImg(hoja.url)
     pose.flip=false
     pose.rumbo=B?.rumbo??0
     pose.estado=B?.estado||'normal'
    }
    if(t.sprite.filas){
     pose.flip=false
     pose.dir=P?.dir||'abajo'
     if(pose.anim==='quieto'&&P?.dur&&now-P.at<P.dur&&!movimientoReducido()){
      pose.anim='caminar'
      pose.t=now-P.at
     }
    }
    if(!down)halo(chosen?14+10*pulse:0)
    const trote=P?.trote&&now-P.at<P.dur
    const salto=(t.danza||trote)&&!B&&!movimientoReducido()?
     Math.round(s*(t.danza?.16*Math.abs(Math.sin(at/155)):.055*Math.abs(Math.sin(Math.PI*3*(now-P.at)/P.dur)))):0
    add('cuerpo',c=>drawSprite(c,t.sprite,cx,top+s*.97-salto,s,pose),()=>spriteStamp(t.sprite,pose)+'|'+alpha,{x:cx-big/2,y:top+s*.97-big+2-salto,w:big,h:big,density:dpr})
   }
   else{
    const src=pic(t.img),glow=chosen?14+10*pulse:t.mine?6:0
    const fade=down?.5:alpha
    add('retrato',c=>this.paintOn(c,()=>this.portrait(src,cx,cy,r,ring,{alpha:fade,gray:down,dashed:t.hidden,glow:down?0:glow,label:t.name})),()=>[src,!!loadImg(src),ring,fade,down,Math.round(glow*2),t.name].join('|'))
   }
   const q=this.sunk(P,now);if(q<1){if(q<.04)pieces.length=0;for(const piece of pieces)piece.fit={q,x:cx,y:top+s*.62}}
   const hovered=this.hover&&this.tokenAt(this.hover)===t
   const named=this.immersive ? hovered || (s>=36 && t.kind==="player" && !t.mine && !d.tokens.some(o=>o!==t && o.y===t.y && Math.abs(o.x-t.x)<=1 && (o.kind==="player" || o.x===this.hover?.x))) : s>=26||chosen||hovered
   return{id:t.id,pieces,label:(named||t.enEscena)&&[t.enEscena?"▶ En escena":t.name,cx,top+s+8,{size:Math.max(10,Math.min(13,s*.26)),color:t.kind==='enemy'?'#ffb3b3':t.kind==='npc'?'#dcc8ff':t.gacha?'#ffd98a':'#fff3cf'}]}
 }
}

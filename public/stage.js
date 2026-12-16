// Motor visual en canvas (sin librerías): mapa de exploración y escena de combate animada.
const IMG={}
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
 if(img){c.save();c.beginPath();c.arc(x,y,r-2,0,Math.PI*2);c.clip();if(gray)c.filter='grayscale(1) brightness(.6)';this.cover(img,x-r,y-r,2*r,2*r);c.restore()}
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
// Cada casilla puede tener suelo o pared y un objeto de escenario (public/tiles.js). Los personajes miden una casilla.
// Con zoom la cámara sigue a tu ficha; WASD o las flechas la mueven de casilla en casilla.
const MAP_DIRS={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]}
class MapScene extends Stage{
 constructor(){
  super('mapStage');this.minWidth=320;this.data=null;this.pos={};this.mode='mover';this.sel=null;this.paint=null;this.hover=null;this.onAction=()=>{}
  this.zoom=(()=>{try{return +localStorage.getItem('ariadna-zoom')}catch{return NaN}})();this.cam={x:0,y:0};this.manualCam=0
  this.build={layer:'tiles',k:'a',floor:'a',wall:'w',module:0,rot:0};this.drag=null;this.lastStep=0;this.reachKey='';this.reach=new Set()
  const c=this.canvas
  c.addEventListener('pointerdown',e=>this.down(e));c.addEventListener('pointermove',e=>this.move(e));c.addEventListener('pointerup',e=>this.up(e));c.addEventListener('pointerleave',()=>{this.hover=null;if(this.paint||this.drag)this.up()})
  c.addEventListener('wheel',e=>{if(!this.data||this.worldW()<=this.w+1&&this.worldH()<=this.h+1)return;e.preventDefault();this.cam.x+=e.shiftKey?e.deltaY:e.deltaX;this.cam.y+=e.shiftKey?0:e.deltaY;this.manualCam=performance.now()+5000;this.clampCam()},{passive:false})
  document.addEventListener('keydown',e=>this.key(e))
 }
 // ---------- medidas y cámara ----------
 cellSize(w=this.w){if(!this.data)return 1;if(this.immersive)return world.scale(this);const fit=w/this.data.cols;return this.zoom>0?Math.max(fit,this.zoom):fit}
 get cell(){return this.cellSize()}
 worldW(){return this.data.cols*this.cell}
 worldH(){return this.data.rows*this.cell}
 ratio(w){if(this.immersive&&w)return (this.el.clientHeight||innerHeight)/w;if(!this.data||!w)return .5625;const full=this.data.rows*this.cellSize(w),max=Math.max(320,Math.round(innerHeight*.72));return Math.min(full,max)/w}
 setZoom(z){this.zoom=z;try{localStorage.setItem('ariadna-zoom',String(z))}catch{};this.w=0;this.resize()}
 clampCam(){if(this.immersive)return world.clamp(this);this.cam.x=Math.max(0,Math.min(this.cam.x,this.worldW()-this.w));this.cam.y=Math.max(0,Math.min(this.cam.y,this.worldH()-this.h))}
 follow(now){
  const t=this.data.tokens.find(t=>t.id===this.sel)||this.data.tokens.find(t=>t.mine);if(!t||now<this.manualCam){this.clampCam();return}
  const p=this.at(this.pos[t.id]||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now),s=this.cell
  const tx=(p.x+.5)*s-this.w/2+(this.immersive?world.offset(this):0),ty=(p.y+.5)*s-this.h/2
  if(this.snap){this.cam.x=tx;this.cam.y=ty;this.snap=false}
  this.cam.x+=(tx-this.cam.x)*.18;this.cam.y+=(ty-this.cam.y)*.18;this.clampCam()
 }
 // ---------- datos ----------
 set(data,{dm,bg}){
  const now=performance.now()
  // La predicción es solo visual. Nunca se cambian las coordenadas recibidas.
  if(this.data?.place!==data.place){this.sel=null;this.pos={};this.snap=true;this.reachKey='';this.manualCam=0}
  for(const t of data.tokens){
   const p=this.pos[t.id]
   if(!p)this.pos[t.id]={x:t.x,y:t.y,fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0,dir:'abajo',fell:t.fell,seen:true}
   else if(t.fell&&t.fell!==p.fell){p.fell=t.fell;Object.assign(p,{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0});if(p.seen){sfx('magia');if(t.mine)$('notice').textContent='Caíste en un agujero y apareciste en otra parte del nivel.'}}
   else if(p.tx!==t.x||p.ty!==t.y)this.slide(t,p,now)
  }
  if(data.defs){this.walkT=Object.fromEntries(data.defs.tiles.map(d=>[d.k,d]));this.walkP=Object.fromEntries(data.defs.props.map(d=>[d.k,d]))}
  this.data=data;this.dm=dm;this.bg=bg
  if(!dm&&!this.sel)this.sel=data.tokens.find(t=>t.mine)?.id||null
  if(this.sel&&!data.tokens.some(t=>t.id===this.sel))this.sel=null
 }
 slide(t,p,now){
  const cur=this.at(p,now),dx=t.x-p.tx,dy=t.y-p.ty,n=Math.max(Math.abs(t.x-cur.x),Math.abs(t.y-cur.y))
  p.dir=Math.abs(dx)>=Math.abs(dy)?(dx<0?'izquierda':'derecha'):(dy<0?'arriba':'abajo')
  Object.assign(p,{fx:cur.x,fy:cur.y,tx:t.x,ty:t.y,at:now,dur:Math.min(420,Math.max(150,n*120))})
  if(t.kind==='player'){sfx('paso');if(n>1.5)setTimeout(()=>sfx('paso'),170)}
 }
 at(p,now){const k=p.at?Math.min(1,(now-p.at)/(p.dur||350)):1;return{x:lerp(p.fx,p.tx,p.dur&&p.dur<200?k:ease(k)),y:lerp(p.fy,p.ty,p.dur&&p.dur<200?k:ease(k))}}
 cellAt(e){const p=this.point(e),c=this.cell,x=Math.floor((p.x+this.cam.x)/c),y=Math.floor((p.y+this.cam.y)/c);return this.data&&x>=0&&y>=0&&x<this.data.cols&&y<this.data.rows?{x,y}:null}
 tokenAt(cell){return cell&&this.data.tokens.find(t=>t.x===cell.x&&t.y===cell.y)}
 open(x,y){return this.data.fog[y*this.data.cols+x]==='1'}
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
  const free=(x,y)=>this.inside(x,y)&&this.open(x,y)&&this.walkable(x,y)&&!this.tokenAt({x,y})
  for(let i=0;i<q.length;i++){const c=q[i],n=seen.get(c.y*d.cols+c.x);if(n>=d.move)continue
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=c.x+a,y=c.y+b,k=y*d.cols+x
    if(seen.has(k)||!free(x,y))continue
    if(a&&b&&(!(this.inside(c.x+a,c.y)&&this.walkable(c.x+a,c.y))||!(this.inside(c.x,c.y+b)&&this.walkable(c.x,c.y+b))))continue
    seen.set(k,n+1);out.add(k);q.push({x,y})}}
  return out
 }
 // ---------- teclado: WASD o flechas, una casilla por paso ----------
 key(e){
  if(!this.el.isConnected||!this.data||world.blocked()||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.target?.closest?.('input,textarea,select,[contenteditable],dialog'))return
  const k=e.key.toLowerCase()
  if(k==='r'&&this.dm&&this.mode==='modulo'){this.build.rot=(this.build.rot+1)%4;this.onBuild?.();e.preventDefault();return}
  const d=MAP_DIRS[k];if(!d)return
  e.preventDefault();this.step(d[0],d[1])
 }
 step(dx,dy){
  const now=performance.now(),t=this.data.tokens.find(t=>t.id===this.sel&&(this.dm||t.mine))||(!this.dm&&this.data.tokens.find(t=>t.mine))
  if(!t||now-this.lastStep<140)return
  if(!this.dm&&typeof inFight==='function'&&inFight(seat)){$('notice').textContent='Estás en una pelea: podrás moverte cuando termine.';return}
  const p=this.pos[t.id];if(p)p.dir=dx<0?'izquierda':dx>0?'derecha':dy<0?'arriba':'abajo'
  if(live.step(this,dx,dy))return
  const x=t.x+dx,y=t.y+dy
  if(!this.inside(x,y)||!this.walkable(x,y)||this.tokenAt({x,y})||(!this.dm&&(!this.open(x,y)||this.data.locked)))return
  this.lastStep=now;this.manualCam=0
  if(p)this.slide({...t,x,y},p,now)
  this.onAction({op:'move',token:t.id,x,y})
 }
 // ---------- ratón ----------
 down(e){
  const cell=this.cellAt(e);if(!cell||!this.data)return
  const tok=this.tokenAt(cell),d=this.data
  if(this.immersive&&world.touch(cell,tok))return
  if(this.dm&&(this.mode==='revelar'||this.mode==='ocultar')){this.paint=new Set([cell.y*d.cols+cell.x]);this.canvas.setPointerCapture?.(e.pointerId);return}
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
  if(tok&&(this.dm||tok.mine)){this.sel=tok.id;this.manualCam=0;this.onSelect?.(tok);return}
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
  if(g.kind==='pincel'){if(g.cells.size)this.sendEdits({[this.build.layer]:[...g.cells]});return}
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
 brushAt(cell){const i=cell.y*this.data.cols+cell.x;this.drag.cells.set(i,[i,this.build.k])}
 moduleCells(){const m=this.modules?.[this.build.module];if(!m)return null;let c=moduleCells(m,this.build.floor,this.build.wall);for(let r=0;r<this.build.rot;r++)c=rotateCells(c);return c}
 stamp(cell){
  const c=this.moduleCells();if(!c)return
  const cols=this.data.cols,tiles=[],props=[]
  for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++){const X=cell.x+x,Y=cell.y+y,j=y*c.w+x;if(!this.inside(X,Y)||c.tiles[j]===' ')continue;tiles.push([Y*cols+X,c.tiles[j]]);props.push([Y*cols+X,c.props[j]])}
  if(tiles.length)this.sendEdits({tiles,props})
 }
 // Se ve al instante (el servidor confirma con la siguiente actualización).
 sendEdits(edits){
  this.data.shape='' // si el servidor rechaza el cambio, la siguiente consulta trae el plano real
  for(const layer of ['tiles','props']){const list=edits[layer];if(!list)continue;const a=(this.data[layer]||'.'.repeat(this.data.cols*this.data.rows)).split('');for(const[i,k]of list)a[i]=k;this.data[layer]=a.join('')}
  this.onAction({op:'paint',...edits})
 }
 // Qué casillas forman piezas grandes (se recalcula solo cuando cambia el plano).
 bigBlocks(){
  const d=this.data,props=d.props||'';if(this._bigSrc===props&&this._bigCols===d.cols)return this._big
  const out=new Map(),P=(x,y)=>this.inside(x,y)?props[y*d.cols+x]:''
  for(let y=0;y<d.rows;y++)for(let x=0;x<d.cols;x++){
   const k=P(x,y),B=BIG_PROPS[k];if(!B||out.has(y*d.cols+x))continue
   let ok=true;for(let j=0;j<B.h&&ok;j++)for(let i=0;i<B.w;i++)if(P(x+i,y+j)!==k||out.has((y+j)*d.cols+x+i)){ok=false;break}
   if(!ok)continue
   for(let j=0;j<B.h;j++)for(let i=0;i<B.w;i++)out.set((y+j)*d.cols+x+i,{anchor:!i&&!j})
  }
  this._bigSrc=props;this._bigCols=d.cols;return this._big=out
 }
 // ---------- caché del dibujo ----------
 // El suelo, las paredes, los objetos y sus luces se dibujan una vez en trozos de 16 × 16 casillas y se reutilizan
 // hasta que cambia el plano o el zoom. Cada casilla del trozo mide como mucho 48 píxeles (la resolución del arte).
 chunk(cx,cy,s){
  const d=this.data,CH=16,dpr=this.dpr||1,cs=Math.max(4,Math.min(48,Math.round(s*dpr)))
  const key=cs+'|'+d.cols+'|'+(d.tiles?.length||0)
  if(this._chunkSrc!==d.tiles||this._chunkProps!==d.props||this._chunkKey!==key){this._chunks=new Map();this._chunkSrc=d.tiles;this._chunkProps=d.props;this._chunkKey=key}
  const id=cx+','+cy;let ch=this._chunks.get(id)
  if(ch){this._chunks.delete(id);this._chunks.set(id,ch);return ch} // lo más reciente queda al final
  const w=Math.min(CH,d.cols-cx*CH),h=Math.min(CH,d.rows-cy*CH)
  ch=document.createElement('canvas');ch.width=w*cs;ch.height=h*cs
  const g=ch.getContext('2d');g.translate(-cx*CH*cs,-cy*CH*cs)
  this.drawLayers(g,cs,cx*CH,cy*CH,cx*CH+w-1,cy*CH+h-1,0,{static:true})
  ch.cells=[w,h];this._chunks.set(id,ch)
  while(this._chunks.size>24)this._chunks.delete(this._chunks.keys().next().value)
  return ch
 }
 drawCached(c,s,x0,y0,x1,y1){
  const CH=16;c.save();c.imageSmoothingEnabled=false
  for(let cy=Math.floor(y0/CH);cy<=Math.floor(y1/CH);cy++)for(let cx=Math.floor(x0/CH);cx<=Math.floor(x1/CH);cx++){const ch=this.chunk(cx,cy,s);c.drawImage(ch,cx*CH*s,cy*CH*s,ch.cells[0]*s,ch.cells[1]*s)}
  c.restore()
 }
 // Niebla: un píxel por casilla, estirado con suavizado; así el borde sale difuminado sin coste por cuadro.
 fogImg(){
  const d=this.data,key=d.fog+(this.dm?'d':'p')+d.cols
  if(this._fogKey===key)return this._fog
  const c=this._fog||document.createElement('canvas');c.width=d.cols;c.height=d.rows
  const g=c.getContext('2d'),img=g.createImageData(d.cols,d.rows)
  for(let i=0;i<d.cols*d.rows;i++){if(d.fog[i]==='1')continue;img.data[i*4]=7;img.data[i*4+1]=6;img.data[i*4+2]=11;img.data[i*4+3]=this.dm?140:255}
  g.putImageData(img,0,0);this._fogKey=key;return this._fog=c
 }
 // ---------- dibujo ----------
 // static: para el caché por trozos (sin animaciones ni parpadeo; las luces de las casillas vecinas se incluyen).
 // anim: solo lo animado (espíritus y drones), encima del caché.
 drawLayers(c,s,x0,y0,x1,y1,now,{static:still=false,anim=false}={}){
  const d=this.data;if(!d.tiles&&!d.props)return
  if(anim){
   c.imageSmoothingEnabled=false
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=this.chr('props',x,y);if(k!=='e'&&k!=='d')continue
    const h=cellHash(x,y),sp=k==='d'?1400:2600,ox=Math.sin(now/sp+h)*s*(k==='d'?.6:.35),oy=Math.cos(now/(sp*.7)+h)*s*.15-(k==='d'?s*.25:0);c.save();c.globalAlpha=k==='e'?.7+.3*Math.sin(now/400+x):1;c.drawImage(propImg(k),Math.floor(x*s+ox),Math.floor(y*s+oy),Math.ceil(s),Math.ceil(s));c.restore()}
   return
  }
  c.imageSmoothingEnabled=false
  const wall=(x,y)=>this.inside(x,y)&&this.walkT?.[this.chr('tiles',x,y)]?.wall
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const k=this.chr('tiles',x,y);if(k==='.'||k==='?')continue
   if(this.walkT?.[k]?.wall&&WALL[k]){
    // Pared: cara visible si debajo hay suelo; filos claros donde termina.
    const mask=(wall(x,y-1)?0:1)|(wall(x+1,y)?0:2)|(wall(x,y+1)?0:4)|(wall(x-1,y)?0:8)
    c.drawImage(wallImg(k,x,y,mask,!wall(x,y+1)),Math.floor(x*s),Math.floor(y*s),Math.ceil(s)+1,Math.ceil(s)+1)
    continue
   }
   c.drawImage(tileImg(k,x,y),Math.floor(x*s),Math.floor(y*s),Math.ceil(s)+1,Math.ceil(s)+1)
   // Sombra que proyecta la pared de arriba sobre el suelo.
   if(wall(x,y-1)){const g=c.createLinearGradient(0,y*s,0,(y+.4)*s);g.addColorStop(0,'rgba(0,0,0,.38)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x*s,y*s,s,s*.4)}
   if(wall(x-1,y)){const g=c.createLinearGradient(x*s,0,(x+.18)*s,0);g.addColorStop(0,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x*s,y*s,s*.18,s)}
  }
  // Piezas grandes: un bloque completo (pabellón 3 × 3, auto o furgoneta 2 × 1) se dibuja como una sola imagen.
  const blocks=this.bigBlocks()
  for(let y=Math.max(0,y0-2);y<=y1;y++)for(let x=Math.max(0,x0-2);x<=x1;x++){const k=this.chr('props',x,y);if(k==='.'||k==='?')continue
   const b=blocks.get(y*d.cols+x)
   if(b){if(b.anchor)c.drawImage(BIG_PROPS[k].img(),Math.floor(x*s),Math.floor(y*s),Math.ceil(BIG_PROPS[k].w*s),Math.ceil(BIG_PROPS[k].h*s));continue}
   if(x<x0||y<y0)continue
   // Espíritus que flotan y drones que patrullan alrededor de su casilla; carpas de varios colores.
   if(k==='e'||k==='d'){if(!still)this.drawLayers(c,s,x,y,x,y,now,{anim:true});continue}
   if(k==='7'){c.drawImage(tentImg(cellHash(x,y)%4),Math.floor(x*s),Math.floor(y*s),Math.ceil(s),Math.ceil(s));continue}
   c.drawImage(propImg(k),Math.floor(x*s),Math.floor(y*s),Math.ceil(s),Math.ceil(s))}
  // Luces: lámparas, letreros y salidas iluminan alrededor (las fluorescentes parpadean de vez en cuando).
  c.save();c.globalCompositeOperation='lighter'
  const m=still?3:0
  for(let y=Math.max(0,y0-m);y<=Math.min(d.rows-1,y1+m);y++)for(let x=Math.max(0,x0-m);x<=Math.min(d.cols-1,x1+m);x++){
   const pk=this.chr('props',x,y),tk=this.chr('tiles',x,y),col=this.walkP?.[pk]?.light||this.walkT?.[tk]?.light;if(!col)continue
   const flick=!still&&pk==='L'&&Math.sin(now/90+cellHash(x,y))>.985?.25:1,g=c.createRadialGradient((x+.5)*s,(y+.5)*s,0,(x+.5)*s,(y+.5)*s,s*2.6)
   g.addColorStop(0,col+'33');g.addColorStop(1,col+'00');c.globalAlpha=flick;c.fillStyle=g;c.fillRect((x-3)*s,(y-3)*s,s*6,s*6)
  }
  c.restore()
 }
 drawGhost(c,s){
  const h=this.hover;if(!h||!this.dm)return
  c.save();c.globalAlpha=.55
  if(this.mode==='pincel'){const k=this.build.k;if(this.build.layer==='tiles'&&k!=='.')c.drawImage(tileImg(k,h.x,h.y),h.x*s,h.y*s,s,s);else if(k!=='.')c.drawImage(propImg(k),h.x*s,h.y*s,s,s)}
  if(this.mode==='modulo'){const m=this.moduleCells();if(m)for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const j=y*m.w+x,X=h.x+x,Y=h.y+y;if(!this.inside(X,Y)||m.tiles[j]===' ')continue;if(m.tiles[j]!=='.')c.drawImage(tileImg(m.tiles[j],X,Y),X*s,Y*s,s,s);if(m.props[j]!=='.')c.drawImage(propImg(m.props[j]),X*s,Y*s,s,s)}
   c.globalAlpha=1;c.strokeStyle='#f3cf64';c.lineWidth=2;if(m)c.strokeRect(h.x*s,h.y*s,m.w*s,m.h*s)}
  c.restore()
  const g=this.drag;if(g&&g.a){const x0=Math.min(g.a.x,g.b.x),y0=Math.min(g.a.y,g.b.y),w=Math.abs(g.a.x-g.b.x)+1,hh=Math.abs(g.a.y-g.b.y)+1;c.save();c.setLineDash([6,4]);c.lineWidth=2;c.strokeStyle=g.kind==='copiar'?'#62a8e6':'#f3cf64';c.fillStyle=g.kind==='copiar'?'rgba(98,168,230,.15)':'rgba(243,207,100,.15)';c.fillRect(x0*s,y0*s,w*s,hh*s);c.strokeRect(x0*s,y0*s,w*s,hh*s);c.restore();this.text(w+' × '+hh,(x0+w/2)*s,y0*s-10,{size:12,color:'#fff3cf'})}
 }
 draw(now,terrain=null){
  const c=this.ctx,d=this.data;c.clearRect(0,0,this.w,this.h)
  if(!d)return
  const s=this.cell,img=loadImg(this.bg),W=this.worldW(),H=this.worldH()
  this.follow(now)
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
  // rótulos de zona
  for(const l of d.labels||[]){if(this.immersive&&s<16)continue;c.save();c.font='bold '+Math.round(Math.max(10,Math.min(15,s*.34)))+'px Arial,sans-serif';const tw=c.measureText(l.text).width+12,cx=(l.x+.5)*s,cy=(l.y+.5)*s;c.fillStyle='rgba(15,28,59,.78)';c.fillRect(cx-tw/2,cy-s*.28,tw,s*.56);c.strokeStyle='#d4af37';c.lineWidth=1;c.strokeRect(cx-tw/2+.5,cy-s*.28+.5,tw-1,s*.56-1);c.restore();this.text(l.text,cx,cy+1,{size:Math.round(Math.max(10,Math.min(15,s*.34))),color:'#f3dd86',weight:'bold',stroke:false})}
  // cuadrícula
  if(!this.immersive||this.dm){
  c.strokeStyle=d.tiles?'rgba(255,240,200,.07)':'rgba(255,240,200,.14)';c.lineWidth=1;c.beginPath()
  for(let x=1;x<d.cols;x++){c.moveTo(x*s+.5,0);c.lineTo(x*s+.5,H)}
  for(let y=1;y<d.rows;y++){c.moveTo(0,y*s+.5);c.lineTo(W,y*s+.5)}
  c.stroke()
  }
  // casillas alcanzables
  const sel=d.tokens.find(t=>t.id===this.sel)
  if(sel&&!this.dm&&sel.mine&&!this.immersive){c.fillStyle='rgba(243,207,100,.16)';for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(this.reachable(x,y))c.fillRect(x*s+1,y*s+1,s-2,s-2)}
  // niebla
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
  if(!this.dm){c.fillStyle='#07060b';c.fillRect(-s,-s,W+2*s,s);c.fillRect(-s,H,W+2*s,s);c.fillRect(-s,0,s,H);c.fillRect(W,0,s,H)}
  c.drawImage(this.fogImg(),0,0,W,H)
  // Las casillas ocultas quedan del todo tapadas para el jugador (el suavizado solo afecta al borde).
  if(!this.dm){c.fillStyle='#07060b';for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(!this.open(x,y)&&![[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>this.inside(x+a,y+b)&&this.open(x+a,y+b)))c.fillRect(x*s,y*s,s+.6,s+.6)}
  c.restore()
  if(this.paint)for(const i of this.paint){const x=i%d.cols,y=Math.floor(i/d.cols);c.fillStyle=this.mode==='revelar'?'rgba(120,220,160,.35)':'rgba(10,8,14,.8)';c.fillRect(x*s,y*s,s,s)}
  if(this.hover&&this.dm&&!['pincel','modulo'].includes(this.mode)){c.strokeStyle='rgba(243,207,100,.7)';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
  else if(this.hover&&sel&&!this.dm&&this.reachable(this.hover.x,this.hover.y)){c.strokeStyle='#f3cf64';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
  // fichas: cada personaje ocupa exactamente una casilla
  const pulse=.5+.5*Math.sin(now/300),late=[]
  for(const t of [...d.tokens].sort((a,b)=>a.y-b.y)){
   const P=this.pos[t.id],seed=[...t.id].reduce((n,ch)=>n+ch.charCodeAt(0)*37,0)%5000
   const p=this.at(P||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now),left=p.x*s,top=p.y*s,cx=left+s/2,cy=top+s/2,r=s*.42
   const ring=t.kind==='player'?(t.mine?'#ffe08a':'#d8b560'):t.kind==='enemy'?'#e05656':t.kind==='npc'?'#b48cf0':'#62a8e6'
   const chosen=t.id===this.sel,alpha=t.hidden?.45:1
   if(this.immersive && t.container && s>=30)world.container(c,t,left,top,s,pulse)
   else if(t.kind==='object'&&t.container){
    const k=t.container,broken=k.brokenUntil&&k.brokenUntil>Date.now(),col=k.opened?'#7d7a72':broken?'#b04b4b':'#d9a441'
    c.save();c.globalAlpha=alpha;c.shadowColor=col;c.shadowBlur=k.opened?0:8+6*pulse;c.fillStyle=col;c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*1.05);c.shadowBlur=0;c.fillStyle='#00000055';c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*.3);c.fillStyle='#fff3cf';c.fillRect(cx-r*.12,cy-r*.2,r*.24,r*.3);if(broken){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(cx-r*.5,cy-r*.3);c.lineTo(cx+r*.5,cy+r*.5);c.stroke()}c.restore()
   }
   else if(t.kind==='object'){c.save();c.globalAlpha=alpha;c.translate(cx,cy);c.rotate(Math.PI/4);c.fillStyle='#62a8e6';c.shadowColor='#62a8e6';c.shadowBlur=10;c.fillRect(-r*.55,-r*.55,r*1.1,r*1.1);c.restore()}
   else if(t.look&&chibiKit){
    const moving=P&&P.at&&now-P.at<(P.dur||350)+30,[FW,FH]=chibiKit.frame
    groundRing(c,cx,top+s*.9,s*.36,ring,chosen?14+10*pulse:t.mine?6:0)
    drawChibi(c,t.look,cx,top+s*(chibiKit.foot[1]+1)/FH,0,{scale:s/FH,anim:moving?'caminar':'quieto',dir:P?.dir||'abajo',t:now+seed,alpha})
   }
   else if(t.sprite){
    groundRing(c,cx,top+s*.9,s*.36,ring,chosen?14+10*pulse:0)
    drawSprite(c,t.sprite,cx,top+s*.97,s,{fit:true,t:now+seed,alpha})
   }
   else this.portrait(pic(t.img),cx,cy,r,ring,{alpha,dashed:t.hidden,glow:chosen?14+10*pulse:t.mine?6:0,label:t.name})
   const hovered=this.hover&&this.hover.x===t.x&&this.hover.y===t.y
   if(this.immersive ? hovered || (s>=36 && t.kind==="player" && !t.mine && !d.tokens.some(o=>o!==t && o.y===t.y && Math.abs(o.x-t.x)<=1 && (o.kind==="player" || o.x===this.hover?.x))) : s>=26||chosen||hovered)late.push([t.name,cx,top+s+8,t.kind==='enemy'?'#ffb3b3':t.kind==='npc'?'#dcc8ff':'#fff3cf'])
  }
  for(const[n,x,y,col]of late)this.text(n,x,y,{size:Math.max(10,Math.min(13,s*.26)),color:col})
  this.drawGhost(c,s)
  c.restore()
  if(this.immersive)world.air(this,c,now)
  if(!this.immersive&&d.locked&&!this.dm)this.text('Mapa bloqueado por el DM',this.w/2,18,{size:14,color:'#f0a35e',weight:'bold'})
 }
}

// ---------- escena de combate ----------
class BattleScene extends Stage{
 constructor(){
 super('battleStage');this.f=null;this.lastK=null;this.queue=[];this.anim=null;this.floats=[];this.hp={};this.onPick=null;this.pickable=new Set()
 this.canvas.addEventListener('pointerdown',e=>{const p=this.point(e),hit=this.layout().find(l=>Math.hypot(l.x-p.x,l.y-p.y)<l.r);if(hit&&this.onPick&&this.pickable.has(hit.f.fid))this.onPick(hit.f.fid)})
 }
 ratio(){return this.w&&this.w<560?.8:.48}
 set(f,bg){
 if(this.f?.id!==f.id){this.lastK=f.fxSeq;this.queue=[];this.floats=[]}
 else for(const e of f.fx)if(e.k>this.lastK)this.queue.push(e)
 if(this.queue.length>10)this.queue=this.queue.slice(-10)
 this.lastK=Math.max(this.lastK??0,f.fxSeq||0);this.f=f;this.bg=bg
 }
 layout(){
 if(!this.f)return[]
 const out=[],W=this.w,H=this.h
 for(const side of['A','B']){
 const list=this.f.fighters.filter(x=>x.side===side),n=list.length,cols=Math.ceil(n/4),rows=Math.min(4,n)
 const r=Math.max(14,Math.min(W*.055,H/(rows*2.9),W*.2/(cols*2.3)))
 list.forEach((f,i)=>{const col=Math.floor(i/4),row=i%4,inCol=Math.min(4,n-col*4)
 const x=side==='A'?W*.2+col*r*2.6:W*.8-col*r*2.6,y=H*.5+(row-(inCol-1)/2)*r*2.9+(side==='A'?r*.15:-r*.15)
 out.push({f,x,y,r})})
 }
 return out
 }
 draw(now){
 const c=this.ctx,W=this.w,H=this.h;c.clearRect(0,0,W,H)
 const img=loadImg(this.bg)
 c.fillStyle='#120f18';c.fillRect(0,0,W,H)
 if(img){c.save();c.globalAlpha=.55;this.cover(img,0,0,W,H);c.restore()}
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0008');g.addColorStop(.6,'#0002');g.addColorStop(1,'#000c');c.fillStyle=g;c.fillRect(0,0,W,H)
 if(!this.f)return
 // animación actual
 if(!this.anim&&this.queue.length)this.start(this.queue.shift(),now)
 const a=this.anim,k=a?Math.min(1,(now-a.t0)/a.dur):1
 if(a&&k>=1)this.anim=null
 const L=this.layout(),byId=Object.fromEntries(L.map(l=>[l.f.fid,l])),pulse=.5+.5*Math.sin(now/260)
 const late=[]
 for(const l of [...L].sort((a,b)=>a.y-b.y)){
 let{x,y}=l;const f=l.f,seed=(f.fid.charCodeAt(0)*131+f.fid.charCodeAt(1)*7)%4000
 if(a&&k<1){
 const from=byId[a.e.from],to=byId[a.e.to]
 if(a.e.type==='attack'&&!a.e.magic&&f.fid===a.e.from&&to){const m=Math.sin(Math.PI*k)*.42;x=lerp(x,to.x,m);y=lerp(y,to.y,m)}
 if(a.e.type==='hit'&&f.fid===a.e.to){x+=Math.sin(k*40)*(1-k)*l.r*.25}
 if(a.e.type==='dodge'&&f.fid===a.e.to){x+=Math.sin(Math.PI*k)*l.r*(f.side==='A'?-.8:.8);y-=Math.sin(Math.PI*k)*l.r*.3}
 }
 const target=f.pv/Math.max(1,f.maxPv),shown=this.hp[f.fid]??target;this.hp[f.fid]=shown+(target-shown)*.12
 const ring=f.side==='A'?'#e9c46a':'#e05656',turn=this.f.turn===f.fid&&this.f.status==='combat'
 if(this.pickable.has(f.fid)){c.save();c.strokeStyle='rgba(255,255,255,.35)';c.setLineDash([5,5]);c.beginPath();c.arc(x,y,l.r+6,0,Math.PI*2);c.stroke();c.restore()}
 if(this.picked===f.fid){c.save();c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(x,y,l.r+7,0,Math.PI*2);c.stroke();c.restore()}
 const look=f.look&&chibiKit?f.look:null,spr=f.sprite
 l.top=look||spr?y-l.r*2.3:y-l.r
 if(look||spr){
 let anim='quieto',ak=0
 if(f.dead){const falling=a&&k<1&&a.e.type==='fall'&&a.e.to===f.fid;anim=falling?'caer':'caido';ak=falling?k:1}
 else if(a&&k<1){const e=a.e;ak=k
  if(e.from===f.fid&&e.type==='attack')anim=e.magic?'magia':'ataque'
  else if(e.from===f.fid&&['cast','summon','heal'].includes(e.type))anim='magia'
  else if(e.to===f.fid&&e.type==='hit')anim='golpe'
  else if(e.to===f.fid&&e.type==='dodge')anim='esquiva'}
 groundRing(c,x,y+l.r*.95,l.r*.95,ring,turn?16+14*pulse:0)
 const o={anim,k:ak,t:now+seed,alpha:f.fled?.2:1,gray:f.dead&&anim==='caido'}
 if(look)drawChibi(c,look,x,y+l.r,l.r*3.3,{...o,dir:f.side==='B'?'izquierda':'derecha'})
 else drawSprite(c,spr,x,y+l.r,l.r*3.3,{...o,anim:anim==='caido'?'caer':anim,flip:f.side==='A'})
 }
 else this.portrait(pic(f.img),x,y,l.r,ring,{alpha:f.fled?.2:f.dead?.55:1,gray:f.dead,glow:turn?16+14*pulse:0,label:f.name})
 const bw=l.r*2,by=y+l.r+7,hpv=this.hp[f.fid],top=l.top,chibi=look||spr
 late.push(()=>{ // barras y nombres encima de todos los personajes
 c.fillStyle='#000a';c.fillRect(x-bw/2,by,bw,5);c.fillStyle=hpv>.5?'#5fbf7f':hpv>.25?'#e0b23a':'#d9534f';c.fillRect(x-bw/2,by,bw*Math.max(0,hpv),5)
 this.text(f.name,x,by+15,{size:Math.max(10,Math.min(13,l.r*.32)),color:f.dead?'#999':'#f4efe0'})
 if(f.st?.length)this.text(f.st.slice(0,2).join(' · '),x,top-9,{size:10,color:'#c8a8ff'})
 if(f.dead&&!chibi)this.text('✝',x+l.r*.7,y-l.r*.7,{size:l.r*.5,color:'#ddd'})
 })
 }
 for(const fn of late)fn()
 // proyectil mágico / chispa
 if(a&&k<1){
 const from=byId[a.e.from],to=byId[a.e.to]
 if(a.e.type==='attack'&&a.e.magic&&from&&to){const px=lerp(from.x,to.x,ease(k)),py=lerp(from.y,to.y,ease(k))-Math.sin(Math.PI*k)*30;c.save();c.shadowColor='#b46cff';c.shadowBlur=24;c.fillStyle='#e7c9ff';c.beginPath();c.arc(px,py,7,0,Math.PI*2);c.fill();c.restore()}
 if((a.e.type==='hit'||a.e.type==='cast'||a.e.type==='summon')&&to){c.save();c.globalAlpha=1-k;c.strokeStyle=a.e.type==='hit'?(a.e.crit?'#ffd25e':'#ff6b6b'):'#c8a8ff';c.lineWidth=4;for(let i=0;i<3;i++){const ang=i*2.1+k*2;c.beginPath();c.moveTo(to.x+Math.cos(ang)*to.r*.2,to.y+Math.sin(ang)*to.r*.2);c.lineTo(to.x+Math.cos(ang)*to.r*(1+k),to.y+Math.sin(ang)*to.r*(1+k));c.stroke()}c.restore()}
 if(a.e.type==='heal'&&to){c.save();c.globalAlpha=1-k;c.strokeStyle='#7dffa8';c.lineWidth=4;c.beginPath();c.arc(to.x,to.y,to.r*(1+k*.6),0,Math.PI*2);c.stroke();c.restore()}
 }
 // números flotantes
 this.floats=this.floats.filter(fl=>now-fl.t0<1100)
 for(const fl of this.floats){const l=byId[fl.to];if(!l)continue;const q=(now-fl.t0)/1100;this.text(fl.text,l.x,(l.top??l.y-l.r)-14-q*34,{size:fl.size,color:fl.color,weight:'bold',alpha:1-q*q})}
 if(this.f.status!=='combat')this.text(this.f.defeat?'Derrota':this.f.fled?'Huida':this.f.status==='end'?'Pelea terminada':'¡Victoria!',W/2,28,{size:22,color:'#f3cf64',weight:'bold'})
 else this.text('Ronda '+this.f.round,W/2,22,{size:15,color:'#f3cf64',weight:'bold'})
 }
 start(e,now){
 sfx({attack:e.magic?'magia':null,hit:e.crit?'golpeCritico':'golpe',miss:'falla',dodge:'esquiva',heal:'cura',cast:'magia',summon:'invoca',fall:'cae',flee:'huye',rescue:'rescate'}[e.type])
 const dur={attack:420,hit:380,dodge:420,miss:300,heal:520,fall:420,cast:420,summon:420,flee:350,rescue:500}[e.type]||300
 this.anim={e,t0:now,dur}
 const add=(text,color,size=18)=>this.floats.push({to:e.to,text,color,size,t0:now+(e.type==='attack'?0:0)})
 if(e.type==='hit')add(e.crit?'¡−'+e.amount+'!':'−'+e.amount,e.crit?'#ffd25e':'#ff7373',e.crit?24:19)
 if(e.type==='miss')add('Falla','#cfcfcf',16)
 if(e.type==='dodge')add('¡Esquiva!','#7fe0ff',17)
 if(e.type==='heal')add('+'+e.amount,'#7dffa8',19)
 if(e.type==='fall')add('Cae','#ffffff',16)
 if(e.type==='flee')add('Huye','#cfcfcf',16)
 if(e.type==='rescue')add('¡Rescate!','#ffd25e',18)
 }
}

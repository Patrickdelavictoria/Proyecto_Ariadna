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
 const frame=now=>{this.t=now;if(this.el.isConnected&&!document.hidden){this.resize();this.draw(now)}requestAnimationFrame(frame)}
 requestAnimationFrame(frame)
 }
 ratio(){return .5625}
 resize(){
 const w=Math.max(this.minWidth||0,Math.round(this.el.clientWidth||0));if(!w)return
 const h=Math.round(w*this.ratio()),dpr=Math.min(2,window.devicePixelRatio||1)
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
class MapScene extends Stage{
 constructor(){
 super('mapStage');this.minWidth=640;this.data=null;this.pos={};this.mode='mover';this.sel=null;this.paint=null;this.hover=null;this.onAction=()=>{}
 const c=this.canvas
 c.addEventListener('pointerdown',e=>this.down(e));c.addEventListener('pointermove',e=>this.move(e));c.addEventListener('pointerup',e=>this.up(e));c.addEventListener('pointerleave',()=>{this.hover=null;if(this.paint)this.up()})
 }
 ratio(){return this.data?this.data.rows/this.data.cols:.5625}
 set(data,{dm,bg}){
 const now=performance.now()
 for(const t of data.tokens){
 const p=this.pos[t.id]
 if(!p)this.pos[t.id]={x:t.x,y:t.y,fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0}
 else if(p.tx!==t.x||p.ty!==t.y){const cur=this.at(p,now);{const dx=t.x-p.tx,dy=t.y-p.ty;p.dir=Math.abs(dx)>=Math.abs(dy)?(dx<0?'izquierda':'derecha'):(dy<0?'arriba':'abajo')}Object.assign(p,{fx:cur.x,fy:cur.y,tx:t.x,ty:t.y,at:now});if(t.kind==='player'){sfx('paso');setTimeout(()=>sfx('paso'),170)}}
 }
 this.data=data;this.dm=dm;this.bg=bg
 if(!dm&&!this.sel)this.sel=data.tokens.find(t=>t.mine)?.id||null
 if(this.sel&&!data.tokens.some(t=>t.id===this.sel))this.sel=null
 }
 at(p,now){const k=p.at?Math.min(1,(now-p.at)/350):1;return{x:lerp(p.fx,p.tx,ease(k)),y:lerp(p.fy,p.ty,ease(k))}}
 get cell(){return this.data?this.w/this.data.cols:1}
 cellAt(e){const p=this.point(e),c=this.cell,x=Math.floor(p.x/c),y=Math.floor(p.y/c);return this.data&&x>=0&&y>=0&&x<this.data.cols&&y<this.data.rows?{x,y}:null}
 tokenAt(cell){return cell&&this.data.tokens.find(t=>t.x===cell.x&&t.y===cell.y)}
 open(x,y){return this.data.fog[y*this.data.cols+x]==='1'}
 reachable(x,y){
 const t=this.data.tokens.find(t=>t.id===this.sel);if(!t)return false
 if(this.dm)return !this.tokenAt({x,y})
 return t.mine&&!this.data.locked&&this.open(x,y)&&Math.max(Math.abs(t.x-x),Math.abs(t.y-y))<=this.data.move&&!this.tokenAt({x,y})
 }
 down(e){
 const cell=this.cellAt(e);if(!cell||!this.data)return
 const tok=this.tokenAt(cell)
 if(this.dm&&(this.mode==='revelar'||this.mode==='ocultar')){this.paint=new Set([cell.y*this.data.cols+cell.x]);this.canvas.setPointerCapture?.(e.pointerId);return}
 if(this.dm&&this.mode==='enemigo'){if(!tok)this.onAction({op:'add',tokenKind:'enemy',x:cell.x,y:cell.y});return}
 if(this.dm&&this.mode==='objeto'){if(!tok)this.onAction({op:'add',tokenKind:'object',x:cell.x,y:cell.y});return}
 if(this.dm&&this.mode==='contenedor'){if(!tok)this.onAction({op:'add',tokenKind:'container',x:cell.x,y:cell.y});return}
 if(!this.dm&&tok?.container){this.onContainer?.(tok);return}
 if(this.dm&&this.mode==='borrar'){if(tok&&tok.kind!=='player')this.onAction({op:'remove',token:tok.id});return}
 if(this.dm&&this.mode==='esconder'){if(tok&&tok.kind!=='player')this.onAction({op:'hide',token:tok.id,hidden:!tok.hidden});return}
 if(tok&&(this.dm||tok.mine)){this.sel=tok.id;this.onSelect?.(tok);return}
 if(this.sel&&this.reachable(cell.x,cell.y)){const t=this.data.tokens.find(t=>t.id===this.sel);this.onAction({op:'move',token:t.id,x:cell.x,y:cell.y})}
 }
 move(e){const cell=this.cellAt(e);this.hover=cell;if(this.paint&&cell)this.paint.add(cell.y*this.data.cols+cell.x)}
 up(){if(!this.paint)return;const cells=[...this.paint];this.paint=null;this.onAction({op:'fog',cells,reveal:this.mode==='revelar'})}
 draw(now){
 const c=this.ctx,d=this.data;c.clearRect(0,0,this.w,this.h)
 if(!d)return
 const s=this.cell,img=loadImg(this.bg)
 c.fillStyle='#16140f';c.fillRect(0,0,this.w,this.h)
 if(img)this.cover(img,0,0,this.w,this.h)
 // cuadrícula
 c.strokeStyle='rgba(255,240,200,.14)';c.lineWidth=1;c.beginPath()
 for(let x=1;x<d.cols;x++){c.moveTo(x*s+.5,0);c.lineTo(x*s+.5,this.h)}
 for(let y=1;y<d.rows;y++){c.moveTo(0,y*s+.5);c.lineTo(this.w,y*s+.5)}
 c.stroke()
 // casillas alcanzables
 const sel=d.tokens.find(t=>t.id===this.sel)
 if(sel&&(this.mode==='mover'||!this.dm)&&(sel.mine||this.dm)&&!(this.dm&&false)){
 c.fillStyle=this.dm?'rgba(243,207,100,.0)':'rgba(243,207,100,.16)'
 if(!this.dm)for(let y=0;y<d.rows;y++)for(let x=0;x<d.cols;x++)if(this.reachable(x,y))c.fillRect(x*s+1,y*s+1,s-2,s-2)
 }
 // niebla
 for(let y=0;y<d.rows;y++)for(let x=0;x<d.cols;x++){
 const hidden=!this.open(x,y),painting=this.paint?.has(y*d.cols+x)
 if(painting){c.fillStyle=this.mode==='revelar'?'rgba(120,220,160,.35)':'rgba(10,8,14,.8)';c.fillRect(x*s,y*s,s,s);continue}
 if(hidden){c.fillStyle=this.dm?'rgba(5,4,10,.55)':'#07060b';c.fillRect(x*s,y*s,s+.6,s+.6)}
 }
 if(!this.dm){ // borde suave de la niebla
 c.save();c.shadowColor='#07060b';c.shadowBlur=s*.6;c.fillStyle='#07060b'
 for(let y=0;y<d.rows;y++)for(let x=0;x<d.cols;x++)if(!this.open(x,y)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const nx=x+a,ny=y+b;return nx>=0&&ny>=0&&nx<d.cols&&ny<d.rows&&this.open(nx,ny)}))c.fillRect(x*s+s*.2,y*s+s*.2,s*.6,s*.6)
 c.restore()
 }
 if(this.hover&&this.dm){c.strokeStyle='rgba(243,207,100,.7)';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
 else if(this.hover&&sel&&this.reachable(this.hover.x,this.hover.y)){c.strokeStyle='#f3cf64';c.lineWidth=2;c.strokeRect(this.hover.x*s+1,this.hover.y*s+1,s-2,s-2)}
 // fichas
 const pulse=.5+.5*Math.sin(now/300)
 for(const t of [...d.tokens].sort((a,b)=>a.y-b.y)){
 const P=this.pos[t.id],seed=[...t.id].reduce((n,ch)=>n+ch.charCodeAt(0)*37,0)%5000
 const p=this.at(this.pos[t.id]||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now),cx=(p.x+.5)*s,cy=(p.y+.5)*s,r=s*.42
 const ring=t.kind==='player'?(t.mine?'#ffe08a':'#d8b560'):t.kind==='enemy'?'#e05656':'#62a8e6'
 const chosen=t.id===this.sel
 if(t.kind==='object'&&t.container){
 const k=t.container,broken=k.brokenUntil&&k.brokenUntil>Date.now(),col=k.opened?'#7d7a72':broken?'#b04b4b':'#d9a441'
 c.save();c.globalAlpha=t.hidden?.45:1;c.shadowColor=col;c.shadowBlur=k.opened?0:8+6*pulse;c.fillStyle=col;c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*1.05);c.shadowBlur=0;c.fillStyle='#00000055';c.fillRect(cx-r*.75,cy-r*.45,r*1.5,r*.3);c.fillStyle='#fff3cf';c.fillRect(cx-r*.12,cy-r*.2,r*.24,r*.3);if(broken){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(cx-r*.5,cy-r*.3);c.lineTo(cx+r*.5,cy+r*.5);c.moveTo(cx+r*.5,cy-r*.3);c.lineTo(cx-r*.5,cy+r*.5);c.stroke()}c.restore()}
 else if(t.kind==='object'){c.save();c.globalAlpha=t.hidden?.45:1;c.translate(cx,cy);c.rotate(Math.PI/4);c.fillStyle='#62a8e6';c.shadowColor='#62a8e6';c.shadowBlur=10;c.fillRect(-r*.55,-r*.55,r*1.1,r*1.1);c.restore()}
 else if(t.look&&chibiKit){
 const moving=P&&P.at&&now-P.at<380
 groundRing(c,cx,cy+s*.36,r*.85,ring,chosen?14+10*pulse:t.mine?6:0)
 drawChibi(c,t.look,cx,cy+s*.4,0,{scale:Math.max(1,Math.round(s/30)),anim:moving?'caminar':'quieto',dir:P?.dir||'abajo',t:now+seed,alpha:t.hidden?.45:1})
 }
 else if(t.sprite){
 groundRing(c,cx,cy+s*.36,r*.85,ring,chosen?14+10*pulse:0)
 drawSprite(c,t.sprite,cx,cy+s*.38,s*1.4,{t:now+seed,alpha:t.hidden?.45:1})
 }
 else this.portrait(pic(t.img),cx,cy,r,ring,{alpha:t.hidden?.45:1,dashed:t.hidden,glow:chosen?14+10*pulse:t.mine?6:0,label:t.name})
 if(s>=26||chosen||(this.hover&&this.hover.x===t.x&&this.hover.y===t.y))this.text(t.name,cx,cy+r+9,{size:Math.max(10,Math.min(13,s*.3)),color:t.kind==='enemy'?'#ffb3b3':'#fff3cf'})
 }
 if(d.locked&&!this.dm)this.text('Mapa bloqueado por el DM',this.w/2,18,{size:14,color:'#f0a35e',weight:'bold'})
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

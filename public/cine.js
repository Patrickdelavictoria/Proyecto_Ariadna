// Cinemáticas del mundo: llegada a un nivel, inicio y final de pelea, jefes y las que lanza la dirección.
// Son solo presentación: no cambian nada de la partida, se saltan con un toque o una tecla y nunca quitan un turno.
// Con «reducir movimiento» solo aparece el texto. Los destellos van de uno en uno para no parpadear.
const cine=(()=>{
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 const KINDS={ // ms: duración base. look: fondo dibujado. bars: franjas de cine.
  nivel:{ms:4200,look:'iris',sound:'cofre'},
  pelea:{ms:2600,look:'choque',sound:'golpeCritico'},
  jefe:{ms:4600,look:'jefe',sound:'derrota',color:'#ff6a5c'},
  victoria:{ms:1900,look:'rayos',color:'#ffd98a'},
  derrota:{ms:2100,look:'apagon',color:'#b9a9c9'},
  revelacion:{ms:3800,look:'rayos',sound:'magia',color:'#ffe3a0'},
  temblor:{ms:3000,look:'temblor',sound:'explosion',color:'#f0c9a0'},
  apagon:{ms:4200,look:'apagon',sound:'nada',color:'#cfd6ff'},
  anomalia:{ms:4000,look:'glitch',sound:'magia',color:'#d9a6ff'},
  // Pasos de un sitio a otro. cut: momento en que la pantalla está tapada y ocurre el cambio. Moverse no los salta.
  caida:{ms:2900,look:'caida',sound:'magia',color:'#cdb4ff',cut:.5},
  puerta:{ms:1750,look:'puerta',sound:'puerta',color:'#d9ccff',cut:.9,hold:true},
  cerrada:{ms:1150,look:'cerrada',sound:'puertaCerrada',color:'#d9ccff'}
 }
 const OWN='ariadna-cine',rnd=(i,n=0)=>{const v=Math.sin(i*127.1+n*311.7)*43758.5453;return v-Math.floor(v)}
 let el,canvas,c,now=null,shakes=[],lastSent=null,queue=[]
 const auto=()=>{try{return localStorage.getItem(OWN)!=='no'}catch{return true}}
 function setAuto(on){try{localStorage.setItem(OWN,on?'si':'no')}catch{}}
 function build(){
  if(el)return
  el=document.createElement('div');el.id='wCine';el.hidden=true
  el.innerHTML='<canvas aria-hidden="true"></canvas><i class="top"></i><i class="bottom"></i><div class="cText" role="status"><small></small><h2></h2><p></p><div class="cVs"></div></div><span class="cSkip">Toca para saltar</span>'
  canvas=el.querySelector('canvas');c=canvas.getContext('2d')
  el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();skip()})
  document.addEventListener('keydown',e=>{
   if(!now||['Shift','Control','Alt','Meta','Tab'].includes(e.key))return
   if(now.K.cut){e.preventDefault();e.stopImmediatePropagation();if(['Escape','Enter',' '].includes(e.key))skip();return}
   if(['Escape','Enter',' '].includes(e.key)&&!e.target.closest?.('input,textarea,select')){e.preventDefault();e.stopImmediatePropagation()}
   skip()
  },true)
  $('wRoot').append(el)
 }
 // kind: una de KINDS. camera: [{x,y,zoom,at}] en casillas; at va de 0 a 1.
 function play(kind,{kicker='',title='',text='',camera=null,vs=null,sent=false,run=null}={}){
  const K=KINDS[kind];if(!K||!world.active||(!sent&&!auto()))return false
  if(now){if(sent||now.sent){if(queue.length<3)queue.push([kind,{kicker,title,text,camera,vs,sent,run}]);return true}finish()}
  build()
  const ms=K.cut?K.ms:Math.min(13000,K.ms+text.length*38)
  now={kind,K,t0:performance.now(),ms,camera:still.matches?null:camera,sent,run}
  el.hidden=false;el.className='k-'+kind+(still.matches?' calm':'');el.style.setProperty('--tone',K.color||'#ffe3a0');el.style.setProperty('--ms',ms+'ms')
  el.querySelector('small').textContent=kicker;el.querySelector('h2').textContent=title;el.querySelector('p').textContent=text
  // Solo retratos que el jugador ya recibe en la pelea.
  el.querySelector('.cVs').innerHTML=vs?vs.map(side=>'<div>'+side.slice(0,5).map(x=>x.img?'<img alt="" src="'+pic(x.img)+'">':'<b>'+esc(x.name[0]||'?')+'</b>').join('')+'</div>').join('<em>contra</em>'):''
  $('wRoot').classList.add('cinema')
  if(K.sound)sfx(K.sound)
  world.scene?.fx?.cine(kind)
  if(kind==='temblor')shake(.16,ms*.75);else if(kind==='jefe')setTimeout(()=>now?.kind==='jefe'&&shake(.1,700),900)
  requestAnimationFrame(frame);return true
 }
 function finish(){
  if(!now)return
  const had=now.camera;cut();now=null;el.hidden=true;$('wRoot').classList.remove('cinema')
  if(had&&world.scene)world.scene.snap=false // la cámara vuelve al jugador con su suavizado normal
 }
 // El cambio de sitio ocurre una sola vez, también si la cinemática se salta o se corta.
 function cut(){const run=now?.run;if(run){now.run=null;run()}}
 function skip(){
  if(!now||performance.now()-now.t0<250)return
  shakes=[]
  if(now.K.hold){cut();if(now)now.t0=Math.min(now.t0,performance.now()-now.ms*.97);return} // queda a oscuras hasta llegar
  finish();next()
 }
 // La puerta se queda a oscuras hasta que el otro nivel responde.
 function release(){if(now?.K.hold){finish();next()}}
 function next(){const q=queue.shift();if(q)play(...q)}
 function reset(){pendientes=[];toma?.cerrar();queue=[];shakes=[];lastSent=null;finish()}
 function frame(t){
  if(!now)return
  let k=(performance.now()-now.t0)/now.ms
  if(now.K.cut&&k>=now.K.cut){cut();if(!now){next();return}}
  if(now.K.hold&&k>=.97&&k*now.ms<9000)k=.97
  if(k>=1||!world.active){finish();next();return}
  const w=innerWidth,h=innerHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h)
  if(!still.matches)LOOK[now.K.look](w,h,k,t);else{c.fillStyle='rgba(6,5,12,'+.62*Math.min(1,k*8,(1-k)*8)+')';c.fillRect(0,0,w,h)}
  requestAnimationFrame(frame)
 }
 const inOut=(k,a=.12,b=.16)=>Math.min(1,k/a,(1-k)/b)
 const veil=(w,h,a,rgb='6,5,12')=>{c.fillStyle='rgba('+rgb+','+Math.max(0,a)+')';c.fillRect(0,0,w,h)}
 // Dónde está en pantalla lo que se presenta (el centro de la cámara).
 const mid=h=>h*.5
 // Puerta grande: marco, hoja que gira sobre su bisagra izquierda (open de 0 a 1) y la luz del otro lado.
 function door(w,h,open,{dx=0,zoom=1,light=1}={}){
  const H=Math.min(h*.6,w*.95)*zoom,W=H*.56,x=w/2-W/2+dx,y=h*.5-H/2,t=H*.045
  c.fillStyle='#1a1026';c.fillRect(x-t*1.7,y-t*1.7,W+t*3.4,H+t*1.7);c.fillStyle='#4b3472';c.fillRect(x-t,y-t,W+t*2,H+t);c.fillStyle='#d4af37';c.fillRect(x-t*1.7,y-t*1.7,W+t*3.4,t*.35)
  const g=c.createRadialGradient(x+W/2,y+H*.5,0,x+W/2,y+H*.5,H*.62);g.addColorStop(0,'#ffffff');g.addColorStop(.35,'#d9ccff');g.addColorStop(1,'#5a3aa8');c.fillStyle='#08050f';c.fillRect(x,y,W,H)
  c.globalAlpha=Math.min(1,open*1.6)*light;c.fillStyle=g;c.fillRect(x,y,W,H);c.globalAlpha=1
  if(open>0){c.save();c.globalCompositeOperation='lighter';const R=H*(.5+open*1.1),s=c.createRadialGradient(x+W/2,y+H/2,0,x+W/2,y+H/2,R);s.addColorStop(0,'rgba(190,165,255,'+.55*open*light+')');s.addColorStop(1,'rgba(90,50,190,0)');c.fillStyle=s;c.fillRect(x+W/2-R,y+H/2-R,R*2,R*2);c.restore()}
  // La hoja en perspectiva: se estrecha y su borde libre crece al venir hacia quien mira.
  const a=open*1.35,lw=W*Math.cos(a),grow=H*.16*Math.sin(a),quad=(u0,v0,u1,v1,col)=>{const px=u=>x+lw*u,py=(u,v)=>y-grow*u+(H+grow*2*u)*v;c.fillStyle=col;c.beginPath();c.moveTo(px(u0),py(u0,v0));c.lineTo(px(u1),py(u1,v0));c.lineTo(px(u1),py(u1,v1));c.lineTo(px(u0),py(u0,v1));c.fill()}
  quad(0,0,1,1,'#3a2460');quad(.04,.02,.96,.98,'#4f3580')
  for(const[v0,v1]of[[.08,.46],[.54,.92]]){quad(.14,v0,.86,v1,'#2c1a4c');quad(.18,v0+.02,.86,v1,'#5d4196')}
  quad(.8,.47,.92,.53,'#d4af37');quad(.82,.48,.87,.5,'#fff0b8')
  c.globalAlpha=.35*Math.sin(a);quad(0,0,1,1,'#05030a');c.globalAlpha=1
 }
 const span=(k,a,b)=>ease(Math.max(0,Math.min(1,(k-a)/(b-a))))
 const LOOK={
  caida(w,h,k,t){ // el suelo se cierra sobre la ficha, túnel, y se abre en el sitio nuevo
   const x=w/2,y=mid(h),D=Math.hypot(w,h)*.56,shut=span(k,.1,.4),wide=span(k,.58,.86),r=k<.5?D*(1-shut):D*wide
   if(k>.1&&k<.86){const g=c.createRadialGradient(x,y,r*.7,x,y,r+1);g.addColorStop(0,'rgba(7,3,16,0)');g.addColorStop(1,'rgba(7,3,16,1)');c.fillStyle=g;c.fillRect(0,0,w,h)}
   const a=Math.max(0,Math.min(1,(k-.26)/.12,(.68-k)/.1));if(!a)return
   c.save();c.globalCompositeOperation='lighter'
   for(let i=0;i<9;i++){const p=(i/9+k*2.6)%1,q=p*p;c.globalAlpha=a*p*.55;c.strokeStyle=i%2?'#8a5ad0':'#4d2fa0';c.lineWidth=1+q*9;c.beginPath();c.ellipse(x+Math.sin(t/300+i)*14*(1-p),y,D*q,D*q*.86,t/1400+i,0,5.4);c.stroke()}
   for(let i=0;i<54;i++){const p=(rnd(i)+k*(2.4+rnd(i,1)))%1,an=rnd(i,2)*6.283+t/2600,q=p*p,len=.05+.12*p;c.globalAlpha=a*p*.8;c.strokeStyle=i%4?'#b99bff':'#fff';c.lineWidth=1+p*1.5;c.beginPath();c.moveTo(x+Math.cos(an)*D*q,y+Math.sin(an)*D*q);c.lineTo(x+Math.cos(an)*D*(q+len),y+Math.sin(an)*D*(q+len));c.stroke()}
   c.restore();c.globalAlpha=1
  },
  puerta(w,h,k){ // la hoja se abre, la luz crece y se entra en ella
   veil(w,h,.8*Math.min(1,k/.12));const open=span(k,.18,.62),z=1+1.9*span(k,.5,.88)
   c.globalAlpha=Math.min(1,k/.12);if(k>.08)door(w,h,open,{zoom:z})
   const white=span(k,.58,.8)*.8,dark=span(k,.76,.93);c.fillStyle='rgba(150,124,222,'+white+')';c.fillRect(0,0,w,h);veil(w,h,dark)
  },
  cerrada(w,h,k){ // el pomo no cede
   const a=Math.min(1,k/.14,(1-k)/.18);veil(w,h,.72*a);const j=k>.2&&k<.7?Math.sin(k*95)*h*.008*(1-Math.abs(k-.45)/.25):0
   c.save();c.globalAlpha=a;if(a>.5)door(w,h,0,{dx:j});c.restore()
  },
  iris(w,h,k){ // se abre un iris sobre el personaje
   const r=Math.hypot(w,h)*.56*ease(Math.max(0,Math.min(1,(k-.1)/.5))),x=w/2,y=mid(h)
   const g=c.createRadialGradient(x,y,r*.72,x,y,r+1);g.addColorStop(0,'rgba(6,5,12,0)');g.addColorStop(1,'rgba(6,5,12,1)')
   c.globalAlpha=k>.8?(1-k)/.2:1;c.fillStyle=g;c.fillRect(0,0,w,h)
  },
  choque(w,h,k){ // dos cortes diagonales y líneas de velocidad
   veil(w,h,.5*inOut(k));const a=Math.min(1,k/.16),out=Math.max(0,(k-.78)/.22),slide=(1-ease(a))*w+ease(out)*w
   for(const[side,col]of[[-1,'rgba(38,62,110,.62)'],[1,'rgba(122,30,34,.62)']]){
    c.save();c.translate(side*slide,0);c.fillStyle=col;c.beginPath()
    if(side<0){c.moveTo(0,h*.3);c.lineTo(w*.56,h*.3);c.lineTo(w*.44,h*.7);c.lineTo(0,h*.7)}else{c.moveTo(w,h*.3);c.lineTo(w*.57,h*.3);c.lineTo(w*.45,h*.7);c.lineTo(w,h*.7)}
    c.closePath();c.fill();c.restore()
   }
   c.globalAlpha=.5*inOut(k);c.fillStyle='#ffe9c4'
   for(let i=0;i<46;i++){const y=h*(.3+.4*rnd(i)),len=w*(.05+.16*rnd(i,1)),dir=i%2?1:-1,x=((rnd(i,2)+dir*k*(1.4+rnd(i,3)*2))%1+1)%1*(w+len)-len;c.fillRect(x,y,len,1+rnd(i,4)*1.6)}
   const f=Math.max(0,1-Math.abs(k-.16)/.05);c.globalAlpha=f*.5;c.fillStyle='#fff';c.fillRect(0,0,w,h)
  },
  jefe(w,h,k,t){ // penumbra roja y energía que sale del centro
   const a=inOut(k,.18,.15),x=w/2,y=mid(h),g=c.createRadialGradient(x,y,h*.14,x,y,Math.hypot(w,h)*.55)
   g.addColorStop(0,'rgba(40,0,6,.05)');g.addColorStop(.5,'rgba(60,4,10,.5)');g.addColorStop(1,'rgba(8,0,4,.94)');c.globalAlpha=a;c.fillStyle=g;c.fillRect(0,0,w,h)
   c.globalCompositeOperation='lighter';c.lineCap='round'
   for(let i=0;i<9;i++){
    const beat=Math.floor(t/150)+i*7,life=(t/150)%1,ang=rnd(beat)*6.283,n=9,len=h*(.22+.3*rnd(beat,1));if(rnd(beat,2)<.45)continue
    c.globalAlpha=a*(1-life)*.75;c.strokeStyle=i%3?'#ff5a48':'#ffc2a0';c.lineWidth=1+rnd(beat,3)*2;c.beginPath()
    for(let j=0;j<=n;j++){const d=h*.1+len*j/n,o=(rnd(beat*13+j)-.5)*26;c.lineTo(x+Math.cos(ang)*d-Math.sin(ang)*o,y+Math.sin(ang)*d+Math.cos(ang)*o)}c.stroke()
   }
   c.globalAlpha=1
  },
  rayos(w,h,k,t){ // haces que giran
   const a=inOut(k,.14,.3),x=w/2,y=h*.46,R=Math.hypot(w,h)*.7;veil(w,h,.5*a);c.globalCompositeOperation='lighter'
   for(let i=0;i<16;i++){const an=i*Math.PI/8+t/5200*(i%2?1:-1),wd=.05+.06*rnd(i),g=c.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,'rgba(255,220,140,.3)');g.addColorStop(1,'rgba(255,190,90,0)')
    c.globalAlpha=a*(.4+.6*rnd(i,1));c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(an-wd)*R,y+Math.sin(an-wd)*R);c.lineTo(x+Math.cos(an+wd)*R,y+Math.sin(an+wd)*R);c.fill()}
   for(let i=0;i<70;i++){const p=(rnd(i)+k*(.5+rnd(i,1)))%1;c.globalAlpha=a*(1-p)*.8;c.fillStyle=i%3?'#ffe6a8':'#fff';c.fillRect(w*rnd(i,2)+Math.sin(t/500+i)*10,h*(1-p),2+rnd(i,3)*2,2+rnd(i,3)*2)}
   c.globalAlpha=1
  },
  temblor(w,h,k){ // polvo y cascotes que caen del techo
   const a=inOut(k,.06,.3);veil(w,h,.32*a,'24,16,10')
   for(let i=0;i<90;i++){const p=(rnd(i)+k*(1.2+rnd(i,1)*1.6))%1,size=2+rnd(i,3)*7;c.globalAlpha=a*(.35+.5*rnd(i,4));c.fillStyle=['#8d7d68','#5f5346','#b7a78c'][i%3];c.save();c.translate(w*rnd(i,2),h*p*p);c.rotate(p*9*(rnd(i,5)-.5));c.fillRect(-size/2,-size/2,size,size*.7);c.restore()}
   c.globalAlpha=1
  },
  apagon(w,h,k){ // la luz falla dos veces y se va; al final regresa despacio
   const a=k<.06?.75:k<.13?.25:k<.18?.85:k<.24?.35:k<.72?.94:.94*(1-(k-.72)/.28);veil(w,h,a,'3,3,8')
  },
  glitch(w,h,k,t){ // franjas desplazadas y ruido
   const a=inOut(k,.1,.2),beat=Math.floor(t/90);veil(w,h,.55*a,'16,4,30');c.globalCompositeOperation='lighter'
   for(let i=0;i<22;i++){const s=beat+i*31;if(rnd(s)<.45)continue;c.globalAlpha=a*.22;c.fillStyle=['#a24bff','#36e0ff','#ff4fa8'][i%3];c.fillRect(w*(rnd(s,1)-.2),h*rnd(s,2),w*(.1+.5*rnd(s,3)),2+h*.022*rnd(s,4))}
   for(let i=0;i<5;i++){const p=(k*1.6+i/5)%1;c.globalAlpha=a*(1-p)*.5;c.strokeStyle='#c98aff';c.lineWidth=2;c.beginPath();c.ellipse(w/2,h/2,w*.6*p,h*.6*p,0,0,7);c.stroke()}
   c.globalAlpha=1
  }
 }
 // ---------- cámara ----------
 // Recorrido y acercamiento en curso. Lo consultan MapScene.follow y world.scale.
 function view(){
  if(plano)return plano
  if(!now?.camera)return null
  const k=Math.min(1,(performance.now()-now.t0)/now.ms),path=now.camera;let i=0;while(i<path.length-2&&k>path[i+1].at)i++
  const a=path[i],b=path[i+1]||a,q=ease(Math.max(0,Math.min(1,(k-a.at)/((b.at-a.at)||1))))
  return{x:lerp(a.x,b.x,q),y:lerp(a.y,b.y,q),zoom:lerp(a.zoom||1,b.zoom||1,q)}
 }
 // Sacudida en casillas. Se suma a la cámara al dibujar, no a su posición guardada.
 function shake(power,ms=260){if(!still.matches)shakes.push({power,ms,t0:performance.now()})}
 function offset(t=performance.now()){
  let x=0,y=0;shakes=shakes.filter(s=>t-s.t0<s.ms)
  for(const s of shakes){const k=1-(t-s.t0)/s.ms;x+=Math.sin(t/17+s.t0)*s.power*k;y+=Math.sin(t/13+s.t0*2)*s.power*k}
  return{x,y}
 }
 // ---------- cuándo se muestran ----------
 const busyScreen=()=>!!(world.panel||document.querySelector('dialog[open],#diceFx:not([hidden])'))
 // Una vez por nivel en cada sesión del navegador, y siempre que se cruza una puerta (crossed).
 function arrive(place,me,crossed=false){
  if(!place||!me||(busyScreen()&&!crossed))return release()
  const key='ariadna-llegada-'+seat;let seen=[]
  try{seen=JSON.parse(sessionStorage.getItem(key)||'[]')}catch{}
  if(seen.includes(place.id)&&!crossed)return
  if(play('nivel',{kicker:'Nivel '+place.code,title:place.name,camera:[{x:me.x,y:me.y,zoom:1.5,at:0},{x:me.x,y:me.y,zoom:1,at:.75}]}))try{sessionStorage.setItem(key,JSON.stringify([...new Set([...seen,place.id])]))}catch{}
  else release()
 }
 function battle(fight,map){
  if(busyScreen())return
  const spot=x=>map.tokens.find(t=>t.id===x.token),own=fight.fighters.find(x=>x.seat===seat)?.side||'A',foes=fight.fighters.filter(x=>x.side!==own),boss=foes.find(x=>spot(x)?.radio)||foes.find(x=>x.sprite&&spot(x)),mine=map.tokens.find(t=>t.mine)
  const seen=(boss?[boss]:foes).map(spot).filter(Boolean);if(!mine)return
  const to=seen.length?{x:seen.reduce((n,t)=>n+t.x,0)/seen.length,y:seen.reduce((n,t)=>n+t.y,0)/seen.length}:mine
  const radius=boss&&spot(boss).radio
  const framing=radius?Math.min(1.6,Math.min(innerWidth,innerHeight)*.8/((2*radius+1)*(world.scene?.cell||48))):1.6
  if(boss)play('jefe',{kicker:'Se acerca',title:boss.name,camera:[{...mine,x:mine.x,y:mine.y,zoom:1,at:0},{x:to.x,y:to.y,zoom:framing*.94,at:.3},{x:to.x,y:to.y,zoom:framing,at:.74},{x:mine.x,y:mine.y,zoom:1,at:1}]})
  else play('pelea',{title:'¡Combate!',vs:[fight.fighters.filter(x=>x.side===own),foes],camera:[{x:mine.x,y:mine.y,zoom:1,at:0},{x:(mine.x+to.x)/2,y:(mine.y+to.y)/2,zoom:1.12,at:.4},{x:mine.x,y:mine.y,zoom:1,at:1}]})
 }
 function outcome(fight){if(!busyScreen()){const title=endText(fight);play(title==='Derrota'?'derrota':'victoria',{title})}}
 // Enviada por la dirección (worldMap.cine). Cada una se muestra una vez.
 function receive(x,dm){
  if(!x||x.id===lastSent)return
  lastSent=x.id;if(!dm)play(x.tipo,{title:x.titulo,text:x.texto,sent:true})
 }
 // Caída por un agujero: la cámara baja sobre él, y con la pantalla tapada salta al sitio donde se aparece.
 function fall(from,to,run){
  if(busyScreen())return false
  return play('caida',{text:'El suelo cede. Apareces en otra parte del nivel.',run:()=>{run();setTimeout(()=>now?.kind==='caida'&&shake(.13,420),620)},camera:[{...from,zoom:1,at:0},{...from,zoom:1.7,at:.5},{...to,zoom:1.45,at:.5},{...to,zoom:1,at:1}]})
 }
 // Guiones personales emitidos por llegada.mjs. No ejecutan órdenes de juego.
 let toma=null,pendientes=[],plano=null
 function personales(datos){
  if(director||!world.active||!Array.isArray(datos))return
  pendientes.push(...datos)
  if(!toma)rodar()
 }
 function rodar(){
  const guion=pendientes.shift(),me=worldMap?.tokens.find(t=>t.mine)
  if(!guion||!me||director)return
  finish()
  const capa=document.createElement('canvas')
  capa.width=1280;capa.height=720
  Object.assign(capa.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'9999',touchAction:'none'})
  document.body.append(capa)
  const g=capa.getContext('2d'),inicio=performance.now(),tocados=new Set(),control=new AbortController()
  const sinMovimiento=still.matches||localStorage.getItem('ariadna-cine-reducido')==='1'
  let mantener=null,raf=0
  const cerrar=()=>{
   cancelAnimationFrame(raf);control.abort();capa.remove()
   plano=null;toma=null;shakes=[]
   if(world.scene){world.scene.canvas.style.filter='';world.scene.snap=false}
   if(pendientes.length)rodar()
  }
  toma={cerrar}
  const guardar=e=>{e.preventDefault();e.stopImmediatePropagation()
   if(e.type==='pointerdown'||e.code==='Space'&&e.type==='keydown')mantener??=performance.now()
   if(['pointerup','pointercancel','keyup'].includes(e.type))mantener=null
  }
  for(const k of ['pointerdown','pointerup','pointercancel','keydown','keyup'])window.addEventListener(k,guardar,{signal:control.signal,capture:true})
  function texto(s,y,n=34){
   g.textAlign='center';g.font='bold '+n+'px sans-serif';g.lineWidth=7;g.strokeStyle='#100b19';g.fillStyle='#fff3d0'
   g.strokeText(s,640,y,1160);g.fillText(s,640,y,1160)
  }
  function pintar(ts){
   const t=(ts-inicio)/1000
   if(!world.active||t>(sinMovimiento?2.8:guion.duracion)||(mantener!==null&&ts-mantener>=720))return cerrar()
   g.clearRect(0,0,1280,720)
   let x=0,y=0,zoom=1,barras=0,frase=''
   for(const p of guion.pasos){
    if(sinMovimiento){if(p.tipo==='dice')frase=p.texto;continue}
    if(p.t>t)continue
    const u=p.d?Math.min(1,(t-p.t)/p.d):1,k=ease(u)
    if(p.tipo==='camara'){x=lerp(x,p.x,k);y=lerp(y,p.y,k);zoom=lerp(zoom,p.zoom,k)}
    if(p.tipo==='barras')barras=72*Math.min(1,t*3,(guion.duracion-t)*3)
    if(p.tipo==='sonido'&&!tocados.has(p)){
     tocados.add(p)
     if(['s','a'].includes(p.clave))sfx('paso',p.clave)
     else if(p.clave==='risa')arp([81,78,83,80],.13,{type:'triangle',vol:.08})
     else if(p.clave==='zumbido')tone(120,2,{type:'sine',vol:.08})
     else if(p.clave==='plaza')noise(3,{freq:500,vol:.12})
     else sfx(p.clave)
    }
    if(p.tipo==='sacudida'&&!tocados.has(p)){tocados.add(p);shake(p.fuerza/48,p.d*1000)}
    if(p.tipo==='enfoque'&&world.scene)world.scene.canvas.style.filter=u<1?'blur('+((1-u)*10)+'px)':''
    if(p.tipo==='fundido'){g.fillStyle='#'+p.color;g.globalAlpha=lerp(p.desde,p.hasta,u);g.fillRect(0,0,1280,720);g.globalAlpha=1}
    if(p.tipo==='dice'&&u<1)frase=p.descifrar?[...p.texto].map((c,i)=>i<u*1.5*p.texto.length||c===' '?c:'ΔΩ◆ϟ'[i%4]).join(''):p.texto
    if(p.tipo==='origen'){
     g.fillStyle='#090716';g.fillRect(0,0,1280,720)
     g.save();g.translate(640,320-280*k);g.scale(1-k,1-k)
     for(let i=-8;i<=8;i++)for(let j=-5;j<=5;j++)if(k<.05||Math.abs(i)>1||Math.abs(j)>1)g.drawImage(tileImg('o',i,j),86*i-43,86*j-43,87,87)
     g.restore()
    }
    if(p.tipo==='anda_a'){
     const a=p.desde,b=p.hasta
     if(pelusa.naturalWidth)g.drawImage(pelusa,48,0,48,48,620+lerp(a[0],b[0],k)*65,320+lerp(a[1],b[1],k)*65,42,42)
    }
    if(p.tipo==='puertas'){
     for(const lado of [-1,1]){
      for(let i=-1;i<=1;i++)g.drawImage(tentImg(i+1),580+lado*200,258+i*138,114,114)
      g.fillStyle='#211925';g.fillRect(lado===1?1280:0,0,-lado*640*Math.max(0,1-u*3),720)
     }
    }
    if(p.tipo==='premio'){
     g.fillStyle='#110c22da';g.fillRect(0,0,1280,720)
     g.strokeStyle='#ffd870';g.lineWidth=5;g.beginPath();g.arc(640,320,115,0,Math.PI*2);g.stroke()
     for(let i=0;i<42;i++){const a=i*2.4+u,r=70+(i*13+u*325)%180;g.fillStyle='#ffe595';g.fillRect(640+r*Math.cos(a),320+r*Math.sin(a),4,4)}
     if(bolsa.naturalWidth)g.drawImage(bolsa,572,300,136,136)
     if(u>.24&&libro.naturalWidth)g.drawImage(libro,580,190,120,120)
    }
   }
   if(!sinMovimiento&&guion.id==='Patrulla')grupo.forEach((im,i)=>{
    if(im.naturalWidth)g.drawImage(im,48,0,48,48,440+i*142,215+Math.sin(4*t+i)*4,124,124)
   })
   if(!sinMovimiento)plano={x:me.x+x,y:me.y+y,zoom}
   g.fillStyle='#07050e';g.fillRect(0,0,1280,barras);g.fillRect(0,720-barras,1280,barras)
   texto(frase,610);texto(mantener===null?'Mantén pulsado para omitir':'Omitiendo…',696,18)
   raf=requestAnimationFrame(pintar)
  }
  const pelusa=new Image(),bolsa=new Image(),libro=new Image()
  pelusa.src='/media/chibi/combate/enemigo_21_hoja.png';bolsa.src='/media/items/bag.webp';libro.src='/lore/3c55d1ac879bb42e.webp'
  const grupo=['13','24','01'].map(id=>{
   const img=new Image();img.src='/media/chibi/combate/raza_'+id+'.png';return img
  })
  raf=requestAnimationFrame(pintar)
 }
 return{personales,play,fall,release,skip,reset,shake,offset,view,arrive,battle,outcome,receive,auto,setAuto,get active(){return !!now||!!toma},get kind(){return now?.kind||''},get crossing(){return !!now?.K.cut}}
})()

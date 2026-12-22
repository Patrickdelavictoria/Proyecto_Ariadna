// Luz procedural del mundo (los dos motores). Cada fuente proyecta un polígono de visibilidad sobre la cuadrícula,
// así que las paredes y columnas la tapan. Solo lee el plano que ya recibió el jugador: «?» cuenta como pared.
const luz=(()=>{
 const Q=10            // píxeles del mapa de luz por casilla; al ampliarlo suavizado sale la penumbra
 const RAYS=112, INTO=.8 // la luz entra un poco en la pared para que se vea su cara
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 const sheet=()=>{const el=document.createElement('canvas');return{el,g:el.getContext('2d')}}
 let nube,dark,glow,lamps=new Map(),stamp='',angle=null
 function opaque(s,x,y){
  if(!s.inside(x,y))return true
  const t=s.chr('tiles',x,y),p=s.chr('props',x,y)
  return t==='?'||s.walkT?.[t]?.sight===false||s.walkP?.[p]?.sight===false
 }
 // Distancia que recorre un rayo desde (x, y), en casillas, hasta topar con algo que tapa la vista.
 function ray(s,x,y,a,r){
  const dx=Math.cos(a),dy=Math.sin(a),ox=Math.floor(x),oy=Math.floor(y)
  const sx=Math.sign(dx),sy=Math.sign(dy),ix=dx?Math.abs(1/dx):Infinity,iy=dy?Math.abs(1/dy):Infinity
  let cx=ox,cy=oy,tx=dx>0?(ox+1-x)*ix:dx<0?(x-ox)*ix:Infinity,ty=dy>0?(oy+1-y)*iy:dy<0?(y-oy)*iy:Infinity
  for(;;){
   let t;if(tx<ty){t=tx;cx+=sx;tx+=ix}else{t=ty;cy+=sy;ty+=iy}
   if(t>=r)return r
   if(opaque(s,cx,cy)){
    // Una pared tiene cara iluminable. Donde aún no hay terreno autorizado,
    // terminar la penumbra antes del corte, incluso durante el paso interpolado.
    if(!s.inside(cx,cy)||s.chr('tiles',cx,cy)==='?')return Math.max(0,t-.35)
    return Math.min(r,t+INTO)
   }
  }
 }
 // Traza el contorno iluminado en g, en unidades de casilla con el origen en la fuente.
 function outline(s,g,x,y,r,from=0,arc=Math.PI*2){
  const n=Math.max(8,Math.round(RAYS*arc/(Math.PI*2)));g.beginPath();if(arc<6)g.moveTo(0,0)
  for(let i=0;i<=n;i++){const a=from+arc*i/n,d=ray(s,x,y,a,r);g.lineTo(Math.cos(a)*d,Math.sin(a)*d)}
  g.closePath()
 }
 function fade(g,r,color,stops){const f=g.createRadialGradient(0,0,0,0,0,r);for(const[k,a]of stops)f.addColorStop(k,'rgba('+color+','+a+')');return f}
 // Las lámparas no se mueven: su mancha de luz se calcula una vez por plano.
 function lamp(s,x,y,color,r){
  const key=x+','+y+color;let o=lamps.get(key);if(o?.stamp===stamp)return o
  // Cambió el plano: solo se recalcula si cambió algo a su alrededor.
  const near=s.region(Math.floor(x-r),Math.floor(y-r),Math.ceil(x+r),Math.ceil(y+r));if(o?.near===near){o.stamp=stamp;return o}
  const size=Math.ceil(r*2*Q),cut=sheet(),tint=sheet()
  for(const[k,rgb,stops]of[[cut,'0,0,0',[[0,1],[.45,.72],[1,0]]],[tint,hex(color).join(','),[[0,.55],[.35,.26],[1,0]]]]){
   k.el.width=k.el.height=size;k.g.setTransform(Q,0,0,Q,size/2,size/2);outline(s,k.g,x+.5,y+.5,r);k.g.fillStyle=fade(k.g,r,rgb,stops);k.g.fill()
  }
  if(lamps.size>=256)lamps.delete(lamps.keys().next().value)
  lamps.set(key,o={cut:cut.el,tint:tint.el,r,size,near,stamp});return o
 }
 const flicker=(x,y,k,now)=>{
  if(still.matches)return 1
  const h=cellHash(x,y)
  if(typeof vidaLobby!=="undefined"&&vidaLobby.focos.has(x+","+y))return .55+.4*Math.sin(now/140+h)
  if(k==='L')return h%7===0&&Math.sin(now/67+h)+Math.sin(now/211+h*3)>1.25?.2:1 // solo algunas fluorescentes fallan
  if('y9gF'.includes(k))return .88+.08*Math.sin(now/130+h)+.05*Math.sin(now/71+h*2)
  if('aqJe'.includes(k))return .8+.2*Math.sin(now/620+h)
  if(k==='x'||k==='TN'||k==='TO'||k==='TP')return h%11===0&&Math.sin(now/53+h)+Math.sin(now/173+h*5)>1.3?.35:.95+.05*Math.sin(now/90+h) // neón: zumba y alguno parpadea
  return 1
 }
 // pos: casilla (con decimales) del jugador. ambient: oscuridad fuera de toda luz, de 0 a 1.
 function draw(s,c,cell,now,pos,dir,{lit=false,globe=0,ambient=.56,total=false}={}){
  const d=s.data,plan=d.place+'|'+d.shape+'|'+d.cols
  if(plan!==stamp){if(!stamp.startsWith(d.place+'|'))lamps.clear();stamp=plan}
  dark||=sheet();glow||=sheet()
  const x0=s.cam.x/cell,y0=s.cam.y/cell,w=Math.ceil(s.w/cell*Q)+1,h=Math.ceil(s.h/cell*Q)+1
  for(const k of[dark,glow]){if(k.el.width!==w||k.el.height!==h){k.el.width=w;k.el.height=h}k.g.setTransform(1,0,0,1,0,0);k.g.globalAlpha=1;k.g.globalCompositeOperation='source-over';k.g.clearRect(0,0,w,h)}
  const D=dark.g,G=glow.g
  D.fillStyle='rgba(7,5,17,'+ambient+')';D.fillRect(0,0,w,h);D.globalCompositeOperation='destination-out';G.globalCompositeOperation='lighter'
  const R=3.4
  for(let y=Math.max(0,Math.floor(y0-R));y<=Math.min(d.rows-1,y0+s.h/cell+R);y++)for(let x=Math.max(0,Math.floor(x0-R));x<=Math.min(d.cols-1,x0+s.w/cell+R);x++){
   const p=s.chr('props',x,y),t=s.chr('tiles',x,y),pl=s.walkP?.[p]?.light,col=pl||s.walkT?.[t]?.light;if(!col)continue
   const o=lamp(s,x,y,col,R),k=flicker(x,y,pl?p:'T'+t,now),px=(x+.5-x0)*Q-o.size/2,py=(y+.5-y0)*Q-o.size/2
   const neon=pl?p==='x'||p==='r':t==='N'||t==='O'||t==='P' // el neón tiñe más fuerte que una lámpara
   D.globalAlpha=.74*k;D.drawImage(o.cut,px,py);G.globalAlpha=(neon?.75:.3)*k;G.drawImage(o.tint,px,py)
  }
  // El jugador: claridad alrededor y, con la linterna, un haz hacia donde mira.
  // Oscuridad ambiental en las manchas de bruma. Solo se consulta el
  // rectángulo visible y se compone antes de la linterna y la luz del jugador.
  if(cell>=8){
   if(!nube){
    nube=sheet();nube.el.width=nube.el.height=4*Q
    const g=nube.g.createRadialGradient(2*Q,2*Q,0,2*Q,2*Q,2*Q)
    g.addColorStop(0,'#170f30');g.addColorStop(1,'#170f3000')
    nube.g.fillStyle=g;nube.g.fillRect(0,0,4*Q,4*Q)
   }
   D.globalCompositeOperation='source-over'
   for(let y=Math.max(0,Math.floor(y0)-1);y<=Math.min(d.rows-1,y0+s.h/cell+1);y++)
    for(let x=Math.max(0,Math.floor(x0)-1);x<=Math.min(d.cols-1,x0+s.w/cell+1);x++){
     if(s.chr('tiles',x,y)!=='j')continue
     const phase=still.matches?0:now/1800+x*.6+y*.35
     D.globalAlpha=(.26+.105*Math.sin(phase))*(total?.2:1)
     D.drawImage(nube.el,(x-x0-1.5)*Q,(y-y0-1.5)*Q)
    }
   D.globalCompositeOperation='destination-out'
  }
  const bruma=s.chr('tiles',Math.floor(pos.x+.5),Math.floor(pos.y+.5))==='j'
  // El círculo sigue la posición interpolada. Suavizar cambios entre lámparas y bruma.
  const target=bruma?(lit?3:2.1):Math.max(d.sight||3.6,lit?4.4:0)
  const prev=s.lightRadius
  const r=still.matches||!prev||prev.place!==d.place?target:
   target+(prev.r-target)*Math.exp(-Math.max(0,now-prev.at)/120)
  s.lightRadius={r,place:d.place,at:now}
  const ox=(pos.x+.5-x0)*Q,oy=(pos.y+.55-y0)*Q
  const spot=(g,rr,from,arc,color,stops,alpha)=>{g.save();g.globalAlpha=alpha;g.setTransform(Q,0,0,Q,ox,oy);outline(s,g,pos.x+.5,pos.y+.55,rr,from,arc);g.fillStyle=fade(g,rr,color,stops);g.fill();g.restore()}
  if(!total)spot(D,r,0,Math.PI*2,'0,0,0',[[0,1],[.55,.94],[.8,.52],[1,0]],1)
  if(globe){spot(D,globe+.5,0,Math.PI*2,'0,0,0',[[0,1],[.7,.85],[1,0]],1);spot(G,globe,0,Math.PI*2,'255,240,200',[[0,.3],[.5,.14],[1,0]],.8)}
  if(lit){
   const want=({arriba:-Math.PI/2,abajo:Math.PI/2,derecha:0,izquierda:Math.PI})[dir]??Math.PI/2
   if(angle===null||still.matches)angle=want
   angle+=Math.atan2(Math.sin(want-angle),Math.cos(want-angle))*.2
   for(const[half,a]of[[.62,.45],[.46,.6],[.3,.6]]){
    spot(D,bruma?4:7.4,angle-half,half*2,'0,0,0',[[0,1],[.6,.75],[1,0]],a)
    spot(G,bruma?3.8:7.2,angle-half,half*2,'255,214,140',[[0,.34],[.5,.16],[1,0]],a)
   }
  }else angle=null
  if(s.lightingOnly()){
   // Fundir el límite de las sombras con la oscuridad. Se procesa el mapa de
   // luz pequeño, nunca el lienzo a resolución de pantalla ni la malla de niebla.
   D.save();D.setTransform(Q,0,0,Q,ox,oy)
   outline(s,D,pos.x+.5,pos.y+.55,r,0,Math.PI*2)
   D.rect(-ox/Q-2,-oy/Q-2,w/Q+4,h/Q+4)
   D.globalCompositeOperation='source-over';D.globalAlpha=1
   D.fillStyle='#090911';D.filter='blur(3px)';D.fill('evenodd');D.restore()
  }else if(d.sight&&!total&&!arena.combat){
   D.globalCompositeOperation='source-over';D.globalAlpha=1
   const edge=D.createRadialGradient(ox,oy,r*Q*.55,ox,oy,r*Q*1.12)
   edge.addColorStop(0,'#09081900');edge.addColorStop(1,'#09081988')
   D.fillStyle=edge;D.fillRect(0,0,w,h)
  }
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
  c.drawImage(dark.el,s.cam.x,s.cam.y,w*cell/Q,h*cell/Q)
  c.globalCompositeOperation='screen';c.drawImage(glow.el,s.cam.x,s.cam.y,w*cell/Q,h*cell/Q)
  c.restore()
 }
 return{draw,ray,opaque}
})()

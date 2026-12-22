// Piezas de nivel: dibujo en pixel art de 48 × 48 (la misma resolución que los chibis), generado aquí mismo
// sin archivos; módulos para estampar y el generador de niveles por tema. Las reglas de cada pieza (si se pisa,
// si deja ver) vienen del servidor (src/tiles.js) en worldMap.defs; aquí solo se dibujan.
// Paredes al estilo de los MMORPG vistos desde arriba: si debajo hay suelo se ve su cara (papel tapiz, zócalo),
// y si no, su parte de arriba, con un filo claro donde termina.
const TILE_PX=48
const tileArt={}
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const cellHash=(x,y)=>((x*73856093)^(y*19349663))>>>0
// ---------- utilidades de dibujo ----------
const hex=c=>{const n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255]}
function canvas(w=TILE_PX,h=TILE_PX){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=false;return[c,g]}
function art(g,seed){
 const R=rng(seed)
 const px=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 // Base con grano: cada píxel varía un poco de brillo (y algo de tono) alrededor del color.
 const grain=(x0,y0,w,h,col,amt=10,warm=0)=>{const[r,gg,b]=hex(col),d=g.getImageData(x0,y0,w,h),a=d.data;for(let i=0;i<a.length;i+=4){const n=(R()-.5)*2*amt,t=(R()-.5)*warm;a[i]=r+n+t;a[i+1]=gg+n;a[i+2]=b+n-t;a[i+3]=255}g.putImageData(d,x0,y0)}
 // Mancha suave (degradado), para humedad y suciedad.
 const blot=(x,y,rx,ry,col,alpha=.35)=>{const[r,gg,b]=hex(col);g.save();g.translate(x,y);g.scale(1,ry/rx);const gr=g.createRadialGradient(0,0,0,0,0,rx);gr.addColorStop(0,`rgba(${r},${gg},${b},${alpha})`);gr.addColorStop(.7,`rgba(${r},${gg},${b},${alpha*.6})`);gr.addColorStop(1,`rgba(${r},${gg},${b},0)`);g.fillStyle=gr;g.fillRect(-rx,-rx,rx*2,rx*2);g.restore()}
 const line=(x0,y0,x1,y1,col,w=1)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()}
 const box=(x,y,w,h,col,light,dark,out='#1d1a14')=>{px(x-1,y-1,w+2,h+2,out);px(x,y,w,h,col);if(light){px(x,y,w,1,light);px(x,y,1,h,light)}if(dark){px(x,y+h-1,w,1,dark);px(x+w-1,y,1,h,dark)}}
 const ell=(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()}
 return{R,px,grain,blot,line,box,ell}
}
// ---------- suelos ----------
function paintTile(k,variant){
 const[c,g]=canvas(),{R,px,grain,blot,line,box,ell}=art(g,k.charCodeAt(0)*977+variant*131+7),S=TILE_PX
 switch(k){
  case 'A':case 'B':case 'C':case 'D':case 'E':case 'F':case 'G':case 'H':{
   const i='ABCDEFGH'.indexOf(k)
   box(0,0,48,48,'#5c332b','#c78d53','#291724','#271221')
   box(3,3,42,42,['#265984','#763354','#a14f20','#933820','#bf2836','#654236','#43354b','#254363'][i],'#fbe3a1','#673f22','#e1ae62')
   const mask=[
    [8,8,0,24,8,8,28],[0,64,94,127,127,65,0],[42,84,42,0,127,62,28],[96,32,63,30,31,0,18],
    [8,28,28,127,28,28,8],[8,42,107,42,8,62,127],[8,42,62,119,62,42,8],[8,62,127,107,62,28,8]
   ][i]
   mask.forEach((bits,j)=>{for(let n=0;n<7;n++)if(bits&(64>>n))px(10+n*4,10+j*4,4,4,'#fff5df')})
   break}
  case 'u':case 'v':{
   grain(0,0,48,48,k==='u'?'#894b61':'#bd6742',8)
   px(0,0,48,2,'#522f3877');px(0,0,2,48,'#522f3877')
   for(const x of [3,42])for(const y of [3,42])px(x,y,3,3,'#ffca77')
   break}
  case 'f':{
   grain(0,0,48,48,'#d4aa54',8,5)
   for(const x of [0,45])for(const y of [0,45])px(x,y,3,3,'#866034')
   px(21,23,6,2,'#efcb76');px(23,21,2,6,'#efcb76')
   break}
  case 'j':grain(0,0,48,48,'#62564e',10);blot(24,23,32,29,'#262038',.68);break
  case 'a':{ // alfombra amarilla del Nivel 0: fibra con un patrón de rombos apenas visible
   grain(0,0,S,S,'#b9a04a',9,6)
   g.globalAlpha=.08;for(let y=0;y<S;y+=12)for(let x=(y/12%2)*6;x<S;x+=12){px(x+5,y+2,2,2,'#4a3a10');px(x+3,y+4,6,1,'#4a3a10')}g.globalAlpha=1
   if(variant===3)blot(14+R()*20,14+R()*20,9,6,'#7a6320',.25)
   if(variant===1)for(let i=0;i<3;i++)px(R()*44,R()*44,2,1,'#e6d48a')
   break}
  case 'm':grain(0,0,S,S,'#a99341',9,6);blot(24,24,30,24,'#6b5820',.32);blot(14+R()*20,14+R()*20,14,10,'#5a4816',.25);for(let i=0;i<5;i++)px(R()*44,R()*44,2,1,'#f1e3a0');break
  case 'o':grain(0,0,S,S,'#8f8c84',7);for(const[x,y,t]of[[0,0,'#96938a'],[24,24,'#96938a'],[24,0,'#86837b'],[0,24,'#86837b']]){g.globalAlpha=.6;px(x,y,24,24,t);g.globalAlpha=1}px(0,23,S,1,'#6f6c65');px(23,0,1,S,'#6f6c65');px(0,0,S,1,'#a3a097');break
  case 'c':grain(0,0,S,S,'#7e7e79',13);for(let i=0;i<10;i++)px(R()*46,R()*46,2,2,'#5f5f5b');if(variant===2){line(8,30,22,26,'#55554f');line(22,26,30,32,'#55554f')}if(variant===0)blot(30,14,8,5,'#5a5a55',.25);break
  case 'b':grain(0,0,S,S,'#e1e6e8',4);for(let i=0;i<S;i+=12){px(i,0,1,S,'#b5c0c6');px(0,i,S,1,'#b5c0c6')}for(let y=1;y<S;y+=12)for(let x=1;x<S;x+=12)px(x,y,3,1,'#f8fbfc');break
  case 'r':px(0,0,S,S,'#2c3036');for(let y=3;y<S;y+=8)for(let x=3;x<S;x+=8){box(x,y,5,5,'#0e1013','#4a525b','#15181c','#0a0b0d')}px(0,0,S,2,'#5b636c');px(0,S-2,S,2,'#1b1e22');break
  case 'n':grain(0,0,S,S,'#4e7d3a',12,6);for(let i=0;i<60;i++){const x=R()*S,y=R()*S;line(x,y,x+(R()-.5)*3,y-3-R()*3,R()<.5?'#6aa34e':'#3c6a2c')}break
  case 't':grain(0,0,S,S,'#6e5236',12,8);for(let i=0;i<9;i++){const x=R()*44,y=R()*44;ell(x,y,2,1.5,'#8d7458');px(x-1,y+1,2,1,'#4a3622')}break
  case 'h':grain(0,0,S,S,'#4f90ab',6);g.globalAlpha=.35;for(let y=6+variant*3;y<S;y+=11){line(4,y,18,y-1,'#cde9f2');line(26,y+4,42,y+3,'#cde9f2')}g.globalAlpha=1;break
  case 'p':grain(0,0,S,S,'#1d4b70',6);g.globalAlpha=.3;for(let y=8+variant*2;y<S;y+=13)line(6+variant*3,y,30+variant*3,y-1,'#6fa8cf');g.globalAlpha=1;break
  case 'x':px(0,0,S,S,'#040406');if(variant)for(let i=0;i<3;i++)px(R()*46,R()*46,1,1,'#2a2640');break
  case 'd':grain(0,0,S,S,'#b9a04a',8);box(6,2,36,44,'#7a5230','#9a6a40','#5a3a20','#2a1a0c');px(10,6,28,17,'#86603a');px(10,26,28,16,'#86603a');px(11,7,26,1,'#a77a4a');px(11,27,26,1,'#a77a4a');box(33,22,3,4,'#e1c36b',null,'#a88d3a','#5a4a1a');break
  case 'e':grain(0,0,S,S,'#1d4026',6);px(0,0,S,4,'#2f6b3a');g.fillStyle='#8df59b';g.beginPath();g.moveTo(12,18);g.lineTo(26,18);g.lineTo(26,11);g.lineTo(38,24);g.lineTo(26,37);g.lineTo(26,30);g.lineTo(12,30);g.closePath();g.fill();break
  case 's':{ // Entarimado continuo, sin hiladas de mampostería.
   grain(0,0,S,S,'#c6965e',6,4)
   for(let x=0;x<S;x+=16){
    px(x,0,1,S,'#987047');px(x+1,0,1,S,'#ddb478')
    for(let i=0;i<8;i++)px(x+3+Math.floor(R()*12),Math.floor(R()*44),1,3+Math.floor(R()*18),i%2?'#bb8952':'#d6a66a')
    px(x+4,4,2,2,'#8a6842');px(x+4,6,2,1,'#f3c58b')
   }
   break}
  case 'z':{ // damero blanco y negro del diner (Nivel 6), con brillo de neón
   for(let y=0;y<S;y+=12)for(let x=0;x<S;x+=12)px(x,y,12,12,((x+y)/12)%2?'#1c1822':'#ece6f0')
   g.globalAlpha=.16;px(0,0,S,S,variant%2?'#ff5fc8':'#5fd8ff');g.globalAlpha=1
   for(let i=0;i<3;i++)px(R()*44,R()*44,3,1,'#ffffff')
   break}
  case 'i':{grain(0,0,S,S,'#5d6062',10);blot(10+R()*28,10+R()*28,16,10,'#2c3a44',.35);if(variant===1){g.globalAlpha=.14;line(6+R()*30,4,12+R()*30,44,'#c9d6dc',2);g.globalAlpha=1}for(let i=0;i<8;i++)px(R()*46,R()*46,2,2,'#4a4c4e');break}
  default:px(0,0,S,S,'#16140f')
 }
 return c
}
// Arte definitivo de las piezas: media/piezas.png, con la cuadrícula de la plantilla de Tiled (16 columnas de 48 × 48;
// suelos y paredes del 0 al 61 en el orden de tiled.js, objetos desde el 64). La casilla vacía sigue con el dibujo automático.
const pieceArt=(()=>{
 const own={},ABC='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',img=typeof Image==='function'?new Image():{}
 img.onload=()=>{
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0)
  for(let id=0;id<128&&(id%16+1)*48<=img.width&&(Math.floor(id/16)+1)*48<=img.height;id++){
   const x=id%16*48,y=Math.floor(id/16)*48,k=ABC[id%64];if(!k)continue
   if(!g.getImageData(x,y,48,48).data.some((v,i)=>i%4===3&&v>8))continue
   const[cell,cg]=canvas();cg.drawImage(c,x,y,48,48,0,0,TILE_PX,TILE_PX);own[(id<64?'t':'p')+k]=cell
  }
  for(const o of[tileArt,propArt])for(const key in o)delete o[key]
  for(const s of[typeof mapScene!=='undefined'&&mapScene,typeof world!=='undefined'&&world.scene])if(s){s._chunkKey='';s._ov=null}
 }
 if(typeof document!=='undefined')img.src='/media/piezas.png'
 return own
})()
function tileImg(k,x,y){if(pieceArt['t'+k])return pieceArt['t'+k];const v=cellHash(x,y)%4,key=k+v;return tileArt[key]||(tileArt[key]=paintTile(k,v))}
// Puerta de pie sobre su casilla, con bisagra: la hoja gira hacia dentro del vano y deja ver el piso. open: 0 a 1.
// «d» es interior y «J» tapa el portal a otro nivel. eje: «h» si la pared va a lo ancho y «v» si va a lo alto.
// otra: la bisagra va en el lado contrario (la segunda hoja de una puerta doble).
function doorLeaf(c,k,x,y,s,open,{eje='h',piso=null,otra=false}={}){
 const u=s/48,d=k==='d',a=open*1.48,co=Math.cos(a),si=Math.sin(a)
 const col=d?{marco:'#4a2e18',luz:'#a77a4a',hoja:'#86603a',hondo:'#5a3a20',canto:'#c0925c',pomo:'#e1c36b'}:{marco:'#24163e',luz:'#7d5ee0',hoja:'#3f2a68',hondo:'#1d1233',canto:'#8f78d8',pomo:'#d4af37'}
 const box=(px,py,w,h,f)=>{c.fillStyle=f;c.fillRect(x+px*u,y+py*u,w*u,h*u)}
 // La hoja va de la bisagra (hx, hy) a su borde libre (fx, fy), con H de alto. Se dibuja de frente o de lado según gire.
 const hoja=(hx,hy,fx,fy,H)=>{
  const punto=(p,q)=>[x+(hx+(fx-hx)*p)*u,y+(hy+(fy-hy)*p-H*(1-q))*u]
  const cara=(p0,q0,p1,q1,f)=>{c.fillStyle=f;c.beginPath();for(const [n,[p,q]] of [[p0,q0],[p1,q0],[p1,q1],[p0,q1]].entries())c[n?'lineTo':'moveTo'](...punto(p,q));c.closePath();c.fill()}
  // Canto: el grosor de la hoja, que es lo único que se ve cuando queda de perfil.
  c.fillStyle=col.canto;c.beginPath();for(const [n,[px,py]] of [punto(0,0),punto(1,0),punto(1,1),punto(0,1)].entries())c[n?'lineTo':'moveTo'](px+(n===0||n===3?-1.5:2.5)*(fx<hx?-1:1)*u,py);c.closePath();c.fill()
  cara(0,0,1,1,col.hoja)
  for(const[q0,q1]of[[.06,.46],[.54,.94]]){cara(.14,q0,.86,q1,col.hondo);cara(.2,q0+.04,.86,q1,col.luz);cara(.24,q0+.07,.82,q1-.03,col.hoja)}
  cara(.8,.48,.93,.56,col.pomo)
 }
 c.save();c.imageSmoothingEnabled=false
 if(d&&piso)c.drawImage(piso,Math.floor(x),Math.floor(y),Math.ceil(s)+1,Math.ceil(s)+1)
 if(eje==='v'){
  // Se ve de canto al estar cerrada. Al abrirse queda de frente, pegada a la pared de arriba.
  box(13,0,22,48,'rgba(0,0,0,.16)');box(15,0,18,4,col.marco);box(15,44,18,4,col.marco)
  if(otra)hoja(24,46,24+26*si,46-38*co,27);else hoja(24,8,24+26*si,8+38*co,27)
 }else{
  if(d){
   box(0,0,10,48,col.marco);box(38,0,10,48,col.marco);box(8,4,2,44,col.luz);box(38,4,2,44,col.luz)
   box(10,6,28,42,'rgba(0,0,0,.2)');box(10,6,28,9,'rgba(0,0,0,.28)')
  }
  const[l,t,w,h]=d?[10,6,28,40]:[12,4,24,40]
  c.save();c.beginPath();c.rect(x+l*u,y+t*u,w*u,h*u);c.clip()
  if(otra)hoja(l+w,t+h,l+w-w*co,t+h-13*si,h);else hoja(l,t+h,l+w*co,t+h-13*si,h);c.restore()
  if(d){box(0,0,48,6,col.marco);box(0,5,48,1,col.luz)}
 }
 c.restore()
}
// ---------- paredes ----------
const WALL={
 w:{top:'#8c7c46',trim:'#eadb98',face:'#d9c97c'},k:{top:'#3e3e3b',trim:'#8a8a84',face:'#6c6c68'},l:{top:'#98a3a9',trim:'#f1f6f8',face:'#d5dde1'},
 q:{top:'#4f2a1e',trim:'#a5674e',face:'#8a4a34'},g:{top:'#9fc9d8',trim:'#eef9fc',face:'#8fc6d8'},
 y:{top:'#8b8e93',trim:'#c9ccd0',face:'#73777d'},
 N:{top:'#98a3a9',trim:'#f1f6f8',face:'#d5dde1'},O:{top:'#98a3a9',trim:'#f1f6f8',face:'#d5dde1'},P:{top:'#98a3a9',trim:'#f1f6f8',face:'#d5dde1'}
}
// Cara de la pared (lo que se ve de frente), en un lienzo de 48 de alto.
function wallFace(k,variant){
 const[c,g]=canvas(),{R,px,grain,line,box}=art(g,k.charCodeAt(0)*31+variant),S=TILE_PX,W=WALL[k]
 switch(k){
  case 'w':grain(0,0,S,S,W.face,5,4);for(let x=3;x<S;x+=8){g.globalAlpha=.35;px(x,0,2,S,'#c3b166');g.globalAlpha=1}for(let y=6;y<S-8;y+=10)for(let x=(y/10%2)*4+1;x<S;x+=8){g.globalAlpha=.25;px(x,y,2,2,'#a89650');g.globalAlpha=1}if(variant===2){g.globalAlpha=.18;px(10+R()*20,6,8,30,'#7a6a30');g.globalAlpha=1}px(0,S-7,S,7,'#6e5532');px(0,S-7,S,1,'#93744a');px(0,S-1,S,1,'#3a2a14');break
  case 'k':grain(0,0,S,S,W.face,10);for(let y=0;y<S;y+=12){px(0,y,S,1,'#4f4f4c');for(let x=(y/12%2)*12;x<S;x+=24)px(x,y,1,12,'#4f4f4c')}px(0,S-4,S,4,'#4a4a47');break
  case 'l':grain(0,0,S,S,W.face,3);for(let i=0;i<S;i+=8){px(i,0,1,S,'#aab5bc');px(0,i,S,1,'#aab5bc')}px(0,S-5,S,5,'#7d8a92');break
  // Azulejo con neón de los 80. Solo se ve la parte de abajo del lienzo (de y = 16 en adelante).
  case 'N':case 'O':case 'P':{grain(0,0,S,S,W.face,3);for(let i=0;i<S;i+=8){px(i,0,1,S,'#aab5bc');px(0,i,S,1,'#aab5bc')}px(0,S-5,S,5,'#7d8a92')
   const t=(w,col,a,f)=>{g.globalAlpha=a;g.strokeStyle=col;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();f();g.stroke();g.globalAlpha=1}
   const capas=(f,c,h)=>{t(10,c,.18,f);t(5,c,.45,f);t(3,c,1,f);t(1,h,1,f)}
   if(k==='N'){g.globalAlpha=.3;px(0,22,S,14,'#ff3df2');g.globalAlpha=1;capas(()=>{g.moveTo(-2,29);g.lineTo(S+2,29)},'#ff3df2','#ffd9fb')}
   if(k==='O'){g.globalAlpha=.3;px(0,20,S,18,'#33e8ff');g.globalAlpha=1;capas(()=>{g.moveTo(-2,34);for(let x=0;x<=S;x+=12)g.lineTo(x+6,x%24?34:24);g.lineTo(S+2,34)},'#33e8ff','#e3fdff')}
   if(k==='P'){box(4,18,40,24,'#140c22','#2a1a40','#0a0612','#05030a')
    capas(()=>g.rect(7,21,34,18),'#ff3df2','#ffd9fb')
    capas(()=>{g.moveTo(14,26);g.lineTo(15,35);g.lineTo(25,35);g.lineTo(26,26);g.closePath();g.moveTo(26,28);g.quadraticCurveTo(31,30,26,33)},'#33e8ff','#e3fdff')
    capas(()=>{g.moveTo(31,25);g.lineTo(37,25);g.moveTo(31,30);g.lineTo(37,30);g.moveTo(31,35);g.lineTo(37,35)},'#ffe36b','#fff6c9')}
   break}
  case 'q':grain(0,0,S,S,W.face,8,6);for(let y=0;y<S;y+=8){px(0,y,S,1,'#5e3123');for(let x=(y/8%2)*8;x<S;x+=16)px(x,y,1,8,'#5e3123')}px(0,S-4,S,4,'#4a2418');break
  case 'y':grain(0,0,S,S,W.face,6);for(let x=2;x<S;x+=4){g.globalAlpha=.25;px(x,4,1,S-10,'#5a5e63');g.globalAlpha=1}px(0,0,S,3,'#b8bcc1');px(0,S-6,S,6,'#4a4d52');px(0,S-6,S,1,'#9aa0a6');break
  case 'g':g.globalAlpha=.75;px(0,0,S,S,W.face);g.globalAlpha=1;line(8,4,8,40,'#eef9fc',3);line(14,4,14,22,'#eef9fc',1);px(0,0,S,2,'#5b8fa3');px(0,S-3,S,3,'#5b8fa3');px(23,0,2,S,'#5b8fa3');break
 }
 return c
}
// mask: 1 = arriba no es pared, 2 = derecha, 4 = abajo, 8 = izquierda. face: si se ve la cara (debajo hay suelo).
function wallImg(k,x,y,mask,face){
 if(pieceArt['t'+k])return pieceArt['t'+k]
 const v=cellHash(x,y)%3,key='W'+k+mask+(face?'f':'t')+v;if(tileArt[key])return tileArt[key]
 const[c,g]=canvas(),S=TILE_PX,W=WALL[k]||WALL.w,top=face?Math.round(S*.34):S
 art(g,k.charCodeAt(0)+mask*7+v).grain(0,0,S,top,W.top,5,3)
 g.fillStyle=W.trim;if(mask&1)g.fillRect(0,0,S,3);if(mask&8)g.fillRect(0,0,3,top);if(mask&2)g.fillRect(S-3,0,3,top);if(face)g.fillRect(0,top-3,S,3);else if(mask&4)g.fillRect(0,S-3,S,3)
 g.fillStyle='rgba(0,0,0,.18)';if(!(mask&1))g.fillRect(0,0,S,2)
 if(face){g.drawImage(wallFace(k,v),0,S-(S-top),S,S-top,0,top,S,S-top);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,top,S,2)}
 return tileArt[key]=c
}
// ---------- objetos de escenario ----------
const FLAT_PROPS='LIW5Q6KVgedx' // sin sombra (están en el suelo o en el techo)
function paintProp(k){
 const[c,g]=canvas(),{R,px,grain,blot,line,box,ell}=art(g,k.charCodeAt(0)*53+3),S=TILE_PX
 if(!FLAT_PROPS.includes(k)){g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.ellipse(24,42,18,5,0,0,7);g.fill()}
 switch(k){
  case 'L':g.globalAlpha=.32;box(8,18,32,12,'#fffbe6','#ffffff','#e8dfaa','#a8a490');g.globalAlpha=1;break // panel del techo, apenas visible
  case 's':g.drawImage(selloAlianza(),0,0,48,48);break
  case 'm':case 'i':case 'f':{
   box(3,13,42,28,'#844126','#c38446','#4a1f1e','#261627')
   box(1,6,46,11,'#873137','#ffcc66','#5b2436','#231322')
   for(let x=4;x<44;x+=10)px(x,7,5,8,'#ffe5ac')
   box(10,15,28,24,({m:'#235451',i:'#bc3340',f:'#883624'})[k],null,null,'#edb859')
   const icon={m:['1100000','0100000','0111111','0011110','0011110','0000000','0010010'],i:['001100','001100','111111','111111','001100','001100'],f:['0101010','1010100','0101010','0000000','1111111','0111110','0011100']}[k]
   icon.forEach((row,y)=>[...row].forEach((p,x)=>{if(p==='1')px(14+x*3,17+y*3,3,3,'#fff2ce')}))
   break}
  case 'R':{ // Misma casilla sólida, con zócalo y remate como las paredes del Lobby.
   box(5,34,38,10,'#765535','#b99860','#473427')
   box(9,11,30,27,'#b89252','#fae39a','#7d542e')
   px(12,15,18,21,'#d3ad61');px(31,15,6,22,'#906636')
   px(10,14,28,4,'#78572e');px(12,35,18,1,'#f8d888')
   box(5,4,38,11,'#ab8248','#ffe798','#67452b')
   box(6,3,36,8,'#dfbe77','#fff0aa','#886538')
   break}
  case 'O':{
   box(7,7,34,34,'#28202a','#745236','#160f1b')
   for(let i=0;i<14;i++){px(10+i,23-i,2,3,'#fff1aa');px(10+i,23+i,2,3,'#bd8538');px(24+i,10+i,2,3,'#fff1aa');px(24+i,36-i,2,3,'#bd8538')}
   px(22,17,4,14,'#ffda76');px(17,22,14,4,'#ffda76');break}
  case 'I':{
   box(5,8,38,32,'#872934','#ec7970','#490e25')
   box(8,11,32,25,'#bd4040','#ff9580','#862525')
   px(21,14,6,19,'#fff2cf');px(14,20,20,6,'#fff2cf')
   for(const x of [8,36])px(x,37,4,3,'#f3bd66');break}
  case 'c':{
   for(const x of [9,34])box(x,37,5,6,'#322633','#6a5660','#211825')
   box(5,12,38,25,'#59616b','#bcbdad','#293039')
   for(let i=0;i<6;i++){const x=8+i*5;box(x,6+i%3*2,4,19,i%2?'#ca9d58':'#96744d','#fff0b3','#6f5032');px(x,11+i%3*2,4,3,'#fff8da')}
   box(5,22,38,14,'#65747d','#b7bdb2','#3a4348');px(19,26,10,3,'#ebd9a6');break}
  case 'C':box(8,2,32,42,'#d8c77a',null,null,'#3a2e14');px(8,2,32,9,'#8c7c46');px(8,2,32,2,'#eadb98');px(8,10,32,1,'#eadb98');for(let y=14;y<36;y+=8)for(let x=(y/8%2)*5+10;x<38;x+=10){g.globalAlpha=.45;px(x+2,y,2,1,'#a8924c');px(x+1,y+1,4,1,'#a8924c');px(x+2,y+2,2,2,'#a8924c');px(x,y+2,1,1,'#a8924c');px(x+5,y+2,1,1,'#a8924c');g.globalAlpha=1}px(36,11,4,27,'#b8a660');px(8,38,32,6,'#6e5532');px(8,38,32,1,'#93744a');break
  case 'D':box(3,16,42,16,'#8a5f38','#a8774a','#6a4528','#2a1a0c');px(4,32,40,8,'#6a4528');px(5,40,4,4,'#3b2616');px(39,40,4,4,'#3b2616');box(16,5,16,12,'#2c3036',null,null,'#111');px(18,7,12,8,'#5f8fb3');px(22,17,4,2,'#2c3036');box(34,20,8,6,'#f2f2ee',null,'#cfcfc8','#888');break
  case 'S':ell(24,38,11,3,'#222');box(15,10,18,14,'#3c4048','#555b65','#2a2d33','#111');box(13,24,22,8,'#30333a','#474c55','#23252a','#111');px(23,32,2,6,'#222');break
  case 'A':box(12,2,24,42,'#7f858c','#a3a9af','#5e636a','#22262a');for(const y of[6,19,32]){box(15,y,18,10,'#8d939a','#b2b8be','#6a7076','#3a3e43');px(21,y+4,6,2,'#3a3e43')}break
  case 'P':box(15,30,18,13,'#a35a34','#c06e43','#7a4024','#3a1c0c');px(14,28,20,4,'#8a4a2a');for(const[x,y,r,cl]of[[24,18,11,'#2f7a32'],[16,20,7,'#3e9a40'],[32,20,7,'#3e9a40'],[24,10,7,'#4fb552'],[20,14,4,'#64c867']])ell(x,y,r,r*.9,cl);break
  case 'B':box(4,22,22,20,'#b08250','#cf9f68','#8a6038','#3a2410');px(13,22,4,20,'#d8c08a');box(22,10,22,20,'#a57745','#c39459','#7e5b33','#3a2410');px(31,10,4,20,'#d8c08a');box(10,4,16,12,'#b88a56','#d8a870','#8a6038','#3a2410');break
  case 'M':box(9,2,30,42,'#24486b','#36628f','#163450','#0a1a2a');px(12,5,18,26,'#9fd8ff');for(let y=7;y<29;y+=6)for(let x=13;x<29;x+=5)px(x,y,3,4,['#e04646','#f0c93a','#7cf08a','#ff8fb1'][(x+y)%4]);box(32,8,4,10,'#d8dde2',null,null,'#334');px(12,35,18,5,'#0c1a28');break
  case 'E':px(22,20,4,24,'#555');box(6,6,36,16,'#173a20','#2a6b3a','#0f2614','#081208');px(8,8,32,12,'#57e06c');g.fillStyle='#effff1';g.font='bold 11px monospace';g.fillText('EXIT',11,18);break
  case 'T':for(let i=0;i<9;i++){const x=6+R()*34,y=16+R()*24;box(x,y,3+R()*5,2+R()*4,['#7d7970','#6a665e','#948f85'][i%3],null,null,'#3a3732')}break
  case 'W':g.globalAlpha=.75;ell(24,27,17,10,'#4f86a6');ell(20,25,9,4,'#7cb3cf');g.globalAlpha=1;px(15,23,6,1,'#d4eef7');break
  case 'U':box(0,18,S,12,'#6c737a','#9aa2a9','#4f555b','#2a2e32');for(const x of[10,34])box(x,15,5,18,'#5a6066','#80878d','#42474c','#222');break
  case 'K':for(let i=0;i<5;i++)box(6,4+i*8,36,7,i%2?'#77746b':'#8f8b80','#aaa59a','#5b5850','#2a2824');break
  case 'F':box(17,4,14,40,'#f1efe6','#ffffff','#c9c6bd','#555');px(17,12,14,7,'#c9483b');px(17,28,14,7,'#c9483b');box(19,0,10,5,'#ffe7a0',null,null,'#887a40');break
  case 'G':px(5,2,3,44,'#efb94e');box(8,4,36,34,'#1e172f','#ffce6f','#cc8426','#120c1d');g.drawImage(selloAlianza(),10,5,32,32);break
  case 'H':box(3,3,42,40,'#5a3b22','#7a5232','#3b2616','#1a0f06');for(let y=6;y<40;y+=11){px(5,y,38,9,'#2a1a0e');for(let x=6;x<42;x+=3)px(x,y+1+(x%2),2,8-(x%2),['#a33b2f','#2f5fa3','#d4af37','#3c8a4f','#c0c6cc','#8a5ab0'][(x*7+y)%6])}break
  case 'N':box(0,16,S,20,'#1b2f5e','#2e4a88','#0f1c3b','#08101f');px(0,16,S,6,'#e4e6e3');px(0,16,S,2,'#d4af37');px(18,27,12,5,'#d4af37');break
  case 'Q':box(4,20,40,8,'#93693f','#b0844f','#6b4a2a','#2a1a0c');px(6,28,4,10,'#4b331d');px(38,28,4,10,'#4b331d');break
  case 'X':box(3,10,42,26,'#4b331d','#6a4a2c','#3b2616','#1a0f06');px(6,13,36,20,'#d9c79a');ell(16,20,7,5,'#7fae7a');ell(32,25,8,5,'#6f9ccc');px(20,25,2,2,'#c9483b');px(36,17,2,2,'#c9483b');line(12,30,36,16,'#8a6a3a');break
  case 'Y':box(6,2,36,42,'#4b331d','#6a4a2c','#3b2616','#1a0f06');px(9,5,30,34,'#2b2016');for(const x of[13,21,29])box(x,6,3,30,'#c0c6cc','#e6ebef','#8c9399','#333');box(35,8,3,26,'#8c6b3a',null,null,'#333');px(9,38,30,2,'#d4af37');break
  case 'Z':px(22,14,4,28,'#b08a5a');px(12,20,24,4,'#b08a5a');ell(24,10,6,6,'#d8b98a');px(14,40,20,4,'#6b4423');box(20,24,8,8,'#c9483b',null,null,'#5a1a14');break
  // ---- Nivel 0 y campamentos ----
  case '1':box(3,10,42,12,'#7a3b3b','#954848','#5a2a2a','#2a1010');box(3,22,42,16,'#8a4444','#a35252','#6a3030','#2a1010');px(23,22,2,16,'#5a2a2a');box(1,14,5,24,'#6a3030',null,null,'#2a1010');box(42,14,5,24,'#6a3030',null,null,'#2a1010');break
  case '2':box(9,8,30,14,'#3f5a7a','#4f6e94','#2c4058','#10182a');box(9,22,30,16,'#4a6a8f','#5d81aa','#35506e','#10182a');box(5,14,6,24,'#35506e',null,null,'#10182a');box(37,14,6,24,'#35506e',null,null,'#10182a');break
  case '3':for(let i=0;i<5;i++){box(13+(i%2)*2,32-i*7,22,6,i%2?'#3c4048':'#474c55','#5d636e','#2a2d33','#111')}px(14,38,2,6,'#222');px(32,38,2,6,'#222');break
  case '4':g.drawImage(bigCarImg(),0,8,48,26);break
  case '5':for(let i=0;i<4;i++){g.save();g.translate(10+R()*26,10+R()*26);g.rotate((R()-.5)*1.2);box(-6,-8,12,16,'#f4f4f0','#ffffff','#d8d8d0','#9a9a92');g.restore()}break
  case '6':return bordeAgujero(0)
  case '7':{const tri=(pts,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill()}
   tri([[24,1],[47,36],[1,36]],'#3b2a14');tri([[24,3],[45,35],[3,35]],'#efe6cc');tri([[24,3],[45,35],[24,35]],'#d9cfb2');for(const x of[9,17,31,39])tri([[24,3],[x+3,35],[x-3,35]],'#1f7a53');px(2,35,44,9,'#3b2a14');px(3,35,42,8,'#e3d9bb');for(let x=3;x<45;x+=8)px(x,35,4,8,'#1f7a53');tri([[24,20],[31,44],[17,44]],'#2a1a0c');tri([[24,20],[27,44],[24,44]],'#4a3420');px(22,0,4,4,'#d4af37');px(23,-1,2,2,'#f3dd86');break}
  case '8':box(4,22,40,18,'#8a5f38','#a8774a','#6a4528','#2a1a0c');for(let i=0;i<5;i++)ell(10+i*7,24,3,2.5,['#e04646','#f0c93a','#7cf08a','#c9a232','#ff9f43'][i]);px(6,4,2,20,'#4b331d');px(40,4,2,20,'#4b331d');for(let x=4;x<44;x+=8)px(x,4,8,10,(x/8)%2?'#d4af37':'#1f7a53');px(4,14,40,2,'#0c2a1c');break
  case '9':px(23,30,2,12,'#333');box(17,14,14,18,'#ffcf6b','#ffe7a8','#d89a30','#4a3410');px(17,12,14,3,'#3b2a10');px(21,9,6,3,'#3b2a10');break
  case '0':box(6,12,36,24,'#8a5f38','#a8774a','#6a4528','#2a1a0c');px(9,36,4,8,'#4b331d');px(35,36,4,8,'#4b331d');box(14,16,8,6,'#f4f4f0',null,null,'#999');ell(32,22,4,3,'#c9c6bd');break
  case 'J':box(8,0,32,46,'#3a2460','#5a3a90','#24163e','#120a22');px(12,4,24,38,'#7d5ee0');g.globalAlpha=.6;px(14,6,20,34,'#d9ccff');g.globalAlpha=1;px(8,0,32,3,'#d4af37');box(31,22,3,4,'#d4af37',null,null,'#5a4810');break
  case 'V':box(8,8,32,34,'#2f5fa3','#3f74c0','#234a80','#0f2040');box(8,8,32,10,'#e4e6e3','#ffffff','#c4c9c6','#0f2040');px(8,18,32,2,'#234a80');break
  case 'k':for(const[x,y,w,h]of[[3,22,22,20],[22,20,22,22],[12,6,22,18]]){box(x,y,w,h,'#9a6a3c','#b9844f','#6e4a28','#2a1a0c');px(x,y+Math.floor(h/2),w,2,'#6e4a28');px(x+2,y+2,2,h-4,'#7a5230');px(x+w-4,y+2,2,h-4,'#7a5230')}break
  case 'b':for(const[x,y]of[[13,22],[31,22],[22,8]]){ell(x,y+12,10,4,'#2a1a0c');box(x-9,y-6,18,18,'#8a5a32','#a8774a','#6a4528','#2a1a0c');px(x-9,y-3,18,2,'#5a5a5a');px(x-9,y+7,18,2,'#5a5a5a');ell(x,y-6,9,3,'#a8774a');ell(x,y-6,6,2,'#6a4528')}break
  case 't':px(8,30,3,14,'#4b331d');px(37,30,3,14,'#4b331d');box(4,6,40,26,'#7a5230','#9a6a40','#5a3a20','#2a1a0c');px(7,9,34,20,'#c9a777');for(const[x,y,w,h,c]of[[9,11,10,8,'#f4f4f0'],[21,10,8,11,'#f0e6c8'],[31,12,8,7,'#f4f4f0'],[12,21,12,6,'#e8e0c0'],[27,21,10,6,'#f4f4f0']]){px(x,y,w,h,c);px(x+w/2-1,y,2,2,'#c9483b');px(x+1,y+3,w-2,1,'#9a9a92')}break
  case 'y':box(4,26,16,16,'#5a5a5a','#7a7a7a','#3a3a3a','#1a1a1a');ell(12,26,6,3,'#ff8a3d');ell(12,25,3,2,'#ffd27a');box(24,24,20,8,'#3c3f44','#62666c','#25282c','#111');px(28,32,12,10,'#2c2f33');px(26,40,16,4,'#3c3f44');px(30,18,2,8,'#8c6b3a');box(27,14,8,5,'#9aa2a9',null,null,'#333');break
  case 'w':box(2,14,44,14,'#8a5f38','#a8774a','#6a4528','#2a1a0c');px(4,28,4,14,'#4b331d');px(40,28,4,14,'#4b331d');px(8,34,32,3,'#6a4528');box(8,8,10,8,'#9aa2a9',null,null,'#333');px(22,10,14,3,'#c0c6cc');px(34,8,3,7,'#7a5230');box(38,16,6,4,'#d4af37',null,null,'#5a4810');break
  case 'g':g.strokeStyle='#3b2a14';g.lineWidth=1;g.beginPath();g.moveTo(0,10);g.quadraticCurveTo(24,22,48,10);g.stroke();for(let i=0;i<6;i++){const x=4+i*8,y=10+Math.sin((x/48)*Math.PI)*11;px(x-1,y,3,4,['#ffd27a','#ffe9a8','#ff9f43'][i%3]);px(x,y-1,1,1,'#3b2a14')}break
  case 'e':{const gr=g.createRadialGradient(24,22,1,24,22,20);gr.addColorStop(0,'rgba(220,245,255,.7)');gr.addColorStop(1,'rgba(120,200,255,0)');g.fillStyle=gr;g.fillRect(0,0,48,44)
   g.fillStyle='rgba(235,250,255,.9)';g.beginPath();g.moveTo(8,14);g.quadraticCurveTo(18,22,24,24);g.quadraticCurveTo(30,22,40,12);g.quadraticCurveTo(34,26,28,28);g.lineTo(36,36);g.lineTo(26,31);g.lineTo(22,31);g.lineTo(12,36);g.lineTo(20,28);g.quadraticCurveTo(14,26,8,14);g.fill()
   g.fillStyle='rgba(150,220,255,.9)';g.beginPath();g.ellipse(24,25,3,5,0,0,7);g.fill();px(22,20,4,3,'#eaffff');px(23,21,1,1,'#2a4a6a');break}
  case 'z':box(6,8,36,32,'#6a4528','#8a5f38','#4b331d','#2a1a0c');px(8,10,32,28,'#e8e2d0');px(8,10,32,9,'#ffffff');px(8,22,32,16,'#1f7a53');px(8,22,32,2,'#d4af37');break
  case 'v':px(2,14,44,2,'#9aa2a9');px(2,30,44,2,'#9aa2a9');for(let x=4;x<46;x+=6)px(x,14,2,18,'#c0c6cc');px(2,14,3,30,'#6c737a');px(43,14,3,30,'#6c737a');px(0,42,10,3,'#4f555b');px(38,42,10,3,'#4f555b');break
  case 'o':g.fillStyle='#1d1a14';g.beginPath();g.moveTo(24,6);g.lineTo(34,40);g.lineTo(14,40);g.closePath();g.fill();g.fillStyle='#ff6b2b';g.beginPath();g.moveTo(24,8);g.lineTo(32,39);g.lineTo(16,39);g.closePath();g.fill();px(19,20,10,4,'#f4f4f0');px(17,30,14,4,'#f4f4f0');box(11,39,26,5,'#ff6b2b',null,'#c4501e','#1d1a14');break
  case 'h':box(8,2,32,42,'#d8c77a',null,null,'#3a2e14');px(8,2,32,9,'#8c7c46');px(8,2,32,2,'#eadb98');g.globalAlpha=.55;px(14,14,6,8,'#ffffff');px(26,20,8,10,'#ffffff');g.globalAlpha=1;for(let i=0;i<6;i++){g.fillStyle=i%2?'#1d1a14':'#f0c93a';g.beginPath();g.moveTo(8+i*6,44);g.lineTo(14+i*6,44);g.lineTo(20+i*6,32);g.lineTo(14+i*6,32);g.closePath();g.fill()}g.save();g.beginPath();g.rect(8,32,32,12);g.clip();for(let i=-1;i<7;i++){g.fillStyle=i%2?'#1d1a14':'#f0c93a';g.beginPath();g.moveTo(8+i*7,44);g.lineTo(15+i*7,44);g.lineTo(22+i*7,32);g.lineTo(15+i*7,32);g.closePath();g.fill()}g.restore();break
  case 'u':g.drawImage(vanImg(),0,6,48,30);break
  case 'p':g.drawImage(pavilionImg(),0,0,48,48);break
  case 'q':box(3,16,42,14,'#4b331d','#6a4a2c','#3b2616','#1a0f06');px(6,30,4,12,'#3b2616');px(38,30,4,12,'#3b2616');for(const[x,c]of[[9,'#9b5de5'],[16,'#4fc3f7'],[23,'#7cf08a']]){px(x,6,5,10,'#d8f0f8');px(x,10,5,6,c);px(x+1,4,3,2,'#9aa2a9')}box(30,8,11,8,'#2c3036',null,null,'#111');px(32,10,7,4,'#b06bff');px(12,20,16,4,'#f4f4f0');break
  case 'a':box(10,30,28,12,'#3c3f44','#62666c','#25282c','#111');for(let x=12;x<38;x+=6)px(x,6,2,26,'#9aa2a9');px(10,4,28,3,'#62666c');{const gr=g.createRadialGradient(24,19,1,24,19,12);gr.addColorStop(0,'#f2e6ff');gr.addColorStop(.5,'#b06bff');gr.addColorStop(1,'rgba(90,40,160,0)');g.fillStyle=gr;g.fillRect(10,6,28,26)}g.fillStyle='#d9b8ff';g.beginPath();g.moveTo(24,9);g.lineTo(30,19);g.lineTo(24,29);g.lineTo(18,19);g.closePath();g.fill();break
  case 'n':{const tri=(pts,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill()};tri([[24,1],[47,36],[1,36]],'#3b3a34');tri([[24,3],[45,35],[3,35]],'#f6f4ee');tri([[24,3],[45,35],[24,35]],'#e2dfd6');px(2,35,44,9,'#3b3a34');px(3,35,42,8,'#f0eee6');px(20,12,8,20,'#1f9a5b');px(14,18,20,8,'#1f9a5b');tri([[24,22],[30,44],[18,44]],'#c9c6bd');break}
  // ---- Nivel 4 y Nivel 6 ----
  case 'j':box(5,10,38,30,'#c9ccc7','#eef0ea','#9a9d98','#2a2c2e');box(8,4,32,9,'#9aa0a6','#c9ccd0','#6c7177','#2a2c2e');px(10,6,28,2,'#4a5058');box(12,16,24,10,'#f6f6f2','#ffffff','#d4d4ce','#7a7c78');px(14,19,20,1,'#9a9a92');px(14,22,14,1,'#9a9a92');box(30,30,10,6,'#3a3e43',null,null,'#111');px(32,32,2,2,'#7cf08a');px(36,32,2,2,'#e04646');px(8,40,4,4,'#2a2c2e');px(36,40,4,4,'#2a2c2e');break
  case 'l':box(2,6,44,14,'#1f6f78','#2f95a0','#164f56','#0b2226');px(2,6,44,3,'#e8e6ee');px(8,9,2,10,'#164f56');px(23,9,2,10,'#164f56');px(38,9,2,10,'#164f56');box(2,20,44,18,'#26808a','#38a3ae','#1a5e66','#0b2226');px(2,36,44,4,'#c0c6cc');px(2,38,44,2,'#8c9399');break
  case 'r':{const gr=g.createRadialGradient(24,20,2,24,20,24);gr.addColorStop(0,'rgba(255,120,220,.45)');gr.addColorStop(1,'rgba(255,90,200,0)');g.fillStyle=gr;g.fillRect(0,0,48,44)
   g.fillStyle='#5a2a14';g.beginPath();g.moveTo(9,44);g.lineTo(9,18);g.quadraticCurveTo(24,0,39,18);g.lineTo(39,44);g.closePath();g.fill()
   g.fillStyle='#ffcf4a';g.beginPath();g.moveTo(12,42);g.lineTo(12,19);g.quadraticCurveTo(24,4,36,19);g.lineTo(36,42);g.closePath();g.fill()
   g.fillStyle='#ff5fc8';g.beginPath();g.moveTo(15,40);g.lineTo(15,20);g.quadraticCurveTo(24,9,33,20);g.lineTo(33,40);g.closePath();g.fill()
   box(17,22,14,8,'#2a1a0c',null,null,'#1a0f06');for(let x=18;x<31;x+=3)px(x,23,2,6,['#7cf08a','#5fd8ff','#ffe36b','#ff8a3d'][x%4]);for(let y=32;y<40;y+=3)px(17,y,14,1,'#8a2a6a');break}
  // Neón colgante de los 80: un halo ancho, el tubo en zigzag y un núcleo casi blanco.
  case 'x':{const pts=[[4,13],[14,4],[24,13],[34,4],[44,13]]
   const tubo=(w,col,a)=>{g.globalAlpha=a;g.strokeStyle=col;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(...pts[0]);for(const q of pts.slice(1))g.lineTo(...q);g.stroke();g.globalAlpha=1}
   px(13,0,2,4,'#2a2430');px(33,0,2,4,'#2a2430');tubo(11,'#33e8ff',.16);tubo(6,'#33e8ff',.4);tubo(3,'#33e8ff',1);tubo(1,'#e3fdff',1);break}
  case 'd':g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(24,44,10,3,0,0,7);g.fill();box(17,14,14,10,'#2c3036','#4a525b','#15181c','#0a0b0d');px(21,17,6,4,'#9fe0ff');for(const[x,y]of[[8,8],[40,8],[8,28],[40,28]]){px(x-6,y,12,2,'#9aa2a9');px(x-1,y-1,2,4,'#333')}px(15,14,2,4,'#333');px(31,14,2,4,'#333');px(15,22,2,4,'#333');px(31,22,2,4,'#333');px(23,25,2,2,'#ff4a4a');break
 }
 return c
}
// Auto destartalado: dos casillas («4» junto a «4») forman un auto de 96 × 48; uno solo se dibuja en pequeño.
function drawCar(g){
 const p=(x,y,ww,hh,col)=>{g.fillStyle=col;g.fillRect(x,y,ww,hh)},R=rng(4)
 g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.ellipse(48,40,44,6,0,0,7);g.fill()
 p(6,12,84,26,'#1d1a14');p(7,13,82,24,'#8a3b2e');p(7,13,82,3,'#a85142');p(24,15,44,20,'#5a2a20');p(28,17,16,16,'#6f8fa3');p(50,17,14,16,'#5d7d92');p(29,18,4,6,'#bcd6e3')
 for(const x of[16,72])for(const y of[8,36]){p(x-1,y-1,12,7,'#111');p(x,y,10,5,'#2a2a2a')}
 p(7,20,3,10,'#e8d27a');p(86,20,3,10,'#c9483b');for(let i=0;i<14;i++)p(10+R()*76,14+R()*20,2,2,'#5a3018')
}
let carImg=null
function bigCarImg(){if(carImg)return carImg;const[c,g]=canvas(96,48);drawCar(g);return carImg=c}
const propArt={}
// Furgoneta destartalada (dos casillas «u» seguidas).
let vanCache=null
function vanImg(){
 if(vanCache)return vanCache
 const[c,g]=canvas(96,48),{R,px,box}=art(g,77)
 g.fillStyle='rgba(0,0,0,.32)';g.beginPath();g.ellipse(48,41,46,6,0,0,7);g.fill()
 box(4,8,88,32,'#e8e4d8','#ffffff','#b9b4a6','#2a2a2a');px(4,8,26,32,'#d8d3c4');px(8,12,18,24,'#7a95a6');px(9,13,6,8,'#c4dbe6');for(let i=0;i<22;i++)px(30+R()*60,10+R()*28,2+R()*4,1+R()*3,['#8a5a32','#a8774a','#6a4528'][i%3])
 px(32,12,58,2,'#c9c4b6');for(const x of[14,70])for(const y of[4,38]){px(x-1,y-1,14,8,'#111');px(x,y,12,6,'#2a2a2a')}px(4,16,3,10,'#e8d27a')
 return vanCache=c
}
// Pabellón de la Alianza (bloque de 3 × 3): gran carpa central, verde y crema con remates dorados y su estandarte.
let pavCache=null
function pavilionImg(){
 if(pavCache)return pavCache
 const[c,g]=canvas(144,144),{px,ell}=art(g,91)
 const tri=(pts,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill()}
 g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(72,132,68,10,0,0,7);g.fill()
 px(6,78,132,52,'#3b2a14');px(8,80,128,48,'#efe6cc');for(let x=8;x<136;x+=16)px(x,80,8,48,'#1f7a53');px(8,80,128,4,'#d4af37');px(8,124,128,4,'#d4af37')
 tri([[72,6],[142,82],[2,82]],'#3b2a14');tri([[72,9],[138,80],[6,80]],'#e3d9bb');for(let i=0;i<8;i++){const x0=6+i*16.5;tri([[72,9],[x0+8,80],[x0,80]],'#1f7a53')}tri([[72,9],[138,80],[72,80]],'rgba(0,0,0,.12)')
 for(let x=6;x<138;x+=12){ell(x+6,82,6,4,'#d4af37');ell(x+6,82,4,2,'#1f7a53')}
 px(70,0,4,12,'#5a4810');ell(72,2,4,4,'#f3dd86')
 px(58,92,28,36,'#2a1a0c');px(60,94,24,34,'#5a3a20');px(71,94,2,34,'#2a1a0c')
 px(30,88,20,30,'#1f7a53');px(30,88,20,3,'#d4af37');px(30,115,20,3,'#d4af37');ell(40,103,6,6,'#d4af37');ell(40,103,3,3,'#1b2f5e')
 px(94,88,20,30,'#1f7a53');px(94,88,20,3,'#d4af37');px(94,115,20,3,'#d4af37');ell(104,103,6,6,'#d4af37');ell(104,103,3,3,'#1b2f5e')
 return pavCache=c
}
// Sello de la Alianza. Malla de píxeles enteros para que el centro sobreviva al zoom.
function selloAlianza(){
 if(tileArt.sello)return tileArt.sello
 const [c,g]=canvas(96,96)
 const color=['#151122','#30213b','#794020','#c58126','#ffcb55','#fff2b5']
 for(let y=-48;y<48;y++)for(let x=-48;x<48;x++){
  const r=Math.hypot(x,y),a=Math.atan2(y,x),k=Math.cos(12*a),l=Math.cos(6*a)
  let p=0
  if(r>46)continue
  if(r>43)p=r>45?2:5
  else if(r>40)p=3
  else if(r>37)p=1
  else if(r>25)p=k>.93?4:0
  else if(r>22)p=r>24?5:3
  else if(Math.abs(r-(17+4*l))<1.5||Math.abs(r-(17-4*l))<1.5)p=4
  else if(r<11&&Math.cos(3*a+r*.54)>.05)p=r<4?5:3
  g.fillStyle=color[p];g.fillRect(48+x,48+y,1,1)
 }
 for(let n=0;n<12;n++){
  const a=n*Math.PI/6,x=Math.round(48+31*Math.cos(a)),y=Math.round(48+31*Math.sin(a))
  for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
   if(Math.abs(i)+Math.abs(j)>5)continue
   g.fillStyle=color[Math.abs(i)+Math.abs(j)<2?5:i+j<0?4:3]
   g.fillRect(x+i,y+j,1,1)
  }
 }
 // Dragón de perfil, alas y corona.
 const dragon=['.......4......4....','....4..44..444.....','....4444444444.....','......4444444444...','....444402444444444','...4444444444444444','..4433444444....44.','.44334444..4444444.','44.344444..........','...3344444.....44..','...4334444444444...','....43334444444....','.....44333344......']
 for(let j=0;j<dragon.length;j++)for(let i=0;i<dragon[j].length;i++)if(dragon[j][i]!=='.'){
  g.fillStyle=color[+dragon[j][i]];g.fillRect(29+2*i,4+2*j,2,2)
 }
 return tileArt.sello=c
}
const BIG_PROPS={s:{w:3,h:3,img:selloAlianza},p:{w:3,h:3,img:()=>pavilionImg()},'4':{w:2,h:1,img:()=>bigCarImg()},u:{w:2,h:1,img:()=>vanImg()}}
// Una única pieza en Tiled. Los cuatro lados y las cuatro esquinas visibles
// determinan la silueta. Las diagonales solas nunca abren una conexión.
const bordesAgujero=new Map()
function agujeroImg(scene,x,y){
 const hay=(dx,dy)=>scene.inside(x+dx,y+dy)&&scene.chr('props',x+dx,y+dy)==='6'
 const n=hay(0,-1),e=hay(1,0),s=hay(0,1),o=hay(-1,0)
 if(!n&&!e&&!s&&!o)return propImg('6')
 const mask=+n+2*e+4*s+8*o+16*(n&&e&&hay(1,-1))+32*(s&&e&&hay(1,1))+
   64*(s&&o&&hay(-1,1))+128*(n&&o&&hay(-1,-1))
 return bordeAgujero(mask)
}
function bordeAgujero(mask){
 if(bordesAgujero.has(mask))return bordesAgujero.get(mask)
 const [c,g]=canvas(),img=g.createImageData(48,48)
 const paleta=['#231322','#573047','#ab7953','#ffdc86','#46234c','#905ba6','#382248','#1c112b','#0a0714','#04030a'].map(hex)
 for(let y=0;y<48;y++)for(let x=0;x<48;x++){
  const izq=x<24,arr=y<24,u=izq?x:47-x,v=arr?y:47-y
  const horizontal=mask&(izq?8:2),vertical=mask&(arr?1:4)
  const diagonal=mask&(arr?(izq?128:16):(izq?64:32))
  let d
  if(horizontal&&vertical)d=diagonal?32:Math.hypot(u+.5,v+.5)
  else if(horizontal)d=v
  else if(vertical)d=u
  else d=16-Math.hypot(Math.max(0,16-u),Math.max(0,16-v))
  // Ruptura escalonada del borde, periódica para que coincida al cambiar de casilla.
  const h=cellHash(x>>2,y>>2),muesca=(h%5)-2
  const z=Math.floor(d+muesca*.65+Math.sin(x*Math.PI/12)*.65+Math.sin(y*Math.PI/12)*.65)
  if(z<2)continue
  const k=z<4?0:z<6?(h%4?2:3):z<8?1:z===8?5:z<11?4:z<13?6:z<16?7:z<19?8:9
  img.data.set([...paleta[k],255],(y*48+x)*4)
 }
 g.putImageData(img,0,0)
 bordesAgujero.set(mask,c)
 return c
}
const propImg=k=>pieceArt['p'+k]||propArt[k]||(propArt[k]=paintProp(k))
// Carpas de colores distintos (verde, crema, morada, azul), según la casilla.
const TENT_COLS=[['#1f7a53','#efe6cc'],['#6a3fa0','#efe6cc'],['#2f5fa3','#efe6cc'],['#a8774a','#f6f0dc']]
function tentImg(v){
 const key='tent'+v;if(propArt[key])return propArt[key]
 const src=propImg('7'),[c,g]=canvas();g.drawImage(src,0,0)
 if(v){const d=g.getImageData(0,0,48,48),a=d.data,[r0,g0,b0]=hex('#1f7a53'),[r1,g1,b1]=hex(TENT_COLS[v][0]);for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-r0)<6&&Math.abs(a[i+1]-g0)<6&&Math.abs(a[i+2]-b0)<6){a[i]=r1;a[i+1]=g1;a[i+2]=b1}g.putImageData(d,0,0)}
 return propArt[key]=c
}
// Muestra de una pieza para la paleta del editor.
function tileSwatch(layer,k){
 const[c,g]=canvas(32,32)
 if(layer==='tiles'){if(k==='.'){g.fillStyle='#16140f';g.fillRect(0,0,32,32);g.strokeStyle='#5a5240';g.setLineDash([3,3]);g.strokeRect(2,2,28,28)}else if(WALL[k])g.drawImage(wallImg(k,1,1,15,true),0,0,32,32);else g.drawImage(tileImg(k,1,2),0,0,32,32)}
 else{g.fillStyle='#2b2820';g.fillRect(0,0,32,32);if(k==='.'){g.strokeStyle='#c45';g.lineWidth=2;g.beginPath();g.moveTo(6,6);g.lineTo(26,26);g.moveTo(26,6);g.lineTo(6,26);g.stroke()}else g.drawImage(propImg(k),0,0,32,32)}
 return c.toDataURL()
}

// ---------- módulos ----------
// «#» = pared elegida, «_» = suelo elegido, espacio = no tocar, minúscula = esa pieza de suelo,
// mayúscula = suelo elegido con ese objeto encima.
const MODULES=[
 {name:'Sala',rows:['#######','#__L__#','#_____#','_______','#_____#','#__L__#','#######']},
 {name:'Sala con columnas',rows:['#########','#_______#','#_C_L_C_#','#_______#','____L____','#_______#','#_C_L_C_#','#_______#','#########']},
 {name:'Pasillo horizontal',rows:['#######','___L___','#######']},
 {name:'Pasillo vertical',rows:['#_#','#_#','#L#','#_#','#_#']},
 {name:'Cruce',rows:['##_##','##_##','__L__','##_##','##_##']},
 {name:'Esquina',rows:['#####','#____','#_L__','#__##','#__# ']},
 {name:'Oficina',rows:['########','#A_____#','#_DS_DS#','#______#','#_DS_DS_','#P_____#','########']},
 {name:'Piscina',rows:['lllllllll','lbbbbbbbl','lbhhhhhbl','lbhpppHbl','bbhpppHbb','lbhhhhhbl','lbbbLbbbl','lllllllll']},
 {name:'Cuarto de máquinas',rows:['kkkkkkk','kcUUUck','kcccccc','kBcTcMk','kkkkkkk']},
 {name:'Salida',rows:['#####','#_E_#','#_e_#','#___#','##_##']},
 {name:'Columna suelta',rows:['C']},
 {name:'Lámpara',rows:['L']},
 {name:'Alianza · enfermería',rows:['###########','#I___L___I#','#_Q_____Q_#','#___N_N___#','#_________#','####___####']},
 {name:'Lobby · archivo',rows:['#########','#A_A_A_B#','#_______#','___L_____', '#_D___D_#','#_S___S_#','####_####']},
 {name:'Lobby · esquina reforzada',rows:['#######','#R_____','#______','#___L__','#______']},
 {name:'Lobby · banco de niebla',rows:['  jjj  ',' jjjjj ','jjjjjjj',' jjjjj ','  jjj  ']},
]
// H en la piscina = agua poco profunda con charco: se resuelve abajo.
function moduleCells(mod,floor,wall){
 if(mod.cells)return mod.cells
 const h=mod.rows.length,w=Math.max(...mod.rows.map(r=>r.length)),tiles=[],props=[]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const ch=mod.rows[y][x]??' '
  if(ch===' '){tiles.push(' ');props.push(' ')}
  else if(ch==='#'){tiles.push(wall);props.push('.')}
  else if(ch==='_'){tiles.push(floor);props.push('.')}
  else if(ch==='H'){tiles.push('h');props.push('W')}
  else if(ch>='A'&&ch<='Z'){tiles.push(floor);props.push(ch)}
  else{tiles.push(ch);props.push('.')}
 }
 return {w,h,tiles,props}
}
function rotateCells(c){ // 90° en el sentido del reloj
 const w=c.h,h=c.w,tiles=[],props=[]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sx=y,sy=c.h-1-x;tiles.push(c.tiles[sy*c.w+sx]);props.push(c.props[sy*c.w+sx])}
 return {w,h,tiles,props}
}

// ---------- generador por tema ----------
const LEVEL_THEMES={
 nivel0:{name:'Nivel 0 · pasillos amarillos',floor:'a',alt:'m',wall:'w',style:'abierto',lamps:4,props:{T:1}},
 oficinas:{name:'Oficinas abandonadas',floor:'o',alt:'a',wall:'w',style:'cuartos',lamps:4,props:{D:4,S:3,A:2,P:2,B:1}},
 concreto:{name:'Túneles de concreto',floor:'c',alt:'t',wall:'k',style:'cuartos',lamps:6,props:{U:2,B:2,T:3,W:2}},
 piscinas:{name:'Piscinas (Nivel 37)',floor:'b',alt:'h',wall:'l',style:'piscinas',lamps:5,props:{W:2}},
 exterior:{name:'Exterior con ruinas',floor:'n',alt:'t',wall:'q',style:'exterior',lamps:0,props:{P:3,T:2,B:1}}
}
function generateLevel(cols,rows,themeKey,seed=Date.now()){
 const T=LEVEL_THEMES[themeKey]||LEVEL_THEMES.nivel0,R=rng(seed),ri=(a,b)=>a+Math.floor(R()*(b-a+1))
 const tiles=Array(cols*rows).fill(T.style==='abierto'||T.style==='exterior'?T.floor:T.wall),props=Array(cols*rows).fill('.')
 const at=(x,y)=>y*cols+x,inb=(x,y)=>x>0&&y>0&&x<cols-1&&y<rows-1
 const walk=i=>tiles[i]!==T.wall&&tiles[i]!=='p'&&!'CDABMUFP'.includes(props[i])
 const spawn={x:1,y:Math.floor(rows/2)}
 // ¿Tapar estas casillas deja algún suelo aislado? Basta con mirar alrededor: si sus vecinos libres siguen unidos
 // cerca, cualquier camino que pasaba por ellas puede rodearlas. Si no se unen cerca, se descarta (por prudencia).
 const splits=cells=>{
  const M=10,xs=cells.map(c=>c%cols),ys=cells.map(c=>Math.floor(c/cols)),x0=Math.max(0,Math.min(...xs)-M),x1=Math.min(cols-1,Math.max(...xs)+M),y0=Math.max(0,Math.min(...ys)-M),y1=Math.min(rows-1,Math.max(...ys)+M)
  const near=[];for(const c of cells){const x=c%cols,y=Math.floor(c/cols);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=at(x+a,y+b);if(x+a>=0&&y+b>=0&&x+a<cols&&y+b<rows&&walk(n))near.push(n)}}
  if(!near.length)return false
  const seen=new Set([near[0]]),q=[near[0]]
  for(let i=0;i<q.length;i++){const x=q[i]%cols,y=Math.floor(q[i]/cols);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b,n=at(X,Y);if(X>=x0&&Y>=y0&&X<=x1&&Y<=y1&&!seen.has(n)&&walk(n)){seen.add(n);q.push(n)}}}
  return !near.every(n=>seen.has(n))
 }
 const connected=()=>{ // ¿todo el suelo se alcanza desde la entrada?
  const seen=new Uint8Array(cols*rows),q=[at(spawn.x,spawn.y)];if(!walk(q[0]))return false;seen[q[0]]=1
  for(let i=0;i<q.length;i++){const x=q[i]%cols,y=Math.floor(q[i]/cols);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=at(x+a,y+b);if(x+a>=0&&y+b>=0&&x+a<cols&&y+b<rows&&!seen[n]&&walk(n)){seen[n]=1;q.push(n)}}}
  return tiles.every((t,i)=>!walk(i)||seen[i])
 }
 for(let x=0;x<cols;x++){tiles[at(x,0)]=T.wall;tiles[at(x,rows-1)]=T.wall}
 for(let y=0;y<rows;y++){tiles[at(0,y)]=T.wall;tiles[at(cols-1,y)]=T.wall}
 const carve=(x0,y0,w,h,t=T.floor)=>{for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)if(inb(x,y))tiles[at(x,y)]=t}
 const rooms=[]
 if(T.style==='abierto'||T.style==='exterior'){
  // Laberinto abierto: tramos de pared sueltos que nunca dejan una zona encerrada.
  const n=Math.floor(cols*rows/(T.style==='exterior'?40:14))
  for(let i=0;i<n;i++){
   const horiz=R()<.5,len=ri(2,T.style==='exterior'?3:6),x=ri(1,cols-2),y=ri(1,rows-2),cells=[]
   for(let k=0;k<len;k++){const cx=horiz?x+k:x,cy=horiz?y:y+k;if(inb(cx,cy)&&!(Math.abs(cx-spawn.x)<2&&Math.abs(cy-spawn.y)<2))cells.push(at(cx,cy))}
   const before=cells.map(c=>tiles[c]);cells.forEach(c=>tiles[c]=T.wall)
   if(cells.length&&splits(cells))cells.forEach((c,j)=>tiles[c]=before[j])
  }
  for(let i=0;i<cols*rows/30;i++){const x=ri(1,cols-3),y=ri(1,rows-3);for(let a=0;a<2;a++)for(let b=0;b<2;b++)if(tiles[at(x+a,y+b)]===T.floor&&R()<.7)tiles[at(x+a,y+b)]=T.alt}
 }else{
  // Cuartos unidos por pasillos (con algún pasillo extra para que haya vueltas).
  for(let i=0;i<Math.max(60,cols*rows/12)&&rooms.length<Math.max(3,Math.floor(cols*rows/70));i++){
   const w=ri(3,T.style==='piscinas'?9:7),h=ri(3,T.style==='piscinas'?7:5),x=ri(1,cols-w-1),y=ri(1,rows-h-1)
   if(rooms.some(r=>x<r.x+r.w+1&&x+w+1>r.x&&y<r.y+r.h+1&&y+h+1>r.y))continue
   rooms.push({x,y,w,h});carve(x,y,w,h)
  }
  rooms.sort((a,b)=>a.x-b.x)
  const mid=r=>({x:r.x+Math.floor(r.w/2),y:r.y+Math.floor(r.h/2)})
  const corridor=(a,b)=>{const p=mid(a),q=mid(b);let x=p.x,y=p.y;while(x!==q.x){carve(x,y,1,1);x+=Math.sign(q.x-x)}while(y!==q.y){carve(x,y,1,1);y+=Math.sign(q.y-y)}carve(x,y,1,1)}
  for(let i=1;i<rooms.length;i++)corridor(rooms[i-1],rooms[i])
  for(let i=0;i<Math.floor(rooms.length/3);i++)corridor(rooms[ri(0,rooms.length-1)],rooms[ri(0,rooms.length-1)])
  if(rooms.length){const r=rooms[0];spawn.x=r.x;spawn.y=r.y+Math.floor(r.h/2)}
  if(T.style==='piscinas')for(const r of rooms)if(r.w>=5&&r.h>=4){carve(r.x+1,r.y+1,r.w-2,r.h-2,'h');if(r.w>=7&&r.h>=5)carve(r.x+2,r.y+2,r.w-4,r.h-4,'p')}
  for(let i=0;i<cols*rows/25;i++){const x=ri(1,cols-2),y=ri(1,rows-2);if(tiles[at(x,y)]===T.floor&&R()<.5)tiles[at(x,y)]=T.alt}
 }
 // Lámparas en cuadrícula y objetos sueltos que no tapan el paso.
 if(T.lamps)for(let y=2;y<rows-1;y+=T.lamps)for(let x=2+(y/T.lamps%2?2:0);x<cols-1;x+=T.lamps)if(tiles[at(x,y)]===T.floor||tiles[at(x,y)]===T.alt)props[at(x,y)]='L'
 const bag=Object.entries(T.props).flatMap(([k,n])=>Array(n).fill(k))
 for(let i=0;i<cols*rows/18&&bag.length;i++){
  const x=ri(1,cols-2),y=ri(1,rows-2),c=at(x,y);if(!walk(c)||props[c]!=='.'||tiles[c]==='h'&&R()<.8||Math.abs(x-spawn.x)+Math.abs(y-spawn.y)<3)continue
  props[c]=bag[ri(0,bag.length-1)];if(splits([c]))props[c]='.'
 }
 // Salida: la casilla de suelo más lejana de la entrada.
 const dist=new Int32Array(cols*rows).fill(-1),q=[at(spawn.x,spawn.y)];dist[q[0]]=0
 for(let i=0;i<q.length;i++){const x=q[i]%cols,y=Math.floor(q[i]/cols);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=at(x+a,y+b);if(dist[n]<0&&walk(n)){dist[n]=dist[q[i]]+1;q.push(n)}}}
 let far=q[q.length-1];if(far!==undefined&&far!==q[0]){tiles[far]='e';props[far]='E'}
 return {tiles:tiles.join(''),props:props.join(''),spawn}
}

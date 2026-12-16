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
  case 'j':grain(0,0,S,S,'#e8eae6',4);g.globalAlpha=.5;{let x=R()*S,y=0;g.strokeStyle='#c9cdc8';g.lineWidth=1;g.beginPath();g.moveTo(x,y);for(let i=0;i<6;i++){x+=(R()-.5)*16;y+=9;g.lineTo(x,y)}g.stroke()}if(variant===1){g.strokeStyle='#d4af37';g.beginPath();g.moveTo(6,40);g.quadraticCurveTo(20,30,30,36);g.stroke()}g.globalAlpha=1;px(0,S-1,S,1,'#c4c9c6');px(S-1,0,1,S,'#c4c9c6');break
  case 'f':grain(0,0,S,S,'#1f7a53',8);px(0,0,S,3,'#d4af37');px(0,S-3,S,3,'#d4af37');px(0,3,S,1,'#155c3e');px(0,S-4,S,1,'#155c3e');g.globalAlpha=.15;for(let x=4;x<S;x+=8)px(x,10,2,28,'#0c3a26');g.globalAlpha=1;break
  case 'd':grain(0,0,S,S,'#b9a04a',8);box(6,2,36,44,'#7a5230','#9a6a40','#5a3a20','#2a1a0c');px(10,6,28,17,'#86603a');px(10,26,28,16,'#86603a');px(11,7,26,1,'#a77a4a');px(11,27,26,1,'#a77a4a');box(33,22,3,4,'#e1c36b',null,'#a88d3a','#5a4a1a');break
  case 'e':grain(0,0,S,S,'#1d4026',6);px(0,0,S,4,'#2f6b3a');g.fillStyle='#8df59b';g.beginPath();g.moveTo(12,18);g.lineTo(26,18);g.lineTo(26,11);g.lineTo(38,24);g.lineTo(26,37);g.lineTo(26,30);g.lineTo(12,30);g.closePath();g.fill();break
  case 'y':grain(0,0,S,S,'#1f7a53',6);box(4,0,40,S,'#c9a232','#f0d36a','#8a6f22','#5a4810');px(23,0,2,S,'#7a611c');for(const x of[12,32])box(x,20,4,8,'#f3dd86',null,'#b08d2a','#6a5414');break
  default:px(0,0,S,S,'#16140f')
 }
 return c
}
function tileImg(k,x,y){const v=cellHash(x,y)%4,key=k+v;return tileArt[key]||(tileArt[key]=paintTile(k,v))}
// ---------- paredes ----------
const WALL={
 w:{top:'#8c7c46',trim:'#eadb98',face:'#d9c97c'},k:{top:'#3e3e3b',trim:'#8a8a84',face:'#6c6c68'},l:{top:'#98a3a9',trim:'#f1f6f8',face:'#d5dde1'},
 q:{top:'#4f2a1e',trim:'#a5674e',face:'#8a4a34'},u:{top:'#0f1c3b',trim:'#d4af37',face:'#1b2f5e'},g:{top:'#9fc9d8',trim:'#eef9fc',face:'#8fc6d8'}
}
// Cara de la pared (lo que se ve de frente), en un lienzo de 48 de alto.
function wallFace(k,variant){
 const[c,g]=canvas(),{R,px,grain,line,box}=art(g,k.charCodeAt(0)*31+variant),S=TILE_PX,W=WALL[k]
 switch(k){
  case 'w':grain(0,0,S,S,W.face,5,4);for(let x=3;x<S;x+=8){g.globalAlpha=.35;px(x,0,2,S,'#c3b166');g.globalAlpha=1}for(let y=6;y<S-8;y+=10)for(let x=(y/10%2)*4+1;x<S;x+=8){g.globalAlpha=.25;px(x,y,2,2,'#a89650');g.globalAlpha=1}if(variant===2){g.globalAlpha=.18;px(10+R()*20,6,8,30,'#7a6a30');g.globalAlpha=1}px(0,S-7,S,7,'#6e5532');px(0,S-7,S,1,'#93744a');px(0,S-1,S,1,'#3a2a14');break
  case 'k':grain(0,0,S,S,W.face,10);for(let y=0;y<S;y+=12){px(0,y,S,1,'#4f4f4c');for(let x=(y/12%2)*12;x<S;x+=24)px(x,y,1,12,'#4f4f4c')}px(0,S-4,S,4,'#4a4a47');break
  case 'l':grain(0,0,S,S,W.face,3);for(let i=0;i<S;i+=8){px(i,0,1,S,'#aab5bc');px(0,i,S,1,'#aab5bc')}px(0,S-5,S,5,'#7d8a92');break
  case 'q':grain(0,0,S,S,W.face,8,6);for(let y=0;y<S;y+=8){px(0,y,S,1,'#5e3123');for(let x=(y/8%2)*8;x<S;x+=16)px(x,y,1,8,'#5e3123')}px(0,S-4,S,4,'#4a2418');break
  case 'u':grain(0,0,S,S,W.face,5);for(let x=2;x<S;x+=16){box(x+1,8,12,26,'#22396f','#2e4a88','#16264f','#122042')}px(0,4,S,2,'#d4af37');px(0,S-8,S,2,'#d4af37');px(0,S-6,S,6,'#0f1c3b');break
  case 'g':g.globalAlpha=.75;px(0,0,S,S,W.face);g.globalAlpha=1;line(8,4,8,40,'#eef9fc',3);line(14,4,14,22,'#eef9fc',1);px(0,0,S,2,'#5b8fa3');px(0,S-3,S,3,'#5b8fa3');px(23,0,2,S,'#5b8fa3');break
 }
 return c
}
// mask: 1 = arriba no es pared, 2 = derecha, 4 = abajo, 8 = izquierda. face: si se ve la cara (debajo hay suelo).
function wallImg(k,x,y,mask,face){
 const v=cellHash(x,y)%3,key='W'+k+mask+(face?'f':'t')+v;if(tileArt[key])return tileArt[key]
 const[c,g]=canvas(),S=TILE_PX,W=WALL[k]||WALL.w,top=face?Math.round(S*.34):S
 art(g,k.charCodeAt(0)+mask*7+v).grain(0,0,S,top,W.top,5,3)
 g.fillStyle=W.trim;if(mask&1)g.fillRect(0,0,S,3);if(mask&8)g.fillRect(0,0,3,top);if(mask&2)g.fillRect(S-3,0,3,top);if(face)g.fillRect(0,top-3,S,3);else if(mask&4)g.fillRect(0,S-3,S,3)
 g.fillStyle='rgba(0,0,0,.18)';if(!(mask&1))g.fillRect(0,0,S,2)
 if(face){g.drawImage(wallFace(k,v),0,S-(S-top),S,S-top,0,top,S,S-top);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,top,S,2)}
 return tileArt[key]=c
}
// ---------- objetos de escenario ----------
const FLAT_PROPS='LIW5Q6KV' // sin sombra (están en el suelo o en el techo)
function paintProp(k){
 const[c,g]=canvas(),{R,px,grain,blot,line,box,ell}=art(g,k.charCodeAt(0)*53+3),S=TILE_PX
 if(!FLAT_PROPS.includes(k)){g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.ellipse(24,42,18,5,0,0,7);g.fill()}
 switch(k){
  case 'L':g.globalAlpha=.32;box(8,18,32,12,'#fffbe6','#ffffff','#e8dfaa','#a8a490');g.globalAlpha=1;break // panel del techo, apenas visible
  case 'C':box(9,4,30,40,'#d6c67a',null,null,'#3a2e14');px(9,4,30,8,'#8c7c46');px(9,4,30,2,'#eadb98');for(let x=12;x<38;x+=6){g.globalAlpha=.35;px(x,12,2,26,'#bba85e');g.globalAlpha=1}px(9,38,30,6,'#6e5532');px(9,38,30,1,'#93744a');break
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
  case 'O':ell(24,24,17,20,'#4a3596');ell(24,24,13,16,'#7d5ee0');ell(24,24,8,11,'#b79cff');ell(24,24,3,6,'#f2ecff');px(22,2,4,3,'#d4af37');px(22,43,4,3,'#d4af37');break
  case 'R':px(21,24,7,20,'#6b4423');px(14,40,21,5,'#6b4423');ell(24,16,18,15,'#256b3b');ell(18,14,9,8,'#2f8a4a');ell(31,14,9,8,'#2f8a4a');ell(24,9,9,7,'#3fae5f');for(let i=0;i<10;i++)box(10+R()*28,6+R()*20,3,3,['#e04646','#f0c93a','#9b5de5','#4fc3f7','#ff8fb1'][i%5]);break
  case 'G':px(10,4,3,40,'#c0c6cc');px(8,42,8,3,'#8c9399');box(13,6,26,24,'#1f7a53',null,null,'#0c2a1c');px(13,18,26,12,'#1b2f5e');px(13,6,26,2,'#d4af37');px(13,28,26,2,'#d4af37');px(37,6,2,24,'#d4af37');ell(26,18,5,5,'#d4af37');ell(26,18,3,3,'#1b2f5e');break
  case 'I':g.fillStyle='#d4af37';g.beginPath();g.moveTo(24,3);g.lineTo(42,12);g.lineTo(39,30);g.lineTo(24,45);g.lineTo(9,30);g.lineTo(6,12);g.closePath();g.fill();g.fillStyle='#1b2f5e';g.beginPath();g.moveTo(24,8);g.lineTo(37,15);g.lineTo(34,28);g.lineTo(24,39);g.lineTo(14,28);g.lineTo(11,15);g.closePath();g.fill();px(22,14,4,18,'#1f7a53');px(17,19,14,3,'#c0c6cc');break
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
  case '6':ell(24,26,19,14,'#2a1840');ell(24,27,15,11,'#120a1e');ell(24,28,10,7,'#050308');g.globalAlpha=.6;g.strokeStyle='#8a5ad0';g.lineWidth=1;g.beginPath();g.ellipse(24,27,13,9,.3,0,5);g.stroke();g.globalAlpha=1;for(let i=0;i<6;i++)px(8+R()*32,14+R()*24,2,2,'#6b5820');break
  case '7':{const tri=(pts,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill()};tri([[24,0],[48,44],[0,44]],'#0c2a1c');tri([[24,2],[46,43],[2,43]],'#1f6a48');tri([[24,2],[46,43],[24,43]],'#2a8a5e');tri([[24,16],[34,43],[14,43]],'#0a1f15');tri([[24,16],[28,43],[24,43]],'#173d2a');px(4,40,40,3,'#d4af37');px(22,0,4,4,'#d4af37');line(24,2,2,43,'#0c2a1c');line(24,2,46,43,'#0c2a1c');break}
  case '8':box(4,22,40,18,'#8a5f38','#a8774a','#6a4528','#2a1a0c');for(let i=0;i<5;i++)ell(10+i*7,24,3,2.5,['#e04646','#f0c93a','#7cf08a','#c9a232','#ff9f43'][i]);px(6,4,2,20,'#4b331d');px(40,4,2,20,'#4b331d');for(let x=4;x<44;x+=8)px(x,4,8,10,(x/8)%2?'#d4af37':'#1f7a53');px(4,14,40,2,'#0c2a1c');break
  case '9':px(23,30,2,12,'#333');box(17,14,14,18,'#ffcf6b','#ffe7a8','#d89a30','#4a3410');px(17,12,14,3,'#3b2a10');px(21,9,6,3,'#3b2a10');break
  case '0':box(6,12,36,24,'#8a5f38','#a8774a','#6a4528','#2a1a0c');px(9,36,4,8,'#4b331d');px(35,36,4,8,'#4b331d');box(14,16,8,6,'#f4f4f0',null,null,'#999');ell(32,22,4,3,'#c9c6bd');break
  case 'J':box(8,0,32,46,'#3a2460','#5a3a90','#24163e','#120a22');px(12,4,24,38,'#7d5ee0');g.globalAlpha=.6;px(14,6,20,34,'#d9ccff');g.globalAlpha=1;px(8,0,32,3,'#d4af37');box(31,22,3,4,'#d4af37',null,null,'#5a4810');break
  case 'V':box(8,8,32,34,'#2f5fa3','#3f74c0','#234a80','#0f2040');box(8,8,32,10,'#e4e6e3','#ffffff','#c4c9c6','#0f2040');px(8,18,32,2,'#234a80');break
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
// Árbol de las Esencias Raciales en grande (bloque de 2 × 2 casillas): frutos de muchos colores, uno por esencia.
let bigTree=null
function bigTreeImg(){
 if(bigTree)return bigTree
 const[c,g]=canvas(96,96),{R,px,ell}=art(g,42)
 g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.ellipse(48,86,38,8,0,0,7);g.fill()
 px(40,48,16,40,'#5a3a1e');px(44,48,4,40,'#7a5230');px(26,82,44,6,'#5a3a1e')
 for(const[x,y,r,col]of[[48,34,34,'#1f5c33'],[30,36,20,'#256b3b'],[66,36,20,'#256b3b'],[48,22,22,'#2f8a4a'],[38,26,12,'#3fae5f'],[58,20,10,'#4cc070']])ell(x,y,r,r*.85,col)
 const cols=['#e04646','#f0c93a','#9b5de5','#4fc3f7','#ff8fb1','#7cf08a','#ff9f43','#c0c6cc','#d4af37']
 for(let i=0;i<40;i++){const a=R()*6.28,d=Math.sqrt(R())*28;const x=48+Math.cos(a)*d*1.1,y=32+Math.sin(a)*d*.75;px(x,y,4,4,'#1d1a14');px(x,y,3,3,cols[i%cols.length])}
 return bigTree=c
}
const propImg=k=>propArt[k]||(propArt[k]=paintProp(k))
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
 {name:'Lámpara',rows:['L']}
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
   if(!connected())cells.forEach((c,j)=>tiles[c]=before[j])
  }
  for(let i=0;i<cols*rows/30;i++){const x=ri(1,cols-3),y=ri(1,rows-3);for(let a=0;a<2;a++)for(let b=0;b<2;b++)if(tiles[at(x+a,y+b)]===T.floor&&R()<.7)tiles[at(x+a,y+b)]=T.alt}
 }else{
  // Cuartos unidos por pasillos (con algún pasillo extra para que haya vueltas).
  for(let i=0;i<60&&rooms.length<Math.max(3,Math.floor(cols*rows/70));i++){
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
  props[c]=bag[ri(0,bag.length-1)];if(!connected())props[c]='.'
 }
 // Salida: la casilla de suelo más lejana de la entrada.
 const dist=new Int32Array(cols*rows).fill(-1),q=[at(spawn.x,spawn.y)];dist[q[0]]=0
 for(let i=0;i<q.length;i++){const x=q[i]%cols,y=Math.floor(q[i]/cols);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=at(x+a,y+b);if(dist[n]<0&&walk(n)){dist[n]=dist[q[i]]+1;q.push(n)}}}
 let far=q[q.length-1];if(far!==undefined&&far!==q[0]){tiles[far]='e';props[far]='E'}
 return {tiles:tiles.join(''),props:props.join(''),spawn}
}

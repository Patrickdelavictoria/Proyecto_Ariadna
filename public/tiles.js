// Piezas de nivel: dibujo en pixel art (16 × 16, generado aquí mismo, sin archivos), módulos para estampar
// y el generador de niveles por tema. Las reglas de cada pieza (si se pisa, si deja ver) vienen del servidor
// (src/tiles.js) en worldMap.defs; aquí solo se dibujan.
const TILE_PX=16
const tileArt={}
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const cellHash=(x,y)=>((x*73856093)^(y*19349663))>>>0
// Pinta una pieza en un lienzo de 16 × 16. variant cambia las manchas para que el suelo no se vea repetido.
function paintTile(k,variant){
 const c=document.createElement('canvas');c.width=c.height=TILE_PX
 const g=c.getContext('2d'),R=rng(k.charCodeAt(0)*977+variant*131+7)
 const px=(x,y,col,w=1,h=1)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 const fill=col=>px(0,0,col,16,16)
 const speck=(cols,n)=>{for(let i=0;i<n;i++)px(Math.floor(R()*16),Math.floor(R()*16),cols[Math.floor(R()*cols.length)])}
 switch(k){
  case 'a':fill('#ad953b');speck(['#a08830','#bba348','#978030'],38);if(variant===3){px(4,7,'#957d2f',4,2);px(6,6,'#957d2f',3,1);px(9,8,'#957d2f',2,1)}break
  case 'm':fill('#a08a3a');speck(['#937d31','#ad9747'],30);{const o=2+variant*2;px(o,6,'#8a7530',6,3);px(o+1,5,'#8a7530',4,1);px(o+1,9,'#8a7530',3,1);px(o+2,7,'#9c8a4a',2,1)}break
  case 'o':fill('#9b988d');speck(['#a7a498','#8f8c82'],20);px(0,0,'#7f7c72',16,1);px(0,0,'#7f7c72',1,16);px(0,8,'#8a877d',16,1);px(8,0,'#8a877d',1,16);break
  case 'c':fill('#7a7a77');speck(['#6c6c69','#878784','#73736f'],46);if(variant===2){px(3,10,'#5f5f5c',6,1);px(8,9,'#5f5f5c',3,1)}break
  case 'b':fill('#dde2e5');for(let i=0;i<16;i+=4){px(i,0,'#b8c3ca',1,16);px(0,i,'#b8c3ca',16,1)}speck(['#cfd6da'],6);break
  case 'r':fill('#3f444a');for(let y=1;y<16;y+=4)for(let x=1;x<16;x+=4)px(x,y,'#1c1f23',2,2);px(0,0,'#596068',16,1);break
  case 'n':fill('#4d7a39');speck(['#5c8d45','#3f6a2f','#6a9e4f'],44);break
  case 't':fill('#6b5035');speck(['#5d442c','#7a5c3f','#806347'],40);break
  case 'h':fill('#4f8faa');speck(['#5fa1bb','#4483a0'],26);px(2+variant,5,'#8cc7da',4,1);px(9-variant,11,'#8cc7da',3,1);break
  case 'p':fill('#1f4e73');speck(['#245a83','#1a4466'],26);px(3,4+variant,'#3f78a3',5,1);px(10,10-variant,'#3f78a3',4,1);break
  case 'x':fill('#050507');if(variant===1)px(7,9,'#26233a');if(variant===2)px(3,4,'#1a1828');break
  case 'w':fill('#e6d88f');for(let x=1;x<16;x+=4)px(x,0,'#d2c172',1,16);for(let y=3;y<16;y+=6)for(let x=3;x<16;x+=4)px(x,y,'#cdb96a');px(0,0,'#f3e9b4',16,1);break
  case 'k':fill('#5e5e5b');px(0,7,'#4d4d4a',16,1);px(7,0,'#4d4d4a',1,7);px(3,8,'#4d4d4a',1,8);px(12,8,'#4d4d4a',1,8);speck(['#686865','#555552'],18);break
  case 'l':fill('#d0d7db');for(let i=0;i<16;i+=3){px(i,0,'#aab5bc',1,16);px(0,i,'#aab5bc',16,1)}break
  case 'q':fill('#8a4a34');for(let y=0;y<16;y+=4){px(0,y,'#5e3123',16,1);for(let x=(y/4)%2?2:6;x<16;x+=8)px(x,y,'#5e3123',1,4)}speck(['#9a5640'],10);break
  case 'g':fill('#8fc6d8');px(2,2,'#d8f2fa',2,9);px(5,2,'#d8f2fa',1,5);px(0,0,'#5b8fa3',16,1);px(0,15,'#5b8fa3',16,1);break
  case 'd':fill('#b39a3e');px(2,0,'#6e4a2b',12,16);px(3,1,'#86603a',10,14);px(4,2,'#6e4a2b',8,5);px(4,9,'#6e4a2b',8,5);px(11,8,'#e1c36b',2,2);break
  case 'e':fill('#1d4026');px(0,0,'#2f6b3a',16,2);px(4,5,'#8df59b',8,6);px(9,3,'#8df59b',2,10);px(11,5,'#8df59b',2,6);break
  case 'j':fill('#e4e6e3');speck(['#d6d9d6','#eef0ed'],20);px(0,15,'#c4c9c6',16,1);px(15,0,'#c4c9c6',1,16);if(variant===1){px(3,4,'#d4af37',1,1);px(4,5,'#c9b46a',3,1);px(7,6,'#d0c48e',2,1)}if(variant===3){px(9,9,'#cfd3cf',4,1);px(12,10,'#cfd3cf',2,1)}break
  case 'f':fill('#1f7a53');speck(['#1a6a48','#24875c'],22);px(0,0,'#d4af37',16,1);px(0,15,'#d4af37',16,1);px(0,1,'#155c3e',16,1);px(0,14,'#155c3e',16,1);break
  case 'u':fill('#1b2f5e');px(0,0,'#2a4580',16,2);px(0,7,'#d4af37',16,1);px(0,8,'#a8892c',16,1);for(let x=2;x<16;x+=5)px(x,10,'#24396d',2,5);px(0,15,'#0f1c3b',16,1);break
  case 'y':fill('#1f7a53');px(1,0,'#a8892c',14,16);px(2,1,'#d4af37',12,14);px(7,1,'#8a6f22',2,14);px(4,6,'#f3dd86',2,2);px(10,6,'#f3dd86',2,2);break
  default:fill('#16140f')
 }
 return c
}
function tileImg(k,x,y){const v=cellHash(x,y)%4,key=k+v;return tileArt[key]||(tileArt[key]=paintTile(k,v))}
// Objetos de escenario (capa de arriba): fondo transparente.
function paintProp(k){
 const c=document.createElement('canvas');c.width=c.height=TILE_PX
 const g=c.getContext('2d'),px=(x,y,col,w=1,h=1)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 switch(k){
  case 'L':px(2,5,'#8c8a80',12,6);px(3,6,'#fff9d6',10,4);px(3,8,'#e9e1a8',10,1);break
  case 'C':px(3,1,'#bdb7a2',10,15);px(3,1,'#d4cfba',3,15);px(11,1,'#8f8a78',2,15);px(2,14,'#6f6b5d',12,2);break
  case 'D':px(1,6,'#6b4a2c',14,7);px(1,6,'#8a6440',14,2);px(2,13,'#4b331d',2,3);px(12,13,'#4b331d',2,3);px(5,2,'#30343a',6,4);px(6,3,'#7fb4d6',4,2);break
  case 'S':px(5,3,'#3c3f46',6,6);px(4,9,'#2c2f35',8,3);px(5,12,'#1d1f23',1,3);px(10,12,'#1d1f23',1,3);break
  case 'A':px(3,1,'#7d8288',10,15);px(4,3,'#9aa0a6',8,3);px(4,8,'#9aa0a6',8,3);px(7,4,'#3a3d40',2,1);px(7,9,'#3a3d40',2,1);break
  case 'P':px(5,11,'#8a4a2a',6,5);px(4,10,'#a35a34',8,2);px(4,3,'#3f8a3b',8,7);px(2,5,'#4fa349',4,4);px(10,4,'#4fa349',4,4);px(6,1,'#5cb556',4,3);break
  case 'B':px(1,7,'#a57a45',8,8);px(1,7,'#c39459',8,2);px(7,3,'#a57a45',8,8);px(7,3,'#c39459',8,2);px(10,3,'#7e5b33',2,8);break
  case 'M':px(2,0,'#24486b',12,16);px(3,1,'#9fd8ff',7,9);px(11,2,'#d8dde2',2,6);px(3,12,'#14283c',8,2);break
  case 'E':px(2,5,'#173a20',12,6);px(3,6,'#57e06c',10,4);px(4,7,'#d9ffde',1,2);px(6,7,'#d9ffde',1,2);px(8,7,'#d9ffde',1,2);px(10,7,'#d9ffde',2,2);break
  case 'T':px(2,9,'#6d6a63',3,2);px(7,11,'#85817a',4,2);px(11,6,'#6d6a63',2,2);px(5,4,'#57544e',2,1);px(9,13,'#57544e',3,1);break
  case 'W':g.fillStyle='#5b97b8aa';g.beginPath();g.ellipse(8,9,6,4,0,0,7);g.fill();px(5,7,'#a8dcef',3,1);break
  case 'U':px(0,6,'#6c737a',16,4);px(0,6,'#8d959c',16,1);px(5,5,'#4f555b',2,6);px(12,5,'#4f555b',2,6);break
  case 'K':for(let i=0;i<4;i++)px(2,2+i*4,i%2?'#77746b':'#8f8b80',12,3);px(2,14,'#5b5850',12,2);break
  case 'F':px(5,1,'#f1efe6',6,15);px(5,4,'#c9483b',6,3);px(5,10,'#c9483b',6,3);px(6,0,'#ffe7a0',4,2);break
  case 'O':g.fillStyle='#6b4fd0';g.beginPath();g.ellipse(8,8,6,7,0,0,7);g.fill();g.fillStyle='#b79cff';g.beginPath();g.ellipse(8,8,4,5.5,0,0,7);g.fill();g.fillStyle='#efe6ff';g.beginPath();g.ellipse(8,8,1.6,3,0,0,7);g.fill();px(7,0,'#d4af37',2,1);px(7,15,'#d4af37',2,1);break
  case 'R':px(7,9,'#6b4423',3,7);px(5,14,'#6b4423',7,2);g.fillStyle='#2f8a4a';g.beginPath();g.arc(8,6,6.5,0,7);g.fill();g.fillStyle='#3fae5f';g.beginPath();g.arc(6,5,3.5,0,7);g.fill();for(const[x,y,c]of[[4,7,'#e04646'],[10,4,'#f0c93a'],[11,8,'#9b5de5'],[6,2,'#4fc3f7'],[8,8,'#ff8fb1']])px(x,y,c,2,2);break
  case 'G':px(3,1,'#c0c6cc',1,15);px(2,15,'#8c9399',3,1);px(4,2,'#1f7a53',9,5);px(4,7,'#1b2f5e',9,4);px(4,2,'#d4af37',9,1);px(4,10,'#d4af37',9,1);px(12,2,'#d4af37',1,9);px(7,5,'#d4af37',3,3);break
  case 'I':g.fillStyle='#d4af37';g.beginPath();g.moveTo(8,1);g.lineTo(14,4);g.lineTo(13,10);g.lineTo(8,15);g.lineTo(3,10);g.lineTo(2,4);g.closePath();g.fill();g.fillStyle='#1b2f5e';g.beginPath();g.moveTo(8,3);g.lineTo(12,5);g.lineTo(11,9);g.lineTo(8,13);g.lineTo(5,9);g.lineTo(4,5);g.closePath();g.fill();px(7,5,'#1f7a53',2,5);px(6,6,'#c0c6cc',4,1);break
  case 'H':px(1,1,'#5a3b22',14,14);for(let y=2;y<14;y+=4){px(2,y,'#3b2616',12,3);for(let x=2;x<14;x+=2)px(x,y,['#a33b2f','#2f5fa3','#d4af37','#3c8a4f','#c0c6cc'][(x+y)%5],1,3)}break
  case 'N':px(0,5,'#1b2f5e',16,8);px(0,5,'#d4af37',16,1);px(0,6,'#e4e6e3',16,2);px(0,12,'#0f1c3b',16,1);px(6,9,'#d4af37',4,2);break
  case 'Q':px(1,7,'#7a5533',14,3);px(1,7,'#93693f',14,1);px(2,10,'#4b331d',2,4);px(12,10,'#4b331d',2,4);break
  case 'X':px(1,3,'#4b331d',14,10);px(2,4,'#d9c79a',12,8);px(3,5,'#7fae7a',4,3);px(8,7,'#6f9ccc',4,3);px(5,9,'#c9483b',1,1);px(10,5,'#c9483b',1,1);px(2,13,'#3b2616',2,2);px(12,13,'#3b2616',2,2);break
  case 'Y':px(2,1,'#4b331d',12,15);px(3,2,'#2b2016',10,13);px(4,3,'#c0c6cc',1,10);px(6,3,'#c0c6cc',1,9);px(9,4,'#8c6b3a',1,9);px(11,3,'#c0c6cc',1,10);px(3,12,'#d4af37',10,1);break
  case 'Z':px(7,4,'#b08a5a',2,11);px(4,6,'#b08a5a',8,2);g.fillStyle='#d8b98a';g.beginPath();g.arc(8,3,2.5,0,7);g.fill();px(5,14,'#6b4423',6,2);px(7,8,'#c9483b',2,2);break
 }
 return c
}
const propArt={}
// Árbol de las Esencias Raciales en grande (32 × 32, para un bloque de 2 × 2 casillas): frutos de muchos colores, uno por esencia.
let bigTree=null
function bigTreeImg(){
 if(bigTree)return bigTree
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),px=(x,y,col,w=1,h=1)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 px(13,18,'#5a3a1e',6,12);px(14,18,'#7a5230',2,12);px(9,28,'#5a3a1e',14,3);px(10,27,'#5a3a1e',3,2);px(19,27,'#5a3a1e',3,2)
 for(const[x,y,r,col]of[[16,11,11,'#256b3b'],[10,12,7,'#2f8a4a'],[22,12,7,'#2f8a4a'],[16,7,7,'#3fae5f'],[12,9,4,'#4cc070']]){g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
 const R=rng(42),cols=['#e04646','#f0c93a','#9b5de5','#4fc3f7','#ff8fb1','#7cf08a','#ff9f43','#c0c6cc','#d4af37']
 for(let i=0;i<22;i++){const a=R()*6.28,d=Math.sqrt(R())*10;px(Math.round(16+Math.cos(a)*d*1.1),Math.round(11+Math.sin(a)*d*.8),cols[i%cols.length],2,2)}
 return bigTree=c
}
const propImg=k=>propArt[k]||(propArt[k]=paintProp(k))
// Muestra de una pieza para la paleta del editor.
function tileSwatch(layer,k){
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.imageSmoothingEnabled=false
 if(layer==='tiles'){if(k==='.'){g.fillStyle='#16140f';g.fillRect(0,0,32,32);g.strokeStyle='#5a5240';g.setLineDash([3,3]);g.strokeRect(2,2,28,28)}else g.drawImage(tileImg(k,1,2),0,0,32,32)}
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

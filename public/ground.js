// Detalle procedural del suelo: manchas grandes, grietas, transiciones entre suelos y agua en movimiento.
// Todo sale de la posición de la casilla, así que es igual para todos, no cambia al recargar y no se guarda.
const suelo=(()=>{
 const S=TILE_PX,cache=new Map(),keep=(k,make)=>{let v=cache.get(k);if(!v)cache.set(k,v=make());return v}
 const rand=(x,y,n)=>{let h=cellHash(x+n*131,y+n*57);h^=h>>>13;h=Math.imul(h,1274126177)>>>0;return((h^h>>>16)>>>0)/4294967296}
 const smooth=t=>t*t*(3-2*t)
 function noise(x,y,n){ // ruido de valor, suave y continuo entre casillas
  const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b)
  return lerp(lerp(rand(a,b,n),rand(a+1,b,n),u),lerp(rand(a,b+1,n),rand(a+1,b+1,n),u),v)
 }
 // Desgaste de todo el nivel en un solo lienzo: 4 píxeles por casilla para el mapa más grande (120 × 80).
 const wear=()=>keep('wear',()=>{
  const[c,g]=canvas(480,320),img=g.createImageData(480,320),a=img.data
  for(let y=0;y<320;y++)for(let x=0;x<480;x++){
   const n=noise(x/26,y/26,1)*.6+noise(x/9,y/9,2)*.28+noise(x/3.5,y/3.5,3)*.12,i=(y*480+x)*4
   if(n>.52){a[i]=20;a[i+1]=12;a[i+2]=18;a[i+3]=Math.min(84,(n-.52)*330)}
   else if(n<.42){a[i]=255;a[i+1]=238;a[i+2]=196;a[i+3]=Math.min(34,(.42-n)*190)}
  }
  g.putImageData(img,0,0);return c
 })
 // Suelos que se derraman sobre sus vecinos con un borde irregular.
 const SPREAD={n:5,t:4,m:3,i:2},HARD='xphdes'
 function edge(k,dir,v){return keep('edge'+k+dir+v,()=>{
  const[c,g]=canvas(),R=rng(k.charCodeAt(0)*61+dir*17+v*7+3);let deep=7
  for(let i=0;i<S;i+=3){
   deep=Math.max(3,Math.min(13,deep+(R()-.5)*7));const dots=R()<.4?deep+3+R()*5:0
   const put=(at,len)=>dir===0?g.fillRect(i,at,3,len):dir===2?g.fillRect(i,S-at-len,3,len):dir===3?g.fillRect(at,i,len,3):g.fillRect(S-at-len,i,len,3)
   put(0,deep);if(dots)put(dots,3)
  }
  g.globalCompositeOperation='source-in';g.drawImage(tileImg(k,v,dir),0,0);return c
 })}
 const CRACKS={c:'#3d3d3a',k:'#3d3d3a',i:'#2b2e31',o:'#55524b',b:'#8fa0a8',t:'#3c2a1a'}
 function crack(k,v){return keep('crack'+k+v,()=>{
  const[c,g]=canvas(),R=rng(v*97+k.charCodeAt(0));g.fillStyle=CRACKS[k]
  const branch=(x,y,a,n)=>{while(n-->0&&x>1&&y>1&&x<S-2&&y<S-2){g.globalAlpha=.75;g.fillRect(x|0,y|0,1+(n>9),1);g.globalAlpha=.25;g.fillRect(x|0,(y|0)+1,1,1);a+=(R()-.5)*.9;x+=Math.cos(a);y+=Math.sin(a);if(R()<.07&&n>6)branch(x,y,a+(R()<.5?1:-1)*(.6+R()*.6),n*.6|0)}}
  branch(6+R()*36,6+R()*36,R()*6.28,26+R()*18);return c
 })}
 // Se llama al pintar cada casilla de suelo, después de su baldosa.
 function detail(s,c,k,x,y,size){
  const X=Math.floor(x*size),Y=Math.floor(y*size),W=Math.ceil(size)+1
  if(!HARD.includes(k)){
   [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],dir)=>{const n=s.inside(x+dx,y+dy)&&s.chr('tiles',x+dx,y+dy);if(n&&(SPREAD[n]||0)>(SPREAD[k]||0))c.drawImage(edge(n,dir,cellHash(x,y)%3),X,Y,W,W)})
   if(CRACKS[k]&&cellHash(x*3,y*5+1)%11===0)c.drawImage(crack(k,cellHash(x,y)%6),X,Y,W,W)
  }
  if(k!=='x'&&k!=='e'){c.save();c.imageSmoothingEnabled=true;c.drawImage(wear(),x%120*4,y%80*4,4,4,X,Y,W,W);c.restore()}
 }
 // Agua: destellos que se desplazan. Solo en las casillas visibles.
 function water(c,k,x,y,s,now){
  const h=cellHash(x,y),u=s/48;c.fillStyle=k==='p'?'#8fc7ea':'#dff5fb'
  for(let i=0;i<3;i++){
   const t=now/(1500+i*420)+h%97+i*2.1,w=(8+6*Math.sin(t*.7))*u;c.globalAlpha=.1+.16*(.5+.5*Math.sin(t))
   c.fillRect(Math.round(x*s+(8+i*9)*u+Math.sin(t*.5)*5*u),Math.round(y*s+(9+i*14)*u+Math.cos(t*.4)*2*u),Math.round(w),Math.max(1,Math.round(1.5*u)))
  }
  c.globalAlpha=1
 }
 return{detail,water}
})()

// Animaciones de las torretas. Ejecutar desde la raíz con Node e ImageMagick (convert).
import {execFileSync} from 'node:child_process';
let pixels, width, height, size, ox, oy;
function sheet(n, cols, rows, draw, path) {
  size=n; width=n*cols; height=n*rows;
  pixels=Buffer.alloc(width*height*4);
  for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
    ox=x*n; oy=y*n; draw(x,y);
  }
  execFileSync('convert',['-size',width+'x'+height,'-depth','8','rgba:-','-strip','PNG8:'+path],{input:pixels});
}
function dot(x,y,c) {
  x=Math.round(x); y=Math.round(y);
  if(x>=0&&x<size&&y>=0&&y<size) pixels.writeUInt32BE(c*256+255,4*((oy+y)*width+ox+x));
}
const ink=0x21172c, white=0xfffadc, gold=0xffbb3b, rust=0xb14929;
function oval(x,y,w,h,c){
  for(let j=-h;j<=h;j++)for(let i=-w;i<=w;i++)if((i/(w+.32))**2+(j/(h+.32))**2<=1)dot(x+i,y+j,c);
}
function line(x,y,a,b,c,r=0){
  const n=Math.ceil(Math.hypot(x-a,y-b))||1;
  for(let i=0;i<=n;i++)oval(x+(a-x)*i/n,y+(b-y)*i/n,r,r,c);
}
function orb(x,y,w,h,[dark,mid,light]){
  oval(x,y,w,h,ink);oval(x,y,w-1,h-1,dark);
  oval(x,y-1,w-2,h-2,mid);oval(x-1,y-2,w-3,h-3,light);
}
const tints=[[0x246245,0x7ed333,0xe5ff72],[0xba4a1e,0xff9c24,0xffea68],[0x8a103d,0xf73545,0xff9774]];
for(const col of [false,true]){
  const dir='media/invocaciones/'+(col?'lanzadora-de-coles':'planta-lanzaguisantes')+'/';
  function ball(x,y,p){
    orb(x,y,6,6,p);
    if(col)for(const d of [-1,1]){
      line(x+d*5,y-2,x-d,y+4,p[0],1);
      line(x+d*5,y-1,x+d,y+4,p[1],1);
      line(x+d*5,y-1,x+d*2,y+2,p[2]);
    }
    line(x-2,y-3,x-1,y-3,white);
  }
  sheet(16,3,1,i=>ball(8,8,tints[i]),dir+'tonos.png');
  for(const state of ['normal','soldado','marchita']){
    const wilt=state==='marchita', army=state==='soldado';
    const leaf=wilt?[0x653830,0xa96637,0xd39a52]:col?[0x12414a,0x208869,0x7bdf99]:[0x164133,0x3b963b,0x9adb42];
    const skin=wilt?[0x624037,0x927555,0xc6ac68]:col?[0x513178,0x9757b6,0xe194ef]:[0x176643,0x65bf39,0xc3f65a];
    sheet(48,4,16,(i,row)=>{
      const a=row*Math.PI/4, dx=-Math.sin(a),dy=Math.cos(a), back=dy<-.1;
      const bob=[0,1,0,-1][i], push=row>=8?[-2,-4,3,1][i]:0;
      const x=23+dx*(col?4+push:2+push), y=21+dy*(2+push*.4)+(wilt?6:0)+(row<8?bob:Math.abs(push)*.5);
      // Puntas de las hojas y nervaduras.
      function frond(u,v,d,h){
        for(let j=0;j<2;j++)for(let l=0;l<=12;l++){
          const q=l/12, r=Math.round(4*Math.sin(q*Math.PI));
          oval(u+d*q,v+h*q-3*Math.sin(q*Math.PI),r+1-j,r+1-j,j?leaf[1]:ink);
        }
        line(u,v,u+d*.6,v+h*.6-3,leaf[0]);line(u+d*.45,v+h*.45-5,u+d*.8,v+h*.8-3,leaf[2]);
      }
      for(const d of [-1,1])frond(23,40,18*d,wilt?3:-8+bob);
      line(23,40,x,y,ink,4);line(23,40,x,y,leaf[0],3);line(22,40,x-1,y,leaf[2],1);
      for(const d of [-1,1])frond(23,40,13*d,wilt?5:3);
      if(army){line(19,34,28,34,ink,2);line(19,33,28,33,0xf14538,1);line(27,34,35,37,rust,1)}
      // El brazo de madera se carga hacia atrás y pivota al soltar la col.
      if(col){
        const side=dx<-.1?1:-1, u=23+side*(13-push*.8+dy*1.5),v=11+bob+3*dy+(wilt?6:0)+Math.max(0,-push);
        line(23,35,u,v,ink,3);line(23,35,u,v,0x944232,2);line(22,35,u-1,v,gold);
        orb(u,v+3,7,4,[rust,gold,white]);
        if(push<1)ball(u,v,[0x37245c,0x8851be,0xeeb1ff]);
      }
      function muzzle(){
        for(let j=5;j<=12;j++){
          const u=x+dx*j,v=y+dy*j*.56+2;
          orb(u,v,5,5,j>=9?[rust,gold,white]:leaf);
        }
        const u=x+dx*12, v=y+dy*6.72+2;
        oval(u,v,Math.round(1+3*Math.abs(dy)),3,ink);
        dot(u,v+2,rust);
      }
      if(back&&!col)muzzle();
      if(!army)for(const d of [-1,1])frond(x,y-7,d*9,wilt?7:-6+bob);
      orb(x,y,11,10,skin);
      if(back)frond(x,y+6,-dx*9,-13);
      if(col||back)for(const d of [-1,1])frond(x,y+8,d*10,wilt?0:back?-10:-6);
      if(!back)for(const d of [-1,1]){
        if(Math.abs(dx)>.85&&d*dx<0)continue;
        const u=x+dx*5+d*(Math.abs(dx)>.85?0:5),v=y+(col?0:-2);
        if(wilt)line(u-2,v+1,u+1,v,ink,1);
        else {oval(u,v,2,3,ink);line(u-1,v-2,u,v-2,white);dot(u,v+2,gold)}
      }
      if(!col&&!back)muzzle();
      if(army){
        const u=x+dx*2,v=y-7;
        orb(x,v-2,11,7,[0x183235,0x386051,0x809653]);
        line(u-11,v,u+11,v,ink,2);line(u-11,v-1,u+11,v-1,0x687d45,1);
        if(!back){line(u-3,v-6,u,v-3,gold,1);line(u,v-3,u+3,v-6,gold,1);dot(u,v-4,white)}
      }
    },dir+state+'.png');
  }
}

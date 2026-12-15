const c=document.querySelector('canvas'),g=c.getContext('2d'),W=c.width=1600,H=c.height=540,F=620
const img=g.createImageData(W,H),a=img.data
const map=['###############','#   #     #   #','#   #  #  #   #','#      #      #','#   #     #   #','#   #  #      #','#      #  #   #','#  ##     #   #','#         #   #','#   #  #      #','###############']
let seed=9
function rand(){return (seed=seed*16807%2147483647)/2147483647}
for(let x=0;x<W;x++){
 let u=(x-1020)/F,dx=u*.98+.19,dy=-.98+u*.19,X=5.35,Y=9.55,i=5,j=9,d,side
 while(true){
 let h=(i+(dx>0)-X)/dx,v=(j-Y)/dy
 side=h<v;d=side?h:v
 if(side)i+=Math.sign(dx);else j--
 if(map[j][i]=='#')break
 }
 for(let y=0;y<H;y++){
 let z=(y-282)/F,t=Math.min(d,Math.abs(.81/z)),p=X+t*dx,q=Y+t*dy,r=p%1,s=q%1
 let lamp=Math.hypot(p%2-.98,q%2-1),light=.48+.55*Math.cos(lamp*1.85),b,red=1.12,blue=.49
 if(t===d){
 let m=side?q:p,e=.81-z*d
 let stripe=Math.cos(m*150+Math.abs(e*42%6-3)*2)
 b=(side?68:98)+light*86+stripe*6+Math.sin(m*40)*4
 b*=Math.min(1,.65+e*1.8,.65+(1.62-e)*2)
 if(e<.05)b*=.28
 }else if(z<0){
 b=110+70*light;blue=.77
 if(r<.012||s<.012||Math.abs(r-.5)<.006)b*=.43
 if(p%2>.5&&p%2<1&&q%2<1&&r>.514&&s>.024&&s<.97){b=430;blue=.85}
 }else{b=54+light*60+rand()*23;blue=.56}
 b*=Math.exp(-.054*t)*(1-.28*(2*y/H-1)**2)
 let k=4*(y*W+x),noise=(rand()-.5)*23
 a[k]=b*red+noise;a[k+1]=b+noise;a[k+2]=b*blue+noise;a[k+3]=255
 }
}
g.putImageData(img,0,0)

import {chromium} from 'playwright-core'
import {TILES,PROPS} from '../src/tiles.js'

export async function navegador(origin){
 const opciones=process.env.ARIADNA_CHROMIUM?{executablePath:process.env.ARIADNA_CHROMIUM}:
  process.platform==='win32'?{channel:'msedge'}:process.platform==='darwin'?{channel:'chrome'}:{executablePath:'/usr/bin/chromium'}
 const browser=await chromium.launch({...opciones,headless:true,chromiumSandbox:!process.env.ARIADNA_CHROMIUM})
 const ctx=await browser.newContext({viewport:{width:1280,height:720},acceptDownloads:false,serviceWorkers:'block'})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
 const page=await ctx.newPage()
 page.on('popup',p=>p.close())
 // Se reutilizan las rutinas de dibujo de la mesa para construir un atlas nativo.
 await page.goto(origin+'/dev/login?as=kael')
 await page.route(/\/dev(\/|$|\?)/,route=>route.abort())
 const atlas=await page.evaluate(({t,p})=>{
  const keys=[...t.flatMap(k=>[0,1,2,3].map(v=>'t'+k+v)),...p.map(k=>'p'+k),'caja','archivo','maquina','gacha0','gacha1','gacha2','gacha3','gacha4']
  const [c,g]=canvas(16*48,Math.ceil(keys.length/16)*48)
  keys.forEach((s,i)=>{
   const k=s[1]
   const x=i%16*48,y=Math.floor(i/16)*48
   if(s.startsWith('gacha'))return world.machine(g,{gacha:Number(s[5])},x,y,48,1)
   const key={caja:'caja-carton',archivo:'archivero',maquina:'maquina-expendedora'}[s]
   if(key)return world.container(g,{container:{key}},x,y,48,1)
   const img=s[0]==='p'?propImg(k):WALL[k]?wallImg(k,Number(s[2]),1,0,true):pieceArt['t'+k]||paintTile(k,Number(s[2]))
   g.drawImage(img,i%16*48,Math.floor(i/16)*48,48,48)
  })
  return {keys,png:c.toDataURL().split(',')[1]}
 },{t:Object.keys(TILES),p:Object.keys(PROPS)})
 async function entrada({tipo,x,y,key,delta}){
  if(tipo==='mover')await page.mouse.move(x,y)
  if(tipo==='bajar'||tipo==='subir'){
   await page.mouse.move(x,y)
   if(tipo==='bajar')await page.mouse.down()
   else await page.mouse.up()
  }
  if(tipo==='rueda')await page.mouse.wheel(0,delta)
  if(tipo==='tecla')await page.keyboard.down(key)
  if(tipo==='soltar')await page.keyboard.up(key)
  if(tipo==='texto')await page.keyboard.insertText(key)
 }
 return {browser,page,atlas,entrada}
}

// Lamina, modelo y los dos encimados, con una regla en milimetros. Es la forma de ver cuanto se aparta una cara de su dibujo.
//   node encima.mjs salida.png '{"lam":"shiro/lamina.jpg","de":2000,"r":[174,166,334,326]}' '{"m":"shiro","clip":"risa","t":0.5,"giro":0,"alto":0.2755,"y":1.3795,"fov":4.6,"pitch":-6.2}' [ancho] [cada cuantos mm]
// lam: r es el cuadro de la lamina, [x0,y0,x1,y1], con la lamina llevada a «de» puntos de ancho. m: lo mismo que pide mira.mjs; «alto» son los metros que caben en ese cuadro.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { abre, sirve } from './mira.mjs'
const AQUI = dirname(fileURLToPath(import.meta.url)), [sal, l, m, w = 900, paso = 10] = process.argv.slice(2)
if (!m) { console.log('Uso: node encima.mjs salida.png \'{lamina}\' \'{modelo}\' [ancho] [mm]'); process.exit(1) }
const L = JSON.parse(l), M = JSON.parse(m), s = await sirve({ '/personajes': join(AQUI, '..', 'personajes'), '/': join(AQUI, 'visor') }), v = await abre(s.url + '/prueba.html')
try {
  await v.espera('self.LISTO===true')
  const d = await v.evalua(`(async()=>{const W=${+w},P=${+paso}/1000,L=${JSON.stringify(L)},M=${JSON.stringify(M)},carga=async(c)=>{const i=new Image(),u=await hoja([c],{ancho:W*2,alto:W*2,columnas:1});await new Promise(r=>{i.onload=r;i.src=u});return i};
    const a=await carga(L),b=await carga(M),k=document.createElement('canvas'),x=k.getContext('2d');k.width=W*3;k.height=W;x.imageSmoothingQuality='high';
    x.drawImage(a,0,0,W,W);x.drawImage(b,W,0,W,W);x.drawImage(a,2*W,0,W,W);x.globalAlpha=.5;x.drawImage(b,2*W,0,W,W);x.globalAlpha=1;
    const e=W/M.alto,cx=M.x??0,cy=M.y;x.font='11px monospace';
    for(let q=0;q<3;q++){for(let z=Math.ceil((cy-M.alto/2)/P)*P;z<cy+M.alto/2;z+=P){const y=W/2-(z-cy)*e;x.fillStyle='#0008';x.fillRect(q*W,y,W,1);x.fillStyle='#00f';x.fillText(Math.round(z*1000),q*W+2,y-2)}
      for(let h=Math.ceil((cx-M.alto/2)/P)*P;h<cx+M.alto/2;h+=P){const X=q*W+W/2+(h-cx)*e;x.fillStyle=Math.abs(h)<1e-6?'#f00c':'#0006';x.fillRect(X,0,1,W);x.fillStyle='#00f';x.fillText(Math.round(h*1000),X+2,W-4)}}
    return k.toDataURL('image/png')})()`)
  writeFileSync(sal, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); console.log('foto', sal)
} finally { await v.cierra(); s.cierra() }

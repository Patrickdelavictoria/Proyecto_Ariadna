// Pone al día la carpeta «pagina»: visor, modelos y (con --fotos) las fotos. node pagina.mjs [--fotos]
// El video y su portada se graban aparte, dentro del juego.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { abre, sirve } from './mira.mjs'
const AQUI = dirname(fileURLToPath(import.meta.url)), PAG = join(AQUI, '..', 'pagina'), GENTE = ['vincere', 'sakury', 'hoshika', 'sebastian', 'shiro', 'alice', 'dranx', 'brando'], PORTADA = 'vincere'
for (const f of ['visor.js', 'motor3d.js', 'suelo.js']) copyFileSync(join(AQUI, 'visor', f), join(PAG, f))
for (const id of GENTE) writeFileSync(join(PAG, id + '.js'), `(self.MODELOS ??= {}).${id} = '${readFileSync(join(AQUI, '..', 'personajes', id, id + '.glb')).toString('base64')}'\n`)
if (process.argv.includes('--fotos')) spawnSync(process.execPath, [join(AQUI, 'fotos_pagina.mjs'), PAG], { stdio: 'inherit' })
// portada: lo mismo que se ve al abrir la página
const s = await sirve({ '/': PAG }), v = await abre(s.url + '/index.html', { ancho: 1280, alto: 900 })
try {
  await v.espera('!!self.VISOR?.visto'); await v.pausa(600)
  const u = await v.evalua(`(async()=>{VISOR.fija({quien:'${PORTADA}',movimiento:'pose',camara:'cuerpo',giro:-.12,t:0});const l=document.getElementById('lienzo'),k=document.createElement('canvas'),x=k.getContext('2d'),r=l.width/l.height;k.width=1280;k.height=Math.round(1280/r);const g=x.createRadialGradient(640,k.height*.3,0,640,k.height*.3,k.width*1.05);g.addColorStop(0,'#4a3a5e');g.addColorStop(.48,'#2a2138');g.addColorStop(1,'#181322');x.fillStyle=g;x.fillRect(0,0,k.width,k.height);VISOR.fija({quien:'${PORTADA}',movimiento:'pose',camara:'cuerpo',giro:-.12,t:0});x.drawImage(l,0,0,k.width,k.height);return k.toDataURL('image/jpeg',.86)})()`)
  writeFileSync(join(PAG, 'poster.jpg'), Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')); console.log('página al día')
} finally { for (const r of v.registro.filter((r) => r[0] !== 'log' && r[0] !== 'info')) console.log(...r); await v.cierra(); s.cierra() }

// Mesa compartida de este equipo: un servidor de demostración con base propia que no se borra al cerrar.
// Uso: node godot/compartida.mjs servidor | node godot/compartida.mjs espera
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
export const PUERTO=process.env.ARIADNA_COMPARTIDA||'3010'
export const ORIGEN='http://localhost:'+PUERTO
const viva=()=>fetch(ORIGEN+'/healthz',{signal:AbortSignal.timeout(1500)}).then(r=>r.ok).catch(()=>false)
const orden=process.argv[2]
if(orden==='servidor'){
 if(await viva())console.log('La mesa compartida ya está abierta en '+ORIGEN)
 else{
  const dir=join(homedir(),'.ariadna')
  mkdirSync(dir,{recursive:true})
  Object.assign(process.env,{PORT:PUERTO,DATABASE_FILE:process.env.ARIADNA_COMPARTIDA_DB||join(dir,'mesa-compartida.db'),ADMIN_EMAIL:'admin@demo.local',ARIADNA_ENABLE_AI:'0',DEMO_LIMPIA:'1'})
  await import('../scripts/dev.js')
 }
}else if(orden==='espera'){
 const limite=Date.now()+45000
 while(!await viva()&&Date.now()<limite)await new Promise(r=>setTimeout(r,400))
 if(!await viva()){console.error('La mesa compartida no abrió.');process.exitCode=1}
}

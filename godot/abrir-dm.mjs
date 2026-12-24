import {readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
try{
 const origin=readFileSync(join(homedir(),'.ariadna','mesa-local'),'utf8')
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error()
 await fetch(origin,{signal:AbortSignal.timeout(2000)})
 const url=origin+'/dev/login?as=patrick&papel=dm'
 // explorer.exe ignora las direcciones con «?» y cmd corta en «&».
 const [abrir,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',url]:[process.platform==='darwin'?'open':'xdg-open',url]
 spawn(abrir,args,{stdio:'ignore',detached:true}).on('error',()=>console.error('Abre en tu navegador '+url)).unref()
}catch{console.error('Primero inicia Jugar Godot y espera a ver el mapa.');process.exitCode=1}

import {readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
try{
 const origin=readFileSync(join(homedir(),'.ariadna','mesa-local'),'utf8')
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error()
 await fetch(origin,{signal:AbortSignal.timeout(2000)})
 spawn('explorer.exe',[origin+'/dev/login?as=patrick&papel=dm'],{stdio:'ignore',detached:true}).unref()
}catch{console.error('Primero inicia Jugar Godot y espera a ver el mapa.');process.exitCode=1}

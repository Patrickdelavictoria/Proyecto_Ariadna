// Abre el visor en el navegador y, al guardar un personaje o un mueble en Blockbench, lo convierte y lo actualiza solo.
//   node ver.mjs             lo mismo que «Ver personajes.bat»
//   node ver.mjs --muebles   lo mismo que «Ver muebles.bat»
//   node ver.mjs --sin-abrir solo el servidor
import { execFile, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, watch } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { convierte, JUEGO, RAIZ, TOPE } from './a_glb.mjs'
import { convierte as convierteMueble, DESTINO, PIEZAS, TOPE_PIEZA } from './piezas.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), VISOR = join(AQUI, 'visor')
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' }
const gente = new Map(), muebles = new Map(), oyentes = new Set(), hora = () => new Date().toLocaleTimeString('es-MX', { hourCycle: 'h23' })
const proyecto = (id) => join(RAIZ, id, id + '.bbmodel'), mueble = (id) => join(PIEZAS, id + '.bbmodel')

function lee(id) {
  const f = proyecto(id), nombre = id[0].toUpperCase() + id.slice(1), laminas = readdirSync(join(RAIZ, id)).filter((x) => /^lamina.*\.(jpe?g|png|webp)$/i.test(x)).sort()
  try { const { archivo, ...r } = convierte(f); if (r.borrador) r.nombre += ' (borrador)'; gente.set(id, { id, laminas, fecha: statSync(f).mtimeMs, ...r }) } catch (e) { gente.set(id, { ...(gente.get(id) ?? { id, nombre, laminas }), fecha: statSync(f).mtimeMs, error: 'No se pudo convertir: ' + e.message }) }
  const x = gente.get(id); console.log(`${hora()}  ${x.nombre}: ${x.error ?? `${x.vertices} vértices, ${x.kb} KB`}`); for (const a of x.avisos ?? []) console.log('          Aviso: ' + a)
  return x
}
function leeMueble(id) {
  const fecha = statSync(mueble(id)).mtimeMs
  try { const { glb, ...r } = convierteMueble(mueble(id)); muebles.set(id, { id, fecha, titulo: JSON.parse(readFileSync(mueble(id), 'utf8')).name || id, ...r }) } catch (e) { muebles.set(id, { ...(muebles.get(id) ?? { id, titulo: id }), fecha, error: 'No se pudo convertir: ' + e.message }) }
  return muebles.get(id)
}
const avisa = (x, que = 'cambio') => { for (const r of oyentes) r.write(`event: ${que}\ndata: ${JSON.stringify(x)}\n\n`) }
for (const id of readdirSync(RAIZ).filter((n) => existsSync(proyecto(n))).sort()) lee(id)
if (existsSync(PIEZAS)) { for (const f of readdirSync(PIEZAS)) if (f.endsWith('.bbmodel')) leeMueble(f.slice(0, -8)); console.log(`${hora()}  ${muebles.size} muebles`) }

// Blockbench escribe el archivo de una vez, pero Windows avisa varias: se espera a que se calme
const espera = new Map()
watch(RAIZ, { recursive: true }, (_, f) => {
  const id = f?.split(/[\\/]/)[0]; if (!id || !f.endsWith('.bbmodel') || !/^[\w-]+$/.test(id)) return
  clearTimeout(espera.get(id)); espera.set(id, setTimeout(() => { if (!existsSync(proyecto(id)) || gente.get(id)?.fecha === statSync(proyecto(id)).mtimeMs) return; const x = lee(id); if (!x.error) delete x.error; avisa(x) }, 350))
})
if (existsSync(PIEZAS)) watch(PIEZAS, (_, f) => {
  const id = f?.replace(/\.bbmodel$/, ''); if (!id || id === f || !/^[\w-]+$/.test(id)) return
  clearTimeout(espera.get('/' + id)); espera.set('/' + id, setTimeout(() => { if (!existsSync(mueble(id)) || muebles.get(id)?.fecha === statSync(mueble(id)).mtimeMs) return; const x = leeMueble(id); console.log(`${hora()}  ${x.titulo}: ${x.error ?? x.triangulos + ' triángulos'}`); avisa(x, 'mueble') }, 350))
})

const servidor = createServer((p, r) => {
  const u = decodeURIComponent(new URL(p.url, 'http://x').pathname), fin = (n, t = '', tipo = 'text/plain; charset=utf-8') => { r.writeHead(n, { 'content-type': tipo, 'cache-control': 'no-store' }); r.end(t) }
  if (p.headers.host !== `localhost:${puerto}` && p.headers.host !== `127.0.0.1:${puerto}`) return fin(403)
  if (u === '/lista') return fin(200, JSON.stringify({ tope: TOPE, gente: [...gente.values()] }), 'application/json')
  if (u === '/lista-muebles') return fin(200, JSON.stringify({ tope: TOPE_PIEZA, muebles: [...muebles.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')) }), 'application/json')
  if (u === '/avisos') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); r.write(': hola\n\n'); oyentes.add(r); p.on('close', () => oyentes.delete(r)); return }
  const m = u.match(/^\/(editar|carpeta)(-mueble)?\/([\w-]+)$/) ?? u.match(/^\/(carpeta)-(superficies)$/)
  if (m && p.method === 'POST') {
    const archivo = m[2] === 'superficies' ? join(JUEGO, 'superficies', 'suelo-alfombra.jpg') : (m[2] ? muebles : gente).has(m[3]) && (m[2] ? mueble : proyecto)(m[3])
    if (p.headers.origin !== 'http://' + p.headers.host || !archivo) return fin(403)
    // «start» usa el programa con el que Windows abre los .bbmodel
    if (m[1] === 'editar') execFile('cmd.exe', ['/c', 'start', '', archivo], { windowsHide: true }, (e) => fin(e ? 500 : 200, e ? 'Windows no supo abrir el archivo. ¿Está instalado Blockbench?' : ''))
    else { spawn('explorer.exe', ['/select,', archivo], { detached: true, stdio: 'ignore' }).unref(); fin(200) }
    return
  }
  const [dir, resto] = u.startsWith('/personajes/') ? [RAIZ, u.slice(12)] : u.startsWith('/muebles/') ? [DESTINO, u.slice(9)] : [VISOR, u === '/' ? 'index.html' : u.slice(1)], f = normalize(join(dir, resto))
  if (p.method !== 'GET' || !f.startsWith(normalize(dir)) || !TIPOS[extname(f)] || !existsSync(f)) return fin(404)
  fin(200, readFileSync(f), TIPOS[extname(f)])
})
let puerto = 3070
servidor.on('error', (e) => { if (e.code === 'EADDRINUSE' && puerto < 3090) servidor.listen(++puerto, '127.0.0.1'); else { console.log('No se pudo abrir el visor: ' + e.message); process.exitCode = 1 } })
servidor.on('listening', () => {
  const url = `http://127.0.0.1:${puerto}/` + (process.argv.includes('--muebles') ? 'muebles.html' : ''); console.log(`\nVisor abierto en ${url}\nDeja esta ventana abierta mientras lo uses. Para cerrarlo, ciérrala.\n`)
  if (!process.argv.includes('--sin-abrir')) execFile('cmd.exe', ['/c', 'start', '', url], { windowsHide: true }, () => {})
})
servidor.listen(puerto, '127.0.0.1')

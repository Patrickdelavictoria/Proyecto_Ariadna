// Fotos de prueba de los personajes, en un Edge oculto.
//   node mira.mjs salida.png '[{"m":"alice","giro":0}]' '{"ancho":640,"alto":640,"columnas":2}'
//   node mira.mjs salida.png @hoja.json          (hoja.json: {"cuadros":[...],"hoja":{...}})
// Tambien lo usan otros guiones: abre(url) da una pestana oculta con pide() y evalua().
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { rmSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url)), TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.bbmodel': 'application/json' }
// sirve carpetas solo a este equipo: { '/personajes': ruta, '/': ruta }
export function sirve(carpetas) {
  const s = createServer((p, r) => {
    const u = decodeURIComponent(new URL(p.url, 'http://x').pathname), [pre, dir] = Object.entries(carpetas).sort((a, b) => b[0].length - a[0].length).find(([k]) => u.startsWith(k)) ?? []
    const f = dir && normalize(join(dir, u.slice(pre.length))); if (!f || !f.startsWith(normalize(dir)) || !existsSync(f)) { r.writeHead(404); return r.end() }
    try { const b = readFileSync(f); r.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b) } catch { r.writeHead(404); r.end() }
  })
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port, cierra: () => { s.closeAllConnections?.(); s.close() } })))
}
export async function abre(url, { ancho = 1200, alto = 900, escala = 1, grafica = true } = {}) {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync), puerto = 9300 + Math.floor(Math.random() * 600), pausa = (ms) => new Promise((r) => setTimeout(r, ms))
  const perfil = mkdtempSync(join(tmpdir(), 'ed3d-')), p = spawn(exe, ['--headless=new', '--remote-debugging-port=' + puerto, '--user-data-dir=' + perfil, '--no-first-run', '--window-size=' + ancho + ',' + alto, ...(grafica ? ['--ignore-gpu-blocklist'] : []), 'about:blank'], { stdio: 'ignore' })
  let hoja; for (let i = 0; i < 80 && !hoja; i++) { await pausa(200); hoja = await fetch(`http://127.0.0.1:${puerto}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null) }
  const ws = new WebSocket(hoja.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r)); let n = 0; const pend = new Map(), registro = []
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m.result ?? { error: m.error }); pend.delete(m.id) } else if (m.method === 'Runtime.consoleAPICalled') registro.push([m.params.type, m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 600)]); else if (m.method === 'Runtime.exceptionThrown') registro.push(['fallo', m.params.exceptionDetails.exception?.description?.slice(0, 900)]) })
  const pide = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  await pide('Runtime.enable'); await pide('Page.enable'); await pide('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: escala, mobile: false }); await pide('Page.navigate', { url })
  const evalua = async (expression) => { const r = await pide('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
  const espera = async (exp, ms = 30000) => { const f = Date.now() + ms; while (Date.now() < f) { if (await evalua(exp).catch(() => false)) return true; await pausa(120) } throw Error('no llego: ' + exp + ' ' + JSON.stringify(registro.slice(-6))) }
  const foto = async (ruta, clip) => { const f = await pide('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) }); writeFileSync(ruta, Buffer.from(f.data, 'base64')) }
  return { pide, evalua, espera, foto, pausa, registro, cierra: async () => { const fin = new Promise((r) => p.once('exit', r)); await Promise.race([pide('Browser.close'), pausa(1500)]); p.kill(); await Promise.race([fin, pausa(2000)]); try { rmSync(perfil, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }) } catch {} } }      // borra el perfil que abrió
}
export async function hojas(lista) {      // [[salida, cuadros, opciones]...]
  const s = await sirve({ '/personajes': join(AQUI, '..', 'personajes'), '/': join(AQUI, 'visor') }), v = await abre(s.url + '/prueba.html')
  try { await v.espera('self.LISTO===true'); for (const [sal, c, o] of lista) { const d = await v.evalua(`hoja(${JSON.stringify(c)},${JSON.stringify(o ?? {})})`); writeFileSync(sal, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); console.log('foto', sal) } for (const r of v.registro.filter((r) => r[0] !== 'log' && r[0] !== 'info')) console.log(...r) } finally { await v.cierra(); s.cierra() }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sal, a, o] = process.argv.slice(2), j = a.startsWith('@') ? JSON.parse(readFileSync(a.slice(1), 'utf8')) : { cuadros: JSON.parse(a), hoja: o ? JSON.parse(o) : {} }
  await hojas(Array.isArray(j) ? j : [[sal, j.cuadros, j.hoja]])
}

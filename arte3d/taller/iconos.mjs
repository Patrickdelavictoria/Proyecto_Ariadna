// Iconos de la ropa: una foto de cada prenda sola y sin fondo, a media/items/ropa/<id con guiones>.webp.
//   node iconos.mjs                todas las de lore/ropa.json
//   node iconos.mjs sakury shiro   solo las de esas carpetas
//   node iconos.mjs --hoja=ruta.png ...   ademas, todas juntas en una hoja para revisarlas
// Desde donde se mira sale de su ranura (una mochila, por detras). «vista»: [giro, inclinacion] en lore/ropa.json lo cambia en una prenda.
// De lo que viene en dos trozos muy separados (unos guantes, unos aretes) se retrata uno solo, de cerca; «icono»: "uno" lo pide para una prenda en la que no se note solo.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apodo, RAIZ } from './a_glb.mjs'
import { abre, sirve } from './mira.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), FUERA = join(RAIZ, '..', '..'), SALIDA = join(FUERA, 'media', 'items', 'ropa'), LADO = 128
const ROPA = JSON.parse(readFileSync(join(FUERA, 'lore', 'ropa.json'), 'utf8')).personajes, VISTA = { capa: [158, 8], botas: [38, 10], casco: [24, 10], cara: [16, 4], guantes: [28, 6] }, COMUN = [20, 6]
const arg = process.argv.slice(2), hoja = arg.find((a) => a.startsWith('--hoja='))?.slice(7), solo = arg.filter((a) => !a.startsWith('--'))
const quienes = readdirSync(RAIZ).filter((n) => existsSync(join(RAIZ, n, n + '.glb')) && existsSync(join(RAIZ, n, n + '.json')) && (!solo.length || solo.includes(n)))
const pedidos = quienes.flatMap((m) => (ROPA[apodo(JSON.parse(readFileSync(join(RAIZ, m, m + '.json'), 'utf8')).nombre)]?.prendas ?? []).map((p) => ({ m, id: p.id, vista: p.vista ?? VISTA[p.ranura] ?? COMUN, uno: p.icono === 'uno' })))
if (!pedidos.length) { console.log('Nada que retratar: ' + (solo.join(', ') || 'no hay modelos con ropa')); process.exit(1) }

const s = await sirve({ '/personajes': RAIZ, '/': join(AQUI, 'visor') }), v = await abre(s.url + '/prueba.html')
try {
  await v.espera('self.LISTO===true')
  const r = await v.evalua(`(async () => {
    const L = ${LADO}, N = 512, P = ${JSON.stringify(pedidos)}, sal = {}, unos = [], rad = Math.PI / 180
    const lee = async (d) => { const i = new Image(); i.src = d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return [c, x.getImageData(0, 0, c.width, c.height)] }
    const caja = (D) => { let a = 1e9, b = 1e9, c = -1, d = -1; for (let y = 0; y < D.height; y++) for (let x = 0; x < D.width; x++) if (D.data[(y * D.width + x) * 4 + 3] > 8) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y } return c < 0 ? null : [a, b, c + 1, d + 1] }
    const islas = (D, hol = 5) => {      // las cajas de los trozos sueltos; hol: cuantos puntos de aire juntan dos en uno
      const W = D.width, H = D.height, m = new Uint8Array(W * H), l = []
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D.data[(y * W + x) * 4 + 3] > 8) for (let v = Math.max(0, y - hol); v <= Math.min(H - 1, y + hol); v++) m.fill(1, v * W + Math.max(0, x - hol), v * W + Math.min(W - 1, x + hol) + 1)
      for (let i = 0; i < W * H; i++) { if (m[i] !== 1) continue; const q = [i], c = [1e9, 1e9, -1, -1, 0]; m[i] = 2
        while (q.length) { const k = q.pop(), x = k % W, y = (k - x) / W; c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x + 1); c[3] = Math.max(c[3], y + 1); c[4]++; for (const n of [k - 1, k + 1, k - W, k + W]) if (n >= 0 && n < W * H && m[n] === 1 && Math.abs(n % W - x) <= 1) { m[n] = 2; q.push(n) } }
        l.push([Math.max(0, c[0] + hol), Math.max(0, c[1] + hol), Math.min(W, c[2] - hol), Math.min(H, c[3] - hol), c[4]]) }
      return l }
    for (const { m, id, vista: [giro, pitch], uno: pide } of P) {
      const base = { m, giro, pitch, fov: 10, solo: true, viste: { solo: [id] } }; let A = 3, cx = 0, cy = 1.3, c, D, b, uno = pide
      for (let k = 0; k < 3; k++) {      // de lejos para encontrarla, y dos veces de cerca para dejarla centrada
        [c, D] = await lee(await hoja([{ ...base, alto: A, x: cx, y: cy }], { ancho: N, alto: N, columnas: 1, fondo: 'nada' })); b = caja(D); if (!b) break
        const l = islas(D), lado_ = (q) => Math.max(q[2] - q[0], q[3] - q[1]), mayor = l.reduce((a, q) => q[4] > a[4] ? q : a, l[0])
        if (!k && lado_(b) > lado_(mayor) * 2.6) uno = true
        if (uno) b = k ? l.reduce((a, q) => Math.hypot((q[0] + q[2]) / 2 - N / 2, (q[1] + q[3]) / 2 - N / 2) < Math.hypot((a[0] + a[2]) / 2 - N / 2, (a[1] + a[3]) / 2 - N / 2) ? q : a, l[0]) : mayor
        const mpp = A / N; cx += ((b[0] + b[2]) / 2 - N / 2) * mpp; cy -= ((b[1] + b[3]) / 2 - N / 2) * mpp / Math.cos(pitch * rad); A = Math.max(b[2] - b[0], b[3] - b[1]) * mpp * (k ? 1.16 : 1.5) + .01
      }
      if (!b) { sal[id] = null; continue }
      const lado = Math.max(b[2] - b[0], b[3] - b[1]) * 1.1, f = document.createElement('canvas'); f.width = f.height = L; const x = f.getContext('2d'); x.imageSmoothingQuality = 'high'
      x.drawImage(c, (b[0] + b[2]) / 2 - lado / 2, (b[1] + b[3]) / 2 - lado / 2, lado, lado, 0, 0, L, L); sal[id] = f.toDataURL('image/webp', .92); if (uno) unos.push(id)
    }
    let junta = null
    if (${JSON.stringify(!!hoja)}) {
      const C = 10, h = document.createElement('canvas'); h.width = C * (L + 8) + 8; h.height = Math.ceil(P.length / C) * (L + 26) + 8; const x = h.getContext('2d'); x.fillStyle = '#3b3550'; x.fillRect(0, 0, h.width, h.height); x.font = '11px sans-serif'
      for (let i = 0; i < P.length; i++) { const X = 8 + i % C * (L + 8), Y = 8 + Math.floor(i / C) * (L + 26); x.fillStyle = '#56507a'; x.fillRect(X, Y, L, L); if (sal[P[i].id]) { const im = new Image(); im.src = sal[P[i].id]; await im.decode(); x.drawImage(im, X, Y) } x.fillStyle = '#fff'; x.fillText(P[i].id.slice(0, 22), X, Y + L + 13) }
      junta = h.toDataURL('image/png')
    }
    return { sal, junta, unos }
  })()`)
  mkdirSync(SALIDA, { recursive: true }); let n = 0
  for (const [id, d] of Object.entries(r.sal)) { if (!d) { console.log('SIN FIGURA: ' + id + ' no dibuja nada'); continue } writeFileSync(join(SALIDA, id.replaceAll('_', '-') + '.webp'), Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); n++ }
  if (hoja && r.junta) writeFileSync(hoja, Buffer.from(r.junta.slice(r.junta.indexOf(',') + 1), 'base64'))
  console.log(n + ' iconos en media/items/ropa' + (hoja ? ' y la hoja en ' + hoja : '') + (r.unos.length ? '. De un solo trozo: ' + r.unos.join(', ') : ''))
  for (const x of v.registro.filter((x) => x[0] !== 'log' && x[0] !== 'info')) console.log(...x)
} finally { await v.cierra(); s.cierra() }

// Convierte los muebles y trastos de Blockbench (../piezas/*.bbmodel) en lo que lee el juego (media/3d/piezas/*.glb).
//   node piezas.mjs             todos
//   node piezas.mjs escritorio  solo ese
// Valen mallas y cubos, sueltos o en grupos. Una parte cuyo nombre empieza por «luz» brilla y una que empieza por «vidrio» deja ver a través.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { cruz, deEuler, imagen, JUEGO, largo, ordena, por, punto, qgira, resta, suma, unidad } from './a_glb.mjs'

export const PIEZAS = fileURLToPath(new URL('../piezas', import.meta.url)), DESTINO = join(JUEGO, 'piezas')
export const TOPE_PIEZA = 1800      // triángulos
export const huellaDe = (ruta) => createHash('sha1').update(readFileSync(ruta, 'utf8').replaceAll('\r\n', '\n')).digest('hex')
const PX = 16

// Las caras de un cubo de Blockbench: sus esquinas vistas desde fuera, empezando arriba a la izquierda y en el sentido del reloj.
const LADOS = {
  north: (a, b) => [[b[0], b[1], a[2]], [a[0], b[1], a[2]], [a[0], a[1], a[2]], [b[0], a[1], a[2]]], south: (a, b) => [[a[0], b[1], b[2]], [b[0], b[1], b[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]],
  east: (a, b) => [[b[0], b[1], b[2]], [b[0], b[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]]], west: (a, b) => [[a[0], b[1], a[2]], [a[0], b[1], b[2]], [a[0], a[1], b[2]], [a[0], a[1], a[2]]],
  up: (a, b) => [[a[0], b[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]], down: (a, b) => [[a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], a[1], a[2]], [a[0], a[1], a[2]]]
}

export function convierte(ruta, escribe = true) {
  const pro = JSON.parse(readFileSync(ruta, 'utf8')), avisos = [], porId = new Map(pro.elements.map((e) => [e.uuid, e])), grupos = new Map((pro.groups ?? []).map((g) => [g.uuid, g])), nombre = basename(ruta, '.bbmodel')
  const mueve = (o, r) => { const q = deEuler(r ?? [0, 0, 0]), c = o ?? [0, 0, 0]; return (p) => suma(c, qgira(q, resta(p, c))) }
  // ---------- caras: [{p: esquinas en su sitio, uv, parte}], cada parte con sus propias esquinas compartidas
  const caras = []
  const mete = (e, dentro) => {
    if (e.export === false || e.visibility === false) return
    const giro = mueve(e.origin, e.rotation), pon = (p, uv) => { if ([...new Set(p.map((x) => x.map((v) => v.toFixed(3)).join()))].length > 2) caras.push({ p: p.map((x) => { x = por(dentro(giro(x)), 1 / PX); return [-x[0], x[1], -x[2]] }), uv, parte: e.name, id: e.uuid }) }
    if (e.type === 'mesh') for (const f of Object.values(e.faces)) { if (f.vertices.length < 3) continue; const k = f.vertices.length === 4 ? ordena(f.vertices, e.vertices) : f.vertices; pon(k.map((v) => suma(e.origin ?? [0, 0, 0], e.vertices[v])), k.map((v) => f.uv[v] ?? [0, 0])) }
    else if (e.type === 'cube' || !e.type) {
      const i = e.inflate ?? 0, a = e.from.map((v) => v - i), b = e.to.map((v) => v + i)
      for (const [n, f] of Object.entries(e.faces)) { if (f.texture === null || !LADOS[n]) continue; const [u0, v0, u1, v1] = f.uv, uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], g = (f.rotation ?? 0) / 90; pon(LADOS[n](a, b).reverse(), uv.map((_, k) => uv[(k + 4 - g) % 4]).reverse()) }
    }
  }
  const baja = (l, dentro) => { for (const x of l) { const id = typeof x === 'string' ? x : x.uuid, e = porId.get(id); if (e) mete(e, dentro); else { const g = grupos.get(id) ?? x, m = mueve(g.origin, g.rotation); if (g.export !== false && g.visibility !== false) baja(x.children ?? [], (p) => dentro(m(p))) } } }
  baja(pro.outliner, (p) => p)
  if (!caras.length) throw Error('No tiene ninguna cara')
  // ---------- hacia dónde engorda cada esquina para la línea de tinta: el promedio de las caras de su parte que se juntan ahí. Lo plano no lleva línea.
  // Una tela tiene sus dos caras en el mismo sitio y ese promedio se anula: su borde engorda hacia fuera y lo de dentro se queda donde está.
  const juntos = new Map(), fuera = new Map(), clave = (id, p) => id + p.map((x) => Math.round(x * 5000)).join(), planas = new Map()
  for (const c of caras) { c.n = unidad(cruz(resta(c.p[1], c.p[0]), resta(c.p[2], c.p[0]))); const v = planas.get(c.id); if (!v) planas.set(c.id, { n: c.n, d: punto(c.n, c.p[0]), si: true }); else if (v.si) v.si = c.p.every((p) => Math.abs(punto(v.n, p) - v.d) < 1e-3) }
  for (const c of caras) c.p.forEach((p, i) => { const n = c.p.length, u = unidad(resta(c.p[(i + 1) % n], p)), v = unidad(resta(c.p[(i + n - 1) % n], p)), k = clave(c.id, p); juntos.set(k, suma(juntos.get(k) ?? [0, 0, 0], por(c.n, Math.acos(Math.min(1, Math.max(-1, punto(u, v))))))) })
  const lados = new Map()
  for (const c of caras) c.p.forEach((p, i) => { const q = c.p[(i + 1) % c.p.length], a = clave(c.id, p), b = clave(c.id, q), k = a < b ? a + '|' + b : b + '|' + a, l = lados.get(k); if (l) l.n++; else { const e = unidad(resta(q, p)), h = resta(por(suma(p, q), .5), por(c.p.reduce(suma), 1 / c.p.length)); lados.set(k, { n: 1, a, b, h: unidad(resta(h, por(e, punto(e, h)))) }) } })
  for (const l of lados.values()) if (l.n === 2) for (const k of [l.a, l.b]) fuera.set(k, suma(fuera.get(k) ?? [0, 0, 0], l.h))
  const engorda = (k) => { const s = juntos.get(k), f = fuera.get(k) ?? [0, 0, 0]; return largo(s) > .15 ? unidad(s) : largo(f) > .15 ? unidad(f) : [0, 0, 0] }
  // ---------- archivo
  const trozos = [], vistas = [], accesos = []; let pos = 0, triangulos = 0
  const guarda = (b, blanco) => { b = Buffer.from(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength ?? b.length); const r = (4 - b.length % 4) % 4; vistas.push({ buffer: 0, byteOffset: pos, byteLength: b.length, ...(blanco ? { target: blanco } : {}) }); trozos.push(b, Buffer.alloc(r)); pos += b.length + r; return vistas.length - 1 }
  const acceso = (a, tipo, comp, n, mas = {}, blanco = 34962) => { accesos.push({ bufferView: guarda(a, blanco), componentType: comp, count: n, type: tipo, ...mas }); return accesos.length - 1 }
  const t = pro.textures[0]; if (!t) throw Error('No tiene imagen'); if (pro.textures.length > 1) avisos.push('solo se usa la primera imagen')
  const W = t.uv_width || pro.resolution.width, H = t.uv_height || pro.resolution.height, primitivas = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let vertices = 0
  for (const vidrio of [false, true]) {
    const l = caras.filter((c) => /^vidrio/i.test(c.parte) === vidrio), P = [], N = [], U = [], C = [], I = [], vistos = new Map(); if (!l.length) continue
    for (const c of l) {
      const brilla = /^luz/i.test(c.parte) ? 255 : 0, plana = planas.get(c.id).si, k = c.p.map((p, i) => {
        const id = [...p.map((x) => Math.round(x * 20000)), ...c.n.map((x) => Math.round(x * 200)), ...c.uv[i].map((x) => Math.round(x * 50)), c.id].join(); if (vistos.has(id)) return vistos.get(id)
        const s = plana ? [0, 0, 0] : engorda(clave(c.id, p)); vistos.set(id, P.length / 3); P.push(...p); N.push(...c.n); U.push(c.uv[i][0] / W, c.uv[i][1] / H); C.push(...s.map((x) => Math.round(x * 127) + 128), brilla); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]) }
        return vistos.get(id)
      })
      for (let i = 2; i < k.length; i++) I.push(k[0], k[i - 1], k[i])
    }
    const n = P.length / 3; if (n > 65535) throw Error('Demasiados vértices'); vertices += n; triangulos += I.length / 3
    const min = [0, 1, 2].map((a) => P.reduce((m, v, i) => i % 3 === a ? Math.min(m, v) : m, 1e9)), max = [0, 1, 2].map((a) => P.reduce((m, v, i) => i % 3 === a ? Math.max(m, v) : m, -1e9))
    primitivas.push({ attributes: { POSITION: acceso(new Float32Array(P), 'VEC3', 5126, n, { min: min.map(Math.fround), max: max.map(Math.fround) }), NORMAL: acceso(new Float32Array(N), 'VEC3', 5126, n), TEXCOORD_0: acceso(new Float32Array(U), 'VEC2', 5126, n), COLOR_0: acceso(new Uint8Array(C), 'VEC4', 5121, n, { normalized: true }) }, indices: acceso(new Uint16Array(I), 'SCALAR', 5123, I.length, {}, 34963), material: vidrio ? 1 : 0 })
  }
  const im = imagen(t, ruta), i = guarda(im), dib = (n, mas) => ({ name: n, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 }, ...mas })
  const j = { asset: { version: '2.0', generator: 'Taller 3D de Ariadna', extras: { huella: huellaDe(ruta), triangulos } }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: nombre, mesh: 0 }], meshes: [{ name: nombre, primitives: primitivas }], materials: [dib('pieza'), dib('vidrio', { alphaMode: 'BLEND' })], textures: [{ sampler: 0, source: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], images: [{ bufferView: i, mimeType: im[0] === 0x89 ? 'image/png' : 'image/jpeg', name: nombre }], accessors: accesos, bufferViews: vistas, buffers: [{ byteLength: pos }] }
  let txt = Buffer.from(JSON.stringify(j)); txt = Buffer.concat([txt, Buffer.alloc((4 - txt.length % 4) % 4, 32)]); const bin = Buffer.concat(trozos), cab = Buffer.alloc(20), cb = Buffer.alloc(8)
  cab.writeUInt32LE(0x46546c67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + txt.length + bin.length, 8); cab.writeUInt32LE(txt.length, 12); cab.writeUInt32LE(0x4e4f534a, 16); cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004e4942, 4)
  const glb = Buffer.concat([cab, txt, cb, bin]); if (triangulos > TOPE_PIEZA) avisos.push(`pasa del tope de ${TOPE_PIEZA} triángulos`)
  if (escribe) { mkdirSync(DESTINO, { recursive: true }); writeFileSync(join(DESTINO, nombre + '.glb'), glb) }
  return { nombre, glb, vertices, triangulos, medidas: hi.map((v, a) => +(v - lo[a]).toFixed(2)), kb: Math.round(glb.length / 1024), avisos }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pedidas = process.argv.slice(2), todas = existsSync(PIEZAS) ? readdirSync(PIEZAS).filter((f) => f.endsWith('.bbmodel')).map((f) => f.slice(0, -8)) : []; let mal = 0
  for (const n of pedidas.length ? pedidas : todas) try { const r = convierte(join(PIEZAS, n + '.bbmodel')); console.log(`${n}: ${r.vertices} vértices, ${r.triangulos} triángulos, ${r.medidas.join(' × ')} m, ${r.kb} KB`); for (const a of r.avisos) console.log('  Aviso: ' + a) } catch (e) { mal++; console.log(`${n}: no se pudo convertir. ${e.message}`) }
  if (existsSync(DESTINO)) for (const f of readdirSync(DESTINO)) if (!todas.includes(f.slice(0, -4))) console.log(`Sobra media/3d/piezas/${f}: ya no tiene proyecto en arte3d/piezas`)
  process.exitCode = mal ? 1 : 0
}

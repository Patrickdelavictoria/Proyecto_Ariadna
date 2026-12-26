// Convierte cada personaje de Blockbench (.bbmodel) en el archivo que lee el juego (.glb).
//   node a_glb.mjs                    todos los de ../personajes
//   node a_glb.mjs alice              solo ese
//   node a_glb.mjs --aprueba astrid   deja de ser borrador: entra al juego y al repositorio
// Un borrador lleva en su carpeta un .gitignore con un asterisco: ni git ni el juego lo ven hasta que Patrick lo aprueba.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'personajes')
export const JUEGO = join(RAIZ, '..', '..', 'media', '3d')      // de aquí los lee Godot (godot/Gente3D.gd)
export const TOPE = 6000      // vértices de un personaje con su ropa de origen, el mismo para todos
export const TOPE_TODO = 7200      // contando también el cuerpo base que la ropa tapa
// El cuerpo base va en trozos; una prenda dice cuáles tapa («brazo» son los dos brazos). Qué prendas trae cada quien: lore/ropa.json, por el nombre de su archivo del juego.
export const TROZOS = ['torso', 'cintura', 'cadera', ...['brazo', 'antebrazo', 'mano', 'muslo', 'pierna', 'tobillo', 'pie'].flatMap((t) => [t + '_izq', t + '_der'])]
export const OCULTOS = ['coronilla']      // lo propio de alguien que solo se ve si nada lo tapa: el pelo que queda bajo su capucha. Su pieza se llama maniqui_coronilla
export const trozos = (l = []) => [...TROZOS, ...OCULTOS].filter((t) => l.some((x) => t === x || t === x + '_izq' || t === x + '_der'))
const ROPA = join(RAIZ, '..', '..', 'lore', 'ropa.json')
export function vestuario(nombre) { const r = existsSync(ROPA) ? JSON.parse(readFileSync(ROPA, 'utf8')).personajes?.[apodo(nombre)] : null; return { prendas: (r?.prendas ?? []).map((p) => ({ ...p, tapa: trozos(p.tapa), ...(p.piel ? { piel: { piezas: p.piel.piezas ?? [], tapa: trozos(p.piel.tapa) } } : {}) })), cabe: r?.cabe ?? {}, color: r?.color ?? {}, sin: r?.sin ?? [], ...(r?.cabeza ? { cabeza: r.cabeza } : {}) } }
export const apodo = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-')      // el mismo de godot/llegada.mjs
// Marca del proyecto del que salió un .glb. Va dentro de él: test/personajes-3d.test.js avisa si se editó uno y no se pasó al juego.
export const huella = (ruta) => { const h = createHash('sha1'), fe = ruta.replace(/\.bbmodel$/, '.json'); for (const f of [ruta, fe]) if (existsSync(f)) h.update(readFileSync(f, 'utf8').replaceAll('\r\n', '\n')); if (existsSync(fe)) { const v = vestuario(JSON.parse(readFileSync(fe, 'utf8')).nombre ?? ''); h.update(JSON.stringify({ ...v, prendas: v.prendas.map(({ id, ranura, piezas, tapa, piel }) => ({ id, ranura, piezas, tapa, piel })) })) }      // de la tabla de ropa, solo lo que cambia el modelo: un nombre o un icono no obligan a rehacerlo
  return h.digest('hex') }
export const esBorrador = (ruta) => existsSync(join(dirname(ruta), '.gitignore'))
const PX = 16, FPS = 30, PASOS = 16, rad = Math.PI / 180

// ---------- numeros
export const suma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], por = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const largo = (a) => Math.hypot(...a), unidad = (a) => { const l = largo(a) || 1; return por(a, 1 / l) }
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
export const qgira = (q, v) => { const u = [q[0], q[1], q[2]], t = por(cruz(u, v), 2); return suma(suma(v, por(t, q[3])), cruz(u, t)) }
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]], eje = (k, g) => { const q = [0, 0, 0, Math.cos(g / 2)]; q[k] = Math.sin(g / 2); return q }
export const deEuler = (e) => qmul(eje(2, e[2] * rad), qmul(eje(1, e[1] * rad), eje(0, e[0] * rad)))      // orden ZYX, el de Blockbench
const qmez = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1 } const o = Math.acos(Math.min(1, d)), n = Math.sin(o); const [x, y] = n < 1e-5 ? [1 - t, t] : [Math.sin((1 - t) * o) / n, Math.sin(t * o) / n]; return a.map((v, i) => v * x + b[i] * y * s) }
const lineal = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 })
const num = (x) => { const n = typeof x === 'number' ? x : parseFloat(x); return Number.isFinite(n) ? n : 0 }

// ---------- claves de Blockbench
function valor(claves, t, dur, bucle) {
  const L = claves, n = L.length
  if (n === 1 || t <= L[0].t) return L[0].a
  if (t >= L[n - 1].t) return L[n - 1].b
  let i = 0; while (L[i + 1].t <= t) i++
  const A = L[i], B = L[i + 1], u = (t - A.t) / (B.t - A.t)
  if (A.i === 'step') return A.b
  if (A.i === 'catmullrom' || B.i === 'catmullrom') {
    const vuelta = bucle && n >= 3, P = L[i - 1] ?? (vuelta ? L[n - 2] : null), N = L[i + 2] ?? (vuelta ? L[1] : null)
    return [0, 1, 2].map((k) => { const p1 = A.b[k], p2 = B.a[k], v0 = ((p2 - (P ? P.b[k] : p1))) * .5, v1 = ((N ? N.a[k] : p2) - p1) * .5; return (2 * p1 - 2 * p2 + v0 + v1) * u ** 3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * u * u + v0 * u + p1 })
  }
  if (A.i === 'bezier' || B.i === 'bezier') return [0, 1, 2].map((k) => {
    const g = B.t - A.t, x1 = Math.min(Math.max(A.rt[k], 0), g) / g, x2 = 1 + Math.max(Math.min(B.lt[k], 0), -g) / g, y0 = A.b[k], y1 = y0 + A.rv[k], y3 = B.a[k], y2 = y3 + B.lv[k]
    let a = 0, b = 1; for (let j = 0; j < 24; j++) { const m = (a + b) / 2, x = 3 * (1 - m) ** 2 * m * x1 + 3 * (1 - m) * m * m * x2 + m ** 3; if (x < u) a = m; else b = m }
    const m = (a + b) / 2; return (1 - m) ** 3 * y0 + 3 * (1 - m) ** 2 * m * y1 + 3 * (1 - m) * m * m * y2 + m ** 3 * y3
  })
  return A.b.map((v, k) => v + (B.a[k] - v) * u)
}
function canal(animador, cual) {
  const l = (animador?.keyframes ?? []).filter((k) => k.channel === cual).sort((a, b) => a.time - b.time)
  return l.map((k) => { const d = k.data_points.map((p) => [num(p.x), num(p.y), num(p.z)]); return { t: k.time, i: k.interpolation || 'linear', a: d[0], b: d.at(-1), lt: k.bezier_left_time ?? [-.1, -.1, -.1], lv: k.bezier_left_value ?? [0, 0, 0], rt: k.bezier_right_time ?? [.1, .1, .1], rv: k.bezier_right_value ?? [0, 0, 0] } })
}
// deja solo los cuadros que hacen falta: los demas salen de mezclar los vecinos
function aligera(v, mez, dif, tol) {
  const usa = new Set([0, v.length - 1]), parte = (a, b) => { if (b - a < 2) return; let peor = -1, m = tol; for (let i = a + 1; i < b; i++) { const d = dif(v[i], mez(v[a], v[b], (i - a) / (b - a))); if (d > m) { m = d; peor = i } } if (peor > 0) { usa.add(peor); parte(a, peor); parte(peor, b) } }
  parte(0, v.length - 1); return [...usa].sort((a, b) => a - b)
}

// escribe = false: solo devuelve el .glb
export function convierte(ruta, escribe = true) {
  const pro = JSON.parse(readFileSync(ruta, 'utf8')), fe = ruta.replace(/\.bbmodel$/, '.json'), est = existsSync(fe) ? JSON.parse(readFileSync(fe, 'utf8')) : {}, avisos = []
  // en Blockbench el personaje mira al norte (-Z); en el juego, hacia +Z
  const norte = (est.frente ?? 'norte') === 'norte', vuelta = (v) => norte ? [-v[0], v[1], -v[2]] : v, vueltaQ = (q) => norte ? [-q[0], q[1], -q[2], q[3]] : q
  const porId = new Map(pro.elements.map((e) => [e.uuid, e])), padre = new Map()
  const baja = (l, p) => { for (const x of l) { const id = typeof x === 'string' ? x : x.uuid; padre.set(id, p); if (x.children) baja(x.children, id) } }; baja(pro.outliner, null)

  // ---------- huesos
  const huesos = [], num_ = new Map()
  const junta = (l) => { for (const x of l) { const id = typeof x === 'string' ? x : x.uuid, e = porId.get(id); if (e?.type === 'armature_bone') { const p = num_.get(padre.get(id)) ?? -1, r = vueltaQ(deEuler(e.rotation ?? [0, 0, 0])), o = vuelta(por(e.origin ?? [0, 0, 0], 1 / PX)), P = huesos[p]; num_.set(id, huesos.length); huesos.push({ e, p, o, r, euler: e.rotation ?? [0, 0, 0], W: P ? suma(P.W, qgira(P.R, o)) : o, R: P ? qmul(P.R, r) : r }) } if (x.children) junta(x.children) } }; junta(pro.outliner)
  if (!huesos.length) throw Error('El proyecto no tiene esqueleto')
  if (huesos.length > 250) throw Error('Demasiados huesos')

  // ---------- colores, pinturas y sombras
  const sombras = est.sombras ?? { tela: { tonos: ['#2b1a38', '#462755', '#72448d', '#936ca6', '#a888ba'], cortes: [0, .08, .31, .68, .93], vista: 2 } }, nomS = Object.keys(sombras)
  const rampas = nomS.map((n) => { const { tonos, cortes, vista } = sombras[n], T = tonos.map(lineal), b = (T[vista] ?? T.at(-1)).map((x) => Math.max(x, 1e-4)); return Array.from({ length: PASOS }, (_, k) => { let i = 0; while (i + 1 < cortes.length && cortes[i + 1] <= (k + .5) / PASOS) i++; return T[i].map((x, c) => +(x / b[c]).toFixed(4)) }).flat() })
  const lugares = [...Object.values(est.colores ?? {}), ...Object.values(est.pinturas ?? {})].map((l) => ({ l: l.lugar, s: Math.max(0, nomS.indexOf(l.sombra)) })), deTela = Math.max(0, nomS.indexOf('tela'))
  const sombraEn = (u, v) => lugares.find(({ l }) => u >= l[0] - .01 && u <= l[2] + .01 && v >= l[1] - .01 && v <= l[3] + .01)?.s ?? deTela

  // ---------- mallas
  const mallas = pro.elements.filter((e) => e.type === 'mesh' && e.export !== false), cubos = pro.elements.filter((e) => e.type === 'cube').length
  if (cubos) avisos.push(`${cubos} cubo(s) sin convertir: en Blockbench, clic derecho > Convertir a malla, y mételos dentro de «esqueleto»`)
  const pesos = new Map()
  for (const h of huesos) for (const [k, w] of Object.entries(h.e.vertex_weights ?? {})) if (w > 0) { const c = k.includes(':') ? k : null; if (c) { if (!pesos.has(c)) pesos.set(c, []); pesos.get(c).push([num_.get(h.e.uuid), w]) } }
  const pts = [], sinPeso = []      // puntos de Blockbench ya en su sitio
  // Cada pieza va a una parte: el cuerpo (lo que siempre se ve), un trozo del maniquí o la prenda que la lleva.
  // Una prenda pide piezas enteras («gorra») o, de una pieza repartida por el cuerpo, solo lo que se mueve con ciertos huesos («hebillas:pierna,pie»; «abrigo*» vale por todos los que empiezan así).
  // La piel que su dueño enseña con una prenda (las piernas bajo una falda) sale en una parte suya, «piel_<prenda>»: a otro personaje no le pasa.
  const ropa = vestuario(est.nombre ?? pro.name), pedidos = new Map(), sinLado = (n) => n.replace(/_(izq|der)$/, ''), llana = (n) => n.replace(/_(lisa|plana)$/, ''), mueve = (h, n) => h.endsWith('*') ? n.startsWith(h.slice(0, -1)) : n === h || sinLado(n) === h
  for (const p of ropa.prendas) for (const [de, l] of [[p.id, p.piezas], ['piel_' + p.id, p.piel?.piezas ?? []]]) for (const z of l) { const [n, h] = z.split(':'); if (!mallas.some((m) => m.name === n || llana(m.name) === n)) avisos.push(`la prenda ${p.id} pide la pieza «${n}», que no existe`); if (!pedidos.has(n)) pedidos.set(n, []); pedidos.get(n).push({ id: de, huesos: h?.split(',') }) }
  for (const [n, l] of pedidos) if (l.filter((x) => !x.huesos).length > 1) avisos.push(`la pieza «${n}» está en más de una prenda: ${l.map((x) => x.id).join(', ')}`)
  let triangulos = 0; const partes = new Map(), cuenta = new Map(), sueltas = new Map(), deCara = []
  for (const m of mallas) {
    const q = deEuler(m.rotation ?? [0, 0, 0]), o = m.origin ?? [0, 0, 0], ids = new Map(), pz = est.piezas?.[m.name] ?? {}, linea = new Map(), ped = m.name.startsWith('maniqui_') ? null : pedidos.get(m.name) ?? pedidos.get(llana(m.name))
    for (const [g, l] of Object.entries(pz.puntos ?? {})) for (const k of l) linea.set(k, +g)
    const usados = new Set(Object.values(m.faces).filter((f) => f.vertices.length > 2).flatMap((f) => f.vertices))
    for (const [k, v] of Object.entries(m.vertices)) {
      if (!usados.has(k)) continue
      const w = (pesos.get(m.uuid.slice(0, 6) + ':' + k) ?? []).sort((a, b) => b[1] - a[1]).slice(0, 4), id = pts.length
      ids.set(k, id); pts.push({ p: vuelta(por(suma(o, qgira(q, v)), 1 / PX)), w, n: [0, 0, 0], g: linea.get(k) ?? pz.linea ?? 1, bola: pz.redondo }); if (!w.length) sinPeso.push(id)
      if (m.name === 'cara') deCara.push(id)
    }
    // de qué parte es cada punto: la pieza entera o, si está repartida, cada trozo suelto según el hueso que más lo mueve
    let parteDe = () => m.name.startsWith('maniqui_') ? m.name : ped?.[0].id ?? 'cuerpo'
    if (ped && (ped.length > 1 || ped[0].huesos)) {
      const ra = new Map([...usados].map((k) => [k, k])), raiz = (k) => { while (ra.get(k) !== k) { ra.set(k, ra.get(ra.get(k))); k = ra.get(k) } return k }, tira = new Map()
      for (const f of Object.values(m.faces)) if (f.vertices.length > 2) for (const b of f.vertices.slice(1)) ra.set(raiz(b), raiz(f.vertices[0]))
      for (const k of usados) { const r = raiz(k); if (!tira.has(r)) tira.set(r, new Map()); for (const [b, w] of pts[ids.get(k)].w) tira.get(r).set(b, (tira.get(r).get(b) ?? 0) + w) }
      const casa = new Map([...tira].map(([r, t]) => { const n = huesos[[...t].sort((a, b) => b[1] - a[1])[0]?.[0]]?.e.name ?? '?', de = ped.find((x) => x.huesos?.some((h) => mueve(h, n)))?.id ?? ped.find((x) => !x.huesos)?.id, c = `«${m.name}» (${n})`; if (!de) sueltas.set(c, (sueltas.get(c) ?? 0) + 1); return [r, de ?? 'cuerpo'] }))
      parteDe = (k) => casa.get(raiz(k))
    }
    for (const k of usados) { const p = parteDe(k); cuenta.set(p, (cuenta.get(p) ?? 0) + 1) }
    for (const f of Object.values(m.faces)) {
      if (f.vertices.length < 3) continue
      const parte = parteDe(f.vertices[0]); if (!partes.has(parte)) partes.set(parte, new Map()); const suyas = partes.get(parte)
      let k = f.vertices; if (k.length === 4) k = ordena(k, m.vertices)
      const t = f.texture ?? 0, i = k.map((x) => ids.get(x)), uv = k.map((x) => f.uv[x] ?? [0, 0]), c = uv.reduce((a, x) => [a[0] + x[0] / uv.length, a[1] + x[1] / uv.length], [0, 0]), s = t === 0 || t === false ? sombraEn(...c) : deTela
      if (!suyas.has(t || 0)) suyas.set(t || 0, []); triangulos += k.length - 2
      for (const [a, b, d] of k.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) suyas.get(t || 0).push({ i: [i[a], i[b], i[d]], uv: [uv[a], uv[b], uv[d]], s, liso: m.shading === 'smooth', limpia: pz.limpia ? 255 : 0, suave: pz.suave ? 255 : 0 })
    }
  }
  for (const [n, c] of sueltas) avisos.push(`${c} trozo(s) de ${n} no son de ninguna prenda: se quedan en el cuerpo`)
  // una pieza nueva sin pesos se mueve con lo que tenga mas cerca
  if (sinPeso.length) { const con = pts.filter((p) => p.w.length); avisos.push(`${sinPeso.length} vértices sin peso: se pegan a la parte más cercana`); for (const i of sinPeso) { let m = 1e9, w = [[0, 1]]; for (const c of con) { const d = largo(resta(c.p, pts[i].p)); if (d < m) { m = d; w = c.w } } pts[i].w = w } }

  // ---------- normales suaves: las usa el contorno y las piezas lisas
  const juntos = new Map(), clave = (p) => p.map((x) => Math.round(x * 20000)).join()
  for (const suyas of partes.values()) for (const l of suyas.values()) for (const t of l) { const [a, b, c] = t.i.map((i) => pts[i].p), n = unidad(cruz(resta(b, a), resta(c, a))); t.i.forEach((i, k) => { const P = [a, b, c], u = unidad(resta(P[(k + 1) % 3], P[k])), v = unidad(resta(P[(k + 2) % 3], P[k])), g = Math.acos(Math.min(1, Math.max(-1, punto(u, v)))), z = clave(pts[i].p); if (!juntos.has(z)) juntos.set(z, [0, 0, 0]); juntos.set(z, suma(juntos.get(z), por(n, g))) }) }
  for (const p of pts) p.n = unidad(juntos.get(clave(p.p)) ?? [0, 1, 0])
  // la cara se ilumina como si fuera mas redonda de lo que es: sin manchas de sombra junto a la boca y la nariz
  for (const p of pts) if (p.bola) { const { centro: c, radio: r, cuanto: k } = p.bola, e = unidad(p.p.map((x, i) => (x - c[i]) / r[i] ** 2)), v = k * Math.min(1, Math.max(0, punto(p.n, e) * 2.5)); p.n = unidad(suma(por(p.n, 1 - v), por(e, v))) }      // los puntos del revés se quedan como están

  // ---------- archivo
  const trozos = [], vistas = [], accesos = []; let pos = 0
  const guarda = (buf, blanco) => { const b = Buffer.from(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength ?? buf.length), r = (4 - b.length % 4) % 4; vistas.push({ buffer: 0, byteOffset: pos, byteLength: b.length, ...(blanco ? { target: blanco } : {}) }); trozos.push(b, Buffer.alloc(r)); pos += b.length + r; return vistas.length - 1 }
  const acceso = (arr, tipo, comp, cuantos, mas = {}, blanco) => { accesos.push({ bufferView: guarda(arr, blanco), componentType: comp, count: cuantos, type: tipo, ...mas }); return accesos.length - 1 }
  const imagenes = [], texturas = [], materiales = [], figuras = [], deImagen = new Map(); let alto = 0
  const orden = ['cuerpo', ...[...TROZOS, ...OCULTOS].map((t) => 'maniqui_' + t), ...ropa.prendas.flatMap((p) => [p.id, 'piel_' + p.id])].filter((n) => partes.has(n)), puestas = ropa.prendas.filter((p) => partes.has(p.id)), N0 = 1 + orden.length
  const pintura = (t) => {      // una por imagen, la misma para todas las partes
    if (!deImagen.has(t)) {
      const ta = pro.textures[t] ?? pro.textures[0], im = imagen(ta, ruta); imagenes.push({ bufferView: guarda(im), mimeType: im[0] === 0x89 ? 'image/png' : im[0] === 0xff ? 'image/jpeg' : 'image/webp', name: (ta.name || 'imagen').replace(/\.\w+$/, '') }); texturas.push({ sampler: 0, source: imagenes.length - 1 })
      materiales.push({ name: 'dibujo' + (materiales.length || ''), pbrMetallicRoughness: { baseColorTexture: { index: texturas.length - 1 }, metallicFactor: 0, roughnessFactor: 1 }, extras: { facetas: true, linea: est.linea ?? .0085, tinte: est.tinte ?? 0, ...(materiales.length ? {} : { rampas }) } }); deImagen.set(t, materiales.length - 1)
    }
    return deImagen.get(t)
  }
  for (const parte of orden) { const primitivas = []; figuras.push({ name: parte, primitives: primitivas }); for (const [t, l] of [...partes.get(parte)].sort((a, b) => a[0] - b[0])) {
    const ta = pro.textures[t] ?? pro.textures[0], W = ta.uv_width || pro.resolution.width, H = ta.uv_height || pro.resolution.height, vistos = new Map(), S = [], ind = []
    for (const f of l) f.i.forEach((i, k) => { const g = f.liso ? pts[i].g * .49 : .5 + pts[i].g * .5, c = [i, f.uv[k][0].toFixed(2), f.uv[k][1].toFixed(2), f.s, f.liso].join(); let n = vistos.get(c); if (n === undefined) { n = S.length; vistos.set(c, n); S.push({ i, uv: f.uv[k], s: f.s, g, l: f.limpia, b: f.suave }) } ind.push(n) })
    const n = S.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Uint8Array(n * 4), J = new Uint8Array(n * 4), Q = new Uint8Array(n * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
    S.forEach((x, k) => {
      const p = pts[x.i]; P.set(p.p, k * 3); N.set(p.n, k * 3); U.set([x.uv[0] / W, x.uv[1] / H], k * 2); C.set([x.s, x.l, x.b, Math.round(Math.min(1, Math.max(0, x.g)) * 255)], k * 4); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[k * 3 + c]); hi[c] = Math.max(hi[c], P[k * 3 + c]) }
      const s = p.w.reduce((a, w) => a + w[1], 0); let resto = 255; const e = p.w.map(([b, w]) => { const v = Math.round(w / s * 255); return [b, v] }); resto -= e.reduce((a, w) => a + w[1], 0); e[0][1] += resto; e.forEach(([b, w], c) => { J[k * 4 + c] = b; Q[k * 4 + c] = w })
    })
    if (!parte.startsWith('maniqui_')) alto = Math.max(alto, hi[1])
    primitivas.push({ attributes: { POSITION: acceso(P, 'VEC3', 5126, n, { min: lo, max: hi }, 34962), NORMAL: acceso(N, 'VEC3', 5126, n, {}, 34962), TEXCOORD_0: acceso(U, 'VEC2', 5126, n, {}, 34962), COLOR_0: acceso(C, 'VEC4', 5121, n, { normalized: true }, 34962), JOINTS_0: acceso(J, 'VEC4', 5121, n, {}, 34962), WEIGHTS_0: acceso(Q, 'VEC4', 5121, n, { normalized: true }, 34962) }, indices: n < 65536 ? acceso(new Uint16Array(ind), 'SCALAR', 5123, ind.length, {}, 34963) : acceso(new Uint32Array(ind), 'SCALAR', 5125, ind.length, {}, 34963), material: pintura(t) })
  } }
  // La cabeza de cada quien, medida desde su hueso: a qué altura y qué tan al frente tiene los ojos, dónde acaba por arriba y el medio ancho de su cara.
  // Con eso un gorro o unos lentes de otro se le ajustan (Personaje3D.gd). Quien no tiene cara humana lo dice en lore/ropa.json.
  const hc = huesos.find((h) => h.e.name === 'cabeza'), aCabeza = (p) => qgira(qinv(hc.R), resta(p, hc.W)), parpados = hc ? huesos.filter((h) => h.e.name.startsWith('parpado')).map((h) => aCabeza(h.W)) : []
  let cabeza = ropa.cabeza ?? null
  if (!cabeza && parpados.length && deCara.length) { const c = deCara.map((i) => aCabeza(pts[i].p)), med = (k) => +(parpados.reduce((s, p) => s + p[k], 0) / parpados.length).toFixed(4); cabeza = { ojos: [med(1), med(2)], cima: +Math.max(...c.map((p) => p[1])).toFixed(4), ancho: +Math.max(...c.map((p) => Math.abs(p[0]))).toFixed(4) } }
  if (!cabeza && ropa.prendas.length) avisos.push('no se sabe dónde tiene la cara (falta la pieza «cara» o los huesos «parpado…»): dilo con «cabeza» en lore/ropa.json')
  // De origen se ve el cuerpo, las prendas y los trozos del maniquí que ninguna tapa.
  const suya = (p) => partes.has('piel_' + p.id) ? p.piel.tapa : null, tapados = new Set(puestas.flatMap((p) => [...p.tapa, ...(suya(p) ?? [])])), vestido = orden.filter((n) => !n.startsWith('maniqui_') || !tapados.has(n.slice(8))).reduce((s, n) => s + cuenta.get(n), 0)
  // nodos: 0 personaje, luego una malla por parte (el cuerpo, los trozos del maniquí y cada prenda) y después los huesos
  const nodos = [{ name: est.nombre ?? pro.name, children: [...orden.map((_, i) => i + 1), ...huesos.flatMap((h, i) => h.p < 0 ? [i + N0] : [])], extras: { andar: est.andar ?? {}, ...(est.alza == null ? {} : { alza: est.alza }), alto: +alto.toFixed(4), ...(cabeza ? { cabeza } : {}), ropa: Object.fromEntries(puestas.map((p) => [p.id, { ranura: p.ranura, tapa: p.tapa, ...(suya(p) ? { piel: suya(p) } : {}) }])) } }, ...orden.map((n, i) => ({ name: n, mesh: i, skin: 0 }))]
  huesos.forEach((h, i) => { const hi = huesos.flatMap((x, k) => x.p === i ? [k + N0] : []); nodos.push({ name: h.e.name, translation: h.o, ...(largo(h.euler) > 1e-6 ? { rotation: h.r } : {}), ...(hi.length ? { children: hi } : {}) }) })
  const IB = new Float32Array(huesos.length * 16); huesos.forEach((h, i) => { const q = qinv(h.R), x = qgira(q, [1, 0, 0]), y = qgira(q, [0, 1, 0]), z = qgira(q, [0, 0, 1]), t = qgira(q, por(h.W, -1)); IB.set([...x, 0, ...y, 0, ...z, 0, ...t, 1], i * 16) })
  const piel = { inverseBindMatrices: acceso(IB, 'MAT4', 5126, huesos.length), joints: huesos.map((_, i) => i + N0), skeleton: N0 }
  // ---------- movimientos: se leen como los lee Blockbench y se guardan a 30 por segundo
  const animaciones = [], tiempos = new Map()
  for (const a of pro.animations ?? []) {
    const n = Math.max(1, Math.round(a.length * FPS)), T = Array.from({ length: n + 1 }, (_, k) => a.length * k / n), bucle = a.loop === 'loop', ch = [], sa = []
    const reloj = ({ k, t }) => { const s = t ?? k.map((x) => T[x]), c = a.uuid + s.map((x) => x.toFixed(5)).join(); if (!tiempos.has(c)) { const v = new Float32Array(s); tiempos.set(c, acceso(v, 'SCALAR', 5126, v.length, { min: [v[0]], max: [v.at(-1)] })) } return tiempos.get(c) }
    huesos.forEach((h, i) => {
      const an = a.animators?.[h.e.uuid], R = canal(an, 'rotation'), D = canal(an, 'position'), E = canal(an, 'scale'), pon = (L, tipo, camino, modo = 'LINEAR') => { sa.push({ input: reloj(L), output: acceso(new Float32Array(L.v.flat()), tipo, 5126, L.v.length), interpolation: modo }); ch.push({ sampler: sa.length - 1, target: { node: i + N0, path: camino } }) }
      let prev = null; const giro = T.map((t) => { const e = R.length ? valor(R, t, a.length, bucle) : [0, 0, 0]; let q = vueltaQ(deEuler(suma(h.euler, e))); if (prev && q.reduce((s, x, k) => s + x * prev[k], 0) < 0) q = q.map((x) => -x); return prev = q })
      const kr = aligera(giro, qmez, (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p.reduce((s, x, k) => s + x * q[k], 0)))), .12 * rad); if (R.length) pon({ k: kr, v: kr.map((k) => giro[k]) }, 'VEC4', 'rotation')
      const golpe = D.length && D.every((x) => x.i === 'step')      // piezas que aparecen y desaparecen de golpe
      if (golpe) { const u = D.filter((x, k) => !D[k + 1] || D[k + 1].t > x.t + 1e-4); pon({ t: u.map((x) => x.t), v: u.map((x) => suma(h.o, vuelta(por(x.b, 1 / PX)))) }, 'VEC3', 'translation', 'STEP') } else if (D.length) { const m = T.map((t) => suma(h.o, vuelta(por(valor(D, t, a.length, bucle), 1 / PX)))), k = aligera(m, (p, q, u) => suma(p, por(resta(q, p), u)), (p, q) => largo(resta(p, q)), .0004); pon({ k, v: k.map((x) => m[x]) }, 'VEC3', 'translation') }
      if (E.length) { const m = T.map((t) => valor(E, t, a.length, bucle)), k = aligera(m, (p, q, u) => suma(p, por(resta(q, p), u)), (p, q) => largo(resta(p, q)), .002); pon({ k, v: k.map((x) => m[x]) }, 'VEC3', 'scale') }
    })
    if (ch.length) animaciones.push({ name: a.name, channels: ch, samplers: sa, extras: { bucle } })
  }
  const j = { asset: { version: '2.0', generator: 'Taller 3D de Ariadna', extras: { huella: huella(ruta), vertices: pts.length, vestido } }, scene: 0, scenes: [{ nodes: [0] }], nodes: nodos, meshes: figuras, skins: [piel], materials: materiales, textures: texturas, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], images: imagenes, animations: animaciones, accessors: accesos, bufferViews: vistas, buffers: [{ byteLength: pos }] }
  let txt = Buffer.from(JSON.stringify(j)); txt = Buffer.concat([txt, Buffer.alloc((4 - txt.length % 4) % 4, 32)]); const bin = Buffer.concat(trozos), cab = Buffer.alloc(20), cb = Buffer.alloc(8)
  cab.writeUInt32LE(0x46546c67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + txt.length + bin.length, 8); cab.writeUInt32LE(txt.length, 12); cab.writeUInt32LE(0x4e4f534a, 16); cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004e4942, 4)
  const glb = Buffer.concat([cab, txt, cb, bin]), sal = ruta.replace(/\.bbmodel$/, '.glb'), nombre = est.nombre ?? pro.name, borrador = esBorrador(ruta)
  if (escribe) { writeFileSync(sal, glb); if (!borrador) writeFileSync(join(JUEGO, apodo(nombre) + '.glb'), glb) }
  if (vestido > TOPE) avisos.push(`pasa del tope de ${TOPE} vértices con su ropa de origen`)
  if (pts.length > TOPE_TODO) avisos.push(`pasa del tope de ${TOPE_TODO} vértices en total`)
  return { nombre, borrador, archivo: sal, ...(escribe ? {} : { glb }), vertices: pts.length, vestido, partes: orden, triangulos, piezas: mallas.length, huesos: huesos.length, movimientos: animaciones.map((a) => a.name), kb: Math.round(glb.length / 1024), avisos }
}
// el orden en que Blockbench dibuja un cuadro (evita que quede cruzado)
export function ordena(k, P) {
  const cruza = (b1, b2, arriba, x) => { const d = resta(P[b2], P[b1]), l = punto(d, d) || 1, c = suma(P[b1], por(d, punto(resta(P[arriba], P[b1]), d) / l)), n = resta(c, P[arriba]); return punto(n, resta(P[x], P[b2])) > 1e-9 * largo(n) }
  if (cruza(k[1], k[2], k[0], k[3])) return [k[2], k[0], k[1], k[3]]
  if (cruza(k[0], k[1], k[2], k[3])) return [k[0], k[2], k[1], k[3]]
  return k
}
export function imagen(t, ruta) {
  if (t.source?.startsWith('data:')) return Buffer.from(t.source.slice(t.source.indexOf(',') + 1), 'base64')
  for (const r of [t.relative_path && join(dirname(ruta), t.relative_path), t.path]) if (r && existsSync(r)) return readFileSync(r)
  throw Error('Falta la imagen ' + t.name)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const aprueba = process.argv.includes('--aprueba'), pedidos = process.argv.slice(2).filter((n) => n !== '--aprueba'), todos = readdirSync(RAIZ).filter((n) => existsSync(join(RAIZ, n, n + '.bbmodel'))); let mal = 0
  if (aprueba) for (const n of pedidos) if (esBorrador(join(RAIZ, n, 'x'))) unlinkSync(join(RAIZ, n, '.gitignore'))
  for (const n of pedidos.length ? pedidos : todos) try { const r = convierte(join(RAIZ, n, n + '.bbmodel')); console.log(`${r.nombre}${r.borrador ? ' (borrador)' : ''}: ${r.vertices} vértices (${r.vestido} con su ropa de origen), ${r.partes.length} partes, ${r.triangulos} triángulos, ${r.piezas} piezas, ${r.huesos} huesos, ${r.kb} KB. Movimientos: ${r.movimientos.join(', ')}`); for (const a of r.avisos) console.log('  Aviso: ' + a) } catch (e) { mal++; console.log(`${n}: no se pudo convertir. ${e.message}`) }
  process.exitCode = mal ? 1 : 0
}

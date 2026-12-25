// Fotos de la pagina: node fotos_pagina.mjs carpeta_de_salida [carpeta con los .glb de antes] [solo las que lleven este texto en el nombre]
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { abre, sirve } from './mira.mjs'
const AQUI = dirname(fileURLToPath(import.meta.url)), [sal, antes, solo] = process.argv.slice(2), FONDO = '#33284a', L = [], viejo = (n) => !!antes && existsSync(join(antes, n + '.glb'))
const pon = (nombre, cuadro, { fondo = null, w = 640, h = 640 } = {}) => L.push([nombre, cuadro, fondo, w, h])

// Los cuatro de la segunda tanda junto a su lamina, a la misma escala: puntos por metro, centro y piso en la lamina, altura del centro de la cara, tope del cuadro y cuanto se corre a un lado (la cola)
const TANDA = { vincere: [406, 621.6, 798.4, 1.645, 1.94, 0], sakury: [435, 623.9, 795.5, 1.490, 1.80, 0], hoshika: [435, 628.3, 795.5, 1.485, 1.80, -.08], sebastian: [399, 623, 801.3, 1.690, 1.94, 0] }
for (const [n, [k, cx, piso, y, tope, dx]] of Object.entries(TANDA)) {
  const a = n === 'hoshika' ? .54 : .48, alto = tope + .06, ancho = alto * .62, o = { w: 620, h: 1000 }, r = (x, b, z, t) => ({ lam: n + '/lamina.jpg', de: 2496, r: [cx + x * k, piso - t * k, cx + z * k, piso - b * k] }), m = { m: n, clip: 'pose', t: 0, giro: 0, fov: 8 }
  pon(n + '-lamina-cara', r(-a / 2, y - a / 2, a / 2, y + a / 2)); pon(n + '-modelo-cara', { ...m, alto: a, y })
  pon(n + '-lamina-cuerpo', r(dx - ancho / 2, -.06, dx + ancho / 2, tope), o); pon(n + '-modelo-cuerpo', { ...m, alto, x: dx, y: tope - alto / 2 }, o)
}
// los ocho con la misma camara
for (const [n, y] of [['shiro', 1.19], ['alice', 1.00], ['dranx', 1.50], ['brando', 1.48], ['vincere', 1.40], ['sakury', 1.21], ['hoshika', 1.25], ['sebastian', 1.38]]) pon('junto-' + n, { m: n, clip: 'pose', t: 0, giro: 28, alto: 1.12, y, fov: 10 }, { fondo: FONDO, w: 480, h: 480 })
// la primera vuelta y la segunda: giro, alto del cuadro y altura del centro
for (const [n, giro, alto, y] of [['vincere', -30, 1.22, 1.30], ['sakury', -30, 1.22, 1.14], ['hoshika', -30, 1.30, 1.10], ['sebastian', 24, 1.36, .86]]) for (const [m, k] of [[n + '_antes', '-antes'], [n, '-ahora']]) if (m === n || viejo(n)) pon(n + k, { m, clip: 'pose', t: 0, giro, alto, y, fov: 10 }, { fondo: FONDO })
// lo suyo de cada quien, en su mejor momento
for (const [n, clip, t, giro, alto, y, pitch] of [['vincere', 'gesto_cafe', 3.95, -24, 1.0, 1.38, 6], ['sakury', 'gesto_flor', 4.2, -20, 1.0, 1.25, 6], ['hoshika', 'gesto_estrella', 4.4, -20, 1.05, 1.24, 6], ['sebastian', 'gesto_reloj', 2.8, -24, 1.0, 1.42, 26]]) pon('suyo-' + n, { m: n, clip, t, giro, alto, y, pitch, fov: 10 }, { fondo: FONDO })

// Shiro Lin, las cuatro vistas de su lamina con la misma camara
const cuerpo = (n, cx, giro) => { const o = { w: 480, h: 1026 }; pon(`shiro-lamina-${n}`, { lam: 'shiro/lamina.jpg', de: 2000, r: [cx - 242, 47.7, cx + 242, 1082.3] }, o); pon(`shiro-modelo-${n}`, { m: 'shiro', giro, alto: 1.7795, y: .8342, fov: 29, pitch: 2.8 }, o) }
cuerpo('frente', 250, 0); cuerpo('tres', 750, 35); cuerpo('perfil', 1250, -90); cuerpo('espalda', 1750, 180)
pon('shiro-lamina-cara', { lam: 'shiro/lamina.jpg', de: 2000, r: [174, 166, 334, 326] }); pon('shiro-modelo-cara', { m: 'shiro', clip: 'risa', t: .5, giro: 0, alto: .2755, y: 1.3795, fov: 4.6, pitch: -6.2 })

// Alice y Dranx: antes y ahora, y la de ahora junto a su lamina. «parpadeo» deja el cuerpo sin postura, con la cabeza derecha
const cara = (m, mas) => ({ m, giro: 0, fov: 10, clip: 'pose', t: 0, ...mas })
if (viejo('alice')) { pon('cara-alice-antes', cara('alice_antes', { alto: .40, y: 1.205 }), { fondo: FONDO }); pon('cara-dranx-antes', cara('dranx_antes', { alto: .42, y: 1.425 }), { fondo: FONDO }) }
pon('cara-alice-ahora', cara('alice', { alto: .40, y: 1.205 }), { fondo: FONDO }); pon('cara-dranx-ahora', cara('dranx', { alto: .4934, y: 1.674 }), { fondo: FONDO })
pon('alice-lamina-cara', { lam: 'alice/lamina.jpg', de: 1932, r: [312, 60, 652, 400] }); pon('alice-modelo-cara', { m: 'alice', clip: 'parpadeo', giro: 0, alto: .601, y: 1.220, fov: 8 })
pon('dranx-lamina-cara', { lam: 'dranx/lamina-2.jpg', de: 2000, r: [430, 50, 580, 200] }); pon('dranx-modelo-cara', { m: 'dranx', clip: 'risa', t: .6, giro: 0, alto: .5083, x: .0047, y: 1.742, fov: 8 })

// gestos
const G = { fondo: FONDO }
pon('gesto-shiro', { m: 'shiro', clip: 'risa', t: .5, giro: 24, alto: .46, y: 1.43, fov: 10 }, G); pon('gesto-grito', { m: 'alice', clip: 'golpe', t: .44, giro: 12, alto: .56, y: 1.05, fov: 10 }, G)
pon('gesto-risa', { m: 'dranx', clip: 'risa', t: .6, giro: 14, alto: .587, y: 1.6916, fov: 10 }, G); pon('gesto-grunido', { m: 'dranx', clip: 'golpe', t: .47, giro: -28, alto: .658, y: 1.5624, fov: 10 }, G)

// Los cuatro en fila contra una regla. Cada quien en su cuarto de la foto: la pagina pone debajo su nombre y su altura
const FILA = [['shiro', 'pose', 1.53, 0], ['alice', 'pose', 1.40, 0], ['dranx', 'pose', 1.95, 0], ['brando', 'reposo', 1.95, .1]], PASO = 1.16
const DIBUJA = `self.jpg = async (c, fondo, w, h) => { const u = await hoja([c], { ancho: w * 2, alto: h * 2, columnas: 1, ...(fondo ? { fondo } : {}) }), i = new Image(); await new Promise((r) => { i.onload = r; i.src = u }); const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = w; k.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return k.toDataURL('image/jpeg', .86) }
self.fila = async (gente, paso, w, h) => {
  const g = new THREE.Group(), n = gente.length, ancho = paso * n, alto = ancho * h / w, y0 = -.16, cy = y0 + alto / 2, s = motor.sol.shadow.camera
  for (const [i, [id, clip, , giro]] of gente.entries()) { const p = await modelo(id), b = new THREE.Group(); motor.congelar(p, clip, 0); b.position.x = (i - (n - 1) / 2) * paso; b.rotation.y = giro; b.add(p.cuerpo); g.add(b) }
  base.clear(); base.quaternion.identity(); base.add(g)
  motor.enfoca(); Object.assign(s, { left: -4, right: 4, top: 3, bottom: -3 }); s.updateProjectionMatrix(); motor.sombra.scale.setScalar(3); motor.sombra.visible = true
  motor.dibujante.setPixelRatio(1); motor.dibujante.setSize(w * 2, h * 2, false); motor.escena.background = new THREE.Color('${FONDO}')
  const fov = 5, lejos = alto / 2 / Math.tan(fov * rad / 2); camara.aspect = w / h; camara.fov = fov; camara.updateProjectionMatrix(); camara.position.set(0, cy + lejos * Math.sin(2 * rad), lejos * Math.cos(2 * rad)); camara.lookAt(0, cy, 0)
  motor.luz.set(-.36, .73, .58).normalize(); motor.sol.position.copy(motor.luz).multiplyScalar(4).add(motor.sol.target.position.set(0, .85, 0)); motor.tinta.value = .008
  motor.dibujante.render(motor.escena, camara)
  // la regla va detras de la gente: primero las rayas, luego la foto sin su fondo
  const k = document.createElement('canvas'), x = k.getContext('2d'), e = w / ancho, Z = (m) => h - (m - y0) * e; k.width = w; k.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(motor.dibujante.domElement, 0, 0, w, h)
  const f = document.createElement('canvas'), q = f.getContext('2d', { willReadFrequently: true }); f.width = w; f.height = h; q.fillStyle = '${FONDO}'; q.fillRect(0, 0, w, h)
  for (let m = 0; m <= 2.01; m += .5) { q.fillStyle = m % 1 ? '#4d3f66' : '#6b5a86'; q.fillRect(0, Math.round(Z(m)), w, m % 1 ? 1 : 2) }
  q.font = '600 20px Consolas, monospace'; q.fillStyle = '#bfb4cf'; for (const m of [1, 2]) q.fillText(m + ' m', 10, Math.round(Z(m)) - 8)
  gente.forEach(([, , mide], i) => { q.fillStyle = '#f3cf64'; const a = i * w / n; for (let d = 10; d < w / n - 12; d += 14) q.fillRect(a + d, Math.round(Z(mide)) - 1, 8, 3) })
  const A = x.getImageData(0, 0, w, h), B = q.getImageData(0, 0, w, h), o = [0x33, 0x28, 0x4a], piso = Z(0)
  for (let i = 0; i < A.data.length; i += 4) { const d = Math.abs(A.data[i] - o[0]) + Math.abs(A.data[i + 1] - o[1]) + Math.abs(A.data[i + 2] - o[2]), t = Math.min(1, d / 14); for (let c = 0; c < 3; c++) A.data[i + c] = B.data[i + c] * (1 - t) + A.data[i + c] * t }
  x.putImageData(A, 0, 0); return k.toDataURL('image/jpeg', .88)
}; 1`
const P = join(AQUI, '..', 'personajes'), s = await sirve({ ...Object.fromEntries(['alice', 'dranx', ...Object.keys(TANDA)].filter(viejo).map((n) => [`/personajes/${n}_antes/${n}_antes.glb`, join(antes, n + '.glb')])), '/personajes': P, '/': join(AQUI, 'visor') }), v = await abre(s.url + '/prueba.html')
try {
  await v.espera('self.LISTO===true'); await v.evalua(DIBUJA); const guarda = (n, u) => writeFileSync(join(sal, n + '.jpg'), Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')), van = L.filter(([n]) => !solo || n.includes(solo))
  for (const [n, c, f, w, h] of van) guarda(n, await v.evalua(`jpg(${JSON.stringify(c)},${JSON.stringify(f)},${w},${h})`))
  if (!solo || solo === 'alturas') guarda('alturas', await v.evalua(`fila(${JSON.stringify(FILA)},${PASO},1200,600)`))
  console.log(van.length, 'fotos'); for (const r of v.registro.filter((r) => r[0] !== 'log' && r[0] !== 'info')) console.log(...r)
} finally { await v.cierra(); s.cierra() }

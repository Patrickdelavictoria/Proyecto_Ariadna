// Mide en el .glb final cuanto resbala y cuanto se hunde el pie apoyado.  node patina.mjs brando caminar correr
import { abre, sirve } from './mira.mjs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
const A = dirname(fileURLToPath(import.meta.url)), [m, ...clips] = process.argv.slice(2), s = await sirve({ '/personajes': join(A, '..', 'personajes'), '/': join(A, 'visor') }), v = await abre(s.url + '/prueba.html')
const pie = JSON.parse(readFileSync(join(A, '..', 'personajes', m, m + '.json'), 'utf8')).pie
try {
  await v.espera('self.LISTO===true')
  for (const c of clips.length ? clips : ['caminar', 'correr']) for (const [q, l, d] of [['izq', 1, 0], ['der', -1, .5]]) {
    const y = pie.yaw * Math.PI / 180, en = (f) => [l * f * Math.sin(y), -pie.alto, f * Math.cos(y)], n = 240
    const r = await v.evalua(`medir(${JSON.stringify(m)},${JSON.stringify(c)},${JSON.stringify([['pie_' + q, en(-pie.tal)], ['pie_' + q, en(pie.bola)]])},${n})`), T = r.sal
    const fila = []; let hondo = 0
    for (const [k, nom] of [[0, 'talón'], [1, 'bola']]) {
      const P = T[k], ap = []; for (let i = 0; i < 2 * n; i++) { const j = i % n, t = (i - Math.round(d * n)) / n; ap.push({ t, y: P[j][1], z: P[j][2] + r.andar * i / n * r.dur, x: P[j][0] }) }
      hondo = Math.min(hondo, ...ap.map((a) => a.y)); const t0 = k ? .11 * pie.apoyo[c] / .62 : 0, t1 = k ? pie.apoyo[c] * .85 : .07 * pie.apoyo[c] / .62, z = ap.filter((a) => a.t >= t0 && a.t <= t1); const g = (e) => Math.max(...z.map((a) => a[e])) - Math.min(...z.map((a) => a[e]))
      fila.push(`${nom}: resbala ${(g('z') * 1000).toFixed(0)} mm, de lado ${(g('x') * 1000).toFixed(0)} mm, sube y baja ${(g('y') * 1000).toFixed(0)} mm`)
    }
    console.log(m, c, q, '|', fila.join(' | '), '| lo más hondo', (hondo * 1000).toFixed(0), 'mm')
  }
} finally { await v.cierra(); s.cierra() }

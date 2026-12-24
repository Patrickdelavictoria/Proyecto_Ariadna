// Tira de cuadros de un movimiento.  node tira.mjs salida.png brando caminar 8 giro=90 alto=2.2 y=1 recuesta=0 ancho=420
import { hojas } from './mira.mjs'
import { readFileSync } from 'node:fs'
const [sal, m, clip, n, ...r] = process.argv.slice(2), o = Object.fromEntries(r.map((x) => x.split('=')).map(([k, v]) => [k, isNaN(+v) ? v : +v])), N = +n
const dur = JSON.parse(readFileSync(new URL(`../personajes/${m}/${m}.bbmodel`, import.meta.url))).animations.find((a) => a.name === clip).length
const giros = String(o.giro ?? 90).split(',').map(Number)
await hojas([[sal, giros.flatMap((g) => Array.from({ length: N }, (_, i) => { const p = (o.de ?? 0) + i / N * ((o.a ?? 1) - (o.de ?? 0)); return { m, clip, t: p * dur, giro: g, alto: o.alto ?? 2.2, y: o.y ?? 1, x: o.x ?? 0, pitch: o.pitch ?? 0, recuesta: o.recuesta ?? 0, fov: o.fov ?? 22, nota: clip + ' ' + Math.round(p * 100) + '%' } })), { ancho: o.ancho ?? 420, alto: o.altura ?? o.ancho ?? 420, columnas: o.columnas ?? N }]])

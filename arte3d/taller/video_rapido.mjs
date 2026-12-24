// Pone el índice del mp4 al principio, para que el video empiece sin bajarlo entero: node video_rapido.mjs video.mp4
import { readFileSync, writeFileSync } from 'node:fs'
const f = process.argv[2], b = readFileSync(f), cajas = []
for (let p = 0; p < b.length;) { let n = b.readUInt32BE(p); const t = b.toString('latin1', p + 4, p + 8); if (n === 1) n = Number(b.readBigUInt64BE(p + 8)); if (n === 0) n = b.length - p; cajas.push([t, p, n]); p += n }
console.log(cajas.map((c) => c[0] + ' ' + c[2]).join(' | '))
const i = cajas.findIndex((c) => c[0] === 'moov'), d = cajas.findIndex((c) => c[0] === 'mdat')
if (i < d) console.log('ya estaba al principio')
else {
  const m = Buffer.from(b.subarray(cajas[i][1], cajas[i][1] + cajas[i][2])), DENTRO = ['moov', 'trak', 'mdia', 'minf', 'stbl']; let tablas = 0
  const mueve = (de, a) => { for (let p = de; p + 8 <= a;) { const n = m.readUInt32BE(p), t = m.toString('latin1', p + 4, p + 8); if (n < 8) break
    if (DENTRO.includes(t)) mueve(p + 8, p + n)
    else if (t === 'stco') { const c = m.readUInt32BE(p + 12); for (let k = 0; k < c; k++) m.writeUInt32BE(m.readUInt32BE(p + 16 + k * 4) + m.length, p + 16 + k * 4); tablas++ }
    else if (t === 'co64') { const c = m.readUInt32BE(p + 12); for (let k = 0; k < c; k++) m.writeBigUInt64BE(m.readBigUInt64BE(p + 16 + k * 8) + BigInt(m.length), p + 16 + k * 8); tablas++ }
    p += n } }
  mueve(0, m.length); const de = (c) => b.subarray(c[1], c[1] + c[2])
  writeFileSync(f, Buffer.concat([...cajas.slice(0, d).map(de), m, ...cajas.slice(d).filter((c) => c[0] !== 'moov').map(de)])); console.log('índice al principio;', tablas, 'tablas corridas')
}

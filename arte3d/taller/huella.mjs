// Para no pisar lo editado a mano: recuerda como quedo cada proyecto al salir del codigo.
//   node huella.mjs mira alice     falla si alguien lo cambio despues (en Blockbench)
//   node huella.mjs guarda alice   lo apunta
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const [que, n, pisa] = process.argv.slice(2), AQUI = dirname(fileURLToPath(import.meta.url)), F = join(AQUI, 'huellas.json'), P = join(AQUI, '..', 'personajes', n, n + '.bbmodel')
const huellas = existsSync(F) ? JSON.parse(readFileSync(F, 'utf8')) : {}, huella = existsSync(P) ? createHash('sha1').update(readFileSync(P)).digest('hex') : null
if (que === 'guarda') { huellas[n] = huella; writeFileSync(F, JSON.stringify(huellas, null, 1) + '\n') }
else if (huella && huella !== huellas[n]) {
  if (pisa !== 'si') { console.log(`ALTO: ${n}.bbmodel se cambio a mano (Blockbench). No lo toco.\nPara rehacerlo de todos modos: PISA=si sh haz.sh ${n}   (antes guarda una copia)`); process.exit(1) }
  const c = P.replace(/\.bbmodel$/, `-a-mano-${new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.bbmodel`); copyFileSync(P, c); console.log('Copia de lo editado a mano: ' + c)
}

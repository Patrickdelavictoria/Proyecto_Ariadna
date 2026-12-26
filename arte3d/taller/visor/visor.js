// Visor de personajes: girar, cambiar de movimiento y de cámara. Lo usan «Ver personajes.bat» y la página.
// Lo que se sabe de cada quien. De quien no esté aquí, todo sale de su altura.
//   giro: hacia dónde mira al empezar; ancho: lo que ocupa su pose; cara: [altura, alto del encuadre]; mide: la altura de su ficha, si la tiene
self.FICHAS = {
  alice: { nombre: 'Alice', giro: -.12, ancho: 1.3, cara: [1.215, .60], golpe: 'Embestir' },
  dranx: { nombre: 'Dranx', giro: -.12, ancho: 1.5, cara: [1.686, .70], mide: 1.95, golpe: 'Zarpazo' },
  shiro: { nombre: 'Shiro Lin', giro: -.12, ancho: 1.3, cara: [1.41, .56], mide: 1.53, golpe: 'Tajo' },
  brando: { nombre: 'Brando', giro: .1, ancho: 2.0, cara: [1.70, .80], golpe: 'Zarpazo' },
  vincere: { nombre: 'Vincere', giro: -.12, ancho: 1.2, cara: [1.645, .52], mide: 1.80, golpe: 'Puñetazo' },
  sakury: { nombre: 'Sakury', giro: -.12, ancho: 1.25, cara: [1.490, .50], mide: 1.70, golpe: 'Lanzar magia' },
  hoshika: { nombre: 'Hoshika', giro: -.12, ancho: 1.35, cara: [1.485, .56], golpe: 'Lanzar magia' },
  sebastian: { nombre: 'Sebastián', giro: -.12, ancho: 1.3, cara: [1.690, .52], golpe: 'Puñetazo' },
  caldemora: { nombre: 'Caldemora', giro: -.12, ancho: 1.35, cara: [1.520, .56], mide: 1.75, golpe: 'Puñetazo', marco: { gesto_poste: { cuerpo: { mira: 1.12, alto: 2.5, ancho: 2.2 }, juego: { mira: 1.12, alto: 2.9, ancho: 2.3 } } } },
}
self.crearVisor = function ({ lienzo, traer, suelo, libre = false, alCargar }) {
  const NOMBRES = { pose: 'Su pose', reposo: 'Quieto', caminar: 'Caminar', correr: 'Correr', saludo: 'Saludar', risa: 'Reír', gesto_cafe: 'Tomar café', gesto_flor: 'Hacer brotar una flor', gesto_estrella: 'Jugar con su estrella', gesto_reloj: 'Mirar la hora', gesto_poste: 'Mirar el celular y chocar', golpe: 'Golpear' }, OCULTOS = ['parpadeo', 'prueba']
  const rad = Math.PI / 180, FOV = 22, Y = new THREE.Vector3(0, 1, 0), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  const motor = crearMotor(lienzo), { dibujante, escena, luz, sombra } = motor, camara = new THREE.PerspectiveCamera(FOV, 1, .5, 60), base = new THREE.Group()
  dibujante.setPixelRatio(Math.min(devicePixelRatio, 2)); escena.add(base)
  const estado = { quien: null, movimiento: 'pose', camara: 'cuerpo', ropa: 'origen', giro: 0, tocado: false }, listos = {}, extra = { pitch: 0, zoom: 1, sube: 0 }
  let visto = null, ficha = {}, c = null, vel = 0

  // ---------- suelo del juego: se mueve a la velocidad de sus pasos
  const corrido = new THREE.Vector2()
  if (suelo) {
    const tela = new THREE.TextureLoader().load(suelo)
    tela.encoding = THREE.sRGBEncoding; tela.wrapS = tela.wrapT = THREE.RepeatWrapping; tela.magFilter = THREE.NearestFilter; tela.anisotropy = 4
    escena.add(new THREE.Mesh(new THREE.CircleGeometry(2.9, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { mapa: { value: tela }, corrido: { value: corrido } }, transparent: true,
      vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D mapa; uniform vec2 corrido; varying vec2 p;
void main(){ vec3 c=texture2D(mapa,vec2(p.x+corrido.x,-(p.y+corrido.y))/6.).rgb; gl_FragColor=vec4(c*.92,1.-smoothstep(1.3,2.9,length(p)));
#include <encodings_fragment>
}` })))
  }
  sombra.position.y = .004

  // ---------- cámaras: inclinación, giro, altura del centro, alto y ancho que deben caber, y cuánto se recuesta hacia ella
  function camaras() {
    const h = visto?.alto ?? 1.7, [cy, ca] = ficha.cara ?? [h * .84, h * .42]
    const o = {
      cuerpo: { pitch: 4, az: 0, mira: h * .49, alto: h * 1.16, ancho: ficha.ancho ?? h * .95, recuesta: 0 },
      cara: { pitch: 1, az: 0, mira: cy, alto: ca, ancho: ca * .96, recuesta: 0 },
      juego: { pitch: 53, az: 24, mira: h * .42, alto: h * 1.42, ancho: h * 1.15, recuesta: 20 },
    }
    for (const k in o) Object.assign(o[k], ficha.marco?.[estado.movimiento]?.[k])      // si su gesto ocupa más sitio, la cámara se aparta mientras dura
    return o
  }

  // ---------- movimientos
  const pies = (k) => k === 'caminar' || k === 'correr'
  function mover(k) {
    const p = visto, a = p?.acciones[k]; if (!a) return
    const de = p.actual, antes = p.clip; estado.movimiento = k
    if (de === a) { if (!p.datos[k].bucle) a.reset().play(); return }
    a.reset(); if (pies(k) && pies(antes)) a.time = de.time / p.datos[antes].dur * p.datos[k].dur      // sigue con el mismo pie
    a.setEffectiveWeight(1).play(); if (de) a.crossFadeFrom(de, .22, false)
    p.actual = a; p.clip = k; pinta()
  }
  const lista = (p = visto) => { const o = Object.keys(NOMBRES); return Object.keys(p?.datos ?? {}).filter((k) => !OCULTOS.includes(k)).sort((a, b) => (o.indexOf(a) + 1 || 99) - (o.indexOf(b) + 1 || 99)).map((k) => [k, ficha[k] ?? NOMBRES[k] ?? k[0].toUpperCase() + k.slice(1).replaceAll('_', ' ')]) }

  async function modelo(id, otra) {
    if (listos[id] && !otra) return listos[id]
    const p = await motor.cargar(await traer(id)); let alto = 0
    p.cuerpo.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); alto = Math.max(alto, o.geometry.boundingBox.max.y) } }); p.alto = alto
    p.mezcla.addEventListener('finished', (e) => { if (e.action === p.actual) mover(p.acciones.reposo ? 'reposo' : 'pose') })
    return listos[id] = p
  }
  // cambia de personaje; con otra = true lo vuelve a leer (se guardó en Blockbench) y sigue con lo que estaba haciendo
  async function ver(id, otra = false) {
    const cambia = estado.quien !== id; estado.quien = id; pinta()
    const p = await modelo(id, otra); if (estado.quien !== id) return
    if (visto === p) return p
    const t = !cambia && visto?.actual ? visto.actual.time : 0; ficha = self.FICHAS[id] ?? {}; base.clear(); base.add(p.cuerpo); visto = p; motor.vestir(p, estado.ropa === 'nada' ? 'nada' : undefined)
    if (cambia) { estado.giro = ficha.giro ?? 0; if (!libre) estado.tocado = false }
    const k = p.acciones[estado.movimiento] && (!cambia || p.datos[estado.movimiento].bucle) ? estado.movimiento : p.acciones.pose ? 'pose' : Object.keys(p.acciones)[0]
    p.actual = null; for (const n in p.acciones) p.acciones[n].stop(); mover(k); if (t && p.actual) p.actual.time = Math.min(t, p.datos[k].dur)
    alCargar?.(p, id); pinta(); return p
  }
  function mirar(k) { estado.camara = k; Object.assign(extra, { pitch: 0, zoom: 1, sube: 0 }); pinta() }
  // con su ropa de origen o solo el cuerpo base que lleva debajo
  function vestir(k) { estado.ropa = k; if (visto) motor.vestir(visto, k === 'nada' ? 'nada' : undefined); pinta() }

  // ---------- botones
  let cajas = null
  function fila(caja, opciones, elegido, alElegir) {
    if (!caja) return
    const l = JSON.stringify(opciones); if (caja.dataset.l !== l) { caja.dataset.l = l; for (const x of caja.querySelectorAll('button')) x.remove(); for (const [id, texto] of opciones) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = texto; b.onclick = () => alElegir(id); caja.append(b) } }
    for (const b of caja.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === elegido)
  }
  function pinta() { if (!cajas) return; fila(cajas.quien, cajas.gente(), estado.quien, cajas.alVer); if (visto) fila(cajas.movimiento, lista(), estado.movimiento, mover); fila(cajas.camara, [['cuerpo', 'Cuerpo'], ['cara', 'Cara'], ['juego', 'Como en el juego']], estado.camara, mirar); fila(cajas.ropa, [['origen', 'Con su ropa'], ['nada', 'Cuerpo base']], estado.ropa, vestir) }

  // ---------- girar con el dedo, el ratón o las flechas; en la versión de casa, también inclinar y acercar
  let dedo = null, impulso = 0
  lienzo.addEventListener('pointerdown', (e) => { dedo = [e.clientX, e.clientY, e.button === 2 || e.shiftKey]; estado.tocado = true; impulso = 0; lienzo.setPointerCapture(e.pointerId) })
  lienzo.addEventListener('pointermove', (e) => {
    if (!dedo) return; const dx = e.clientX - dedo[0], dy = e.clientY - dedo[1]; dedo[0] = e.clientX; dedo[1] = e.clientY
    if (libre && dedo[2]) { extra.sube += dy / lienzo.clientHeight * (c?.alto ?? 2) * extra.zoom; return }
    estado.giro += dx * .011; impulso = dx * .011; if (libre) extra.pitch += dy * .3
  })
  for (const k of ['pointerup', 'pointercancel']) lienzo.addEventListener(k, () => { dedo = null })
  lienzo.addEventListener('keydown', (e) => { const d = { ArrowLeft: -.25, ArrowRight: .25 }[e.key]; if (d) { estado.tocado = true; estado.giro += d; e.preventDefault() } })
  if (libre) { lienzo.addEventListener('wheel', (e) => { extra.zoom = Math.min(2.5, Math.max(.12, extra.zoom * Math.exp(e.deltaY * .0011))); e.preventDefault() }, { passive: false }); lienzo.addEventListener('contextmenu', (e) => e.preventDefault()) }

  const eje = new THREE.Vector3(), q = new THREE.Quaternion(), reloj = new THREE.Clock(); let ancho = 0, alto = 0
  function cuadro() {
    const dt = Math.min(reloj.getDelta(), .05), t = reloj.elapsedTime
    if (lienzo.clientWidth !== ancho || lienzo.clientHeight !== alto) { ancho = lienzo.clientWidth; alto = lienzo.clientHeight; if (!ancho || !alto) return; dibujante.setSize(ancho, alto, false); camara.aspect = ancho / alto; camara.updateProjectionMatrix() }
    if (!visto) return
    const meta = camaras()[estado.camara]; c ??= { ...meta }; const k = quieto ? 1 : 1 - Math.exp(-7 * dt); for (const n in c) c[n] += (meta[n] - c[n]) * k
    if (!dedo) { estado.giro += impulso; impulso *= Math.exp(-5 * dt) }
    const a = estado.giro + (estado.tocado || quieto ? 0 : Math.sin(t * .7) * .5), az = c.az * rad, pi = Math.min(89, Math.max(-30, c.pitch + extra.pitch)) * rad, mira = c.mira + extra.sube, mitad = Math.tan(FOV * rad / 2)
    const lejos = Math.max(c.alto / 2 / mitad, c.ancho / 2 / mitad / camara.aspect) * extra.zoom; camara.near = Math.max(.05, lejos - 5); camara.updateProjectionMatrix()
    camara.position.set(Math.sin(az) * Math.cos(pi) * lejos, mira + Math.sin(pi) * lejos, Math.cos(az) * Math.cos(pi) * lejos); camara.lookAt(0, mira, 0)
    luz.set(-.36, .73, .58).normalize().applyAxisAngle(Y, az); const cabe = lejos * mitad; motor.enfoca(0, mira, cabe < .55 ? Math.hypot(cabe, cabe * camara.aspect, .2) : 0)
    eje.set(Math.cos(az), 0, -Math.sin(az)); base.quaternion.setFromAxisAngle(eje, -c.recuesta * rad).multiply(q.setFromAxisAngle(Y, a))
    vel += ((visto.andar[estado.movimiento] ?? 0) - vel) * (1 - Math.exp(-10 * dt)); corrido.x += Math.sin(a) * dt * vel; corrido.y += Math.cos(a) * dt * vel
    motor.parpadear(visto, visto.clip, dt); motor.avanza(visto, dt); alza(a - az); dibujante.render(escena, camara)
  }
  // solo con la cámara del juego y de frente a ella
  function alza(d) { const w = Math.min(1, Math.max(0, Math.cos(d) / .8)); motor.levanta(visto, visto.alza * c.recuesta / 20 * w * w * (3 - 2 * w)) }
  dibujante.setAnimationLoop(cuadro)
  // para las fotos de prueba: deja todo quieto en un instante
  const fija = (k) => { dibujante.setAnimationLoop(null); estado.tocado = true; Object.assign(estado, k); c = { ...camaras()[estado.camara] }; reloj.getDelta(); cuadro(); motor.congelar(visto, estado.movimiento, k.t ?? 0); alza(estado.giro - c.az * rad); dibujante.render(escena, camara) }
  return { estado, ver, mover, mirar, fija, lista, sigue: () => dibujante.setAnimationLoop(cuadro), mandos: (x) => { cajas = { gente: () => [], alVer: (id) => ver(id), ...x }; pinta() }, get visto() { return visto } }
}

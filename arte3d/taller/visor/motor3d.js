// Dibuja un personaje .glb con las mismas sombras y la misma línea que en el juego. Lo usan la página y las fotos de prueba.
self.crearMotor = function (lienzo, { alfa = true, conservar = false } = {}) {
  const dibujante = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: alfa, preserveDrawingBuffer: conservar })
  dibujante.outputEncoding = THREE.sRGBEncoding
  dibujante.shadowMap.enabled = true
  dibujante.shadowMap.type = THREE.PCFSoftShadowMap
  const escena = new THREE.Scene(), luz = new THREE.Vector3(-.36, .73, .58).normalize(), tinta = { value: .0085 }, centro = { value: new THREE.Vector3(0, .85, 0) }
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x24102a, opacity: .42 }))
  sombra.position.y = .003; sombra.receiveShadow = true; escena.add(sombra)
  const sol = new THREE.DirectionalLight(0xffffff, 1)
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0012; sol.shadow.normalBias = .006
  Object.assign(sol.shadow.camera, { left: -1.9, right: 1.9, top: 2.1, bottom: -1.7, near: .5, far: 9 })
  escena.add(sol, sol.target)
  // Apunta la luz a lo que se mira. De cerca (r: metros alrededor) todo el detalle de la sombra se queda ahí y sus bordes salen limpios.
  function enfoca(x = 0, y = .85, r = 0) {
    const s = sol.shadow, k = r ? Math.max(.3, r / 1.9) : 1; if (!r) { x = 0; y = .85 }
    centro.value.set(x, y, 0); sol.position.copy(luz).multiplyScalar(4).add(sol.target.position.copy(centro.value)); s.normalBias = .006 * k; s.bias = -.0012 * k
    Object.assign(s.camera, r ? { left: -r, right: r, top: r, bottom: -r } : { left: -1.9, right: 1.9, top: 2.1, bottom: -1.7 }); s.camera.updateProjectionMatrix()
  }

  const entera = dibujante.capabilities.isWebGL2 ? 'flat varying' : 'varying'      // el mismo valor en toda la cara: sin puntos sueltos en los filos
  const VERTICE = `varying vec3 nor; varying vec3 lugar; varying vec2 tex; varying float ancho; ${entera} vec4 dato;
#include <common>
#include <shadowmap_pars_vertex>
#include <skinning_pars_vertex>
uniform float grosor; uniform vec3 centro;
void main(){
 tex=uv; dato=vec4(color.r*255.,color.a,color.g,color.b);
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 ancho=color.a>=.5?color.a*2.-1.:color.a/.49;
 // de cerca la linea se afina: su tope depende de los metros que caben a lo alto de la vista
 float cabe=2./projectionMatrix[1][1]; if(projectionMatrix[3][3]<.5) cabe*=-(modelViewMatrix*vec4(transformed,1.)).z;
 transformed+=normalize(objectNormal)*min(grosor*ancho,.0019+.0035*cabe);
 vec4 worldPosition=modelMatrix*vec4(transformed,1.);
 nor=normalize(mat3(modelMatrix)*objectNormal); lugar=worldPosition.xyz-centro;      // medido desde lo que se mira: con numeros chicos las caras planas no salen con puntos

 #include <shadowmap_vertex>
 gl_Position=projectionMatrix*viewMatrix*worldPosition;
}`
  // Cada color trae su fila de sombras: 16 pasos, de la oscuridad a la luz. En lo plano, la cara entera recibe la misma luz.
  // dato: fila, liso o plano, si es una pieza limpia (la cara), que no recibe la sombra de las demas, y si sus sombras son suaves (piel) o en escalones.
  const PINTURA = `varying vec3 nor; varying vec3 lugar; varying vec2 tex; ${entera} vec4 dato;
uniform sampler2D mapa,rampas; uniform vec3 luz; uniform float filas;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
vec3 paso(float k){ return texture2D(rampas,vec2((clamp(k,0.,15.)+.5)/16.,(floor(dato.x+.5)+.5)/filas)).rgb; }
void main(){
 vec3 n=normalize(nor);
 if(dato.y>=.5) n=normalize(cross(dFdx(lugar),dFdy(lugar)));
 float cae=dot(n,luz),v=max(cae*mix(getShadowMask(),1.,step(.5,dato.z)),cae*.62)*16.,e=max(fwidth(v)*1.2,.008),b=clamp(floor(v+.5),0.,16.);
 vec3 t=mix(paso(b-1.),paso(b),clamp((v-b)/e+.5,0.,1.));
 if(dato.w>.5){ float u=max(v-.5,0.),k=floor(u); t=mix(paso(k),paso(k+1.),u-k); }
 gl_FragColor=vec4(texture2D(mapa,tex).rgb*t,1.);
 #include <encodings_fragment>
}`
  const comunes = { vertexColors: true, extensions: { derivatives: true } }
  function pintar(o) {
    const m = o.material, r = m.userData.rampas ?? [], n = Math.max(1, r.length), d = new Float32Array(16 * n * 4).fill(1)
    r.forEach((f, y) => { for (let k = 0; k < 16; k++) for (let c = 0; c < 3; c++) d[(y * 16 + k) * 4 + c] = f[k * 3 + c] })
    const t = new THREE.DataTexture(d, 16, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true
    m.map.anisotropy = Math.min(8, dibujante.capabilities.getMaxAnisotropy())
    const pintura = new THREE.ShaderMaterial({ ...comunes, lights: true, vertexShader: VERTICE, fragmentShader: PINTURA, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), mapa: { value: m.map }, rampas: { value: t }, filas: { value: n }, luz: { value: luz }, grosor: { value: 0 }, centro } })
    const linea = new THREE.ShaderMaterial({ ...comunes, side: THREE.BackSide, vertexShader: VERTICE, uniforms: { grosor: tinta, centro, mapa: { value: m.map }, tinte: { value: m.userData.tinte ?? 0 } }, fragmentShader: `varying vec2 tex; varying float ancho; ${entera} vec4 dato; uniform sampler2D mapa; uniform float tinte;
void main(){ if(ancho<.02) discard;      // donde la linea mide 0 no hay linea (las hojas de dos caras la dejaban ver encima)
 vec3 c=texture2D(mapa,tex).rgb; gl_FragColor=vec4(mix(vec3(.0110,.0044,.0176),c*c*vec3(.13,.07,.07),tinte),1.);
#include <encodings_fragment>
}` })
    return [pintura, linea]
  }
  async function cargar(bytes) {
    const lector = new THREE.GLTFLoader()
    lector.register((p) => { p.textureLoader = new THREE.TextureLoader(); return { name: 'imagenes' } })
    const g = await new Promise((ok, mal) => lector.parse(bytes, '', ok, mal)), contornos = [], partes = {}
    g.scene.traverse((o) => {
      if (!o.isMesh) return
      const [pintura, linea] = pintar(o); o.material = pintura; o.castShadow = o.receiveShadow = true; o.frustumCulled = false
      const l = new THREE.SkinnedMesh(o.geometry, linea); l.bind(o.skeleton, o.bindMatrix); l.frustumCulled = false; contornos.push([o.parent, l]); (partes[o.name] ??= []).push(o, l)
    })
    for (const [padre, l] of contornos) padre.add(l)
    const mezcla = new THREE.AnimationMixer(g.scene), acciones = {}, datos = {}, bocas = [], bucle = Object.fromEntries((g.parser.json.animations ?? []).map((a) => [a.name, a.extras?.bucle !== false]))
    for (const a of g.animations) {
      const c = acciones[a.name] = mezcla.clipAction(a); datos[a.name] = { dur: a.duration, bucle: bucle[a.name], ojos: a.tracks.some((t) => /^parpado/.test(t.name)) }
      if (!bucle[a.name]) { c.setLoop(THREE.LoopOnce); c.clampWhenFinished = a.name !== 'parpadeo' }
      for (const t of a.tracks) if (/^boca_.*[.]position$/.test(t.name)) {      // bocas de recambio: su sitio escondidas y su sitio a la vista
        const h = g.scene.getObjectByName(t.name.slice(0, -9)), v = new THREE.Vector3()
        for (let i = 0; i < t.values.length; i += 3) if (v.fromArray(t.values, i).distanceTo(h.position) > .01 && !bocas.some((x) => x.h === h)) bocas.push({ h, dentro: h.position.clone(), fuera: v.clone() })
      }
    }
    let andar = {}, alza = 12, ropa = {}; g.scene.traverse((o) => { if (o.userData.andar) { andar = o.userData.andar; alza = o.userData.alza ?? 12; ropa = o.userData.ropa ?? {} } })
    const cabeza = g.scene.getObjectByName('cabeza'), cuelgan = (cabeza?.children ?? []).filter((h) => h.children.some((x) => x.isBone) || /^(mechon|trencita)/.test(h.name))
    return { cuerpo: g.scene, mezcla, acciones, datos, andar, alza, cabeza, cuelgan, limpios: [], bocas, actual: null, partes, ropa }
  }
  // Qué partes se ven. viste: sin decir nada, su ropa de origen; 'nada', solo el cuerpo base; una lista, esas prendas; { solo: [...] }, nada más que esas partes.
  function vestir(p, viste) {
    const puestas = viste === 'nada' ? [] : Array.isArray(viste) ? viste : Object.keys(p.ropa), tapa = new Set(puestas.flatMap((id) => [...(p.ropa[id]?.tapa ?? []), ...(p.ropa[id]?.piel ?? [])]))      // la piel que alguien enseña con una prenda («piel_<prenda>») va en lugar de esos trozos del cuerpo base
    for (const [n, l] of Object.entries(p.partes)) { const v = viste?.solo ? viste.solo.includes(n) : n === 'cuerpo' || (n.startsWith('maniqui_') ? !tapa.has(n.slice(8)) : puestas.includes(n) || (n.startsWith('piel_') && puestas.includes(n.slice(5)))); for (const o of l) o.visible = v }
  }
  // cada tanto parpadea, solo si el movimiento de turno no mueve ya los parpados (caminar, correr)
  function parpadear(p, clip, dt) {
    const a = p.acciones.parpadeo; if (!a) return
    if (p.datos[clip]?.ojos) { a.stop(); return }
    p.falta = (p.falta ?? 1.2) - dt
    if (p.falta < 0) { p.falta = 2.2 + Math.random() * 3.5; a.reset().play() }
  }
  // La cámara del juego mira desde arriba: quien está de frente levanta la cara hacia ella (g grados) y el pelo largo sigue colgando.
  const EJE = new THREE.Vector3(1, 0, 0), respecto = (o, raiz) => { const q = new THREE.Quaternion(); for (; o && o !== raiz; o = o.parent) q.premultiply(o.quaternion); return q }
  const baja = (p) => { for (const [o, q] of p.limpios) o.quaternion.copy(q); p.limpios = [] }
  function levanta(p, g) {
    baja(p); if (!p.cabeza || Math.abs(g) < .2) return
    p.limpios = [p.cabeza.parent, p.cabeza, ...p.cuelgan].map((o) => [o, o.quaternion.clone()]); const antes = p.cuelgan.map((o) => respecto(o, p.cuerpo))
    for (const [o, k] of [[p.cabeza.parent, .35], [p.cabeza, .65]]) { const r = respecto(o.parent, p.cuerpo); o.quaternion.premultiply(r.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(EJE, -g * k * Math.PI / 180)).multiply(r)) }
    p.cuelgan.forEach((o, i) => o.quaternion.copy(respecto(o.parent, p.cuerpo).invert().multiply(antes[i])))
  }
  // avanza los movimientos; al pasar de uno a otro, las bocas de recambio no se quedan a medias
  function avanza(p, dt) { baja(p); p.mezcla.update(dt); for (const { h, dentro, fuera } of p.bocas) h.position.copy(h.position.distanceTo(dentro) > h.position.distanceTo(fuera) ? fuera : dentro) }
  // deja a un personaje quieto en el instante t de un movimiento
  function congelar(p, clip, t) { baja(p); for (const n in p.acciones) p.acciones[n].stop(); const a = p.acciones[clip]; if (a) { a.reset().play(); a.paused = true; a.time = t; p.mezcla.update(0) } }
  return { dibujante, escena, luz, tinta, sol, sombra, enfoca, cargar, congelar, parpadear, avanza, levanta, vestir }
}

// Capa opcional de partículas (WebGL). Lee la vista que ya recibió el jugador (plano explorado, fichas visibles y
// golpes de la pelea) y no guarda ni envía nada. Los emisores trabajan en casillas y se escalan con el zoom,
// así las partículas vivas acompañan a la cámara y a las cinemáticas.
const TOP = 1e6;      // por encima de todas las fichas (phaser-characters.js)
const FLOOR = 1.5;    // entre la niebla (1) y las fichas (2 en adelante)
const BUDGET = 130;    // partículas de ambiente por segundo, como mucho
const TAU = Math.PI*2;
const between = (a,b) => a + Math.random()*(b-a);
const deg = rad => rad*180/Math.PI;

// Texturas de un solo color (blanco): el color lo pone cada receta.
const TEXTURES = {
  luz: [32, (g,n) => { const f = g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2); f.addColorStop(0,"#fff"); f.addColorStop(.3,"#fffb"); f.addColorStop(1,"#fff0"); g.fillStyle = f; g.fillRect(0,0,n,n); }],
  pixel: [4, (g,n) => { g.fillStyle = "#fff"; g.fillRect(0,0,n,n); }],
  humo: [48, (g,n) => { for (let i=0;i<14;i++) { const a = i*2.4, d = (i%5)*2.6, x = n/2+Math.cos(a)*d, y = n/2+Math.sin(a)*d, f = g.createRadialGradient(x,y,0,x,y,11); f.addColorStop(0,"#ffffff30"); f.addColorStop(1,"#fff0"); g.fillStyle = f; g.fillRect(0,0,n,n); } }],
  chispa: [24, (g,n) => { const f = g.createLinearGradient(0,0,n,0); f.addColorStop(0,"#fff0"); f.addColorStop(1,"#fff"); g.fillStyle = f; g.fillRect(0,n/2-1,n,2); }],
  anillo: [64, (g,n) => { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(n/2,n/2,n/2-4,0,TAU); g.stroke(); }],
  destello: [32, (g,n) => { g.fillStyle = "#fff"; g.beginPath(); for (let i=0;i<8;i++) { const r = i%2 ? 2.5 : n/2, a = i*Math.PI/4; g.lineTo(n/2+Math.cos(a)*r,n/2+Math.sin(a)*r); } g.fill(); }]
};
// size: tamaño en casillas de principio a fin. Velocidades y gravedad, en casillas por segundo. color: a lo largo de la vida.
const RECIPES = {
  mota:     { tex:"luz", size:[.11,.05], life:[2600,5200], speed:[.02,.12], alpha:[[0,0],[.3,.5],[1,0]], color:[0xfff2c8], max:70 },
  luciernaga:{ tex:"luz", size:[.24,.1], life:[1800,3600], speed:[.06,.3], alpha:[[0,0],[.25,.9],[.5,.35],[.7,.9],[1,0]], color:[0xffd98a,0xffb04a], max:50 },
  ascua:    { tex:"pixel", size:[.09,.03], life:[800,2000], speed:[.3,1], angle:[250,290], gravity:-.35, color:[0xffe08a,0xff8a3d,0x8a2a10], max:60 },
  humo:     { tex:"humo", size:[.45,1.2], life:[1600,2800], speed:[.15,.4], angle:[255,285], alpha:[[0,0],[.2,.3],[1,0]], color:[0x9b9388], blend:"NORMAL", max:40 },
  vapor:    { tex:"humo", size:[.3,.95], life:[1200,2200], speed:[.2,.5], angle:[250,290], alpha:[[0,0],[.2,.32],[1,0]], color:[0xdfeaf0], blend:"NORMAL", max:36 },
  magia:    { tex:"luz", size:[.26,.05], life:[800,1700], speed:[.1,.5], alpha:[[0,0],[.2,.95],[1,0]], color:[0xe6c6ff,0x9a5cff,0x4a2bd0], max:130 },
  espiritu: { tex:"luz", size:[.3,.08], life:[900,1700], speed:[.05,.25], alpha:[[0,0],[.2,.7],[1,0]], color:[0xd8f6ff,0x6ecbff], max:50 },
  portal:   { tex:"luz", size:[.2,.05], life:[900,1500], speed:[0,0], alpha:[[0,0],[.3,.9],[1,.2]], color:[0xc9a8ff,0x7a48ff], pull:true, max:60 },
  salida:   { tex:"pixel", size:[.06,.03], life:[1100,2000], speed:[.2,.45], angle:[262,278], alpha:[[0,0],[.2,.8],[1,0]], color:[0x8df59b], max:40 },
  onda:     { tex:"anillo", size:[.06,.6], flat:true, life:[900,1500], speed:[0,0], alpha:[[0,.55],[1,0]], color:[0xcfeefa], floor:true, max:36 },
  polvo:    { tex:"humo", size:[.14,.42], life:[320,620], speed:[.1,.4], angle:[200,340], alpha:[[0,.4],[1,0]], color:[0xc9b98f], blend:"NORMAL", floor:true, max:60 },
  gota:     { tex:"pixel", size:[.05,.02], life:[260,520], speed:[.7,1.5], angle:[235,305], gravity:4.5, color:[0xdff5fb], max:60 },
  chispazo: { tex:"chispa", size:[.42,.1], life:[160,380], speed:[2.2,5.6], gravity:3, turn:true, color:[0xffffff,0xffd27a,0xff6a3d], max:160 },
  esquirla: { tex:"pixel", size:[.09,.03], life:[320,760], speed:[1.2,3.8], gravity:7, color:[0xffb3a6,0xc8433a], blend:"NORMAL", max:140 },
  golpe:    { tex:"anillo", size:[.15,1.7], life:[240,330], speed:[0,0], alpha:[[0,.9],[1,0]], color:[0xffe4a8], max:12 },
  fogonazo: { tex:"luz", size:[1.9,.4], life:[110,170], speed:[0,0], alpha:[[0,.85],[1,0]], color:[0xfff3d0], max:12 },
  cura:     { tex:"destello", size:[.24,.05], life:[700,1300], speed:[.35,.95], angle:[255,285], alpha:[[0,0],[.2,1],[1,0]], color:[0xd5ffe2,0x6fffa0], max:70 },
  estrella: { tex:"destello", size:[.3,.04], life:[500,1200], speed:[.6,2.4], gravity:1.2, color:[0xffffff,0xffe08a,0xffa83d], max:120 }
};
// Qué sueltan las piezas del nivel: receta, partículas por segundo y altura dentro de la casilla.
const SOURCES = {
  props: { L:[["mota",.5,.5]], 9:[["luciernaga",.7,.3]], g:[["luciernaga",.45,.3]], y:[["ascua",11,.45],["humo",1.2,.1]], a:[["magia",8,.5]], q:[["magia",1.2,.25]],
    6:[["portal",16,.5]], J:[["portal",3,.5]], e:[["espiritu",4,.5]], W:[["onda",.35,.6]], U:[["vapor",.5,.4]], F:[["mota",2,.3]], M:[["mota",.2,.4]], T:[["polvo",.06,.7]], X:[["espiritu",.5,.4]] },
  tiles: { e:[["salida",1.6,.8]], h:[["onda",.12,.5]], p:[["onda",.1,.5]], i:[["onda",.05,.5]], n:[["luciernaga",.035,.5]], m:[["vapor",.015,.6]] }
};
const WET = "hpi";

export class ParticleLayer {
  constructor(scene, random = Math.random) {
    this.scene = scene; this.random = random;
    this.emitters = new Map(); this.sources = []; this.trails = []; this.steps = new Map(); this.keys = [];
    for (const [name,[n,paint]] of Object.entries(TEXTURES)) {
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = n;
      paint(canvas.getContext("2d"), n);
      scene.textures.addCanvas("fx/"+name, canvas); this.keys.push("fx/"+name);
    }
    for (const [name,r] of Object.entries(RECIPES)) this.emitters.set(name, this.make(r));
  }

  make(r) {
    const px = TEXTURES[r.tex][0], [a,b] = r.size, scale = { start:a/px, end:b/px };
    const config = {
      emitting:false, maxAliveParticles:r.max, blendMode:r.blend || "ADD",
      lifespan:{ min:r.life[0], max:r.life[1] }, speed:{ min:r.speed[0], max:r.speed[1] }, gravityY:r.gravity || 0,
      color:r.color.length > 1 ? r.color : [r.color[0],r.color[0]],
      alpha:r.alpha ? { onEmit:() => r.alpha[0][1], onUpdate:(p,k,t) => curve(r.alpha,t) } : { start:1, end:0 }
    };
    if (r.angle) config.angle = { min:r.angle[0], max:r.angle[1] };
    if (r.turn) { config.angle = { onEmit:() => this.aim ? this.aim.at+between(-this.aim.wide,this.aim.wide) : between(0,360) }; config.rotate = { onEmit:p => deg(Math.atan2(p.velocityY,p.velocityX)), onUpdate:p => deg(Math.atan2(p.velocityY,p.velocityX)) }; }
    if (r.flat) { config.scaleX = scale; config.scaleY = { start:scale.start*.42, end:scale.end*.42 }; } else config.scale = scale;
    // Las que caen a un centro viajan en espiral hasta él.
    if (r.pull) { config.moveToX = { onEmit:() => this.pull.x }; config.moveToY = { onEmit:() => this.pull.y }; }
    return this.scene.add.particles(0,0,"fx/"+r.tex,config).setDepth(r.floor ? FLOOR : TOP);
  }

  emit(name, x, y, count = 1) { this.emitters.get(name).emitParticleAt(x,y,count); }
  burst(name, x, y, count, spread = .12) { for (let i=0;i<count;i++) this.emit(name, x+between(-spread,spread), y+between(-spread,spread)); }

  // Piezas visibles y ya exploradas que sueltan algo. Se rehace al moverse la cámara o cambiar el plano.
  scan(m, s) {
    const d = m.data, x0 = Math.max(0,Math.floor(m.cam.x/s)), y0 = Math.max(0,Math.floor(m.cam.y/s));
    const x1 = Math.min(d.cols-1,Math.ceil((m.cam.x+m.w)/s)), y1 = Math.min(d.rows-1,Math.ceil((m.cam.y+m.h)/s));
    const key = [d.place,d.shape,x0,y0,x1,y1].join("/");
    if (key === this.seen) return;
    this.seen = key; this.sources = []; this.floor = []; this.total = 0;
    for (let y=y0;y<=y1;y++) for (let x=x0;x<=x1;x++) {
      if (!m.open(x,y)) continue;
      const tile = m.chr("tiles",x,y);
      if (m.walkable(x,y)) this.floor.push([x,y]);
      for (const [name,rate,h] of [...(SOURCES.props[m.chr("props",x,y)]||[]),...(SOURCES.tiles[tile]||[])]) { this.sources.push({ name,rate,x:x+.5,y:y+h }); this.total += rate; }
    }
  }

  render(m, now, delta) {
    const s = m.cell, dt = Math.min(.1,delta/1000);
    if (this.place !== m.data.place) { this.place = m.data.place; this.clear(); }
    for (const e of this.emitters.values()) e.setScale(s);
    this.scan(m,s);
    const share = Math.min(1,BUDGET/(this.total||1));
    for (const o of this.sources) if (this.random() < o.rate*share*dt) this.ambient(o);
    // Polvo suelto en el aire de las zonas exploradas.
    if (this.floor.length && this.random() < dt*Math.min(9,this.floor.length*.12)) { const [x,y] = this.floor[Math.floor(this.random()*this.floor.length)]; this.emit("mota",x+Math.random(),y+Math.random()); }
    this.walks(m,now);
    this.trails = this.trails.filter(t => {
      const k = (now-t.t0)/t.ms; if (k < 0) return true; if (k >= 1) return false;
      const q = k<.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2; // la misma curva y el mismo arco que el proyectil de battle.js
      this.burst("magia", t.a.x+(t.b.x-t.a.x)*q, t.a.y+(t.b.y-t.a.y)*q-Math.sin(Math.PI*k)*.35, 2, .06); return true;
    });
  }

  ambient({ name,x,y }) {
    if (RECIPES[name].pull) { const a = Math.random()*TAU, d = between(.35,.8); this.pull = { x,y }; this.emit(name, x+Math.cos(a)*d, y+Math.sin(a)*d*.7); }
    else this.emit(name, x+between(-.35,.35), y+between(-.12,.12));
  }

  // Polvo o salpicaduras bajo quien camina.
  walks(m, now) {
    for (const t of m.data.tokens) {
      const p = m.pos[t.id];
      if (p?.celebra != null && now-p.celebra<700 && p.chispas!==p.subida && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        this.burst("chispazo", t.x+.5, t.y+.5, 15);
        p.chispas=p.subida;
      }
      if (!p?.at || now-p.at > (p.dur||350) || now-(this.steps.get(t.id)||0) < 95) continue;
      const q = m.at(p,now), x = q.x+.5, y = q.y+.92, wet = WET.includes(m.chr("tiles",t.x,t.y));
      this.steps.set(t.id,now);
      if (wet) { this.burst("gota",x,y,2,.14); this.emit("onda",x,y); } else this.emit("polvo",x+between(-.12,.12),y);
    }
    if (this.steps.size > 120) this.steps.clear();
  }

  // Un suceso de la pelea (public/battle.js). from y to son casillas, o null si no se ven.
  hit(e, from, to, ms, now) {
    const at = t => t && { x:t.x+.5, y:t.y+.5 }, a = at(from), b = at(to);
    if (e.type === "attack" && e.magic && a) {
      this.burst("magia",a.x,a.y,14,.3);
      if (b) this.trails.push({ a,b,ms,t0:now });
    } else if (e.type === "hit" && b) {
      this.aim = a && a !== b && (a.x !== b.x || a.y !== b.y) ? { at:deg(Math.atan2(b.y-a.y,b.x-a.x)), wide:e.crit?75:42 } : null;
      this.burst("chispazo",b.x,b.y,e.crit?34:14,.08); this.aim = null;
      this.burst("esquirla",b.x,b.y,e.crit?18:7); this.emit("fogonazo",b.x,b.y);
      if (e.crit) { this.emit("golpe",b.x,b.y); this.burst("estrella",b.x,b.y,16); }
    } else if (e.type === "heal" && b) this.burst("cura",b.x,b.y+.25,16,.34);
    else if (e.type === "dodge" && b) this.burst("polvo",b.x,b.y+.4,7,.25);
    else if (e.type === "fall" && b) { this.burst("polvo",b.x,b.y+.4,12,.36); this.burst("espiritu",b.x,b.y,10,.25); }
    else if (["cast","summon"].includes(e.type) && (b||a)) { const p = b||a; this.burst("magia",p.x,p.y,e.type==="summon"?34:18,.38); this.emit("golpe",p.x,p.y); }
    else if (e.type === "rescue" && b) this.burst("estrella",b.x,b.y,22);
    else if (e.type === "flee" && a) this.burst("polvo",a.x,a.y+.4,8,.25);
  }

  // Acompaña a una cinemática desde la ficha del jugador (public/cine.js).
  cine(kind) {
    const m = this.surface, me = m?.data?.tokens.find(t => t.mine);
    if (!me) return;
    const x = me.x+.5, y = me.y+.5;
    if (kind === "nivel") this.burst("mota",x,y,40,3.2);
    else if (["victoria","revelacion"].includes(kind)) { this.burst("estrella",x,y,46,.3); this.burst("luciernaga",x,y,24,1.8); }
    else if (kind === "temblor") this.burst("polvo",x,y,46,3);
    else if (kind === "anomalia") this.burst("magia",x,y,90,2.4);
    else if (kind === "caida") this.burst("portal",x,y,60,1.6);
    else if (kind === "jefe") this.burst("ascua",x,y,40,3);
  }

  clear() { this.trails = []; this.steps.clear(); this.seen = null; for (const e of this.emitters.values()) e.killAll(); }
  destroy() {
    for (const e of this.emitters.values()) e.destroy();
    for (const key of this.keys) this.scene.textures.remove(key);
    this.emitters.clear(); this.sources = []; this.trails = [];
  }
}
// Valor de una curva [[t, v], …] en el instante t (de 0 a 1).
export function curve(points, t) {
  for (let i=1;i<points.length;i++) if (t <= points[i][0]) { const [a,u] = points[i-1], [b,v] = points[i]; return u+(v-u)*((t-a)/((b-a)||1)); }
  return points.at(-1)[1];
}

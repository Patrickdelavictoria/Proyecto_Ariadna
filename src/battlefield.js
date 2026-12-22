// La pelea ocurre sobre el propio mapa del nivel: este módulo pone las distancias, la línea de visión y los pasos.
// Cada luchador tiene una sola posición, la de su ficha en el mapa (por plaza si es jugador, por «token» si no).
import crypto from "node:crypto";
import { propAt, walkable } from "./tiles.js";
import { cabe, separacion, explorar, dist, freeCell, huella, inside, lineOfSight, occupied, reveal, revealed, separar, tokenId, verPelea } from "./maps.js";
import { slugDe } from "./invocaciones.js";

export const FAR = 6;         // alcance de lo que no es cuerpo a cuerpo
const SUMMON = 2;             // a cuántas casillas de quien invoca aparece lo invocado
const AI_STEPS = 12;          // hasta dónde busca posición un enemigo (aunque tenga más PM)
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Casillas a las que llega una habilidad. «alcance» manda; si no, «vanguardia» es cuerpo a cuerpo y lo demás, a distancia.
export function rangeOfAbility(a) {
  if (a.lado === "yo" || a.tipo === "consumo") return 0;
  if (Number.isInteger(a.alcance) && a.alcance > 0) return a.alcance;
  return !a.alcanza || a.alcanza === "vanguardia" ? 1 : FAR;
}

export function battlefield(m, S) {
  const F = { m, dirty: false };
  const byId = (fid) => S.fighters.find((x) => x.fid === fid);
  const tokenOf = F.tokenOf = (x) => (x ? m.tokens.find((t) => (x.seat ? t.kind === "player" && t.seat === x.seat : t.id === x.token)) : null) || null;
  const up = (t) => { const x = S.fighters.find((y) => (y.seat ? t.kind === "player" && t.seat === y.seat : y.token === t.id)); return x && { x, standing: !x.e.dead && !x.fled }; };
  // Un caído no ocupa casilla mientras dura la pelea: se le puede pisar y quedarse encima (Patrick, 18/12/2026).
  const caido = F.caido = (t) => { const w = up(t); return !!w && !w.standing; };
  // Si alguien se levanta debajo de otra ficha, se aparta él a la casilla libre más cercana; quien ya estaba en pie se queda.
  const enPie = new Set(m.tokens.filter((t) => !caido(t)).map((t) => t.id));
  F.acomoda = () => {
    const mias = new Set(S.fighters.map((x) => tokenOf(x)?.id).filter(Boolean));
    if (separar(m, mias, caido, (t) => enPie.has(t.id))) F.dirty = true;
  };

  // Puntos más cercanos de los dos cuerpos. Si sus proyecciones se
  // solapan en un eje, la línea de ataque es recta en el otro.
  function bordes(a,b) {
    const p={}, q={};
    for(const k of ["x","y"]){
      const ra=huella(a), rb=huella(b), signo=Math.sign(b[k]-a[k]);
      if(Math.abs(a[k]-b[k])<=ra+rb) p[k]=q[k]=Math.max(a[k]-ra,b[k]-rb);
      else { p[k]=a[k]+signo*ra; q[k]=b[k]-signo*rb; }
    }
    return [p,q];
  }
  F.sees = (a,b,r) => {
    if (separacion(a,b)>r) return false;
    const [p,q]=a.radio||b.radio ? bordes(a,b) : [a,b];
    return lineOfSight(m,p.x,p.y,q.x,q.y);
  };
  F.reaches = (x, y, r, from = tokenOf(x)) => {
    if (x === y) return true;
    const t = tokenOf(y);
    return !!from && !!t && F.sees(from, t, r);
  };

  // ¿Están «a» y «b» en la misma de las ocho direcciones desde «x»?
  F.aligned = (x, a, b) => {
    const o = tokenOf(x), p = tokenOf(a), q = tokenOf(b);
    if (!o || !p || !q) return false;
    const dir = (t) => { const dx = t.x - o.x, dy = t.y - o.y; return !dx || !dy || Math.abs(dx) === Math.abs(dy) ? Math.sign(dx) + "," + Math.sign(dy) : null; };
    return dir(p) !== null && dir(p) === dir(q);
  };

  F.gapTo = (x, c) => { const t = tokenOf(x); return t ? Math.max(0,dist(t,c)-huella(t)) : Infinity; };
  F.gap = (x, y) => { const o=tokenOf(x), t=tokenOf(y); return o && t ? separacion(o,t) : Infinity; };
  // Formas de área, siempre desde «x» y apuntando a «a»: franja de ancho 2·half+1, cono de 90°, cruz y cuadro de 2 × 2.
  const aim = (x, a, b) => {
    const o = tokenOf(x), p = tokenOf(a), q = tokenOf(b);
    if (!o || !p || !q) return null;
    const ux = p.x - o.x, uy = p.y - o.y, n = Math.hypot(ux, uy) || 1, dx = q.x - o.x, dy = q.y - o.y;
    return { along: (dx * ux + dy * uy) / n, side: Math.abs(dx * uy - dy * ux) / n };
  };
  F.band = (x, a, b, half) => { const v = aim(x, a, b); return !!v && v.along > 0 && v.side <= half + 0.5; };
  F.cone = (x, a, b) => { const v = aim(x, a, b); return !!v && v.along > 0 && v.side <= v.along + 1e-6; };
  F.cross = (x, b) => { const o = tokenOf(x), q = tokenOf(b); return !!o && !!q && (o.x === q.x || o.y === q.y); };
  F.square = (a, b) => { const p = tokenOf(a), q = tokenOf(b); return !!p && !!q && [0, 1].includes(q.x - p.x) && [0, 1].includes(q.y - p.y); };
  // Empuja a «y» alejándolo de «x» hasta n casillas; se detiene ante paredes y otras fichas. Devuelve cuántas se movió.
  F.push = (x, y, n) => {
    const o = tokenOf(x), t = tokenOf(y);
    if (!o || !t) return 0;
    const dx = Math.sign(t.x - o.x), dy = Math.sign(t.y - o.y);
    let k = 0, c = { x: t.x, y: t.y };
    while (k < n && (dx || dy)) {
      const d = { x: c.x + dx, y: c.y + dy };
      if (t.radio ? !cabe(m,d.x,d.y,t.radio,t.id,caido) : !inside(m, d.x, d.y) || !walkable(m, d.x, d.y) || propAt(m, d.x, d.y).hole || occupied(m, d.x, d.y, t.id, caido)) break;
      c = d; k++;
    }
    if (k) F.put(y, c);
    return k;
  };
  // Casilla junto a «y» a la que «x» llega corriendo en línea recta, o null.
  F.charge = (x, y, budget) => {
    const o = tokenOf(x), t = tokenOf(y);
    if (!o || !t) return null;
    const [p,q]=bordes(o,t), n = separacion(o, t), dx = q.x - p.x, dy = q.y - p.y;
    if (dx && dy && Math.abs(dx) !== Math.abs(dy) || n - 1 > budget || !F.sees(o, t, n)) return null;
    if (n === 1) return { x: o.x, y: o.y, n: 0 };
    const c = F.walk(x, n - 1).get((o.y + (n-1)*Math.sign(dy)) * m.cols + o.x + (n-1)*Math.sign(dx));
    return c?.stop && c.n === n - 1 ? c : null;
  };

  // Casillas a las que puede ir con esos PM: Map índice → {x, y, n, prev}. Se pasa junto a aliados, pero no se acaba encima de nadie de pie. Los caídos no cuentan.
  // «hasta»: corta la búsqueda en la primera casilla de parada que lo cumpla (la más cercana, por orden de recorrido).
  F.walk = (x, budget, { explored = !!x.seat, hasta = null } = {}) => {
    const t = tokenOf(x), out = new Map();
    if (!t) return out;
    const key = (cx, cy) => cy * m.cols + cx, start = { x: t.x, y: t.y, radio:t.radio, n: 0, prev: null, stop: true };
    const pass = new Map(), paredes=new Map();
    const solid = (cx,cy) => {
      if(!inside(m,cx,cy)) return true;
      if(!t.radio) return !walkable(m,cx,cy);
      const k=key(cx,cy);
      if(!paredes.has(k)) paredes.set(k,!cabe(m,cx,cy,t.radio,t.id,caido));
      return paredes.get(k);
    };
    for (const o of m.tokens) if (o !== t && !caido(o)) {
      const w = up(o);
      const r = huella(o);
      for (let j=-r;j<=r;j++) for (let i=-r;i<=r;i++)
        pass.set(key(o.x+i, o.y+j), !!w && (!w.standing || w.x.side === x.side));
    }
    out.set(key(t.x, t.y), start);
    if (hasta && hasta(start)) return out;
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      if (c.n >= budget) continue;
      for (const [ax, ay] of AROUND) {
        const cx = c.x + ax, cy = c.y + ay, k = key(cx, cy);
        if (solid(cx, cy) || out.has(k) || pass.get(k) === false || (explored && !revealed(m, cx, cy))) continue;
        if (ax && ay && (solid(c.x + ax, c.y) || solid(c.x, c.y + ay))) continue;
        const cell = { x: cx, y: cy, radio:t.radio, n: c.n + 1, prev: c, stop: !pass.has(k) && !propAt(m, cx, cy).hole };
        out.set(k, cell);
        if (hasta && cell.stop && hasta(cell)) return out;
        queue.push(cell);
      }
    }
    return out;
  };
  F.cells = (x, budget) => [...F.walk(x, budget).values()].filter((c) => c.stop && c.n);

  F.put = (x, c) => {
    const t = tokenOf(x);
    if (!t) return;
    t.x = c.x;
    t.y = c.y;
    if (x.seat) { if (m.vision) { explorar(m, t.x, t.y); verPelea(m, t); } }
    else { t.hidden = false; reveal(m, t.x, t.y, 1); } // en pelea nadie actúa sin que se le vea
    F.dirty = true;
  };
  // Al empezar, cada jugador ve todo lo que rodea la pelea.
  F.abrir = () => { if (m.vision) for (const x of S.fighters) { const t = x.seat && tokenOf(x); if (t) { verPelea(m, t); F.dirty = true; } } };
  // Camina gastando PM; devuelve lo que costó, o null si no llega.
  F.step = (x, to, budget) => {
    const c = F.walk(x, budget).get(to.y * m.cols + to.x);
    if (!c?.stop || !c.n || c.x !== to.x || c.y !== to.y) return null;
    F.put(x, c);
    return c.n;
  };

  // Para cada alcance pedido, la casilla más barata desde la que «x» llega a cada objetivo (contando la actual).
  F.posts = (x, targets, r, budget, blind = false) => {
    const found = new Map(), cells = [...F.walk(x, Math.min(budget, AI_STEPS)).values()].filter((c) => c.stop);
    for (const y of targets) {
      if (y === x) { found.set(y.fid, cells[0]); continue; }
      const t = tokenOf(y), c = t && cells.find((p) => (blind ? separacion(p, t) <= r : F.sees(p, t, r)));
      if (c) found.set(y.fid, c);
    }
    return found;
  };
  // Si no llega a nadie: la casilla alcanzable que más lo acerca a un objetivo, rodeando paredes.
  F.towards = (x, targets, budget) => {
    const goals = targets.map(tokenOf).filter(Boolean);
    if (!goals.length) return null;
    // Sin límite de PM, pero se deja de buscar al dar con la primera casilla junto a un objetivo: en mapas de
    // 300 × 300 recorrerlo entero costaba decenas de milisegundos por enemigo y por turno.
    const all = F.walk(x, Infinity, { hasta: (p) => goals.some((t) => F.sees(p, t, 1)) });
    if (!all.size) return null;
    const free = [...all.values()].filter((c) => c.stop);
    let c = free.find((p) => goals.some((t) => F.sees(p, t, 1)));
    if (!c) { // rodeado o sin paso: lo más cerca que se pueda en línea recta
      const gap = (p) => Math.min(...goals.map((t) => separacion(p, t)));
      c = free.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    }
    while (c && (c.n > budget || !c.stop)) c = c.prev;
    return c?.n ? c : null;
  };

  // Casillas libres alrededor de «anchor», llegando a pie (sin atravesar paredes).
  const ring = (side, anchor, min, max) => {
    if (anchor[0]?.radio) {
      const o=anchor[0], r=huella(o)+max, free=[];
      for(let y=o.y-r;y<=o.y+r;y++) for(let x=o.x-r;x<=o.x+r;x++) {
        const n=separacion(o,{x,y});
        if(n>=min && n<=max && cabe(m,x,y,0,undefined,caido) && F.sees(o,{x,y},max)) free.push({x,y,n});
      }
      return free;
    }
    const probe = { fid: "", side, token: anchor[0]?.id };
    return [...F.walk(probe, max + 2, { explored: false }).values()].filter((c) => c.stop && c.n >= min && c.n <= max && !occupied(m, c.x, c.y, undefined, caido) && anchor.every((t) => dist(t, c) >= min));
  };
  // Dónde puede colocar «x» lo que invoca. Un jugador solo elige entre lo que ya exploró.
  F.spots = (x) => { const t = tokenOf(x); return t ? ring(x.side, [t], 1, SUMMON).filter((c) => !x.seat || revealed(m, c.x, c.y)) : []; };

  // Fichas nuevas: enemigos que entran por el formulario (a unas casillas del grupo) e invocaciones (junto a quien invoca, o en la casilla «at»).
  F.enter = (x, near, { min = 1, max = SUMMON, summon = false, at = null } = {}) => {
    const anchor = near.filter(Boolean), free = at || x.radio ? [] : ring(x.side, anchor, min, max);
    const radio = x.radio || 0;
    let large;
    if (radio) {
      // Buscar por distancia al borde. Nunca reducir la huella para forzar una aparición.
      const o = at || anchor[0] || {x:0,y:0};
      for (let r=0; !large && r<Math.max(m.cols,m.rows); r++) {
        for (let y=o.y-r; !large && y<=o.y+r; y++) for(let i=o.x-r;i<=o.x+r;i+= Math.abs(y-o.y)===r ? 1 : 2*r) {
          if (anchor.every(t=>separacion(t,{x:i,y,radio})>=min) && cabe(m,i,y,radio,undefined,caido)) { large={x:i,y}; break; }
        }
      }
      const lado = String(2*radio+1).replace(".",",");
      if (!large) throw Object.assign(Error("No hay espacio para " + x.e.name + " (" + lado + " × " + lado + ")."), {status:400});
    }
    const c = large || at || (free.length ? free[crypto.randomInt(free.length)] : freeCell(m, anchor[0]));
    x.token = tokenId();
    m.tokens.push({ id: x.token, radio, kind: x.side === "A" ? "ally" : "enemy", creature: x.creature, name: x.e.name, img: x.e.img || "", x: c.x, y: c.y, ...(summon ? { summon: true, inv: slugDe(x.e.tipoInv) || undefined } : { made: true }) });
    reveal(m, c.x, c.y, 1);
    F.dirty = true;
  };
  F.byId = byId;
  return F;
}

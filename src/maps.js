// Mapas de exploración: una cuadrícula sobre la imagen de cada nivel del mundo.
// Cada jugador mueve su ficha; el DM mueve todo, coloca enemigos y objetos, y revela la niebla.
// La niebla se filtra en el servidor: un jugador nunca recibe fichas que estén en zonas ocultas.
import crypto from "node:crypto";

export const MOVE = 6;      // casillas por movimiento de un jugador
export const VISION = 2;    // radio que se revela alrededor de los jugadores (si la visión automática está activa)
const MAX_TOKENS = 80;
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const id = () => crypto.randomBytes(5).toString("hex");
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

async function load(sql, place) {
  const row = await sql("SELECT * FROM maps WHERE place=?", place).first();
  if (row) return { ...row, tokens: JSON.parse(row.tokens), fresh: false };
  const cols = 24, rows = 14;
  return { place, cols, rows, fog: "0".repeat(cols * rows), tokens: [], locked: 0, vision: 1, rev: 0, fresh: true };
}

export async function saveMap(sql, m) {
  return save(sql, m);
}
async function save(sql, m) {
  const now = Date.now();
  if (m.fresh) {
    const r = await sql("INSERT OR IGNORE INTO maps(place,cols,rows,fog,tokens,locked,vision,rev,updated) VALUES(?,?,?,?,?,?,?,1,?)", m.place, m.cols, m.rows, m.fog, JSON.stringify(m.tokens), m.locked, m.vision, now).run();
    if (!r.meta.changes) fail("El mapa cambió. Vuelve a intentarlo.", 409);
    return;
  }
  const r = await sql("UPDATE maps SET cols=?,rows=?,fog=?,tokens=?,locked=?,vision=?,rev=rev+1,updated=? WHERE place=? AND rev=?", m.cols, m.rows, m.fog, JSON.stringify(m.tokens), m.locked, m.vision, now, m.place, m.rev).run();
  if (!r.meta.changes) fail("El mapa cambió. Vuelve a intentarlo.", 409);
}

const inside = (m, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.cols && y < m.rows;
const revealed = (m, x, y) => m.fog[y * m.cols + x] === "1";
function reveal(m, cx, cy, r) {
  const f = m.fog.split("");
  for (let y = Math.max(0, cy - r); y <= Math.min(m.rows - 1, cy + r); y++)
    for (let x = Math.max(0, cx - r); x <= Math.min(m.cols - 1, cx + r); x++) f[y * m.cols + x] = "1";
  m.fog = f.join("");
}
const occupied = (m, x, y, except) => m.tokens.some((t) => t.id !== except && t.x === x && t.y === y);
function freeCell(m, near = { x: 1, y: 1 }) {
  for (let r = 0; r < Math.max(m.cols, m.rows); r++)
    for (let y = near.y - r; y <= near.y + r; y++)
      for (let x = near.x - r; x <= near.x + r; x++) if (inside(m, x, y) && !occupied(m, x, y)) return { x, y };
  fail("El mapa está lleno.");
}

// Las fichas de jugador siguen a las fichas de personaje: quien está en este nivel aparece; quien se fue, desaparece.
async function syncPlayers(sql, m) {
  const rows = (await sql("SELECT player, sheet FROM character_events e WHERE rev=(SELECT max(rev) FROM character_events WHERE player=e.player) AND json_extract(sheet,'$.place')=?", m.place).all()).results;
  const here = new Map(rows.map((r) => [r.player, JSON.parse(r.sheet)]));
  let changed = false;
  const before = m.tokens.length;
  m.tokens = m.tokens.filter((t) => t.kind !== "player" || here.has(t.seat));
  if (m.tokens.length !== before) changed = true;
  const anchor = m.tokens.find((t) => t.kind === "player") || { x: 1, y: Math.floor(m.rows / 2) };
  for (const [seat, s] of here) {
    let t = m.tokens.find((x) => x.kind === "player" && x.seat === seat);
    const name = s.name || "Explorador " + String(seat).padStart(2, "0"), img = s.img || "";
    if (!t) {
      t = { id: id(), kind: "player", seat, name, img, ...freeCell(m, anchor) };
      m.tokens.push(t);
      if (m.vision) reveal(m, t.x, t.y, VISION);
      changed = true;
    } else if (t.name !== name || t.img !== img) {
      Object.assign(t, { name, img });
      changed = true;
    }
  }
  return changed;
}

export async function readMap(sql, place) {
  if (!Number.isSafeInteger(place) || !(await sql("SELECT 1 FROM places WHERE id=?", place).first())) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const m = await load(sql, place);
    if (!(await syncPlayers(sql, m)) && !m.fresh) return m;
    try {
      await save(sql, m);
      return await load(sql, place);
    } catch (error) {
      if (error.status !== 409) throw error;
    }
  }
  return load(sql, place);
}

// Lo que recibe cada quien. Jugadores: solo fichas visibles en zonas reveladas; de los enemigos, nombre e imagen.
export function mapView(m, { dm, seat, types }) {
  const tokens = m.tokens
    .filter((t) => dm || (!t.hidden && revealed(m, t.x, t.y)) || t.seat === seat)
    .map((t) => ({ id: t.id, kind: t.kind, seat: t.seat ?? null, name: t.name, img: t.img || "", x: t.x, y: t.y, hidden: dm ? !!t.hidden : undefined, creature: dm ? t.creature ?? null : undefined, mine: t.seat === seat, container: t.container && types?.has(t.container) ? { key: t.container, opened: !!t.opened, brokenUntil: t.brokenUntil || null } : null }));
  return { place: m.place, cols: m.cols, rows: m.rows, fog: m.fog, tokens, locked: !!m.locked, vision: !!m.vision, rev: m.rev, move: MOVE };
}

export async function mapAction(sql, { seat, dm, b, lore, types }) {
  const m = await readMap(sql, b.place);
  if (!m) fail("Ese nivel no existe.", 404);
  if (!dm) {
    const me = await sql("SELECT json_extract(sheet,'$.place') place FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", seat).first();
    if (me?.place !== m.place) fail("No estás en ese nivel.", 403);
  }
  const token = (tid) => m.tokens.find((t) => t.id === tid) || fail("Esa ficha ya no está en el mapa.", 404);
  switch (b.op) {
    case "move": {
      const t = token(b.token);
      if (!inside(m, b.x, b.y)) fail("Esa casilla está fuera del mapa.");
      if (occupied(m, b.x, b.y, t.id)) fail("Esa casilla está ocupada.");
      if (!dm) {
        if (t.seat !== seat) fail("Solo puedes mover tu propia ficha.", 403);
        if (m.locked) fail("El DM bloqueó el mapa por ahora.");
        if (await sql("SELECT 1 FROM fights f, json_each(f.state,'$.seats') s WHERE f.status IN ('combat','loot') AND s.value=?", seat).first()) fail("No puedes moverte durante una pelea.");
        if (!revealed(m, b.x, b.y)) fail("No puedes entrar a una zona sin explorar.");
        if (dist(t, b) > MOVE) fail("Solo puedes avanzar " + MOVE + " casillas por movimiento.");
      }
      t.x = b.x;
      t.y = b.y;
      if (t.kind === "player" && m.vision) reveal(m, t.x, t.y, VISION);
      break;
    }
    case "fog": {
      if (!dm) fail("Solo el DM controla la niebla.", 403);
      if (b.all) m.fog = (b.reveal ? "1" : "0").repeat(m.cols * m.rows);
      else {
        if (!Array.isArray(b.cells) || b.cells.length > m.cols * m.rows || !b.cells.every((i) => Number.isInteger(i) && i >= 0 && i < m.cols * m.rows)) fail("Casillas inválidas.");
        const f = m.fog.split("");
        for (const i of b.cells) f[i] = b.reveal ? "1" : "0";
        m.fog = f.join("");
      }
      break;
    }
    case "add": {
      if (!dm) fail("Solo el DM coloca fichas.", 403);
      if (m.tokens.length >= MAX_TOKENS) fail("Hay demasiadas fichas en el mapa.");
      if (!inside(m, b.x, b.y) || occupied(m, b.x, b.y)) fail("Elige una casilla libre.");
      if (b.tokenKind === "enemy") {
        const cr = lore.creatures.get(b.creature) || fail("Esa criatura no está en el bestiario.");
        const n = m.tokens.filter((t) => t.creature === cr.id).length;
        m.tokens.push({ id: id(), kind: "enemy", creature: cr.id, name: cr.nombre + (n ? " " + (n + 1) : ""), img: cr.img || "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else if (b.tokenKind === "container") {
        const type = types?.get(b.container) || fail("Ese contenedor no existe.");
        m.tokens.push({ id: id(), kind: "object", container: type.key, name: type.name, img: "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else if (b.tokenKind === "object") {
        const name = String(b.name || "").trim().slice(0, 40) || fail("Ponle nombre al objeto.");
        m.tokens.push({ id: id(), kind: "object", name, img: "", x: b.x, y: b.y, hidden: !!b.hidden });
      } else fail("Tipo de ficha inválido.");
      break;
    }
    case "remove": {
      if (!dm) fail("Solo el DM retira fichas.", 403);
      const t = token(b.token);
      if (t.kind === "player") fail("Las fichas de jugador se quitan moviendo al jugador a otro nivel.");
      m.tokens = m.tokens.filter((x) => x !== t);
      break;
    }
    case "hide": {
      if (!dm) fail("Solo el DM oculta fichas.", 403);
      const t = token(b.token);
      if (t.kind === "player") fail("Los jugadores no se ocultan.");
      t.hidden = !!b.hidden;
      break;
    }
    case "settings": {
      if (!dm) fail("Solo el DM configura el mapa.", 403);
      if (b.locked !== undefined) m.locked = b.locked ? 1 : 0;
      if (b.vision !== undefined) m.vision = b.vision ? 1 : 0;
      if (b.cols !== undefined || b.rows !== undefined) {
        const cols = b.cols ?? m.cols, rows = b.rows ?? m.rows;
        if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 6 || rows < 4 || cols > 60 || rows > 40) fail("La cuadrícula va de 6×4 a 60×40.");
        const f = [];
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) f.push(x < m.cols && y < m.rows ? m.fog[y * m.cols + x] : "0");
        m.fog = f.join("");
        m.cols = cols;
        m.rows = rows;
        for (const t of m.tokens) if (!inside(m, t.x, t.y)) Object.assign(t, freeCell(m, { x: Math.min(t.x, cols - 1), y: Math.min(t.y, rows - 1) }));
      }
      break;
    }
    default:
      fail("Acción de mapa desconocida.");
  }
  await save(sql, m);
  return m;
}

// Para empezar una pelea desde el mapa: los jugadores del grupo que están en el nivel y los enemigos elegidos.
export async function fightFromMap(sql, { b, group }) {
  const m = await readMap(sql, b.place);
  if (!m) fail("Ese nivel no existe.", 404);
  const chosen = new Set(Array.isArray(b.tokens) ? b.tokens : []);
  const enemies = m.tokens.filter((t) => t.kind === "enemy" && t.creature != null && (chosen.size ? chosen.has(t.id) : !t.hidden));
  if (!enemies.length) fail("Elige al menos un enemigo del mapa.");
  const players = m.tokens.filter((t) => t.kind === "player" && group.includes(t.seat)).map((t) => t.seat);
  if (!players.length) fail("No hay jugadores de tu grupo en este nivel.");
  const counts = new Map();
  for (const t of enemies) {
    const key = t.creature + "/" + (t.nivel ?? "");
    counts.set(key, { creature: t.creature, n: (counts.get(key)?.n || 0) + 1, ...(Number.isInteger(t.nivel) ? { nivel: t.nivel } : {}) });
  }
  return { m, enemies, request: { op: "create", name: String(b.name || "").trim() || "Pelea en el mapa", mode: b.mode === "declarada" ? "declarada" : "tactica", place: m.place, players, enemies: [...counts.values()], auto: !!b.auto } };
}

export async function dropTokens(sql, place, ids) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const m = await load(sql, place);
    m.tokens = m.tokens.filter((t) => !ids.includes(t.id));
    try { await save(sql, m); return; } catch (error) { if (error.status !== 409) throw error; }
  }
}

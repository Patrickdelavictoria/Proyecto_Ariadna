// Chibis en pixel art por piezas (jugadores) y animaciones dibujadas (jefes).
// Cada pieza es una hoja de cuadros de 48 × 48 (4 direcciones y las animaciones de pelea) y los colores
// se cambian por paletas o tonos libres. El juego de piezas vive en media/chibi/kit.json (hoja, capas, ranuras y paletas) más las piezas
// que suben los DM desde la página (tabla content, tipo «piece»). Cada jugador guarda en su ficha qué
// pieza lleva en cada ranura y sus colores; lo que tiene equipado puede cambiar su aspecto (campo «pieza»
// de los objetos). Formato y guía para dibujar: docs/CHIBI.md.
import "../public/tonos.js";
import fs from "node:fs";

const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const str = (v, n = 200) => String(v ?? "").slice(0, n).trim();
export const PIECE_ID = /^[a-z0-9][a-z0-9-]{0,47}$/;
// Archivos de pieza: los del repositorio (carpeta/capa.png) o los subidos por un DM (up-….png).
const repoFile = /^[a-z0-9-]{1,48}\/[a-z0-9_-]{1,64}\.(png|webp)$/;
const upFile = /^up-[0-9a-f]{24}\.(webp|png|jpg)$/;

export function loadKit(file) {
  const kit = JSON.parse(fs.readFileSync(file, "utf8"));
  return { ...kit, pieces: new Map(kit.pieces.map((p) => [p.id, p])) };
}

export const slotOf = (kit, key) => kit.slots.find((s) => s.key === key);

export function cleanPiece(i, old, id, kit, images) {
  const slot = slotOf(kit, i.slot) || fail("Elige la ranura de la pieza.");
  const layers = (Array.isArray(i.layers) ? i.layers : []).slice(0, 16).map((l) => {
    const file = str(l?.file, 120);
    if (!slot.layers.includes(l?.layer)) fail("La capa «" + str(l?.layer, 40) + "» no corresponde a la ranura " + slot.label + ".");
    if (!(repoFile.test(file) || (upFile.test(file) && (!images || images.exists(file))))) fail("Falta la imagen de la capa «" + l.layer + "». Vuelve a subirla.");
    if (images && upFile.test(file)) {
      const png = images.read(file)?.body;
      if (!file.endsWith(".png") || !png || png.length < 24 || png.readUInt32BE(16) !== 144 || ![192,384,816].includes(png.readUInt32BE(20)))
        fail("Usa una hoja PNG de 144 × 192, 384 u 816 píxeles.");
    }
    return { layer: l.layer, file };
  });
  if (!layers.length) fail("La pieza necesita al menos una capa con imagen.");
  return {
    id, name: str(i.name, 60) || "Pieza", slot: slot.key, layers,
    razas: (Array.isArray(i.razas) ? i.razas : String(i.razas || "").split(",")).map((r) => str(r, 40)).filter(Boolean).slice(0, 12)
  };
}

// Lo que el jugador eligió para su chibi: una pieza por ranura y una paleta por canal de color.
// Las ranuras obligatorias (cuerpo) no pueden quedar vacías.
export function cleanAvatar(a, kit) {
  if (a === null) return null;
  if (!a || typeof a !== "object") fail("Datos del chibi inválidos.");
  const parts = {}, colors = {};
  for (const slot of kit.slots) {
    const id = str(a.parts?.[slot.key], 48);
    if (!id) {
      if (slot.required) fail("Elige " + slot.label.toLowerCase() + ".");
      continue;
    }
    const piece = kit.pieces.get(id);
    if (!piece || piece.slot !== slot.key) fail("La pieza «" + id + "» ya no existe en " + slot.label.toLowerCase() + ".");
    parts[slot.key] = id;
  }
  for (const [ch, pal] of Object.entries(kit.palettes)) {
    const want = a.colors?.[ch];
    if (Array.isArray(want) || typeof want === "string" && want.startsWith("#")) {
      const values = Array.isArray(want) ? want : [want];
      if ((Array.isArray(want) && values.length !== 4) || !values.every(c => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c))) fail("Usa colores #rrggbb.");
      const ramp = globalThis.tonosChibi(want);
      colors[ch] = Array.isArray(want) ? ramp : ramp[1];
      continue;
    }
    if (want != null && typeof want !== "string") fail("Color inválido.");
    if (want != null && !pal.presets.some(p=>p.id===want)) fail("Color o paleta desconocida.");
    colors[ch] = want ?? kit.default.colors[ch];
  }
  return { parts, colors, flip: !!a.flip };
}

// Aspecto final: lo elegido más lo que cambia el equipo puesto (p. ej., las Botas Excalibur).
export function lookOf(sheet, lore, equipped = []) {
  const kit = lore.chibi;
  if (!kit || !sheet) return null;
  if (bloqueado(sheet)) return kit.default;
  if (!sheet.avatar && !Object.hasOwn(sheet,"avatar")) {
    const id = lore.raceByName?.get(String(sheet.raza || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim())?.id;
    if (!/^raza_(0[1-9]|[1-4][0-9]|50)$/.test(id)) return null;
    return { parts: { cuerpo: id }, colors: {}, flip: false,
      pieces: { [id]: { slot: "cuerpo", layers: [{ layer: "cuerpo", url: "/media/chibi/combate/" + id + ".png" }] } } };
  }
  if (!sheet.avatar) return null; // El jugador eligió expresamente volver a su retrato.
  const parts = { ...sheet.avatar.parts };
  for (const it of equipped) {
    const p = it?.pieza && kit.pieces.get(it.pieza);
    if (p) parts[p.slot] = p.id;
  }
  for (const [slot, id] of Object.entries(parts)) if (!kit.pieces.has(id)) delete parts[slot];
  return { parts, colors: sheet.avatar.colors || {}, flip: !!sheet.avatar.flip };
}

// Lo que recibe la página: el juego de piezas con las rutas de imagen ya resueltas.
export const fileUrl = (f) => (upFile.test(f) ? "/banner/" + f : "/media/chibi/" + f);
export function kitForClient(kit) {
  return {
    plantillas: kit.plantillas, version: kit.version, frame: kit.frame, cols: kit.cols, rows: kit.rows, foot: kit.foot, dirs: kit.dirs, izquierda: kit.izquierda,
    anims: kit.anims, layers: kit.layers, slots: kit.slots, palettes: kit.palettes, outline: kit.outline, default: kit.default,
    pieces: [...kit.pieces.values()].map((p) => ({ ...p, layers: p.layers.map((l) => ({ ...l, url: fileUrl(l.file) })) }))
  };
}

// ---------- animaciones dibujadas (jefes y criaturas especiales) ----------
export const SPRITE_ANIMS = [["quieto", "Quieto (se repite)"], ["ataque", "Ataque físico"], ["magia", "Magia o habilidad"], ["golpe", "Recibe un golpe"], ["esquiva", "Esquiva"], ["caer", "Cae derrotado"]];
export function cleanSprite(v, old, images) {
  if (!v || typeof v !== "object") return null;
  const anims = {};
  for (const [key] of SPRITE_ANIMS) {
    const a = v.anims?.[key];
    const img = str(a?.img, 80);
    if (!img) continue;
    if (!upFile.test(img) || (images && !images.exists(img))) {
      if (old?.anims?.[key]?.img === img) anims[key] = old.anims[key];
      else fail("La tira de «" + key + "» no está disponible. Vuelve a subirla.");
      continue;
    }
    const frames = Math.round(Number(a.frames));
    const fps = Math.round(Number(a.fps));
    if (!(frames >= 1 && frames <= 60)) fail("«" + key + "»: los cuadros van de 1 a 60.");
    anims[key] = { img, frames, fps: fps >= 1 && fps <= 30 ? fps : 8 };
  }
  if (!Object.keys(anims).length) return null;
  if (!anims.quieto) fail("La animación dibujada necesita al menos la tira «quieto».");
  const escala = Number(v.escala);
  return { anims, escala: escala >= 0.3 && escala <= 4 ? Math.round(escala * 100) / 100 : 1 };
}
export const spriteForClient = (s) => (s ? { escala: s.escala, anims: Object.fromEntries(Object.entries(s.anims).map(([k, a]) => [k, { ...a, url: "/banner/" + a.img }])) } : null);

// Las fichas importadas o anteriores al tutorial siguen abiertas.
export const bloqueado = s => !!s.creacion || s.tutorialListo === false;
export function aplicarPlantilla(s, kit, raza) {
  const t = kit.plantillas?.[raza];
  if (!t) return;
  const a = structuredClone(s.avatar || kit.default);
  for (const [slot,id] of Object.entries(a.parts)) if (!kit.pieces.has(id)) delete a.parts[slot];
  s.avatar = cleanAvatar({ ...a, parts: {...a.parts, ...t.parts}, colors:{...a.colors, ...t.colors} }, kit);
}

export function plantillaLimpia(data, kit) {
  const a = cleanAvatar({parts:{...kit.default.parts,...data.parts},colors:data.colors},kit);
  const subset = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k])=>Object.hasOwn(keys||{},k)));
  const sugeridas = Array.isArray(data.sugeridas) ? data.sugeridas.filter(id=>kit.pieces.has(id)).slice(0,20) : [];
  return {parts:subset(a.parts,data.parts),colors:subset(a.colors,data.colors),sugeridas};
}

export function subidaVisible(sheet, place, now=Date.now()) {
  const e=sheet?.celebracion;
  if (e && place!=null && e.place===place && sheet.place===place && e.at<=now && now-e.at<4000) return e.at;
}

// Arte de reserva del bestiario original. Un sprite del catálogo tiene prioridad.
const originales = new Set([1,21,24,29,35,38,41,49,53,55,59,...Array.from({length:16},(_,i)=>1001+i)]);
// La Viruta (21) usa el dibujo de Patrick (scripts/arte-viruta.py): tiras propias y una hoja para caminar
// con cuatro filas (de frente, izquierda, derecha y de espaldas) que el mapa elige por la dirección.
const VIRUTA = 21;
export function criaturaVisual(id, sprite) {
  if (sprite || !originales.has(id)) return spriteForClient(sprite);
  const url = anim => id === VIRUTA ? `/media/chibi/viruta/${anim}.png` : `/media/chibi/combate/enemigo_${id}_${anim}.png`;
  const anims = Object.fromEntries(["quieto","ataque","magia","golpe","esquiva","caer"].map(anim =>
    [anim, { frames: 3, fps: anim === "quieto" ? 3 : 8, url: url(anim) }]));
  if (id === VIRUTA) anims.caminar = { frames: 3, filas: ["abajo","izquierda","derecha","arriba"], fps: 7, url: url("caminar") };
  return { escala: 1, anims };
}

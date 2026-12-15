// Chibis por piezas (jugadores) y animaciones dibujadas (jefes).
// El juego de piezas vive en media/chibi/kit.json (esqueleto, capas, ranuras y colores) más las piezas
// que suben los DM desde la página (tabla content, tipo «piece»). Cada jugador guarda en su ficha qué
// pieza lleva en cada ranura y sus colores; lo que tiene equipado puede cambiar su aspecto (campo «pieza»
// de los objetos). Formato y guía para dibujar: docs/CHIBI.md.
import fs from "node:fs";

const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const str = (v, n = 200) => String(v ?? "").slice(0, n).trim();
const HEX = /^#[0-9a-f]{6}$/i;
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
  const tints = kit.tints.map((t) => t.key);
  const layers = (Array.isArray(i.layers) ? i.layers : []).slice(0, 16).map((l) => {
    const file = str(l?.file, 120);
    if (!slot.layers.includes(l?.layer)) fail("La capa «" + str(l?.layer, 40) + "» no corresponde a la ranura " + slot.label + ".");
    if (!(repoFile.test(file) || (upFile.test(file) && (!images || images.exists(file))))) fail("Falta la imagen de la capa «" + l.layer + "». Vuelve a subirla.");
    return { layer: l.layer, file, tint: tints.includes(l.tint) ? l.tint : "" };
  });
  if (!layers.length) fail("La pieza necesita al menos una capa con imagen.");
  return {
    id, name: str(i.name, 60) || "Pieza", slot: slot.key, layers,
    razas: (Array.isArray(i.razas) ? i.razas : String(i.razas || "").split(",")).map((r) => str(r, 40)).filter(Boolean).slice(0, 12)
  };
}

// Lo que el jugador eligió para su chibi. Las ranuras obligatorias (cuerpo, ojos) no pueden quedar vacías.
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
  for (const t of kit.tints) colors[t.key] = HEX.test(a.colors?.[t.key] || "") ? a.colors[t.key].toLowerCase() : t.default;
  return { parts, colors, flip: !!a.flip };
}

// Aspecto final: lo elegido más lo que cambia el equipo puesto (p. ej., las Botas Excalibur).
export function lookOf(sheet, lore, equipped = []) {
  const kit = lore.chibi;
  if (!kit || !sheet?.avatar) return null;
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
    version: kit.version, size: kit.size, ground: kit.ground, bones: kit.bones, layers: kit.layers, slots: kit.slots, tints: kit.tints, default: kit.default,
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

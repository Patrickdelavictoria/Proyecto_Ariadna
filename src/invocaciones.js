// Arte de lo que invocan las habilidades (plantas de la Ninfa, abejas, ovejas…).
// Basta con dejar los PNG en media/invocaciones/<nombre-de-la-invocación>/: quieto.png (obligatorio), ataque.png, magia.png,
// golpe.png, esquiva.png, caer.png y tiro.png (lo que dispara). Si falta un archivo o no es un PNG válido, se ignora:
// la invocación se ve con su inicial y el disparo como una esfera. Formato: docs/CHIBI.md, sección 14.
import fs from "node:fs";
import path from "node:path";
import { SPRITE_ANIMS } from "./chibi.js";

const PNG = "89504e470d0a1a0a";
export const slugDe = (name) => String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const entre = (v, min, max, def) => (Number(v) >= min && Number(v) <= max ? Number(v) : def);

// Una tira horizontal. Sin ajustes, los cuadros se suponen cuadrados (ancho ÷ alto).
function strip(dir, slug, key, set = {}) {
  let buf;
  try { buf = fs.readFileSync(path.join(dir, slug, key + ".png")); } catch { return null; }
  const w = buf.length > 33 && buf.subarray(0, 8).toString("hex") === PNG ? buf.readUInt32BE(16) : 0, h = w && buf.readUInt32BE(20);
  if (!w || !h) { console.warn("Invocaciones: " + slug + "/" + key + ".png no es un PNG válido; se ignora."); return null; }
  const version = Math.trunc(fs.statSync(path.join(dir, slug, key + ".png")).mtimeMs).toString(36) + buf.length.toString(36);
  return { url: "/media/invocaciones/" + slug + "/" + key + ".png?v=" + version, frames: Math.round(entre(set.cuadros, 1, 60, w % h ? 1 : Math.min(60, w / h))), fps: Math.round(entre(set.fps, 1, 30, 6)) };
}

export function loadInvocaciones(dir) {
  const out = new Map();
  let ajustes = {}, names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && slugDe(d.name) === d.name).map((d) => d.name); } catch { return out; }
  try { ajustes = JSON.parse(fs.readFileSync(path.join(dir, "ajustes.json"), "utf8")) || {}; } catch (error) { if (error.code !== "ENOENT") console.warn("Invocaciones: ajustes.json no se pudo leer; se usan los valores normales."); }
  for (const slug of names) {
    const set = ajustes[slug] || {}, anims = {};
    for (const [key] of SPRITE_ANIMS) { const a = strip(dir, slug, key, set[key]); if (a) anims[key] = a; }
    const sprite = anims.quieto ? { escala: entre(set.escala, 0.3, 4, 1), anims } : null, tiro = strip(dir, slug, "tiro", set.tiro);
    if (set.direcciones === 8 && sprite) {
      // Una fila por dirección. Cada variante se puede retirar por separado.
      sprite.vistas = {};
      for (const estado of ["normal","soldado","marchita"]) {
        const hoja = strip(dir,slug,estado,{cuadros:4,fps:anims.quieto.fps});
        if (hoja) sprite.vistas[estado] = hoja;
      }
      if (tiro) {
        tiro.velocidad = entre(set.tiro?.velocidad,1,60,12);
        tiro.topeMs = entre(set.tiro?.topeMs,200,3000,1250);
        tiro.tonos = strip(dir,slug,"tonos",{cuadros:3})?.url;
      }
    }
    if (sprite || tiro) out.set(slug, { sprite, tiro });
  }
  return out;
}

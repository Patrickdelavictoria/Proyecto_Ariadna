// Sonido: pistas de audio que suben los DM (ambiente por nivel, pelea, jefe, gachas, victoria).
// Los efectos y la música de respaldo se generan en el navegador (public/sound.js): no hay archivos
// de audio en el repositorio. Las pistas subidas se guardan junto a la base de datos (fuera de Git)
// y solo las pueden escuchar los usuarios con sesión.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const audioName = /^snd-[0-9a-f]{24}\.(mp3|ogg|wav|m4a|webm|flac)$/;
const audioTypes = { mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", webm: "audio/webm", flac: "audio/flac" };
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };

// Formato por los primeros bytes (no se confía en la extensión ni en Content-Type).
export function sniffAudio(bytes) {
  const b = new Uint8Array(bytes.slice(0, 16));
  const s = (i, txt) => [...txt].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (s(0, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
  if (s(0, "OggS")) return "ogg";
  if (s(0, "RIFF") && s(8, "WAVE")) return "wav";
  if (s(4, "ftyp")) return "m4a";
  if (s(0, "fLaC")) return "flac";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
  return null;
}

export function audioStore(dir) {
  const locate = (name) => {
    if (!audioName.test(name || "")) return null;
    const file = path.join(dir, name);
    return fs.existsSync(file) ? file : null;
  };
  return {
    exists: (name) => !!locate(name),
    save(bytes) {
      const ext = sniffAudio(bytes);
      if (!ext) return null;
      fs.mkdirSync(dir, { recursive: true });
      const name = "snd-" + crypto.randomBytes(12).toString("hex") + "." + ext;
      fs.writeFileSync(path.join(dir, name), new Uint8Array(bytes));
      return name;
    },
    // Respuesta con soporte de rangos (el navegador los pide para repetir y adelantar pistas).
    response(name, range, headers) {
      const file = locate(name);
      if (!file) return null;
      const size = fs.statSync(file).size;
      const type = audioTypes[name.split(".").pop()];
      const base = { ...headers, "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400" };
      const m = /^bytes=(\d*)-(\d*)$/.exec(range || "");
      if (m && (m[1] || m[2])) {
        let start = m[1] ? Number(m[1]) : size - Number(m[2]);
        let end = m[1] && m[2] ? Number(m[2]) : size - 1;
        start = Math.max(0, start);
        end = Math.min(size - 1, end);
        if (start > end) return new Response(null, { status: 416, headers: { ...base, "Content-Range": "bytes */" + size } });
        const buf = Buffer.alloc(end - start + 1);
        const fd = fs.openSync(file, "r");
        try { fs.readSync(fd, buf, 0, buf.length, start); } finally { fs.closeSync(fd); }
        return new Response(buf, { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(buf.length) } });
      }
      return new Response(fs.readFileSync(file), { headers: { ...base, "Content-Length": String(size) } });
    }
  };
}

// Qué suena dónde. Cada valor es una pista subida (o vacío = música generada por el juego).
export const SOUND_SLOTS = [
  ["pelea", "Pelea"], ["jefe", "Pelea contra un jefe"], ["gachas", "Gachas"], ["victoria", "Victoria"], ["ambiente", "Ambiente por defecto"]
];
export function cleanSound(i, audio, placeIds) {
  const file = (v, what) => {
    const f = String(v ?? "").trim();
    if (!f) return "";
    if (!audio.exists(f)) fail("La pista de «" + what + "» no está disponible. Vuelve a subirla.");
    return f;
  };
  const out = { pistas: {}, niveles: {}, nombres: {}, volumen: {} };
  for (const [key, label] of SOUND_SLOTS) out.pistas[key] = file(i.pistas?.[key], label);
  for (const [id, f] of Object.entries(i.niveles || {})) {
    if (!placeIds.has(Number(id))) continue;
    const v = file(f, "nivel " + id);
    if (v) out.niveles[id] = v;
  }
  // Nombre original de cada pista (solo para mostrarlo en el panel del DM).
  const used = new Set([...Object.values(out.pistas), ...Object.values(out.niveles)].filter(Boolean));
  for (const [f, n] of Object.entries(i.nombres || {})) if (used.has(f)) out.nombres[f] = String(n).slice(0, 80);
  for (const [f, v] of Object.entries(i.volumen || {})) if (used.has(f)) { const x = Number(v); if (x >= 0.05 && x <= 1) out.volumen[f] = Math.round(x * 100) / 100; }
  return out;
}

// Lo que recibe cada usuario: los jugadores solo la pista de su nivel (no la lista de niveles).
export function soundFor(cfg, { dm, place }) {
  const c = cfg || { pistas: {}, niveles: {}, nombres: {}, volumen: {} };
  const url = (f) => (f ? "/sonido/" + f : "");
  const pick = (f) => (f ? { url: url(f), vol: c.volumen?.[f] ?? 0.8 } : null);
  const out = { pistas: Object.fromEntries(Object.entries(c.pistas || {}).map(([k, f]) => [k, pick(f)])) };
  if (dm) {
    out.niveles = Object.fromEntries(Object.entries(c.niveles || {}).map(([k, f]) => [k, pick(f)]));
    out.config = c;
  } else out.niveles = place && c.niveles?.[place] ? { [place]: pick(c.niveles[place]) } : {};
  return out;
}

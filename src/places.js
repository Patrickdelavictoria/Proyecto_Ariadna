// Niveles del mundo (lugares). Los DM ven y editan todos; cada jugador solo ve
// el nivel en el que su DM lo colocó (campo "place" de su ficha).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const imageName = /^[a-z0-9-]{1,64}\.(webp|png|jpg)$/;
const imageTypes = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };

// Detecta el formato por sus primeros bytes (no se confía en la extensión ni en Content-Type).
export function sniffImage(bytes) {
  const b = new Uint8Array(bytes.slice(0, 12));
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "webp";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  return null;
}

export function imageStore({ mediaDir, uploadsDir }) {
  const locate = (name) => {
    if (!imageName.test(name || "")) return null;
    const file = path.join(name.startsWith("up-") ? uploadsDir : mediaDir, name);
    return fs.existsSync(file) ? file : null;
  };
  return {
    exists: (name) => !!locate(name),
    read(name) {
      const file = locate(name);
      return file ? { body: fs.readFileSync(file), type: imageTypes[name.split(".").pop()] } : null;
    },
    save(bytes) {
      const ext = sniffImage(bytes);
      if (!ext) return null;
      fs.mkdirSync(uploadsDir, { recursive: true });
      const name = "up-" + crypto.randomBytes(12).toString("hex") + "." + ext;
      fs.writeFileSync(path.join(uploadsDir, name), new Uint8Array(bytes));
      return name;
    },
    // Solo se borran imágenes subidas por los DM, nunca las incluidas en el repositorio.
    remove(name) {
      if (name?.startsWith("up-")) {
        const file = locate(name);
        if (file) fs.rmSync(file, { force: true });
      }
    }
  };
}

export const placeImageUrl = (p) => (p.image ? "/nivel/" + p.id + "?v=" + p.updated : null);
export const publicPlace = (p) => p && { id: p.id, code: p.code, name: p.name, description: p.description, image: placeImageUrl(p), updated: p.updated };

const listSQL = "SELECT * FROM places ORDER BY CAST(code AS REAL), code, id";
export const allPlaces = async (sql) => (await sql(listSQL).all()).results.map(publicPlace);
export const findPlace = (sql, id) => (Number.isSafeInteger(id) ? sql("SELECT * FROM places WHERE id=?", id).first() : null);

// Jugadores (de cualquier DM) cuyo estado más reciente está en ese nivel.
const occupantsSQL = "SELECT player FROM character_events e WHERE rev=(SELECT max(rev) FROM character_events WHERE player=e.player) AND json_extract(sheet,'$.place')=?";

export async function placeAdmin(sql, images, seat, b) {
  const fail = (error, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
  if (seat < 19) return fail("Solo los DM pueden editar los niveles.", 403);
  if (b.op === "delete") {
    const place = await findPlace(sql, b.id);
    if (!place) return fail("Ese nivel ya no existe.", 404);
    if (await sql(occupantsSQL, place.id).first()) return fail("Mueve primero a los jugadores que están en ese nivel.", 409);
    await sql("DELETE FROM places WHERE id=?", place.id).run();
    images.remove(place.image);
    return null;
  }
  const code = typeof b.code === "string" ? b.code.trim() : "";
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const description = typeof b.description === "string" ? b.description.trim() : "";
  if (!/^[0-9A-Za-zÁÉÍÓÚÑáéíóúñ.!¿?ºª+-]{1,12}$/.test(code) || !name || name.length > 80 || description.length > 1500) return fail("Revisa el número (hasta 12 caracteres), el nombre (hasta 80) y la descripción (hasta 1500).");
  if (b.image != null && !images.exists(b.image)) return fail("La imagen no está disponible. Vuelve a subirla.");
  const now = Date.now();
  if (b.op === "create") {
    await sql("INSERT INTO places(code,name,description,image,updated) VALUES(?,?,?,?,?)", code, name, description, b.image ?? null, now).run();
    return null;
  }
  if (b.op === "update") {
    const place = await findPlace(sql, b.id);
    if (!place) return fail("Ese nivel ya no existe.", 404);
    if (place.updated !== b.updated) return fail("Otro DM editó este nivel. Revisa los cambios.", 409);
    const image = b.image === undefined ? place.image : b.image;
    await sql("UPDATE places SET code=?,name=?,description=?,image=?,updated=? WHERE id=?", code, name, description, image, Math.max(now, place.updated + 1), place.id).run();
    if (image !== place.image) images.remove(place.image);
    return null;
  }
  return fail("Operación de nivel desconocida.");
}

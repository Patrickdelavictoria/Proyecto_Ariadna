// Relaciones: personajes que los DM crean y editan («npc» en el código); cada jugador solo ve a quienes conoce y qué los une.
import fs from "node:fs";
import path from "node:path";
export const RELATIONS = ["Aliado", "Amistoso", "Neutral", "Desconfiado", "Hostil", "Desconocida"];
const fail = (m, status = 400) => { throw Object.assign(Error(m), { status }); };
const text = (v, max, label) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length > max) fail(label + ": máximo " + max + " caracteres.");
  return s;
};

// Los NPCs iniciales (lore/npcs.json, arte en media/npcs) se cargan una sola vez por base de datos.
const seeded = new WeakSet();
export async function ensureNpcs(DB, sql, file) {
  if (seeded.has(DB)) return;
  if (!(await sql("SELECT 1 FROM meta WHERE key='npcs_seeded'").first())) {
    for (const n of JSON.parse(fs.readFileSync(file, "utf8"))) {
      await sql("INSERT INTO npcs(name,title,raza,img,description,secret,place,updated) VALUES(?,?,?,?,?,?,?,?)", n.name, n.title || "", n.raza || "", n.img, n.description, "", n.place ?? null, Date.now()).run();
    }
    await sql("INSERT OR IGNORE INTO meta(key,value) VALUES('npcs_seeded','1')").run();
  }
  seeded.add(DB);
}

// La imagen se sirve por /npc/<id>: solo la ve dirección o quien conoce al NPC.
const imageUrl = (n) => (n.img ? "/npc/" + n.id + "?v=" + n.updated : "");

export async function listNpcs(sql, { dm, seat, group }) {
  if (dm) {
    const npcs = (await sql("SELECT * FROM npcs ORDER BY name COLLATE NOCASE").all()).results;
    const links = (await sql("SELECT * FROM npc_links WHERE player IN (" + (group.join(",") || "0") + ")").all()).results;
    return npcs.map((n) => ({ ...n, img: imageUrl(n), hasImg: !!n.img, links: links.filter((l) => l.npc === n.id).map(({ player, relation, note, updated }) => ({ player, relation, note, updated })) }));
  }
  // El jugador recibe solo lo público de los NPCs que conoce; nunca las notas secretas.
  return (await sql("SELECT n.id,n.name,n.title,n.raza,n.img,n.description,n.place,n.updated,l.relation,l.note FROM npc_links l JOIN npcs n ON n.id=l.npc WHERE l.player=? ORDER BY n.name COLLATE NOCASE", seat).all()).results.map((n) => ({ ...n, img: imageUrl(n) }));
}

export async function npcImage(sql, { id, seat, dm, images, mediaDir }) {
  const n = await sql("SELECT img FROM npcs WHERE id=?", id).first();
  if (!n?.img) return null;
  if (!dm && !(await sql("SELECT 1 FROM npc_links WHERE npc=? AND player=?", id, seat).first())) return null;
  if (n.img.startsWith("seed:")) {
    const name = n.img.slice(5);
    if (!/^[a-z0-9-]+\.webp$/.test(name)) return null;
    try { return { body: fs.readFileSync(path.join(mediaDir, name)), type: "image/webp" }; } catch { return null; }
  }
  return images.read(n.img);
}

export async function npcAction(sql, { dm, group, b, images }) {
  if (!dm) fail("Solo el DM administra los personajes.", 403);
  const now = Date.now();
  if (b.op === "create" || b.op === "update") {
    const name = text(b.name, 60, "Nombre") || fail("El personaje necesita nombre.");
    const fields = [name, text(b.title, 60, "Título"), text(b.raza, 40, "Raza"), text(b.description, 2000, "Descripción"), text(b.secret, 3000, "Notas secretas"), Number.isSafeInteger(b.place) ? b.place : null];
    const img = b.img === undefined ? undefined : b.img === null ? null : images.exists(b.img) ? b.img : fail("La imagen no está disponible. Vuelve a subirla.");
    if (b.op === "create") await sql("INSERT INTO npcs(name,title,raza,description,secret,place,img,updated) VALUES(?,?,?,?,?,?,?,?)", ...fields, img ?? null, now).run();
    else {
      const old = await sql("SELECT updated,img FROM npcs WHERE id=?", b.id).first() || fail("Ese personaje ya no existe.", 404);
      if (b.updated !== undefined && old.updated !== b.updated) fail("Otro DM editó este personaje. Revisa los cambios.", 409);
      await sql("UPDATE npcs SET name=?,title=?,raza=?,description=?,secret=?,place=?,img=?,updated=? WHERE id=?", ...fields, img === undefined ? old.img : img, Math.max(now, old.updated + 1), b.id).run();
      if (img !== undefined && old.img && old.img !== img && !old.img.startsWith("seed:")) images.remove(old.img);
    }
    return;
  }
  if (b.op === "delete") {
    const old = await sql("SELECT img FROM npcs WHERE id=?", b.id).first() || fail("Ese personaje ya no existe.", 404);
    await sql("DELETE FROM npc_links WHERE npc=?", b.id).run();
    await sql("DELETE FROM npcs WHERE id=?", b.id).run();
    if (old.img && !old.img.startsWith("seed:")) images.remove(old.img);
    return;
  }
  if (b.op === "link" || b.op === "unlink") {
    if (!group.includes(b.player)) fail("Ese jugador no está en tu grupo.", 403);
    if (!(await sql("SELECT 1 FROM npcs WHERE id=?", b.npc).first())) fail("Ese personaje ya no existe.", 404);
    if (b.op === "unlink") return void (await sql("DELETE FROM npc_links WHERE npc=? AND player=?", b.npc, b.player).run());
    const relation = RELATIONS.includes(b.relation) ? b.relation : fail("Relación inválida.");
    await sql("INSERT INTO npc_links(npc,player,relation,note,updated) VALUES(?,?,?,?,?) ON CONFLICT(npc,player) DO UPDATE SET relation=excluded.relation,note=excluded.note,updated=excluded.updated", b.npc, b.player, relation, text(b.note, 500, "Nota de la relación"), now).run();
    return;
  }
  fail("Acción de personaje desconocida.");
}

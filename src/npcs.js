// Relaciones: personajes que los DM crean y editan («npc» en el código); cada jugador solo ve a quienes conoce y qué los une.
import fs from "node:fs";
import path from "node:path";
import { ofertas, readFicha, separar } from "./companeros.js";
import { hoy } from "./rules.js";
import { cleanDialog, readDialog, CARAS } from "./dialogos.js";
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
  const todos = JSON.parse(fs.readFileSync(file, "utf8"));
  const meter = (n) => sql("INSERT INTO npcs(name,title,raza,img,description,secret,place,faces,updated) VALUES(?,?,?,?,?,?,?,?,?)", n.name, n.title || "", n.raza || "", n.img, n.description, "", n.place ?? null, n.faces ? JSON.stringify(n.faces) : "", Date.now()).run();
  const nueva = !(await sql("SELECT 1 FROM meta WHERE key='npcs_seeded'").first());
  if (nueva) {
    for (const n of todos) await meter(n);
    await sql("INSERT OR IGNORE INTO meta(key,value) VALUES('npcs_seeded','1')").run();
  }
  // Diálogos de ejemplo (lore/dialogos.json): se ponen una vez y solo a quien no tenga uno.
  const dialogos = JSON.parse(fs.readFileSync(path.join(path.dirname(file), "dialogos.json"), "utf8"));
  const hablar = (name) => sql("UPDATE npcs SET dialog=? WHERE name=? COLLATE NOCASE AND dialog=''", JSON.stringify(cleanDialog(dialogos[name])), name).run();
  if (!(await sql("SELECT 1 FROM meta WHERE key='dialogs_seeded'").first())) {
    for (const name of Object.keys(dialogos)) await hablar(name);
    await sql("INSERT OR IGNORE INTO meta(key,value) VALUES('dialogs_seeded','1')").run();
  }
  // Personajes añadidos después («alta»): entran una sola vez también en las mesas que ya existían, con su diálogo. Si
  // un DM ya tenía a alguien con ese nombre, se queda el suyo; si luego lo borra, no vuelve.
  for (const n of todos.filter((k) => k.alta)) {
    if (!(await sql("INSERT OR IGNORE INTO meta(key,value) VALUES(?,'1')", "npc_alta:" + n.key).run()).meta.changes) continue;
    if (nueva || (await sql("SELECT 1 FROM npcs WHERE name=? COLLATE NOCASE", n.name).first())) continue;
    await meter(n);
    if (dialogos[n.name]) await hablar(n.name);
  }
  seeded.add(DB);
}
// Arte de las expresiones: { alegre: "up-….webp" }. «neutral» es el retrato normal.
const facesOf = (n) => { try { return n.faces ? JSON.parse(n.faces) : {}; } catch { return {}; } };
const dropImage = (images, img) => { if (img && !img.startsWith("seed:")) images.remove(img); };

// La imagen se sirve por /npc/<id>: solo la ve dirección o quien conoce al NPC.
export const imageUrl = (n, cara) => { const own = cara && facesOf(n)[cara]; return own || n.img ? "/npc/" + n.id + "?v=" + n.updated + (own ? "&cara=" + cara : "") : ""; };

// La vista pequeña («-retro.png») solo la tienen los 20 primeros: los nuevos van en 3D y enseñan su retrato.
const retros = new Map();
function retroDe(n, dir) {
  if (!dir || !n.img?.startsWith("seed:")) return undefined;
  const png = path.join(dir, n.img.slice(5, -5) + "-retro.png");
  if (!retros.has(png)) retros.set(png, fs.existsSync(png));
  return retros.get(png) ? imageUrl(n) + "&retro=1" : undefined;
}

export async function listNpcs(sql, { dm, seat, group, mediaDir }) {
  const along = new Map((await sql("SELECT * FROM npc_companions WHERE hasta IS NULL OR hasta>?", Date.now()).all()).results.map((c) => [c.npc, c]));
  if (dm) {
    const npcs = (await sql("SELECT * FROM npcs ORDER BY name COLLATE NOCASE").all()).results;
    const links = (await sql("SELECT * FROM npc_links WHERE player IN (" + (group.join(",") || "0") + ")").all()).results;
    return npcs.map(({ dialog, faces, ...n }) => ({ ...n, ficha: readFicha(n), sigue: along.has(n.id) ? { player: along.get(n.id).player, modo: along.get(n.id).modo, hasta: along.get(n.id).hasta } : null, retro: retroDe(n, mediaDir), img: imageUrl(n), hasImg: !!n.img, parts: readDialog({ dialog })?.nodos.length || 0, links: links.filter((l) => l.npc === n.id).map(({ player, relation, note, updated }) => ({ player, relation, note, updated })) }));
  }
  // El jugador recibe solo lo público de los NPCs que conoce; nunca las notas secretas.
  const tried = new Set((await sql("SELECT npc FROM npc_tries WHERE player=? AND dia=?", seat, hoy()).all()).results.map((r) => r.npc));
  return (await sql("SELECT n.id,n.name,n.title,n.raza,n.img,n.description,n.place,n.updated,n.ficha,l.relation,l.note FROM npc_links l JOIN npcs n ON n.id=l.npc WHERE l.player=? ORDER BY n.name COLLATE NOCASE", seat).all()).results.map(({ ficha, ...n }) => ({ ...n, retro: retroDe(n, mediaDir), img: imageUrl(n), ...ofertas({ ficha }, n.relation, along.get(n.id), seat, tried.has(n.id)) }));
}

export async function npcImage(sql, { id, retro, cara, seat, dm, images, mediaDir }) {
  const n = await sql("SELECT img,faces FROM npcs WHERE id=?", id).first();
  if (n && cara) n.img = facesOf(n)[cara] || n.img;
  if (!n?.img) return null;
  if (!dm && !(await sql("SELECT 1 FROM npc_links WHERE npc=? AND player=?", id, seat).first())) return null;
  if (n.img.startsWith("seed:")) {
    const name = n.img.slice(5);
    if (!/^[a-z0-9-]+\.webp$/.test(name)) return null;
    if (retro) {
      const png = path.join(mediaDir, name.slice(0,-5)+"-retro.png");
      if (fs.existsSync(png)) return {body:fs.readFileSync(png), type:"image/png"};
    }
    try { return { body: fs.readFileSync(path.join(mediaDir, name)), type: "image/webp" }; } catch { return null; }
  }
  return images.read(n.img);
}

export async function npcAction(sql, { dm, group, b, images, items }) {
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
  // Lo que se abre en el editor de diálogos. No viaja con el estado normal porque pesa.
  if (b.op === "dialogGet") {
    const n = await sql("SELECT * FROM npcs WHERE id=?", b.id).first() || fail("Ese personaje ya no existe.", 404);
    return { data: { id: n.id, name: n.name, updated: n.updated, dialog: readDialog(n), faces: Object.fromEntries(Object.keys(facesOf(n)).map((c) => [c, imageUrl(n, c)])), img: imageUrl(n) } };
  }
  if (b.op === "dialog") {
    const old = await sql("SELECT updated,faces FROM npcs WHERE id=?", b.id).first() || fail("Ese personaje ya no existe.", 404);
    if (old.updated !== b.updated) fail("Otro DM editó este personaje. Cierra y vuelve a abrir el diálogo.", 409);
    const dialog = cleanDialog(b.dialog, { items }), had = facesOf(old), faces = { ...had };
    // faces: solo las que cambian; null quita la imagen.
    for (const [cara, img] of Object.entries(b.faces || {})) {
      if (cara === "neutral" || !CARAS.includes(cara)) fail("Expresión desconocida.");
      if (img === null) delete faces[cara];
      else faces[cara] = images.exists(img) ? img : fail("La imagen no está disponible. Vuelve a subirla.");
    }
    await sql("UPDATE npcs SET dialog=?,faces=?,updated=? WHERE id=?", dialog ? JSON.stringify(dialog) : "", Object.keys(faces).length ? JSON.stringify(faces) : "", Math.max(now, old.updated + 1), b.id).run();
    for (const [cara, img] of Object.entries(had)) if (faces[cara] !== img) dropImage(images, img);
    return;
  }
  if (b.op === "delete") {
    const old = await sql("SELECT img,faces FROM npcs WHERE id=?", b.id).first() || fail("Ese personaje ya no existe.", 404);
    await separar(sql, b.id);
    await sql("DELETE FROM npc_links WHERE npc=?", b.id).run();
    await sql("DELETE FROM npc_tries WHERE npc=?", b.id).run();
    await sql("DELETE FROM npcs WHERE id=?", b.id).run();
    for (const img of [old.img, ...Object.values(facesOf(old))]) dropImage(images, img);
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

// Niveles del mundo: el DM ve y edita todos; el jugador solo ve el nivel donde está.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://mesa.test";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");

test("los niveles solo son visibles para el DM y para quien está en ellos", async () => {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-niveles-"));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const app = createApp({ DB, env: { ADMIN_EMAIL: "admin@example.com" }, assetsDir: path.join(root, "public"), uploadsDir });
  const login = async (email, discordId) => {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(email, discordId).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), discordId, email, Date.now() + 3600e3).run();
    return `__Host-mesa=${token}`;
  };
  const api = async (cookie, body) => {
    const response = await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify(body) }));
    return { status: response.status, data: await response.json() };
  };
  const image = (cookie, id) => app.fetch(new Request(origin + "/nivel/" + id, { headers: { Cookie: cookie } }));
  const upload = (cookie, bytes) => app.fetch(new Request(origin + "/api/imagen", { method: "POST", headers: { "X-Mesa": "1", Origin: origin, Cookie: cookie, "Content-Type": "image/webp" }, body: bytes }));

  const admin = await login("admin@example.com", "900000000000000001");
  await api(admin, { kind: "assign", target: 19, self: true });
  await DB.prepare("INSERT INTO seats(seat,email) VALUES(1,'discord:2'),(2,'discord:3'),(7,'discord:4')").run();
  const one = await login("discord:2", "2");
  const two = await login("discord:3", "3");
  const other = await login("discord:4", "4"); // Grupo del DM 2.

  // El DM recibe los seis niveles iniciales; un jugador sin nivel no recibe ninguno.
  let r = await api(admin, { kind: "state" });
  assert.deepEqual(r.data.places.map((p) => p.code), ["0", "4", "6", "8", "12", "62"]);
  r = await api(one, { kind: "state" });
  assert.equal(r.data.place, null);
  assert.equal(r.data.places, undefined);
  assert.equal((await image(one, 1)).status, 404);
  assert.equal((await image(admin, 1)).status, 200);

  // El DM lleva al jugador 1 a El Lobby: ve ese nivel y su imagen, pero no los demás.
  r = await api(admin, { kind: "state" });
  r = await api(admin, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "move", place: 1 });
  assert.equal(r.status, 200);
  assert.match(r.data.sheets[1].log[0].message, /Sin nivel → Nivel 0 El Lobby/);
  r = await api(one, { kind: "state" });
  assert.equal(r.data.place.name, "El Lobby");
  assert.equal(r.data.places, undefined);
  assert.equal(JSON.stringify(r.data).includes("Oficinas"), false);
  const lobby = await image(one, 1);
  assert.equal(lobby.status, 200);
  assert.equal(lobby.headers.get("content-type"), "image/webp");
  assert.equal((await image(one, 2)).status, 404);
  assert.equal((await image(two, 1)).status, 404);

  // Los jugadores no pueden moverse solos, ni editar niveles, ni subir imágenes.
  r = await api(one, { kind: "sheet", player: 1, rev: 1, op: "move", place: 2 });
  assert.equal(r.status, 403);
  r = await api(one, { kind: "place", op: "create", code: "1", name: "Atajo" });
  assert.equal(r.status, 403);
  assert.equal((await upload(one, new Uint8Array([1, 2, 3]))).status, 403);

  // El DM 1 no puede mover a un jugador de otro grupo.
  r = await api(admin, { kind: "sheet", player: 7, rev: 0, op: "move", place: 1 });
  assert.equal(r.status, 403);
  r = await api(other, { kind: "state" });
  assert.equal(r.data.place, null);

  // Crear un nivel con imagen subida.
  assert.equal((await upload(admin, new TextEncoder().encode("no es una imagen"))).status, 400);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0]);
  const up = await upload(admin, webp);
  assert.equal(up.status, 200);
  const { image: uploaded } = await up.json();
  assert.match(uploaded, /^up-[0-9a-f]{24}\.webp$/);
  r = await api(admin, { kind: "place", op: "create", code: "1", name: "Aparcamiento", description: "Hormigón y goteras.", image: uploaded });
  assert.equal(r.status, 200);
  const created = r.data.places.find((p) => p.code === "1");
  assert.deepEqual(r.data.places.map((p) => p.code), ["0", "1", "4", "6", "8", "12", "62"]);
  r = await api(admin, { kind: "place", op: "create", code: "9", name: "Imagen falsa", image: "../../etc/passwd" });
  assert.equal(r.status, 400);
  r = await api(admin, { kind: "place", op: "create", code: "", name: "Sin número" });
  assert.equal(r.status, 400);

  // Editar con control de concurrencia.
  r = await api(admin, { kind: "place", op: "update", id: created.id, updated: created.updated, code: "1", name: "Aparcamiento subterráneo", description: "Hormigón y goteras.", image: null });
  assert.equal(r.status, 200);
  assert.equal(r.data.places.find((p) => p.id === created.id).image, null);
  assert.equal(fs.existsSync(path.join(uploadsDir, uploaded)), false, "la imagen sustituida se borra");
  r = await api(admin, { kind: "place", op: "update", id: created.id, updated: created.updated, code: "1", name: "Versión vieja", description: "" });
  assert.equal(r.status, 409);

  // No se puede borrar un nivel ocupado; al mover al jugador ya se puede.
  r = await api(admin, { kind: "place", op: "delete", id: 1 });
  assert.equal(r.status, 409);
  r = await api(admin, { kind: "state" });
  r = await api(admin, { kind: "sheet", player: 1, rev: r.data.sheets[1].rev, op: "move", place: created.id });
  assert.equal(r.status, 200);
  r = await api(one, { kind: "state" });
  assert.equal(r.data.place.name, "Aparcamiento subterráneo");
  assert.equal((await image(one, 1)).status, 404, "al salir del nivel deja de ver su imagen");
  r = await api(admin, { kind: "place", op: "delete", id: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.data.places.some((p) => p.id === 1), false);

  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

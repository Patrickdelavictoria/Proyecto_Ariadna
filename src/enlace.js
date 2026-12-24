// Vincular Godot con la cuenta de Discord de la web, sin contraseñas ni cookies copiadas a mano.
// 1. En la web, el jugador pide un código (/api kind "enlace"). Dura dos minutos y sirve una vez.
// 2. Godot lo canjea en POST /godot/enlace y recibe su propia sesión, ligada a la misma cuenta.
// Godot usa después esa cookie como la web: /api para actuar y /live para enterarse.
import { json, fail } from "./api/respuestas.js";

export const VIDA_CODIGO = 120e3;
export const VIDA_SESION = 432e5; // 12 horas, como la sesión de la web
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin I, O, 0 ni 1, que se confunden al copiar
const LARGO = 12; // 60 bits de azar
// Canjes fallidos que se aceptan en una ventana antes de cerrar el canje para todos.
export const LIMITE = { fallos: 30, ventana: 10 * 60e3 };

const base64url = (bytes) => Buffer.from(bytes).toString("base64url");
const digest = async (text) => base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const clave = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

function nuevoCodigo() {
  const bytes = crypto.getRandomValues(new Uint8Array(LARGO));
  return [...bytes].map((b) => LETRAS[b & 31]).join("");
}
// Se acepta con guiones, espacios o minúsculas. Lo que no tiene la forma de un código no llega a la base.
export function normalizar(texto) {
  const limpio = String(texto ?? "").toUpperCase().replace(/[\s-]/g, "");
  return new RegExp("^[" + LETRAS + "]{" + LARGO + "}$").test(limpio) ? limpio : "";
}
const legible = (c) => c.match(/.{4}/g).join("-");

// Un código nuevo anula el anterior de la misma cuenta.
export async function emitir(db, email, ahora = Date.now()) {
  const cuenta = await db.prepare("SELECT discord_id FROM members WHERE email=?").bind(email).first();
  if (!cuenta) return fail("Tu cuenta no está vinculada a Discord.", 403);
  const codigo = nuevoCodigo(), expira = ahora + VIDA_CODIGO;
  await db.batch([
    db.prepare("DELETE FROM godot_links WHERE email=? OR expires<=?").bind(email, ahora),
    db.prepare("INSERT INTO godot_links(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(await digest(codigo), cuenta.discord_id, email, expira)
  ]);
  return json({ codigo: legible(codigo), expira });
}

// Contador de canjes fallidos de este proceso. Con 60 bits de azar y dos minutos adivinar ya es inviable; esto es una red más.
export function limitador({ fallos, ventana } = LIMITE) {
  let marcas = [];
  return {
    cerrado(ahora) { marcas = marcas.filter((t) => t > ahora - ventana); return marcas.length >= fallos; },
    fallo(ahora) { marcas.push(ahora); }
  };
}

// POST /godot/enlace con {"codigo":"ABCD-EFGH-JKLM"}. Responde con la cookie de una sesión nueva.
// Se ignora cualquier cookie que traiga la petición: la sesión sale solo del código.
export async function canjear(req, db, { cookie, limite, ahora = Date.now() }) {
  const url = new URL(req.url), origen = req.headers.get("origin");
  if (req.method !== "POST" || req.headers.get("x-mesa") !== "1" || origen && origen !== url.origin) return fail("Solicitud inválida", 403);
  if (limite.cerrado(ahora)) return fail("Demasiados intentos. Espera unos minutos y pide un código nuevo.", 429);
  const cuerpo = await req.json().catch(() => null);
  const codigo = normalizar(cuerpo?.codigo);
  const marca = codigo && await digest(codigo);
  const sesion = clave(), huella = await digest(sesion);
  const r = codigo ? await db.batch([
    db.prepare("DELETE FROM godot_links WHERE expires<=?").bind(ahora),
    // La sesión se crea solo si el código existe, no venció y la cuenta sigue ligada al mismo Discord.
    db.prepare(`INSERT INTO sessions(digest,discord_id,email,expires)
 SELECT ?,l.discord_id,l.email,? FROM godot_links l JOIN members m ON m.discord_id=l.discord_id AND m.email=l.email
 WHERE l.digest=? AND l.expires>?`).bind(huella, ahora + VIDA_SESION, marca, ahora),
    db.prepare("DELETE FROM godot_links WHERE digest=?").bind(marca)
  ]) : null;
  if (!r?.[1].meta.changes) {
    limite.fallo(ahora);
    return fail("Código vencido, usado o incorrecto. Pide otro en la web.", 410);
  }
  const res = json({ ok: true });
  res.headers.append("Set-Cookie", cookie("mesa", sesion, VIDA_SESION / 1000));
  return res;
}

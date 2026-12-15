// Modo demostración, SOLO para desarrollo local (npm run dev).
// Permite entrar sin Discord con tres perfiles de ejemplo y precarga una partida de prueba.
// Nunca se activa en producción: exige DEV_LOGIN=1, NODE_ENV distinto de "production" y que
// tanto el servidor como PUBLIC_URL apunten a localhost.
import crypto from "node:crypto";

const cookieName = "__Host-mesa";
const sha = (text) => crypto.createHash("sha256").update(text).digest("base64url");

export function demoAllowed(env, host, publicUrl) {
  return (
    env.DEV_LOGIN === "1" &&
    env.NODE_ENV !== "production" &&
    ["127.0.0.1", "localhost", "::1"].includes(host) &&
    ["localhost", "127.0.0.1"].includes(publicUrl.hostname)
  );
}

export async function setupDemo({ DB, app, origin, adminEmail }) {
  const people = {
    dm: { email: adminEmail, id: "900000000000000001", username: "director", label: "Director de juego (DM 1)" },
    lyra: { email: "discord:900000000000000002", id: "900000000000000002", username: "lyra", seat: 1, character: "Lyra Valmont", notes: "Desconfía de la puerta del fondo.", label: "Jugadora · Explorador 01" },
    kael: { email: "discord:900000000000000003", id: "900000000000000003", username: "kael", seat: 2, character: "Kael Ortega", notes: "Lleva la linterna casi siempre apagada.", label: "Jugador · Explorador 02" },
    mira: { email: "discord:900000000000000004", id: "900000000000000004", username: "mira", seat: 3, character: "Mira Soto", notes: "Ya recibió daño en el pasillo.", label: "Jugadora · Explorador 03" }
  };

  async function startSession(person, days) {
    const token = crypto.randomBytes(32).toString("base64url");
    await DB.prepare("INSERT OR IGNORE INTO members(email,discord_id) VALUES(?,?)").bind(person.email, person.id).run();
    await DB.prepare("INSERT OR REPLACE INTO discord_profiles(discord_id,username,registered) VALUES(?,?,?)").bind(person.id, person.username, Date.now()).run();
    await DB.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").bind(sha(token), person.id, person.email, Date.now() + days * 864e5).run();
    return token;
  }

  async function call(token, body) {
    const response = await app.fetch(new Request(origin + "/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: `${cookieName}=${token}` },
      body: JSON.stringify(body)
    }));
    const data = await response.json();
    if (!response.ok) throw new Error(`${body.kind}${body.op ? "/" + body.op : ""}: ${data.error}`);
    return data;
  }

  async function seed() {
    const { c } = await DB.prepare("SELECT count(*) c FROM seats").first();
    if (c > 0) return;
    const admin = await startSession(people.dm, 1);
    await call(admin, { kind: "assign", target: 19, self: true });

    const players = ["lyra", "kael", "mira"], tokens = {};
    for (const key of players) {
      tokens[key] = await startSession(people[key], 1);
      await DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(people[key].seat, people[key].email).run();
    }

    // Lyra y Kael abren su manzana y eligen raza.
    for (const [index, key] of ["lyra", "kael"].entries()) {
      const seat = people[key].seat;
      let state = await call(tokens[key], { kind: "state" });
      state = await call(tokens[key], { kind: "sheet", player: seat, rev: state.sheets[seat].rev, op: "apple" });
      const offer = state.sheets[seat].offer;
      await call(tokens[key], { kind: "sheet", player: seat, rev: state.sheets[seat].rev, op: "choose", race: offer[index] });
    }

    // El DM nombra a los personajes y registra el avance de Lyra.
    for (const key of players) {
      const { seat, character, notes } = people[key];
      const state = await call(admin, { kind: "state" });
      const sheet = state.sheets[seat];
      await call(admin, { kind: "sheet", player: seat, rev: sheet.rev, op: "profile", name: character, notes, hp: sheet.hp, previousHP: sheet.hp });
    }
    // Experiencia: Lyra sube a nivel 3 (con sus dos bonos raciales) y Kael a nivel 2.
    let state = await call(admin, { kind: "state" });
    await call(admin, { kind: "sheet", player: people.lyra.seat, rev: state.sheets[1].rev, op: "xp", amount: 350 });
    state = await call(admin, { kind: "state" });
    await call(admin, { kind: "sheet", player: people.kael.seat, rev: state.sheets[2].rev, op: "xp", amount: 120 });
    state = await call(admin, { kind: "state" });
    await call(admin, { kind: "sheet", player: people.lyra.seat, rev: state.sheets[1].rev, op: "progress", level: 3, rank: 1, steps: 2 });

    // Niveles del mundo: Lyra y Kael en El Lobby, Mira en las Oficinas Abandonadas.
    for (const [key, place] of [["lyra", 1], ["kael", 1], ["mira", 2]]) {
      const seat = people[key].seat;
      state = await call(admin, { kind: "state" });
      await call(admin, { kind: "sheet", player: seat, rev: state.sheets[seat].rev, op: "move", place });
    }

    // Turnos: dos esperan revisión y uno ya fue resuelto.
    const play = async (key, action) => {
      let data = await call(tokens[key], { kind: "act", action, last: 0 });
      const seq = data.turns.at(-1).seq;
      await call(tokens[key], { kind: "roll", seq });
      return seq;
    };
    await play("lyra", "Levanto la linterna e inspecciono con cuidado las huellas húmedas del suelo.");
    await play("kael", "Empujo con todas mis fuerzas la puerta metálica del fondo del pasillo.");
    const resolved = await play("mira", "Grito para preguntar quién está ahí.");
    await call(admin, { kind: "resolve", seq: resolved, final: "Tu voz regresa en ecos cada vez más débiles. Algo se mueve al otro lado de la esquina.", damage: 7 });
  }

  try {
    await seed();
  } catch (error) {
    console.warn("No se pudieron precargar los datos de demostración:", error.message);
  }

  const page = () => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Modo demostración · Ariadna</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#101110;color:#f4f1e8;font:16px/1.6 system-ui}main{width:min(92vw,560px);padding:40px;border:1px solid #534b30;border-radius:16px;background:#181915}b{color:#f3cf64;letter-spacing:.25em}a{display:block;margin:10px 0;padding:14px 18px;border-radius:8px;background:#f3cf64;color:#161715;font-weight:700;text-decoration:none}small{color:#c3b995}</style>
<main><b>ARIADNA</b><h1>Modo demostración</h1><p>Entra sin Discord con datos de ejemplo. Solo funciona en tu computadora.</p>
${Object.entries(people).map(([key, p]) => `<a href="/dev/login?as=${key}">${p.label}</a>`).join("")}
<small>Para borrar los datos de ejemplo ejecuta <code>npm run dev:reset</code>.</small></main></html>`, { headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" } });

  return {
    async handle(request) {
      const url = new URL(request.url);
      if (url.pathname === "/dev") return page();
      if (url.pathname !== "/dev/login") return null;
      const person = people[url.searchParams.get("as")];
      if (!person) return new Response("Perfil desconocido", { status: 404 });
      const token = await startSession(person, 30);
      const headers = new Headers({ Location: "/", "Cache-Control": "no-store" });
      headers.append("Set-Cookie", `${cookieName}=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
      return new Response(null, { status: 303, headers });
    }
  };
}

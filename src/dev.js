// Modo demostración, SOLO para desarrollo local (npm run dev).
// Permite entrar sin Discord y precarga una partida de prueba. La cuenta principal es la de Patrick
// (administración): juega con Vincere o dirige como DM provisional, y cambia de papel con un clic.
// Kael (Dranx) y Mira quedan como jugadores de prueba para ver la mesa desde otras fichas.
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
    patrick: { email: adminEmail, id: "900000000000000001", username: "Patrick", label: "Patrick" },
    // Plaza que Patrick deja libre cuando cambia de papel (nadie entra con ella).
    lyra: { email: "discord:900000000000000002", id: "900000000000000002", username: "plaza-de-reserva", seat: 1, template: "Vincere" },
    kael: { email: "discord:900000000000000003", id: "900000000000000003", username: "kael", seat: 2, template: "Dranx", label: "Jugador · Dranx (Explorador 02)" },
    mira: { email: "discord:900000000000000004", id: "900000000000000004", username: "mira", seat: 3, character: "Mira Soto", notes: "Ficha nueva: todavía no usa su manzana.", label: "Jugadora · Mira (Explorador 03, ficha nueva)" }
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
    const admin = await startSession(people.patrick, 1);
    await call(admin, { kind: "assign", target: 19, self: true });

    const players = ["lyra", "kael", "mira"], tokens = {};
    for (const key of players) {
      tokens[key] = await startSession(people[key], 1);
      await DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(people[key].seat, people[key].email).run();
    }

    // Vincere y Dranx son personajes del proyecto de Maple; Mira empieza con una ficha nueva.
    const templates = (await call(admin, { kind: "state" })).templates;
    for (const key of ["lyra", "kael"]) {
      const state = await call(admin, { kind: "state" });
      const t = templates.find((x) => x.name === people[key].template);
      await call(admin, { kind: "sheet", player: people[key].seat, rev: state.sheets[people[key].seat].rev, op: "adopt", template: t.id });
    }
    let state = await call(admin, { kind: "state" });
    const mira = state.sheets[3];
    await call(admin, { kind: "sheet", player: 3, rev: mira.rev, op: "profile", name: people.mira.character, notes: people.mira.notes, pv: mira.cur.pv, pma: mira.cur.pma, pe: mira.cur.pe });
    state = await call(admin, { kind: "state" });
    await call(admin, { kind: "sheet", player: 2, rev: state.sheets[2].rev, op: "xp", amount: 120 });
    // Sprites de ejemplo: Vincere y Dranx traen el suyo desde su hoja (lore/apariencias.json); Mira se arma con piezas provisionales.
    const kit = { cuerpo: "cuerpo-humano", cara: "cara-basica", camisa: "camisa-basica", pantalon: "pantalon-basico", calzado: "botas-basicas" };
    for (const [seat, parts, colors] of [[3, { ...kit, pelo: "pelo-largo", arma: "espada-simple", capa: "capa-viaje" }, { pelo: "blanco", ojos: "azul", ropa: "rojo" }]]) {
      await call(tokens.mira, { kind: "sheet", player: seat, rev: (await call(admin, { kind: "state" })).sheets[seat].rev, op: "avatar", avatar: { parts, colors } });
    }

    // Niveles del mundo: Vincere y Dranx en El Lobby, Mira en las Oficinas Abandonadas.
    for (const [key, place] of [["lyra", 1], ["kael", 1], ["mira", 2]]) {
      const seat = people[key].seat;
      state = await call(admin, { kind: "state" });
      await call(admin, { kind: "sheet", player: seat, rev: state.sheets[seat].rev, op: "move", place });
    }

    // Mapa de El Lobby (plano oficial del Nivel 0, lore/niveles/0.json): una zona explorada, un grupo de Virutas que deambula
    // a la vista, otra escondida, un cofre y una puerta. Los Pudercerdos solo salen en la pelea de prueba de abajo.
    const lobby = (await call(admin, { kind: "state", mapPlace: 1 })).map;
    const cells = [];
    for (let y = 2; y <= 11; y++) for (let x = 0; x <= 13; x++) cells.push(y * lobby.cols + x);
    await call(admin, { kind: "map", place: 1, op: "fog", cells, reveal: true });
    const virutaId = state.catalog.creatures.find((c) => c.nombre === "Viruta").id;
    for (const [tokenKind, x, y, extra] of [["enemy", 11, 10, { creature: virutaId }], ["enemy", 12, 10, { creature: virutaId }], ["enemy", 11, 9, { creature: virutaId }], ["enemy", 22, 58, { creature: virutaId, hidden: true }], ["object", 6, 46, { name: "Cofre oxidado" }], ["object", 33, 35, { name: "Puerta de servicio", hidden: true }]]) {
      await call(admin, { kind: "map", place: 1, op: "add", tokenKind, x, y, ...extra });
    }

    // Oficinas Abandonadas: contenedores junto a Mira (ficha en 1,7) y monedas para la máquina.
    await call(admin, { kind: "state", mapPlace: 2 });
    for (const [container, x, y] of [["archivero", 2, 7], ["caja-carton", 2, 8], ["maquina-expendedora", 5, 6]]) {
      await call(admin, { kind: "map", place: 2, op: "add", tokenKind: "container", container, x, y });
    }
    await call(admin, { kind: "map", place: 2, op: "fog", cells: [6 * 24 + 4, 6 * 24 + 5, 6 * 24 + 6, 7 * 24 + 4, 7 * 24 + 5], reveal: true });
    await call(admin, { kind: "sheet", player: 3, rev: (await call(admin, { kind: "state" })).sheets[3].rev, op: "money", amount: 50 });

    // Relaciones de ejemplo con NPCs del grupo: Mira conoce a Alice; Vincere a Brando y a Lycoris.
    const known = (await call(admin, { kind: "state" })).npcs;
    const npc = (name) => known.find((n) => n.name === name).id;
    await call(admin, { kind: "npc", op: "link", npc: npc("Alice"), player: 3, relation: "Amistoso", note: "Compartieron galletas en el Lobby. (Ejemplo de la demo)" });
    await call(admin, { kind: "npc", op: "link", npc: npc("Brando"), player: 1, relation: "Aliado", note: "Acude cuando abres su caja de galletas. (Ejemplo de la demo)" });
    await call(admin, { kind: "npc", op: "link", npc: npc("Lycoris"), player: 1, relation: "Desconfiado", note: "(Ejemplo de la demo)" });

    // Vales de gacha y un Dado de la Segunda Jugada para Vincere y Mira.
    state = await call(admin, { kind: "state" });
    for (const seat of [1, 3]) {
      for (const [g, amount] of [[state.gachas.find((x) => x.name === "Ruleta Especial"), 5], [state.gachas.find((x) => x.name.includes("Rey Mimic")), 3]]) {
        const rev = (await call(admin, { kind: "state" })).sheets[seat].rev;
        await call(admin, { kind: "sheet", player: seat, rev, op: "vales", gacha: g.id, amount, gachaName: g.name });
      }
      await call(admin, { kind: "sheet", player: seat, rev: (await call(admin, { kind: "state" })).sheets[seat].rev, op: "give", item: "dado_segunda", cant: 1 });
    }
    // El DM pide iniciativa a Lyra (que ya tiró) y a Mira (que la tiene pendiente).
    const asked = await call(admin, { kind: "dice", op: "request", players: [1, 3], count: 1, sides: 20, label: "Iniciativa" });
    await call(tokens.lyra, { kind: "dice", request: asked.diceRequests.find((r) => r.player === 1).id });
    await call(admin, { kind: "dice", count: 2, sides: 6, mod: 1, label: "Daño del derrumbe" });

    // Turnos: dos esperan revisión y uno ya fue resuelto.
    const play = async (key, action) => {
      let data = await call(tokens[key], { kind: "act", action, last: 0 });
      const seq = data.turns.at(-1).seq;
      await call(tokens[key], { kind: "roll", seq });
      return seq;
    };
    await play("lyra", "Levanto la linterna e inspecciono con cuidado las huellas húmedas del suelo.");
    const resolved = await play("mira", "Grito para preguntar quién está ahí.");
    await call(admin, { kind: "resolve", seq: resolved, final: "Tu voz regresa en ecos cada vez más débiles. Algo se mueve al otro lado de la esquina.", damage: 7 });

    // Una pelea de prueba en curso: Vincere y Dranx contra dos Pudercerdos. Va sin nivel, así que no ocupa el mapa
    // del Lobby y las Virutas siguen deambulando (en un nivel con pelea en curso se quedan quietas).
    const pud = state.catalog.creatures.find((c) => c.nombre === "Pudercerdo");
    await call(admin, { kind: "fight", op: "create", name: "Prueba: Pudercerdos", mode: "tactica", players: [1, 2], enemies: [{ creature: pud.id, n: 2 }] });
  }

  try {
    await seed();
  } catch (error) {
    console.warn("No se pudieron precargar los datos de demostración:", error.message);
  }

  const page = () => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Modo demostración · Ariadna</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#101110;color:#f4f1e8;font:16px/1.6 system-ui}main{width:min(92vw,560px);padding:40px;border:1px solid #534b30;border-radius:16px;background:#181915}b{color:#f3cf64;letter-spacing:.25em}a{display:block;margin:10px 0;padding:14px 18px;border-radius:8px;background:#f3cf64;color:#161715;font-weight:700;text-decoration:none}small{color:#c3b995}</style>
<main><img src="/media/marca.webp" alt="" width="96" height="96" style="display:block;margin-bottom:12px"><b>ARIADNA</b><h1>Modo demostración</h1><p>Entra sin Discord con datos de ejemplo. Solo funciona en tu computadora.</p>
<a href="/dev/login?as=patrick&papel=jugador">Patrick · jugar con Vincere</a>
<a href="/dev/login?as=patrick&papel=dm">Patrick · dirigir como DM provisional</a>
<p style="margin:18px 0 4px">Otros jugadores de prueba, para ver la mesa desde otras fichas:</p>
${Object.entries(people).filter(([key, p]) => p.label && key !== "patrick").map(([key, p]) => `<a href="/dev/login?as=${key}">${p.label}</a>`).join("")}
<small>Para borrar los datos de ejemplo ejecuta <code>npm run dev:reset</code>.</small></main></html>`, { headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" } });

  return {
    async handle(request) {
      const url = new URL(request.url);
      if (url.pathname === "/dev") return page();
      if (url.pathname !== "/dev/login") return null;
      const person = people[url.searchParams.get("as")];
      if (!person?.label) return new Response("Perfil desconocido", { status: 404 });
      // Patrick cambia de papel: su cuenta pasa a la plaza de Vincere (1) o a la de DM 1 (19), y la otra queda en reserva.
      const papel = url.searchParams.get("papel");
      if (person === people.patrick && (papel === "dm" || papel === "jugador")) {
        const [mine, other] = papel === "dm" ? [19, 1] : [1, 19];
        await DB.batch([
          DB.prepare("DELETE FROM seats WHERE seat IN (1,19)"),
          DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(mine, people.patrick.email),
          DB.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").bind(other, people.lyra.email)
        ]);
      }
      const token = await startSession(person, 30);
      const headers = new Headers({ Location: "/", "Cache-Control": "no-store" });
      headers.append("Set-Cookie", `${cookieName}=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
      return new Response(null, { status: 303, headers });
    }
  };
}

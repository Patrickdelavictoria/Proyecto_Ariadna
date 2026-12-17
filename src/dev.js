// Modo demostración, SOLO para desarrollo local (npm run dev).
// Permite entrar sin Discord y precarga una partida de prueba. La cuenta principal es la de Patrick
// (administración): juega con Vincere o dirige como DM provisional, y cambia de papel con un clic.
// Kael (Dranx) y Mira quedan como jugadores de prueba para ver la mesa desde otras fichas.
// Nunca se activa en producción: exige DEV_LOGIN=1, NODE_ENV distinto de "production" y que
// tanto el servidor como PUBLIC_URL apunten a localhost.
import crypto from "node:crypto";
import { racialesDe } from "./raciales.js";
import { cripta } from "./cripta.js";
import { radioDe, habilitarPruebas } from "./maps.js";
import resultados from "./efectos-lab.json" with { type: "json" };

const escLab = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const etiquetas = {verificada:"Verificada", parcial:"Parcial", pendiente:"Pendiente"};
export function tarjetaRaza(raza) {
  const lista = racialesDe(raza).map(a => ({a, prueba:resultados[a.codigo] || {estado:"pendiente", efectos:[]}}));
  const n = lista.filter(v => v.prueba.estado === "verificada").length;
  const estado = !lista.length || lista.every(v=>!v.prueba.efectos.length) ? "pendiente" : n===lista.length ? "verificada" : "parcial";
  const nombre = escLab(raza);
  return `<article class="${estado}"><button name="raza" value="${nombre}">${nombre}<small>${lista.length ? etiquetas[estado]+" · "+n+"/"+lista.length : "Sin habilidades"}</small></button>
    ${lista.length ? `<details><summary>Habilidades</summary>${lista.map(({a,prueba})=>`<p class="${prueba.estado}"><b>${escLab(a.name)}</b><small>${a.pasiva?"Pasiva":"Activa"} · ${etiquetas[prueba.estado]}</small><small>${escLab(prueba.efectos.join(", ")||"Sin efecto aislado en esta prueba")}</small>${a.nota||prueba.motivo?`<small>${escLab(a.nota||prueba.motivo)}</small>`:""}</p>`).join("")}</details>`:""}
  </article>`;
}
import { addItem, applyOp, current, newSheet, norm, sheetFromTemplate } from "./rules.js";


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

// Ficha lista para probar una raza: nivel y estadísticas parejas, con su raza, sus habilidades y algunas curas.
export function fichaDePrueba(raza, nivel, lore) {
  const s = newSheet(), race = [...lore.races.values()].find((r) => norm(r.name) === norm(raza));
  delete s.creacion;
  s.name = raza; s.nivel = nivel;
  for (const k of Object.keys(s.stats)) s.stats[k] = 10 + nivel;
  // Lo que algunas razas necesitan para lucir sus habilidades, y un arma y curas para todas.
  if (raza === "Rakun") s.estructuras = [{ id: "torre", nombre: "Torre", max: 300, defensa: 30, viva: false }];
  if (raza === "Hobbit") s.inv.push({ uid: "tributo", item: "custom", cant: 3, custom: { id: "custom", nombre: "Tributo Dorado", rango: "4", tipo: "Comida", slot: "", bonos: [], habilidades: [], pasivas: [] } });
  for (const re of [/^Curitas/, /^Barrita Energ/]) { const it = [...lore.items.values()].find((i) => re.test(i.nombre)); if (it) addItem(s, it, 5); }
  current(s, lore);
  s.offer = [race.id];
  applyOp(s, { op: "choose", race: race.id }, { dm: false, lore });
  const muestra = lore.chibi?.muestras?.[race.name];
  if (muestra) {
    s.avatar = {parts:{...muestra.parts,...lore.chibi.plantillas[race.name].parts},colors:{...muestra.colors,...lore.chibi.plantillas[race.name].colors}};
    s.vista = "/media/vistas/" + race.id.replace("_","-") + ".png";
  }
  current(s, lore);
  return s;
}

export const PRUEBA = "discord:900000000000000005", RIVAL = "discord:900000000000000006";
export async function setupDemo({ DB, app, origin, adminEmail, soloLab = false }) {
  habilitarPruebas(cripta());
  const people = {
    patrick: { email: adminEmail, id: "900000000000000001", username: "Patrick", label: "Patrick" },
    // Plaza que Patrick deja libre cuando cambia de papel (nadie entra con ella).
    lyra: { email: "discord:900000000000000002", id: "900000000000000002", username: "plaza-de-reserva", seat: 1, template: "Vincere" },
    kael: { email: "discord:900000000000000003", id: "900000000000000003", username: "kael", seat: 2, template: "Dranx", label: "Jugador · Dranx (Explorador 02)" },
    mira: { email: "discord:900000000000000004", id: "900000000000000004", username: "mira", seat: 3, character: "Mira Soto", notes: "Ficha nueva: todavía no usa su manzana.", label: "Jugadora · Mira (Explorador 03, ficha nueva)" },
    // Cambia de raza desde /dev/razas. Su ficha es desechable: no toca la de nadie más.
    prueba: { email: PRUEBA, id: "900000000000000005", username: "pruebas", seat: 4 },
    // El rival del laboratorio: lo juega la máquina o quien prueba, cambiando de lado con /dev/lado.
    rival: { email: RIVAL, id: "900000000000000006", username: "rival-de-pruebas", seat: 5 }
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
    if (soloLab) return DB.prepare("INSERT INTO seats(seat,email) VALUES(19,?)").bind(adminEmail).run();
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
    // Mira conserva el humano básico hasta completar el tutorial.
    // Niveles del mundo: Vincere y Dranx en El Lobby, Mira en las Oficinas Abandonadas.
    for (const [key, place] of [["lyra", 1], ["kael", 1], ["mira", 2]]) {
      const seat = people[key].seat;
      state = await call(admin, { kind: "state" });
      await call(admin, { kind: "sheet", player: seat, rev: state.sheets[seat].rev, op: "move", place });
    }

    // La demo usa la misma acción de remodelación que el DM.
    for(const player of [1,2]){
      const rev=(await call(admin,{kind:"state"})).sheets[player].rev;
      await call(admin,{kind:"sheet",player,rev,op:"money",amount:60});
    }
    const base = (await call(admin, {kind:"state",mapPlace:1})).map;
    await call(admin,{kind:"map",place:1,op:"sectores",rev:base.rev});

    const ampliado=(await call(admin,{kind:"state",mapPlace:1})).map;
    await call(admin,{kind:"map",place:1,op:"campamento",rev:ampliado.rev});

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

    // Una pelea de prueba en curso: Dranx contra dos Pudercerdos. Vincere queda libre para explorar y hablar. Va sin nivel, así que no ocupa el mapa
    // del Lobby y las Virutas siguen deambulando (en un nivel con pelea en curso se quedan quietas).
    const pud = state.catalog.creatures.find((c) => c.nombre === "Pudercerdo");
    await call(admin, { kind: "fight", op: "create", name: "Prueba: Pudercerdos", mode: "tactica", players: [2], enemies: [{ creature: pud.id, n: 2 }] });
  }

  try {
    await seed();
  } catch (error) {
    if (soloLab) throw error;
    console.warn("No se pudieron precargar los datos de demostración:", error.message);
  }

  // Jugador de pruebas con la raza elegida, en su propia sala y, si se pide, ya peleando contra dos criaturas o contra otra raza.
  // «personaje»: en vez de una ficha pareja, una copia de uno de los 12 personajes ya hechos (para pruebas).
  async function probarRaza({ raza, nivel, contra, manual, personaje }) {
    if (personaje) nivel = Math.max(1, personaje.nivel || 0); // el rival, a su altura
    const { lore } = app;
    const sql = (q, ...a) => DB.prepare(q).bind(...a), { email, seat } = people.prueba, rival = people.rival;
    for (const p of [people.prueba, rival]) if (!(await sql("SELECT 1 FROM seats WHERE seat=? OR email=?", p.seat, p.email).first())) await sql("INSERT INTO seats(seat,email) VALUES(?,?)", p.seat, p.email).run();
    const place = (await sql("SELECT id FROM places WHERE code='PRUEBAS'").first())?.id ?? (await sql("INSERT INTO places(code,name,updated) VALUES('PRUEBAS','Cripta de los cuatro fosos',1)").run()).meta.last_row_id;
    const boss = await sql("SELECT email FROM seats WHERE seat=19").first(), dm = await startSession({ ...Object.values(people).find((p) => p.email === boss?.email) }, 1);
    for (const f of (await sql("SELECT DISTINCT f.id FROM fights f, json_each(f.state,'$.seats') s WHERE f.status<>'end' AND s.value IN (?,?)", seat, rival.seat).all()).results) await call(dm, { kind: "fight", op: "cancel", fight: f.id });
    const poner = async (p, sheet) => {
      const { rev } = await sql("SELECT coalesce(max(rev),0) rev FROM character_events WHERE player=?", p).first();
      await sql("INSERT INTO character_events(player,rev,sheet,message,actor,created) VALUES(?,?,?,?,19,?)", p, rev + 1, JSON.stringify({ ...sheet, place }), "Ficha de pruebas · " + sheet.name, Date.now()).run();
    };
    await poner(seat, personaje ? { ...sheetFromTemplate(personaje), cur: null, dead: false } : fichaDePrueba(raza, nivel, lore));
    const otra = contra === "criaturas" || contra === "nadie" ? null : lore.raceByName.get(norm(contra));
    if (otra) await poner(rival.seat, fichaDePrueba(otra.name, nivel, lore));
    else if (soloLab) {
      // Una prueba en solitario no debe conservar al oponente de la anterior.
      const prev=await sql("SELECT rev,sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1",rival.seat).first();
      if(prev && JSON.parse(prev.sheet).place===place)
        await sql("INSERT INTO character_events(player,rev,sheet,message,actor,created) VALUES(?,?,?,?,19,?)",rival.seat,prev.rev+1,JSON.stringify({...JSON.parse(prev.sheet),place:null}),"Fin de la prueba",Date.now()).run();
    }
    const mapa=(await call(dm, { kind: "state", mapPlace: place })).map;
    // Actualiza solo la sala vacía de demos anteriores. Respeta mapas editados.
    if(mapa.cols===24 && mapa.rows===14 && await sql("SELECT 1 FROM maps WHERE place=? AND coalesce(tiles,'')='' AND coalesce(props,'')=''",place).first())
      await call(dm,{kind:"map",op:"import",place,rev:mapa.rev,plan:cripta()});
    await call(dm, { kind: "map", place, op: "fog", all: true, reveal: true });
    if (contra === "nadie") return;
    const base = { kind: "fight", op: "create", name: "Prueba: " + (personaje?.name || raza), mode: "tactica", place, players: [seat], auto: true };
    const pud = [...lore.creatures.values()].find((c) => c.nombre === "Pudercerdo");
    const jefe = [...lore.creatures.values()].find(c=>radioDe(c) && contra==="jefe-"+c.id);
    await call(dm, otra ? { ...base, rivals: [rival.seat], bots: manual ? [] : [rival.seat] } : { ...base, enemies: [{ creature: jefe?.id ?? pud.id, n: jefe ? 1 : 2, nivel }] });
  }
  const razas = () => [...app.lore.races.values()].map((r) => r.name);
  const jefes = () => [...app.lore.creatures.values()].filter(radioDe).map(c=>`<option value="jefe-${c.id}">${radioDe(c)===4?"Jefe":"Semijefe"} · ${escLab(c.nombre)}</option>`).join("");
  const pageRazas = () => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Probar razas y personajes · Ariadna</title>
<style>body{margin:0;background:#101110;color:#f4f1e8;font:16px/1.5 system-ui}main{max-width:760px;margin:auto;padding:24px 16px}h1{margin:0 0 6px}label{display:inline-block;margin:10px 14px 10px 0}select{display:block;font:inherit;min-height:44px;background:#24251f;color:inherit;border:1px solid #534b30;border-radius:8px;padding:0 10px}div{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:12px}button{min-height:48px;font:600 16px system-ui;background:#f3cf64;color:#161715;border:0;border-radius:8px;cursor:pointer}a{color:#f3cf64}
.verificada{--tono:#80e3b0}.parcial{--tono:#ffcf78}.pendiente{--tono:#ffa599}
article{background:#202320;border-radius:9px;overflow:hidden;align-self:start}
article button{width:100%;background:var(--tono);padding:10px 4px}
small{display:block;font:13px/1.45 system-ui}
summary{padding:8px;cursor:pointer;text-align:center;font-size:14px}
details p{margin:8px;border-top:1px solid #454942;padding:8px 0;font-size:14px}
b,details small:first-of-type{color:var(--tono)}select{max-width:100%}label{max-width:100%}
</style>
<main>${soloLab?'<a href="/inicio">← Elegir espacio</a>':""}<h1>Probar razas y personajes</h1><p>Cripta de los cuatro fosos · 30 × 30 · Galerías, faroles y nave central para jefes.</p><p>Toca una raza o un personaje para jugar con él. Cada vez empieza con una ficha nueva que no afecta a nadie.</p>
<form action="/dev/login" ${soloLab?'method="post"':""}><input type="hidden" name="as" value="prueba"><label>Nivel<select name="nivel">${[1, 5, 10, 20, 50].map((n) => `<option${n === 5 ? " selected" : ""}>${n}</option>`).join("")}</select></label>
<label>Pelear contra<select name="contra"><option value="criaturas">Dos criaturas</option><option value="nadie">Nadie (solo caminar)</option>${jefes()}${razas().map((r) => `<option>${r}</option>`).join("")}</select></label>
<label>Si es otra raza, la juega<select name="rival"><option value="auto">La máquina (automático)</option><option value="manual">Tú (manual: cambias de lado con un botón)</option></select></label>
<p><b class="verificada">Verificada</b> · Todas mostraron efecto en combate o en la ficha. <b class="parcial">Parcial</b> · Quedan pruebas o reglas por confirmar. <b class="pendiente">Pendiente</b> · Sin efecto comprobado o sin carta.</p>
<p>El contador indica habilidades verificadas sobre el total. Abre «Habilidades» para consultar el último ensayo con recursos de prueba. No cubre todas las condiciones de la carta.</p>
<div>${razas().map(tarjetaRaza).join("")}</div>
<h2>O juega con un personaje ya hecho</h2><p>Una copia de su ficha, con la vida, el maná y la energía llenos: lo que pase aquí no cambia el original. El rival o las criaturas tendrán su mismo nivel (mínimo 1).</p>
<div>${[...app.lore.characters.values()].map((c) => `<button name="personaje" value="${c.id}">${c.name}${c.raza || c.razaConfirmada ? " · " + (c.raza || c.razaConfirmada) : ""}</button>`).join("")}</div></form><p>Contra otra raza, en automático el rival se mueve, ataca y esquiva solo. En manual, el botón «Jugar con el rival» de abajo a la izquierda te pasa a su lado, y «Volver a tu personaje» te devuelve. ${soloLab?'':'<a href="/dev">Volver a los perfiles</a>'}</p></main></html>`, { headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" } });

  const page = () => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Modo demostración · Ariadna</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#101110;color:#f4f1e8;font:16px/1.6 system-ui}main{width:min(92vw,560px);padding:40px;border:1px solid #534b30;border-radius:16px;background:#181915}b{color:#f3cf64;letter-spacing:.25em}a{display:block;margin:10px 0;padding:14px 18px;border-radius:8px;background:#f3cf64;color:#161715;font-weight:700;text-decoration:none}small{color:#c3b995}</style>
<main><img src="/media/marca.webp" alt="" width="96" height="96" style="display:block;margin-bottom:12px"><b>ARIADNA</b><h1>Modo demostración</h1><p>Entra sin Discord con datos de ejemplo. Solo funciona en tu computadora.</p>
<a href="/dev/login?as=patrick&papel=jugador">Patrick · jugar con Vincere</a>
<a href="/dev/login?as=patrick&papel=dm">Patrick · dirigir como DM provisional</a>
<p style="margin:18px 0 4px">Otros jugadores de prueba, para ver la mesa desde otras fichas:</p>
${Object.entries(people).filter(([key, p]) => p.label && key !== "patrick").map(([key, p]) => `<a href="/dev/login?as=${key}">${p.label}</a>`).join("")}
<p style="margin:18px 0 4px">Para buscar fallos:</p><a href="/dev/razas">Probar cualquiera de las 50 razas o de los 12 personajes</a>
<small>Para borrar los datos de ejemplo ejecuta <code>npm run dev:reset</code>.</small></main></html>`, { headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" } });

  return {
    async handle(request) {
      const url = new URL(request.url);
      if (url.pathname === "/dev") return page();
      if (url.pathname === "/dev/razas") return pageRazas();
      // Laboratorio en modo manual: cambia entre tu personaje y el rival sin rehacer las fichas ni la pelea.
      const lado = url.pathname === "/dev/lado" && { prueba: people.prueba, rival: people.rival }[url.searchParams.get("a")];
      if (url.pathname !== "/dev/login" && !lado) return null;
      const person = lado || people[url.searchParams.get("as")];
      if (person === people.prueba && !lado) {
        const personaje = app.lore.characters.get(url.searchParams.get("personaje")) || app.lore.characters.get(Number(url.searchParams.get("personaje")));
        const raza = personaje?.name || app.lore.raceByName.get(norm(url.searchParams.get("raza")))?.name, nivel = Number(url.searchParams.get("nivel") || 5);
        if (!raza || !Number.isInteger(nivel) || nivel < 1 || nivel > 100) return new Response("Elige una raza en /dev/razas", { status: 400 });
        await probarRaza({ raza, nivel, personaje, contra: url.searchParams.get("contra") || "criaturas", manual: url.searchParams.get("rival") === "manual" });
      } else if (!lado && !person?.label) return new Response("Perfil desconocido", { status: 404 });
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

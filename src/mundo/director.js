// El director: decide el ritmo de cada jugador y si es momento de que pase algo. No toca la base de datos ni el mapa.
// Con la misma semilla, el mismo ritmo guardado y el mismo contexto decide siempre lo mismo.
//
// Ritmo: calma → tensión → peligro → recuperación → calma. La tensión sube al explorar (más deprisa lejos del
// campamento y en sectores peligrosos) y baja al quedarse quieto o al volver. Cada fase dice cuánto se espera entre
// dos acontecimientos y qué intensidad admite. En recuperación no pasa nada. La espera cuenta desde que acaba el
// anterior, salvo en peligro, donde se pueden juntar.
import { azar, barajar, entre } from "./azar.js";
import { enZona } from "./lugar.js";

export const ritmoNuevo = (now, semilla, jugador, cfg) => ({ fase: "calma", desde: now, hasta: now + entre(azar(semilla, jugador, "inicio"), cfg.fases.calma.dura_s) * 1000, tension: 0, explorado: 0, sesion: 0, ultimo: now, previo: "", golpe: false, pelea: 0, mov: 0, visto: now, n: 0 });

const cambiar = (r, fase, now, cfg, rnd) => Object.assign(r, { fase, desde: now, hasta: now + entre(rnd, cfg.fases[fase].dura_s) * 1000, golpe: false });

// Motivo por el que un evento no puede salir ahora, o "" si puede. Sirve también para explicárselo al DM.
export function impedimento(def, { ctx, fase, cfg, historial, activos, now }) {
  const c = def.condiciones, h = historial.jugador.get(def.id), fuera = (t, v) => t && (v === null || v === undefined || v < t[0] || v > t[1]);
  const [lo, hi] = cfg.fases[fase].intensidad;
  if (!def.activo) return "desactivado";
  if (def.intensidad < lo || def.intensidad > hi) return "intensidad fuera de la fase";
  if (c.niveles && !c.niveles.includes(ctx.code)) return "otro nivel";
  if (c.sectores && !c.sectores.includes(ctx.sector)) return "otro sector";
  if (c.fases && !c.fases.includes(fase)) return "otra fase";
  if (fuera(c.campamento, ctx.campamento ?? 1000)) return "distancia al campamento";
  if (fuera(c.explorado_s, ctx.sesion / 1000)) return "poco tiempo explorando";
  if (fuera(c.peligro, ctx.peligro)) return "nivel de peligro";
  if (fuera(c.salud, ctx.salud)) return "salud";
  if (fuera(c.energia, ctx.energia)) return "energía";
  if (fuera(c.jugadores_cerca, ctx.cerca)) return "jugadores cerca";
  if (fuera(c.enemigos_cerca, ctx.enemigos)) return "enemigos cerca";
  if (c.sin_pelea_s && ctx.ultimaPelea && now - ctx.ultimaPelea < c.sin_pelea_s * 1000) return "pelea reciente";
  if (c.suelo && !c.suelo.includes(ctx.ambiente.suelo)) return "otro suelo";
  if (c.bruma !== undefined && c.bruma !== ctx.ambiente.bruma) return "bruma";
  if (c.luz !== undefined && c.luz !== ctx.ambiente.luz) return "luz";
  if (c.tutorial !== undefined && c.tutorial !== ctx.tutorial) return "tutorial";
  if (c.estados && !c.estados.some((e) => ctx.estados.includes(e))) return "falta un estado";
  if (c.sin_estados && c.sin_estados.some((e) => ctx.estados.includes(e))) return "estado incompatible";
  if (c.requiere && !c.requiere.every((m) => historial.marcas.has(m))) return "falta una decisión anterior";
  if (c.evita && c.evita.some((m) => historial.marcas.has(m))) return "una decisión anterior lo impide";
  if (def.maximo && h?.veces >= def.maximo) return "ya lo vivió";
  if (h && now - h.ultimo < def.enfriamiento_s * 1000) return "enfriamiento del jugador";
  const l = def.enfriamiento_lugar_s && historial.lugar.get(def.id + "@" + (def.alcance === "nivel" ? "" : ctx.sector));
  if (l && now - l < def.enfriamiento_lugar_s * 1000) return "enfriamiento del lugar";
  if (def.alcance !== "personal" && ctx.peleaEnNivel) return "hay una pelea en el nivel";
  if (activos.some((a) => a.jugador === ctx.jugador && def.alcance === "personal")) return "ya vive otro";
  const choca = activos.find((a) => chocan(def, a, ctx));
  return choca ? "choca con " + choca.evento : "";
}
// Dos sucesos chocan si se excluyen (o comparten grupo, o son el mismo) y alguien podría vivir los dos a la vez.
export function chocan(def, a, { jugador, sector }) {
  const mismo = a.evento === def.id || !!def.grupo && a.grupo === def.grupo || def.excluye.includes(a.evento) || a.excluye.includes(def.id);
  if (!mismo) return false;
  if (def.alcance === "personal" && a.alcance === "personal") return a.jugador === jugador;
  return def.alcance === "nivel" || a.alcance === "nivel" || a.sector === sector;
}

// Un pulso para un jugador. Devuelve su ritmo nuevo, los eventos que ganaron su tirada (en orden) y por qué no los demás.
export function pulso({ ritmo, ctx, cfg, defs, historial, activos, now, semilla }) {
  const r = { ...ritmo, n: ritmo.n + 1, visto: now }, rnd = azar(semilla, ctx.jugador, "pulso", r.n);
  const nada = (motivo) => ({ ritmo: r, salen: [], motivo, descartes: {} });
  // Tras una ausencia larga se vuelve a empezar en calma y con un margen antes del primer acontecimiento.
  if (now - ritmo.visto > cfg.descanso_min * 60e3) { cambiar(r, "calma", now, cfg, rnd); Object.assign(r, { tension: 0, sesion: 0, ultimo: now, x: ctx.x, y: ctx.y }); return nada("acaba de volver"); }
  const pasado = Math.min(now - ritmo.visto, cfg.pulso_s * 3000), minutos = pasado / 60e3;
  if (r.x !== ctx.x || r.y !== ctx.y || r.place !== ctx.place) Object.assign(r, { x: ctx.x, y: ctx.y, place: ctx.place, mov: now });
  const explorando = now - r.mov < cfg.quieto_s * 1000 && ctx.campamento !== 0 && !ctx.enPelea;
  if (explorando) {
    r.explorado += pasado; r.sesion += pasado;
    r.tension += cfg.sube_min * minutos * (.15 + Math.min(1.1, (ctx.campamento ?? 50) / 60)) * (.6 + .2 * ctx.peligro) * (ctx.cerca ? .85 : 1);
  } else r.tension -= (ctx.campamento === 0 ? cfg.baja_campamento_min : cfg.baja_quieto_min) * minutos;
  r.tension = Math.min(100, Math.max(0, r.tension));

  if (ctx.ultimaPelea > ritmo.visto) r.pelea = ctx.ultimaPelea;
  const tenso = r.fase === "tension" || r.fase === "peligro", vencida = now >= r.hasta;
  if (ctx.enPelea) { r.pelea = now; r.ultimo = now; return nada("en pelea"); }
  if (r.pelea && r.pelea >= r.desde) { cambiar(r, "recuperacion", now, cfg, rnd); r.pelea = 0; r.tension = 0; }
  else if (tenso && (ctx.campamento === 0 || ctx.salud < cfg.herido)) { cambiar(r, "recuperacion", now, cfg, rnd); r.tension = 0; }
  else if (r.fase === "calma" && vencida && r.tension >= cfg.umbral_tension) cambiar(r, "tension", now, cfg, rnd);
  else if (r.fase === "tension" && vencida && r.tension >= cfg.umbral_peligro) cambiar(r, "peligro", now, cfg, rnd);
  else if (r.fase === "tension" && vencida && r.tension < cfg.umbral_tension / 2) cambiar(r, "calma", now, cfg, rnd);
  else if (r.fase === "peligro" && (vencida || r.golpe && !activos.some((a) => a.jugador === ctx.jugador || a.jugadores.includes(ctx.jugador)))) { cambiar(r, "recuperacion", now, cfg, rnd); r.tension = 0; }
  else if (r.fase === "recuperacion" && vencida) cambiar(r, "calma", now, cfg, rnd);

  if (ctx.muerto) return nada("caído");
  if (ctx.creando) return nada("creando su personaje");
  if (!explorando) return nada(ctx.campamento === 0 ? "en el campamento" : "quieto");
  const espera = cfg.fases[r.fase].espera_s;
  if (!espera) return nada("fase de " + r.fase);
  if (activos.filter((a) => a.alcance !== "personal").length >= cfg.por_nivel) return nada("demasiados a la vez en el nivel");
  if (r.fase !== "peligro" && activos.some((a) => (a.alcance === "personal" ? a.jugador === ctx.jugador : a.jugadores.includes(ctx.jugador) && (!a.zona || enZona(a.zona, ctx))))) { r.ultimo = now; return nada("vive otro"); }
  // La ocasión crece desde la espera mínima hasta la máxima, donde ya es segura.
  const t = (now - r.ultimo) / 1000, ocasion = t < espera[0] ? 0 : Math.min(1, (t - espera[0]) / Math.max(1, espera[1] - espera[0])) ** 2;
  if (rnd() >= ocasion) return nada(ocasion ? "aún no toca" : "hace poco del último");
  const posibles = [], descartes = {}, ambito = { ctx: { ...ctx, sesion: r.sesion }, fase: r.fase, cfg, historial, activos, now };
  for (const def of defs.values()) { const no = impedimento(def, ambito); if (no) descartes[def.id] = no; else posibles.push(def); }
  // Primero la prioridad. A igual prioridad, un orden al azar. Lo ya vivido y lo último que salió pierden fuerza.
  const orden = barajar(rnd, posibles).sort((a, b) => b.prioridad - a.prioridad), salen = [];
  for (const def of orden) {
    const veces = historial.jugador.get(def.id)?.veces || 0;
    const p = def.probabilidad * Math.max(cfg.novedad_minima, cfg.novedad ** veces) * (r.previo === def.id ? .3 : 1);
    if (rnd() < p) salen.push(def); else descartes[def.id] = "no salió en la tirada";
  }
  return { ritmo: r, salen, motivo: salen.length ? "" : posibles.length ? "ninguno salió" : "ninguno cumple", descartes };
}
// Apunta en el ritmo que ese jugador vivió algo, y lo que eso le tensa o le calma.
export const vivir = (r, def, now) => ({ ...r, ultimo: now, previo: def.id, golpe: r.golpe || def.intensidad >= 2, tension: Math.min(100, Math.max(0, r.tension + (def.tension || 0))) });

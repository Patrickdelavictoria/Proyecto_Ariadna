// Constantes y ayudas del motor de combate que no dependen de una pelea concreta.
import crypto from "node:crypto";
import { BASIC } from "../rules.js";

export const MAX_FIGHTERS = 40;
export const MAX_LOG = 300, MAX_ESTADOS = 40, DIA = 864e5;
export const DESVIO = { azar: "al azar", cercano: "al más cercano" };
export const ATAQUES = ["fisico", "magico", "mixto", "verdadero"];
// Elementos que chocan al infundir un arma viva.
export const OPUESTOS = [["fuego", "agua"], ["fuego", "hielo"], ["luz", "oscuridad"], ["tierra", "viento"], ["tierra", "aire"], ["agua", "electricidad"]];

export class FightError extends Error {}
export const fail = (m) => { throw new FightError(m); };
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
export const elems = (v) => norm(v).split(/[,/]/).map((x) => x.trim()).filter(Boolean);
// Resistencias, debilidades e inmunidades tal como las escriben las cartas: «Fuego», «Daño de Agua», «20% de reducción al daño físico».
export const RELLENO = new Set("de del la el los las al a y e dano danos ataque ataques elemento elementos elemental resistencia resistente reduccion debilidad debil recibe aumentado inmune inmunidad contra frente no estado".split(" "));
export function defensas(list) {
  return norm(list).split(/[,/]/).map((s) => {
    const keys = s.replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w && !RELLENO.has(w)).map((w) => (/^electric/.test(w) ? "electricidad" : w));
    return { pct: Number(/(\d+(?:\.\d+)?)\s*%/.exec(s)?.[1]) || null, fisico: keys.some((k) => /^fisic/.test(k)), magico: keys.some((k) => /^magi/.test(k)), elems: keys.filter((k) => !/^(fisic|magi)/.test(k)) };
  }).filter((d) => d.fisico || d.magico || d.elems.length);
}
export const afecta = (d, tipo, els) => (d.elems.length ? d.elems.some((k) => els.includes(k)) : (d.fisico && tipo === "fisico") || (d.magico && tipo === "magico"));
export const pick = (l) => l[crypto.randomInt(l.length)];
export const chance = (p) => crypto.randomInt(10000) < p * 100;
export const isWeapon = (a) => String(a.id || "").startsWith("arma-");
export const isBasic = (a) => a.id === BASIC.id;
export const claveDe = (a) => a.clave || a.id; // las variantes de una habilidad comparten recarga y usos
export const turnsText = (n) => (n >= 99 ? "" : " (" + n + " turno" + (n > 1 ? "s" : "") + ")");
// Estados que duran días o meses (el debilitamiento del Fénix, la inconsciencia del Arashigarasu…): sobreviven al combate y se guardan en la ficha.
export const caduca = (s) => { const d = new Date(); if (s.meses) d.setMonth(d.getMonth() + s.meses); return d.getTime() + (s.dias || 0) * DIA; };
export const duradero = (s) => s.caduca > Date.now();

// Da a una pieza las funciones que usa de otras. Si la otra pieza aún no se ha armado,
// entrega un puente que la llama cuando ya exista (todas existen antes de jugar).
export function enlaces(M) {
  const pide = (M.pide ||= new Set());
  return new Proxy({}, { get: (_, k) => { pide.add(k); return typeof M[k] === "function" ? M[k] : (...a) => M[k](...a); } });
}
// Tras armar todas las piezas: cada función pedida tiene que existir.
export function comprobarEnlaces(M) {
  for (const k of M.pide || []) if (typeof M[k] !== "function") throw new Error("Motor: ninguna pieza define «" + String(k) + "»");
}

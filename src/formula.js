// Evaluador de fórmulas del sistema de reglas (portado del proyecto de Maple).
// Es un intérprete propio: nunca usa eval ni new Function, así una fórmula escrita
// por un DM no puede ejecutar código. Admite números, dados (1d6, d20), + - * / %,
// comparaciones, && || ! ?:, funciones d(), dd(), min(), max(), floor(), round(),
// ceil(), abs() y variables en mayúsculas (FUE, PV, NIVEL, DMG, A.AGI, B.DEFF…).
//
// Azar por evaluación (Ariadna Core, fase 1): evaluate() acepta una fuente de enteros
// opcional, azar(n) → entero en [0, n). Sin ella se usa crypto.randomInt como siempre.
// La fórmula compilada se comparte entre mesas, pero el azar viaja con cada evaluación,
// así dos mesas que usan la misma fórmula nunca se roban tiradas.
import crypto from "node:crypto";

const MAX_LEN = 300;
const ident = /^[A-Z][A-Z0-9_]{0,11}$/;

// Cada función recibe primero el contexto de la evaluación (c.rolls, c.azar).
const funcs = {
  d: (c, n) => roll(c, 1, n),
  dd: (c, k, n) => roll(c, k, n),
  min: (_, ...v) => Math.min(...v),
  max: (_, ...v) => Math.max(...v),
  floor: (_, x) => Math.floor(x),
  round: (_, x) => Math.round(x),
  ceil: (_, x) => Math.ceil(x),
  abs: (_, x) => Math.abs(x)
};

// Fuente por defecto: la de siempre.
export const azarDelSistema = (n) => crypto.randomInt(n);

function roll(c, k, n) {
  k = Math.max(1, Math.min(100, Math.floor(k) || 1));
  n = Math.max(1, Math.min(1000, Math.floor(n) || 1));
  const azar = c.azar || azarDelSistema;
  const each = Array.from({ length: k }, () => {
    const v = azar(n);
    if (!Number.isInteger(v) || v < 0 || v >= n) throw Error(`la fuente de azar dio ${v} para un d${n}`);
    return 1 + v;
  });
  const total = each.reduce((a, b) => a + b, 0);
  c.rolls?.push(k === 1 ? `d${n}=${total}` : `${k}d${n}=${each.join("+")}`);
  return total;
}

// Fuente que entrega una lista fija de caras (1..n), para ensayos y repeticiones.
// Falla si se pide un dado de más o si una cara no cabe en el dado pedido.
// consumidas() dice cuántas se usaron; quedan() cuántas sobran.
export function azarDeLista(caras) {
  const lista = [...caras];
  let i = 0;
  const azar = (n) => {
    if (i >= lista.length) throw Error(`se pidió un d${n} de más (había ${lista.length} preparados)`);
    const cara = lista[i++];
    if (!Number.isInteger(cara) || cara < 1 || cara > n) throw Error(`la tirada ${i} preparada (${cara}) no cabe en un d${n}`);
    return cara - 1;
  };
  azar.consumidas = () => i;
  azar.quedan = () => lista.length - i;
  return azar;
}

// Fuente reproducible a partir de una semilla entera (mulberry32). Dos fuentes con la misma
// semilla dan la misma secuencia; no sirve para nada que deba ser secreto.
export function azarDeSemilla(semilla) {
  let t = Number(semilla) >>> 0;
  return (n) => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    const u = ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    return Math.floor(u * n);
  };
}

function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    let m;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = /^(\d*)[dD](\d+)(?![\w(])/.exec(rest))) { out.push({ t: "dice", k: Number(m[1] || 1), n: Number(m[2]) }); i += m[0].length; continue; }
    if ((m = /^\d+(\.\d+)?/.exec(rest))) { out.push({ t: "num", v: Number(m[0]) }); i += m[0].length; continue; }
    if ((m = /^[A-Za-z_]\w*/.exec(rest))) { out.push({ t: "id", v: m[0] }); i += m[0].length; continue; }
    if ((m = /^(===|!==|==|!=|>=|<=|&&|\|\||[-+*/%<>!?:(),.])/.exec(rest))) { out.push({ t: "op", v: m[0] }); i += m[0].length; continue; }
    throw Error(`carácter no permitido «${rest[0]}» en: ${src}`);
  }
  return out;
}

function parse(src) {
  const tokens = tokenize(src);
  let pos = 0;
  const peek = (v) => tokens[pos]?.t === "op" && tokens[pos].v === v;
  const take = (v) => {
    if (!peek(v)) throw Error(`falta «${v}» en: ${src}`);
    pos++;
  };
  const binary = (next, ops) => () => {
    let left = next();
    while (tokens[pos]?.t === "op" && ops.includes(tokens[pos].v)) {
      const op = tokens[pos++].v, right = next(), l = left;
      left = BIN[op](l, right);
    }
    return left;
  };
  const primary = () => {
    const tk = tokens[pos++];
    if (!tk) throw Error(`fórmula incompleta: ${src}`);
    if (tk.t === "num") return () => tk.v;
    if (tk.t === "dice") return (ctx) => roll(ctx, tk.k, tk.n);
    if (tk.t === "op" && tk.v === "(") {
      const e = expr();
      take(")");
      return e;
    }
    if (tk.t === "id") {
      if (peek("(")) {
        const fn = funcs[tk.v];
        if (!fn) throw Error(`no conozco la función «${tk.v}» en: ${src}`);
        pos++;
        const args = [];
        if (!peek(")")) do args.push(expr()); while (peek(",") && ++pos);
        take(")");
        return (ctx) => fn(ctx, ...args.map((a) => a(ctx)));
      }
      if (peek(".")) {
        pos++;
        const prop = tokens[pos++];
        if (!["A", "B"].includes(tk.v) || prop?.t !== "id" || !ident.test(prop.v)) throw Error(`acceso no permitido en: ${src}`);
        return (ctx) => lookup(ctx[tk.v], prop.v);
      }
      if (!ident.test(tk.v)) throw Error(`no conozco «${tk.v}» en: ${src}`);
      return (ctx) => lookup(ctx, tk.v);
    }
    throw Error(`no esperaba «${tk.v}» en: ${src}`);
  };
  const unary = () => {
    if (peek("-")) { pos++; const e = unary(); return (c) => -e(c); }
    if (peek("+")) { pos++; return unary(); }
    if (peek("!")) { pos++; const e = unary(); return (c) => !e(c); }
    return primary();
  };
  const mul = binary(unary, ["*", "/", "%"]);
  const add = binary(mul, ["+", "-"]);
  const rel = binary(add, ["<", ">", "<=", ">="]);
  const eq = binary(rel, ["==", "!=", "===", "!=="]);
  const and = binary(eq, ["&&"]);
  const or = binary(and, ["||"]);
  function expr() {
    const cond = or();
    if (!peek("?")) return cond;
    pos++;
    const yes = expr();
    take(":");
    const no = expr();
    return (c) => (cond(c) ? yes(c) : no(c));
  }
  const root = expr();
  if (pos < tokens.length) throw Error(`sobra «${tokens[pos].v ?? "dado"}» en: ${src}`);
  return root;
}

const BIN = {
  "+": (a, b) => (c) => a(c) + b(c), "-": (a, b) => (c) => a(c) - b(c), "*": (a, b) => (c) => a(c) * b(c),
  "/": (a, b) => (c) => { const d = b(c); return d === 0 ? 0 : a(c) / d; }, "%": (a, b) => (c) => { const d = b(c); return d === 0 ? 0 : a(c) % d; },
  "<": (a, b) => (c) => a(c) < b(c), ">": (a, b) => (c) => a(c) > b(c), "<=": (a, b) => (c) => a(c) <= b(c), ">=": (a, b) => (c) => a(c) >= b(c),
  "==": (a, b) => (c) => a(c) == b(c), "!=": (a, b) => (c) => a(c) != b(c), "===": (a, b) => (c) => a(c) === b(c), "!==": (a, b) => (c) => a(c) !== b(c),
  "&&": (a, b) => (c) => a(c) && b(c), "||": (a, b) => (c) => a(c) || b(c)
};

function lookup(obj, key) {
  if (!obj || typeof obj !== "object" || !Object.hasOwn(obj, key)) return 0;
  const v = obj[key];
  return typeof v === "number" || typeof v === "boolean" ? v : 0;
}

const cache = new Map();
export function compile(src) {
  src = String(src ?? "").trim() || "0";
  if (src.length > MAX_LEN) throw Error("fórmula demasiado larga");
  if (!cache.has(src)) {
    if (cache.size > 5000) cache.clear();
    cache.set(src, parse(src));
  }
  return cache.get(src);
}

// Evalúa una fórmula. ctx: variables (FUE, A, B, DMG…); rolls: lista donde se anotan los dados;
// azar: fuente de enteros opcional, azar(n) → [0, n). Sin ella, crypto.randomInt.
// rolls y azar van en minúsculas: ninguna fórmula puede leerlos (las variables son en mayúsculas).
export function evaluate(src, ctx = {}, rolls, azar) {
  const v = compile(src)({ ...ctx, rolls, azar });
  if (typeof v === "boolean") return v;
  if (!Number.isFinite(v)) throw Error(`la fórmula no dio un número: ${src}`);
  return v;
}

export const isValidFormula = (src) => {
  try {
    compile(src);
    return true;
  } catch {
    return false;
  }
};

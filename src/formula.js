// Evaluador de fórmulas del sistema de reglas (portado del proyecto de Maple).
// Es un intérprete propio: nunca usa eval ni new Function, así una fórmula escrita
// por un DM no puede ejecutar código. Admite números, dados (1d6, d20), + - * / %,
// comparaciones, && || ! ?:, funciones d(), dd(), min(), max(), floor(), round(),
// ceil(), abs() y variables en mayúsculas (FUE, PV, NIVEL, DMG, A.AGI, B.DEFF…).
import crypto from "node:crypto";

const MAX_LEN = 300;
const ident = /^[A-Z][A-Z0-9_]{0,11}$/;

const funcs = {
  d: (rolls, n) => roll(rolls, 1, n),
  dd: (rolls, k, n) => roll(rolls, k, n),
  min: (_, ...v) => Math.min(...v),
  max: (_, ...v) => Math.max(...v),
  floor: (_, x) => Math.floor(x),
  round: (_, x) => Math.round(x),
  ceil: (_, x) => Math.ceil(x),
  abs: (_, x) => Math.abs(x)
};

function roll(rolls, k, n) {
  k = Math.max(1, Math.min(100, Math.floor(k) || 1));
  n = Math.max(1, Math.min(1000, Math.floor(n) || 1));
  const each = Array.from({ length: k }, () => 1 + crypto.randomInt(n));
  const total = each.reduce((a, b) => a + b, 0);
  rolls?.push(k === 1 ? `d${n}=${total}` : `${k}d${n}=${each.join("+")}`);
  return total;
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
    if (tk.t === "dice") return (ctx) => roll(ctx.rolls, tk.k, tk.n);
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
        return (ctx) => fn(ctx.rolls, ...args.map((a) => a(ctx)));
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

// Evalúa una fórmula. ctx: variables (FUE, A, B, DMG…); rolls: lista donde se anotan los dados.
export function evaluate(src, ctx = {}, rolls) {
  const v = compile(src)({ ...ctx, rolls });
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

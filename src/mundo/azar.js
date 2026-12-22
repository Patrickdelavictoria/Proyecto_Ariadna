// Azar con semilla para el mundo vivo. Las mismas partes dan siempre la misma secuencia, así que una sesión
// se puede repetir igual en una prueba. No se usa para los dados de los jugadores (esos no llevan semilla).
export function azar(...partes) {
  let h = 2166136261;
  for (const ch of partes.join("|")) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  h >>>= 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const entre = (rnd, [a, b]) => a + (b - a) * rnd();
export const entero = (rnd, [a, b]) => a + Math.floor(rnd() * (b - a + 1));
export const elegir = (rnd, lista) => lista[Math.floor(rnd() * lista.length)];
export function barajar(rnd, lista) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

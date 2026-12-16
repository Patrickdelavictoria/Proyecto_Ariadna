// Vocabulario con el que se escriben las habilidades raciales. docs/EFECTOS.md explica cada campo.
export const COMUN = { tipo: "efecto", pa: 0, pm: 0, mana: 0, en: 0, base: "0", dif: 0, golpes: 1, elem: "", lado: "enemigo", objetivo: "uno", efectos: [], pasiva: false, pasivas: [], rango: "4", rareza: "Técnicas" };

// Activa: nombre, costes, mecánica, texto y, si algo lo aplica el DM a mano, una nota.
export const A = (name, coste, extra, desc, nota = "") => ({ ...COMUN, ...coste, ...extra, name, desc, ...(nota ? { nota } : {}) });
// Pasiva: funciona sola. Sin «extra» es narrativa. Con «otorga» da acciones que se usan como activas.
export const P = (name, extra, desc, nota = "") => {
  const { otorga, ...mec } = extra;
  return { ...COMUN, lado: "yo", pasiva: true, name, desc, ...(nota ? { nota } : {}), ...(otorga ? { otorga } : {}), pasivas: [{ nombre: name, desc, mods: {}, mult: {}, efectos: [], ...mec }] };
};
export const yo = { lado: "yo" };
export const est = (nombre, turnos, extra = {}) => ({ estado: { nombre, turnos, ...extra } });
export const sangra = (dano, turnos, nombre = "Sangrado", extra = {}) => est(nombre, turnos, { malo: true, por_turno: { dano: String(dano) }, ...extra });
export const mal = (nombre, turnos, extra = {}) => est(nombre, turnos, { malo: true, ...extra });
const ef = (cuando, hacer, a, si) => ({ cuando, a, hacer: [].concat(hacer), ...(si ? { si } : {}) });
export const golpea = (hacer, si) => ef("al_golpear", hacer, "objetivo", si);
export const prob = (n, hacer) => golpea(hacer, { prob: n });
export const usa = (hacer, a = "objetivo", si) => ef("al_usar", hacer, a, si);
export const sobreMi = (hacer) => usa(hacer, "yo");
export const turno = (hacer, si) => ef("inicio_turno", hacer, "yo", si);
export const recibe = (hacer, si) => ef("al_recibir_golpe", hacer, "objetivo", si);
// Estados que se repiten en varias cartas.
export const paraliza = (nombre = "Parálisis", turnos = 1) => mal(nombre, turnos, { pierde_turno: true });
export const aturde = (turnos = 1) => paraliza("Aturdimiento", turnos);

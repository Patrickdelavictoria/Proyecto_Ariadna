// Habilidades raciales del «Catálogo de Razas Jugables» de la creadora, por identificador (RAC-RAZA-TIPO-NNN).
// Los datos de cada raza están en src/razas/; una ficha que ya tenga la habilidad (reconocida por su
// identificador) usa estas mecánicas sin que haya que reescribirla. El vocabulario está en docs/EFECTOS.md.
import primeras from "./razas/a.js";
import segundas from "./razas/b.js";

const POR_RAZA = { ...primeras, ...segundas };
export const RACIALES = Object.fromEntries(Object.entries(POR_RAZA).flatMap(([raza, lista]) => {
  const n = { PAS: 0, ACT: 0 };
  return lista.map((a) => { const t = a.pasiva ? "PAS" : "ACT", codigo = "RAC-" + raza + "-" + t + "-" + String(++n[t]).padStart(3, "0"); return [codigo, { ...a, codigo, racial: true }]; });
}));

export const codeOf = (a) => a.codigo || /RAC-[A-Z]+(?:-[A-Z]+)*-(?:ACT|PAS)-\d{3}/.exec(a.desc || "")?.[0];
// La habilidad de la ficha con la mecánica oficial. Conserva su identidad, su nombre y, si es aprendida, su eficacia.
export function racial(a) {
  const r = RACIALES[codeOf(a)];
  return r ? { ...r, id: a.id, name: a.name, ...(a.aprendida ? { aprendida: true, eficacia: a.eficacia } : {}) } : a;
}
// Una habilidad con opciones (cuánta vida gastar, qué arma formar…) se usa como varias; comparten recarga y usos.
// Una pasiva que otorga acciones las añade.
export function acciones(a) {
  const sub = (v, i) => ({ ...v, id: a.id + "#" + (i + 1), clave: a.id });
  if (a.otorga) return [a, ...a.otorga.map((v, i) => ({ ...v, id: a.id + "#" + (i + 1), rango: a.rango }))];
  if (!a.elige) return [a];
  const { elige, ...comun } = a;
  return elige.map((v, i) => sub({ ...comun, ...v }, i));
}

// «Gekkō Penguin» → GEKKO, «Ōkami Ártico» → OKAMI-ARTICO…
const claveRaza = (race) => String(race || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim().replace(/['’]S$| PENGUIN$|-ZOKU$/, "").replace("EX-MACHINA", "EXMACHINA").replace(/\s+/g, "-");
// Todas las habilidades de una raza, listas para la ficha.
export function racialesDe(race) {
  const k = claveRaza(race);
  return POR_RAZA[k] ? Object.entries(RACIALES).filter(([c]) => new RegExp("^RAC-" + k + "-(ACT|PAS)-").test(c)).map(([codigo, a]) => ({ ...structuredClone(a), codigo })) : [];
}
// Añade a la ficha las raciales que le falten y las equipa mientras quede hueco. El id es fijo: repetirlo no duplica.
export function darRaciales(s, slots = 6) {
  const have = new Set(s.abilities.map(codeOf).filter(Boolean));
  const nuevas = racialesDe(s.raza).filter((a) => !have.has(a.codigo)).map((a) => ({ ...a, id: "rac-" + a.codigo.toLowerCase() }));
  for (const a of nuevas) {
    s.abilities.push(a);
    if (s.abEquip.length < slots) s.abEquip.push(a.id);
  }
  return nuevas;
}

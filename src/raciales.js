// Habilidades raciales del «Catálogo de Razas Jugables» de la creadora, por identificador (RAC-RAZA-TIPO-NNN).
// Los datos de cada raza están en src/razas/; una ficha que ya tenga la habilidad (reconocida por su
// identificador) usa estas mecánicas sin que haya que reescribirla. El vocabulario está en docs/EFECTOS.md.
import primeras from "./razas/a.js";
import segundas from "./razas/b.js";
import magias from "./razas/magia.js";

const POR_RAZA = { ...primeras, ...segundas };
export const RACIALES = Object.fromEntries(Object.entries(POR_RAZA).flatMap(([raza, lista]) => {
  const n = { PAS: 0, ACT: 0 };
  return lista.map((a) => { const t = a.pasiva ? "PAS" : "ACT", codigo = "RAC-" + raza + "-" + t + "-" + String(++n[t]).padStart(3, "0"); return [codigo, { ...a, codigo, racial: true }]; });
}));

// Todo lo que el juego sabe resolver por su identificador: las raciales y unas pocas magias.
export const MECANICAS = { ...RACIALES, ...Object.fromEntries(Object.entries(magias).map(([codigo, a]) => [codigo, { ...a, codigo }])) };

export const codeOf = (a) => a.codigo || /RAC-[A-Z]+(?:-[A-Z]+)*-(?:ACT|PAS)-\d{3}|MAG-BASICA-ACT-001/.exec(a.desc || "")?.[0];
// La habilidad de la ficha con la mecánica oficial. Conserva su identidad, su nombre y, si es aprendida, su eficacia.
export function racial(a) {
  const r = MECANICAS[codeOf(a)];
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

// Ladrillo Dorado: una acción por cada estructura guardada. La que aún no vive se anima (5 % de su vida, en PV del Rakun); la que ya vive sale gratis.
export function estructuras(a, lista = []) {
  if (!a.anima || !lista.length) return [a];
  return lista.map((t) => ({ ...a, id: a.id + "#" + t.id, clave: a.id, ...(t.viva ? { pa: 0, mana: 0, vida: "", name: "Sacar " + t.nombre } : { name: a.name + ": " + t.nombre, vida: String(Math.ceil(t.max * 0.05)) }), crea: { ...a.crea, estructura: { ...t } } }));
}

// Una poción del catálogo: consumible cuyo nombre o tipo lo dice.
export const esPocion = (it) => !!it?.consumible && /poci[oó]n|elixir/i.test([it.nombre, it.subtipo, it.clasificacion].join(" "));
// Rango de un Tributo Dorado: el número de su rango o de su nombre («Tributo Dorado (rango 2)»). Sin número, rango 4.
export const rangoTributo = (it) => Math.max(1, Number(/^\d+$/.test(String(it?.rango || "")) ? it.rango : /rango\s*(\d+)/i.exec(it?.nombre || "")?.[1] || 4));
const variante = (a, k, extra) => ({ ...a, id: a.id + "#" + k, clave: a.id, ...extra });

// Habilidades que dependen de lo que guarda la ficha. f: { estructuras, monstruos, inv: [{ uid, cant, it }], pociones: [{ it, cant, usa }] }.
// - Ladrillo Dorado (Rakun): una por estructura.
// - Tributo Viviente (Hobbit): una por cada Tributo Dorado del inventario, que se gasta al usarla; sin tributo no se puede.
// - Almacén gastronómico (Hobbit): además de lo que hace el DM, sacar cada monstruo guardado.
// - Medicina de Emergencia y Lluvia de Elixires (Shironezumi): una por poción conocida. Sin ninguna, las resuelve el DM.
export function variantes(a, f = {}) {
  if (a.cara && f.cara && a.cara !== f.cara) return []; // Ruleta del Destino: solo la de la personalidad activa del Hamusuta
  if (a.anima) return estructuras(a, f.estructuras);
  if (a.tributo) {
    const l = (f.inv || []).filter((r) => /tributo dorado/i.test(r.it?.nombre || ""));
    if (!l.length) return [{ ...a, falta: "Necesitas un Tributo Dorado" }];
    return l.map((r) => variante(a, r.uid, { name: a.name + " (" + r.it.nombre + ")", item: r.uid, cant: r.cant, crea: { ...a.crea, pct: 10 * rangoTributo(r.it) } }));
  }
  if (a.saca) return [a, ...(f.monstruos || []).map((m) => variante(a, m.id, { name: "Sacar " + m.nombre, manual: false, crea: { ...a.saca, guardado: { ...m } } }))];
  const pociones = (f.pociones || []).filter((p) => p.it.consumible.pv > 0 || p.it.consumible.mana > 0 || p.it.consumible.energia > 0);
  const restaura = (it) => ({ pv: it.consumible.pv || 0, pma: it.consumible.mana || 0, pe: it.consumible.energia || 0 });
  if (a.fabrica) {
    const l = pociones.filter((p) => p.usa);
    return l.length ? l.map((p) => variante(a, p.it.id, { name: a.name + ": " + p.it.nombre, manual: false, fabrica: { item: p.it.id, nombre: p.it.nombre, cant: p.cant, restore: restaura(p.it), usa: p.usa }, efectos: [{ cuando: "al_usar", a: "yo", hacer: [{ fabrica: true }] }] })) : [a];
  }
  if (a.lluvia) {
    if (!pociones.length) return [a];
    return pociones.map((p) => {
      const r = restaura(p.it), hacer = [r.pv && { curar: String(r.pv) }, r.pma && { curar_mana: String(r.pma) }, r.pe && { curar_energia: String(r.pe) }].filter(Boolean);
      return variante(a, p.it.id, { name: a.name + ": " + p.it.nombre, manual: false, ...a.lluvia, efectos: [{ cuando: "al_usar", a: "objetivo", hacer }] });
    });
  }
  return [a];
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

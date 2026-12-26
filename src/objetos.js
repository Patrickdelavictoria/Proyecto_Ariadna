// Lo que hacen los objetos cuya carta va más allá de sus números. Igual que MECANICAS en raciales.js: manda sobre los
// datos del catálogo, así que también vale para la versión que un DM haya editado desde la página.
// Formato de los efectos: docs/EFECTOS.md. Supuestos por confirmar con Diana: docs/PENDIENTES.md, «Para la junta con Diana».
export const RAREZAS = ["Común", "Raro", "Excepcional", "Extraordinario", "Superior", "Heroico", "Reliquia", "Maestro", "Obra Maestra", "Legendario", "Único", "Mítico", "Trascendente", "Ascendente", "Bendito", "Pactado", "Divino", "Global", "Dimensional", "Cósmico", "Primordial", "Error404"];
// 1 = Común, 2 = Raro…; 0 si no tiene rareza escrita.
export const nivelRareza = (r) => RAREZAS.indexOf(r) + 1;

const marca = (nombre) => ({ cuando: "al_golpear", hacer: [{ estado: { nombre, turnos: 999, malo: true } }] });
const COMUN = { pa: 1, pm: 0, mana: 0, en: 0, golpes: 1, base: "0", dif: 0, elem: "", objetivo: "uno", efectos: [], pasiva: false, pasivas: [] };
const pasiva = (nombre, campos) => ({ nombre, mods: {}, mult: {}, efectos: [], ...campos });

const OBJETOS = {
  // Espada de Micelunara
  51: { efectos: [
    { cuando: "al_golpear", si: { prob: 10 }, hacer: [{ estado: { nombre: "Sueño", turnos: 3, malo: true, pierde_turno: true, fragil: "ataque" } }] },
    { cuando: "al_golpear", hacer: [{ cuenta: "Micelunara", hasta: 5, hacer: [{ estado: { nombre: "Infección de Micelunara", turnos: 999, malo: true, sin_recuperar_en: true } }] }] }
  ] },
  // Escudo de Plástico
  58: { pasivas: [pasiva("Desvío de Proyectiles", { desvio: { prob: 5, rareza: 2 } })] },
  // Caja de munición (un objeto con «balas» solo se gasta disparando) y Pistolagrapadoras Six y Seven
  60: { disparos: 67, balas: true },
  61: { alcance: 4, municion: 60, efectos: [marca("Six")] },
  62: { alcance: 4, municion: 60, efectos: [marca("Seven"), { cuando: "al_golpear", si: { objetivo_tiene: "Six" }, hacer: [{ dano: "67", tipo: "verdadero" }, { quitar_estado: "Six" }, { quitar_estado: "Seven" }] }] },
  // Collar Heptaclípso: suma al d100 del siguiente contenedor
  63: { suerte: { bono: 67, usos: [6, 7] } },
  // Libro de Magia Básica: quien lo usa aprende las seis bolas (src/razas/magia.js)
  84: { ensena: [{ codigo: "MAG-BASICA-ACT-001" }] },
  // Carta del Tarot XVII
  87: { disparos: 3, radio: 5, habilidades: [{ ...COMUN, id: "tarot-estrella", name: "La Estrella", tipo: "cura", pa: 0, base: "B.PV", lado: "aliado", objetivo: "todos", alcance: 5, sin_linea: true,
    desc: "Restaura toda la vida, el maná y la energía de los aliados a 5 casillas, tú incluido.", efectos: [{ cuando: "al_usar", hacer: [{ curar_mana: "B.PMA" }, { curar_energia: "B.PE" }] }] }] },
  // Caja de Galletas de Brando: «tope» son las galletas de cada color por caja
  88: { habilidades: [
    { ...COMUN, id: "galleta-azul", name: "Galleta Azul: Espíritu Tiburón", tipo: "efecto", en: 5, lado: "yo", tope: 8, desc: "Un espíritu tiburón de 1000 PV pelea a tu lado 3 turnos.",
      crea: { nombre: "Espíritu Tiburón", pv: "1000", fijo: { PMA: 500, PE: 500 }, pm: true, dura: 3, ataques: [{ name: "Mordida", tipo: "fisico", base: "BASICO", elem: "agua", alcance: 1 }] } },
    { ...COMUN, id: "galleta-verde", name: "Galleta Verde: Devoración Sanadora", tipo: "cura", en: 5, base: "B.PV*0.4", lado: "aliado", alcance: 6, estalla: 1, tope: 4, desc: "Cura el 40 % de la vida máxima a los aliados en 3 × 3 casillas alrededor del elegido." },
    { ...COMUN, id: "galleta-roja", name: "Galleta Roja: Llamado a Brando", tipo: "efecto", en: 5, lado: "yo", manual: true, tope: 2, desc: "Brando acude a tu rescate. Lo que hace lo decide el DM.", nota: "Brando aparece a su lado: el DM decide qué hace." }
  ] },
  botas_excalibur: { habilidades: [{ ...COMUN, id: "excalibur", name: "Excalibur", tipo: "efecto", contra: { pct: 10, casilla: 10, rareza: 2 }, vida: "A.PV*0.15", usos: 2, lado: "yo", rareza: "Raro", rango: "SS",
    desc: "Contraataque: cuando te atacan a distancia, devuelves el ataque de una patada. Quita a su dueño el 10 % del daño original, más otro 10 % por casilla recorrida. Cuesta 1 PA y el 15 % de tu vida máxima; 2 veces por combate. Guarda 1 PA al terminar tu turno." }] },
  // Tenis de Caldemora: % más rápido al andar por el mapa y % de PA que cada acción devuelve en pelea.
  tenis_no_paso_nada: { pasivas: [pasiva("Paso Ligero", { velocidad: 15, ahorro_pa: 10 })] },
  // Lo que sueltan las criaturas del Nivel 6 (90 a 153). Aquí solo va lo que su carta deja claro; lo demás, en docs/PENDIENTES.md.
  // Lanza de Chizanida: llega a 2 casillas y deja «Empizado» (30 % menos de movimiento y de iniciativa, 3 turnos).
  97: { alcance: 2, efectos: [{ cuando: "al_golpear", hacer: [{ estado: { nombre: "Empizado", turnos: 3, malo: true, mult: { PM: 0.7, INI: 0.7 } } }] }] },
  // Casco de Chizanida Pesado: 5 % de dejar inmóvil un turno a quien golpea a su portador.
  98: { pasivas: [pasiva("Quesaraña", { efectos: [{ cuando: "al_recibir_golpe", a: "objetivo", si: { prob: 5 }, hacer: [{ estado: { nombre: "Quesaraña", turnos: 1, malo: true, inmovil: true } }] }] })] },
  // Paquete de Granos Pesados (50 por caja) y el Espresso Shooter que los dispara a 18 casillas.
  103: { disparos: 50, balas: true },
  105: { alcance: 18, municion: 103, corto: "Espresso Shooter" },
  // Cannoli-Nator: 1d10 cannolis de 10d4 a 20 casillas.
  149: { alcance: 20, golpes: "1d10", corto: "Cannoli-Nator" }
};
export const conMecanica = (it) => (it && OBJETOS[it.id] ? { ...it, ...OBJETOS[it.id] } : it);

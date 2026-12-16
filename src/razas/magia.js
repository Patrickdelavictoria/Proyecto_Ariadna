// Magias con mecánica propia que no son de ninguna raza, por el identificador de su carta.
// Una ficha que tenga la habilidad (reconocida por ese identificador) las usa igual que las raciales.
import { A, yo, est, sobreMi } from "./base.js";

const bola = (elem, nombre) => ({ name: "Bola de " + nombre, tipo: "magico", base: "3", elem, alcance: 6 });

export default {
  "MAG-BASICA-ACT-001": A("Manifestación Elemental Básica", { pa: 1, mana: 10 }, { rango: "3", rareza: "Esenciales", elige: [
    bola("fuego", "Fuego"), bola("agua", "Agua"), bola("luz", "Luz"), bola("oscuridad", "Oscuridad"), bola("viento", "Viento"), bola("tierra", "Tierra"),
    { name: "Bola de Luz suspendida", ...yo, elem: "luz", efectos: [sobreMi(est("Bola de Luz", 999, { luz: 6, mantiene: { mana: 5 } }))] },
    { name: "Apagar la Bola de Luz", ...yo, pa: 0, mana: 0, requiere: "Bola de Luz", conserva: true, efectos: [sobreMi({ quitar_estado: "Bola de Luz" })] }
  ] }, "Eliges el elemento al lanzarla: Fuego, Agua, Luz, Oscuridad, Viento o Tierra. 3 de daño mágico a 6 casillas. La de Luz también puede quedar suspendida: ilumina 6 casillas y cuesta 5 de maná por cada turno adicional.")
};

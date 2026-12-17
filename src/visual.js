// Sólo señales de presentación. El cliente nunca recibe la definición del ataque rival.
const estilos = [
  [/invoc|convoc|pesadilla|torreta|enjambre|crear|desplegar/, "portal"],
  [/curar|sanaci|cura|medicina|elixir|regenera|vitalidad/, "vida"],
  [/escudo|bastion|defen|armadura|protecci|inmun|caparazon|barrera/, "guarda"],
  [/sangr|hemorrag|vampir|mord|colmillo/, "sangre"],
  [/hielo|frio|glacial|helad|congel|nieve/, "hielo"],
  [/fuego|llama|incend|brasas|explos|igne|ardiente/, "fuego"],
  [/electric|rayo|relamp|trueno|volt|choque/, "rayo"],
  [/agua|marea|oceano|ola |burbuja|acuati|chorro/, "agua"],
  [/venen|tox|acido|ponzo|espora|peste/, "toxina"],
  [/raiz|flor|planta|polen|hoja|espina|bosque/, "flora"],
  [/luz|solar|destello|brillo|purifica|sagrad/, "luz"],
  [/sombra|oscur|miedo|alma|suen|dormir|terror|ilusion/, "sombra"],
  [/viento|aire|alas|vuelo|tornado|sonido|canto|aullido|frecuencia/, "onda"],
  [/tierra|piedra|roca|metal|cristal|terremoto/, "roca"],
  [/garra|corte|espada|zarp|tajo|cuchilla/, "corte"]
];
export function visual(a) {
  const texto = [a.elem, a.name].join(" ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const estilo = estilos.find(([re]) => re.test(texto))?.[1] ||
    (a.crea || a.tipo === "invocacion" ? "portal" : a.pasiva ? "pasiva" :
     a.tipo === "magico" ? "magia" : a.tipo === "efecto" ? "aura" : a.tipo === "consumo" ? "vida" : "impacto");
  let sello = 0;
  for (const c of texto) sello = (sello * 31 + c.codePointAt(0)) & 65535;
  return { estilo, sello };
}

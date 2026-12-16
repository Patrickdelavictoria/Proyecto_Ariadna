// Razas 01 a 25 del «Catálogo de Razas Jugables» (más Tora), transcritas de sus cartas.
// Orden de cada raza: pasiva 1, pasiva 2, activa 1, activa 2.
import { A, P, yo, est, sangra, mal, golpea, prob, usa, sobreMi, turno, recibe, paraliza } from "./base.js";

const LUNA = [["luna creciente", 100], ["cuarto lunar", 200], ["luna gibosa", 300], ["luna llena", 400]];
const naturaleza = "naturaleza";

export default {
  NEKO: [
    P("Equilibrio perfecto", {}, "Sin penalización por terreno difícil convencional. Anula el daño por caída hasta 6 veces tu altura y lo reduce un 50 % hasta 10.", "Terreno y caídas los aplica el DM."),
    P("Instinto del primer encuentro", { esq_primera: 3, sin_emboscada: true }, "La primera vez que cada enemigo te ataca, el resultado natural de tu d100 de esquiva se multiplica por 3. Inmune a emboscadas convencionales."),
    A("Zarpazo felino", { pa: 1, en: 8 }, { tipo: "fisico", base: "15", alcance: 2, cac: true, efectos: [prob(5, sangra(3, 3))] }, "15 de daño físico hasta 2 casillas. 5 % de Sangrado: 3 por turno durante 3 turnos."),
    A("Postura de la Bestia", { pa: 3, en: 25 }, { ...yo, recarga: 5, efectos: [sobreMi(est("Postura de la Bestia", 1, { pierde_turno: true, fragil: "control", luego: [est("Potenciación felina", 3, { dano: { pct: 100, solo: "mano" }, efectos: [golpea(sangra(3, 3), { prob: 10, ataque: { solo: "mano" } })] })] }))] }, "Te preparas un turno completo sin actuar (se cancela si te derriban, desplazan o incapacitan). Después, 3 turnos con el doble de daño físico sin armas y 10 % de Sangrado. Recarga: 5 turnos.")
  ],
  HEBI: [
    P("Réquiem de los Colmillos", { efectos: [{ cuando: "al_esquivar", a: "objetivo", si: { cerca: 1 }, coste_en: 6, hacer: [{ dano: "5 + floor(A.ATKF/10)", tipo: "fisico" }, { azar: 30, hacer: [sangra(3, 3, "Envenenamiento", { acumula: true })] }] }] }, "Al esquivar un ataque muerdes al atacante si está a tu lado: 5 de daño físico y 30 % de Envenenamiento (3 por turno, 3 turnos, acumulable). Gasta 6 de energía, no PA."),
    P("Instinto de Supervivencia", { umbral: { bajo: 50, estado: { nombre: "Instinto de Supervivencia", turnos: 1, recibe: { pct: -50 } } } }, "La primera vez que bajas del 50 % de PV en un combate, recibes la mitad de daño directo hasta que acabe el turno."),
    A("Escupitajo Venenoso", { pa: 2, en: 15 }, { tipo: "fisico", base: "3", alcance: 8, elem: "veneno", efectos: [prob(50, sangra(3, 3, "Envenenamiento", { acumula: true }))] }, "3 de daño físico hasta 8 casillas. 50 % de Envenenamiento: 3 por turno durante 3 turnos, acumulable."),
    A("Constricción Serpentina", { pa: 2, en: 15 }, { tipo: "fisico", base: "7", alcance: 1, efectos: [golpea(mal("Constricción", 1, { inmovil: true }), { vence: "A.FUE >= B.FUE" }), { cuando: "al_golpear", a: "yo", si: { vence: "A.FUE >= B.FUE" }, hacer: [est("Apretando", 99, { solo_puede: "constriccion|mordi|muerd|colmill", mientras: "Constricción" })] }] }, "7 de daño por aplastamiento a un enemigo a tu lado. Si tu Fuerza alcanza la suya, lo inmovilizas 1 turno; puedes repetirla para mantenerlo. Mientras aprietas solo puedes usar habilidades de mordida.")
  ],
  MAMUTIDA: [
    P("Fortaleza ancestral", { recibe: { pct: -20, solo: "fisico" } }, "Recibes un 20 % menos de daño físico."),
    P("Trono del Mamut", { firme: true }, "Los empujones de quien no supere tu Constitución con su Fuerza no te mueven y le devuelven el daño bruto del impacto."),
    A("Cólera del Coloso", { pa: 3, en: 30 }, { tipo: "fisico", recarga: 2, objetivo: "fila", alcance: 3, amigos: true, oleadas: [{ base: "5", alcance: 1 }, { base: "10", alcance: 2 }, { base: "20", alcance: 3 }] }, "Tres pisotones: 5, 10 y 20 de daño físico en radio 1, 2 y 3. Alcanza también a tus aliados. Recarga: 2 turnos."),
    A("Embestida del Mamut", { pa: 2 }, { tipo: "fisico", cac: true, alcance: 1, carga: { dano: "(N+3)*(N+4)/2", en: "(N+3)*(N+4)/2", recta: true } }, "Cargas en línea recta y golpeas: 10 de daño físico con 1 casilla, 15 con 2, 21 con 3, 28 con 4, 36 con 5… Gasta 1 PM por casilla y tanta energía como daño.")
  ],
  GEKKO: [
    P("Bendición de la Luna Plateada", { dano: LUNA.map(([ambiente, pct]) => ({ pct, solo: "magico", ambiente })) }, "Bajo la luz directa de la Luna tus habilidades mágicas rinden 200 %, 300 %, 400 % o 500 % según la fase (con luna nueva, normal)."),
    P("Encarnación del Pingüino Lunar", { dano: { pct: 10, elem: ["lunar"] } }, "Tu magia toma forma de pingüino. +10 % a tus habilidades lunares."),
    A("Pingüinos Imperiales II", { pa: 3, mana: 50 }, { tipo: "magico", base: "10", golpes: 5, alcance: 20, elem: "hielo" }, "Cinco pingüinos persiguen a un enemigo hasta 20 casillas: 10 de daño mágico de hielo cada uno."),
    A("Bastión de los Pingüinos Lunares", { pa: 1, mana: 25, vida: "10" }, { ...yo, recarga: 4, elem: "lunar", elige: [
      { efectos: [sobreMi(est("Bastión lunar", 2, { mult: { DEFF: 1.5, DEFM: 1.5 }, desvia: true, desvia_menores: true }))] },
      { name: "Bastión de los Pingüinos Lunares (sacrificando PV máximos)", efectos: [sobreMi([est("Bastión lunar", 2, { mult: { DEFF: 1.5, DEFM: 1.5 }, desvia: "mayores" }), { pierde_max: "A.PV*0.1", motivo: "Bastión de los Pingüinos Lunares" }])] }] }, "Durante 2 turnos desvías proyectiles y tu defensa sube un 50 %. Cuesta 10 PV. Si sacrificas para siempre un 10 % de tus PV máximos, desvías también los proyectiles mayores. Recarga: 4 turnos.")
  ],
  UMA: [
    P("Rueda del Corazón Equino", { humor: true }, "Cada día un d7 decide tu emoción: depresión (10 % de eficacia, costes ×3), tristeza (50 %, ×1.5), desánimo (75 %), neutralidad, motivación (125 %), alegría (150 %, ×0.5) o euforia (300 %, ×0.25)."),
    P("Zancada del Corcel", { zancada: 2 }, "Avanzas 2 casillas por cada PM."),
    A("Embestida del Corcel", { pa: 2 }, { tipo: "fisico", cac: true, alcance: 1, carga: { dano: "7 + 3*(N-1)", en: "10 + 4*(N-1)" } }, "Corres hasta un enemigo, con giros suaves: 7 de daño físico, +3 por casilla extra. Energía: 10, +4 por casilla extra."),
    A("Patada del Trueno", { pa: 1, en: 20 }, { tipo: "fisico", base: "15", alcance: 1 }, "Patada de 15 de daño físico a un enemigo a tu lado.")
  ],
  KOMORI: [
    P("Vampirismo", { vampiro: true }, "Fuera de combate puedes morder a alguien: por cada 5 PV que extraes recuperas 2."),
    P("Resonancia Quiróptera", { dano: { pct: 20, elem: ["sonido", "eco"] } }, "+20 % de eficacia en habilidades de Sonido y Eco."),
    A("Aullido de la Ruptura Sónica", { pa: 1, en: 15 }, { tipo: "fisico", base: "10", elem: "sonido", objetivo: "cono", alcance: 5, efectos: [prob(10, mal("Desorientación", 1, { desvario: "azar" }))] }, "10 de daño físico de Sonido a los enemigos en una media luna frontal de 5 casillas. 10 % de Desorientación: su próximo ataque va a alguien al azar."),
    A("Batida del Vendaval", { pa: 1, en: 20 }, { tipo: "fisico", base: "3", elem: "viento", objetivo: "linea", ancho: 3, alcance: 5, empuja: { n: 2, si: "A.FUE > B.CON" } }, "3 de daño físico de Viento en una franja de 3 × 5. Empuja 2 casillas a quien tenga menos Constitución que tu Fuerza.")
  ],
  INU: [
    P("Instinto de Manada", { cuenta: { lado: "aliado", radio: 15, max: 5, doble: ["inu", "okami artico"] }, dano: { pct: "10*N" } }, "+10 % de eficacia por cada aliado a 15 casillas (+20 % si es de raza canina), hasta 5 aliados."),
    P("Olfato del Rastreador", { tirada: { rastreo: 3 } }, "Tus tiradas de rastreo se multiplican por 3."),
    A("Ladrido Intimidante", { pa: 2, en: 30 }, { objetivo: "fila", alcance: 6, recarga: 5, efectos: [usa(mal("Intimidado", 3, { dano: { pct: -10 } }))] }, "Los enemigos a 6 casillas hacen un 10 % menos de daño durante 3 turnos. Recarga: 5 turnos."),
    A("Mordida Atroz", { pa: 1, en: 10 }, { tipo: "fisico", base: "10", alcance: 1, efectos: [prob(20, sangra(3, 3, "Sangrado", { acumula: true }))] }, "10 de daño físico. 20 % de Sangrado acumulable: 3 por turno durante 3 turnos.")
  ],
  USAGI: [
    P("Instinto del Conejo", { esq: 2, dano: { pct: 50, con: "patada" } }, "Tu tirada de esquiva vale el doble. +50 % en habilidades de patada."),
    P("Alerta de la Presa", { tirada: { deteccion: 2, alcance: 13 } }, "Tus tiradas para detectar peligros valen el doble, a 13 casillas."),
    A("Instinto de Supervivencia", {}, { ...yo, dias: 1, efectos: [sobreMi(est("Instinto desatado", 5, { mult: { PA: 3, PM: 3 }, luego: [mal("Presa", 5, { mult: { DEFF: 0, DEFM: 0 }, recibe: { pct: 100 } })] }))] }, "Triplica tus PA y PM durante 5 turnos. Después quedas 5 turnos como Presa: sin defensa y con el doble de daño recibido. Un uso al día."),
    A("Patadas de Conejo", { pa: 1, en: 10 }, { tipo: "fisico", base: "5", golpes: 3, alcance: 1 }, "Tres patadas de 5 de daño físico.")
  ],
  KITSUNE: [
    P("Afinidad Ígnea e Ilusoria", { dano: { pct: 50, solo: "magico", elem: ["ilusion", "fuego"] } }, "+50 % de eficacia en tu magia de Ilusión y de Fuego."),
    P("Legado de las Nueve Colas", { colas: { max: 9, cada: 7 }, otorga: [
      A("Sacrificar una cola", { pa: 0 }, { ...yo, colas: 1, efectos: [sobreMi({ sacrifica_colas: 1 })] }, "Sacrificas una cola: tu próxima habilidad racial de ataque rinde ×2 por cada cola sacrificada. Si te quedas sin colas, sufres Fuga de Maná durante un mes."),
      A("Sacrificar todas las colas", { pa: 0 }, { ...yo, colas: 1, efectos: [sobreMi({ sacrifica_colas: "todas" })] }, "Sacrificas todas tus colas: tu próxima habilidad racial de ataque rinde ×2 por cada una. Después sufres Fuga de Maná durante un mes.")] }, "Empiezas con una cola y ganas otra cada 7 días, hasta nueve. Sacrificarlas suma ×2 de eficacia por cola a una habilidad racial; sin colas sufres Fuga de Maná un mes.", "Lo que hace la Fuga de Maná lo decide el DM."),
    A("Jardín Ilusorio de las Mil Sakuras", { pa: 4, mana: 40 }, { ...yo, usos: 1, elem: "ilusion", zona: { radio: "6 + floor(A.INT/20)", turnos: 3, enemigos: { falla: 50, vence: "A.SAB > B.SAB || A.INT > B.INT" } } }, "Campo de 6 casillas (+1 por cada 20 de INT) durante 3 turnos: los enemigos con menos Sabiduría o Inteligencia que tú fallan la mitad de sus ataques. Una vez por combate."),
    A("Fuegos Fatuos de las Nueve Colas", { pa: 2, mana: 30 }, { tipo: "magico", base: "7", golpes: 7, elem: "fuego,ilusion", alcance: 15, efectos: [prob(10, { uno_de: [sangra(3, 3, "Quemadura"), mal("Confusión", 1, { desvario: "azar" }), mal("Miedo", 1, { no_ataca: true }), paraliza()] })] }, "Siete llamas de 7 de daño mágico de Fuego hasta 15 casillas. Cada una tiene un 10 % de causar Quemadura, Confusión, Miedo o Parálisis.")
  ],
  FENIX: [
    P("Hijo del Fuego", { dano: { pct: 100, elem: ["fuego", "luz"] } }, "+100 % de eficacia en habilidades de Fuego y de Luz."),
    P("Renacimiento de las Cenizas", { revive: { pv: 50, dias: 7, estado: { nombre: "Renacer debilitado", turnos: 999, dias: 3, malo: true, dano: { pct: -50 }, mult: { FUE: 0.5, CON: 0.5, AGI: 0.5, DES: 0.5, INT: 0.5, SAB: 0.5, CAR: 0.5 } } } }, "Una vez por semana renaces al caer, con la mitad de tus estadísticas y de tu eficacia durante 3 días."),
    A("Lluvia de Llamas Celestiales", { pa: 4, mana: 50 }, { ...yo, recarga: 10, elem: "fuego", zona: { radio: "15", turnos: 3, lluvia: { lado: "enemigo", veces: 3, prob: 40, base: "15", tipo: "magico", elem: "fuego", hacer: [sangra(5, 5, "Quemadura Severa")] } } }, "Durante 3 turnos, 3 llamaradas por turno caen sobre cada enemigo a 15 casillas: las evita si saca más de 40 en 1d100; si no, 15 de daño mágico de Fuego y Quemadura Severa (5 por turno, 5 turnos). Recarga: 10 turnos."),
    A("Pluma Ígnea", { pa: 1, mana: 8 }, { tipo: "magico", base: "6", elem: "fuego", alcance: 10 }, "Pluma de 6 de daño mágico de Fuego hasta 10 casillas.")
  ],
  UMIKAGE: [
    P("Nado de Sombras", { ambiente: ["agua", "sombras"], zancada: 3 }, "En agua o sombras avanzas 3 casillas por cada PM."),
    P("Depredador Abisal", { primer: 3, sorpresa: 2 }, "Si tienes el primer turno del combate, tu primer impacto hace el triple. Tus ataques por sorpresa hacen el doble; si coinciden, ×5."),
    A("Campo de Caza Abisal", { pa: 4, mana: 50 }, { ...yo, recarga: 10, zona: { radio: "16", turnos: 3, todos: { dano: { pct: 100, elem: ["agua", "oscuridad"] } } } }, "Durante 3 turnos, a 16 casillas, las habilidades de Agua y Oscuridad de cualquiera rinden el doble. Recarga: 10 turnos."),
    A("Devorador del Abismo", { pa: 2, mana: 20 }, { tipo: "magico", base: "30", elem: "agua,oscuridad", alcance: 16, estalla: 1, sin_linea: true }, "Un tiburón de sombras atraviesa paredes hasta 16 casillas y emerge en un área de 3 × 3: 30 de daño mágico.")
  ],
  KUMA: [
    P("Fuerza Colosal", { mult: { FUE: 1.5 } }, "+50 % a toda tu Fuerza."),
    P("Instinto Protector", { aura: { radio: 7, lado: "aliado", nivel_menor: true, recibe: { pct: -20, solo: "fisico" } } }, "Los aliados de menor nivel que tú a 7 casillas reciben un 20 % menos de daño físico y resisten el frío."),
    A("Zarpazo del Oso", { pa: 2, en: 20 }, { tipo: "fisico", base: "20", alcance: 1, elem: "bestia", efectos: [prob(50, sangra(6, 5, "Sangrado Grave", { acumula: true }))] }, "20 de daño físico. 50 % de Sangrado Grave acumulable: 6 por turno durante 5 turnos."),
    A("Rugido de la Manada", { pa: 1, en: 10 }, { lado: "aliado", objetivo: "fila", alcance: 6, recarga: 3, efectos: [usa(est("Rugido de la Manada", 999, { siguiente: 50 }))] }, "Tú y los aliados a 6 casillas hacéis +50 % de daño con vuestra siguiente habilidad. Recarga: 3 turnos.")
  ],
  TAURUZOKU: [
    P("Berserker", { umbral: { bajo: 30, estado: { nombre: "Berserker", turnos: 999, dano: { pct: 100 } } } }, "Al bajar del 30 % de PV haces el doble de daño hasta el final del combate."),
    P("Embestida Devastadora", { penetra: { pct: 20, con: "embestida" }, efectos: [golpea(sangra(10, 6, "Sangrado III", { acumula: true }), { prob: 10, ataque: { con: "embestida" } })] }, "Tus Embestidas ignoran el 20 % de la defensa física y tienen un 10 % de causar Sangrado III: 10 por turno durante 6 turnos."),
    A("Carga del Toro Ígneo", { pa: 1, mana: 20, en: 10 }, { ...yo, elem: "fuego", efectos: [sobreMi(est("Carga ígnea", 999, { siguiente: 50, acumula: true }))] }, "+50 % de daño a tu siguiente ataque. Las cargas se suman sin límite y se gastan juntas."),
    A("Embestida del Toro Ígneo", { pa: 1 }, { tipo: "fisico", cac: true, alcance: 1, elem: "fuego", carga: { dano: "10 + 4*(N-1)", en: "20 + 5*(N-1)" } }, "Corres hasta un enemigo: 10 de daño físico, +4 por casilla extra. Energía: 20, +5 por casilla extra.")
  ],
  KURAGE: [
    P("Cuerpo Venenoso", { efectos: [recibe(sangra(10, 3, "Veneno Kurage"), { ataque: { solo: "mano" } })] }, "Quien te golpee cuerpo a cuerpo sin armas queda envenenado: 10 por turno durante 3 turnos (no se acumula)."),
    P("Resonancia Abisal", { dano: { pct: 50, solo: "magico", elem: ["agua", "veneno", "electricidad"] } }, "+50 % de eficacia en tu magia de Agua, Veneno y Electricidad."),
    A("Espectáculo del Abismo", { pa: 3, mana: 50 }, { objetivo: "aleatorio", golpes: 6, alcance: 20, recarga: 10, elem: "agua,veneno,electricidad", efectos: [golpea(mal("Medusa adherida", 3, { acumula: true, secuencia: [[sangra(10, 3, "Veneno Kurage")], [mal("Alucinaciones", 1, { desvario: "azar" })], [{ dano: "14", tipo: "magico", elemento: "electricidad" }]] })), golpea(paraliza())] }, "Seis medusas persiguen enemigos a 20 casillas. Cada una envenena y paraliza, al turno siguiente causa alucinaciones y al tercero estalla: 14 de daño mágico. Recarga: 10 turnos."),
    A("Burbuja Electromedusoide", { pa: 1, mana: 10 }, { tipo: "magico", base: "8", elem: "agua,electricidad", alcance: 10 }, "Burbuja eléctrica de 8 de daño mágico hasta 10 casillas.")
  ],
  ENANO: [
    P("Legado del Maestro Herrero", {}, "Ventaja en herrería: reconoces materiales, calidad y defectos.", "Fuera de combate: lo aplica el DM."),
    P("Corazón de la Forja", { recibe: { pct: -70, elem: ["fuego"] }, alivia: { estado: "quemadura", pct: 50 } }, "Recibes un 70 % menos de daño de Fuego y las quemaduras te hacen la mitad."),
    A("Aura de Guerra", { pa: 1, en: 15 }, { ...yo, recarga: 1, efectos: [sobreMi(est("Aura de Guerra", 1, { dano: { pct: 50, solo: "fisico" } }))] }, "+50 % de daño en tus ataques físicos este turno. Recarga: 1 turno."),
    A("Fuego de la Gran Forja", { pa: 2, mana: 30 }, { ...yo, recarga: 1, elem: "fuego", efectos: [sobreMi(est("Arma en llamas", 1, { dano: { pct: 50, solo: "arma" }, efectos: [golpea(sangra(6, 6, "Quemadura de Forja", { acumula: true }), { prob: 30, ataque: { solo: "arma" } })] }))] }, "Este turno tus ataques con arma hacen +50 % y tienen un 30 % de Quemadura de Forja: 6 por turno durante 6 turnos. Recarga: 1 turno.")
  ],
  ELFO: [
    P("Resonancia del Pacto Espiritual", {}, "Facilidad para pactar con espíritus de mayor rango; los que pactan contigo rinden un 50 % más.", "Los pactos los lleva el DM."),
    P("Bendición del Santuario Natural", { dano: { pct: 300, elem: ["madera", "viento"], ambiente: naturaleza } }, "En un entorno con naturaleza abundante, +300 % de eficacia en Madera y Viento."),
    A("Flechas de Viento", { pa: 1, mana: 20 }, { tipo: "magico", base: "25", elem: "viento", alcance: 25 }, "Flecha de 25 de daño mágico de Viento hasta 25 casillas. Cada flecha se paga por separado."),
    A("Prisión de Raíces", { pa: 2, mana: 30 }, { alcance: 10, estalla: 1, cuadro: true, recarga: 4, elem: "madera", efectos: [usa({ prision: "A.PV", ...mal("Prisión de Raíces", 2, { inmovil: true }) })] }, "Raíces en un área de 2 × 2 hasta 10 casillas inmovilizan 2 turnos. Las raíces tienen tantos PV como tus PV máximos: si las rompen, quien estaba atrapado queda libre. Recarga: 4 turnos.")
  ],
  SIREN: [
    P("Metamorfosis de la Sirena", { ambiente: ["agua"], zancada: 3 }, "Cambias entre piernas y cola a voluntad. En el agua avanzas 3 casillas por cada PM."),
    P("Melodía Vital", { canto_cura: 10 }, "Tus habilidades de canto tienen un 10 % de curar a cada aliado el 10 % del daño que producen."),
    A("Canto del Ave Solitaria", { pa: 1, mana: 50 }, { ...yo, recarga: 10, elem: "sonido", efectos: [sobreMi(est("Interpretación", 3, { pierde_turno: true, fragil: "ataque", luego: [
      { curar: "B.PV*0.3", grupo: "aliados", radio: 60 }, { escudo: "B.PV*0.2", turnos: 2, grupo: "aliados", radio: 60 }, { ...est("Canto del Ave Solitaria", 2, { dano: { pct: 300 } }), grupo: "aliados", radio: 60 },
      { quitar_estado: ["invisible"], grupo: "enemigos", radio: 60 }, { ...mal("Debilitado por el canto", 2, { recibe: { pct: 100 } }), grupo: "enemigos", radio: 60 }] }))] }, "Cantas 3 turnos sin moverte ni actuar; si te atacan, se cancela. Al terminar, a 60 casillas: los aliados curan el 30 % de sus PV, ganan un escudo del 20 % y +300 % de daño 2 turnos; los enemigos quedan a la vista y reciben el doble de daño 2 turnos. Recarga: 10 turnos."),
    A("Canción del Mar bajo la Luna", { pa: 1, mana: 50 }, { ...yo, recarga: 15, elem: "sonido,espiritu,agua", efectos: [sobreMi(est("Interpretación", 4, { pierde_turno: true, fragil: "ataque", luego: [
      { revive: 10, grupo: "caido", radio: 40 }, { escudo: "B.PV*0.5", turnos: 999, grupo: "aliados", radio: 40 }, { curar_mana: "B.PMA*0.3", grupo: "aliados", radio: 40 }, { curar_energia: "B.PE*0.3", grupo: "aliados", radio: 40 },
      { quitar_estado: ["miedo", "confusion", "encanto", "control", "sueno"], grupo: "aliados", radio: 40 },
      { ...mal("Sueño", 2, { pierde_turno: true, luego: [mal("Letargo", 2, { dano: { pct: -50 } })] }), grupo: "enemigos", radio: 40 }, { dano: "B.PV*0.01", tipo: "verdadero", veces: "d(20)", grupo: "enemigo_azar", radio: 40 }] }))] }, "Cantas 4 turnos; si te atacan, se cancela. Al terminar, a 40 casillas: revive a un aliado con el 10 % de sus PV, da un escudo del 50 %, devuelve el 30 % de maná y energía y quita el control mental. Los enemigos duermen 2 turnos y luego rinden la mitad otros 2; 1d20 espíritus quitan un 1 % de PV como daño verdadero. Recarga: 15 turnos.", "Un enemigo de rango muy superior con más Carisma puede resistir el sueño: lo decide el DM.")
  ],
  "OKAMI-ARTICO": [
    P("Escarcha del Depredador", { efectos: [golpea(paraliza("Congelación"), { prob: 30, ataque: { elem: ["hielo"] } }), golpea(mal("Hipotermia", 3, { desvario: "azar" }), { prob: 1, ataque: { elem: ["hielo"] } })] }, "Tus habilidades de Hielo tienen un 30 % de congelar 1 turno y un 1 % de causar Hipotermia 3 turnos: delirios que desvían sus ataques."),
    P("Instinto del Depredador", { dano: { pct: "15*floor((RONDA-1)/5)", solo: "habilidad" } }, "+15 % de daño de tus habilidades por cada 5 turnos completos de combate, sin límite."),
    A("Zarpazos de Escarcha", { pa: 1, mana: 20, en: 20 }, { tipo: "fisico", base: "16", golpes: 2, elem: "hielo", objetivo: "cono", alcance: 3, cac: true }, "Dos zarpazos en V hasta 3 casillas: 16 de daño físico de Hielo cada uno."),
    A("Aullido de la Luna Glacial", { pa: 2, mana: 30, en: 10 }, { tipo: "magico", base: "20", golpes: 3, elem: "hielo,lunar", alcance: 20, efectos: [sobreMi({ quitar_estado: ["miedo", "confusion"], grupo: "aliados", radio: 10 })] }, "Tres proyectiles de 20 de daño mágico de Hielo hasta 20 casillas. Quita miedo y confusión a los aliados a 10 casillas.")
  ],
  SHIKA: [
    P("Vitalidad del Bosque", { construye: { elem: "madera", pv: 2 } }, "Tus estructuras de Madera tienen el doble de PV."),
    P("Regeneración del Bosque", { construye: { elem: "madera", regen: 3 } }, "Tus estructuras de Madera recuperan un 3 % de sus PV por turno."),
    A("Santuario de Vida", { pa: 2, mana: 45 }, { ...yo, elem: "madera", crea: { nombre: "Árbol santuario", pv: "A.PV*0.6", max: "1 + floor(A.SAB/50)", cuentan: "todos", efectos: [turno({ curar: "A.PV*0.05", grupo: "otros", radio: 5 })] } }, "Invocas un árbol con el 60 % de tus PV. Cada turno cura a los aliados a 5 casillas el 5 % de los PV del árbol. Máximo: 1, +1 por cada 50 de Sabiduría; los destruidos también cuentan."),
    A("Muro de Rosales Espinosos", { pa: 1, mana: 10 }, { ...yo, elem: "madera", crea: { nombre: "Rosal espinoso", pv: "A.PV*0.1", max: "10 + floor(A.INT/10)", cuentan: "todos", efectos: [recibe({ dano: "3", tipo: "verdadero" }), recibe({ dano_golpe: 5 }, { prob: 10 })] } }, "Invocas un rosal con el 10 % de tus PV que hace 3 de daño a quien lo ataque y, un 10 % de las veces, devuelve el 5 % del golpe. Máximo por combate: 10, +1 por cada 10 de Inteligencia.")
  ],
  EXMACHINA: [
    P("Inmunidad Biomecánica", { inmune: ["sangrado", "hemorragia", "venen", "enfermedad"], inmune_hasta: 4 }, "Inmune a sangrado, veneno y enfermedades provocados por habilidades de rango 4 o inferior."),
    P("Análisis Nato", { aprende: true }, "No tienes activas propias: aprendes las ajenas. Un ataque, tras verlo 10 veces o recibirlo 3 (cuentan las peleas anteriores); lo demás, al verlo completo. Lo aprendido queda en tu ficha y cuesta lo mismo que el original. Rinde al 100 % si es de rango inferior, al 90 % si es de tu rango y al 50 % si es de un rango superior.", "Puedes retirar habilidades equipadas una vez cada 24 horas: desde el primer cambio tienes 10 minutos para reorganizarte. Equipar en un hueco libre no cuenta.")
  ],
  HOBBIT: [
    P("Gastronomía Prodigiosa", {}, "La comida que preparas rinde el doble. 10 % de que cada una sea un Tributo Dorado.", "Cocina y tributos los lleva el DM."),
    P("Preparación Automática", {}, "Preparas solo las recetas de rango inferior; lo perecedero dura 10 veces más.", "Lo aplica el DM."),
    A("Tributo Viviente", { pa: 1, mana: 5 }, { ...yo, tributo: true, crea: { nombre: "Monstruo gastronómico", pct: 40, sin_cura: true, guardable: true } }, "Gastas un Tributo Dorado para invocar un monstruo gastronómico con el 10 % de tus estadísticas por rango (40 % con un tributo de rango 4). No puede curarse. Si sobrevive, se queda en tu almacén gastronómico."),
    A("Almacén gastronómico", { pa: 1, mana: 5 }, { ...yo, manual: true, saca: { nombre: "Monstruo gastronómico", pct: 40, sin_cura: true } }, "Guardas o sacas monstruos gastronómicos y comida (80 espacios). Nada se estropea.", "La comida la lleva el DM; los monstruos guardados se sacan con su propia acción.")
  ],
  HAMUSUTA: [
    P("Tentación Irresistible", {}, "Ante un botón o mecanismo tiras 1d10: solo con un 10 evitas pulsarlo.", "La tirada la pide el DM desde tu ficha."),
    P("Dualidad del Hámster", { dualidad: 12 }, "Alternas cuando quieras entre tu personalidad adorable y el Hámster del Mal; cada cambio dura 12 horas. Decide qué Ruleta del Destino usas."),
    A("Botón del Destino", { pa: 1, mana: 5 }, { ...yo, efectos: [sobreMi(est("Botón del Destino", 999, { acumula: true }))] }, "Materializas un botón, necesario para usar la Ruleta del Destino."),
    A("Ruleta del Destino: Fortuna y Caos", { pa: 1, mana: 5, en: 5 }, { lado: "cualquiera", alcance: 25, requiere: "Botón del Destino", elige: [
      { name: "Ruleta del Destino (adorable)", cara: "adorable", tabla: { dado: "d(10)", filas: [
        { h: 1, n: "Explosión", hacer: [{ dano: "A.PV*0.05", tipo: "verdadero", a: "yo" }] }, { h: 2, n: "Mitad y mitad", hacer: [mal("Mitad y mitad", 999, { siguiente: -50 })] }, { h: 3, n: "Nada" }, { h: 4, n: "Protección inesperada", hacer: [est("Protección inesperada", 999, { impacto: 0.5 })] }, { h: 5, n: "Nada" },
        { h: 6, n: "Curación", hacer: [{ curar: "B.PV*0.2" }] }, { h: 7, n: "Nada" }, { h: 8, n: "Mala suerte", hacer: [mal("Mala suerte", 999, { impacto: 2 })] }, { h: 9, n: "Nada" }, { h: 10, n: "Milagro", hacer: [est("Milagro", 999, { siguiente: 100 })] }] } },
      { name: "Ruleta del Destino (Hámster del Mal)", cara: "mal", tabla: { dado: "d(10)", filas: [
        { h: 1, n: "Daño verdadero", hacer: [{ dano: "B.PV*0.05", tipo: "verdadero" }] }, { h: 2, n: "Tornado", hacer: [{ golpe: { tipo: "magico", base: "20", elem: "viento", estalla: 2, empuja: { n: 2 } } }] }, { h: 3, n: "Potencia en área", hacer: [{ ...est("Potencia en área", 999, { siguiente: 50 }), grupo: "junto", radio: 3 }] }, { h: 4, n: "Anulación", hacer: [est("Anulación", 999, { impacto: 0 })] },
        { h: 5, n: "Lluvia de bombas", hacer: [{ tabla: { dado: "d(10)", filas: [{ h: 3, n: "Bombas", hacer: [{ golpe: { tipo: "magico", base: "60", estalla: 4 } }] }, { h: 6, n: "Bombas aturdidoras", hacer: [{ golpe: { tipo: "magico", base: "60", estalla: 4, efectos: [golpea(paraliza("Aturdimiento"))] } }] }, { h: 10, n: "Confeti" }] } }] }, { h: 6, n: "Nada" },
        { h: 7, n: "Invisibilidad", hacer: [est("Invisible", 2, { invisible: true })] }, { h: 8, n: "Fiesta" }, { h: 9, n: "Curación", hacer: [{ curar: "B.PV*0.3" }] }, { h: 10, n: "777", hacer: [est("777", 999, { siguiente: 0, verdadero: 100 })] }] } }] }, "Gastas un botón y un d10 decide qué le pasa a quien señales, hasta 25 casillas, según tu personalidad activa.")
  ],
  KAME: [
    P("Fortaleza Quelonia", { recibe: { pct: -10 } }, "Recibes un 10 % menos de daño físico y mágico."),
    P("Contraataque Quelonio", { parry: { desde: 95, refleja: 50 } }, "Ante un ataque directo, con 95 o más en 1d100 lo desvías y devuelves la mitad de su daño."),
    A("Bendición del Mar", { pa: 1, mana: 25 }, { ...yo, recarga: 6, elem: "agua", efectos: [sobreMi([{ ...est("Bendición del Mar", 3, { mult: { DEFF: 2, DEFM: 2 }, por_turno: { curar: "A.PV*0.03" } }), grupo: "otros", radio: 2 }, est("Bendición del Mar", 3, { mult: { DEFF: 3, DEFM: 3 }, por_turno: { curar: "A.PV*0.06" } })])] }, "Durante 3 turnos triplicas tus defensas y regeneras un 6 % de PV; los aliados a 2 casillas las duplican y regeneran un 3 %. Recarga: 6 turnos."),
    A("Avalancha del Océano", { pa: 2, mana: 33 }, { tipo: "magico", base: "22", elem: "tierra,agua", objetivo: "linea", ancho: 3, alcance: 7, empuja: { n: 2 }, efectos: [prob(5, paraliza("Contusión"))] }, "Corriente de 3 × 7 casillas: 22 de daño mágico, empuja 2 casillas y 5 % de Contusión: pierde 1 turno.")
  ],
  HADA: [
    P("Bendición Feérica", { polvo: 100, efectos: [turno({ curar_mana: "A.PMA*0.01" })] }, "Recuperas un 1 % de tu maná por turno y produces 100 g de Polvo de Hada al día."),
    P("Bendición de la Naturaleza", { dano: { pct: 100, ambiente: ["sol", naturaleza], juntos: true }, alivia: { estado: "maldicion", pct: 50 } }, "Con luz solar y naturaleza abundante, +100 % de eficacia. Las maldiciones te afectan la mitad."),
    A("Danza de las Mil Luciérnagas", { pa: 1 }, { tipo: "magico", base: "6", elem: "luz", objetivo: "aleatorio", alcance: 10, gasta_pm: 1, golpes: "dd(N, 6)", mana_golpe: 1 }, "Vuelas gastando los PM que te queden: cada casilla deja 1d6 luciérnagas (1 de maná cada una) que hacen 6 de daño mágico de Luz a enemigos a 10 casillas."),
    A("Espejismo Feérico", { pa: 1, mana: 15 }, { ...yo, recarga: 6, elem: "luz", efectos: [sobreMi(est("Espejismo", 3, { senuelos: "1 + floor(A.INT/30)" }))] }, "Creas una copia de luz (+1 por cada 30 de INT) durante 3 turnos: quien te ataque puede golpear a una copia. Recarga: 6 turnos.")
  ],
  RAKUN: [
    P("Ingeniería Reforzada", { construye: { pv: 3 } }, "Tus construcciones tienen el triple de vida y resistencia."),
    P("Almacén Estructural", { almacen: 50 }, "Guardas hasta 8 estructuras tuyas y 50 tipos de materiales y herramientas. Sacar una estructura viviente no cuesta nada.", "Las estructuras las registra el DM en tu ficha."),
    A("Prensa Hidráulica", { pa: 3, mana: 30 }, { tipo: "fisico", base: "20", centro: "30", elem: "tierra", alcance: 6, estalla: 1 }, "Dos placas de tierra se cierran sobre un área de 3 casillas de ancho: 20 de daño físico, y 10 más por aplastamiento a quien queda justo en medio (el objetivo que elijas).", "La carta no indica el alcance: se usan 6 casillas."),
    A("Ladrillo Dorado", { pa: 4, mana: 50 }, { ...yo, anima: true, crea: { nombre: "Estructura viviente", pct: 120, max: "8", sin_cura: true } }, "Das vida a una estructura que hayas construido: actúa sola con el 120 % de tus estadísticas (30 % por rango) y suma su propia vida. Cuesta además, de tus PV, un 5 % de la vida de la estructura. Sigue viva después de la pelea y otro día la sacas gratis; si la destruyen, la pierdes. Hasta 8; no puede curarse.")
  ],
  TORA: [
    P("Espinas del Tigre Carmesí", { critico: 50 }, "Cada golpe crítico invoca un gato espiritual que, al acabar tu turno, dispara al enemigo que lo recibió: daño mágico eléctrico igual al 50 % del que hiciste ese turno."),
    P("Duelo Justo", { duelo: 3 }, "Tus habilidades activas de daño (de cualquier origen, pero no los golpes básicos ni los ataques con arma) hacen +200 % de daño (300 % en total; 400 % si además coinciden con tu raíz espiritual) contra el enemigo de tu duelo, el primero al que golpeas. Si golpeas a otro lo pierdes hasta eliminar a los enemigos extra."),
    A("Aullido del Trueno Carmesí", { pa: 2, mana: 20, en: 20 }, { tipo: "magico", base: "7", golpes: 5, objetivo: "fila", alcance: 2, recarga: 5, elem: "electricidad", efectos: [sobreMi(est("Espíritu del Trueno Carmesí", 2, { dano_cac: 50, elem_cac: "electricidad" }))] }, "5 pulsaciones de 7 de daño mágico eléctrico a los enemigos en un radio de 2 casillas. Durante 2 turnos, tus ataques cuerpo a cuerpo son eléctricos y hacen +50 % de daño final. Recarga: 5 turnos."),
    A("Arte Secreta: Danza de las Siete Garras", { pa: 2, mana: 10, en: 10 }, { tipo: "fisico", base: "10", golpes: "1d6", objetivo: "linea", alcance: 2, cac: true, elem: "bestia", efectos: [prob(30, est("Sangrado Explosivo", 4, { malo: true, del_golpe: 10 }))] }, "1d6 zarpazos de 10 de daño físico a los enemigos en línea, hasta 2 casillas. Cada zarpazo tiene un 30 % de provocar Sangrado Explosivo: 10 % de su daño por turno durante 4 turnos.")
  ]
};

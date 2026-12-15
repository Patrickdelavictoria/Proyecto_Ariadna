// Reglas de experiencia y niveles de personaje.
// Si las reglas de la mesa cambian, basta con ajustar las constantes y la curva de este archivo.

export const MAX_LEVEL = 100;
// Máximo de experiencia que el director puede sumar o restar en una sola operación.
export const MAX_XP_GRANT = 100000;

// XP acumulada necesaria para llegar al nivel `level` (el nivel 1 se tiene con 0 XP):
// nivel 2 = 100, nivel 3 = 300, nivel 4 = 600, nivel 5 = 1000...
export const xpForLevel = (level) => 50 * level * (level - 1);

export function levelFromXp(xp) {
  let level = Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
  level = Math.min(MAX_LEVEL, Math.max(1, level));
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level++;
  while (level > 1 && xpForLevel(level) > xp) level--;
  return level;
}

// Las fichas antiguas no guardan XP: se deduce del nivel que ya tenían.
export const sheetXp = (sheet) => sheet.xp ?? (sheet.level ? xpForLevel(sheet.level) : 0);

// Datos para dibujar la barra de experiencia en la ficha.
export function levelInfo(sheet) {
  const level = sheet.level || 0;
  return {
    xp: Math.max(sheetXp(sheet), level ? xpForLevel(level) : 0),
    xpFloor: level ? xpForLevel(level) : 0,
    xpNext: level && level < MAX_LEVEL ? xpForLevel(level + 1) : null
  };
}

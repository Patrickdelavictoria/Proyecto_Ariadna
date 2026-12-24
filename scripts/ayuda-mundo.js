// Lo que comparten las pruebas del mundo vivo: buscar un claro, pasear y mirar lo que está pasando. Está aquí y no en
// test/ porque «node --test» ejecuta todo lo que hay en esa carpeta.
export const S = 1000;
export const activos = (mesa) => mesa.sql("SELECT * FROM mundo_eventos WHERE estado='activo' ORDER BY id").all().then((r) => r.results);
export const hay = (mesa) => async () => (await activos(mesa)).length > 0;
// Pasea a los jugadores entre dos casillas y deja pasar el reloj hasta «seg» segundos o hasta que «ya» se cumpla.
export async function pasear(mesa, { desde, seg, sitios, presentes = Object.keys(sitios).map(Number), ya = () => false }) {
  for (let s = 0; s <= seg; s += 7) {
    const d = s / 7 % 2;
    await mesa.colocar(Object.fromEntries(Object.entries(sitios).map(([p, [x, y]]) => [p, [x + d, y]])));
    await mesa.app.latido({ now: desde + s * S, presentes });
    if (await ya()) return desde + s * S;
  }
  return null;
}
// Un claro del Lobby lejos del campamento, con sitio alrededor.
export async function claro(mesa) {
  const m = await mesa.mapa(), libre = (x, y) => m.tiles[y * 300 + x] === "a" && ".L".includes(m.props[y * 300 + x]);
  for (let y = 210; y < 290; y++) for (let x = 100; x < 290; x++) {
    let ok = true;
    for (let j = -3; j <= 3 && ok; j++) for (let i = -3; i <= 4 && ok; i++) ok = libre(x + i, y + j);
    if (ok) return [x, y];
  }
  throw Error("no hay claro");
}

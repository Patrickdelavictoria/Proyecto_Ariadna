"""Hojas de la Viruta blanca y la ceniza a partir de la negra. Solo cambia el pelo: los ojos rojos se quedan.
Uso: python scripts/colores-viruta.py     (no necesita nada instalado)"""
import struct
import zlib
from pathlib import Path

CARPETA = Path(__file__).resolve().parents[1] / "media/chibi/combate"
# De la sombra a la luz del pelo.
TONOS = {
    "blanca": [(74, 68, 84), (150, 143, 158), (214, 209, 214), (246, 243, 238), (255, 255, 252)],
    "ceniza": [(38, 37, 43), (78, 77, 83), (117, 115, 118), (156, 153, 152), (196, 192, 188)],
}


def abrir(ruta):
    datos = ruta.read_bytes()
    assert datos[:8] == b"\x89PNG\r\n\x1a\n"
    i, trozos, paleta, alfa = 8, b"", [], b""
    while i < len(datos):
        n, tipo = struct.unpack(">I4s", datos[i:i + 8])
        cuerpo = datos[i + 8:i + 8 + n]
        if tipo == b"IHDR":
            ancho, alto, bits, color, _, _, entrelazado = struct.unpack(">IIBBBBB", cuerpo)
            assert bits == 8 and not entrelazado and color in (2, 3, 6), (bits, color, entrelazado)
        elif tipo == b"PLTE":
            paleta = [tuple(cuerpo[k:k + 3]) for k in range(0, n, 3)]
        elif tipo == b"tRNS":
            alfa = cuerpo
        elif tipo == b"IDAT":
            trozos += cuerpo
        i += n + 12
    canales = {2: 3, 3: 1, 6: 4}[color]
    crudo, linea, previa, pixeles = zlib.decompress(trozos), ancho * canales, bytes(ancho * canales), []
    for y in range(alto):
        filtro, fila = crudo[y * (linea + 1)], bytearray(crudo[y * (linea + 1) + 1:(y + 1) * (linea + 1)])
        for x in range(linea):
            a, b = fila[x - canales] if x >= canales else 0, previa[x]
            c = previa[x - canales] if x >= canales else 0
            if filtro == 1: fila[x] = (fila[x] + a) & 255
            elif filtro == 2: fila[x] = (fila[x] + b) & 255
            elif filtro == 3: fila[x] = (fila[x] + (a + b) // 2) & 255
            elif filtro == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                fila[x] = (fila[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        previa = bytes(fila)
        for x in range(ancho):
            v = fila[x * canales:(x + 1) * canales]
            if color == 3: pixeles.append((*paleta[v[0]], alfa[v[0]] if v[0] < len(alfa) else 255))
            elif color == 2: pixeles.append((*v, 255))
            else: pixeles.append(tuple(v))
    return ancho, alto, pixeles


def guardar(ruta, ancho, alto, pixeles):
    def trozo(tipo, cuerpo):
        return struct.pack(">I", len(cuerpo)) + tipo + cuerpo + struct.pack(">I", zlib.crc32(tipo + cuerpo))
    filas = b"".join(b"\0" + b"".join(bytes(p) for p in pixeles[y * ancho:(y + 1) * ancho]) for y in range(alto))
    ruta.write_bytes(b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 6, 0, 0, 0))
                     + trozo(b"IDAT", zlib.compress(filas, 9)) + trozo(b"IEND", b""))


ancho, alto, pixeles = abrir(CARPETA / "enemigo_21_hoja.png")
pelo = lambda p: p[3] > 0 and max(p[:3]) - min(p[:3]) < 46
luces = sorted(sum(p[:3]) / 3 for p in pixeles if pelo(p))
oscuro, claro = luces[len(luces) // 50], luces[-len(luces) // 50]
for nombre, tonos in TONOS.items():
    def tinte(p):
        if not pelo(p):
            return p
        k = min(1, max(0, (sum(p[:3]) / 3 - oscuro) / (claro - oscuro))) ** .62 * (len(tonos) - 1)
        i = min(len(tonos) - 2, int(k))
        return (*(round(a + (b - a) * (k - i)) for a, b in zip(tonos[i], tonos[i + 1])), p[3])
    guardar(CARPETA / f"enemigo_21_{nombre}_hoja.png", ancho, alto, [tinte(p) for p in pixeles])
    print("hecha", nombre, f"{ancho}x{alto}")

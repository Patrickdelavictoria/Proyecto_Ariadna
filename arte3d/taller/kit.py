# Kit para hacer personajes en serie: cabeza, pelo, ropa, calzado, mochila y movimientos ya resueltos.
# Cada receta (vincere.py, sakury.py...) da sus medidas, sus colores y lo que solo lleva ese personaje.
# La cabeza se arma con las medidas de una cara aprobada (mujer: Shiro Lin; hombre: Dranx) y K.sale() la lleva a su sitio y tamano.
# El cuerpo va en metros reales. F es "hacia delante" (y = -F).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personaje import *
from andar import *
from partes import *
from rostro import *

S2 = ((1, '.L'), (-1, '.R')); LR = ('.L', '.R'); BRAZOS = ('brazo.L', 'brazo.R', 'antebrazo.L', 'antebrazo.R')
Q3 = lambda x, f, z: V((x, -f, z)); lienzo = lambda X, c: np.ones((*X.shape, 3)) * srgb(c); CAB = lambda *_: {'cabeza': 1.0}; uno = lambda b: (lambda *_: {b: 1.0})
def delin(q): q = np.asarray(q, float); return np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055)
def hexa(c): return '#' + ''.join('%02x' % int(round(255 * min(max(float(x), 0), 1))) for x in c)
def medio(a, b, t): return hexa(srgb(a) * (1 - t) + srgb(b) * t)
def ejes(n, up=(0, 0, 1)): n = V(n).normalized(); ex = V(up).cross(n); ex = ex.normalized() if ex.length > 1e-3 else V((1, 0, 0)); return ex, n.cross(ex), n
def lados(**k):
    """Escribe una postura para los dos lados: el izquierdo tal cual y el derecho en espejo."""
    r = {}
    for n, v in k.items(): r[n + '.L'] = v; r[n + '.R'] = (-v[0], *v[1:]) if n in 'mcdok' else (-v[0], v[1], v[2], *(-x for x in v[3:4]), *v[4:]) if n == 'p' else v
    return r


# Bulto del pelo pegado a la cabeza: (altura, lado, frente, atras), en las medidas de la cara de muestra
PELO = {'mujer': [(1.548, .018, .018, .020), (1.541, .040, .044, .050), (1.528, .062, .068, .080), (1.509, .081, .088, .104), (1.486, .094, .1005, .121), (1.460, .102, .1075, .132), (1.432, .1055, .1120, .138), (1.405, .1055, .1110, .139), (1.380, .104, .105, .136), (1.350, .101, .099, .130), (1.310, .095, .093, .119), (1.250, .088, .088, .102)],
        'hombre': [(1.603, .018, .020, .020), (1.596, .042, .048, .048), (1.582, .066, .078, .074), (1.560, .086, .103, .096), (1.532, .099, .122, .111), (1.500, .106, .133, .120), (1.465, .108, .138, .123), (1.430, .107, .136, .121), (1.395, .104, .130, .115), (1.355, .100, .122, .105), (1.310, .094, .114, .092), (1.260, .086, .104, .076)]}
D_M = [(189, 0, 1481, 86), (191, 0, 1456, 90.5), (215, 0, 1434, 90), (220, 0, 1424, 88.5), (224, 0, 1412, 86.5), (225, 0, 1402, 85), (227, 0, 1387, 83.8), (233, 0, 1373.8, 88.4), (232, 0, 1366.4, 94.4), (231, 0, 1360.9, 100), (230, 0, 1356.8, 104.4), (229, 0, 1354.8, 105.5), (228, 0, 1350.4, 101.8), (65, 0, 1345.8, 97.2), (64, 0, 1341.3, 94.6), (63, 0, 1333.2, 91.4),
       (20, 0, 1324, 86.4), (27, 0, 1321.1, 85.9), (28, 0, 1315, 82), (72, 0, 1309.7, 80), (73, 0, 1305, 78.5), (77, 0, 1298.4, 75.9), (75, 0, 1294.6, 71.6), (76, 0, 1293.6, 65), (92, 0, 1296.5, 48), (120, 0, 1301, 33), (88, 11.5, 1299.2, 61), (89, 22.6, 1306.6, 58), (95, 33.6, 1315, 54), (101, 44.6, 1324.8, 47.5), (109, 54.4, 1335.4, 40), (129, 61.8, 1346, None), (139, 67.2, 1357.4, None), (140, 71.4, 1369, None), (143, 75.2, 1385, None), (152, 78, 1400, None), (157, 79.5, 1418, None), (160, 80, 1434, None)]
D_H = [(252, 0, 1503, 140), (257, 0, 1476.7, 147), (275, 0, 1454.5, 150.2), (280, 0, 1442, 150.6), (250, 0, 1428.5, 150), (158, 0, 1417, 148.2), (157, 0, 1403, 147.6), (156, 0, 1392.5, 152.8), (153, 0, 1383.5, 159.6), (145, 0, 1375.8, 166.8), (152, 0, 1371.2, 171.2), (151, 0, 1368, 172), (150, 0, 1362.5, 166.2), (143, 0, 1355.5, 156.2), (159, 0, 1348, 154.2),
       (160, 0, 1334.5, 153.4), (207, 0, 1326.2, 148.4), (210, 0, 1322.8, 148), (122, 0, 1313, 142.5), (121, 0, 1305, 141.6), (109, 0, 1297, 140.2), (102, 0, 1291.8, 137.4), (101, 0, 1289.4, 131), (100, 0, 1290.5, 122.5), (99, 0, 1298, 108.5), (35, 0, 1306, 94), (103, 3.9, 1290.2, 130.6), (104, 4.4, 1292.5, 137), (97, 5.2, 1291.6, 121.8), (105, 7, 1291.6, 129.8), (106, 7.4, 1293.8, 136.2), (107, 15.4, 1298, 128.4), (96, 13.6, 1294.7, 120),
       (91, 28, 1302.6, 104.5), (95, 30.5, 1305.6, 114), (90, 44.5, 1314, 102), (46, 43, 1310.8, 87), (49, 58.5, 1325.4, 91.5), (40, 55.2, 1318.4, 73), (45, 69.2, 1338, 85), (36, 63.5, 1327.6, 60.5), (42, 74, 1349.4, 81.5), (30, 70.4, 1338.8, 54.5), (37, 77.6, 1362, 79.5), (26, 75.6, 1351.8, 51), (31, 80.6, 1378, 76), (27, 78.6, 1366, 48), (32, 81.8, 1379.6, 45.5),
       (38, 83.5, 1398.8, 73), (43, 85, 1417.5, 72), (47, 86, 1434.2, 72), (50, 86, 1450.6, 72), (39, 83.5, 1400.4, 48), (44, 85, 1419, 48), (48, 86, 1437, 48), (52, 86, 1453, 49)]
NAR_M = [(233, 0, 1373.8, 88.4), (232, 0, 1366.4, 94.4), (231, 0, 1360.9, 100), (230, 0, 1356.8, 104.4), (229, 0, 1354.8, 105.5), (228, 0, 1350.4, 101.8), (65, 0, 1345.8, 97.2), (64, 0, 1341.3, 94.6), (63, 0, 1333.2, 91.4), (241, 7.6, 1372.3, 85.7), (235, 6.7, 1365.1, 90.7), (234, 3.1, 1360.1, 98.7), (240, 6.3, 1358.8, 95), (236, 1.3, 1356.3, 103.5), (237, 1.2, 1354.8, 104.2), (238, 5.2, 1353.8, 97.8), (239, 3, 1351.3, 100.1), (107, 10.5, 1350.1, 91.2), (68, 6.2, 1346.1, 93.8)]      # la nariz de la muestra, para bajarla entera
NAR_H = [(157, 0, 1403, 147.6), (156, 0, 1392.5, 152.8), (153, 0, 1383.5, 159.6), (145, 0, 1375.8, 166.8), (152, 0, 1371.2, 171.2), (151, 0, 1368, 172), (150, 0, 1362.5, 166.2), (143, 0, 1355.5, 156.2), (159, 0, 1348, 154.2), (155, 5, 1402, 146.7), (154, 3.6, 1391.3, 152.3), (139, 2.6, 1383.2, 158.3), (144, 2.1, 1375.4, 165.1), (138, 6.7, 1373.3, 158.9), (140, 5.2, 1366.7, 161.8), (141, 6.6, 1358.4, 154.7), (136, 12.6, 1369.9, 151.6), (137, 10, 1362.6, 153.5), (135, 14.3, 1377.8, 149)]
OJO_M = ([(22.5, 1386.4), (25.5, 1390), (30, 1393.3), (36, 1396.3), (43, 1398.3), (50, 1399), (57, 1398.7), (62.5, 1397.4), (66.5, 1395.2), (69, 1392.6)], [(22.5, 1386.4), (23.4, 1383.4), (26, 1380.4), (30, 1377.6), (36, 1375.2), (43, 1374.2), (50, 1374.6), (56, 1376.7), (60.5, 1379.7), (64.5, 1383.9), (67.5, 1388.6), (69, 1392.6)])
OJO_H = ([(28.5, 1403), (31, 1407.8), (35.5, 1411.8), (42, 1415.2), (50, 1417.8), (57, 1419), (64, 1419), (70, 1417.6), (74.4, 1415), (77, 1411.6)], [(28.5, 1403), (29.5, 1399.4), (32.8, 1395.8), (38.5, 1392.8), (46, 1391.2), (54, 1391.2), (61.5, 1392.6), (67.5, 1395.6), (72.3, 1400.4), (75.6, 1406.2), (77, 1411.6)])
CARA_M = [(0, '#dfac9f'), (.10, '#e6b8ab'), (.25, '#edc7b9'), (.42, '#f1d1c3'), (.56, '#f4dacd'), (.75, '#f9e5da'), (.95, '#fff0e7')]; CARA_H = [(0, '#d8a088'), (.10, '#e1ad93'), (.25, '#eabb9f'), (.42, '#f0c8aa'), (.56, '#f4d1b3'), (.75, '#f9dcc1'), (.95, '#ffe9d4')]
PIEL_M = [(0, '#bf8078'), (.08, '#cf958b'), (.20, '#dfab9f'), (.36, '#e9beb0'), (.54, '#f1cfc1'), (.72, '#f5dccf'), (.92, '#fcebe0')]; PIEL_H = [(0, '#b27560'), (.08, '#c58a72'), (.20, '#d8a088'), (.36, '#e6b699'), (.54, '#f1caad'), (.72, '#f6d7bc'), (.92, '#fde5cf')]


class Kit:
    def __init__(s, nombre, titulo, base, k, menton, nariz, ancho=1.0, piel=None, vol=(1, 1, 1), quijada=0.0, muestras=(896, 384, 1024, 512)):
        """base: mujer u hombre. k: tamano de la cabeza respecto de la cara de muestra; ancho: cuanto mas ancha. menton: su altura; nariz: hasta donde sale la punta. vol: bulto del pelo (lados, frente, atras). quijada: cuanto se afila la cara de los ojos a la boca (.15 = 15%)."""
        s.P = P = Personaje(nombre, titulo, muestras=muestras); s.M = P.M; s.mujer = m = base == 'mujer'; s.base, s.k, s.vol = base, k, vol; s.HU, s.HUL = {}, {}; s.kx = kx = k * ancho; s.fc = 0 if m else .030; P.tinte = .8; s.pies = {}; s.OBJ = []; s.uvp = s.uvh = s.uvr = None
        z0, f0, p0 = (1.2936, .1055, '#f4dacd') if m else (1.2894, .1720, '#f4d1b3'); zq, fq = ((1.392, 1.325), (-.060, .010)) if m else ((1.408, 1.332), (-.020, .050)); s.a = lambda p: V((p[0] * kx * (1 - quijada * float(suave(*zq, p[2]) * suave(*fq, -p[1]))), -(nariz + (-p[1] - f0) * k), menton + (p[2] - z0) * k)); s.de = lambda p: V((p[0] / kx, -((-p[1] - nariz) / k + f0), z0 + (p[2] - menton) / k))
        q = lin(piel or p0) / lin(p0); s.t = lambda c: hexa(delin(np.clip(lin(c) * q, 0, 1))); E = lambda l: escalera([(a, s.t(c)) for a, c in l]); P.rampa('cara', *E(CARA_M if m else CARA_H)); P.tonos('piel', *E(PIEL_M if m else PIEL_H)); P.color('piel_bajo', s.t('#dfab9f' if m else '#d59b83'), 'piel')
        P.tonos('piel_cuello', [s.t(c) for c in (('#94605e', '#b27c77', '#c6938a') if m else ('#94604f', '#b57d69', '#c89078'))], [0, .15, .45]); P.tonos('ojo', ['#ddd5e4', '#ffffff'], [0, .10], 1); P.color('tinta', '#1f0f1d', 'fija')

    # ---------------------------------------------------------------- colores
    def tela(s, n, c, k=(.58, .79, 1, 1.17, 1.40), cortes=(0, .08, .30, .72, .94), tinte='#2a1440', a=.10, pliega=False):
        """Color con sus sombras: c es el que se ve con luz normal. pliega: guarda ademas uno mas claro y otro mas oscuro, para facetas sueltas."""
        t = [hexa(srgb(c) * x * (1 - a) + srgb(tinte) * a if x < 1 else srgb(c) * x) for x in k]; s.P.tonos(n, t, list(cortes))
        if pliega: s.P.color(n + '_luz', hexa(srgb(t[-1]) * 1.13), n); s.P.color(n + '_som', hexa(srgb(t[-1]) * .85), n)
        return n

    def clara(s, n, c, **k): return s.tela(n, c, (.62, .83, 1, 1.07, 1.13), **{'tinte': '#5a4a8a', 'a': .16, **k})

    def oro(s, n='oro_viejo'): s.P.tonos(n, ['#643b17', '#8f5f27', '#bb8735', '#d6a84c', '#f4dc95'], [0, .10, .34, .72, .93]); return n

    def azulejo(s, nombre, r, rampa, dibuja):
        """Dibujo chico que se usa muchas veces (resorte, cierre, petalo, hoja, parche). dibuja(U, V): colores, con U y V de 0 a 1. Devuelve uv(u, v)."""
        Z_ = Plana(s.P.T, r, (0, 0, 1, 1), rampa, nombre); s.P.zonas.append(Z_); s.P.pinta(Z_, dibuja(*Z_.puntos()), vista=True); return lambda u, v: Z_.uv((u, 0, v))

    def resorte(s, nombre, r, rampa, c, n=5, costura=True, hondo=.55, luz=1.16):
        """Tejido de canale para punos y bordes. Devuelve f(i0, i1): el uvc de las filas i0 a i1 de una pieza."""
        os, cl = hexa(srgb(c) * hondo), hexa(srgb(c) * luz)

        def dibuja(U, V_):
            q = np.abs((U * n + .5) % 1 - .5); C = lienzo(U, c); C = tinta(C, borde(.17 - q, .03), os); C = tinta(C, borde(.13 - np.abs((U * n) % 1 - .62), .03), cl)
            return tinta(tinta(C, borde(V_ - .86, .02), os), borde(.07 - np.abs(V_ - .80), .02), cl, .5) if costura else C
        uv = s.azulejo(nombre, r, rampa, dibuja)
        return lambda i0, i1: (lambda i, j: [uv(j % 2, 1 - (i - i0) / (i1 - i0)), uv((j + 1) % 2, 1 - (i - i0) / (i1 - i0)), uv((j + 1) % 2, 1 - (i + 1 - i0) / (i1 - i0)), uv(j % 2, 1 - (i + 1 - i0) / (i1 - i0))] if i0 <= i < i1 else None)

    def cierre(s, nombre, r, rampa, c, zs, n=60, ancho=(.30, .70), tela=None):
        """Cremallera pintada a lo largo del filo. zs: alturas de las filas, de arriba abajo. Devuelve f(j0): el uvc de la columna j0."""
        def dibuja(U, V_):
            C = lienzo(U, tela or hexa(srgb(c) * .45)); m = borde(U - ancho[0], .02) * borde(ancho[1] - U, .02); C = tinta(C, m, hexa(srgb(c) * .60)); return tinta(C, m * borde(.25 - np.abs((V_ * n) % 1 - .5), .04), hexa(np.minimum(srgb(c) * 1.10, 1)))
        uv = s.azulejo(nombre, r, rampa, dibuja); v = lambda i: (zs[i] - zs[-1]) / (zs[0] - zs[-1]); return lambda j0: (lambda i, j: [uv(0, v(i)), uv(1, v(i)), uv(1, v(i + 1)), uv(0, v(i + 1))] if j == j0 else None)

    def facetas(s, C, X, Y, caja, nx, ny, claro, oscuro, semilla=1, luz=.24, sombra=.28, a=.8):
        """Planos pintados sobre la tela, como los de las laminas: triangulos sueltos mas claros y mas oscuros. caja: x0, y0, x1, y1."""
        g = np.random.default_rng(semilla); x0, y0, x1, y1 = caja; dx, dy = (x1 - x0) / nx, (y1 - y0) / ny; k = lambda si: float(g.uniform(-.36, .36)) * si; Q = [[(x0 + dx * (i + k(0 < i < nx)), y0 + dy * (j + k(0 < j < ny))) for i in range(nx + 1)] for j in range(ny + 1)]
        for j in range(ny):
            for i in range(nx):
                p, q, r, t = Q[j][i], Q[j][i + 1], Q[j + 1][i + 1], Q[j + 1][i]
                for f in ((p, q, r), (p, r, t)) if g.random() < .5 else ((p, q, t), (q, r, t)):
                    u, w = g.random(), float(g.uniform(.45, 1))
                    if u < luz + sombra: C = tinta(C, poligono(X, Y, f), claro if u < luz else oscuro, a * w)
        return C

    def rama(s, C, X, Y, pts, w=.0042, hojas=7, largo=.040, ancho=.0115, semilla=1, c=('#6d9f41', '#94c45c', '#263f1f'), desde=.03, filo=.0024):
        """Enredadera pintada: tallo con su filo y hojas a los dos lados. pts: (x, y) en metros, de donde nace a la punta."""
        L = curva2(pts, 48); g = np.random.default_rng(semilla); base, claro, os = c; H = []; FO = ((0, .10), (.14, .62), (.36, 1), (.62, .82), (.85, .36), (1, 0))
        for k in range(hojas):
            u = desde + (1 - desde) * (k + .8) / hojas; i = min(int(u * (len(L) - 1)), len(L) - 2); p, q = np.array(L[i]), np.array(L[i + 1]); t = (q - p) / (np.hypot(*(q - p)) + 1e-9); n = np.array((-t[1], t[0])) * (1 if k % 2 else -1); b = rad(float(g.uniform(38, 66)) if k < hojas - 1 else 8); H.append((p + n * w * .4, t * math.cos(b) + n * math.sin(b), largo * float(g.uniform(.80, 1.15)) * (1 if k < hojas - 2 else .8)))
        def hoja_(p, d, l, m, e=0.0, lado=(1, -1)): o = np.array((-d[1], d[0])); return [p + d * (l * u + (e if u else -e * .3)) + o * (lado[0] * (ancho * h + e) * m) for u, h in FO] + [p + d * (l * u + (e if u else -e * .3)) + o * (lado[1] * (ancho * h + e) * m) for u, h in FO[::-1]]
        C = tinta(C, trazo(X, Y, L, w + filo, w * .55 + filo), os)
        for p, d, l in H: C = tinta(C, poligono(X, Y, hoja_(p, d, l, l / largo, filo)), os)
        C = tinta(C, trazo(X, Y, L, w, w * .55), base); C = tinta(C, trazo(X, Y, [(x - w * .25, y + w * .25) for x, y in L], w * .34, w * .2), claro)
        for p, d, l in H: C = tinta(C, poligono(X, Y, hoja_(p, d, l, l / largo)), base); C = tinta(C, poligono(X, Y, hoja_(p, d, l, l / largo, lado=(1, 0) if d[0] < 0 else (0, -1))), claro); C = tinta(C, trazo(X, Y, [p, p + d * l * .86], .0010, .0006), os, .55)
        return C

    def pliegues(s, f0, mat, semilla, luz=.17, sombra=.20):
        """Aclara u oscurece facetas sueltas, como los planos pintados de las laminas."""
        g = np.random.default_rng(semilla); M = s.M
        for k in range(f0, len(M.f)):
            if M.mat[k] == mat and len(M.f[k]) == 3: x = g.random(); M.mat[k] = mat + '_luz' if x < luz else mat + '_som' if x < luz + sombra else mat

    # ---------------------------------------------------------------- cara (en las medidas de la muestra)
    def rostro(s, iris, ojo=(1, 1, 0), raya=None, r=None, forma=2.0, ceja='#443247', cejas=None, cz=0.0, cg=1.0, cinc=0.0, abre=1.0, puntas=1.0, boca=True, ojos=None, molde=((), ()), mas={}, bajas=None, tope=None, cola=None, nariz=0.0):
        """iris: lo que pide iris_fino. raya: (medio ancho de la boca, cuanto suben las comisuras, que parte se pinta, cuanto se corre hacia arriba); no menos de .0155 de ancho: la malla se pliega.
        Lo que hace distinta cada cara, medido en su lamina con encima.mjs y pasado a las medidas de la muestra (milimetros):
        ojos: (filo de arriba, filo de abajo, centro del iris). Sin eso, ojo: (ancho, alto, inclinacion) sobre el ojo de siempre.
        molde: ((altura, cuanto se ensancha), ...) y ((medio ancho, cuanto sube), ...): la quijada, los pomulos y el menton. mas: puntos sueltos de la malla, {numero: (x, z, frente)}: nariz, puente, arco de la ceja.
        cejas: puntos en metros, o {1: izquierda, -1: derecha}; sin ellas, cz, cg y cinc mueven las de siempre. bajas: pestanas del filo de abajo (x, largo x, largo z, medio ancho). tope: hasta donde sube la frente. cola: cuanto baja la pestana por el rabillo.
        nariz: milimetros que baja la punta respecto de la muestra, con lo que la rodea. Una nariz corta y alta hace cara de nino."""
        P, M, m = s.P, s.M, s.mujer; s.v0 = len(M.v); (SU, IN), (c0, z0) = (OJO_M, (46, 1387)) if m else (OJO_H, (53, 1405)); H0 = 24.8 if m else 27.8
        if ojos: SU, IN, ci = ojos; sx, inc = 1, 0; z0 = ci[1]; c0 = ci[0]; al = max(z for _, z in SU) - min(z for _, z in IN); sz = al / H0
        else: sx, sz, inc = ojo
        fx = lambda x: float(np.interp(x, *(([18, 23, 35, 45, 56, 63, 69.5, 82], [73, 72.5, 71, 67.5, 60, 53, 45.5, 31]) if m else ([22, 28.5, 40, 54, 68, 78, 88], [135, 134.5, 133.5, 128.5, 117.5, 106.5, 94]))))
        en = lambda x, z: (x, z) if ojos else (c0 + (x - c0) * sx, z0 + (z - z0) * sz + inc * (x - c0)); mm = lambda l: [(x / 1000, z / 1000, fx(x) / 1000) for x, z in (en(*p) for p in l)]; SUP, INF = mm(SU), mm(IN); raya = raya or ((.0176, .0030) if m else (.0240, .0040)); w, c = raya[:2]; s.corta = raya[2] if len(raya) > 2 else 1; s.dzb = raya[3] if len(raya) > 3 else 0; zb = (1.3272 if m else 1.3310) + s.dzb
        fr = lambda x: float(np.interp(x, *(((0, .005, .010, .0145, .0176, .0225), (.0864, .0862, .0851, .0832, .0812, .0778)) if m else ((0, .0042, .0085, .0127, .0168, .0208, .0240), (.1500, .1498, .1490, .1474, .1452, .1424, .1392))))); RAYA = [(w * u, zb + c * u * u, fr(w * u)) for u in ((0, .284, .568, .824, 1) if m else (0, .175, .354, .53, .70, .867, 1))]
        FX, DZ = molde; fx_ = lambda z: float(np.interp(z, *zip(*FX))) if FX else 1.0; dz_ = lambda x: float(np.interp(x, *zip(*DZ))) if DZ else 0.0; sube = lambda x, z: s.dzb * 1000 * float(suave(1312, 1322, z) * suave(1366, 1346, z)) if x == 0 else 0      # al subir la boca, los labios van con ella
        DI = {n: (x * fx_(z) / 1000, (z + dz_(x) + sube(x, z)) / 1000, None if f is None else f / 1000) for n, x, z, f in (D_M if m else D_H)}; zt = 1354.8 if m else 1371.2; bn = lambda z: float(suave(zt + 42, zt + 8, z) * suave(zt - 24, zt - 6, z)); DI.update({n: (x / 1000, (z - nariz * bn(z) + sube(x, z)) / 1000, f / 1000) for n, x, z, f in (NAR_M if m else NAR_H)} if nariz else {}); s.nariz = nariz / 1000; DI.update({n: tuple(None if q is None else q / 1000 for q in p) for n, p in mas.items()}); s.DI = DI
        bor = (76, 88, 89, 95, 101, 109, 129, 139, 140, 143, 152, 157, 160) if m else (101, 96, 95, 90, 49, 45, 42, 37, 31, 38, 43, 47, 50); s.quij = [DI[n][:2] for n in bor]; s.quij0 = [(x / 1000, z / 1000) for q in bor for n, x, z, _ in (D_M if m else D_H) if n == q]; s.ancho_en = lambda z, l=None: float(np.interp(z, [q[1] for q in (l or s.quij)[1:]], [q[0] for q in (l or s.quij)[1:]])); s.zmen = s.quij[0][1]
        caja = (-.090, 1.282, .090, 1.462) if m else (-.090, 1.286, .090, 1.466)
        s.FAZ = F = Rostro(P, 'mujer', 1.02, (1.3548, .1055), (SUP, INF), RAYA, DI, (0, 512, 512, 1024), caja, 'cara', corta=lambda x, z, f: f < -.004 or z > (tope or 1.468), linea_=.42, puente=.14, parpado=.0082, bajo=.0072, pliegue=(.0087, .0076), sien=.012, cuello=(.030, .028, .004, .010, 'piel_bajo'), pone={47: .0815, 48: .0829, 56: (w + .0021, zb + c + .0002, fr(w)), 58: .0812}) if m else \
            Rostro(P, 'hombre', 1.123, (1.3680, .1720), (SUP, INF), RAYA, DI, (0, 512, 512, 1024), caja, 'cara', corta=lambda x, z, f: f < .012 or z > (tope or 1.505), linea_=.42, parpado=.0075, bajo=.0080, pliegue=(.0080, .0085), sien=.012, cuello=(.036, .034, .030, .012, 'piel_bajo'), alisa=[(.010, .050, 1.318, 1.352, 14)])
        F.huesos(*(((1.372, -.004), (1.296, .066)) if m else ((1.392, .030), (1.293, .135)))); P.suaves |= {'cara', 'cuello', 'ojos', 'iris', 'orejas'}; P.redondos['cara'] = ((0, -.004, 1.375), (.082, .096, .112), .78) if m else ((0, -.030, 1.400), (.098, .115, .135), .76)
        ci = ojos[2] if ojos else en(44.8, 1387.6) if m else en(52.5, 1405.6); r0 = r or ((.0127 * (1 + (sx - 1) * .8), .0138 * sz) if m else (.0124 * sx, .0158 * sz)); F.ojos((ci[0] / 1000, ci[1] / 1000), r0, (704, 384, 832, 512), (576, 384, 704, 512), forma=forma); x1 = F.sup[-1][0]
        pinta_globo(F, alto=.0072 * sz, sombra='#c3b4d0', oscuro='#8f7ba0', raya=s.t('#8a4b50'), esquina=s.t('#ecbcb4')) if m else pinta_globo(F, alto=.0068 * sz, sombra='#c9bbd0', oscuro='#9584a6', raya=s.t('#9a5f58'), esquina=s.t('#eec0ae')); X, Z = F.ZB.puntos(); P.A[F.ZB.sl] = tinta(P.A[F.ZB.sl], borde(X - x1 + .0018 + (.16 if ojos else .36) * np.clip(F.sup[-1][1] + .0009 - Z, 0, 1)) if m else borde(X - x1 + .0028 - .10 * np.clip(F.sup[-1][1] - .0036 - Z, 0, 1)), '#33161f')
        iris_fino(F, **iris); g = abre
        if m: F.pestanas([(0, .0008 * g), (.10, .0018 * g), (.30, .0031 * g), (.55, .0044 * g), (.80, .0055 * g), (1, .0057 * g)], (.0068 * puntas, .0038 * puntas), 'tinta', dentro=.0014, cola=cola or .27, hueco=(.0050 * puntas, -.0011), panza=(.0012, -.0070) if not cola else (.0012, -.0070 * cola / .27), abajo=tuple((en(x, 0)[0] / 1000, a, b, d) for x, a, b, d in ((50, .0004, -.0028, .00055), (54.5, .0016, -.0040, .0006), (58.5, .0030, -.0040, .0006))) if bajas is None else bajas)
        else: F.pestanas([(0, .0001), (.12, .0024 * g), (.35, .0043 * g), (.60, .0052 * g), (.85, .0058 * g), (1, .0056 * g)], (.0092 * puntas, .0022 * puntas), 'tinta', dentro=.0012, cola=cola or .16, gordo=.40, abajo=tuple((en(x, 0)[0] / 1000, a, b, d) for x, a, b, d in ((65.5, .0018, -.0033, .0007), (70, .0028, -.0032, .0007))) if bajas is None else bajas)
        P.tonos('ceja', [medio(ceja, '#1a0f20', .45), medio(ceja, '#1a0f20', .15), ceja], [0, .30, .62]); L = cejas or ([(.0235, 1.4160, .0005), (.0300, 1.4188, .0009), (.0400, 1.4226, .0011), (.0520, 1.4254, .0010), (.0640, 1.4268, .0007), (.0745, 1.4262, 0)] if m else [(.0162, 1.4352, .0010), (.0200, 1.4360, .0027), (.0320, 1.4406, .0032), (.0460, 1.4464, .0029), (.0590, 1.4502, .0022), (.0710, 1.4504, .0013), (.0815, 1.4470, 0)])
        F.cejas(L if cejas else [(x, z + cz + cinc * (x - .045), h * cg) for x, z, h in L], 'ceja', sale=.0014 if m else .0018)
        if boca: (s.abierta(.0190, 1.3322 + s.dzb, .0160) if m else s.abierta(.0235, 1.3352 + s.dzb, .0185))
        g0, kx, k = F.gesto, s.kx, s.k

        def gesto(Q, **kw):      # la cara ya esta en su tamano: sus desplazamientos tambien
            T = Pose(Q.H); g0(T, **kw); Q.mv.update({b: (x * kx, y * k, z * k) for b, (x, y, z) in T.mv.items()}); Q.q.update(T.q); return Q
        F.gesto = gesto; return F

    def abierta(s, w, zt, h):
        """Boca de recambio abierta, con dientes y lengua."""
        c = [(-w, zt), (-.66 * w, zt + .0016), (0, zt + .0020), (.66 * w, zt + .0016), (w, zt), (.80 * w, zt - .42 * h), (.50 * w, zt - .80 * h), (0, zt - h), (-.50 * w, zt - .80 * h), (-.80 * w, zt - .42 * h)]; Z_ = s.FAZ.boca('abierta', c, (576, 256, 768, 384), lisa=True, medio=[(-.4 * w, zt - .35 * h), (.4 * w, zt - .35 * h)]); X, Z = Z_.puntos(); C = lienzo(X, '#4a121f')
        C = tinta(C, elipse(X, Z, (0, zt - .95 * h), .60 * w, .42 * h), '#d9747a'); C = tinta(C, elipse(X, Z, (0, zt - .72 * h), .30 * w, .10 * h), '#ee9c98', .7); C = tinta(C, poligono(X, Z, [(-w, zt + .003), (w, zt + .003), (.80 * w, zt - .16 * h), (0, zt - .20 * h), (-.80 * w, zt - .16 * h)]), '#fffaf6'); C = tinta(C, trazo(X, Z, c + c[:1], .0011, .0011), '#34101a'); s.P.pinta(Z_, C, vista=True)

    def cuello(s, zc, r=None, mat='piel_cuello', y=.004):
        """Cuello liso de la quijada al torso. Se llama dentro de la cabeza; zc: altura real donde nace, en el torso."""
        M, m = s.M, s.mujer; z1, y1, r1 = (1.334, -.006, .0315) if m else (1.335, -.032, .0375); r1 = r or r1; b = s.de(V((0, y, zc))); M.pieza = 'cuello'; M.liso = True; M.linea = .6; s.P.limpias.add('cuello')
        M.tubo([[V((q * math.sin(TAU * j / 10), -q * 1.02 * math.cos(TAU * j / 10) + v, z)) for j in range(10)] for z, v, q in ((b.z, b.y, r1 * 1.14), ((b.z + z1) / 2, (b.y + y1) / 2, r1 * 1.02), (z1, y1, r1))], lambda p, i, j: ({'pecho': 1}, {'cuello': 1}, {'cabeza': 1})[i], mat, tapa0=False, tapa1=False); M.liso = False; M.linea = 1.0

    def orejas(s, solo=LR, x=None, z=1.3740, h=None, **k):
        M = s.M; x = x or (.0915 if s.mujer else .0835); M.pieza = 'orejas'; M.liso = True; M.linea = .45
        for l, q in S2:
            if q in solo: oreja(M, (l * x, .034, 1.3785) if s.mujer else (l * x, -.047, z), l, h or (.0250 if s.mujer else .0270), 'piel', 'piel_bajo', CAB, **(k or (dict(abre=.62, tumba=.14) if s.mujer else {})))
        M.liso = False; M.linea = 1.0

    def orejas_largas(s, c, punta, alto, hondo=.011, dentro='piel_bajo'):
        """Orejas de elfa: huecas por delante y acabadas en punta. c y punta: (x, y, z) del lado izquierdo."""
        M = s.M; M.pieza = 'orejas'; M.liso = True; M.linea = .6
        for l, q in S2:
            a, b = V((l * c[0], c[1], c[2])), V((l * punta[0], punta[1], punta[2])); u = (b - a).normalized(); up = V((0, 0, 1)); up = (up - u * up.dot(u)).normalized(); fr = u.cross(up); fr = fr if fr.y < 0 else -fr; an = []
            for t, h, g, dz in ((0, .78, 1, -.10), (.20, 1.0, 1, .04), (.48, .74, .85, .16), (.76, .38, .55, .12)): p = a.lerp(b, t) + up * (alto * dz); H = alto * h; g *= hondo; an.append([p + up * (x * H) + fr * (y * g) for x, y in ((1, .15), (.60, -.45), (-.52, -.45), (-.86, .15), (-.40, -1.15), (.45, -1.2))])
            ix = M.tubo(an, CAB, lambda i, j: dentro if j == 1 else 'piel', tapa0=False, tapa1=False); pu = M.vert(b, CAB()); m = sum(an[-1], V((0, 0, 0))) / 6; M.li[pu] = .10; M.li.__setitem__(slice(ix[-1][0], ix[-1][-1] + 1), [.14] * 6); M.li.__setitem__(slice(ix[-2][0], ix[-2][-1] + 1), [.35] * 6)
            for j in range(6): k = (j + 1) % 6; M.cara([ix[-1][j], ix[-1][k], pu], dentro if j == 1 else 'piel', (an[-1][j] + an[-1][k]) / 2 - m)
        M.liso = False; M.linea = 1.0

    def frente(s, x, z): return s.FAZ.frente(x, z) if z < (1.462 if s.mujer else 1.498) else 0

    # ---------------------------------------------------------------- pelo
    def cr(s, a, z, d=0.0):
        """Punto sobre el pelo de la cabeza. a: grados desde el frente (+ hacia su izquierda); z: altura; d: cuanto se separa."""
        T = np.array(PELO[s.base]); q = [float(np.interp(-z, -T[:, 0], T[:, i])) * v for i, v in zip((1, 2, 3), s.vol)]; e, c = math.sin(rad(a)), math.cos(rad(a)); return V(((q[0] + d) * e, -((q[1] if c > 0 else q[2]) + d) * c - s.fc, z))

    def cima(s, x, fi, d=0.0):
        """Punto sobre el pelo por un plano de frente a espalda, para el pelo peinado hacia atras. x: a que lado; fi: 0 al frente, 90 arriba, 180 atras."""
        T = np.array(PELO[s.base]); C = V((x, -s.fc, T[6][0])); u = V((0, -math.cos(rad(fi)), math.sin(rad(fi)))); a, b = 0.0, .4
        for _ in range(24):
            r = (a + b) / 2; p = C + u * r; q = [float(np.interp(-p.z, -T[:, 0], T[:, i])) * v for i, v in zip((1, 2, 3), s.vol)]; den = p.z < T[0][0] and (p.x / q[0]) ** 2 + ((p.y + s.fc) / (q[1] if u.y < 0 else q[2])) ** 2 < 1; a, b = (r, b) if den else (a, r)
        return C + u * (a + d) + V((x, 0, 0)).normalized() * (d * abs(x) / .11)

    def hacia(s, u, d=0.0):
        """Punto sobre el pelo en la direccion u, vista desde el centro de la cabeza."""
        T = np.array(PELO[s.base]); C = V((0, -s.fc, T[6][0])); u = V(u).normalized(); a, b = 0.0, .4
        for _ in range(24):
            r = (a + b) / 2; p = C + u * r; q = [float(np.interp(-p.z, -T[:, 0], T[:, i])) * v for i, v in zip((1, 2, 3), s.vol)]; den = p.z < T[0][0] and (p.x / q[0]) ** 2 + ((p.y + s.fc) / (q[1] if u.y < 0 else q[2])) ** 2 < 1; a, b = (r, b) if den else (a, r)
        return C + u * (a + d)

    def peinado(s, B, uv, alto, m=7, lomo=.004, vuelo=None, largo=1.0, canto=.012, pieza='peinado'):
        """Pelo hacia atras de una sola pieza: nace en una linea limpia sobre la frente y acaba en puntas. B: las rayas entre mechon y mechon, de un lado al otro de la cabeza; cada una, puntos sobre el pelo de la raiz a la punta.
        alto(avance, raya): cuanto se separa de la cabeza. vuelo(mechon): cuanto se levanta su punta; largo: cuantos pasos sigue despues de la ultima fila. canto: grosor que se ve sobre la frente."""
        M = s.M; M.pieza = pieza; M.liso = True; C = V((0, -s.fc, PELO[s.base][6][0])); n = len(B) - 1; vuelo = vuelo or (lambda k: .012); R = [[V(p).normalized() for p in reparte(curva([(V(p) - C).normalized() for p in l], 48), m + 1)] for l in B]; w = CAB(); val, lom, pun = [], [], []
        for j in range(n + 1): val.append([M.vert(s.hacia(R[j][0], -canto), w)] + [M.vert(s.hacia(R[j][i], alto(i / m, j) if i < m else -.003), w) for i in range(m + 1)])
        for k in range(n):
            D = [(R[k][i] + R[k + 1][i]).normalized() for i in range(m + 1)]; h = lambda i: (alto(i / m, k) + alto(i / m, k + 1)) / 2 + lomo * math.sin(math.pi * min(1, .10 + .80 * i / m)); lom.append([M.vert(s.hacia(D[0], -canto), w)] + [M.vert(s.hacia(D[i], h(i)), w) for i in range(m + 1)]); pun.append(M.vert(s.hacia(D[m] + (D[m] - D[m - 1]) * largo, vuelo(k)), w))
        for k in range(n):
            lado = (V(B[k][0]) + V(B[k + 1][0])).x >= 0; u_ = lambda q: q if lado else 3 - q; t = lambda i: max(0, .04 + .86 * (i - 1) / m)
            for a, b, ua, ub in ((val[k], lom[k], 0, 1.45), (lom[k], val[k + 1], 1.45, 3)):
                for i in range(m + 1):
                    c = sum((V(M.v[x]) for x in (a[i], b[i], b[i + 1], a[i + 1])), V((0, 0, 0))) / 4; M.cara([a[i], b[i], b[i + 1], a[i + 1]], None, c - C if i else R[k][0] - R[k][1], [uv(None, t(i), u_(ua)), uv(None, t(i), u_(ub)), uv(None, t(i + 1), u_(ub)), uv(None, t(i + 1), u_(ua))])
                M.cara([a[-1], b[-1], pun[k]], None, V(M.v[b[-1]]) - C, [uv(None, .90, u_(ua)), uv(None, .90, u_(ub)), uv(None, 1, 1.5)])
            M.cara([val[k][-1], val[k + 1][-1], pun[k]], None, C - V(M.v[pun[k]]), [uv(None, .8, 3.3), uv(None, .8, 4.6), uv(None, 1, 4)])
        M.liso = False

    def pelo(s, nombre, r, base, claro, oscuro, dentro=None, puntas=None, raiz=None, brillo=.95, estrellas=0, nube=None, planos=None, corona=(), rayas=.55):
        """Pintura de los mechones, a lo largo (de la raiz a la punta) y a lo ancho (tres quintos por fuera y dos por dentro). puntas: (color, desde donde). nube: (hondo, claro, vivo), el cielo de estrellas que lleva por dentro. dentro='igual': por dentro lleva lo mismo que por fuera, algo mas oscuro. planos: (columnas, filas, semilla[, fuerza]) de facetas pintadas. corona: (avance, alto, fuerza, picos por tercio, fase), los brillos en zigzag que cruzan todos los mechones a la misma altura. rayas: cuanto se notan las lineas finas. Devuelve su lugar en la imagen."""
        P = s.P
        if 'mechas' not in P.ram: P.rampa('mechas', [medio(oscuro, '#2a1c3c', .25), medio(base, oscuro, .85), medio(base, oscuro, .16), base, medio(base, claro, .45)], [0, .06, .20, .76, .94])
        Z_ = P.zona(nombre, r, [[V((0, 0, 0))] * 5] * 2, True, 'mechas'); Z_.puntos(); U, T_ = Z_.J, Z_.I; on = lambda f, a, b=0.0: a * np.sin(T_ * f + b); os = medio(base, oscuro, .75); C = lienzo(U, base); C = tinta(C, np.clip((.16 - T_) / .14, 0, 1), raiz or os, .80); C = tinta(C, np.clip((T_ - .66) / .34, 0, 1), os, .45)
        C = tinta(C, borde(.42 + on(9, .10) - np.abs(U - .30)) * borde(T_ - .10), os, .55); C = tinta(C, borde(.20 + on(7, .10, 1) - np.abs(U - 2.72)), os, .50)
        if puntas: C = tinta(C, np.clip((T_ - puntas[1]) / (1 - puntas[1]), 0, 1) ** .8, puntas[0], .95)
        lz = puntas and medio(claro, puntas[0], .45)
        for a, b, u0, w in ((.12, .40, 1.30, .26), (.20, .52, 1.92, .13), (.44, .76, 1.18, .20), (.58, .90, 1.72, .15)): t = np.clip((T_ - a) / (b - a), 0, 1); C = tinta(C, borde(w * np.sin(np.pi * t) * (1 - .55 * t) - np.abs(U - u0 - .30 * (t - .5))) * (T_ > a) * (T_ < b), lz if puntas and a > .4 else claro, brillo)
        for u0, a, b, d in ((.95, .08, .92, .16), (1.62, .30, .97, -.22), (2.30, .05, .80, .14)): t = np.clip((T_ - a) / (b - a), 0, 1); C = tinta(C, borde(.020 * np.sin(np.pi * t) ** .6 - np.abs(U - u0 - d * np.sin(T_ * 5 + u0))) * (T_ > a) * (T_ < b), oscuro, rayas)
        if planos: a_, b_, k_, *r_ = planos; C = np.where((U < 3)[..., None], s.facetas(C, U, T_, (0, .10, 3, 1), a_, b_, claro, oscuro, k_, luz=.26, sombra=.22, a=r_[0] if r_ else .62), C)
        for t0, h, a_, n_, f_ in corona: zig = np.abs(((U * n_ + f_) % 1) - .5) * 2; C = tinta(C, borde(T_ - t0 + .10 * h * np.sin(U * 9 + f_)) * borde(t0 + h * (.12 + .88 * zig ** 1.6) - T_) * (U < 3), claro, a_)
        if dentro == 'igual':
            C = tinta(C, borde(U - 3.0) * borde(T_ - .08), oscuro, .30)
            for u0, a, b in ((3.55, .10, .55), (4.35, .32, .80), (3.80, .60, .95)): t = np.clip((T_ - a) / (b - a), 0, 1); C = tinta(C, borde(.16 * np.sin(np.pi * t) - np.abs(U - u0 - .3 * (t - .5))) * (T_ > a) * (T_ < b), claro, .55)
            P.pinta(Z_, C, vista=True); return lambda p, t, j: Z_.uv(p, t, j)
        C = tinta(C, borde(U - 3.0), dentro or medio(base, oscuro, .9)); C = tinta(C, borde(.16 + on(6, .06) - np.abs(U - 4.0 - on(3, .2))) * borde(U - 3.02), medio(dentro or oscuro, '#2a1c3c', .25), .6)
        if nube: C = s.cielo(C, (U - 3) / 2, T_, U - 3, nube, estrellas, (r[2] - r[0]) * .4, r[3] - r[1])
        elif estrellas:
            g = np.random.default_rng(5)
            for _ in range(estrellas): u, t, q = g.uniform(3.1, 4.9), g.uniform(.15, .97), g.uniform(.4, 1.0); C = tinta(C, np.maximum(borde(.050 * q - np.abs(U - u) - np.abs(T_ - t) * 14), borde(.030 * q - np.abs(U - u) * .4 - np.abs(T_ - t) * 3)), '#f6e9ff', .95)
        P.pinta(Z_, C, vista=True); return lambda p, t, j: Z_.uv(p, t, j)

    def cielo(s, C, X, Y, m, nube, n, ax, ay, semilla=5):
        """Cielo de estrellas pintado. X, Y: de 0 a 1; m: donde se pinta (mayor que 0); nube: (hondo, claro, vivo); n: cuantas estrellas; ax, ay: cuantos puntos de la imagen mide."""
        g = np.random.default_rng(semilla); ho, cl, vi = nube; m = borde(m); C = tinta(C, m * np.clip((.42 - Y) / .42, 0, 1), ho, .9); C = tinta(C, m * np.clip((Y - .50) / .50, 0, 1), cl, .85)
        C = np.where((m > .5)[..., None], s.facetas(C, X, Y, (0, 0, 1, 1), 3, 9, vi, ho, semilla + 1, luz=.26, sombra=.26, a=.45), C)
        for k in range(20): x, y, a, b = g.uniform(0, 1), g.uniform(.04, 1), g.uniform(.18, .46), g.uniform(.03, .085); C = tinta(C, m * np.exp(-(((X - x + .5 * (Y - y)) / a) ** 2 + ((Y - y) / b) ** 2)), (cl, vi, ho)[k % 3], float(g.uniform(.45, .8)))
        for k in range(n):
            x, y, q = g.uniform(.06, .94), g.uniform(.05, .98), 1.2 + 6.0 * g.uniform(0, 1) ** 2.4; dx, dy = np.abs(X - x) * ax, np.abs(Y - y) * ay; C = tinta(C, m * np.exp(-(dx ** 2 + dy ** 2) / (q * 1.5) ** 2), vi, .6 * (q > 2.6)); C = tinta(C, m * np.maximum(np.clip(q - dx - dy * 3.4, 0, 1), np.clip(q * 1.25 - dx * 3.4 - dy, 0, 1)), '#fbf3ff')
        return C

    def casco(s, zona, zb, N=16, F=6, d=0.0, u=1.6, semilla=None, mechas=(13, .55), base=None, claro=None, oscuro=None, banda=(.50, .10)):
        """Pelo pegado al craneo, pintado. zb(a): hasta donde baja en cada angulo. banda: a que altura (0 arriba, 1 abajo) y de que ancho brilla."""
        P, M = s.P, s.M; zt = PELO[s.base][0][0]; G = [[s.cr(a, zt - (zt - zb(a)) * (i / (F - 1)) ** u, d) for a in (-180 + 360 * j / N for j in range(N))] for i in range(F)]; M.pieza = 'casco'; Z_ = P.zona('casco', zona, G, True, 'mechas'); f0 = len(M.f); M.tubo(G, CAB, None, uvf=Z_.uv, tapa1=False)
        if semilla: M.facetar(f0, .02, semilla, .6)
        X, Y, Z = Z_.puntos(); U, T_ = Z_.J / N * TAU, Z_.I / (F - 1); os = medio(base, oscuro, .7); C = lienzo(U, base); n, a = mechas; C = tinta(C, borde(np.sin(U * n + 1.7 * np.sin(T_ * 3)) - a) * np.clip(T_ * 3 - .3, 0, 1), os, .7); C = tinta(C, np.clip((T_ - .72) / .28, 0, 1), os, .6); C = tinta(C, borde(.028 - np.abs(np.sin(U * (n - 4) + .6))) * np.clip(T_ * 2 - .3, 0, 1), oscuro, .6)
        zig = .5 + .5 * np.sin(U * 11 + .7 * np.sin(U * 3)); C = tinta(C, borde(banda[1] * (.30 + .70 * zig) - np.abs(T_ - banda[0] - .02 * np.sin(U * 5))), claro, .92); P.pinta(Z_, C, vista=True); return Z_

    def tira(s, a0, a1, z0, z1, w, uv, m=6, n=4, sale=.005, lomo=.009, hondo=.008, va=1.0, raiz=.8, pieza='flequillo', hunde=.009):
        """Mechon ancho pegado a la cabeza: nace en (a0, z0) y acaba en punta en (a1, z1). w: medio ancho, en grados. va: mas de 1, el giro queda para el final. hunde: la raiz sale de dentro del pelo, sin linea."""
        L = ([], [], []); s.M.pieza = pieza
        for t in np.linspace(0, 1, 9):
            a = a0 + (a1 - a0) * t ** va; g = w * (raiz + (1 - raiz) * min(1, t / .45)) * (1 - max(0, (t - .35) / .65) ** 1.7)
            for l, k in zip(L, (-1, 0, 1)): l.append(s.cr(a + k * g, z0 + (z1 - z0) * t, sale - hunde * (1 - min(1, t / .24)) + (lomo * math.sin(math.pi * min(1, t * .85 + .10)) if k == 0 else 0)))
        return panel(s.M, *L, CAB, None, m=m, n=n, hondo=hondo, base=s.frente if abs((a0 + 180) % 360 - 180) < 92 else None, uvl=lambda t, u: uv(None, t, 3 * u))

    def hoja(s, L, uv, m=7, n=4, lomo=.008, hondo=.008, pieza='flequillo', hunde=.009, R=None):
        """Mechon ancho que sigue un camino dibujado sobre la cabeza. L: (angulo, altura, medio ancho en metros, separacion), de la raiz a la punta; el ultimo es la punta (ancho 0). El ancho va de traves al camino: sirve para mechones inclinados."""
        R = R or PELO[s.base][6][1] * s.vol[0]; c = [(rad(a) * R, z) for a, z, _, _ in L]; d = [0.0]
        for a, b in zip(c, c[1:]): d.append(d[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        T = [(q / d[-1], *p) for q, p in zip(d, L)]; ts = np.linspace(0, 1, 13); K_ = pchip(T, ts); I = ([], [], []); s.M.pieza = pieza
        for i, (a, z, w, e) in enumerate(K_):
            p, q = K_[max(i - 1, 0)], K_[min(i + 1, 12)]; ta, tz = rad(q[0] - p[0]) * R, q[1] - p[1]; g = math.hypot(ta, tz); nx, nz = -tz / g, ta / g; t = ts[i]
            for l, k in zip(I, (-1, 0, 1)): l.append(s.cr(a + k * math.degrees(nx * w / R), z + k * nz * w, e - hunde * (1 - min(1, t / .24)) + (lomo * math.sin(math.pi * min(1, t * .85 + .10)) if k == 0 else 0)))
        return panel(s.M, *I, CAB, None, m=m, n=n, hondo=hondo, base=s.frente if abs(L[-1][0]) < 92 else None, uvl=lambda t, u: uv(None, t, 3 * u))

    def pua(s, l, uv, m=4, sec=SEC4, pieza='puas', peso=CAB, arriba=.15, mat=None):
        """Mechon suelto dado por angulo y altura: (a, z, separacion, medio ancho, alto); el ultimo es la punta."""
        s.M.pieza = pieza; c = [(*s.cr(a, z, d), w, h) for a, z, d, w, h in l]; return mecha(s.M, c, lambda p: V((p.x, p.y + s.fc, arriba * .1)), peso, mat, m=m, sec=sec, uvf=uv)

    def ondea(s, l, amp, ciclos, fase=0.0, fuera=(0, 1, 0), desde=.12, hondo=.45, m=None):
        """Le pone ondas a un mechon largo (x, y, z, medio ancho, alto)."""
        m = m or max(6, round(ciclos * 4)); K = camino([*l[:-1], (*l[-1][:3], l[-2][3] * .0, 0)], m, fuera); out = []
        for i, (p, t, b, o, w) in enumerate(K): u = i / m; g = amp * float(suave(0, desde + .25, u)); f = TAU * (ciclos * u + fase); q = p + b * (g * math.sin(f)) + o * (g * hondo * math.cos(f)); out.append((*q, *(w if i < m else (0, 0))))
        return out

    def melena(s, nombre, ZN, CAD, raiz='cabeza'):
        """Huesos para el pelo largo. ZN: alturas; CAD: {1: ((x, y) en cada altura), 2: ...} de dentro hacia fuera. Devuelve el peso de cada punto."""
        n3 = len(ZN) - 1; K_ = sorted(CAD)
        for l, q in S2:
            for k in K_:
                pu = [(l * x, y, z) for (x, y), z in zip(CAD[k], ZN)]
                for i in range(n3): s.HU['%s%d_%d' % (nombre, k, i + 1) + q] = (pu[i], pu[i + 1], raiz if i == 0 else '%s%d_%d' % (nombre, k, i) + q)

        def w(p, i=0, j=0):
            q = '.L' if p[0] > 0 else '.R'; t = (ZN[0] + .03 - p[2]) / (ZN[0] - ZN[-1]) * n3; up = float(suave(-.45, .35, t)); b = min(max(t, 0), n3 - .001); n = int(b); g = float(suave(.25, .75, b - n)) if n < n3 - 1 else 0.0; zz = min(max(p[2], ZN[-1]), ZN[0]); xi = [float(np.interp(-zz, [-z for z in ZN], [c[0] for c in CAD[k]])) for k in K_]; r = [('cabeza', 1 - up)]; x = abs(p[0])
            for a, k in enumerate(K_):
                wk = 1.0 if len(K_) == 1 else (float(1 - suave(xi[a], xi[a + 1], x)) if a == 0 else float(suave(xi[a - 1], xi[a], x)) * (1 if a == len(K_) - 1 else float(1 - suave(xi[a], xi[a + 1], x)))); r += [('%s%d_%d' % (nombre, k, n + 1) + q, up * wk * (1 - g)), ('%s%d_%d' % (nombre, k, min(n + 2, n3)) + q, up * wk * g)]
            return mez(*r)
        return w

    def mechones(s, LISTA, uv, w, amp=.014, ciclos=2.4, m=9, sec=SEC5, pieza='melena', centro=.05, espejo=True, liso=True, punta=0, desde=.12, rizo=.45, fina=0.0, reparto=1.0):
        """Mechones largos y ondulados, iguales a los dos lados. LISTA: (puntos (x, y, z) de la raiz a la punta, medio ancho, grueso). punta: en que parte del largo se afila (0, solo al final).
        centro: que tan atras queda el eje desde el que miran hacia fuera, o la funcion del punto que lo dice. rizo: cuanto se ondula tambien hacia fuera (1, en tirabuzon); fina: cuanto adelgaza la punta; reparto: menos de 1 junta mas filas en la punta."""
        an = lambda i, n: min(1 if i else .80, ((1 - i / (n - 1)) / punta) ** .8) if punta else .80 if i == 0 else 1 if i < n - 2 else .78
        M = s.M; M.pieza = pieza; M.liso = liso; fuera = centro if callable(centro) else lambda p: V((p.x, p.y + centro, .02))
        for l, q in S2 if espejo else S2[:1]:
            for k, (pts, a, h) in enumerate(LISTA): n = len(pts); L = s.ondea([(l * x, y, z, a * an(i, n), h * (an(i, n) ** fina if fina else 1)) for i, (x, y, z) in enumerate(pts)], amp, ciclos, fase=.37 * k + (0 if l > 0 else .45), fuera=fuera, desde=desde, hondo=rizo, m=max(12, m) if reparto == 1 else 30); mecha(M, L, fuera, w, None, m=m, sec=sec, uvf=uv, reparto=reparto)
        M.liso = False

    def guedejas(s, LISTA, uv, w, grueso=.012, centro=.12, lado=1.0, m=14, limpia=1.02, cambia=.03, reparto=.85, pieza='melena', espejo=True, onda=None):
        """Mechones planos y anchos, como hojas largas que se enciman, iguales a los dos lados salvo un poco (cambia). LISTA: puntos (x, y, z, medio ancho) de la raiz a la punta. grueso: lo que abultan en lo mas ancho.
        centro y lado: hacia donde miran (x por lado, y mas centro). limpia: altura desde la que no llevan contorno, para que arriba se lean como una sola melena. onda: (cuanto, cuantas veces) se ondulan."""
        M = s.M; M.pieza = pieza; M.liso = True; fuera = lambda p: V((p.x * lado, p.y + centro, .02))
        for l, q in S2 if espejo else S2[:1]:
            for k, pts in enumerate(LISTA):
                v0, top = len(M.v), max(p[3] for p in pts); e = cambia * (1 if k % 2 else -1) * (l < 0)
                L = [(l * x * (1 + e), y, z + e * 1.1 * float(suave(1.25, .80, z)), a, grueso * (a / top) ** .7 if a else 0) for x, y, z, a in pts]
                mecha(M, s.ondea(L, *onda, fase=.31 * k + (0 if l > 0 else .4), fuera=fuera, desde=.15, hondo=.6, m=30) if onda else L, fuera, w, None, m=m, sec=SEC4, uvf=lambda p, t, j: uv(p, t ** reparto, j), reparto=reparto)
                for v in range(v0, len(M.v)): M.li[v] = M.linea * float(suave(limpia + .12, limpia, M.v[v][2]))
        M.liso = False

    def cascada(s, PF, LISTA, uv, w, m=7, n=4, lomo=.016, hondo=.014, pieza='cascada', onda=0.0, afila=.62, sube=None, ciclos=1.6, riza=0.0, gira=0.0, limpia=0, doble=False):
        """Mechones anchos, pegados unos a otros, que bajan por la espalda y tapan los huecos. PF: (z, medio ancho, medio fondo, centro) de abajo arriba; LISTA: (angulo arriba, angulo abajo, altura de la punta, medio ancho en grados). sube: altura del craneo de la que nacen, pegados a la cabeza. riza: grados que se abre la punta. gira: en que parte del largo empieza a separarse; limpia: filas de la raiz sin contorno, para que no se note donde nace; doble: por fuera lleva la misma pintura que por dentro."""
        M = s.M; M.pieza = pieza; M.liso = True
        if sube:
            PF = list(PF)
            for z in np.linspace(PF[-1][0] + .035, sube, 4): zm = s.de((0, 0, z)).z; a, b = s.a(s.cr(90, zm, .003)), s.a(s.cr(180, zm, .003)); PF.append((float(z), a.x, b.y - a.y, a.y))
        z0 = PF[-1][0]
        for k, (a0, a1, z1, g) in enumerate(LISTA):
            L = ([], [], [])
            for t in np.linspace(0, 1, 13):
                a = a0 + (a1 - a0) * (float(suave(gira, 1, t)) if gira else t) + onda * math.sin(TAU * (ciclos * t + .3 * k)) * t + riza * float(suave(.72, 1, t)) * (-1 if a1 < 180 else 1); h = g * (1 - max(0, (t - afila) / (1 - afila)) ** 1.8)
                for l, q in zip(L, (-1, 0, 1)): l.append(s.en(PF, z0 + (z1 - z0) * t, a + q * h, -.012 * (1 - min(1, t / .18)) + (lomo * min(1, t / .3) if q == 0 else 0), 2.0))
            ix = panel(M, *L, w, None, m=m, n=n, hondo=hondo, uvl=(lambda t, u: uv(None, t, 3.15 + 1.7 * (u if u <= 1 else 2 * (5 / 3 - u)))) if doble else (lambda t, u: uv(None, t, 3 * u)), dentro=True)
            for i, r in enumerate(ix[:limpia]):
                for v in r: M.li[v] = M.linea * max(0, i - limpia + 3) / 3
        M.liso = False

    # ---------------------------------------------------------------- pintura de la cara y salida a su tamano
    def pinta(s, pelo=('flequillo',), rubor=.66, edad=0, barba=None, linea=None, gorra=None, boca=None, planos=None, nariz=None):
        """Piel limpia con planos de filo neto. pelo: piezas que echan sombra. edad: marca los pliegues. barba: color de la sombra de la barba. gorra: altura desde la que tapa.
        boca: la raya de ese personaje, de su derecha a su izquierda, con lo que lleve: dict(l=[(x, z), ...], w=grosor, labios=(arriba, abajo, color, cuanto), colmillo=[...], sombra=(x, z, ancho, alto)).
        nariz: cuanto se baja su pintura, si no es lo mismo que en rostro. planos(C, X, Z, A, tono): lo que solo tiene esa cara (pomulo, cuenca, barba, surcos), pintado sobre la piel y debajo del pelo, los ojos y la boca. tono(color) lo pasa al de su piel."""
        P, F, M, t = s.P, s.FAZ, s.M, s.t; X, Z = F.Z.puntos(); A = np.abs(X); D = lambda m, r: difumina(m, r); sob = lambda l, dz, a=0, b=99: [(x, z + dz) for x, z, _ in l][a:b]; I0 = min(z for _, z, _ in F.inf); ry_ = [(x * s.corta, z) for x, z, _ in F.raya]; raya = ry_[::-1] + [(-x, z) for x, z in ry_[1:]]; pe = set(pelo); cor = lambda x, z: (x + s.ancho_en(z) - s.ancho_en(z, s.quij0), z)      # los planos van con la quijada de cada quien
        nariz = s.nariz if nariz is None else nariz; nz = lambda l: [(x, z - nariz * float(suave(*((1.3930, 1.3620) if s.mujer else (1.4250, 1.3780)), z))) for x, z in l]
        if s.mujer:
            C = lienzo(X, t('#f4ddcf')); C = tinta(C, D(trazo(A, Z, [(0, s.zmen), *s.quij[1:7]], .0070, .0085), 6), t('#ecc0b0'), .75); C = tinta(C, D(poligono(A, Z, [cor(*q) for q in ((.081, 1.400), (.066, 1.372), (.057, 1.346), (.048, 1.327), (.060, 1.322), (.085, 1.350))]), 7), t('#edc3b4'), .55)
            if planos: C = planos(C, X, Z, A, t)
            C = tinta(C, D(elipse(A, Z, (.0545, I0 - .0134), .0175, .0070), 8), t('#f3a39f'), rubor); C = tinta(C, D(elipse(A, Z, (.0530, I0 - .0110), .0120, .0028), 4), t('#ee8f8f'), rubor * .45)
            C = tinta(C, D(poligono(X, Z, nz([(.0016, 1.3930), (.0125, 1.3935), (.0150, 1.3850), (.0098, 1.3695), (.0058, 1.3580), (.0016, 1.3555)])), 3) * borde(X - .0012), t('#eac2b3'), .85); C = tinta(C, D(trazo(X, Z, nz([(-.0014, 1.3900), (-.0018, 1.3740), (-.0008, 1.3610)]), .0015, .0021), 2), t('#fff3ea'), .85)
            C = tinta(C, poligono(X, Z, nz([(-.0044, 1.3516), (.0002, 1.3550), (.0052, 1.3518), (.0026, 1.3504), (-.0018, 1.3504)])), t('#e4b0a2'), .55); C = tinta(C, trazo(X, Z, nz([(.0006, 1.3612), (.0013, 1.3571), (.0008, 1.3532)]), .00075), t('#9c5c58'), .95)
            C = tinta(C, D(sombra_de(M, pe, F.Z, [(0, -.0045), (.0024, -.0038), (-.0018, -.0042), (.0034, -.0012), (0, -.0020)], 0), 2), t('#dda99d'), .92); C = tinta(C, poligono(A, Z, [*sob(F.sup, .0092, 1, 12), *sob(F.sup, 0, 1, 13)[::-1]]), t('#e8bcae'), .60)
            C = tinta(C, trazo(A, Z, [(x, z + .0090 + .0036 * k / 11) for k, (x, z, _) in enumerate(F.sup[1:12])], .00062), '#7d484c', .95); C = tinta(C, trazo(A, Z, sob(F.sup, .0150, 4, 9), .00036), '#b98382', .60); C = tinta(C, trazo(A, Z, sob(F.inf, -.0006, 4, 13), .00055, .00095), '#6e3036', .95); C = tinta(C, D(trazo(A, Z, sob(F.inf, -.0036, 3, 11), .0009), 1), t('#e0a79c'), .70)
            if boca: C = s.boca(C, X, Z, boca, linea or '#6a2c33')
            else: C = tinta(C, trazo(X, Z, raya, .00066, .00066), linea or '#6a2c33'); C = tinta(C, D(poligono(A, Z, [(-.001, 1.3205), (.0070, 1.3202), (.0045, 1.3176), (-.001, 1.3170)]), 2), t('#e6b4a6'), .80)
        else:
            C = lienzo(X, P.ram['cara'][0][P.ram['cara'][2]]); C = tinta(C, D(trazo(A, Z, [(0, s.zmen + .002), *s.quij[1:7]], .0066, .0084), 3) * np.clip((.077 - A) / .010, 0, 1), t('#e0ab8f'), .85); C = tinta(C, D(poligono(A, Z, [cor(*q) for q in ((.083, 1.384), (.068, 1.366), (.058, 1.344), (.047, 1.325), (.058, 1.318), (.082, 1.340))]), 5), t('#e4b094'), .60)
            if planos: C = planos(C, X, Z, A, t)
            C = tinta(C, D(elipse(A, Z, (.0590, 1.3756), .0210, .0088), 10), t('#f1a48e'), rubor); C = tinta(C, D(poligono(X, Z, nz([(.0020, 1.4270), (.0150, 1.4275), (.0205, 1.4150), (.0135, 1.3950), (.0088, 1.3780), (.0020, 1.3765)])), 2), t('#e6b598'), .85); C = tinta(C, D(poligono(X, Z, nz([(-.0026, 1.4080), (.0004, 1.4070), (.0008, 1.3930), (.0042, 1.3778), (.0002, 1.3764), (-.0046, 1.3752), (-.0026, 1.3920)])), 1), t('#ffeedd'), .58)
            C = tinta(C, D(poligono(X, Z, nz([(-.0076, 1.3636), (.0006, 1.3712), (.0092, 1.3634), (.0034, 1.3610), (-.0024, 1.3610)])), 1), t('#d9a189'), .80); C = tinta(C, poligono(X, Z, nz([(.0000, 1.3728), (.0029, 1.3712), (.0029, 1.3648), (.0014, 1.3612), (.0006, 1.3650)])), t('#a0644f'), .95)
            if barba: C = tinta(C, D(poligono(A, Z, [(-.001, 1.284), (.05, 1.284), (.086, 1.330), (.086, 1.395), (.074, 1.392), (.066, 1.352), (.046, 1.326), (.030, 1.322), (.024, 1.338), (.012, 1.3440), (-.001, 1.3440)]), 3), barba, .50)
            if edad:
                for l, w, a in (([(.0175, 1.3650), (.0262, 1.3540), (.0318, 1.3400), (.0322, 1.3290)], .00100, .85), ([(.0290, 1.3850), (.0400, 1.3808), (.0520, 1.3812)], .00065, .75), ([(.0340, 1.3785), (.0440, 1.3755), (.0530, 1.3765)], .00045, .5), ([(.0800, 1.4080), (.0845, 1.4110)], .0006, .7), ([(.0800, 1.4030), (.0848, 1.4020)], .0006, .7), ([(.0030, 1.4560), (.0220, 1.4585), (.0420, 1.4640)], .00060, .55), ([(.0040, 1.4700), (.0240, 1.4722), (.0400, 1.4755)], .00055, .45), ([(.0045, 1.4300), (.0058, 1.4420)], .0008, .7)): C = tinta(C, trazo(A, Z, curva2(l), w), t('#98604c'), a * edad)
            if pe: C = tinta(C, sombra_de(M, pe, F.Z, [(0, -.0058), (.0026, -.0048), (-.0022, -.0052), (.0042, -.0016)], 1), t('#d3967f'), .92)
            C = tinta(C, poligono(A, Z, [*sob(F.sup, .0084, 1, 12), *sob(F.sup, 0, 1, 13)[::-1]]), t('#dfa48e'), .62); C = tinta(C, trazo(A, Z, sob(F.sup, .0088, 1, 12), .00080), '#8d5046', .92); C = tinta(C, trazo(A, Z, sob(F.sup, .0118, 5, 11), .00042), '#ab6e60', .75); C = tinta(C, trazo(A, Z, sob(F.inf, -.0006, 3, 13), .00012, .00095), '#7c4239', .92); C = tinta(C, D(trazo(A, Z, sob(F.inf, -.0040, 3, 9), .0008), 1), t('#cf8f7d'), .60)
            if boca: C = s.boca(C, X, Z, boca, linea or '#5c261f')
            else: C = tinta(C, D(poligono(X, Z, [(-.0070, 1.3180), (.0082, 1.3188), (.0052, 1.3154), (-.0044, 1.3148)]), 2), t('#dfa78c'), .75); C = tinta(C, trazo(X, Z, raya, .00105, .00105), linea or '#5c261f')
        if gorra: C = tinta(C, np.clip((Z - gorra) / .012, 0, 1), t('#c08b84' if s.mujer else '#b9826c'), .85)
        P.pinta(F.Z, C, vista=True)

    def boca(s, C, X, Z, b, linea):
        """La boca de cada quien, dibujada tal cual (no en espejo): ahi esta media expresion."""
        D, t = difumina, s.t; l = curva2(b['l']); w = b.get('w', .00095)
        if 'labios' in b: ar, ab, c, a = b['labios']; C = tinta(C, D(poligono(X, Z, curva2(ar, 40)), 1), c, a); C = tinta(C, D(poligono(X, Z, curva2(ab, 40)), 1), c, a * .8)
        x, z, rx, rz = b.get('sombra', (0, (1.3188 if s.mujer else 1.3168) + s.dzb, .0070, .0020)); C = tinta(C, D(poligono(X, Z, [(x - rx, z + rz * .6), (x + rx, z + rz * .8), (x + rx * .62, z - rz), (x - rx * .58, z - rz)]), 2), t('#e0a898' if s.mujer else '#d99f84'), .85)
        if 'colmillo' in b: q = b['colmillo']; C = tinta(C, poligono(X, Z, q), '#ffffff'); C = tinta(C, trazo(X, Z, [*q, q[0]], .00062, .00062), linea, .95)
        C = tinta(C, trazo(X, Z, l, w, punta=(.10, .10)), linea)
        for q, g in b.get('tics', ()): C = tinta(C, trazo(X, Z, q, g, g * .4), linea, .9)
        return C

    def sale(s):
        """La cabeza ya esta armada: la lleva a su sitio y a su tamano, con sus huesos."""
        M, P = s.M, s.P; M.v[s.v0:] = [tuple(s.a(p)) for p in M.v[s.v0:]]; s.HU.update({n: (tuple(s.a(h)), tuple(s.a(t)), p) for n, (h, t, p) in {**s.FAZ.HU, **s.HUL}.items()}); P.redondos = {n: (tuple(s.a(c)), tuple(x * s.k for x in r), k) for n, (c, r, k) in P.redondos.items()}

    # ---------------------------------------------------------------- cuerpo
    def cuerpo(s, alturas, hom, ang, tb, ta, cad, rod, tob, yaw, mano_=1.0):
        """alturas: cadera, cintura, pecho, nacimiento del cuello y coronilla. hom: hombro (x, y, z); ang: cuanto se abre el brazo; tb y ta: brazo y antebrazo. cad, rod, tob: cadera, rodilla y tobillo. yaw: punta de los pies hacia fuera."""
        zc, zt, zp, zn, zk = alturas; H = s.HU; b = s.a((0, -.004, 1.305) if s.mujer else (0, -.034, 1.300)); s.zt, s.zp = zt, zp; H.update({'raiz': ((0, 0, 0), (0, 0, .15), None), 'cadera': ((0, 0, zc), (0, 0, zt), 'raiz'), 'torso': ((0, 0, zt), (0, .002, zp), 'cadera'), 'pecho': ((0, .002, zp), (0, .004, zn), 'torso'), 'cuello': ((0, .004, zn), tuple(b), 'pecho'), 'cabeza': (tuple(b), (0, b.y, zk), 'cuello')})
        s.HOM, s.TB, s.TA, s.CAD, s.ROD, s.TOB, s.YAW = V(hom), tb, ta, V(cad), V(rod), V(tob), yaw; s.B = {}; e, c = math.sin(rad(ang)), math.cos(rad(ang))
        for l, q in S2:
            S = V((l * hom[0], hom[1], hom[2])); d = V((l * e, 0, -c)); up = V((l * c, 0, e)); fr = V((0, -1, 0)); s.B[q] = dict(l=l, S=S, d=d, up=up, fr=fr, en=lambda t, x=0.0, y=0.0, S=S, d=d, up=up, fr=fr: S + d * t + up * x + fr * y, w=lambda p, i=0, j=0, q=q, S=S, d=d: s.w_brazo(q, (V(p) - S).dot(d)))
            H.update({'hombro' + q: ((l * .030, .006, hom[2] + .006), tuple(S), 'pecho'), 'brazo' + q: (tuple(S), tuple(S + d * tb), 'hombro' + q), 'antebrazo' + q: (tuple(S + d * tb), tuple(S + d * (tb + ta)), 'brazo' + q), 'mano' + q: (tuple(S + d * (tb + ta)), tuple(S + d * (tb + ta + .065)), 'antebrazo' + q)}); m = lambda v: (l * v[0], v[1], v[2]); H.update({'muslo' + q: (m(cad), m(rod), 'cadera'), 'pierna' + q: (m(rod), m(tob), 'muslo' + q)})

    def w_tronco(s, p, i=0, j=0): z = p[2]; a = suave(s.zt - .030, s.zt + .040, z); b = suave(s.zp - .050, s.zp + .030, z); return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b))

    def w_brazo(s, q, t): a = float(suave(-.045, .035, t)); b = float(suave(s.TB - .030, s.TB + .030, t)); c = float(suave(s.TB + s.TA - .012, s.TB + s.TA + .010, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - b)), ('antebrazo' + q, a * b * (1 - c)), ('mano' + q, a * b * c))

    def eje(s, z): a, b, c = s.CAD, s.ROD, s.TOB; return a.lerp(b, (a.z - z) / (a.z - b.z)) if z > b.z else b.lerp(c, (b.z - z) / (b.z - c.z))

    def w_pierna(s, p, i=0, j=0): q = '.L' if p[0] > 0 else '.R'; m = float(suave(s.CAD.z + .030, s.CAD.z - .060, p[2])); k = float(suave(s.ROD.z + .042, s.ROD.z - .042, p[2])); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))

    def en(s, PF, z, a, g=0.0, n=2.15): rx, ry, yc = pchip(PF, z)[0]; x, y = se(rad(a), rx + g, ry + g, n); return V((x, y + yc, z))      # punto del torso: PF = (z, medio ancho, medio fondo, centro), de abajo arriba

    def sobre(s, PF, x, z, g=0.0, n=2.15, atras=False):
        """Punto del torso a x metros del centro, y hacia donde mira ahi."""
        rx = pchip(PF, z)[0][0] + g; a = math.degrees(math.asin(max(-1, min(1, x / rx)) if n == 2 else math.copysign(min(1, abs(x) / rx) ** (n / 2), x))); a = 180 - a if atras else a; f = lambda a_, z_: s.en(PF, z_, a_, g, n); p = f(a, z); u = f(a + 2, z) - f(a - 2, z); v = f(a, z + .004) - f(a, z - .004); o = u.cross(v).normalized(); return p, o if o.dot(V((p.x, p.y, 0))) > 0 else -o

    def torso(s, PF, zs, ab, mats, uvf=None, g=0.0, n=2.15, pieza='torso', peso=None, **k):
        """Tubo cerrado alrededor del cuerpo. ab: angulos de las columnas."""
        s.M.pieza = pieza; return s.M.tubo([[s.en(PF, z, a, g, n) for a in ab] for z in zs], peso or s.w_tronco, mats, uvf=uvf, **{'tapa0': False, 'tapa1': False, **k})

    def chaqueta(s, PF, zs, abre, g, grosor, mats, cols, n=2.2, uvf=None, pieza='chaqueta', peso=None, facetas=(.04, 7, .6), baja=None, uvc=None, uvd=None):
        """Hoja que rodea el cuerpo, abierta al frente; zs de arriba abajo. abre(z): a cuanto del centro queda su filo. cols: de 0 (filo izquierdo) a 1 (filo derecho), por la espalda. baja(z, u): cuanto cae cada punto. Devuelve los puntos y la malla."""
        G = []
        for z in zs: rx = pchip(PF, z)[0][0] + g; a0 = math.degrees(math.asin(min(1, abre(z) / rx) ** (n / 2))); G.append([s.en(PF, z, a0 + (360 - 2 * a0) * u, g, n) - V((0, 0, baja(z, u) if baja else 0)) for u in cols])
        s.M.pieza = pieza; return G, s.M.lamina(G, grosor, peso or s.w_tronco, mats, signo=1, uvf=uvf(G) if uvf else None, facetas=facetas, uvc=uvc, uvd=uvd)

    def camisa(s, PF, zs, fin, zona, caja, mat='camisa', AT=(-64, -42, -20, -8, 0, 8, 20, 42, 64, 95, 130, 165, 195, 230, 265), pieza='camisa', fac=.04):
        """Camisa o chaleco con el frente pintado (x, z). zs de arriba abajo; fin(a): altura del borde de abajo en cada angulo. Devuelve la zona."""
        P, M = s.P, s.M; Z_ = Plana(P.T, zona, caja, mat, pieza); P.zonas.append(Z_); M.pieza = pieza; G = [[s.en(PF, z, a) for a in AT] for z in zs] + ([[s.en(PF, fin(a), a, .004) for a in AT]] if fin else []); f0 = len(M.f); M.tubo(G, s.w_tronco, lambda i, j: None if j < 8 else mat, uvf=lambda p, i, j: Z_.uv(p), tapa0=False, tapa1=False)
        if fac: M.facetar(f0, fac, 3)
        return Z_

    def capucha(s, CB, mat, n=9, cierra=True, semilla=4, baila=.007, peso=None, pieza='bufanda', fac=(.05, 12, .7), uvc=None):
        """Tela que rodea el cuello y cae sobre los hombros. CB: cortes por el lado izquierdo, del frente a la espalda; cada uno, cuatro o mas puntos (x, frente, altura): borde junto al cuello, lomo, orilla y vuelta por debajo. mat(i, j): j = 0 es la cara de dentro."""
        M = s.M; N = len(CB) - 1; M.pieza = pieza; an = [[V((x, -f, z)) for x, f, z in (pchip([(k, *CB[k][i]) for k in range(N + 1)], u)[0] for i in range(len(CB[0])))] for u in np.linspace(0, N, n)]; an += [[V((-p.x, p.y, p.z)) for p in g] for g in (an[-2:0:-1] if cierra else an[-2::-1])]
        g_ = np.random.default_rng(semilla); an = [[p + (p - V((0, .03, p.z))).normalized() * float(g_.uniform(-baila, baila)) * (j in (1, 2)) + V((0, 0, float(g_.uniform(-baila, baila)) * .7 * (j in (1, 2)))) for j, p in enumerate(g)] for g in an]
        if cierra: an.append(an[0])
        f0 = len(M.f); M.tubo(an, peso or (lambda p, i, j: mez(('pecho', .85), ('cuello', .15)) if j == 0 else {'pecho': 1.0}), mat, tapa0=not cierra, tapa1=not cierra, uvc=uvc)
        for k in range(f0, len(M.f)):      # las tapas no llevan pintura
            if M.mat[k] is None and M.uv[k][0] is None: M.mat[k] = mat(0, 1)
        if fac: M.facetar(f0, *fac)
        return f0

    def vid(s, L, w, r=.0045, hojas=5, largo=.046, ancho=.0150, mat='hoja', semilla=1):
        """Enredadera pegada a la ropa. L: (punto, hacia donde mira); hojas: cuantas, a un lado y al otro."""
        M = s.M; n = max(len(L), 6); C = curva([V(p) for p, _ in L], n); O = curva([V(o) for _, o in L], n); O = [o.normalized() for o in O]; M.pieza = 'enredaderas'; M.linea = .4; correa(M, C, O, r, r * 1.3, w, mat); g = np.random.default_rng(semilla)
        for k in range(hojas): i = (k + .7) / hojas * (n - 1); a = min(int(i), n - 2); p = C[a].lerp(C[a + 1], i - a); o = O[a]; t = (C[a + 1] - C[a]).normalized(); b = t.cross(o) * (1 if k % 2 else -1); u = (t * float(g.uniform(.3, .8)) + b + o * .30).normalized(); q = float(g.uniform(.8, 1.15)); s.hojita(p + o * r, p + o * r + u * (largo * q), ancho * q, o, w, mat)
        M.linea = 1.0

    def manga(s, q, MG, mat, NM=8, ruido=.03, semilla=5, uvf=None, pieza='manga', fac=.05, liso=False, aplasta=1.02, uvc=None):
        """Manga por anillos: (avance desde el hombro, radio)."""
        M, b = s.M, s.B[q]; M.pieza = pieza + quita(q); M.liso = liso; f0 = len(M.f); g = np.random.default_rng(semilla); k = lambda a: float(g.uniform(-a, a)); co = lambda t: -.0035 * math.exp(-((t - s.TB) / .05) ** 2); nn = len(MG); on = lambda i: ruido * (0 < i < nn - 3)
        an = [[b['en'](t + k(.003) * (on(i) > 0), r * math.cos(TAU * j / NM) * (1 + k(on(i))), co(t) + r * aplasta * math.sin(TAU * j / NM) * (1 + k(on(i)))) for j in range(NM)] for i, (t, r) in enumerate(MG)]; M.tubo(an, b['w'], mat, uvf=uvf, uvc=uvc, tapa0=False, tapa1=False)
        if fac and not liso: M.facetar(f0, fac, 11, .7)
        M.liso = False; return f0

    def mano(s, q, k, mat, t0=0.0, reposo=(-6, 16, 30)):
        M, b = s.M, s.B[q]; M.pieza = 'mano' + quita(q); M.linea = .5; M.liso = True; mano(M, q, lambda t, x, y: b['en'](s.TB + s.TA + t - .010 + t0, x, y), b['d'], b['up'], b['fr'], k, mat, b['w'], HU=s.HU, reposo=reposo); M.liso = False; M.linea = 1.0

    def en_brazo(s, q, t, a, r):
        """Punto sobre la manga: a grados desde el dorso (90 = delante), y hacia donde mira."""
        b = s.B[q]; o = b['up'] * math.cos(rad(a)) + b['fr'] * math.sin(rad(a)); return b['en'](t) + o * r, o

    def pierna(s, L, mat, NL=9, pieza='piernas', uvf=None, liso=True, dn=0.0):
        """Piernas por anillos (z, rx, ry), alrededor de su hueso."""
        M = s.M; M.liso = liso; M.pieza = pieza; an = lambda l: [[V((l * (c.x + (rx + dn) * math.sin(TAU * j / NL)), c.y - (ry + dn) * math.cos(TAU * j / NL), z)) for j in range(NL)] for z, rx, ry in L for c in (s.eje(z),)]
        for l, q in S2: M.tubo(an(l), s.w_pierna, mat, uvf=uvf, tapa0=False, tapa1=False)
        M.liso = False; return an(1)

    def en_pierna(s, l, L, z, a, d=0.0): c = s.eje(z); rx, ry = pchip(sorted(L), z)[0]; o = V((l * math.sin(rad(a)), -math.cos(rad(a)), 0)); return V((l * (c.x + (rx + d) * math.sin(rad(a))), c.y - (ry + d) * math.cos(rad(a)), z)), o

    def pantalon(s, PEL, zent, PIE_, mat, semilla=31, ruido=.005, fac=.85, pieza='pantalon'):
        """PEL: (z, rx, ry, centro) de la cintura a la ingle; zent: altura de la ingle; PIE_: (z, x, y, rx, ry, diente) de cada pernera. Devuelve f(lado, z, grados, separacion): punto de la pernera y hacia donde mira."""
        M = s.M; NP = 16; AP = [-38, -10, 16, 44, 80, 114, 143, 170, 204, 240, 270, 300]; GP = [[V((*(lambda e: (e[0], e[1] + yc))(se(TAU * j / NP, rx, ry, 2.25)), z)) for j in range(NP)] for z, rx, ry, yc in PEL]; ENT = [Q3(0, .080, zent + .018), Q3(0, 0, zent), Q3(0, -.080, zent + .020)]; zc, zr = s.CAD.z, s.ROD.z

        def pern(l):
            G = [[GP[-1][(j if l > 0 else -j) % NP] for j in range(9)] + ENT[::-1]]; r2 = np.random.default_rng(semilla); g_ = lambda a: float(r2.uniform(-a, a)); nn = len(PIE_)
            for i, (z0, cx, cy, rx, ry, dz) in enumerate(PIE_):
                fila = []
                for k, a in enumerate(AP): sn, cs = math.sin(rad(a)), math.cos(rad(a)); r = rx if sn > 0 else min(rx, cx - .008); g = ruido if 0 < i < nn - 1 else 0; fila.append(V((l * (cx + r * sn + g_(g)), cy - ry * cs + g_(g), z0 + dz * (1 if (k + i) % 2 else -1) + g_(g * 1.4))))
                G.append(fila)
            return G

        def w(p, i=0, j=0, lado=0): x, y, z = p; q = '.L' if (lado or x) > 0 else '.R'; m = float(suave(zc + .060, zc - .110, z) * suave(-.01, .09, abs(x))); m = max(m, float(suave(zc - .085, zc - .150, z))); k = float(suave(zr + .055, zr - .045, z)); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))

        def teje(G, ix, eje):
            for i in range(len(G) - 1):
                n = len(G[0])
                for j in range(n): k = (j + 1) % n; c = (G[i][j] + G[i][k] + G[i + 1][k] + G[i + 1][j]) / 4; e = eje(i); M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], mat, V((c.x - e[0], c.y - e[1], 0)))
        M.pieza = pieza; f0 = len(M.f); ip = [[M.vert(p, w(p)) for p in r] for r in GP]; ie = [M.vert(p, mez(('cadera', .7), ('muslo.L', .15), ('muslo.R', .15))) for p in ENT]; teje(GP, ip, lambda i: (0, 0)); n9 = len(PIE_) - 1
        for l, G in ((1, pern(1)), (-1, pern(-1))): teje(G, [[ip[-1][(j if l > 0 else -j) % NP] for j in range(9)] + ie[::-1]] + [[M.vert(p, w(p, lado=l)) for p in r] for r in G[1:]], lambda i, l=l: (l * .10, 0) if i == 0 else (l * PIE_[min(i, n9)][1], PIE_[min(i, n9)][2]))
        M.facetar(f0, .05, 21, fac); T = sorted([(z, x, y, rx, ry) for z, x, y, rx, ry, _ in PIE_])

        def sup(l, z, a, d=0.0): x, y, rx, ry = pchip(T, z)[0]; o = V((l * math.sin(rad(a)), -math.cos(rad(a)), 0)); return V((l * (x + (rx + d) * math.sin(rad(a))), y - (ry + d) * math.cos(rad(a)), z)), o
        sup.w = w; return f0, sup

    # ---------------------------------------------------------------- calzado
    def calzado(s, PF, SU, suela, CAN, mats, NC=10, arco=(.014, -.012, .030), pie=(.0555, .080, .155), sube=(.085, .150), lisa=False, fac=(.06, .8), dibujo=None, bordes=4):
        """PF: (frente, medio ancho, alto) del empeine, del talon a la punta; SU: (frente, medio ancho) del contorno de la suela; suela(f): su grueso; CAN: (z, rx, ry) de la cana.
        mats: empeine(i, j), cana(i, j), suela, filo. pie: talon, bola y punta desde el tobillo. Devuelve s.pies[lado]: en(frente, lado, alto), peso y centro de la cana.
        dibujo: (rampa, lugar del empeine, lugar de la cana y, si va pintado, lugar del canto de la suela). Devuelve sus zonas; en cada una, X es hacia fuera, -Y hacia la punta y Z la altura. bordes: aros de la suela."""
        M, P = s.M, s.P; T = s.TOB; tal, bola, pun = pie; me, mc, ms, mf = mats; corte = lambda f, w, h: (lambda b, k: [(-w * .95, b), (-w, b + k * .45), (-w * .82, b + k * .82), (-w * .34, h), (w * .34, h), (w * .82, b + k * .82), (w, b + k * .45), (w * .95, b)])(suela(f) - .004, h - suela(f) + .004); uz = uc = ZS = None
        if dibujo:
            ZZ = P.zona('empeine', dibujo[1], [[V((x, -f, z)) for x, z in corte(f, w, h)] for f, w, h in PF], True, dibujo[0]); ZC = P.zona('cana', dibujo[2], [[V((rx * math.sin(a), -ry * math.cos(a), z)) for a in (TAU * j / NC - math.pi for j in range(NC))] for z, rx, ry in CAN], True, dibujo[0]); uz, uc = ZZ.uv, lambda p, i, j: ZC.uv(p, min(i, len(CAN) - 1), j); me = lambda i, j: None; mc_ = mc; mc = lambda i, j: None if i < len(CAN) - 1 else mc_(i, j)
            if len(dibujo) > 3: ct = [(f, x) for f, x in SU] + [(f, -x) for f, x in SU[::-1]]; ZS = P.zona('canto_suela', dibujo[3], [[V((x * .97, -f, 0)) for f, x in ct], [V((x * 1.025, -f * 1.008, suela(f) - .0010)) for f, x in ct]], True, dibujo[0]); bordes = 3; ms = None
        for l, q in S2:
            yaw = rad(s.YAW * l); fd = V((math.sin(yaw), -math.cos(yaw), 0)); la = V((math.cos(yaw), math.sin(yaw), 0)); O = V((l * T.x, T.y, 0)); en = lambda f, x, z, O=O, fd=fd, la=la, l=l: O + fd * f + la * (x * l) + V((0, 0, z)); wp = lambda p, i=0, j=0, q=q, O=O, fd=fd: (lambda k, t: mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k)))(float(suave(*sube, p[2])), float(suave(bola - .028, bola + .024, (V(p) - O).dot(fd)))); an = []
            M.pieza = 'calzado' + quita(q); M.linea = .9; M.liso = lisa
            for f, w, h in PF: an.append([en(f, x, z) for x, z in corte(f, w, h)])
            f0 = len(M.f); M.tubo(an, wp, me, uvf=uz); ax = lambda z, l=l, O=O: V((l * s.eje(z).x, s.eje(z).y + .0025, 0)) - O
            gc = [[ax(z) + en(ry * math.cos(a), rx * math.sin(a), z) for j in range(NC) for a in (TAU * j / NC - math.pi,)] for z, rx, ry in CAN]; gc.append([p.lerp(sum(gc[-1], V((0, 0, 0))) / NC, .14) - V((0, 0, .014)) for p in gc[-1]]); M.tubo(gc, wp, mc, tapa0=False, tapa1=False, uvf=uc)
            if not lisa: M.facetar(f0, fac[0], 41, fac[1])
            M.pieza = 'suela' + quita(q); M.liso = False; ct = [(f, x) for f, x in SU] + [(f, -x) for f, x in SU[::-1]]; ar = lambda f: arco[0] if arco[1] < f < arco[2] else 0
            M.tubo([[en(f, x * .97, ar(f)) for f, x in ct], *([[en(f * 1.004, x * 1.01, suela(f) - .0055) for f, x in ct]] if bordes == 4 else []), [en(f * 1.008, x * 1.025, suela(f) - .0010) for f, x in ct], [en(f * .97, x * .95, suela(f) + .0030) for f, x in ct]], wp, lambda i, j: (ms(j) if callable(ms) else ms) if i == 0 else mf, tapa1=False, uvf=ZS and (lambda p, i, j: ZS.uv(p, min(i, 1), j)))
            s.pies[q] = dict(en=en, w=wp, ax=ax, fd=fd, la=la, O=O, l=l); F = lambda f, z: tuple(O + fd * f + V((0, 0, z))); s.HU.update({'pie' + q: ((l * T.x, T.y, T.z), F(bola, .030), 'pierna' + q), 'puntera' + q: (F(bola, .030), F(pun, .030), 'pie' + q)})
        M.linea = 1.0; s.PIE = dict(tal=tal, bola=bola, pun=pun, alto=T.z, yaw=s.YAW); s.CAN = CAN; return (ZZ, ZC, ZS) if dibujo else None

    def cana(s, q, z, a, d=0.0):
        """Punto de la cana de la bota: a grados desde el frente, + hacia fuera."""
        e = s.pies[q]; rx, ry = pchip(sorted(s.CAN), z)[0]; o = (e['fd'] * math.cos(rad(a)) + e['la'] * (e['l'] * math.sin(rad(a)))).normalized(); return e['ax'](z) + e['en']((ry + d) * math.cos(rad(a)), (rx + d) * math.sin(rad(a)), z), o

    # ---------------------------------------------------------------- falda, mochila y adornos
    def falda(s, FAL, zs, n, hondo, zona, rampa, forro='forro', giro=0.0, sigue=0.0):
        """Falda de n tablas. FAL: (z, rx, ry, centro) de abajo arriba; zs: filas de arriba abajo. Cada tabla usa la misma pintura: (0 a 1 a lo ancho, altura). sigue: cuanto acompana al muslo el frente de la tela, para que no la atraviese al correr. Devuelve esa zona."""
        P, M = s.P, s.M; Z_ = Plana(P.T, zona, (0, zs[-1], 1, zs[0]), rampa, 'falda'); P.zonas.append(Z_); paso = 360 / n; u = lambda z: (zs[0] - z) / (zs[0] - zs[-1]); CO = [((k + (.86 if h else 0)) * paso + giro, h) for k in range(n) for h in (0, 1)]; pt = lambda z, a, h, e=0.0: s.en(FAL, z, a, -h * hondo * (.15 + .85 * u(z)) - e, 2.05); z0, z1 = zs[0], zs[-1]

        def w(p, i=0, j=0): a = math.degrees(math.atan2(p[0], -(p[1] - .005))) % 360 / 45; k = int(a) % 8; f = float(suave(0, 1, a - int(a))); t = float(suave(z0 - (z0 - z1) * .12, z0 - (z0 - z1) * .50, p[2])); m = sigue and sigue * t * float(suave(-.02, -.09, p[1])); u_ = float(suave(-.030, .030, p[0])); return mez(('cadera', 1 - t), ('falda%d' % (k + 1), (t - m) * (1 - f)), ('falda%d' % ((k + 1) % 8 + 1), (t - m) * f), *((('muslo.L', m * u_), ('muslo.R', m * (1 - u_))) if m else ()))
        G = [[pt(z, a, h) for a, h in CO] for z in zs]; G.append([pt(z1 + .006, a, h, .007) for a, h in CO]); M.pieza = 'falda'; ix = [[M.vert(p, w(p)) for p in r] for r in G]; N = 2 * n
        for v in ix[0]: M.li[v] = 0
        for i in range(len(G) - 1):
            for j in range(N):
                k = (j + 1) % N; h = CO[j][1]; c = (G[i][j] + G[i][k] + G[min(i + 1, len(zs) - 1)][k]) / 3; ua, ub = (.88, 1.0) if h else (0, .88); q = [ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]]
                if i == len(zs) - 1: M.cara(q, forro, V((0, 0, -1))); continue
                M.cara(q, None, V((c.x, c.y, 0)), [Z_.uv((x, 0, z)) for x, z in ((ua, zs[i]), (ub, zs[i]), (ub, zs[i + 1]), (ua, zs[i + 1]))])
        for k in range(8): s.HU['falda%d' % (k + 1)] = (tuple(s.en(FAL, z0 - (z0 - z1) * .15, 45 * k, -.004, 2.05)), tuple(s.en(FAL, z1, 45 * k, 0, 2.05)), 'cadera')
        return Z_

    def faldon(s, FILAS, mats, z0, UA=(0, .06, .24, .47, .70, .86, 1), grosor=.006, ruido=.0085, filo=.0085, uvf=None, semilla=21, facetas=(.03, 8, .5), nombre='abrigo', uvc=None, uvd=None):
        """Faldon de abrigo en dos hojas. FILAS: (altura, o una por punto; cinco (x, frente) en mm, del filo de delante al de atras), de la cintura al borde. z0: donde empieza a moverse. Devuelve en(lado, u, z, d) -> punto y hacia donde mira, y w(lado, u) -> peso ahi."""
        M = s.M; GF = {}; bz = FILAS[-1][0]; bz = bz if isinstance(bz, tuple) else (bz,) * 5; borde_z = lambda u: float(np.interp(u, [0, .25, .5, .75, 1], bz))

        def peso(q, u, p): a = (max(0, 1 - 2 * u), 1 - abs(2 * u - 1), max(0, 2 * u - 1)); t = (z0 - p[2]) / (z0 - borde_z(u)) * 2; up = float(suave(-.25, .35, t)); g = float(suave(.55, 1.45, t)); return mez(('cadera', 1 - up), *[('%s%d_%d%s' % (nombre, k + 1, m, q), up * x * y) for k, x in enumerate(a) for m, y in ((1, 1 - g), (2, g))])

        def en(q, u, z, d=0.0):
            def pt(u_, z_): j = min(max(int(np.searchsorted(UA, u_, 'right')) - 1, 0), len(UA) - 2); k = (u_ - UA[j]) / (UA[j + 1] - UA[j]); L = [r[j].lerp(r[j + 1], k) for r in GF[q]]; i = next((i for i in range(len(L) - 1) if L[i + 1].z <= z_ <= L[i].z), 0 if z_ > L[0].z else len(L) - 2); return L[i].lerp(L[i + 1], (L[i].z - z_) / (L[i].z - L[i + 1].z))
            p = pt(u, z); n = (pt(min(u + .04, 1), z) - pt(max(u - .04, 0), z)).cross(pt(u, z + .012) - pt(u, z - .012)).normalized(); n = n if n.dot(V((p.x, p.y, 0))) > 0 else -n; return p + n * d, n
        for l, q in S2:
            G = []; g = np.random.default_rng(semilla); k_ = lambda a: float(g.uniform(-a, a)); N = len(FILAS)
            for i, (z, L) in enumerate(FILAS):
                zz = z if isinstance(z, tuple) else (z,) * 5; c = curva([V((l * x / 1000, -f / 1000, h)) for (x, f), h in zip(L, zz)], 101); r = [c[round(100 * u)] for u in UA]; r[1] = c[0] + (c[8] - c[0]).normalized() * filo
                for j in range(2, 6): e = V((r[j].x, r[j].y - .01, 0)).normalized(); r[j] = r[j] + e * (k_(ruido) if 1 < i < N - 1 else 0) + V((0, 0, k_(ruido * 1.4) if 1 < i < N - 1 else 0))
                G.append(r)
            GF[q] = G; M.pieza = 'faldon' + quita(q); M.linea = .95; f0 = len(M.f); FD = M.lamina(G, grosor, lambda p, i, j, q=q: peso(q, UA[j], p), mats, signo=l, facetas=facetas, uvf=uvf(G, l) if uvf else None, uvc=uvc, uvd=uvd)
            for cap in FD:
                for v in cap[0]: M.li[v] = 0
            for k, u in enumerate((0, .47, 1)):
                z2 = borde_z(u) + .002; J = [en(q, u, z, -.003)[0] for z in (z0, (z0 + z2) / 2, z2)]
                for i in range(2): s.HU['%s%d_%d' % (nombre, k + 1, i + 1) + q] = (tuple(J[i]), tuple(J[i + 1]), 'cadera' if i == 0 else '%s%d_1' % (nombre, k + 1) + q)
        return en, lambda q, u: (lambda p, i=0, j=0: peso(q, u, p))

    def mochila(s, y0, z0, z1, mw, fondo, zona, rampa, mat, esq=.018, hueso='mochila', perfil=None):
        """Cuerpo de la mochila: caja de esquinas quitadas con la cara de atras pintada de frente (x, z). y0: donde toca la espalda. perfil: (avance de 0 a 1, ancho, cuanto baja el techo, cuanto sube el fondo) de cada corte. Devuelve la zona y su uv."""
        P, M = s.P, s.M; zc = (z0 + z1) / 2; Z_ = Plana(P.T, zona, (-mw * 1.08, z0 - .012, mw * 1.08, z1 + .014), rampa, 'mochila'); P.zonas.append(Z_); uv = lambda p, i=0, j=0: Z_.uv((p[0], 0, p[2])); CM = [(-mw + esq, z0), (-mw, z0 + esq), (-mw, z1 - esq * 1.8), (-mw + esq * 1.8, z1), (mw - esq * 1.8, z1), (mw, z1 - esq * 1.8), (mw, z0 + esq), (mw - esq, z0)]; M.pieza = 'mochila'
        CO = [(y0 + fondo * t, k, a, b) for t, k, a, b in perfil] if perfil else [(y0, .96, 0, 0), (y0 + .012, 1.0, 0, 0), (y0 + fondo - .012, 1.0, 0, 0), (y0 + fondo, .95, 0, 0)]; M.tubo([[V((x * k, y, (lambda q: q - a * max(0, (z - zc) / (z1 - zc)) + b * max(0, (zc - z) / (zc - z0)))(zc + (z - zc) * k))) for x, z in CM] for y, k, a, b in CO], uno(hueso), lambda i, j: None if i == len(CO) - 2 else mat, tapa0=False, uvf=uv); s.HU[hueso] = ((0, y0 + .005, z1 - .01), (0, y0 + fondo * .5, z0 + .02), 'pecho'); return Z_, uv

    def hebilla(s, c, ex, ey, ez, a, b, r, w, mat='oro_viejo', seg=3, pua=True):
        """Hebilla de marco. a y b: medio ancho y medio alto."""
        M = s.M; c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); M.pieza = 'hebillas'; M.linea = .45; M.lazo([c + ex * (x * a) + ey * (y * b) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], ez, r, w, mat, seg=seg, rb=r * .9)
        if pua: M.manguera([c - ex * a + ez * r * .5, c + ex * a * .30 + ez * r * .8], [r * .55, r * .40], w, mat, seg=3)
        M.linea = 1.0

    def flor(s, c, n, r, w, petalo='petalo', centro='polen', giro=0.0, fina=True, uv=None):
        """Flor de cinco petalos que mira hacia n. fina: petalos anchos con punta (para las de cerca); 'redonda': petalos romos, para las chicas; si no, una estrella. Con K.petalos va pintada, centro incluido; uv: otra pintura (K.pinta_petalo en otro lugar)."""
        M = s.M; ex, ey, ez = ejes(n); c = V(c) + ez * r * .16
        if fina:
            re = fina == 'redonda' and s.uvr; FO = ((-.25, 1.0, .10), (.25, 1.0, .10), (.5, .46, -.04)) if re else ((-.31, .74, .02), (0, 1.0, .16), (.31, .74, .02), (.5, .40, -.05)); n_ = len(FO); L = [c + ex * (q * r * math.sin(a)) + ey * (q * r * math.cos(a)) + ez * (h * r) for k in range(5) for d, q, h in FO for a in (TAU * (k + d + giro) / 5,)]; ix = [M.vert(p, w(p)) for p in L]; m = M.vert(c - ez * r * .14, w(c)); b = M.vert(c - ez * r * .30, w(c)); N = 5 * n_; u = uv or (s.uvr if re else s.uvp); PU = ((.18, 1), (.82, 1), (1, .44), (0, .44)) if re else ((.16, .72), (.5, 1), (.84, .72), (1, .36), (0, .36)); pt = None if u else petalo
            for j in range(N):
                k = (j + 1) % N; q = j % n_; ua, ub = (PU[n_], PU[0]) if q == n_ - 1 else (PU[q], PU[q + 1]); U_ = [u(*ua), u(*ub), u(.5, 0)] if u else None; M.cara([ix[j], ix[k], m], pt, ez, U_); M.cara([ix[j], ix[k], b], pt, -ez, U_)
        else: estrella(M, c, ex, ey, ez, 5, r, r * .62, r * .05, w, petalo, giro=giro, fondo=True)
        if not (fina and s.uvp): tachuela(M, c - ez * r * .10, ex, ey, ez, r * .20, w, centro, n=5, alto=r * .20)

    def petalos(s, r, base='#f7e6ee', centro='#d9789a', filo='#a8607c', polen='#f2a848', redondo=None):
        """Pintura de los petalos: rosa hacia el centro, con su nervio, su filo oscuro y el polen. redondo: (lugar, base, centro, filo) de los petalos romos."""
        def polen_(C, U, V_, k): x = np.abs(U - .5); C = tinta(C, borde(k + .05 - V_, .02), centro, .9); C = tinta(C, borde(k - V_, .02), polen); return tinta(C, borde(k * .55 - V_, .02) + borde(.10 - np.abs(x - .25), .02) * borde(k * .9 - V_, .02), '#ffd98a')

        def romo(U, V_, b='#e3b3d0', ce='#b0668f', f='#7e4568'):
            b, ce, f = redondo[1:] if redondo else (b, ce, f); x = np.abs(U - .5); lado = np.where(V_ > .44, .5 - .18 * (V_ - .44) / .56 - .30 * np.clip((V_ - .86) / .14, 0, 1) ** 2, .5); C = lienzo(U, b); C = tinta(C, np.clip((.70 - V_) / .60, 0, 1) ** 1.2, ce, .8); C = tinta(C, borde(.030 - x, .012) * (V_ < .8), ce, .7); C = tinta(C, borde(x - lado + .060, .015) * (V_ > .46), f); C = tinta(C, borde(V_ - .945, .015), f); return polen_(C, U, V_, .24)
        def dibuja(U, V_):
            x = np.abs(U - .5); lado = np.where(V_ > .72, .34 * (1 - V_) / .28, np.where(V_ > .36, .34 + .16 * (.72 - V_) / .36, .5)); C = lienzo(U, base); C = tinta(C, np.clip((.62 - V_) / .60, 0, 1) ** 1.3, centro, .85); C = tinta(C, borde(.035 * np.clip(1 - V_ / .85, 0, 1) - x, .012), centro, .8); C = tinta(C, borde(.022 - np.abs(x - .15 * V_), .012) * (V_ < .72) * (V_ > .2), centro, .35)
            return polen_(tinta(C, borde(x - lado + .055, .015) * (V_ > .37), filo), U, V_, .19)
        s.pinta_petalo = dibuja; s.uvp = s.azulejo('petalo', r, 'petalo', dibuja)
        if redondo: s.uvr = s.azulejo('petalo_romo', redondo[0], 'petalo', romo)

    def hojas(s, r, base='#5d9142', claro='#8cbd57', filo='#28491f'):
        """Pintura de las hojas: media hoja clara, media oscura, nervio y filo."""
        def dibuja(U, V_):
            y = V_ - .5; lado = np.interp(U, [0, .30, .68, 1], [.02, .5, .38, 0]); C = lienzo(U, base); C = tinta(C, borde(y, .02), claro); C = tinta(C, borde(.030 - np.abs(y), .015), medio(base, filo, .45))
            for k in (.22, .42, .62): C = tinta(C, borde(.020 - np.abs(np.abs(y) - (U - k) * 1.1), .015) * (U > k), medio(base, filo, .35), .6)
            return tinta(C, borde(np.abs(y) - lado + .085, .02), filo)
        s.uvh = s.azulejo('hoja', r, 'hoja', dibuja)

    def hojita(s, a, b, w_, fuera, w, mat='hoja'):
        """Hoja de planta doblada por el centro, vista por las dos caras. Con K.hojas va pintada y tiene seis puntos; sin ella, cuatro."""
        M = s.M
        if s.uvh:
            a, b = V(a), V(b); t = (b - a).normalized(); o = V(fuera); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); g = (b - a).length; P_ = [a, a.lerp(b, .30) - l * w_ + o * (w_ * .30), a.lerp(b, .68) - l * (w_ * .76) + o * (w_ * .40), b - o * (g * .10), a.lerp(b, .68) + l * (w_ * .76) + o * (w_ * .40), a.lerp(b, .30) + l * w_ + o * (w_ * .30)]; ix = [M.vert(p, w(p)) for p in P_]
            for v in ix: M.li[v] = 0
            U_ = [s.uvh(*q) for q in ((0, .5), (.30, 0), (.68, .12), (1, .5), (.68, .88), (.30, 1))]
            for d in (o, -o):
                for q in ((0, 1, 2, 3), (0, 3, 4, 5)): M.cara([ix[k] for k in q], None, d, [U_[k] for k in q])
            return
        a, b = V(a), V(b); t = (b - a).normalized(); o = V(fuera); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); c = a.lerp(b, .42) + o * (w_ * .45); P_ = [a, c - l * w_, b, c + l * w_]; ix = [M.vert(p, w(p)) for p in P_]; M.li.update({v: 0 for v in ix}) if isinstance(M.li, dict) else [M.li.__setitem__(v, 0) for v in ix]; k = mat + '_luz' if mat + '_luz' in s.P.col else mat
        for d in (o, -o): M.cara([ix[0], ix[1], ix[2]], mat, d); M.cara([ix[0], ix[2], ix[3]], k, d)

    def cadena(s, pts, n, r, w, mat='oro_viejo', fina=False):
        """Cadena de n eslabones: uno de frente y uno de canto. r: grueso, o (al principio, al final). fina: eslabones sencillos, para las cadenitas (9 puntos cada uno en vez de 13)."""
        M = s.M; C = reparte(curva(pts, 40), 2 * n + 1); r0, r1 = r if isinstance(r, tuple) else (r, r)
        for k in range(n):
            p, t = C[2 * k + 1], (C[2 * k + 2] - C[2 * k]); e = t.length * .5; t.normalize(); o = V((p.x, p.y - .3, 0)) if abs(t.z) > .3 else V((0, -1, .3)); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); r = r0 + (r1 - r0) * k / max(n - 1, 1)
            if fina and k % 2: M.manguera([p - t * e * 1.2, p + t * e * 1.2], [(r * .55, r * .50)] * 2, w, mat, seg=3, eje=tuple(o))
            elif fina: M.lazo([p + l * (r * x) + t * (e * 1.25 * z) for x, z in ((-.9, -.8), (.9, -.8), (.9, .8), (-.9, .8))], o, r * .46, w, mat, seg=3, giro=math.pi / 2)
            elif k % 2: M.manguera([p - t * e * 1.25, p + t * e * 1.25], [(r * .45, r * .42)] * 2, w, mat, seg=4, eje=tuple(o))
            else: M.lazo([p + l * (r * x) + t * (e * 1.25 * z) for x, z in ((-.7, -1), (.7, -1), (1, 0), (.7, 1), (-.7, 1), (-1, 0))], o, r * .42, w, mat, seg=3, giro=math.pi / 2)

    def joya(s, c, ex, ey, ez, a, b, w, dentro='gema', marco='oro_viejo', n=4, alto=.005, ancho=.32, cupula=.007, luz=None, giro=0.0, fondo=False):
        """Engaste: marco de n lados con su bisel y, dentro, una piedra. a, b: medio ancho y medio alto; ancho: parte que ocupa el marco; cupula: lo que sobresale la piedra (0 = fondo plano); luz: color de su faceta clara. fondo: con reverso, para lo que cuelga."""
        M = s.M; c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); aro = lambda q, z: [c + ex * (a * q * math.sin(t)) + ey * (b * q * math.cos(t)) + ez * z for t in (TAU * (k + giro) / n for k in range(n))]
        P = [aro(1, 0), aro(1 - ancho * .45, alto), aro(1 - ancho, alto * .30)]; ix = [[M.vert(p, w(p, i, j)) for j, p in enumerate(r)] for i, r in enumerate(P)]; m = M.vert(c + ez * (alto * .30 + cupula), w(c, 3, 0)) if cupula else None
        for j in range(n):
            k = (j + 1) % n; h = (P[0][j] + P[0][k]) / 2 - c; M.cara([ix[0][j], ix[0][k], ix[1][k], ix[1][j]], marco, h + ez * .001); M.cara([ix[1][j], ix[1][k], ix[2][k], ix[2][j]], marco, ez * h.length - h)
            if cupula: M.cara([ix[2][j], ix[2][k], m], luz if luz and j == n - 1 else dentro, ez)
        if not cupula: M.cara(ix[2], dentro, ez)
        if fondo: M.cara(ix[0], marco, -ez)

    def posado(s, F):
        """Para vestir encima de una postura: devuelve f(punto, peso), el lugar en reposo de lo que en la postura F debe quedar en ese punto. Asi las piezas se dibujan donde se ven en la lamina, aunque el brazo este girado."""
        W = arma(s.HU, F); R = {}

        def de(b):
            if b not in R: q = W.giro(b).to_matrix(); R[b] = (q, W.pos(b) - q @ V(s.HU[b][0]))
            return R[b]

        def f(p, w):
            A = Matrix(((0, 0, 0),) * 3); o = V((0, 0, 0)); t = sum(w.values())
            for b, x in w.items(): q, d = de(b); A = A + q * (x / t); o = o + d * (x / t)
            return A.inverted() @ (V(p) - o)
        f.W = W; return f

    def encima(s, F, *piezas):
        """Superficie de esas piezas en la postura F: devuelve f(o, u), el primer punto que se toca al venir de fuera hacia o, y hacia donde mira. Sirve para apoyar correas y bordes sin tantear."""
        from mathutils.bvhtree import BVHTree
        W, M, R = arma(s.HU, F), s.M, {}

        def pos(p, w):
            o = V((0, 0, 0))
            for b, x in w.items():
                if b not in R: R[b] = (W.giro(b).to_matrix(), W.pos(b), V(s.HU[b][0]))
                q, d, h = R[b]; o = o + (q @ (V(p) - h) + d) * x
            return o / sum(w.values())
        T = BVHTree.FromPolygons([pos(p, w) for p, w in zip(M.v, M.w)], [list(f) for f, q in zip(M.f, M.fp) if q[0] in piezas]); return lambda o, u: T.ray_cast(V(o) + V(u).normalized() * .4, -V(u).normalized())[:2]

    def afuera(s, hueso, q, F):
        """Hacia que grados de en_brazo queda el costado de fuera en la postura F."""
        R = arma(s.HU, F).giro(hueso + q); b = s.B[q]; return math.degrees(math.atan2((R @ b['fr']).x * b['l'], (R @ b['up']).x * b['l']))

    # ---------------------------------------------------------------- movimientos
    def firme(s, **e):
        """Postura de base: de pie y con los brazos sueltos. Lo que se pida en e cambia lo de siempre."""
        L = s.TB + s.TA; t = s.TOB; return {'cad': (0, 0, -.009), 'cadR': (0, 0, 0), 'torR': (0, 0, 0), 'pecR': (-3, 0, 0), 'cab': (0, 0, 0), **lados(p=(t.x, t.y, t.z, 0, 0, 0), k=(.16, -1, 0), h=(0, 0, 0), m=(.40 * L, -.09 * L, -.855 * L), c=(.50, .85, .10), d=(.28, -.12, -.95), o=(.84, -.45, .30), f=(13, 20, 6)), **e}

    def anima(s, F, tela=(), choques=(), vecinas=(), cara={}, camina={}, corre={}, toca=None, golpe='puno', dur=3.8, gesto=None, al_andar=None, rafaga=.30, manos=((20, 28, 10), (52, 66, 26)), piernas=(.070, .055), propio=None):
        """Pose, reposo, caminar, correr, golpe y parpadeo. F: postura de base. tela: cadenas que cuelgan. cara: gesto normal (parp, parp2, ceja). toca: postura del reposo (la mano a la gorra, a los lentes...). golpe: puno o magia. gesto(Q, p, clip): lo que se mueve solo. al_andar(P, p, corre).
        propio: (nombre, segundos, guion, cara(Q, p)): su gesto, el que solo hace ese personaje; empieza y acaba en F."""
        P, HU, FZ = s.P, s.HU, s.FAZ; tela = list(tela); el, eb = s.CAD.z / .80, (s.TB + s.TA) / .385; par_ = lambda v: v if isinstance(v, (tuple, list)) else (v, v); p0, p2, ce_ = par_(cara.get('parp', .09)), par_(cara.get('parp2', .05)), cara.get('ceja', (0, 0)); ce_ = ce_ if isinstance(ce_[0], (tuple, list)) else (ce_, ce_); ce = lambda a=0.0, g=0.0: tuple((x + a, y + g) for x, y in ce_); mx = lambda v, *o: tuple(max(x, *o) for x in v); ma = lambda v, d: tuple(x + d for x in v); gx = gesto or (lambda Q, p, c: None); it = {c['h'][0]: i for i, c in enumerate(tela)}; pares = [(it[a], it[b]) for a, b in vecinas if a in it and b in it]; r_ = lambda v, d: tuple(V(v[:3]) + V(d))

        def gx(Q, p, c, g=gx):      # lo que solo sale en su gesto, en los demas movimientos va guardado
            g(Q, p, c); [Q.es.setdefault(b, .001) for b in s.OBJ]
        ch = [(h + q, HU[h + q][0], HU[h + q][1], a, b) for q in LR for h, a, b in (('muslo', piernas[0], piernas[1]), ('pierna', piernas[1], piernas[1] * .95), ('brazo', .050 * eb, .044 * eb), ('antebrazo', .044 * eb, .044 * eb))] + list(choques); vu = lambda fn, d, tl=tela, **k: vuela(HU, fn, d, tl, choques=ch, pares=pares, **k) if tl else fn; av = lambda n, f: print(n, round(getattr(f, 'error', 0), 4), getattr(f, 'peor', ''))

        def quieto(p):
            r, l = S_(p), S_(p - .10); e = dict(F); e.update({'cad': r_(F['cad'], (.003 * S_(p - .2), 0, .0022 * r)), 'pecR': r_(F['pecR'], (-1.5 * l, 0, 0)), 'cab': r_(F['cab'], (1.5 * S_(p - .25), -1.1 * S_(p - .16), 0)), 'h.L': r_(F['h.L'], (0, -1.6 * l, 0)), 'h.R': r_(F['h.R'], (0, 1.6 * l, 0))}); return arma(HU, e, puno)

        def g_quieto(Q, p): r = S_(p - .1); FZ.gesto(Q, parp=mx(ma(p0, .03 * r), *(guino(p, c, .040) for c in (.46, .52))), parp2=p2, mira=(0, 0), ceja=ce(-.2 * r)); gx(Q, p, 'pose')
        P.clip('pose', vu(quieto, dur, vueltas=3, rafaga=rafaga), dur, 18, gesto=g_quieto)

        # ---- caminar y correr
        def marcha(Q, p, m=manos[0]):
            for q, f in (('.L', p - .5), ('.R', p)): puno(Q, q, m[0] + 5 * C_(f - .12), m[1] + 6 * C_(f - .16), m[2])
            if 'mochila' in HU: Q.gira('mochila', ('X', 1.2 * S_(2 * p - .22)), ('Y', .7 * S_(p - .15)))
            if al_andar: al_andar(Q, p, False)

        def carrera(Q, p, m=manos[1]):
            for q in LR: puno(Q, q, *m)
            if 'mochila' in HU: Q.gira('mochila', ('X', 2.6 * S_(2 * p - .22)), ('Y', 1.4 * S_(p - .15)))
            if al_andar: al_andar(Q, p, True)
        A0 = dict(zancada=1.30 * el, dur=.94 * el ** .4, ancho=s.TOB.x * .55, fuera=9, talon=18, rod=.12, sube=.0155 * el, lado=.021, giro=7, cae=4, pelvis=2, inclina=1, pecho=9, pecho_cae=2.4, hombro=4, cabeza=0, mira=.10, abre=22, brazo=2, amp=24, codo=(18, 20), sale=36, atras=.04, palma=20, muneca=(3, 6), libra=.012); R0 = dict(zancada=2.10 * el, dur=.45 * el ** .4, ancho=s.TOB.x * .45, fuera=6, sube=.028, lado=.010, inclina=14, cabeza=1, pecho=13, abre=24, brazo=8, amp=40, codo=(86, 20), sale=30)
        paso = Andar(HU, s.PIE, extra=marcha, **{**A0, **camina}); print('camina:', paso.informe()); trote = Andar(HU, s.PIE, CORRE, extra=carrera, **{**R0, **corre}); print('corre: ', trote.informe()); f2 = [{**c, 'k': [x * 1.9 for x in (c['k'] if isinstance(c['k'], (tuple, list)) else [c['k']])], 'c': [x * 1.5 for x in (c['c'] if isinstance(c['c'], (tuple, list)) else [c['c']])]} for c in tela]
        anda = vu(paso, paso.e['dur'], vel=paso.vel, vueltas=6); corr = vu(trote, trote.e['dur'], f2, vel=trote.vel * .7, vueltas=9); av('cierre al caminar', anda); av('cierre al correr', corr); P.pie = {**s.PIE, 'apoyo': {'caminar': paso.e['apoyo'], 'correr': trote.e['apoyo']}}
        P.clip('caminar', anda, paso.e['dur'], 18, vel=round(paso.vel, 3), gesto=lambda Q, p: (FZ.gesto(Q, parp=None, mira=None, ceja=ce()), gx(Q, p, 'caminar'))); P.clip('correr', corr, trote.e['dur'], 14, vel=round(trote.vel, 3), gesto=lambda Q, p: (FZ.gesto(Q, parp=None, mira=None, ceja=ce(-.8, 3)), gx(Q, p, 'correr'))); parpadeo(P, FZ)

        # ---- reposo: mira a un lado y luego hace su gesto
        T = {**F, **(toca or {})}

        def reposo(p):
            r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); m = float(suave(.06, .15, p) * suave(.42, .32, p)); k = float(suave(.46, .60, p) * suave(.92, .78, p)); e = mezcla(F, T, k); t = math.sin(math.pi * k); g = float(suave(.62, .67, p) * suave(.76, .71, p))
            if 'm.R' in (toca or {}): e['m.R'] = r_(e['m.R'], (-.050 * t, -.055 * t + .004 * g, -.006 * g))
            e.update({'cad': (e['cad'][0] + .004 * w, e['cad'][1], e['cad'][2] + .002 * r), 'pecR': r_(e['pecR'], (-1.4 * l, 0, 3 * m)), 'cab': (e['cab'][0] + 24 * m, e['cab'][1] - 1.1 * S_(2 * p - .16) + 3 * g, e['cab'][2] + 3 * m)}); return arma(HU, e, puno)

        def g_reposo(Q, p): m = float(suave(.06, .15, p) * suave(.42, .32, p)); x = ojeada(saltos(p, [(0, 0), (.045, 30), (.215, 38), (.300, 0)]), 24 * m); g = float(suave(.58, .64, p) * suave(.80, .73, p)); FZ.gesto(Q, parp=mx(p0, .97 * g if toca and toca.get('cierra', True) else 0, *(guino(p, c, .030) for c in (.060, .315, .93))), parp2=ma(p2, .06 * g), mira=(x, -.05), ceja=ce(.5 * g, -1.0 * g)); gx(Q, p, 'reposo')
        T.pop('cierra', None); calma = vu(reposo, 5.0, vueltas=2, rafaga=rafaga); av('cierre del reposo', calma); P.clip('reposo', calma, 5.0, 44, gesto=g_reposo)

        # ---- golpe: toma vuelo, da el paso y suelta
        b_ = lambda x, y, z: (x * eb, y * eb, z * eb); l_ = lambda x, y, z: (x * el, y * el, z * el); tx, ty, tz = s.TOB; pu = golpe == 'puno'; F1 = {**F, **s.firme(cab=F['cab'])}
        A = {**F1, 'cad': l_(-.028, .040, -.058), 'cadR': (0, 0, -14), 'torR': (0, 0, -10), 'pecR': (-5, -3, -13), 'cab': (0, 2, 0), 'p.L': (tx - .026 * el, ty - .121 * el, tz, 0, 0, 0), 'p.R': (-tx - .014 * el, ty + .104 * el, tz, -22, 0, 0), 'h.R': (0, 6 if pu else 16, 0), 'h.L': (0, 0, 0), 'm.L': b_(.045, -.320, -.040), 'c.L': (.85, .15, -.45), **({'d.L': (-.22, -.72, .62), 'o.L': (.82, -.22, .52), 'f.L': (62, 74, 26)} if pu else {'d.L': (-.10, -.96, .20), 'o.L': (.80, -.10, .58), 'f.L': (6, 12, 4)}),
             **({'m.R': b_(-.120, .110, -.190), 'c.R': (-.55, .80, -.05), 'd.R': (.14, -.98, .10), 'o.R': (-.78, -.04, .62), 'f.R': (78, 88, 34)} if pu else {'m.R': b_(-.180, -.020, .270), 'c.R': (-.85, .30, -.20), 'd.R': (.06, .36, .93), 'o.R': (-.45, .80, -.35), 'f.R': (2, 10, 4)})}
        B = {**A, 'cad': l_(.024, -.125, -.082), 'cadR': (4, 0, 10), 'torR': (7, 0, 9), 'pecR': (9, 4, 17), 'cab': (2, 2, 0), 'p.L': (tx - .021 * el, ty - .261 * el, tz, 0, 0, 0), 'p.R': (-tx - .014 * el, ty + .104 * el, tz + .032 * el, -16, 20, 20), 'h.R': (0, 0, 13), 'h.L': (0, 0, -6), 'm.L': b_(.190, .060, -.235), 'c.L': (.50, .85, 0), 'd.L': (.10, -.80, -.55), 'o.L': (.92, .05, .30),
             **({'m.R': b_(.075, -.366, -.015), 'c.R': (-.85, .10, -.50), 'd.R': (.10, -.99, -.02), 'o.R': (-.28, .02, .96), 'f.R': (82, 92, 38)} if pu else {'m.R': b_(.060, -.360, .030), 'c.R': (-.80, -.05, -.60), 'd.R': (.04, -.40, .91), 'o.R': (-.10, .90, .42), 'f.R': (-5, 2, -4)})}
        C = {**B, 'cad': l_(.030, -.138, -.090), 'torR': (8, 0, 11), 'pecR': (11, 5, 20), 'm.R': b_(.095, -.368, -.030) if pu else b_(.085, -.368, .050)}; corte = guion([(0, F, ''), (.27, A, 'suave'), (.34, A, 'igual'), (.45, B, 'golpe'), (.55, C, 'frena'), (.68, C, 'igual'), (1.0, F, 'suave')])

        def g_golpe(Q, p): a = float(suave(.04, .24, p) * suave(.46, .38, p)); b = float(suave(.36, .42, p) * suave(.86, .72, p)); k = max(a, b); FZ.gesto(Q, parp=ma(p0, .10 * a), parp2=ma(p2, .12 * k), mira=(.35 * a, 0), ceja=ce(-1.1 * k, 4 * k), boca='abierta' if .385 < p < .72 else None, quijada=3 * b); gx(Q, p, 'golpe')
        P.clip('golpe', vu(lambda p: arma(HU, corte(p), puno), 1.0, f2, bucle=False), 1.0, 26, bucle=False, gesto=g_golpe)
        if propio:
            n, d_, T_, cara_ = propio; mueve = guion([(0, F, ''), *T_, (1.0, F, 'suave')])

            def g_propio(Q, p): cara_(Q, p); gx(Q, p, n)
            gp = vu(lambda p: arma(HU, {**mueve(p), 'pecR': r_(mueve(p)['pecR'], (-.8 * S_(d_ / 3.8 * p) * float(suave(0, .06, p) * suave(1, .94, p)), 0, 0))}, puno), d_, bucle=False); P.clip(n, gp, d_, round(d_ * 14), bucle=False, gesto=g_propio)
        if os.environ.get('PRUEBA'): prueba_gestos(P, FZ, 'abierta', 3)

    # ---------------------------------------------------------------- lo que se lleva en la mano
    def objeto(s, hueso, q, t=.050, x=0.0, y=0.0):
        """Hueso de algo que solo sale en su gesto: nace dentro de la palma. Devuelve en(avance hacia los dedos, hacia el dorso, hacia el pulgar) y los tres ejes."""
        b = s.B[q]; en = lambda t_, x_, y_: b['en'](s.TB + s.TA + t_, x_, y_); p = en(t, x, y); s.HU[hueso] = (tuple(p), tuple(p + b['fr'] * .05), 'mano' + q); s.OBJ.append(hueso); return en, (b['d'], b['up'], b['fr'])

    def sostiene(s, e, q, c, arriba, palma, agarre=(.050, -.053, .017)):
        """Lleva la mano a donde haga falta para que lo que sostiene quede en c (lugar en el mundo, o funcion de la postura). arriba: hacia donde queda el pulgar; palma: hacia donde mira la palma. agarre: donde queda lo que lleva, desde la muneca (dedos, dorso, pulgar)."""
        a = V(arriba).normalized(); n = V(palma); n = (n - a * n.dot(a)).normalized(); o = -n; d = a.cross(o) if q == '.R' else o.cross(a); P = arma(s.HU, {**e}, None); c = V(c(P)) if callable(c) else V(c); w = c - d * agarre[0] - o * agarre[1] - a * agarre[2]; return {**e, 'm' + q: tuple(w - P.pos('brazo' + q)), 'd' + q: tuple(d), 'o' + q: tuple(o)}

    def guarda(s): s.P.HU = s.HU = {n: (tuple(h), tuple(t), p) for n, (h, t, p) in s.HU.items()}; s.P.guarda()


# Formas de calzado aprobadas (bota: Shiro Lin; tenis: Dranx): se estiran con K.horma(...)
BOTA = dict(PF=[(-.0490, .0250, .076), (-.0420, .0370, .108), (-.0180, .0425, .136), (.0150, .0440, .143), (.0430, .0450, .128), (.0690, .0465, .106), (.0920, .0490, .088), (.0950, .0505, .0895), (.1200, .0505, .0790), (.1390, .0435, .0670), (.1480, .0300, .0500)], SU=[(-.0555, .0220), (-.0470, .0390), (-.0190, .0460), (-.0060, .0465), (.0120, .0465), (.0380, .0480), (.0690, .0505), (.0960, .0545), (.1240, .0545), (.1435, .0465), (.1550, .0300)], pie=(.0555, .080, .155))
TENIS = dict(PF=[(-.093, .026, .118), (-.083, .043, .162), (-.052, .050, .186), (-.012, .053, .192), (.030, .055, .178), (.066, .0565, .154), (.100, .058, .130), (.130, .0595, .113), (.164, .0575, .101), (.192, .047, .088), (.206, .030, .076)], SU=[(-.106, .026), (-.094, .046), (-.052, .055), (-.030, .056), (.004, .057), (.036, .058), (.075, .061), (.118, .0645), (.160, .063), (.194, .054), (.216, .036), (.222, .020)], pie=(.106, .118, .222))
def horma(h, ef, el, ez, dz=0.0): return dict(PF=[(f * ef, w * el, z * ez + dz) for f, w, z in h['PF']], SU=[(f * ef, w * el) for f, w in h['SU']], pie=tuple(x * ef for x in h['pie']))

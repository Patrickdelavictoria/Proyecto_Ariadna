# Shiro Lin (buki, arma viviente): uniforme de oficial morado, gorra y engrane flotante, melena plateada con mechas rojas, mochila con conejo. Medidas y colores de su lamina.
# Aqui F es "hacia delante" (y = -F). Mide lo que dice su ficha: 1.53 m de la suela a la coronilla; la gorra y el engrane van aparte.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personaje import *
from andar import *
from partes import *
from rostro import *

P = Personaje('shiro', 'Shiro Lin', muestras=(896, 384, 1024, 512)); M = P.M
P.tonos('pelo', ['#5d5070', '#8b7d98', '#b4abba', '#cdc7d1', '#ece9ef'], [0, .10, .34, .70, .93]); P.color('pelo_base', '#bdb3c6', 'pelo'); P.tonos('pelo_dentro', ['#4c3c5b', '#6a5879', '#85738f'], [0, .10, .42]); P.rampa('mechas', ['#7a6c8a', '#a89bb2', '#c6bfca', '#cfc9d3', '#dcd8e1'], [0, .06, .20, .76, .94])
P.tonos('rojo', ['#7d1b3a', '#a02b4b', '#c1365a', '#d2506f', '#eb93a6'], [0, .08, .30, .74, .94])
P.tonos('morado', ['#412859', '#53346c', '#673f82', '#7a5194', '#9a74b0'], [0, .06, .24, .70, .93]); P.tonos('banda', ['#1d1026', '#321c3b', '#46304d', '#5d4463'], [0, .12, .45, .85]); P.tonos('visera', ['#1d1525', '#2f2437', '#43364c', '#5b4c64', '#8f8199'], [0, .12, .42, .80, .95])
P.tonos('forro', ['#190f20', '#281a31', '#372642'], [0, .20, .52]); P.tonos('falda', ['#22172a', '#34243a', '#4b364b', '#594457', '#6f5a6d'], [0, .10, .34, .80, .96]); P.tonos('media', ['#211629', '#372641', '#523b55', '#63495f', '#7c6278'], [0, .10, .34, .74, .94])
P.tonos('bota', ['#231829', '#3a2a41', '#56425b', '#725e79', '#988699'], [0, .10, .34, .74, .93]); P.tonos('cinto', ['#291527', '#40233a', '#5f3c54', '#7a5369', '#9c7389'], [0, .10, .34, .74, .93]); P.tonos('mochila', ['#21142a', '#36233b', '#553b57', '#674661', '#866581'], [0, .10, .34, .74, .93])
P.tonos('guante', ['#6c6e8d', '#9496ad', '#b9bccc', '#ced2dd', '#eef1f5'], [0, .08, .26, .62, .92]); P.tonos('blanco', ['#8d8298', '#b5a9ba', '#d6cdd8', '#ebe5ea', '#fbf8fa'], [0, .08, .26, .56, .92]); P.color('rosa', '#f2b4c1', 'blanco')
P.tonos('piel', *escalera([(0, '#bf8078'), (.08, '#cf958b'), (.20, '#dfab9f'), (.36, '#e9beb0'), (.54, '#f1cfc1'), (.72, '#f5dccf'), (.92, '#fcebe0')])); P.color('piel_bajo', '#dfab9f', 'piel'); P.tonos('piel_cuello', ['#94605e', '#b27c77', '#c6938a'], [0, .15, .45]); P.tonos('ojo', ['#ddd5e4', '#ffffff'], [0, .10], 1); P.color('tinta', '#1f0f1d', 'fija'); P.tonos('ceja', ['#2a1b30', '#443247', '#5f4d5f'], [0, .30, .62])
P.tonos('oro_halo', ['#a5722a', '#ba8735', '#d2a043', '#e8c264', '#f8e3a0'], [0, .05, .16, .62, .92]); P.tonos('oro_viejo', ['#643b17', '#8f5f27', '#bb8735', '#d6a84c', '#f4dc95'], [0, .10, .34, .72, .93]); P.color('oro', '#fbe6a0', 'oro'); P.color('granate', '#a8324e', 'rojo'); P.color('pedernal', '#3c2540', 'fija')
# rampas mas cortas para lo que lleva dorado pintado: con la normal, el dorado se recorta y sale verdoso
P.rampa('morado_p', ['#412859', '#53346c', '#673f82', '#7a5194'], [0, .06, .24, .70], 2); P.rampa('cinto_p', ['#291527', '#40233a', '#5f3c54', '#73506a'], [0, .10, .34, .74], 2); P.rampa('oro_p', ['#643b17', '#8f5f27', '#bb8735', '#cf9f46'], [0, .10, .34, .74], 2)
MORADO, PIEL_V = '#694184', '#f4ddcf'
lienzo = lambda X, c: np.ones((*X.shape, 3)) * srgb(c); rnd = np.random.default_rng(11); jit = lambda a: float(rnd.uniform(-a, a)); S2 = ((1, '.L'), (-1, '.R')); Q3 = lambda x, f, z: V((x, -f, z)); cab = lambda p, i=0, j=0: {'cabeza': 1.0}
YM = lambda l, s=1: [V((s * x / 1000, -f / 1000, z / 1000)) for x, f, z in l]      # medidas de la lamina en milimetros: x, lo que sobresale, z


def w_tronco(p, i=0, j=0):
    z = p[2]; a = suave(.93, 1.00, z); b = suave(1.05, 1.13, z); return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b))


# ================================================= cabeza: malla de muestra estirada a su lamina (ver rostro.py)
f_ojo = lambda x: float(np.interp(x, [23, 35, 45, 56, 63, 69.5], [.0725, .0710, .0675, .0600, .0530, .0455])); mm = lambda l: [(x / 1000, z / 1000, f_ojo(x)) for x, z in l]
SUP = mm([(22.5, 1386.4), (25.5, 1390.0), (30, 1393.3), (36, 1396.3), (43, 1398.3), (50, 1399.0), (57, 1398.7), (62.5, 1397.4), (66.5, 1395.2), (69, 1392.6)])      # el rabillo de fuera va alto, como en la lamina
INF = mm([(22.5, 1386.4), (23.4, 1383.4), (26, 1380.4), (30, 1377.6), (36, 1375.2), (43, 1374.2), (50, 1374.6), (56, 1376.7), (60.5, 1379.7), (64.5, 1383.9), (67.5, 1388.6), (69, 1392.6)])
RAYA = [(0, 1.3272, .0864), (.0050, 1.3270, .0862), (.0100, 1.3274, .0851), (.0145, 1.3286, .0832), (.0176, 1.3302, .0812)]
DI = {n: (0, z, f) for n, z, f in ((189, 1.481, .0860), (191, 1.456, .0905), (215, 1.434, .0900), (220, 1.424, .0885), (224, 1.412, .0865), (225, 1.402, .0850), (227, 1.387, .0838), (233, 1.3738, .0884), (232, 1.3664, .0944), (231, 1.3609, .1000), (230, 1.3568, .1044), (229, 1.3548, .1055), (228, 1.3504, .1018), (65, 1.3458, .0972), (64, 1.3413, .0946), (63, 1.3332, .0914),
                                   (20, 1.3240, .0864), (27, 1.3211, .0859), (28, 1.3150, .0820), (72, 1.3097, .0800), (73, 1.3050, .0785), (77, 1.2984, .0759), (75, 1.2946, .0716), (76, 1.2936, .0650), (92, 1.2965, .0480), (120, 1.3010, .0330))}      # perfil: frente, puente recto, punta de la nariz, labios y menton
DI.update({n: (x / 1000, z / 1000, None if f is None else f / 1000) for n, x, z, f in ((88, 11.5, 1299.2, 61), (89, 22.6, 1306.6, 58), (95, 33.6, 1315.0, 54), (101, 44.6, 1324.8, 47.5), (109, 54.4, 1335.4, 40), (129, 61.8, 1346, None), (139, 67.2, 1357.4, None), (140, 71.4, 1369, None), (143, 75.2, 1385, None), (152, 78, 1400, None), (157, 79.5, 1418, None), (160, 80, 1434, None))})      # contorno: menton en pico, quijada recta y sien
P.rampa('cara', *escalera([(0, '#dfac9f'), (.10, '#e6b8ab'), (.25, '#edc7b9'), (.42, '#f1d1c3'), (.56, '#f4dacd'), (.75, '#f9e5da'), (.95, '#fff0e7')])); FAZ = Rostro(P, 'mujer', 1.02, (1.3548, .1055), (SUP, INF), RAYA, DI, (0, 512, 512, 1024), (-.090, 1.282, .090, 1.462), 'cara', corta=lambda x, z, f: f < -.004 or z > 1.468, linea_=.42, parpado=.0082, bajo=.0072, pliegue=(.0087, .0076), sien=.012, cuello=(.030, .028, .004, .010, 'piel_bajo'), pone={47: .0815, 48: .0829, 56: (.0197, 1.3304, .0812), 58: .0812}); FAZ.huesos((1.372, -.004), (1.296, .066))
P.suaves |= {'cara', 'cuello', 'ojos', 'iris', 'orejas'}; P.redondos['cara'] = ((0, -.004, 1.375), (.082, .096, .112), .78); P.tinte = .8
FAZ.ojos((.0448, 1.3876), (.0127, .0138), (704, 384, 832, 512), (576, 384, 704, 512)); pinta_globo(FAZ, alto=.0072, sombra='#c3b4d0', oscuro='#8f7ba0', raya='#8a4b50', esquina='#ecbcb4'); X, Z = FAZ.ZB.puntos(); P.A[FAZ.ZB.sl] = tinta(P.A[FAZ.ZB.sl], borde(X - .0672 + .36 * np.clip(1.3935 - Z, 0, 1)), '#33161f')      # el rabillo de fuera, oscuro: afila la mirada
iris_fino(FAZ, [(-1, '#ffc9cb'), (-.62, '#f58c98'), (-.20, '#d93a4e'), (.25, '#a81c32'), (1, '#5a0d1e')], '#3b0d1a', '#5d0713', '#ffdadb', '#2c0912', p=(.27, .36), py=.08, destello=(-.42, .26, .15, .13), chispa=(.36, -.46, .075, .06), tapa=.24)
FAZ.pestanas([(0, .0008), (.10, .0018), (.30, .0031), (.55, .0044), (.80, .0055), (1, .0057)], (.0068, .0038), 'tinta', dentro=.0014, cola=.27, hueco=(.0050, -.0011), panza=(.0012, -.0070), abajo=((.0500, .0004, -.0028, .00055), (.0545, .0016, -.0040, .0006), (.0585, .0030, -.0040, .0006)))
FAZ.cejas([(.0235, 1.4160, .0005), (.0300, 1.4188, .0009), (.0400, 1.4226, .0011), (.0520, 1.4254, .0010), (.0640, 1.4268, .0007), (.0745, 1.4262, 0)], 'ceja', sale=.0014)
BZ = -.0045; BOCA = [(x, z + BZ) for x, z in ((-.0262, 1.3368), (-.0175, 1.3386), (0, 1.3390), (.0175, 1.3386), (.0262, 1.3368), (.0212, 1.3302), (.0148, 1.3250), (.0075, 1.3219), (0, 1.3212), (-.0075, 1.3219), (-.0148, 1.3250), (-.0212, 1.3302))]; ZG = FAZ.boca('risa', BOCA, (576, 256, 768, 384), lisa=True, medio=[(-.0100, 1.3310 + BZ), (.0100, 1.3310 + BZ)]); X, Z = ZG.puntos(); A = np.abs(X); Z0 = Z; Z = Z - BZ
C = lienzo(X, '#4a121f'); C = tinta(C, poligono(A, Z, [(-.001, 1.3305), (.0130, 1.3305), (.0170, 1.3275), (.0160, 1.3200), (-.001, 1.3195)]), '#fff9f6'); C = tinta(C, elipse(X, Z, (0, 1.3292), .0150, .0048), '#e2888d'); C = tinta(C, elipse(X, Z, (0, 1.3272), .0118, .0026), '#f3b4b2')      # dientes de abajo y lengua
C = tinta(C, poligono(A, Z, [(-.001, 1.3400), (.0235, 1.3400), (.0225, 1.3362), (.0196, 1.3345), (.0180, 1.3278), (.0152, 1.3340), (.0070, 1.3353), (-.001, 1.3357)]), '#fffdfa'); C = tinta(C, trazo(A, Z, [(.0225, 1.3362), (.0196, 1.3345), (.0180, 1.3278), (.0152, 1.3340), (.0070, 1.3353), (0, 1.3357)], .0005, .0005), '#4a121f'); C = tinta(C, trazo(X, Z0, BOCA + BOCA[:1], .0011, .0011), '#2c0c15'); P.pinta(ZG, C, vista=True)      # colmillos
M.pieza = 'cuello'; M.liso = True; M.tubo([[V((r * math.sin(TAU * j / 10), -r * 1.02 * math.cos(TAU * j / 10) + y, z)) for j in range(10)] for z, y, r in ((1.225, .004, .0340), (1.262, .000, .0325), (1.334, -.006, .0315))], lambda p, i, j: ({'pecho': 1}, {'cuello': 1}, {'cabeza': 1})[i], 'piel_cuello', tapa0=False, tapa1=False); P.limpias.add('cuello')      # en la sombra de la quijada
M.pieza = 'orejas'; M.linea = .45
for s in (1, -1): oreja(M, (s * .0915, .034, 1.3785), s, .0250, 'piel', 'piel_bajo', cab, abre=.62, tumba=.14)
M.pieza = 'aretes'; M.linea = .40
for s in (1, -1):
    for x, y, z, r in ((.1070, .0545, 1.3920, .0050), (.1080, .0530, 1.3800, .0050), (.1035, .0445, 1.3575, .0062)): M.lazo([V((s * (x + r * .35 * math.cos(a)), y + r * math.cos(a) * .9, z + r * math.sin(a))) for a in (0, TAU / 5, TAU * 2 / 5, TAU * 3 / 5, TAU * 4 / 5)], (s * .9, -.4, 0), .0013, cab, 'oro', seg=3)
    tachuela(M, (s * .1045, .0450, 1.3420), (0, 1, 0), (0, 0, 1), (s, -.3, 0), .0060, cab, 'oro', n=5, alto=.0040, pico=1.7)
M.linea = 1.0; M.liso = False

# ================================================= pelo de la cabeza: por debajo, un casco oscuro; encima, mechones anchos y lisos con las medidas de la lamina
M.pieza = 'pelo_base'; M.liso = True; M.linea = 0; zmin = lambda a: float(np.interp(abs(a), [0, 48, 62, 78, 100, 180], [1.448, 1.440, 1.418, 1.340, 1.312, 1.300])); an = []
for t in (0, .45, 1.0):
    fila = []
    for j in range(14): a = -180 + 360 * j / 14; z = 1.470 - (1.470 - zmin(a)) * t; k = float(suave(1.47, 1.32, z)); x, y = se(rad(a), .0985 - .014 * k, .1140 - .012 * k, 2.1); fila.append(V((x, y + .022 + .004 * k, z)))
    an.append(fila)
M.tubo(an, cab, 'pelo_base', tapa0=False, tapa1=False); P.limpias.add('pelo_base')      # sin linea: por dentro se veria negro
# lo que se ve a los lados del cuello: el reves de la melena, pintado en una sola hoja
M.pieza = 'pelo_atras'; P.limpias.add('pelo_atras'); GC = [[V((.092 * math.sin(rad(90 * u)), .034 + .076 * math.cos(rad(90 * u)), z)) for u in (-1, -.68, -.36, 0, .36, .68, 1)] for z in (1.196, 1.285, 1.372)]; ZC = P.zona('pelo_atras', (256, 256, 384, 384), GC, False, 'pelo_dentro'); ix = [[M.vert(p, mez(('pecho', max(0, 1 - i)), ('cabeza', min(1, i)))) for p in r] for i, r in enumerate(GC)]
for i in range(2):
    for j in range(6): e = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)); M.cara([ix[a][b] for a, b in e], None, V((0, -1, 0)), [ZC.uv(None, a, b) for a, b in e])
X, Y, Z = ZC.puntos(); J = ZC.J; C = lienzo(X, '#85738f'); C = tinta(C, np.clip((Z - 1.275) / .06, 0, 1), '#5b4a69', .9); ho = lambda j0, d, w, c, a=1.0, C_=None: tinta(C, borde(w - np.abs(J - j0 - d * (1.372 - Z) / .176)), c, a)
for j0, d, w in ((.5, -.3, .035), (1.05, -.2, .03), (1.75, -.1, .03), (4.25, .1, .03), (4.95, .2, .03), (5.5, .3, .035)): C = ho(j0, d, w, '#4a3a57', .9)
for j0, d, w in ((.78, -.45, .10), (1.42, -.25, .05), (4.62, .25, .05), (5.22, .45, .10)): C = ho(j0, d, w, '#b8405f')
P.pinta(ZC, C, vista=True); M.linea = 1.0
M.pieza = 'flequillo'; M.linea = .25; RF, AF = .105, 104; fr_ = lambda x, z: FAZ.frente(x, z) if z < 1.462 else 0
ZF_ = Plana(P.T, (0, 0, 512, 256), (-AF, 1.334, AF, 1.476), 'mechas', 'flequillo'); P.zonas.append(ZF_); uf = lambda p: ZF_.uv((math.degrees(math.atan2(p[0], max(-p[1], -.06) + 1e-6)), 0, p[2]))
CRUZA = [(-27, 94, 1472), (-25, 102, 1452), (-20, 107, 1432), (-14, 107, 1414), (-5, 104, 1400), (7, 99.5, 1389.5), (19, 95, 1381)], [(-16, 98, 1472), (-15, 107, 1452), (-10.5, 112, 1432), (-4, 112, 1414), (4, 108, 1400.5), (11.5, 102, 1390), (19, 95, 1381)], [(-5, 96, 1472), (-6, 105, 1452), (-1.5, 110, 1432), (4.5, 109.5, 1414), (10.5, 105, 1400.5), (14.5, 100.5, 1390.5), (19, 95, 1381)]
DERE = [(-12, 93, 1472), (-9, 105, 1452), (-3, 111, 1432), (4, 110.5, 1414), (9, 107, 1403), (12, 101.5, 1395)], [(13, 96, 1472), (14.5, 108, 1452), (15.5, 113.5, 1432), (15.5, 113, 1415.5), (14, 109, 1403.5), (12, 101.5, 1395)], [(38, 90, 1472), (37, 100, 1452), (33.5, 106.5, 1433), (27.5, 108, 1417.5), (20.5, 106, 1404), (12, 101.5, 1395)]
IZQU = [(-39, 90, 1472), (-37.5, 100, 1452), (-34, 106.5, 1433), (-28.5, 108, 1418), (-21.5, 105.5, 1404.5), (-14, 101, 1393), (-15, 95, 1380.5)], [(-28, 95, 1472), (-27, 106, 1452), (-24, 112.5, 1433), (-20, 113, 1417), (-15, 109.5, 1403.5), (-11, 104, 1392), (-15, 95, 1380.5)], [(-17, 94, 1472), (-15, 105, 1452), (-12, 111, 1433), (-10, 111.5, 1416), (-8.5, 108, 1402.5), (-7.5, 103, 1391), (-15, 95, 1380.5)]
CHICO = [(-7, 103, 1403), (-4, 102.5, 1395), (-4.5, 99.5, 1387), (-7.5, 95.5, 1378.5)], [(0, 107, 1403), (1, 105, 1395), (-1.5, 101.5, 1387), (-7.5, 95.5, 1378.5)], [(6.5, 105, 1403), (6, 104, 1395), (1.5, 100.5, 1387), (-7.5, 95.5, 1378.5)]
SIEN = [(39, 86, 1472), (41.5, 89, 1452), (48, 84, 1436), (55, 77, 1420), (62, 67, 1408), (69.5, 55, 1402)], [(51, 82, 1472), (52.5, 86, 1452), (57.5, 81.5, 1436), (63, 74, 1420.5), (67.5, 65, 1409), (69.5, 55, 1402)], [(64, 68, 1472), (63, 71, 1452), (66, 68, 1436), (69.5, 63, 1420), (71.5, 58, 1410), (69.5, 55, 1402)]
MEJI = [(57, 74, 1474), (61, 73, 1454), (67.5, 67, 1432), (74, 60, 1411), (76, 53.5, 1393), (75, 54, 1378), (72.5, 57.5, 1364), (67, 57, 1351), (59.5, 59, 1339.5)], [(79, 55, 1474), (86.5, 54, 1454), (93, 47, 1432), (96, 38, 1411), (95, 32, 1393), (91, 33, 1378), (84.5, 39.5, 1364), (75, 48, 1351), (59.5, 59, 1339.5)], [(92, 26, 1474), (100.5, 20, 1454), (104.5, 12, 1432), (104.5, 7, 1411), (101.5, 7.5, 1393), (97, 13, 1378), (90, 25, 1364), (79, 40, 1351), (59.5, 59, 1339.5)]
M.liso = True
for l, m, n, h in ((DERE, 5, 4, .012), (IZQU, 6, 4, .012), (CHICO, 3, 3, .005), (CRUZA, 6, 4, .014)): panel(M, *(YM([(x, f_ - 3.5, z) for x, f_, z in q]) for q in l), cab, None, m=m, n=n, hondo=h, uvf=uf, base=fr_)      # hondos: de perfil no queda aire entre el flequillo y la frente
for s in (1, -1):
    for l, m, n in ((SIEN, 5, 3), (MEJI, 8, 4)): panel(M, *(YM(q, s) for q in l), cab, None, m=m, n=n, hondo=.005, uvf=uf, base=fr_)
P.redondos['flequillo'] = ((0, -.002, 1.400), (.112, .124, .105), .42)
# ---- pintura comun de los mechones largos: a lo largo (T) y a lo ancho (U: 0 a 3 por fuera, 3 a 5 por dentro). La segunda lleva la veta roja
UMS = []
for k, (nom, x0) in enumerate((('mechones', 0), ('mechones_rojos', 128))):
    Z_ = P.zona(nom, (x0, 256, x0 + 128, 512), [[V((0, 0, 0))] * 5] * 2, True, 'mechas'); UMS.append(lambda p, t, j, Z_=Z_: Z_.uv(p, t, j)); Z_.puntos(); U, T_ = Z_.J, Z_.I; on = lambda f, a, b=0.0: a * np.sin(T_ * f + b)
    C = lienzo(U, '#cfc9d3'); C = tinta(C, np.clip((.16 - T_) / .14, 0, 1), '#a395ae', .85); C = tinta(C, np.clip((T_ - .66) / .34, 0, 1), '#aa9eb5', .60)
    C = tinta(C, borde(.42 + on(9, .10) - np.abs(U - .30)) * borde(T_ - .10), '#b3a8bd', .85); C = tinta(C, borde(.20 + on(7, .10, 1) - np.abs(U - 2.72)), '#b8adc1', .8)
    for a, b, u0, w in ((.12, .40, 1.30, .26), (.20, .52, 1.92, .13), (.44, .76, 1.18, .20), (.58, .90, 1.72, .15)): t = np.clip((T_ - a) / (b - a), 0, 1); C = tinta(C, borde(w * np.sin(np.pi * t) * (1 - .55 * t) - np.abs(U - u0 - .30 * (t - .5))) * (T_ > a) * (T_ < b), '#f1eff5', .95)      # brillos: largos y en punta
    for u0, a, b, d in ((.95, .08, .92, .16), (1.62, .30, .97, -.22), (2.30, .05, .80, .14)): t = np.clip((T_ - a) / (b - a), 0, 1); C = tinta(C, borde(.020 * np.sin(np.pi * t) ** .6 - np.abs(U - u0 - d * np.sin(T_ * 5 + u0))) * (T_ > a) * (T_ < b), '#9a8ca8', .5)      # hebras
    if k: t = np.clip((T_ - .10) / .52, 0, 1); C = tinta(C, borde(.22 * np.sin(np.pi * np.clip(t * .96 + .02, 0, 1)) ** .55 - np.abs(U - 2.02 + .30 * np.sin(T_ * 4.4))) * (T_ > .14), '#c23a58'); C = tinta(C, borde(.07 * np.sin(np.pi * t) - np.abs(U - 1.92 + .30 * np.sin(T_ * 4.4))) * (T_ > .2), '#e07f92', .8)
    C = tinta(C, borde(U - 3.0), '#a699b3'); C = tinta(C, borde(.16 + on(6, .06) - np.abs(U - 4.0 - on(3, .2))) * borde(U - 3.02), '#b23a5c' if k else '#7d6f8f', .9 if k else .6); P.pinta(Z_, C, vista=True)
um, umr = UMS
# la coronilla: cierra la cabeza por arriba. Cabe entera dentro de la gorra y baja justo hasta su borde, asi que con ella puesta no se ve
M.pieza = 'coronilla'; M.liso = True; M.linea = 0; NK, TK = 14, (.50, .40, .29, .17, .04); zk = lambda a: float(np.interp(abs(a), [0, 90, 180], [1.4650, 1.4555, 1.4285])); an = []
for z, f in ((None, 1), (1.474, 1), (1.492, .90), (1.506, .68), (1.515, .38)):
    fila = []
    for j in range(NK): a = -180 + 360 * j / NK; z_ = zk(a) if z is None else z; k = float(suave(1.47, 1.32, z_)) if z is None else 0; x, y = se(rad(a), (.0985 - .014 * k + (.0012 if z is None else .0005)) * f, (.1140 - .012 * k + (.0012 if z is None else .0005)) * f, 2.1); fila.append(V((x, y + .022 + .004 * k, z_)))
    an.append(fila)
ix = M.tubo(an, cab, None, tapa0=False, uvf=lambda p, i, j: um(None, .03, 1.2), uvc=lambda i, j: [um(None, t, c) for t, c in ((TK[i], (.2, 2.3)[j % 2]), (TK[i], (2.3, .2)[j % 2]), (TK[i + 1], (2.3, .2)[j % 2]), (TK[i + 1], (.2, 2.3)[j % 2]))]); M.v[-1] = (0, .022, 1.5195)
for fila in ix[2:]:
    for a in fila: M.li[a] = .25      # el borde, sin linea: asomaria por la banda de la gorra
fuera_ = lambda c: (lambda p: V((p.x * c, max(p.y - .02, .01), .18)))
M.pieza = 'patillas'; M.linea = .55
for s, q in S2: mecha(M, [(s * .096, .042, 1.442, .010, .005), (s * .110, .050, 1.411, .0135, .006), (s * .129, .054, 1.385, .0095, .005), (s * .153, .054, 1.3625, 0, 0)], V((s * .45, -.85, .25)), cab, None, m=4, sec=SEC4, uvf=um)      # el que se abre hacia fuera
M.pieza = 'mechones_delante'
for s, q in S2:
    w = lambda p, i=0, j=0, q=q: (lambda t: mez(('cabeza', 1 - t), ('mechon' + q, t)))(float(suave(1.335, 1.255, p[2])))
    mecha(M, [(s * .0975, .012, 1.452, .026, .006), (s * .1005, .004, 1.396, .027, .012), (s * .0990, -.001, 1.334, .030, .014), (s * .0940, -.020, 1.276, .029, .013), (s * .0895, -.056, 1.224, .0225, .011), (s * .0860, -.084, 1.184, .0135, .008), (s * .0840, -.097, 1.146, 0, 0)], V((s * .84, -.54, 0)), w, None, m=8, sec=SEC5 if s > 0 else ESP5, uvf=umr if s > 0 else um)
# ================================================= melena: dos masas que se abren y rodean la mochila, por capas
ZN = (1.240, 1.080, .920, .770); CAD_ = {1: ((.080, .150), (.150, .205), (.192, .275), (.165, .312)), 2: ((.150, .100), (.235, .150), (.318, .232), (.334, .290))}


def w_mel(p, i=0, j=0):
    q = '.L' if p[0] > 0 else '.R'; t = (ZN[0] + .03 - p[2]) / (ZN[0] - ZN[3]) * 3; up = float(suave(-.45, .35, t)); b = min(max(t, 0), 2.999); n = int(b); g = float(suave(.25, .75, b - n)) if n < 2 else 0.0; zz = min(max(p[2], ZN[3]), ZN[0]); xi = [float(np.interp(-zz, [-z for z in ZN], [c[0] for c in CAD_[k]])) for k in (1, 2)]; f = float(suave(xi[0], xi[1], abs(p[0]))); r = [('cabeza', 1 - up)]
    for k, wk in ((1, 1 - f), (2, f)): r += [('pelo%d_%d' % (k, n + 1) + q, up * wk * (1 - g)), ('pelo%d_%d' % (k, min(n + 2, 3)) + q, up * wk * g)]
    return mez(*r)


LARGOS = ([(.019, .110, 1.436, .024, .009), (.029, .143, 1.352, .037, .016), (.045, .163, 1.286, .043, .019), (.097, .181, 1.210, .044, .020), (.166, .218, 1.103, .043, .022), (.203, .270, .985, .040, .022), (.201, .306, .880, .032, .018), (.143, .317, .772, 0, 0)],
          [(.062, .096, 1.436, .022, .009), (.084, .131, 1.325, .038, .017), (.124, .172, 1.202, .048, .022), (.180, .228, 1.077, .052, .024), (.226, .290, .957, .048, .024), (.239, .328, .850, .034, .018), (.197, .335, .733, 0, 0)],
          [(.086, .072, 1.432, .022, .009), (.116, .100, 1.315, .036, .017), (.166, .140, 1.188, .046, .021), (.226, .198, 1.062, .050, .024), (.273, .266, .950, .044, .023), (.288, .316, .860, .030, .016), (.255, .333, .772, 0, 0)],
          [(.097, .060, 1.428, .015, .007), (.121, .087, 1.320, .029, .015), (.170, .106, 1.203, .041, .019), (.236, .140, 1.087, .044, .021), (.300, .208, .977, .036, .019), (.340, .266, .885, .024, .013), (.333, .298, .800, 0, 0)])
CAPAS = ([(.044, .124, 1.440, .024, .009), (.058, .163, 1.335, .036, .014), (.082, .197, 1.228, .032, .014), (.126, .228, 1.128, 0, 0)], [(.090, .062, 1.434, .022, .009), (.122, .098, 1.335, .034, .014), (.160, .132, 1.240, .030, .013), (.214, .176, 1.148, 0, 0)])
VETAS = ([(.056, .162, 1.362, .003, .003), (.070, .186, 1.290, .0065, .004), (.094, .211, 1.215, .0060, .004), (.120, .231, 1.150, 0, 0)], [(.104, .146, 1.130, .007, .004), (.146, .186, 1.010, .0135, .006), (.172, .232, .900, .0105, .005), (.158, .262, .800, 0, 0)], [(.206, .150, 1.120, .007, .004), (.262, .196, 1.010, .0135, .006), (.306, .246, .915, .0105, .005), (.314, .272, .825, 0, 0)])
fm = lambda p: V((p.x * .9, max(p.y - .02, .02) * 1.1, .05)); M.pieza = 'melena'; M.linea = .75; f0 = len(M.f)
for s, q in S2:
    e_ = lambda l: [(s * x, *r) for x, *r in l]
    for k, l in enumerate(LARGOS): mecha(M, e_(l), fm, w_mel, None, m=9 if k == 0 else 8, sec=lomos(rnd, .22, .16), uvf=(um, umr, um, umr)[k])
    for l in CAPAS: mecha(M, e_(l), fm, w_mel, None, m=5, sec=lomos(rnd, .22, .16), uvf=um)
    mecha(M, e_([(.246, .148, 1.066, .013, .007), (.314, .204, .966, .019, .010), (.352, .248, .880, .014, .008), (.364, .268, .812, 0, 0)]), fm, w_mel, None, m=4, sec=SEC4, uvf=um)      # punta suelta
    M.pieza = 'vetas_rojas'; M.linea = .3
    for k, l in enumerate(VETAS): mecha(M, e_(l), fm if k == 0 else (lambda p: V((-p.x * .5, -1, .1))), w_mel, 'rojo', m=4, sec=SEC4)
    M.pieza = 'melena_dentro'; M.linea = .6; mecha(M, e_([(.060, .098, 1.400, .046, .005), (.086, .130, 1.270, .062, .007), (.168, .172, 1.095, .070, .009), (.222, .240, .940, .056, .009), (.226, .292, .800, 0, 0)]), fm, w_mel, 'pelo_dentro', m=5, sec=((-1, 0), (0, .5), (1, 0), (0, -.6))); M.pieza = 'melena'
M.facetar(f0, .05, 9, .55); M.linea = 1.0; M.liso = False
# ---- broche rojo en forma de estrella, sobre el mechon de su izquierda
M.pieza = 'broche'; M.linea = .35; pb = V((.0758, -.0688, 1.4296)); nb = V((.66, -.75, .05)).normalized(); xb = V((0, 0, 1)).cross(nb).normalized() * -1; yb = nb.cross(xb); yb = yb if yb.z > 0 else -yb; estrella(M, pb + nb * .002, xb, yb, nb, 7, .0225, .0056, .0036, cab, 'rojo', giro=.12, largos=(1.0, .72, .95, 1.05, .75, 1.0, .85)); M.linea = 1.0

# ---- pintura del flequillo: arriba la sombra de la visera (de filo neto), debajo una banda de luz y las hebras
U, Z = ZF_.puntos(); UG = U.copy(); U = np.radians(U) * RF; C = lienzo(U, '#c5bdca'); en = lambda l, s=1: [(math.atan2(s * x, f) * RF, z / 1000) for x, f, z in l]
C = tinta(C, np.clip((1.392 - Z) / .035, 0, 1), '#aea3b8', .75)
luz = [(-.20, 1.405), (-.172, 1.417), (-.150, 1.404), (-.128, 1.416), (-.104, 1.402), (-.082, 1.415), (-.062, 1.408), (-.046, 1.421), (-.030, 1.413), (-.015, 1.424), (.002, 1.411), (.016, 1.424), (.030, 1.414), (.046, 1.421), (.064, 1.407), (.084, 1.416), (.106, 1.401), (.130, 1.416), (.152, 1.404), (.174, 1.417), (.20, 1.405)]
C = tinta(C, poligono(U, Z, luz + [(.20, 1.445), (-.20, 1.445)]), '#dedae3'); C = tinta(C, poligono(U, Z, [(x, z + .008) for x, z in luz] + [(.20, 1.445), (-.20, 1.445)]) * borde(np.sin(U * 210 + .8) - .25), '#f4f2f7', .9)
som = 1.4335 - .010 * np.clip(np.abs(UG) / 60, 0, 1) ** 2 + .0012 * np.sin(U * 130); C = tinta(C, borde(Z - som), '#95899f'); C = tinta(C, np.clip((Z - som - .012) / .03, 0, 1), '#74667f', .8)      # sombra de la visera
for l, w in ((en(CRUZA[2][2:]), .0032), (en(CRUZA[0][2:]), .0026), (en(IZQU[2][3:]), .0022), (en(DERE[2][3:]), .0022)): C = tinta(C, trazo(U, Z, l, w, w), '#9d91aa', .80)      # filos en sombra
for s in (1, -1):
    C = tinta(C, trazo(U, Z, en(MEJI[2][2:], s), .0060, .0050), '#a99db4', .9); C = tinta(C, trazo(U, Z, en(SIEN[2][1:], s), .0030, .0026), '#a093ac', .8)
    for l in ([(84, 55, 1462), (90, 46, 1430), (93, 36, 1402), (90, 31, 1382), (80, 35, 1362)], [(97, 30, 1452), (101, 20, 1424), (100, 15, 1398), (94, 18, 1378)], [(72, 65, 1455), (79, 57, 1430), (84, 47, 1406), (84, 38, 1388), (78, 37, 1370)]): C = tinta(C, trazo(U, Z, en(l, s), .00075), '#6f6080', .95)
for l in ([(-21, 104, 1460), (-14, 116, 1432), (-6, 117, 1412), (5, 111, 1396)], [(-8, 108, 1462), (-5, 118, 1432), (1, 118, 1414), (9, 110, 1399)], [(4, 100, 1462), (7, 112, 1434), (10, 111, 1414), (12, 106, 1401)], [(25, 95, 1462), (25, 110, 1434), (21, 110, 1418), (15, 106, 1403)], [(-31, 94, 1462), (-28, 109, 1434), (-22, 112, 1416), (-16, 107, 1401)]): C = tinta(C, trazo(U, Z, en(l), .0007), '#6f6080', .95)
C = tinta(C, trazo(U, Z, en([(78, 62, 1434), (82, 54, 1424), (85, 46, 1410), (85.5, 39, 1396), (83, 36, 1382), (77, 37, 1368)]), .0030), '#c23a58'); C = tinta(C, trazo(U, Z, en([(80, 59, 1429), (84, 49, 1412), (84.5, 40, 1396)]), .0009), '#e88a9c', .9); P.pinta(ZF_, C, vista=True)      # veta roja bajo el broche
# ---- pintura de la cara: piel limpia y clara; planos de filo neto, sombra del pelo, parpados, rubor y lunar
X, Z = FAZ.Z.puntos(); A = np.abs(X); C = lienzo(X, PIEL_V); BORDE = [(0, 1.2935), *[(DI[n][0], DI[n][1]) for n in (88, 89, 95, 101, 109, 129)]]
C = tinta(C, difumina(trazo(A, Z, BORDE, .0070, .0085), 6), '#ecc0b0', .75)      # filo de la quijada
C = tinta(C, difumina(poligono(A, Z, [(.081, 1.400), (.066, 1.372), (.057, 1.346), (.048, 1.327), (.060, 1.322), (.085, 1.350)]), 7), '#edc3b4', .55)      # costado de la mejilla
C = tinta(C, difumina(elipse(A, Z, (.0545, 1.3608), .0175, .0070), 8), '#f3a39f', .66); C = tinta(C, difumina(elipse(A, Z, (.0530, 1.3632), .0120, .0028), 4), '#ee8f8f', .30)      # rubor
C = tinta(C, difumina(poligono(X, Z, [(.0016, 1.3930), (.0125, 1.3935), (.0150, 1.3850), (.0098, 1.3695), (.0058, 1.3580), (.0016, 1.3555)]), 3) * borde(X - .0012), '#eac2b3', .85)      # costado de la nariz, del lado de la sombra
C = tinta(C, difumina(trazo(X, Z, [(-.0014, 1.3900), (-.0018, 1.3740), (-.0008, 1.3610)], .0015, .0021), 2), '#fff3ea', .85)      # luz del puente
C = tinta(C, poligono(X, Z, [(-.0044, 1.3516), (.0002, 1.3550), (.0052, 1.3518), (.0026, 1.3504), (-.0018, 1.3504)]), '#e4b0a2', .55); C = tinta(C, trazo(X, Z, [(.0006, 1.3612), (.0013, 1.3571), (.0008, 1.3532)], .00075), '#9c5c58', .95)      # punta
som = sombra_de(M, {'flequillo'}, FAZ.Z, [(0, -.0045), (.0024, -.0038), (-.0018, -.0042), (.0034, -.0012), (0, -.0020)], 0); C = tinta(C, difumina(som, 2), '#dda99d', .92); C = tinta(C, np.clip((Z - 1.4300) / .012, 0, 1), '#c08b84', .85)      # sombra del flequillo y de la visera
sob = lambda l, dz, a=0, b=99: [(x, z + dz) for x, z, _ in l][a:b]
C = tinta(C, poligono(A, Z, [(.0225, 1.3890), *sob(FAZ.sup, .0095, 2, 12), *sob(FAZ.sup, 0, 1, 13)[::-1]]), '#e8bcae', .60)      # parpado
C = tinta(C, trazo(A, Z, [(.0215, 1.3978), (.0290, 1.4034), (.0400, 1.4082), (.0520, 1.4104), (.0620, 1.4104), (.0690, 1.4088)], .00062), '#7d484c', .95); C = tinta(C, trazo(A, Z, [(.0295, 1.4074), (.0375, 1.4114), (.0460, 1.4135)], .00036), '#b98382', .70)      # dobleces
C = tinta(C, trazo(A, Z, sob(FAZ.inf, -.0006, 4, 13), .00055, .00095), '#6e3036', .95); C = tinta(C, difumina(trazo(A, Z, sob(FAZ.inf, -.0036, 3, 11), .0009), 1), '#e0a79c', .70)
C = tinta(C, trazo(X, Z, [(x, z) for x, z, _ in FAZ.raya[::-1]] + [(-x, z) for x, z, _ in FAZ.raya[1:]], .00062, .00062), '#6a2c33'); C = tinta(C, trazo(A, Z, [(.0135, 1.3283), (.0176, 1.3302), (.0190, 1.3314)], .0008, .0003), '#6a2c33')      # boca
C = tinta(C, difumina(poligono(A, Z, [(-.001, 1.3205), (.0070, 1.3202), (.0045, 1.3176), (-.001, 1.3170)]), 2), '#e6b4a6', .80); C = tinta(C, poligono(X, Z, [(.0584, 1.3666), (.0603, 1.3634), (.0584, 1.3602), (.0565, 1.3634)]), '#c65461', .92); P.pinta(FAZ.Z, C, vista=True)      # sombra del labio y lunar

# ================================================= gorra de oficial: banda, vivo rojo, copa inclinada con lomo, visera, galon, botones y engrane
NG = 14; M.pieza = 'gorra'; M.linea = .62; M.liso = False


def aro_g(fr, la, at, pico=1.0):
    """Anillo de la gorra: frente (f, z), lado (x, z, f) y atras (f, z). pico: con cuanta prisa baja del frente a los lados."""
    r = []
    for j in range(NG): c, s_ = math.cos(TAU * j / NG), math.sin(TAU * j / NG); q = fr if c > 0 else at; r.append(V((la[0] * math.copysign(abs(s_) ** .94, s_), -(la[2] + (q[0] - la[2]) * abs(c) ** .94), la[1] + (q[1] - la[1]) * abs(c) ** (pico if c > 0 else 1))))
    return r


f0 = len(M.f); M.tubo([aro_g(*a) for a in (((.1035, 1.4630), (.1085, 1.4535, -.018), (-.1385, 1.4265)), ((.1050, 1.5230), (.1165, 1.4925, -.020), (-.1400, 1.4510)), ((.1065, 1.5290), (.1190, 1.4970, -.020), (-.1425, 1.4550)), ((.1115, 1.5440), (.1435, 1.5130, -.030), (-.1690, 1.4700), 1.4), ((.1050, 1.6000), (.1215, 1.5400, -.030), (-.1655, 1.4830), 2.8), ((.0480, 1.5840), (.0600, 1.5520, -.030), (-.1080, 1.5250), 1.5))],
                      cab, lambda i, j: ('banda', 'granate', 'morado', 'morado', 'morado', 'morado')[i], tapa0=False); M.v[-1] = (0, .024, 1.5720); M.facetar(f0, .05, 5, .7)      # el centro, un poco alto: de ahi sale el lomo
BA = [aro_g((.1035, 1.4630), (.1085, 1.4535, -.018), (-.1385, 1.4265)), aro_g((.1050, 1.5230), (.1165, 1.4925, -.020), (-.1400, 1.4510))]


def en_banda(g, z, d):
    """Punto a d metros por delante de la banda, a g grados del frente y altura z: sigue sus mismas facetas."""
    x = g / (360 / NG); j = math.floor(x); u = x - j; a, b = (BA[k][j % NG].lerp(BA[k][(j + 1) % NG], u) for k in (0, 1)); p = a.lerp(b, (z - a.z) / (b.z - a.z)); e = BA[0][(j + 1) % NG] - BA[0][j % NG]; o = V((-e.y, e.x, 0)).normalized(); o = o if o.dot(p) > 0 else -o
    if 0 < u < 1: return p + o * d
    e2 = BA[0][j % NG] - BA[0][(j - 1) % NG]; o2 = V((-e2.y, e2.x, 0)).normalized(); o2 = o2 if o2.dot(p) > 0 else -o2; o = (o + o2).normalized(); return p + o * d


PA = 360 / NG; GA = (-90, -3 * PA, -2 * PA, -PA, 0, PA, 2 * PA, 3 * PA, 90); zg = lambda g: 1.4615 + .0265 * math.cos(rad(g)) ** 1.2 if abs(g) < 90 else 1.4615; M.pieza = 'visera'; M.linea = .5; G = [[], [], []]
for g in GA:
    if abs(abs(g) - 3 * PA) < 1: continue
    a = rad(g); c, s_ = math.cos(a), math.sin(a); d = en_banda(g, zg(g) - .0045, .0005); e = V((.1125 * s_, -(-.0050 + .1680 * c), float(pchip([(0, 1.4430), (52, 1.4340), (90, 1.4540)], abs(g))[0][0]))); G[0].append(d); G[1].append(d.lerp(e, .55) + V((s_ * .004, -c * .004, .0060 * c + .001))); G[2].append(e)
FV = M.lamina(G, .0035, cab, ('visera', 'forro', 'visera'), signo=-1 if (G[1][3] - G[0][3]).cross(G[0][4] - G[0][3]).z < 0 else 1, abierto=(0,))
for cap in FV:
    for i, fila in enumerate(cap):
        for v in (fila if i == 0 else (fila[0], fila[-1])): M.li[v] = 0      # sin linea donde nace
M.pieza = 'galon'; M.linea = .40; u = V((0, 0, 1)); M.tubo([[en_banda(g, zg(g), .0034) + u * .0052, en_banda(g, zg(g), .0040) - u * .0052, en_banda(g, zg(g), -.0030)] for g in GA], cab, 'oro', tapa0=False, tapa1=False)
for s in (1, -1): p = en_banda(90 * s, 1.4615, .0030); tachuela(M, p, (0, 1, 0), (0, 0, 1), (s, -.10, 0), .0098, cab, 'oro', n=7, alto=.0050)
# engrane del frente: la cara va pintada (aro, fondo oscuro y perno)
M.pieza = 'insignia'; M.linea = .6; CI, EX, EY, EZ = V((0, -.1130, 1.5400)), V((1, 0, 0)), V((0, .06, 1)).normalized(), V((0, -1, .06)).normalized(); ZE = Plana(P.T, (512, 0, 640, 128), (-.040, -.040, .040, .040), 'oro_p', 'insignia'); P.zonas.append(ZE)
engrane(M, CI, EX, EY, EZ, 8, .0385, .0300, 0, .0070, cab, None, 'oro_viejo', atras='oro_viejo', uvf=lambda p: ZE.uv(((p - CI).dot(EX), 0, (p - CI).dot(EY))))
X, Z = ZE.puntos(); R = np.hypot(X, Z); C = lienzo(X, '#dfb253'); C = tinta(C, borde(X * .55 - Z + .004), '#c4913c', .75); C = tinta(C, borde(.0022 - np.abs(R - .0265)) * borde(Z - X * .4), '#f7e3a0', .8); C = tinta(C, borde(.0205 - R), '#7d5220'); C = tinta(C, borde(.0190 - R), '#3a2150'); C = tinta(C, elipse(X, Z, (.0015, .0030), .0140, .0120), '#4d2f66', .8); C = tinta(C, borde(.0085 - R), '#8a5426'); C = tinta(C, borde(.0072 - R), '#c98d48'); C = tinta(C, elipse(X, Z, (-.0020, .0024), .0030, .0024), '#f0c987'); P.pinta(ZE, C, vista=True)
# ================================================= engrane que flota detras y cuernos en C (tampoco tocan la cabeza)
M.pieza = 'halo'; M.linea = .62; EH = V((0, .909, .416)).normalized(); CH = V((0, .174, 1.540)); engrane(M, CH - EH * .012, (1, 0, 0), (0, -.416, .909), EH, 12, .198, .165, .138, .024, lambda p, i=0, j=0: {'halo': 1.0}, 'oro_halo', 'oro_halo', 'oro_halo', 'oro_halo')
M.pieza = 'cuernos'; M.linea = .55; CUE = [(.150, .029, 1.419), (.212, .085, 1.405), (.257, .150, 1.385), (.2715, .202, 1.351), (.258, .250, 1.315), (.212, .245, 1.290), (.158, .181, 1.280)]
for s, q in S2:
    wc = lambda p, i=0, j=0, q=q: {'cuerno' + q: 1.0}; L = [V((s * x, y, z)) for x, y, z in CUE]; an = []
    for i in range(1, 6): t = (L[i + 1] - L[i - 1]).normalized(); b = (V((0, 0, 1)) - t * t.z).normalized(); c = t.cross(b); r = (0, .0085, .0100, .0108, .0098, .0088)[i]; an.append([L[i] + b * r, L[i] + c * (r * 1.05), L[i] - b * r, L[i] - c * (r * 1.05)])
    ix = M.tubo(an, wc, 'rojo', tapa0=False, tapa1=False)
    for e, fila, l in ((L[0], ix[0], an[0]), (L[6], ix[-1], an[-1])):
        v = M.vert(e, wc(e)); m = sum(l, V((0, 0, 0))) / 4
        for j in range(4): M.cara([fila[j], fila[(j + 1) % 4], v], 'rojo', (l[j] + l[(j + 1) % 4]) / 2 - m)
M.linea = 1.0

# ================================================= abrigo: cuerpo, pintado por delante (vivos dorados, bordado y pliegues)
P.color('morado_claro', '#ab87c0', 'morado'); P.color('morado_oscuro', '#7d5796', 'morado'); P.color('pliegue_luz', '#a47fb9', 'morado'); P.color('pliegue_sombra', '#8b659f', 'morado')


def pliegues(f0, semilla, luz=.17, sombra=.20):
    """Aclara u oscurece unas cuantas facetas sueltas, como los planos pintados de la lamina."""
    g = np.random.default_rng(semilla)
    for k in range(f0, len(M.f)):
        if M.mat[k] == 'morado' and len(M.f[k]) == 3: x = g.random(); M.mat[k] = 'pliegue_luz' if x < luz else 'pliegue_sombra' if x < luz + sombra else 'morado'


AT = [-64, -42, -20, 0, 20, 42, 64, 90, 118, 150, 180, 210, 242, 270]; ZT = (.984, 1.034, 1.075, 1.118, 1.155, 1.190, 1.216, 1.238, 1.252)
TOR = [(.950, .1075, .0910, -.007), (.985, .1060, .0900, -.008), (1.020, .1040, .0900, -.008), (1.060, .1070, .0920, -.009), (1.100, .1140, .0955, -.010), (1.140, .1205, .0970, -.010), (1.180, .1250, .0900, -.002), (1.212, .1180, .0775, .0025), (1.236, .0850, .0585, .0035), (1.252, .0580, .0450, .0040)]
GT = [[V((x, y + yc, z)) for a in AT for x, y in (se(rad(a), rx, ry, 2.15),)] for z, (rx, ry, yc) in zip(ZT, pchip(TOR, ZT))]
M.pieza = 'abrigo'; ZP = P.zona('pecho', (512, 768, 768, 1024), [r[:7] for r in GT], False, 'morado_p'); f0 = len(M.f); M.tubo(GT, w_tronco, lambda i, j: None if j < 6 else 'morado', uvf=lambda p, i, j: ZP.uv(p, i, min(j, 6)), tapa0=False); M.facetar(f0, .05, 3)
X, Y, Z = ZP.puntos(); A = np.abs(X); C = lienzo(X, MORADO)
for t, c, a in (([(.020, 1.238), (.075, 1.214), (.108, 1.182), (.100, 1.140), (.058, 1.158), (.020, 1.186)], '#7a5196', .70), ([(-.001, 1.112), (.040, 1.118), (.074, 1.108), (.110, 1.120), (.110, 1.086), (.066, 1.080), (.030, 1.092), (-.001, 1.086)], '#573874', .70), ([(.078, 1.080), (.110, 1.095), (.110, 1.000), (.088, 1.012)], '#553672', .75), ([(.010, 1.060), (.040, 1.070), (.056, 1.034), (.030, 1.026)], '#7a5196', .55), ([(-.001, 1.040), (.110, 1.040), (.110, .96), (-.001, .96)], '#4c3065', .62)): C = tinta(C, poligono(A, Z, t), c, a)
C = tinta(C, poligono(X, Z, [(-.056, 1.226), (-.034, 1.232), (.018, 1.160), (.004, 1.150)]), '#4c3065', .55)      # sombra de la correa y del pelo
C = tinta(C, poligono(A, Z, [(-.001, 1.2335), (.028, 1.2210), (.058, 1.2060), (.086, 1.1900), (.125, 1.19), (.12, 1.27), (-.001, 1.27)]), '#432b57', .95); C = tinta(C, poligono(X, Z, [(-.030, 1.222), (.030, 1.222), (.046, 1.190), (.030, 1.166), (0, 1.156), (-.030, 1.166), (-.046, 1.190)]), '#50356a', .9)      # canesu mas oscuro, con su bordado
for l in ([(.012, 1.222), (.026, 1.206), (.030, 1.190), (.022, 1.178), (.010, 1.176)], [(.030, 1.212), (.046, 1.196), (.050, 1.180), (.040, 1.170), (.026, 1.170)], [(.012, 1.164), (.028, 1.158), (.044, 1.160)], [(.010, 1.198), (.018, 1.194), (.020, 1.186)]): C = tinta(C, trazo(A, Z, curva2(l), .0009), '#b18e72', .85)      # bordado
C = tinta(C, trazo(X, Z, [(0, 1.222), (0, 1.160)], .0016, .0010), '#2f1940'); C = tinta(C, trazo(X, Z, [(0, 1.222), (0, 1.162)], .0009, .0005), '#dcae58')
for z, a, b in ((1.206, .0052, .0085), (1.180, .0036, .0060)): C = tinta(C, poligono(X, Z, [(0, z + b), (a, z), (0, z - b), (-a, z)]), '#2f1940'); C = tinta(C, poligono(X, Z, [(0, z + b - .0018), (a - .0014, z), (0, z - b + .0018), (-a + .0014, z)]), '#e9c06a')


def vivo(C, A, Z, l, w=.0018, luz=(-.0006, .0004)):
    """Cordon dorado con su orilla oscura y su brillo."""
    C = tinta(C, trazo(A, Z, l, w * 1.75, w * 1.75), '#2a1537'); C = tinta(C, trazo(A, Z, l, w, w), '#d8973a'); return tinta(C, trazo(A, Z, [(x + luz[0], z + luz[1]) for x, z in l], w * .34, w * .34), '#fbe9b0')


C = vivo(C, A, Z, [(.0775, 1.200), (.0745, 1.150), (.0705, 1.100), (.0655, 1.060), (.0615, 1.020), (.0600, .970)]); C = vivo(C, A, Z, [(.0015, 1.2335), (.028, 1.2210), (.058, 1.2060), (.086, 1.1900)])
for x, z in ((.0510, 1.1800), (.0530, 1.1510), (.0535, 1.1050), (.0480, 1.0500)): C = tinta(C, elipse(A, Z, (x, z - .0004), .0108, .0108), '#2a1537')      # orilla de cada boton
P.pinta(ZP, C, vista=True)


def ejes(n, up=(0, 0, 1)): n = V(n).normalized(); ex = V(up).cross(n).normalized(); return ex, n.cross(ex), n


def en_t(x, z, d=0.0, atras=False):
    """Punto a d metros de la tela del cuerpo, a x metros del centro y altura z, y hacia donde mira ahi."""
    i = min(max(int(np.searchsorted(ZT, z)) - 1, 0), len(ZT) - 2); u = (z - ZT[i]) / (ZT[i + 1] - ZT[i]); r = [a.lerp(b, u) for a, b in zip(GT[i], GT[i + 1])]; C = (7, 8, 9, 10, 11, 12, 13) if atras else (13, 0, 1, 2, 3, 4, 5, 6, 7); xs = [r[c].x for c in C]; x = min(max(x, min(xs) + 1e-5), max(xs) - 1e-5)
    a, b = next((a, b) for a, b in zip(C, C[1:]) if min(r[a].x, r[b].x) <= x <= max(r[a].x, r[b].x)); k = (x - r[a].x) / (r[b].x - r[a].x); p = r[a].lerp(r[b], k); n = (r[b] - r[a]).cross(GT[i + 1][a].lerp(GT[i + 1][b], k) - GT[i][a].lerp(GT[i][b], k)).normalized(); n = n if n.dot(p - V((0, 0, z))) > 0 else -n
    return p + n * d, n


def hebilla(c, ex, ey, ez, a, b, r, w, mat='oro_viejo', seg=4, pua=True):
    """Hebilla de marco: a y b, medio ancho y medio alto."""
    c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); M.lazo([c + ex * (x * a) + ey * (y * b) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], ez, r, w, mat, seg=seg, rb=r * .9)
    if pua: M.manguera([c - ex * a + ez * r * .5, c + ex * a * .30 + ez * r * .8], [r * .55, r * .40], w, mat, seg=3)


M.pieza = 'botones'; M.linea = .40
for x, z in ((.0510, 1.1800), (.0530, 1.1510), (.0535, 1.1050), (.0480, 1.0500)):
    for s in (1, -1): p, n = en_t(s * x, z, .0004); tachuela(M, p, *ejes(n), .0086, w_tronco, 'oro_viejo', n=7, alto=.0042)
# ---- cuello alto abierto al frente, con filo dorado y dos estrellas bordadas
M.pieza = 'cuello_abrigo'; M.linea = .50; AC = [6, 26, 50, 82, 116, 150, 180, 210, 244, 278, 310, 334, 354]; GQ = []
for u in (0, 1): GQ.append([V((x, y + .006, 1.239 + u * (.058 - .015 * max(0, math.cos(rad(a))) ** 2))) for j, a in enumerate(AC) for x, y in (se(rad(a + (u * 9 if j == 0 else -u * 9 if j == 12 else 0)), .0560 - .0105 * u, .0590 - .0085 * u, 2.05),)])
ZQ = P.zona('cuello_abrigo', (640, 0, 1024, 64), GQ, False, 'morado_p'); M.lamina(GQ, .0040, lambda p, i, j: {'pecho': 1.0} if i == 0 else mez(('pecho', .55), ('cuello', .45)), (None, 'banda', 'oro_viejo'), signo=-1, uvf=ZQ.uv)
X, Y, Z = ZQ.puntos(); J, I = ZQ.J, ZQ.I; C = lienzo(X, '#3f294f'); C = tinta(C, borde(.45 - I), '#331f42', .7); C = tinta(C, borde(I - .86), '#2a1537'); C = tinta(C, borde(I - .895), '#d8973a'); C = tinta(C, borde(I - .955), '#fbe9b0', .8)
for j0, s in ((0, 1), (12, -1)):
    D = (J - j0) * s; C = tinta(C, borde(.40 - D), '#2a1537'); C = tinta(C, borde(.27 - D), '#d8973a')
    for a in range(4): t = a * math.pi / 2 + .785; dx, dy = math.cos(t), math.sin(t); C = tinta(C, trazo((D - 1.28) * .023, (I - .50) * .046, [(0, 0), (.0066 * dx, .0066 * dy)], .0026, .0003), '#e9c06a')
P.pinta(ZQ, C, vista=True); M.pieza = 'botones'; M.linea = .4; tachuela(M, Q3(0, .0560, 1.2385), (1, 0, 0), (0, .2, 1), (0, -1, .2), .0062, lambda *_: {'pecho': 1.0}, 'oro_viejo', n=6, alto=.0040)

# ================================================= correa del pecho y cinturones
M.pieza = 'correas'; M.linea = .55; L = [en_t(x, z, .0008) for x, z in ((-.0790, 1.2300), (-.0590, 1.2080), (-.0360, 1.1800), (-.0110, 1.1510), (.0180, 1.1130), (.0460, 1.0760), (.0680, 1.0460), (.0900, 1.0140))]; ZC2 = P.zona('cinto_caido', (512, 704, 1024, 736), [[V((0, 0, 0))] * 10] * 2, False, 'cinto_p'); correa(M, [p for p, _ in L], [n for _, n in L], .0118, .0034, w_tronco, lambda i, k: None if k == 0 else 'cinto', uvf=lambda i, b: ZC2.uv(None, 1 - b, 9 - i * 1.1))
p, n = en_t(.0055, 1.1290, .0050); t = (en_t(.0180, 1.1130)[0] - en_t(-.0110, 1.1510)[0]).normalized(); t = (t - n * t.dot(n)).normalized(); M.pieza = 'hebillas'; M.linea = .45; hebilla(p, t, n.cross(t), n, .0150, .0175, .0052, w_tronco)
NB_ = 18; w_ci = lambda *_: mez(('cadera', .45), ('torso', .55)); ab = [rad(360 * j / NB_) for j in range(NB_)]; cin = lambda a, z, e: (lambda q: V((q[0], q[1] - .008, z)))(se(a, .1068 + e, .0912 + e, 2.15)); ZC1 = P.zona('cinto', (512, 736, 1024, 768), [[cin(a, z, .005) for a in ab] for z in (.983, 1.019)], True, 'cinto_p')
M.pieza = 'cintos'; M.linea = .6; correa(M, [cin(a, 1.001, .0015) for a in ab], [V((math.sin(a) / .107, -math.cos(a) / .091, 0)) for a in ab], .0185, .0040, w_ci, lambda i, k: None if k == 0 else 'cinto', cierra=True, uvf=lambda i, b: ZC1.uv(None, 1 - b, i))


def piel_cinto(Z_, largo, alto, hoyos=(), trabas=()):
    """Pintura de un cinturon: orillas claras, costura, hoyos y trabillas doradas. largo y alto en metros; hoyos y trabas: a cuantos metros del principio."""
    Z_.puntos(); X, Z = Z_.J / Z_.C * largo, Z_.I * alto; C = lienzo(X, '#5f3c54'); C = tinta(C, borde(np.sin(X * 47) - .35), '#6d4760', .8); C = tinta(C, borde(.0030 - np.minimum(Z, alto - Z)), '#86607a'); C = tinta(C, borde(Z - alto * .5) * borde(np.sin(X * 31 + 1) - .1), '#6d4760', .5)
    for z in (.0062, alto - .0062): C = tinta(C, borde(.0004 - np.abs(Z - z)) * borde(np.sin(X * 1100)), '#3a2036', .8)
    for x in hoyos: C = tinta(C, elipse(X, Z, (x, alto / 2), .0026, .0026), '#24121f'); C = tinta(C, elipse(X, Z, (x + .0008, alto / 2 - .0016), .0012, .0009), '#b08aa0')
    for x in trabas:
        for w, c in ((.0052, '#24121f'), (.0038, '#cf8d34'), (.0010, '#fbdc9a')): C = tinta(C, borde(w - np.abs(X - x)), c)
    P.pinta(Z_, C, vista=True)


per = sum((cin(ab[(i + 1) % NB_], 1, .005) - cin(ab[i], 1, .005)).length for i in range(NB_)); piel_cinto(ZC1, per, .037, trabas=[x % per for x in (-.080, -.052, .060, .096)]); M.pieza = 'hebillas'; M.linea = .45; hebilla(cin(0, 1.0005, .0075), (1, 0, 0), (0, 0, 1), (0, -1, 0), .0250, .0215, .0062, w_ci)

# ================================================= hombreras: plato con cordon y flecos
ZR = P.zona('flecos', (512, 128, 640, 256), [[V((0, 0, 0))] * 18] * 2, True, 'oro_p'); ZR.puntos(); U, T_ = ZR.J, ZR.I; f_ = (U * 2) % 1; C = lienzo(U, '#bf8b38'); C = tinta(C, borde(.26 - np.abs(f_ - .42)), '#dcb056'); C = tinta(C, borde(.07 - np.abs(f_ - .34)) * borde(T_ - .12), '#f8e3a0', .9); C = tinta(C, borde(f_ - .76), '#94632a'); C = tinta(C, borde(.060 - np.minimum(f_, 1 - f_)), '#40230f'); C = tinta(C, borde(.030 - np.abs(T_ - .87)), '#4a2a14', .7); C = tinta(C, borde(.13 - T_) * borde(((f_ - .5) / .5) ** 2 + ((.13 - T_) / .13) ** 2 - .92), '#40230f'); P.pinta(ZR, C, vista=True)
HOM = V((.128, .014, 1.198)); ANG = 23; DIR_ = V((math.sin(rad(ANG)), 0, -math.cos(rad(ANG)))); TB, TA = .195, .190


def w_brazo(q, t):
    a = float(suave(-.045, .030, t)); b = float(suave(TB - .030, TB + .030, t)); c = float(suave(TB + TA - .012, TB + TA + .010, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - b)), ('antebrazo' + q, a * b * (1 - c)), ('mano' + q, a * b * c))


for s, q in S2:
    M.pieza = 'hombrera' + quita(q); M.linea = .70; ex, ez = V((s * math.cos(rad(9)), 0, -math.sin(rad(9)))), V((s * math.sin(rad(9)), 0, math.cos(rad(9)))); c = V((s * .1310, .016, 1.2445)); an = []
    for i, (h, r) in enumerate(((.0125, .0310), (.0070, .0440), (-.0010, .0465), (-.0050, .0445), (-.0600, .0620))): an.append([c + ex * (r * math.cos(a)) + V((0, 1, 0)) * (r * 1.03 * math.sin(a)) + ez * h for j in range(18) for a in (TAU * j / 18,)])
    wh = lambda p, i=0, j=0, q=q: mez(('hombro' + q, 1.0 if i < 3 else .62), ('brazo' + q, 0 if i < 3 else .38)); M.tubo(an, wh, lambda i, j: None if i == 3 else ('oro_viejo', 'oro', 'oro')[i], tapa1=False, uvf=lambda p, i, j: ZR.uv(p, 1 - (i - 3) if i >= 3 else 1, j))

# ================================================= cadenas: cuelgan del hombro; eslabones de frente y de canto
for s, q in S2:
    CK = curva([Q3(s * .0985, .050, 1.2300), Q3(s * .1070, .0795, 1.1850), Q3(s * .1085, .0870, 1.1300), Q3(s * .1080, .0880, 1.0750), Q3(s * .1075, .0880, 1.0330)], 60); wk = lambda p, i=0, j=0, q=q: {'cadena' + q: 1.0}; M.pieza = 'cadenas'; M.linea = .45; NK = 8
    for k in range(NK):
        x = 59 * (k + .35) / (NK - .3); i = min(int(x), 58); p = CK[i].lerp(CK[i + 1], x - i); t = (CK[min(i + 3, 59)] - CK[max(i - 2, 0)]).normalized(); o = V((s * .16, -1, .05)); o = (o - t * o.dot(t)).normalized(); l = t.cross(o)
        if k % 2: M.lazo([p + l * (.0104 * x_) + t * (.0182 * z_) for x_, z_ in ((-.70, -1), (.70, -1), (1, 0), (.70, 1), (-.70, 1), (-1, 0))], o, .0050, wk, 'oro_viejo', seg=3, giro=math.pi / 2)
        else:
            M.manguera([p - t * .0215, p + t * .0215], [(.0052, .0050)] * 2, wk, 'oro_viejo', seg=4, eje=tuple(o))

# ================================================= mangas, punos con filo dorado, brazalete y guantes
ZB_ = P.zona('brazalete', (640, 64, 896, 128), [[V((0, 0, 0))] * 8] * 2, True, 'rojo'); ZB_.puntos(); U, T_ = (ZB_.J - .5) * .0325, (ZB_.I - .5) * .059; C = lienzo(U, '#b43258'); C = tinta(C, borde(np.sin(U * 26 + 1.2) + T_ * 18 - .35), '#9c2749', .85); C = tinta(C, borde(np.sin(U * 31 + 4) - T_ * 20 - .7), '#cb4d70', .8)
for z in (.0238, -.0238): C = tinta(C, borde(.0009 - np.abs(T_ - z)), '#6a1a33'); C = tinta(C, borde(.0007 - np.abs(T_ - z * .93)), '#d96a88', .9)
P.pinta(ZB_, C, vista=True); MANOS = {}
for s, q in S2:
    S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); up = V((-s * DIR_.z, 0, s * s * DIR_.x)); fr = V((0, -1, 0)); en = lambda t, x=0.0, y=0.0, S=S, d=d, up=up: S + d * t + up * x + fr * y; tt = lambda p, S=S, d=d: (V(p) - S).dot(d); wb = lambda p, i=0, j=0, q=q, tt=tt: w_brazo(q, tt(p)); r2 = np.random.default_rng(5); k_ = lambda a: float(r2.uniform(-a, a)); NM = 8
    M.pieza = 'manga' + quita(q); M.linea = .85; f0 = len(M.f); MG = [(-.030, .0365), (.014, .0420), (.056, .0402), (.100, .0372), (.146, .0360), (.186, .0385), (.206, .0352), (.244, .0372), (.290, .0366), (.3205, .0376), (.3195, .0436), (.3345, .0446), (.3850, .0474), (.3780, .0370)]; co = lambda t: -.0035 * math.exp(-((t - .192) / .05) ** 2)
    an = [[en(t + k_(.003) * (0 < i < 8), r * math.cos(TAU * j / NM) * (1 + k_(.035) * (0 < i < 8)), co(t) + r * 1.02 * math.sin(TAU * j / NM) * (1 + k_(.035) * (0 < i < 8))) for j in range(NM)] for i, (t, r) in enumerate(MG)]; M.tubo(an, wb, lambda i, j: 'oro' if i == 10 else 'banda' if i == 12 else 'morado', tapa0=False, tapa1=False); M.facetar(f0, .05, 11, .7); pliegues(f0, 3)
    M.pieza = 'botones'; M.linea = .4; n = (up * .62 - fr * .78).normalized(); tachuela(M, en(.3600, .62 * .0455, -.78 * .0455), *ejes(n, -d), .0084, wb, 'oro_viejo', n=7, alto=.0040, fondo=True)
    if s > 0: M.pieza = 'brazalete'; M.linea = .7; M.tubo([[en(t, r * math.cos(TAU * j / NM), r * 1.02 * math.sin(TAU * j / NM)) for j in range(NM)] for t, r in ((.0935, .0372), (.0930, .0428), (.1525, .0418), (.1520, .0360))], wb, lambda i, j: None if i == 1 else 'rojo', uvf=lambda p, i, j: ZB_.uv(p, 1 - min(max(i - 1, 0), 1), j), tapa0=False, tapa1=False)
    if s > 0:      # herramientas cruzadas, doradas
        M.pieza = 'emblema'; M.linea = .35; o_ = (up * math.cos(rad(22.5)) + fr * math.sin(rad(22.5))).normalized(); lz = o_.cross(d).normalized(); ce = en(.1230) + o_ * (.0423 * math.cos(rad(22.5)) + .0012)
        for k in (1, -1):
            a_ = (d * .80 + lz * (k * .60)).normalized(); b_ = o_.cross(a_)
            for x0, x1, w0, w1 in ((-.0110, .0110, .0031, .0031), (.0110, .0205, .0031, .0082), (-.0110, -.0205, .0031, .0082)): ix = [M.vert(ce + o_ * (.0006 * (k + 1)) + a_ * x + b_ * y, wb(ce)) for x, y in ((x0, -w0), (x1, -w1), (x1, w1), (x0, w0))]; M.cara(ix, 'oro_viejo', o_)
    M.pieza = 'mano' + quita(q); M.linea = .50; M.liso = True; mano(M, q, lambda t, x, y, en=en: en(TB + TA + t - .010, x, y), d, up, fr, .84, 'guante', wb, HU=MANOS); M.liso = False
M.linea = 1.0

# ================================================= faldon del abrigo: dos hojas largas, abiertas al frente y con corte atras
FILAS = [(1.000, ((67, 79), (98, 37), (101, -6), (72, -58), (0, -79))), (.960, ((84, 86), (114, 40), (121, -13), (87, -75), (0, -93))), (.900, ((106, 80), (143, 26), (152, -30), (108, -92), (0, -107))), (.795, ((149, 43), (192, 4), (212, -50), (147, -144), (0, -162))), (.669, ((185, 22), (244, -20), (282, -85), (190, -195), (0, -213))), (.548, ((229, 3), (290, -46), (335, -116), (216, -240), (20, -256))), ((.370, .396, .420, .452, .446), ((281, -22), (330, -75), (365, -140), (235, -275), (37, -290)))]
UA = (0, .06, .24, .47, .70, .86, 1); GFD = {}; borde_z = lambda u: float(np.interp(u, [0, .25, .5, .75, 1], FILAS[-1][0]))


def w_fd(q):
    def w(p, i, j):
        u = UA[j]; a = (max(0, 1 - 2 * u), 1 - abs(2 * u - 1), max(0, 2 * u - 1)); t = (.945 - p[2]) / (.945 - borde_z(u)) * 2; up = float(suave(-.25, .35, t)); g = float(suave(.55, 1.45, t)); return mez(('cadera', 1 - up), *[('abrigo%d_%d%s' % (k + 1, m, q), up * x * y) for k, x in enumerate(a) for m, y in ((1, 1 - g), (2, g))])
    return w


for s, q in S2:
    G = []; r2 = np.random.default_rng(21); k_ = lambda a: float(r2.uniform(-a, a))
    for i, (z, l) in enumerate(FILAS):
        zz = z if isinstance(z, tuple) else (z,) * 5; c = curva([V((s * x / 1000, -f / 1000, h)) for (x, f), h in zip(l, zz)], 101); r = [c[round(100 * u)] for u in UA]; r[1] = c[0] + (c[8] - c[0]).normalized() * (.0085 + .0016 * max(i - 1, 0))
        for j in range(2, 6): e = V((r[j].x, r[j].y - .01, 0)).normalized(); r[j] = r[j] + e * (k_(.0085) if 2 < i < 6 else 0) + V((0, 0, k_(.012) if 2 < i < 6 else 0))
        G.append(r)
    GFD[q] = G; M.pieza = 'faldon' + quita(q); M.linea = .95; f0 = len(M.f); FD = M.lamina(G, .0060, w_fd(q), (lambda i, j: 'morado_claro' if j == 0 else 'morado', 'forro', 'morado'), signo=s, facetas=(.03, 8, .5)); pliegues(f0, 12)
    for cap in FD:
        for v in cap[0]: M.li[v] = 0      # nace debajo del cinturon: ahi no lleva linea


def en_fd(q, u, z, d=0.0):
    """Punto sobre el faldon (u: del filo de delante, 0, al de atras, 1) a la altura z, y hacia donde mira."""
    def pt(u_, z_):
        j = min(max(int(np.searchsorted(UA, u_, 'right')) - 1, 0), len(UA) - 2); k = (u_ - UA[j]) / (UA[j + 1] - UA[j]); L = [r[j].lerp(r[j + 1], k) for r in GFD[q]]; i = next((i for i in range(len(L) - 1) if L[i + 1].z <= z_ <= L[i].z), 0); return L[i].lerp(L[i + 1], (L[i].z - z_) / (L[i].z - L[i + 1].z))
    p = pt(u, z); n = (pt(min(u + .04, 1), z) - pt(max(u - .04, 0), z)).cross(pt(u, z + .012) - pt(u, z - .012)).normalized(); n = n if n.dot(V((p.x, p.y, 0))) > 0 else -n; return p + n * d, n


for s, q in S2:
    M.pieza = 'botones'; M.linea = .4
    for u, z in ((.115, .940), (.095, .800)): p, n = en_fd(q, u, z, .0030); e = w_fd(q)(p, 0, 1); tachuela(M, p, *ejes(n), .0092, lambda *_, e=e: e, 'oro_viejo', n=7, alto=.0045, fondo=True)
    M.pieza = 'carteras'; M.linea = .5; UC = (.140, .160, .230, .300, .320); GC_ = [[en_fd(q, u + .012 * k, z - h * k, .0062)[0] for u, h in zip(UC, (.030, .031, .040, .031, .030))] for k, z in ((0, .866), (1, .866))]; M.lamina(GC_, .0040, lambda p, i, j, q=q: w_fd(q)(p, 0, 2), (lambda i, j: 'morado_claro' if j in (0, 3) else 'morado', 'morado', 'morado_claro'), signo=s)
M.linea = 1.0

# ================================================= segundo cinturon, caido de lado, con una estrella que cuelga
C2 = [Q3(*a) for a in ((-.0840, .0708, .9640), (-.0680, .0900, .9585), (-.0460, .1070, .9510), (-.0040, .1170, .9395), (.0380, .1160, .9275), (.0800, .1020, .9160), (.1190, .0700, .9050), (.1500, .0235, .8950), (.1620, -.0200, .8870), (.1550, -.0680, .8800), (.1160, -.1060, .8720))]; w_c2 = lambda p, i=0, j=0: mez(('cadera', .72 if p[0] < .10 else .5), ('abrigo1_1.L', .28 if p[0] < .10 else .2), ('abrigo2_1.L', 0 if p[0] < .10 else .3))
fu2 = [V((p.x / .15 ** 2, (p.y - .01) / .12 ** 2, .6)) for p in C2]; lg = sum((b - a).length for a, b in zip(C2, C2[1:])); S2_ = [9 * sum((b - a).length for a, b in zip(C2[:i], C2[1:i + 1])) / lg for i in range(len(C2))]; M.pieza = 'cintos'; M.linea = .6; v0 = len(M.v); correa(M, C2, fu2, .0168, .0036, w_c2, lambda i, k: None if k == 0 else 'cinto', uvf=lambda i, b: ZC2.uv(None, 1 - b, S2_[i])); M.v[v0:v0 + 3] = [(x - (.0055 if z < C2[0].z else .0075) * (C2[0].z - z) / .0168, y + max(0, .0025 * (C2[0].z - z) / .0168), z) for x, y, z in M.v[v0:v0 + 3]]; M.li[v0:v0 + 3] = [0, 0, 0]; piel_cinto(ZC2, lg, .0336, hoyos=(.040, .062, .165), trabas=()); p = C2[4] + V((0, -.0055, .001)); t = (C2[5] - C2[3]).normalized(); n = fu2[4].normalized(); n = (n - t * n.dot(t)).normalized()
M.pieza = 'hebillas'; M.linea = .45; hebilla(p, t, n.cross(t), n, .0250, .0215, .0060, w_c2)
for k in (6, 7): a, b = C2[k], C2[k + 1]; p = a.lerp(b, .35 if k == 6 else .55); t = (b - a).normalized(); n = fu2[k].normalized(); n = (n - t * n.dot(t)).normalized(); M.placa([(-.0052, -.0195), (.0052, -.0195), (.0052, .0195), (-.0052, .0195)], p + n * .0034, t, n.cross(t), n, .0040, w_c2, 'cinto', bisel=0, atras=False)
we = lambda *_: {'estrella': 1.0}; M.pieza = 'estrella'; M.linea = .55; CE = Q3(.0640, .1300, .8540); M.manguera([Q3(.0625, .1140, .9060), Q3(.0635, .1270, .8740)], [.0022, .0022], we, 'oro_viejo', seg=4); estrella(M, CE, (1, 0, 0), (0, .04, 1), (.0, -1, .04), 5, .0215, .0098, .0055, we, 'oro_viejo', fondo=True); M.linea = 1.0

# ================================================= tirantes de la mochila: por encima del hombro y bajo el brazo
w_ti = lambda p, i=0, j=0: (lambda w: mez(*[(k, x * .8) for k, x in w.items()], ('hombro.L' if p[0] > 0 else 'hombro.R', .2 * float(suave(1.10, 1.20, p[2])))))(w_tronco(p))
for s, q in S2:
    M.pieza = 'tirantes'; M.linea = .55; T1 = [V((s * .078, .100, 1.128)), V((s * .084, .082, 1.196)), V((s * .0880, .046, 1.2335)), V((s * .0905, .002, 1.2400)), V((s * .0935, -.046, 1.2180))] + [en_t(s * x, z, .003)[0] for x, z in ((.0985, 1.1700), (.1040, 1.1200), (.1120, 1.0700))] + [V((s * .1220, .012, 1.0350)), V((s * .1180, .062, 1.0100)), V((s * .1020, .104, .9850))]
    correa(M, T1, lambda p: V((p.x * 1.6, p.y - .01, max(0, p.z - 1.17) * 5)), .0125, .0036, w_ti, 'mochila')
M.linea = 1.0
# ================================================= falda tableada: por delante, tablas con el fondo rojo; por detras, lisa (la tapa el abrigo)
FAL = [(.986, .1080, .0925, -.008), (.930, .1195, .1055, -.007), (.860, .1335, .1205, -.005), (.780, .1520, .1405, -.003), (.695, .1720, .1610, -.002)][::-1]


def fal(z, a, ex=0.0): rx, ry, yc = pchip(FAL, z)[0]; x, y = se(rad(a), rx + ex, ry + ex, 2.05); return V((x, y + yc, z))


def w_fal(p, i=0, j=0):
    a = math.degrees(math.atan2(p[0], -(p[1] - .005))) % 360 / 45; k = int(a) % 8; f = float(suave(0, 1, a - int(a))); t = float(suave(.955, .865, p[2])); return mez(('cadera', 1 - t), ('falda%d' % (k + 1), t * (1 - f)), ('falda%d' % ((k + 1) % 8 + 1), t * f))


TAB = []      # columnas: (angulo en el talle, angulo en el borde, hundida)
for k in range(-3, 4): c = 22.5 * k; TAB += [(c - 10.95, c - 8.9, 0), (c + 10.95, c + 8.9, 0), (c + 11.25, c + 11.25, 1)]
TAB += [(a, a, 0) for a in (106, 135, 164, 196, 225, 254)] + [(-78.75, -78.75, 1)]; ZF = (.984, .860, .695); u_f = lambda z: (.984 - z) / (.984 - .695); an_f = lambda c, z: c[0] + (c[1] - c[0]) * u_f(z)
M.pieza = 'falda'; M.linea = .75; ZFA = Plana(P.T, (512, 512, 896, 704), (-86, .690, 86, .989), 'falda', 'falda'); P.zonas.append(ZFA); GFA = [[fal(z, an_f(c, z), -c[2] * .014 * u_f(z)) + V((0, 0, .006 * c[2] * (z < .7))) for c in TAB] for z in ZF]; GFA.append([p + V((-p.x * .07, -p.y * .07, .005)) for p in GFA[-1]]); NT_ = 21
IFA = M.tubo(GFA, w_fal, lambda i, j: 'forro' if i == 2 else None if j < NT_ - 1 or j == len(TAB) - 1 else 'falda', uvf=lambda p, i, j: ZFA.uv((an_f(TAB[j % len(TAB)], ZF[min(i, 2)]), 0, ZF[min(i, 2)])), tapa0=False, tapa1=False)
for v in IFA[0]: M.li[v] = 0      # la linea de los pliegues crece desde el cinturon; si no, asoma por encima de el
AN, Z = ZFA.puntos(); T_ = np.clip(u_f(Z), 0, 1); k_ = np.round(AN / 22.5); D = AN - k_ * 22.5; H = 10.95 - 2.05 * T_; C = lienzo(AN, '#4b364b'); rf = np.random.default_rng(4)      # D: grados desde el centro de la tabla; H: hasta donde llega
for k in range(-4, 5):
    m = (k_ == k); a, b = rf.uniform(.2, .8), rf.uniform(-.5, .5); C = tinta(C, borde(D * .003 + (Z - .86) * a * .3 - .004 * b) * m, '#574256', .75); C = tinta(C, borde(-D * .003 - .012 + (Z - .80) * .12 * b) * m, '#3c2a42', .7)
    if k in (-1, 1, 0): C = tinta(C, poligono(D * .003, Z, [(-.022, .900), (.020, .900), (.004 + .01 * b, .800)]) * m, '#5e485a', .6)
C = tinta(C, np.clip((Z - .90) / .06, 0, 1), '#38283c', .75); fr_ = borde((.0072 - np.abs(Z - .7300))); C = tinta(C, fr_, '#b8adbb'); C = tinta(C, fr_ * borde(D * .003 - .010), '#96899c', .8)
for z in (.7378, .7222): C = tinta(C, borde(.0008 - np.abs(Z - z)), '#2b1c30')
C = tinta(C, borde((np.abs(D) - H) * .003), '#8f2643'); C = tinta(C, borde((np.abs(D) - H) * .003) * np.clip((Z - .76) / .16, 0, 1), '#571730', .9); C = tinta(C, borde((np.abs(D) - 11.05) * .003 + .0002) * borde(.93 - Z), '#4a1228', .7); C = tinta(C, borde(.0008 - np.abs(np.abs(D) - H) * .003), '#20122a'); P.pinta(ZFA, C, vista=True)

# ================================================= short oscuro, cerrado, y piernas
CAD, ROD, TOB = V((.082, -.002, .800)), V((.110, .018, .455)), V((.146, .046, .090)); NL = 9


def eje_p(z): return CAD.lerp(ROD, (CAD.z - z) / (CAD.z - ROD.z)) if z > ROD.z else ROD.lerp(TOB, (ROD.z - z) / (ROD.z - TOB.z))


def w_pierna(p, i=0, j=0):
    q = '.L' if p[0] > 0 else '.R'; m = float(suave(.830, .740, p[2])); k = float(suave(.495, .415, p[2])); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))


M.pieza = 'short'; M.linea = .6; M.tubo([[V((rx * math.sin(TAU * j / 10), -ry * math.cos(TAU * j / 10) + .002, z)) for j in range(10)] for z, rx, ry in ((.955, .100, .086), (.850, .118, .098), (.765, .118, .086), (.738, .060, .060))], lambda p, i=0, j=0: {'cadera': 1.0}, 'forro', tapa0=False)
ani = lambda l, s, g=0.0: [[V((s * (c.x + (rx + g) * math.sin(TAU * j / NL)), c.y - (ry + g) * math.cos(TAU * j / NL), z)) for j in range(NL)] for z, rx, ry in l for c in (eje_p(z),)]
SHO = [(.800, .0640, .0720), (.740, .0665, .0720), (.6900, .0668, .0705), (.6920, .0610, .0640)]; PIEL_ = [(.7000, .0632, .0668), (.6050, .0592, .0625), (.5250, .0515, .0555), (.4720, .0452, .0505), (.4380, .0428, .0480), (.4140, .0424, .0470)]; MED = [(.4185, .0438, .0486), (.3700, .0446, .0502), (.3200, .0432, .0488), (.2680, .0398, .0440)]
ZPI = P.zona('pierna', (896, 512, 1024, 704), ani(PIEL_, 1), True, 'piel'); aes = lambda i, j: (i, j)
for s, q in S2:
    M.pieza = 'short'; M.linea = .7; M.tubo(ani(SHO, s), w_pierna, 'forro', tapa0=False, tapa1=False); M.pieza = 'piernas'; M.liso = True; M.linea = .8; M.tubo(ani(PIEL_, s), w_pierna, None, uvf=ZPI.uv, tapa0=False, tapa1=False); M.pieza = 'medias'; M.tubo(ani(MED, s), w_pierna, 'media', tapa0=False, tapa1=False); M.liso = False
tobillos(M, eje_p, MED[-1], (ROD.lerp(TOB, .85).z - .004, .0300, .0330), (.085, .150), 'media', NL)      # la media sigue por dentro de la bota: asi la falda tapa la pierna entera con cualquier zapato
X, Y, Z = ZPI.puntos(); G_ = np.interp(ZPI.J, range(NL + 1), [0, 40, 80, 120, 160, 200, 240, 280, 320, 360]); G_ = np.where(G_ > 180, G_ - 360, G_); l_ = np.radians(G_) * .050; C = lienzo(X, '#f3dccf')      # l_: metros hacia fuera, desde el frente
C = tinta(C, borde(Z - .6660 - .0060 * np.cos(l_ * 40)), '#dba79b', .95); C = tinta(C, poligono(l_, Z, [(-.034, .462), (-.020, .449), (.002, .4445), (.022, .450), (.032, .466), (.026, .448), (.012, .428), (.0, .4205), (-.012, .427), (-.026, .446)]), '#dba79b', .9)      # sombra bajo la falda y bajo la rodilla
for t in ([(-.030, .470), (-.024, .456), (-.017, .447)], [(.028, .474), (.023, .458), (.015, .448)]): C = tinta(C, trazo(l_, Z, t, .0024), '#bd857b', .85)
C = tinta(C, np.clip((.4260 - Z) / .010, 0, 1), '#d39c90', .8); P.pinta(ZPI, C, vista=True)
# ---- correas del muslo: equipo de soldado, con estrella y punta dorada
for s, q in S2:
    wt = lambda *_, q=q: {'muslo' + q: 1.0}; M.pieza = 'correas_muslo'; M.linea = .5; c = eje_p(.6400); arc = [rad(360 * j / NL) for j in range(NL)]; rxt, ryt = .0612, .0645
    correa(M, [V((s * (c.x + rxt * math.sin(a)), c.y - ryt * math.cos(a), .6410 - .0050 * math.cos(a))) for a in arc], [V((s * math.sin(a), -math.cos(a), 0)) for a in arc], .0165, .0036, wt, 'visera', cierra=True)
    fp = lambda a, z, d: (lambda e, r: V((s * (e.x + (r[0] + d) * math.sin(rad(a))), e.y - (r[1] + d) * math.cos(rad(a)), z)))(eje_p(z), pchip([(r[0], r[1], r[2]) for r in PIEL_[::-1]], min(z, .700))[0]); T1 = [fp(8, z, d) for z, d in ((.7180, .010), (.6700, .0075), (.6250, .0065), (.5760, .0030))]; correa(M, T1, V((s * .14, -1, 0)), .0082, .0030, lambda p, i, k: mez(('cadera', .35), ('muslo' + q, .65)) if i == 0 else {'muslo' + q: 1.0}, 'visera')
    M.pieza = 'adornos_muslo'; M.linea = .45; n = V((s * .14, -1, .02)).normalized(); ex, ey, ez = ejes(n); estrella(M, fp(8, .6370, .0110), ex, ey, ez, 6, .0175, .0088, .0045, wt, 'oro_viejo', giro=.1, largos=(1.0, .8, .95, 1.1, .85, .9), fondo=True); tachuela(M, fp(8, .5690, .0050), ex, ey, ez, .0115, wt, 'oro_viejo', n=4, alto=.0042, pico=1.25, fondo=True)
M.linea = 1.0
# ================================================= botas: cana con lengueta, tres correas con hebilla, suela gruesa con filo dorado
YAW = 15; suela_f = lambda f: float(np.interp(f, [-.060, -.012, .035, .080, .170], [.0420, .0370, .0290, .0230, .0225])); PF = [(-.0490, .0250, .076), (-.0420, .0370, .108), (-.0180, .0425, .136), (.0150, .0440, .143), (.0430, .0450, .128), (.0690, .0465, .106), (.0920, .0490, .088), (.0950, .0505, .0895), (.1200, .0505, .0790), (.1390, .0435, .0670), (.1480, .0300, .0500)]
ZB = None
for s, q in S2:
    yaw = rad(YAW * s); fd_ = V((math.sin(yaw), -math.cos(yaw), 0)); la = V((math.cos(yaw), math.sin(yaw), 0)); O = V((s * TOB.x, TOB.y, 0)); en = lambda f, l, z, O=O, fd_=fd_, la=la: O + fd_ * f + la * l + V((0, 0, z)); M.pieza = 'bota' + quita(q); M.linea = .9
    wp = lambda p, i=0, j=0, q=q, O=O, fd_=fd_: (lambda k, t: mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k)))(float(suave(.085, .150, p[2])), float(suave(.052, .104, (V(p) - O).dot(fd_)))); an = []
    for f, w, h in PF: b = suela_f(f); k = h - b; an.append([en(f, l, z) for l, z in ((-w * .95, b), (-w, b + k * .45), (-w * .82, b + k * .82), (-w * .34, h), (w * .34, h), (w * .82, b + k * .82), (w, b + k * .45), (w * .95, b))])
    f0 = len(M.f); M.tubo(an, wp, 'bota'); ax = lambda z, s=s, O=O: V((s * eje_p(z).x, eje_p(z).y + .0025, 0)) - O      # la cana sigue a la pierna
    CAN = [(.110, .0455, .0520), (.150, .0440, .0480), (.200, .0455, .0490), (.262, .0480, .0505), (.2960, .0500, .0520)]; NC = 10; gc = [[ax(z) + en(ry * math.cos(a) + .008 * float(suave(.160, .105, z)) * max(0, math.cos(a)), rx * math.sin(a), z + (.004 * abs(math.sin(a)) if z > .29 else 0)) for j in range(NC) for a in (TAU * j / NC - math.pi,)] for z, rx, ry in CAN]
    if ZB is None: ZB = P.zona('cana', (384, 256, 576, 512), gc, True, 'bota')
    M.tubo(gc + [[p.lerp(sum(gc[-1], V((0, 0, 0))) / NC, .12) - V((0, 0, .010)) for p in gc[-1]]], wp, lambda i, j: None if i < 4 else 'banda', uvf=(lambda p, i, j: ZB.uv(p, min(i, 4), j if s > 0 else NC - j)), tapa0=False, tapa1=False); M.facetar(f0, .06, 41, .8)
    M.pieza = 'suela' + quita(q); M.linea = .9; fs = [-.0555, -.0470, -.0190, -.0060, .0120, .0380, .0690, .0960, .1240, .1435, .1550]; w = [.0220, .0390, .0460, .0465, .0465, .0480, .0505, .0545, .0545, .0465, .0300]; ct = [(f, x) for f, x in zip(fs, w)] + [(f, -x) for f, x in list(zip(fs, w))[::-1]]; arco = lambda f: .0140 if -.012 < f < .030 else 0
    M.tubo([[en(f, l * .97, arco(f)) for f, l in ct], [en(f * 1.004, l * 1.01, suela_f(f) - .0050) for f, l in ct], [en(f * 1.008, l * 1.025, suela_f(f) - .0010) for f, l in ct], [en(f * .97, l * .95, suela_f(f) + .0030) for f, l in ct]], wp, lambda i, j: 'oro_viejo' if i == 1 else 'bota' if i == 0 else 'oro_viejo', tapa1=False)
    wl = lambda p, i=0, j=0, q=q: {'pierna' + q: 1.0}; cz = lambda z, e=0.0: [ax(z) + en((ry + e) * math.cos(a), (rx + e) * math.sin(a), z) for rx, ry in (pchip([(r[0], r[1], r[2]) for r in CAN], z)[0],) for j in range(NC) for a in (TAU * j / NC,)]
    for z, w_ in ((.2340, .0165), (.1680, .0150)):
        M.pieza = 'correas_bota'; M.linea = .55; pc = cz(z, .0006); cen = sum(pc, V((0, 0, 0))) / NC; correa(M, pc, [(p - cen).normalized() for p in pc], w_, .0040, wl, 'bota', cierra=True); M.pieza = 'hebillas'; M.linea = .4; o = (la * s + fd_ * .20).normalized(); rx, ry = pchip([(r[0], r[1], r[2]) for r in CAN], z)[0]; hebilla(cen + o * (rx + .0062), V((0, 0, 1)).cross(o), (0, 0, 1), o, .0150, .0190, .0048, wl, seg=3)
    M.pieza = 'correas_bota'; M.linea = .55; pi_ = [en(f, s * l, z) for f, l, z in ((.0240, .0490, .0560), (.0370, .0475, .0900), (.0500, .0330, .1190), (.0580, .0, .1265), (.0560, -.0330, .1170), (.0480, -.0475, .0880), (.0400, -.0490, .0560))]; wz = lambda p, i=0, j=0, q=q: {'pie' + q: 1.0}; correa(M, pi_, [la * (s * a) + V((0, 0, b)) + fd_ * c for a, b, c in ((1, .25, 0), (.9, .5, .1), (.5, .9, .3), (0, 1, .5), (-.5, .9, .3), (-.95, .4, .1), (-1, .2, 0))], .0125, .0040, wz, 'bota')
    M.pieza = 'hebillas'; M.linea = .4; o = (la * (s * .80) + V((0, 0, .55)) + fd_ * .15).normalized(); t = (pi_[2] - pi_[0]).normalized(); t = (t - o * t.dot(o)).normalized(); hebilla(pi_[1] + o * .0070, t, o.cross(t), o, .0165, .0165, .0048, wz, seg=3)
# pintura de la cana: lengueta con costuras al frente (columna 5), costura de atras y brillo
X, Y, Z = ZB.puntos(); l_ = (ZB.J - 5) * .0300; C = lienzo(X, '#5a4660'); al = np.abs(l_); C = tinta(C, borde(np.sin(ZB.J * 1.9 + .6) - .30), '#6d5974', .7); C = tinta(C, borde(.0185 - al), '#4c3952'); C = tinta(C, borde(.0060 - np.abs(l_ + .004)) * borde(Z - .12), '#5e4a65', .8)
C = tinta(C, borde(.0011 - np.abs(al - .0190)), '#25182b'); C = tinta(C, borde(.0011 - np.abs(al - .0212)), '#9d8ba3', .9); C = tinta(C, borde(.0010 - np.abs(al - .1490)), '#25182b'); C = tinta(C, borde(Z - .2900), '#8b7892', .9); C = tinta(C, borde(.120 - Z), '#4c3952', .6)
for z in (.2150, .1500): C = tinta(C, borde(.0030 - np.abs(Z - z)), '#33243a', .8)      # sombra de cada correa
P.pinta(ZB, C, vista=True); M.linea = 1.0
# ================================================= mochila: la cara de atras va pintada (correas, costuras y engrane); la tapa, el bolsillo y las hebillas tienen bulto
wm = lambda *_: {'mochila': 1.0}; ZMO = Plana(P.T, (768, 768, 1024, 1024), (-.128, .838, .128, 1.130), 'mochila', 'mochila'); P.zonas.append(ZMO); um_ = lambda p, i=0, j=0: ZMO.uv((p[0], 0, p[2])); CM = [(-.100, .842), (-.1165, .858), (-.1165, 1.104), (-.100, 1.1215), (.100, 1.1215), (.1165, 1.104), (.1165, .858), (.100, .842)]
M.pieza = 'mochila'; M.linea = .9; M.tubo([[V((x * k, y, .982 + (z - .982) * k)) for x, z in CM] for y, k in ((.100, .97), (.110, 1.0), (.1950, 1.0), (.2030, .955))], wm, lambda i, j: None if i == 2 else 'mochila', tapa0=False, uvf=um_)
M.pieza = 'mochila_tapa'; GTA = [[V((x * w, y, z + (c if j in (0, 3) else 0))) for j, x in enumerate((-.1225, -.1040, .1040, .1225))] for y, z, w, c in ((.114, 1.1220, .985, -.005), (.1930, 1.1290, 1, -.005), (.2105, 1.1160, 1, -.004), (.2150, 1.0140, 1, 0), (.2135, 1.0000, .985, .0085))]; M.lamina(GTA, .0070, wm, (lambda i, j: None, 'mochila', 'mochila'), signo=-1, uvf=um_)
M.pieza = 'mochila_bolsas'; M.linea = .75; M.tubo([[V((x * k, y, .9120 + z * k)) for x, z in ((-.050, .047), (-.050, -.038), (-.041, -.048), (.041, -.048), (.050, -.038), (.050, .047))] for y, k in ((.200, 1.0), (.2160, 1.0), (.2210, .92))], wm, lambda i, j: None, tapa0=False, uvf=um_)
for s in (1, -1):
    M.caja((s * .1270, .1560, .9240), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.0350, .0530, .0135), wm, 'mochila', bisel=.12); M.caja((s * .1380, .1560, .9560), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.0360, .0190, .0052), wm, 'cinto', bisel=.12)
M.pieza = 'mochila_correas'; M.linea = .7; M.manguera([V((x, .152, z)) for x, z in ((-.0520, 1.1200), (-.0480, 1.1430), (-.0310, 1.1540), (.0310, 1.1540), (.0480, 1.1430), (.0520, 1.1200))], [(.0085, .0058)] * 6, wm, 'mochila', seg=4, eje=(0, 1, 0), fase=.785)
M.pieza = 'mochila_oro'; M.linea = .45; BK = (0, 1, 0)
for s in (1, -1):
    for z, y in ((1.0020, .2195), (.9260, .2085)): hebilla((s * .0780, y, z), (1, 0, 0), (0, 0, 1), BK, .0125, .0140, .0044, wm, seg=3, pua=False)
    tachuela(M, (s * .1432, .1560, .9400), (0, 1, 0), (0, 0, 1), (s, 0, 0), .0085, wm, 'oro_viejo', n=6, alto=.0040, pico=1.3, fondo=True)
tachuela(M, (0, .2225, .9170), (1, 0, 0), (0, 0, 1), BK, .0100, wm, 'oro_viejo', n=6, alto=.0050, pico=1.35, fondo=True)
X, Z = ZMO.puntos(); A = np.abs(X); C = lienzo(X, '#5f4460'); C = tinta(C, borde(1.0 + .006 - Z) * borde(Z - .9780), '#3a263f', .85); C = tinta(C, borde(Z - 1.0000), '#6d4a66'); C = tinta(C, poligono(X, Z, [(-.06, 1.13), (.02, 1.13), (-.02, 1.0), (-.10, 1.0)]), '#77526f', .7); C = tinta(C, poligono(X, Z, [(.06, .98), (.12, .98), (.10, .84), (.03, .84)]), '#543b56', .8); C = tinta(C, borde(.8580 - Z), '#4a324d', .8)
for a, b, w, c in (((.1110, 1.120), (.1110, 1.0100), .0011, '#3a263f'), ((-.001, 1.0085), (.1060, 1.0085), .0011, '#3a263f'), ((-.001, 1.0062), (.1060, 1.0062), .0008, '#9a7492'), ((.1065, .985), (.1065, .860), .0011, '#38243d')): C = tinta(C, trazo(A, Z, [a, b], w, w), c)
D = np.abs(A - .0780); C = tinta(C, borde(.0118 - D), '#33203a'); C = tinta(C, borde(.0104 - D), '#6a4865'); C = tinta(C, borde(.0104 - D) * borde(Z - 1.000), '#775270'); C = tinta(C, borde(.0009 - np.abs(D - .0078)), '#94708d', .85)      # correas de arriba abajo
for z in (.8780, .8960): C = tinta(C, poligono(A, Z, [(.0640, z - .006), (.0920, z - .006), (.0920, z + .006), (.0640, z + .006)]), '#33203a'); C = tinta(C, poligono(A, Z, [(.0652, z - .0046), (.0908, z - .0046), (.0908, z + .0046), (.0652, z + .0046)]), '#765270')
po = borde(.0500 - A) * borde(.0480 - np.abs(Z - .9120)); C = tinta(C, po, '#6a4a67'); C = tinta(C, po * poligono(X, Z, [(-.05, .962), (.05, .962), (.05, .929), (.024, .913), (-.024, .913), (-.05, .929)]), '#7b5575'); C = tinta(C, po * trazo(X, Z, [(-.05, .9290), (-.024, .9130), (.024, .9130), (.05, .9290)], .0013, .0013), '#33203a'); C = tinta(C, po * trazo(X, Z, [(-.05, .9315), (-.024, .9155), (.024, .9155), (.05, .9315)], .0007, .0007), '#a07b98', .9)
C = tinta(C, po * borde(.0010 - np.abs(np.maximum(A - .0440, np.abs(Z - .9120) - .0420))), '#49304c', .9)
R = np.hypot(X, Z - 1.0585); th = np.arctan2(X, Z - 1.0585); di = lambda e: borde(np.where(np.abs(((th / (TAU / 8) + .5) % 1) - .5) * (TAU / 8) * R < .0085 + e, .0420 + e, .0325 + e) - R, .0011); C = tinta(C, di(.0024), '#2b1932'); C = tinta(C, borde(.0212 - R), '#2b1932'); C = tinta(C, borde(.0190 - R), '#6b4865'); P.pinta(ZMO, C, vista=True)      # engrane dorado
M.pieza = 'mochila_oro'; M.linea = 0; P.limpias.add('mochila_engrane'); M.pieza = 'mochila_engrane'; pe = lambda r, a: M.vert(V((r * math.sin(a), .2172, 1.0585 + r * math.cos(a))), wm()); K8 = []
for k in range(8): a = TAU * k / 8; K8.append([pe(.0318, a - .235), pe(.0415, a - .165), pe(.0415, a + .165), pe(.0318, a + .235), pe(.0205, a - .235), pe(.0205, a + .235)])
for k in range(8): a, b = K8[k], K8[(k + 1) % 8]; M.cara(a[:4], 'oro_viejo', V((0, 1, 0))); M.cara([a[0], a[3], a[5], a[4]], 'oro_viejo', V((0, 1, 0))); M.cara([a[3], b[0], b[4], a[5]], 'oro_viejo', V((0, 1, 0)))
# ---- conejo de peluche que cuelga
wc_ = lambda *_: {'conejo': 1.0}; CO = V((-.0990, .2330, .9110)); P.tonos('conejo', ['#a68ba4', '#c9b0c2', '#e6d5de', '#f8eff3'], [0, .10, .34, .90]); ZCO = Plana(P.T, (896, 64, 1024, 192), (-.033, -.033, .033, .033), 'conejo', 'conejo'); P.zonas.append(ZCO); M.pieza = 'conejo'; M.linea = .55; M.liso = True
M.esfera(CO, (.0300, .0230, .0275), wc_, None, seg=8, ani=5, uvf=lambda p, i, j: ZCO.uv((p[0] - CO.x, 0, p[2] - CO.z)))
for e in (1, -1):
    mecha(M, [(CO.x + e * .0110, CO.y - .002, .9320, .0078, .0050), (CO.x + e * .0165, CO.y + .001, .9560, .0098, .0045), (CO.x + e * .0200, CO.y + .001, .9830, 0, 0)], (0, 1, .1), wc_, lambda i, j: 'rosa' if j == 1 else 'conejo', m=3, sec=((-1, 0), (-.62, .9), (.62, .9), (1, 0), (0, -.5)))
    mecha(M, [(CO.x + e * .0150, CO.y - .004, .8800, .0068, .0070), (CO.x + e * .0260, CO.y + .000, .8660, .0078, .0080), (CO.x + e * .0290, CO.y + .002, .8480, 0, 0)], (0, 1, 0), wc_, 'conejo', m=2, sec=SEC4); mecha(M, [(CO.x + e * .0100, CO.y - .004, .8480, .0095, .0085), (CO.x + e * .0115, CO.y + .002, .8300, .0100, .0100), (CO.x + e * .0120, CO.y + .003, .8170, 0, 0)], (0, 1, 0), wc_, 'conejo', m=2, sec=SEC4)
M.esfera(CO + V((0, -.004, -.0480)), (.0205, .0170, .0250), wc_, 'conejo', seg=6, ani=4); M.liso = False
X, Z = ZCO.puntos(); A = np.abs(X); C = lienzo(X, '#e6d5de'); C = tinta(C, difumina(elipse(A, Z, (.0185, -.0070), .0072, .0050), 3), '#f0a3b6', .9); C = tinta(C, elipse(A, Z, (.0105, .0000), .0031, .0044), '#38202c'); C = tinta(C, elipse(A - .0010, Z, (.0105, .0016), .0012, .0014), '#fdf6f8'); C = tinta(C, trazo(A, Z, [(0, -.0095), (.0030, -.0118), (.0062, -.0106)], .0007), '#4a2a35'); C = tinta(C, elipse(X, Z, (0, -.0070), .0018, .0013), '#c0647c'); P.pinta(ZCO, C, vista=True)
# ================================================= cintas rojas que salen por debajo de la mochila
M.linea = .75
for s, q in S2:
    M.pieza = 'cintas' + quita(q); wci = lambda p, i=0, j=0, q=q: (lambda t: mez(('cadera', 1 - float(suave(-.15, .25, t))), ('cinta1' + q, float(suave(-.15, .25, t) * (1 - suave(.6, 1.4, t)))), ('cinta2' + q, float(suave(.6, 1.4, t)))))((.800 - p[2]) / .25); fd = lambda u, z, d, w, h: (*en_fd(q, u, z, d)[0], w, h); fu = V((s * .34, 1, .30))
    mecha(M, [fd(.80, .850, .004, .018, .0045), fd(.775, .640, .010, .029, .0055), (s * .236, .300, .455, .036, .0065), (s * .241, .318, .345, .033, .0065), (s * .243, .328, .270, 0, 0)], fu, wci, 'rojo', m=5, sec=SEC4)
    mecha(M, [fd(.775, .850, .010, .018, .0045), fd(.745, .690, .024, .030, .0060), (s * .240, .292, .580, .031, .0060), (s * .276, .338, .475, 0, 0)], fu, wci, lambda i, j: 'blanco' if i >= 3 else 'rojo', m=5, sec=SEC4)
    mecha(M, [fd(.845, .850, .008, .017, .0045), fd(.850, .700, .018, .024, .0055), fd(.850, .610, .024, .024, .0055), fd(.850, .535, .030, 0, 0)], fu, wci, lambda i, j: 'blanco' if i >= 2 else 'rojo', m=4, sec=SEC4)
M.linea = 1.0
# ================================================= esqueleto
HU = {'raiz': ((0, 0, 0), (0, 0, .15), None), 'cadera': ((0, 0, .780), (0, 0, .960), 'raiz'), 'torso': ((0, 0, .960), (0, .002, 1.100), 'cadera'), 'pecho': ((0, .002, 1.100), (0, .004, 1.235), 'torso'), 'cuello': ((0, .004, 1.235), (0, -.004, 1.305), 'pecho'), 'cabeza': ((0, -.004, 1.305), (0, 0, 1.530), 'cuello')}
for s, q in S2:
    HU['mechon' + q] = ((s * .0945, -.012, 1.300), (s * .0845, -.092, 1.158), 'cabeza'); HU['cuerno' + q] = ((s * .150, .029, 1.419), (s * .2715, .202, 1.351), 'cabeza')
    for k in (1, 2):
        pu = [(s * a, b, z) for (a, b), z in zip(CAD_[k], ZN)]
        for i in range(3): HU['pelo%d_%d' % (k, i + 1) + q] = (pu[i], pu[i + 1], 'cabeza' if i == 0 else 'pelo%d_%d' % (k, i) + q)
HU['halo'] = (tuple(CH), tuple(CH + EH * .08), 'cabeza')
if 'MANOS' in globals():      # el cuerpo entero
    for s, q in S2:
        m = lambda v: (s * v[0], v[1], v[2]); S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); fx = lambda f, z: (s * TOB.x + s * math.sin(rad(YAW)) * f, TOB.y - math.cos(rad(YAW)) * f, z)
        HU.update({'hombro' + q: ((s * .030, .006, 1.204), S, 'pecho'), 'brazo' + q: (S, S + d * TB, 'hombro' + q), 'antebrazo' + q: (S + d * TB, S + d * (TB + TA), 'brazo' + q), 'mano' + q: (S + d * (TB + TA), S + d * (TB + TA + .060), 'antebrazo' + q)}); HU.update({k: v for k, v in MANOS.items() if k.endswith(q)})
        HU.update({'muslo' + q: (m(CAD), m(ROD), 'cadera'), 'pierna' + q: (m(ROD), m(TOB), 'muslo' + q), 'pie' + q: (m(TOB), fx(.080, .028), 'pierna' + q), 'puntera' + q: (fx(.080, .028), fx(.162, .028), 'pie' + q)})
        for k, u in enumerate((0, .47, 1)):
            z2 = borde_z(u) + .002; J3 = [en_fd(q, u, z, -.003)[0] + V((s * .004 if k == 2 else 0, 0, 0)) for z in (.945, (.945 + z2) / 2, z2)]
            for i in range(2): HU['abrigo%d_%d' % (k + 1, i + 1) + q] = (J3[i], J3[i + 1], 'cadera' if i == 0 else 'abrigo%d_1' % (k + 1) + q)
        CI3 = [en_fd(q, .79, .800, .006)[0], en_fd(q, .770, .585, .016)[0], V((s * .240, .322, .300))]; HU['cadena' + q] = ((s * .0985, -.050, 1.232), (s * .1075, -.088, 1.033), 'pecho'); HU['cinta1' + q] = (CI3[0], CI3[1], 'cadera'); HU['cinta2' + q] = (CI3[1], CI3[2], 'cinta1' + q)
    for k in range(8): HU['falda%d' % (k + 1)] = (fal(.945, 45 * k, -.004), fal(.700, 45 * k), 'cadera')
    HU['estrella'] = ((.0625, -.108, .908), (.0640, -.116, .834), 'cadera'); HU['mochila'] = ((0, .104, 1.112), (0, .165, .850), 'pecho'); HU['conejo'] = ((-.099, .212, .982), (-.099, .231, .825), 'mochila')
HU.update(FAZ.HU); P.HU = HU = {n: (tuple(h), tuple(t), p) for n, (h, t, p) in HU.items()}
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shiro_mueve.py'), encoding='utf-8').read(), 'shiro_mueve.py', 'exec'))
P.alza = 18      # grados que levanta la cara en el juego (los demas, 12): desde arriba la visera le tapaba los ojos
P.guarda()

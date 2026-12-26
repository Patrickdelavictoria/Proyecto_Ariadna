# Alice (mamutida): bajita, melena cobriza enorme, colmillos, vestido azul con delantal y botas con piel. Medidas y colores de su lamina.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personaje import *
from andar import *
from partes import *
from rostro import *

P = Personaje('alice', 'Alice', muestras=(896, 384, 1024, 512)); M = P.M
P.tonos('pelo', ['#6b2a1f', '#98482a', '#c0652f', '#d98440', '#f2b562'], [0, .10, .36, .74, .94]); P.tonos('pelo_dentro', ['#3d1a20', '#5b2823', '#7a3a2a'], [0, .20, .50]); P.rampa('mechas', ['#8c4128', '#b5622f', '#dc8a43', '#e79c50', '#f0b35f'], [0, .06, .20, .74, .93]); P.color('pelo_base', '#cf7f3c', 'mechas'); P.color('pelo_fondo', '#b9652f', 'pelo')
P.tonos('negro', ['#231828', '#382a3a', '#50404d', '#66525f', '#7d6872'], [0, .10, .34, .72, .93]); P.color('negro_dentro', '#241a2a', 'fija')
P.tonos('azul', ['#26405c', '#356080', '#457d98', '#5794a9', '#7db4bf'], [0, .10, .34, .57, .94]); P.tonos('blanco', ['#8d7c98', '#b7a6b6', '#ddd1cf', '#efe6dc', '#fbf5ec'], [0, .08, .24, .50, .92])
P.tonos('piel', *escalera([(0, '#c08070'), (.08, '#d3967f'), (.20, '#e3ae93'), (.36, '#edc0a2'), (.54, '#f3cfb0'), (.72, '#f7d8bb'), (.92, '#fde5cc')])); P.color('piel_bajo', '#e6b096', 'piel'); P.tonos('piel_cuello', ['#b27864', '#c28c76', '#d09a84'], [0, .15, .45]); P.tonos('ojo', ['#e4d9e2', '#ffffff'], [0, .10], 1); P.color('tinta', '#2a1220', 'fija'); P.tonos('ceja', ['#2c1116', '#43201d', '#5c3026'], [0, .30, .62]); P.tonos('marfil', ['#a88a70', '#c9b08c', '#e2cfa9', '#f1e3c3', '#fcf4dc'], [0, .08, .30, .66, .92]); P.color('oro', '#fbe6a0', 'oro')
P.tonos('bota', ['#43292a', '#5c3d37', '#7c584a', '#976f5a', '#b38d74'], [0, .10, .34, .72, .93]); P.tonos('suela', ['#1f1520', '#30232f', '#41303c', '#574450'], [0, .15, .50, .85], 2); P.tonos('pelito', ['#7f6c80', '#a08ea0', '#c9b9c0', '#e4d8d6', '#f7efe8'], [0, .08, .28, .62, .92])
P.tonos('boton', ['#7d6f86', '#a899a6', '#cfc4c6', '#ece3df'], [0, .1, .35, .8])
AZUL_, BLANCO, PIEL_V = '#7db4bf', '#fbf5ec', '#f3cfb0'
lienzo = lambda X, c: np.ones((*X.shape, 3)) * srgb(c); rnd = np.random.default_rng(4); jit = lambda a: float(rnd.uniform(-a, a)); S2 = ((1, '.L'), (-1, '.R'))


def w_tronco(p, i=0, j=0):
    z = p[2]; a = suave(.74, .82, z); b = suave(.88, .96, z); return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b))


cab = lambda p, i=0, j=0: {'cabeza': 1.0}
# ================================================= cabeza: malla de muestra estirada a su lamina (ver rostro.py)
mm = lambda l, f: [(x / 1000, (z + 61) / 1000, f(x)) for x, z in l]      # leido en la lamina de frente, en milimetros de su cuadricula
f_ojo = lambda x: float(np.interp(x, [31, 45, 62, 80, 92.5], [.1040, .1035, .1000, .0890, .0760]))
SUP = mm([(31, 1143), (33.5, 1148.6), (38, 1152.8), (45, 1156.6), (53, 1159.2), (61, 1160.6), (69, 1160.6), (76, 1159), (82, 1156), (87, 1151.2), (90.6, 1145.2), (92.2, 1139)], f_ojo)
INF = mm([(31, 1143), (30.6, 1137), (32, 1129.5), (35.5, 1122.5), (41, 1117.4), (48, 1114.6), (56, 1113.4), (65, 1113.2), (73, 1114), (80, 1116.4), (85.5, 1121), (89.6, 1128), (91.6, 1134), (92.2, 1139)], f_ojo)
RAYA = [(0, 1.1332, .1285), (.0040, 1.1322, .1284), (.0100, 1.1296, .1274), (.0160, 1.1270, .1253), (.0212, 1.1247, .1226)]
DI = {n: (0, z, f) for n, z, f in ((189, 1.330, .1130), (191, 1.302, .1195), (215, 1.281, .1230), (220, 1.262, .1245), (224, 1.240, .1240), (225, 1.222, .1230), (227, 1.200, .1212), (233, 1.184, .1242), (232, 1.1765, .1290), (231, 1.1705, .1355), (230, 1.1655, .1415), (229, 1.1635, .1425), (228, 1.1575, .1385), (65, 1.151, .1335), (64, 1.146, .1322), (63, 1.1375, .1318),
                                   (20, 1.1285, .1290), (27, 1.1250, .1285), (28, 1.1145, .1235), (72, 1.1040, .1225), (73, 1.0960, .1225), (77, 1.0875, .1200), (75, 1.0815, .1150), (76, 1.0805, .1080), (92, 1.0830, .0900), (120, 1.0890, .0700))}      # perfil: frente, puente, punta de la nariz, labios y menton
DI.update({n: (x / 1000, (z + 17) / 1000, None) for n, x, z in ((88, 16, 1068.5), (89, 32, 1073.5), (95, 50, 1081), (101, 67, 1091), (109, 81, 1104), (129, 90, 1119), (139, 96, 1133), (140, 100, 1150), (143, 104, 1177), (152, 107, 1200), (157, 110, 1222), (160, 111, 1245))})      # contorno: menton, quijada y sien
P.rampa('cara', *escalera([(0, '#dfac95'), (.10, '#e6b69d'), (.25, '#edc4a8'), (.42, '#f2cdb0'), (.56, '#f5d4b6'), (.75, '#fadfc4'), (.95, '#ffebd6')])); FAZ = Rostro(P, 'mujer', 1.28, (1.1635, .1425), (SUP, INF), RAYA, DI, (0, 512, 512, 1024), (-.108, 1.075, .108, 1.291), 'cara', corta=lambda x, z, f: f < -.030 or z > 1.336, linea_=.36, bajo=.0090, pliegue=(.0095, .0095), cuello=(.032, .030, .003, .012, 'piel_bajo')); FAZ.huesos((1.165, .005), (1.082, .112))
P.suaves |= {'cara', 'cuello', 'ojos', 'iris'}; P.redondos['cara'] = ((0, -.010, 1.190), (.112, .122, .150), .76); P.tinte = .8
FAZ.ojos((.0592, 1.2008), (.0188, .0238), (704, 384, 832, 512), (576, 384, 704, 512), forma=2.5); pinta_globo(FAZ, claro='#fdf5f0', alto=.0165, sombra='#d8c2ca', oscuro='#b094a4', raya='#c08c78', esquina='#f0cbb6')
iris_fino(FAZ, [(-1, '#fcb856'), (-.62, '#f4a346'), (-.30, '#e28635'), (-.10, '#b95a2d'), (.22, '#953f2f'), (.55, '#74302d'), (1, '#4e1d24')], '#43171b', '#4c0e13', '#ffca72', '#4f1c26', brillo='#fff4ec', p=(.38, .43), py=.05, destello=(-.50, .40, .24, .16), chispa=(.40, -.46, .045, .034), tapa=.42, motas=.30)
FAZ.pestanas([(0, .0022), (.10, .0050), (.30, .0068), (.45, .0080), (.60, .0098), (.75, .0118), (.88, .0150), (1, .0225)], (.0180, .0225), 'tinta', puas=((.875, .0036, .0058, .030), (.175, -.0118, -.0052, .017), (.105, -.0104, -.0078, .015), (.035, -.0074, -.0090, .013)), dentro=.0004, cola=.13, hueco=(.0068, .0165), abajo=((.0830, .0066, -.0006, .0010),))
FAZ.cejas([(.0186, 1.2240, .0016), (.0222, 1.2229, .0034), (.0300, 1.2250, .0041), (.0440, 1.2318, .0039), (.0590, 1.2397, .0030), (.0705, 1.2462, .0019), (.0805, 1.2522, .0009), (.0900, 1.2580, 0)], 'ceja', sale=.0020)
BOCA = [(x, z + .005) for x, z in [(-.0246, 1.1275), (-.0165, 1.1370), (0, 1.1392), (.0165, 1.1370), (.0246, 1.1275), (.0212, 1.1120), (.0125, 1.1025), (0, 1.0990), (-.0125, 1.1025), (-.0212, 1.1120)]]; ZG = FAZ.boca('grito', BOCA, (576, 256, 768, 384), lisa=True, medio=[(-.0085, 1.1240), (.0085, 1.1240)]); X, Z = ZG.puntos(); Z = Z - .005; A = np.abs(X)
C = lienzo(X, '#4b1319'); C = tinta(C, elipse(X, Z, (0, 1.0985), .0150, .0125), '#b8494a'); C = tinta(C, elipse(X, Z, (-.002, 1.1020), .0085, .0045), '#d56f69', .8); C = tinta(C, poligono(A, Z, [(-.001, 1.1400), (.0200, 1.1400), (.0195, 1.1290), (.0165, 1.1262), (.0140, 1.1305), (-.001, 1.1318)]), '#fffaf2'); C = tinta(C, poligono(A, Z, [(-.001, 1.1400), (.0200, 1.1400), (.0196, 1.1348), (-.001, 1.1366)]), '#dccbd0', .7); C = tinta(C, poligono(A, Z, [(-.001, 1.1020), (.0110, 1.1040), (.0170, 1.1120), (.0200, 1.1070), (.0100, 1.0980), (-.001, 1.0970)]), '#efe3da'); C = tinta(C, trazo(X, Z + .005, BOCA + BOCA[:1], .0012, .0012), '#3a1014'); P.pinta(ZG, C, vista=True)
M.pieza = 'cuello'; M.liso = True; M.tubo([[V((.036 * math.sin(TAU * j / 10), -.034 * math.cos(TAU * j / 10) + y, z)) for j in range(10)] for z, y in ((1.020, .004), (1.062, .000), (1.138, -.006))], lambda p, i, j: ({'pecho': 1}, {'cuello': 1}, {'cabeza': 1})[i], 'piel_cuello', tapa0=False, tapa1=False); P.limpias.add('cuello')      # en la sombra de la quijada
for s in (1, -1): M.esfera((s * .1100, .078, 1.178), (.012, .021, .029), cab, 'piel', seg=6, ani=4)


# ================================================= pelo de la cabeza
M.liso = False; CAS = [(1.410, -.030, .020), (1.402, -.060, .078), (1.386, -.094, .113), (1.362, -.120, .134), (1.325, -.129, .148), (1.281, -.128, .153), (1.245, -.124, .155), (1.200, -.112, .155), (1.150, -.095, .150), (1.080, -.080, .140)][::-1]; Y0 = .05


def casco(x, z, ex=0.0, atras=False):
    """Superficie del pelo a la altura z: x hacia su izquierda; ex, cuanto se despega."""
    yf, w = pchip(CAS, z)[0]; s_ = min(1, abs(x) / w); return V((x * (1 + ex / w), Y0 + .12 * (1 - s_ ** 2.2) ** (1 / 2.2), z)) if atras else V((x * (1 + ex / w), Y0 - (Y0 - yf + ex) * (1 - s_ ** 1.75) ** (1 / 1.75), z + ex * float(suave(1.33, 1.41, z))))


fd = lambda p: V((p.x / .153 ** 2, (p.y - Y0) / .172 ** 2, max(0, p.z - 1.255) / .15 ** 2)); M.pieza = 'pelo_base'; AC_ = [-180 + 360 * j / 16 for j in range(16)]
zmin = lambda a: float(np.interp(abs(a), [0, 30, 50, 66, 90, 130, 180], [1.300, 1.295, 1.270, 1.190, 1.150, 1.120, 1.10])); an = []
for t in (.0, .10, .34, .66, 1.0):
    fila = []
    for a in AC_: z = 1.402 - (1.402 - zmin(a)) * t; w = pchip(CAS, z)[0][1] - .010; fila.append(casco(w * math.copysign(abs(math.sin(rad(a))) ** (2 / 2.2), math.sin(rad(a))), z, -.010, abs(a) > 90))
    an.append(fila)
M.tubo(an, cab, 'pelo_base', tapa1=False)
# ---- flequillo: cinco mechones anchos y lisos, con las medidas de la lamina (de frente x, z; de perfil lo que sobresalen). Comparten una sola pintura, vista alrededor de la cabeza
M.pieza = 'flequillo'; M.linea = .17; M.liso = True; Y_ = lambda l, s=1: [V((s * x / 1000, -f / 1000, z / 1000)) for x, f, z in l]; RF, AF = .165, 108
ZF_ = Plana(P.T, (0, 0, 512, 256), (-AF, 1.146, AF, 1.412), 'mechas', 'flequillo'); P.zonas.append(ZF_); uf = lambda p: ZF_.uv((math.degrees(math.atan2(p[0], max(-p[1], -.06) + 1e-6)), 0, p[2])); fr_ = lambda x, z: FAZ.frente(x, z) if z < 1.33 else 0
SIEN = [(18, 66, 1404), (52, 84, 1388), (56, 104, 1352), (52, 114, 1312), (62, 116, 1286), (82, 105, 1262), (100, 82, 1240), (113, 55, 1221)], [(34, 60, 1405), (74, 78, 1384), (86, 88, 1352), (92, 92, 1316), (98, 88, 1288), (104, 80, 1262), (110, 66, 1240), (113, 52, 1221)], [(52, 48, 1403), (96, 52, 1376), (116, 44, 1344), (124, 40, 1312), (125, 40, 1284), (122, 42, 1260), (118, 46, 1240), (113, 52, 1221)]
LADO = [(24, 70, 1404), (62, 74, 1386), (86, 66, 1358), (104, 55, 1318), (114, 49, 1274), (114, 49, 1236), (108, 55, 1200), (98, 64, 1173), (82, 80, 1153)], [(44, 44, 1408), (96, 44, 1390), (128, 34, 1360), (150, 26, 1320), (161, 20, 1274), (164, 20, 1234), (156, 30, 1196), (128, 52, 1167), (82, 80, 1153)], [(54, 6, 1405), (106, -8, 1385), (138, -20, 1357), (154, -28, 1318), (160, -32, 1272), (158, -28, 1230), (142, 0, 1192), (112, 40, 1163), (82, 80, 1153)]
JUNTO = [(8, 66, 1404), (22, 104, 1380), (28, 130, 1346), (27, 138, 1312), (23, 138, 1280), (20, 134, 1252), (25, 130, 1229)], [(16, 74, 1406), (36, 110, 1382), (45, 134, 1346), (46, 142, 1312), (42, 142, 1280), (33, 138, 1252), (25, 130, 1229)], [(24, 70, 1405), (46, 98, 1382), (57, 114, 1346), (60, 116, 1310), (56, 116, 1286), (43, 122, 1256), (25, 130, 1229)]
CENTRO_ = [(-12, 66, 1408), (-28, 110, 1382), (-36, 140, 1346), (-38, 150, 1312), (-32, 152, 1278), (-18, 150, 1243), (4, 141, 1211)], [(0, 70, 1409), (0, 124, 1382), (0, 156, 1346), (0, 172, 1312), (0, 177, 1278), (1, 168, 1243), (4, 141, 1211)], [(12, 66, 1408), (28, 110, 1382), (35, 142, 1346), (36, 152, 1312), (31, 154, 1278), (19, 151, 1243), (4, 141, 1211)]
def fina(ix):
    """La linea nace delgada en la raiz, donde se juntan dos mechones, y engorda hacia la punta."""
    for i, r in enumerate(ix):
        for a in r: M.li[a] *= .40 + .75 * (i / max(1, len(ix) - 1)) ** 1.5


for s in (1, -1):
    for l, m, n in ((SIEN, 6, 4), (LADO, 8, 5), (JUNTO, 5, 3)): fina(panel(M, *(Y_(q, s) for q in l), cab, None, m=m, n=n, uvf=uf, base=fr_, aire=.003 if l is SIEN else .0048))
fina(panel(M, *(Y_(q) for q in CENTRO_), cab, None, m=6, n=5, uvf=uf, base=fr_)); M.liso = False; P.redondos['flequillo'] = ((0, .020, 1.262), (.160, .185, .165), .68)
U, Z = ZF_.puntos(); U = np.radians(U) * RF; C = lienzo(U, '#e39a50'); filo = lambda l, s=1: [(math.atan2(s * x, f) * RF, z / 1000) for x, f, z in l]      # U: metros alrededor de la cabeza
C = tinta(C, np.clip((1.262 - Z) / .05, 0, 1), '#d2843f', .6); C = tinta(C, np.clip((Z - 1.372) / .03, 0, 1), '#d2843f', .7)
BA = [(-.30, 1.330), (-.262, 1.345), (-.240, 1.322), (-.205, 1.348), (-.178, 1.326), (-.150, 1.350), (-.118, 1.326), (-.092, 1.346), (-.074, 1.326), (-.058, 1.344), (-.034, 1.351), (-.021, 1.330), (.0, 1.321), (.018, 1.327), (.030, 1.346), (.046, 1.330), (.056, 1.346), (.074, 1.328), (.096, 1.348), (.122, 1.326), (.150, 1.350), (.180, 1.324), (.206, 1.346), (.240, 1.322), (.262, 1.344), (.30, 1.330)]; BB = [(.30, 1.300), (.255, 1.308), (.232, 1.288), (.206, 1.311), (.184, 1.292), (.156, 1.312), (.128, 1.290), (.104, 1.314), (.078, 1.306), (.060, 1.312), (.044, 1.298), (.030, 1.316), (.012, 1.300), (.002, 1.290), (-.010, 1.302), (-.028, 1.318), (-.044, 1.299), (-.060, 1.314), (-.078, 1.308), (-.106, 1.316), (-.130, 1.292), (-.158, 1.313), (-.186, 1.290), (-.210, 1.310), (-.234, 1.290), (-.30, 1.302)]
C = tinta(C, poligono(U, Z, BA + BB), '#ffdc82'); C = tinta(C, poligono(U, Z, [(x, z - .006) for x, z in BA] + [(x, z + .010) for x, z in BB]) * borde(np.sin(U * 95 + 1) - .1), '#ffeaa4', .7)
for s in (1, -1):      # filos mas oscuros, como en la lamina, y hebras del mechon de lado
    for l, w in ((SIEN[0][3:], .0085), (CENTRO_[0][3:] if s < 0 else CENTRO_[2][3:], .0055), (JUNTO[2][3:], .0070), (LADO[0][2:], .0070)): C = tinta(C, trazo(U, Z, filo(l, 1 if l in (CENTRO_[0][3:], CENTRO_[2][3:]) else s), w * .5, w), '#bd6a34', .95)
    for l in ([(126, 44, 1262), (124, 50, 1222), (112, 58, 1186), (94, 66, 1164)], [(150, 20, 1244), (146, 28, 1210), (130, 46, 1180)], [(78, 62, 1366), (97, 54, 1330), (106, 50, 1296)]): C = tinta(C, trazo(U, Z, filo(l, s), .0016), '#a4562c', .9)
for s in (1, -1):      # hebras anchas y suaves, de la punta hacia arriba
    for l, w in (([(118, 46, 1236), (134, 36, 1276), (130, 36, 1316)], .0022), ([(66, 108, 1282), (74, 96, 1316), (70, 86, 1346)], .0018), ([(30, 142, 1256), (36, 144, 1290), (34, 138, 1318)], .0016)): C = tinta(C, trazo(U, Z, filo(l, s), w, .0004), '#b9652f', .75)
for l in ([(-6, 158, 1236), (-16, 166, 1272), (-18, 164, 1308)], [(10, 156, 1238), (16, 164, 1270), (15, 164, 1300)]): C = tinta(C, trazo(U, Z, filo(l), .0018, .0004), '#b9652f', .75)
for s in (1, -1):      # hebras finas que nacen juntas en la raiz y se abren
    for l, w in (([(4, 72, 1406), (12, 112, 1384), (20, 136, 1356)], .0011), ([(20, 72, 1404), (40, 104, 1378), (48, 122, 1350)], .0011), ([(40, 74, 1398), (74, 82, 1370), (92, 78, 1338)], .0012), ([(48, 60, 1398), (92, 62, 1372), (116, 56, 1340)], .0012), ([(60, 112, 1300), (66, 112, 1282), (80, 102, 1262)], .0010), ([(88, 90, 1296), (96, 82, 1272), (106, 66, 1246)], .0011), ([(140, 34, 1290), (146, 30, 1250), (140, 40, 1206)], .0013), ([(112, 50, 1230), (108, 56, 1198), (96, 66, 1172)], .0010)): C = tinta(C, trazo(U, Z, filo(l, s), w * .4, w), '#b05c2c', .80)
P.pinta(ZF_, C)
# ---- pintura de la cara: piel clara y limpia en planos de filo neto, como en su lamina; la definen el puente de la nariz, la quijada y la sombra del flequillo
X, Z = FAZ.Z.puntos(); A = np.abs(X); C = lienzo(X, PIEL_V); BORDE = [(0, 1.0800), *[(DI[n][0], DI[n][1]) for n in (88, 89, 95, 101, 109, 129)]]
C = tinta(C, difumina(trazo(A, Z, BORDE, .0070, .0095), 2) * np.clip((.099 - A) / .012, 0, 1), '#e9b196', .85)      # filo de la quijada
C = tinta(C, difumina(poligono(A, Z, [(.104, 1.158), (.087, 1.150), (.078, 1.126), (.062, 1.107), (.066, 1.098), (.092, 1.112), (.106, 1.140)]), 3), '#eab79c', .62)      # costado de la mejilla, hacia la quijada
C = tinta(C, poligono(X, Z, [(.0005, 1.1105), (.0125, 1.0875), (-.0115, 1.0875)]), '#f9dac2', .25)      # faceta de luz del menton
C = tinta(C, difumina(poligono(A, Z, [(.0420, 1.1665), (.0620, 1.1672), (.0850, 1.1668), (.0890, 1.1560), (.0830, 1.1410), (.0540, 1.1385), (.0450, 1.1500)]), 5), '#f1b39c', .68); C = tinta(C, difumina(poligono(A, Z, [(.0500, 1.1655), (.0800, 1.1655), (.0745, 1.1560), (.0550, 1.1560)]), 5), '#ee9e88', .28)      # rubor, en plano
C = tinta(C, difumina(poligono(X, Z, [(.0022, 1.2230), (.0160, 1.2240), (.0235, 1.2110), (.0150, 1.1900), (.0095, 1.1735), (.0022, 1.1760)]), 1), '#edc3a8', .80)      # costado de la nariz, del lado de la sombra
C = tinta(C, difumina(poligono(X, Z, [(-.0030, 1.2060), (.0008, 1.2040), (.0010, 1.1880), (.0056, 1.1720), (.0004, 1.1730), (-.0056, 1.1716), (-.0026, 1.1870)]), 1), '#fee8d6', .72)      # luz del puente, que baja hasta la punta
C = tinta(C, difumina(poligono(X, Z, [(-.0098, 1.1612), (.0004, 1.1712), (.0116, 1.1614), (.0036, 1.1586), (-.0030, 1.1586)]), 1), '#deab97', .85); C = tinta(C, poligono(X, Z, [(-.0002, 1.1716), (.0034, 1.1690), (.0030, 1.1612), (.0013, 1.1566), (.0003, 1.1612)]), '#a9705f', .95)      # punta
C = tinta(C, sombra_de(M, {'flequillo'}, FAZ.Z, [(0, -.0062), (.0030, -.0052), (-.0024, -.0056), (.0046, -.0018)], 1), '#d99a86', .92)      # sombra del flequillo
sob = lambda l, dz, a=0, b=99: [(x, z + dz) for x, z, _ in l][a:b]
C = tinta(C, difumina(poligono(A, Z, [*sob(FAZ.inf, .0010, 2, 12), *sob(FAZ.inf, -.0036, 2, 12)[::-1]]), 1), '#fbe0cd', .55)      # borde humedo del parpado de abajo
C = tinta(C, trazo(A, Z, sob(FAZ.inf, -.0004, 5, 11), .00055), '#b87a68', .75); C = tinta(C, trazo(A, Z, [(.0815, 1.1773), (.0850, 1.1812), (.0880, 1.1870)], .0009, .0003), '#5a2a28', .90)      # filo de abajo
C = tinta(C, trazo(A, Z, [(x, z) for x, z, _ in FAZ.raya], .00105, .00080), '#70392e'); C = tinta(C, difumina(poligono(A, Z, [(-.001, 1.1170), (.0085, 1.1165), (.0055, 1.1138), (-.001, 1.1130)]), 1), '#e6b096', .70); P.pinta(FAZ.Z, C, vista=True)      # boca y sombra del labio

ZM_ = P.zona('mechones', (448, 256, 576, 512), [[V((0, 0, 0))] * 5] * 2, True, 'pelo'); um = lambda p, t, j: ZM_.uv(p, t, j); ZM_.puntos(); U, T_ = ZM_.J, ZM_.I      # pintura comun de todos los mechones: filo oscuro, hebras y punta mas rojiza
C = lienzo(U, '#f0b35f'); C = tinta(C, np.clip((T_ - .55) / .45, 0, 1), '#d9853c', .55); C = tinta(C, np.clip((.18 - T_) / .18, 0, 1), '#c9742f', .6)
t = np.clip((T_ - .12) / .75, 0, 1); C = tinta(C, borde(.05 * np.sin(np.pi * t) - np.abs(U - 2.25 + .35 * t)) * ((T_ > .12) & (T_ < .87)), '#c77a38')
C = tinta(C, borde(.085 - np.minimum(U, np.abs(U - 3))), '#7a3622'); C = tinta(C, borde(U - 3.0), '#cf8a45'); P.pinta(ZM_, C)
M.linea = .8; M.pieza = 'patillas'; M.liso = True
for s in (1, -1): mecha(M, [(s * .138, .018, 1.318, .014, .007), (s * .157, .020, 1.266, .030, .013), (s * .173, .028, 1.218, .035, .016), (s * .197, .042, 1.190, .027, .013), (s * .221, .052, 1.190, .015, .008), (s * .245, .060, 1.211, 0, 0)], V((s * .72, -.66, .22)), cab, None, m=6, sec=SEC5 if s > 0 else ESP5, uvf=um)      # las que se abren hacia fuera, tras la oreja

M.liso = False
# ================================================= melena: una masa oscura por dentro y mechones grandes por capas
MEL = [(1.402, .050, .100, .010), (1.380, .100, .160, .030), (1.35, .130, .200, .045), (1.31, .152, .232, .055), (1.25, .172, .255, .070), (1.15, .196, .285, .100), (1.05, .232, .322, .135), (.95, .285, .365, .170), (.85, .330, .402, .200), (.75, .368, .430, .222), (.65, .392, .446, .235), (.55, .394, .446, .240), (.47, .370, .430, .245), (.40, .324, .396, .252), (.34, .255, .350, .262), (.28, .160, .310, .270)][::-1]


def masa(f, z, ex=0.0):
    """Superficie de la melena: f = 0 atras, positivo a su izquierda, +-90 en los costados."""
    rx, yb, yf = pchip(MEL, z)[0]; x, y = se(rad(f), 1, 1, 2.15); return V(((rx + ex) * x, yf - (yb - yf + ex) * y, z))


def fm(p): rx, yb, yf = pchip(MEL, min(max(p.z, .30), 1.38))[0]; return V((p.x / max(rx, .1) ** 2, max(p.y - yf, 0) / (yb - yf) ** 2, (.9 if p.z > .62 else .9 - 2.6 * (.62 - p.z)) * 1.2))


CADM = (-54, 0, 54); ZM = (1.19, .92, .64, .34)


def w_mel(p, i=0, j=0):
    yf = pchip(MEL, min(max(p[2], .28), 1.40))[0][2]; a = math.degrees(math.atan2(p[0], max(p[1] - yf + .05, .02))); t = (ZM[0] - p[2]) / (ZM[0] - ZM[3]) * 3; up = float(suave(-.25, .35, t)); r = [('cabeza', 1 - up)]; k = 0 if a < 0 else 1; f = float(suave(0, 1, (a - CADM[k]) / 54)); b = min(max(t, 0), 2.999)
    n = int(b); g = float(suave(.25, .75, b - n)) if n < 2 else 0.0
    for c, wc in ((k, 1 - f), (k + 1, f)): r += [('melena%d_%d' % (c + 1, n + 1), up * wc * (1 - g)), ('melena%d_%d' % (c + 1, min(n + 2, 3)), up * wc * g)]
    return mez(*r)


M.pieza = 'melena_base'; M.linea = 1.0; FI_ = [-98, -72, -44, -15, 15, 44, 72, 98]; an = []; dentro = lambda z: float(np.interp(z, [.30, .50, .56, .64, .75, .90, 1.1, 1.25, 1.4], [.30, .325, .300, .265, .235, .200, .125, .080, .02]))
for z in (1.385, 1.31, 1.19, 1.06, .93, .79, .65, .52, .42, .345): rx, yb, yf = pchip(MEL, z)[0]; an.append([masa(f, z, -.022) for f in FI_] + [V((x * rx, max(yf + .004, dentro(z) * (1 if abs(x) < .5 else .93)), z)) for x in (.62, .22, -.22, -.62)])
GD_ = [[r[k] for k in (7, 8, 9, 10, 11, 0)] for r in an]; ZI = P.zona('melena_dentro', (0, 256, 256, 512), GD_, False, 'pelo_dentro'); M.tubo(an, w_mel, lambda i, j: 'pelo_fondo' if j < 7 else None, uvf=lambda p, i, j: ZI.uv(p, i, j - 7) if j >= 7 else None)
X, Y, Z = ZI.puntos(); th = np.arctan2(X, 1.52 - Z) * 6.2 + .10 * np.sin(Z * 13); fr = th - np.floor(th); g = np.sin(np.floor(th) * 12.9) * .5; C = lienzo(X, '#7a3a2a'); C = tinta(C, borde(.17 - np.abs(fr - .5 - .1 * g)) * (Z < .98 + .25 * g), '#94492c'); C = tinta(C, borde(.09 - np.minimum(fr, 1 - fr)), '#562521'); C = tinta(C, np.clip((.52 - Z) / .2, 0, 1), '#5e2922', .7); P.pinta(ZI, C)
M.pieza = 'melena'; M.linea = .9; f0 = len(M.f)


def capa(l, m=4): mecha(M, [(*masa(f, z, ex), w, h) for f, z, ex, w, h in l], fm, w_mel, None, m=m, sec=lomos(rnd), uvf=um)


def hoja_(f, z, L, w, h, s, riza=0.0, sube=1.0):
    """Mechon con forma de hoja, como una teja: nace hundido, sale al bajar y la punta queda encima de los de abajo. s: hacia donde se tuerce; riza: cuanto se levanta la punta."""
    k = sube * (1 - .45 * abs(math.sin(rad(f))) ** 3); capa([(f - s * 7, z, -.022, w * .30, .004), (f + s * 2, z - .23 * L, -.004 * k, w * .74, h * .34), (f + s * 10, z - .48 * L, .024 * k, w, h * .80), (f + s * 7, z - .75 * L, .050 * k, w * .72, h * .80), (f - s * 11, z - L, .052 * k + riza, 0, 0)])


for k, f in enumerate((-82, -55, -27, 0, 27, 55, 82)):      # A: caen largos desde la coronilla
    g = 8 * (1 if f > 0 else -1 if f < 0 else 1); b = (.0, .05, -.03, .03)[k % 4]; e = 1 - .4 * abs(math.sin(rad(f))) ** 3; capa([(f * .85, 1.392, .000, .016, .008), (f * .97, 1.315, .010, .044, .020), (f + g * .1, 1.20, .016 * e, .060, .028), (f + g * 1.0, 1.05 + b * .5, .034 * e, .070, .036), (f - g * .9, .860 + b, .048 * e, 0, 0)], 5)
for k, f in enumerate((-72, -43, -14, 14, 43, 72)): hoja_(f, 1.07 + (.0, .035, -.03)[k % 3], .45, .102, .050, (1 if f > 0 else -1) * (1 if k in (0, 1, 4, 5) else -1))      # B, C y D: hojas grandes; cada capa sale de debajo de la anterior
for k, f in enumerate((-86, -57, -29, 0, 29, 57, 86)): hoja_(f, .87 + (.0, -.04, .025)[k % 3], .44, .108, .054, (1, -1, -1, 1, 1, 1, -1)[k])
for k, f in enumerate((-72, -43, -14, 14, 43, 72)): hoja_(f, .67 + (.0, .035, -.02)[k % 3], .37, .102, .050, (-1, 1, -1, 1, -1, 1)[k], .012)
aro = lambda f, z, rx, r: V((rx * math.sin(rad(f)), .25 + r * math.cos(rad(f)), z))
for k, f in enumerate((-80, -57, -35, -12, 11, 34, 57, 80)):      # E: las puntas de abajo, rizadas hacia fuera
    s = (1, -1, 1, 1, -1, 1, -1, -1)[k]; b = (.02, -.02, .01, -.035, .0, -.03, .02, -.01)[k] - .022 * math.cos(rad(f)); P5 = [(masa(f, .53, -.012), .022, .006), (masa(f + s * 5, .45, .010), .058, .030), (aro(f + s * 9, .375 + b * .4, .338, .160), .054, .033), (aro(f + s * 3, .312 + b, .330, .152), .035, .023), (aro(f - s * 13, .278 + b, .372, .196), 0, 0)]
    mecha(M, [(*p, w, h) for p, w, h in P5], lambda p: V((p.x, (p.y - .25) * 1.2, .10)), w_mel, None, m=4, sec=lomos(rnd), uvf=um)
for s in (1, -1):      # las que asoman por delante, a cada lado
    for l in ([(.185, .085, 1.165, .022, .010), (.262, .110, 1.060, .038, .018), (.345, .130, .985, .040, .020), (.390, .150, .895, .030, .017), (.368, .165, .795, 0, 0)],
              [(.235, .125, 1.040, .024, .010), (.312, .155, .930, .056, .028), (.380, .182, .830, .054, .030), (.432, .195, .772, .032, .020), (.486, .185, .806, 0, 0)],
              [(.285, .165, .900, .034, .012), (.362, .195, .790, .062, .032), (.424, .208, .660, .062, .034), (.460, .212, .560, .036, .022), (.436, .212, .462, 0, 0)],
              [(.300, .200, .720, .026, .010), (.366, .212, .620, .060, .030), (.410, .218, .520, .054, .030), (.442, .218, .455, .032, .020), (.496, .205, .478, 0, 0)],
              [(.285, .215, .580, .026, .010), (.335, .225, .480, .056, .028), (.368, .230, .400, .044, .024), (.394, .228, .350, .024, .014), (.440, .218, .354, 0, 0)],
              [(.200, .270, .500, .030, .012), (.242, .265, .410, .048, .024), (.272, .262, .345, .032, .018), (.300, .255, .282, 0, 0)]):
        mecha(M, [(s * x, y, z, w, h) for x, y, z, w, h in l], V((s * .42, -.90, .10)), w_mel, None, m=4, sec=lomos(rnd), uvf=um)
M.facetar(f0, .05, 9, .55); M.linea = 1.0

# ================================================= trenzas
M.pieza = 'trencitas'; M.linea = .4; M.liso = True
for s, q in S2:
    w = lambda p, i=0, j=0: (lambda t: mez(('cabeza', 1 - t), ('trencita' + q, t)))(float(suave(1.10, 1.03, p[2]))); fu = lambda p: V((s * .35, -1, .15))
    T1 = [(s * .091, .036, 1.146, .0190, .0160), (s * .100, -.026, 1.080, .0215, .0180), (s * .107, -.084, 1.012, .0220, .0180), (s * .112, -.100, .912, .0190, .0155)]; trenza(M, T1, 6, fu, w, 'pelo')
    M.manguera([V((s * .1120, -.100, .915)), V((s * .1125, -.100, .894))], .0145, w, 'negro', seg=6); mecha(M, [(s * .1125, -.100, .900, .010, .009), (s * .1135, -.101, .868, .0235, .0185), (s * .1140, -.100, .845, .0195, .0155), (s * .1130, -.098, .812, 0, 0)], fu, w, 'pelo', m=4)
M.pieza = 'trenzas'
for s, q in S2:
    w = lambda p, i=0, j=0: (lambda t: mez(('cabeza', max(0, 1 - t)), ('trenza1' + q, float(np.clip(min(t, 2.2 - t), 0, 1))), ('trenza2' + q, float(np.clip(t - 1.2, 0, 1)))))(float(np.clip((1.14 - p[2]) / .17, 0, 2.2))); fu = lambda p: V((s * .55, -.85, .12))
    T2 = [(s * .134, .055, 1.150, .029, .024), (s * .200, .088, 1.050, .036, .029), (s * .258, .112, .930, .041, .033), (s * .294, .130, .830, .040, .032), (s * .304, .136, .772, .033, .026)]; trenza(M, T2, 6, fu, w, 'pelo')
    c = V((s * .305, .128, .745)); ez = V((s * .34, -.94, .05)).normalized(); ex = V((0, 0, 1)).cross(ez).normalized() * -1; mono(M, c + ez * .016, ex, (0, 0, 1), ez, .073, .050, .022, w, 'negro', dentro='negro_dentro', seg=6, sube=.05, cintura=.40, nudo=(.17, .36, .30))
    mecha(M, [(s * .305, .136, .745, .018, .015), (s * .314, .130, .690, .044, .032), (s * .318, .128, .640, .038, .028), (s * .324, .124, .565, 0, 0)], fu, w, 'pelo', m=4); mecha(M, [(s * .316, .128, .725, .014, .012), (s * .350, .122, .680, .023, .018), (s * .356, .120, .605, 0, 0)], fu, w, 'pelo', m=3, sec=SEC4); mecha(M, [(s * .296, .124, .725, .014, .012), (s * .276, .116, .680, .023, .018), (s * .274, .114, .610, 0, 0)], fu, w, 'pelo', m=3, sec=SEC4)

# ================================================= mono de la cabeza
M.liso = False; M.pieza = 'mono'; M.linea = .8; f0 = len(M.f); mono(M, (0, -.006, 1.420), (1, 0, 0), (0, .34, .94), (0, -1, 0), .166, .072, .036, cab, 'negro', dentro='negro_dentro', seg=6, sube=.05, atras=.66, cintura=.33, nudo=(.150, .39, .40)); M.facetar(f0, .05, 4, .8)
for s in (1, -1):
    cinta(M, [(s * .016, .125, 1.408, .016), (s * .050, .262, 1.345, .031), (s * .090, .312, 1.272, .042), (s * .124, .336, 1.210, .049)], lambda p: V((p.x * .8, .85, .45)), .008, cab, 'negro', muesca=.026)      # las de atras
    cinta(M, [(s * .098, .068, 1.390, .016), (s * .150, .115, 1.346, .029), (s * .190, .148, 1.303, .037), (s * .219, .172, 1.274, .041)], V((s * .75, -.58, .28)), .008, cab, 'negro', muesca=.024)       # las de los lados

# ================================================= colmillos
M.pieza = 'colmillos'; M.linea = .7
for s in (1, -1):
    K = [(s * .101, .034, 1.146), (s * .126, .006, 1.098), (s * .160, -.036, 1.058), (s * .200, -.084, 1.042), (s * .240, -.132, 1.061), (s * .265, -.167, 1.101), (s * .270, -.189, 1.147), (s * .254, -.203, 1.199)]; pp = curva(K, 9); R = [.0290, .0300, .0288, .0272, .0252, .0226, .0186, .0128]
    n = 7; an = []; ref = V((0, 0, 1))
    for i in range(8): t = (pp[i + 1] - pp[max(i - 1, 0)]).normalized(); b = (ref - t * ref.dot(t)).normalized(); c = t.cross(b); an.append([pp[i] + b * (R[i] * math.cos(TAU * j / n + i * .22)) + c * (R[i] * math.sin(TAU * j / n + i * .22)) for j in range(n)]); ref = b
    ix = M.tubo(an, cab, 'marfil', tapa1=False); pu = M.vert(pp[8], cab(0)); cc = sum(an[-1], V((0, 0, 0))) / n
    for j in range(n): k = (j + 1) % n; M.cara([ix[-1][j], ix[-1][k], pu], 'marfil', (an[-1][j] + an[-1][k]) / 2 - cc)

# ================================================= vestido: cuerpo, peto, cuello y volantes
TOR = [(.800, .0960, .0900, .002), (.840, .0940, .0880, .002), (.890, .0965, .0895, .000), (.940, .1000, .0920, -.002), (.985, .1010, .0900, .000), (1.015, .0940, .0800, .002), (1.040, .0720, .0620, .003), (1.056, .0460, .0440, .003)]; AT = [-60, -38, -18, 0, 18, 38, 60, 88, 118, 150, 180, 210, 242, 272]
GT = [[V((x, y + yc, z)) for a in AT for x, y in (se(rad(a), rx, ry, 2.2),)] for z, (rx, ry, yc) in zip((.800, .845, .900, .950, .990, 1.020, 1.042, 1.056), pchip(TOR, (.800, .845, .900, .950, .990, 1.020, 1.042, 1.056)))]
M.linea = 1.0; M.pieza = 'vestido_cuerpo'; ZP = P.zona('peto', (512, 768, 704, 1024), [r[:7] for r in GT], False, 'blanco'); f0 = len(M.f); M.tubo(GT, w_tronco, lambda i, j: None if j < 6 else 'azul', uvf=lambda p, i, j: ZP.uv(p, i, min(j, 6)), tapa0=False); M.facetar(f0, .05, 3)
X, Y, Z = ZP.puntos(); A = np.abs(X); C = lienzo(X, BLANCO)
for t in ([(.056, 1.04), (.062, 1.04), (.066, .80), (.060, .80)], [(.030, .98), (.035, .98), (.030, .80), (.026, .80)], [(.0, .855), (.040, .872), (.078, .862), (.078, .846), (.0, .842)]): C = tinta(C, poligono(A, Z, t), '#dccfd2')
for l in ([(.0640, 1.05), (.0665, .80)], [(.0345, .985), (.0300, .84)]): C = tinta(C, trazo(A, Z, l, .0011, .0011), '#a493a8')
C = tinta(C, trazo(X, Z, [(.0, 1.03), (.0, .84)], .0009, .0009), '#b9aab8'); P.pinta(ZP, C)
M.pieza = 'botones'
for z in (.968, .915): M.esfera((0, -.0945 - .001 * (z > .95), z), (.0088, .0052, .0088), w_tronco, 'boton', ejes=(V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))), seg=6, ani=3)
M.pieza = 'cuello_blanco'; M.linea = .55; AQ = [10, 30, 58, 90, 124, 158, 202, 236, 270, 302, 330, 350]      # cuello con pico abierto al frente
an = []
for a in AQ: f = math.cos(rad(a)); xi, yi = se(rad(a), .0385, .0370, 2); xo, yo = se(rad(a), .0800 + .004 * f, .0760 + .010 * f, 2.1); an.append([V((xi, yi + .001, 1.068)), V((xo, yo + .002, 1.030 - .010 * max(0, f) ** 3)), V((xo * .95, yo * .95 + .002, 1.024 - .010 * max(0, f) ** 3))])
ix = M.tubo(an, lambda p, i, j: {'pecho': 1.0} if j else {'pecho': .6, 'cuello': .4}, 'blanco'); M.linea = 1.0
for r in ix: M.li[r[0]] = 0
M.pieza = 'mono_cuello'; mono(M, (0, -.088, 1.008), (1, 0, 0), (0, .10, 1), (0, -1, .10), .080, .034, .020, w_tronco, 'negro', dentro='negro_dentro', seg=6, sube=-.62, cintura=.40, nudo=(.17, .52, .50))
for s in (1, -1): cinta(M, [(s * .006, -.098, 1.000, .009), (s * .025, -.107, .945, .0170), (s * .044, -.107, .890, .0215)], (0, -1, .05), .005, w_tronco, 'negro', m=2)
M.pieza = 'volantes'
for s in (1, -1):      # tirantes con volante, por delante y por detras del hombro
    L = [(.074, -.060, .860), (.083, -.066, .895), (.086, -.066, .930), (.086, -.062, .962), (.083, -.054, .994), (.078, -.038, 1.022), (.074, -.012, 1.036), (.074, .016, 1.034), (.078, .042, 1.016), (.082, .060, .985), (.082, .068, .950)]; L = reparte([V((s * x, y, z)) for x, y, z in L], 15)
    volante(M, L, [V((s * .55, p.y * 9, max(0, p.z - .97) * 14)) for p in L], [V((s * 1, -.10 if p.y < 0 else .10, .12 - .5 * max(0, p.z - 1.0) * 10)) for p in L], .022, w_tronco, 'blanco', onda=.0055, grosor=.006)

# ================================================= falda, enagua y delantal
FAL = [(.822, .0975, .0920, .002), (.790, .1130, .1060, .003), (.720, .1620, .1500, .008), (.640, .2160, .2000, .014), (.560, .2620, .2440, .020), (.505, .2920, .2720, .024), (.450, .3200, .2980, .026)][::-1]; NF = 32


def fal(z, a, ex=0.0): rx, ry, yc = pchip(FAL, z)[0]; x, y = se(rad(a), rx + ex, ry + ex, 2.05); return V((x, y + yc, z))


def w_fal(p, i=0, j=0):
    a = math.degrees(math.atan2(p[0], -(p[1] - .01))) % 360 / 45; k = int(a) % 8; f = float(suave(0, 1, a - int(a))); t = float(suave(.825, .735, p[2])); return mez(('cadera', 1 - t), ('falda%d' % (k + 1), t * (1 - f)), ('falda%d' % ((k + 1) % 8 + 1), t * f))


pli = lambda a, z: (.0125 * math.cos(rad(a) * 16) + .0045 * math.cos(rad(a) * 5 + 1) + .003) * float(suave(.80, .50, z)); M.pieza = 'falda'; f0 = len(M.f); M.linea = .9
GF = [[fal(z, a, pli(a, z)) for j in range(NF) for a in (360 * j / NF,)] for z in (.822, .770, .690, .610, .556, .543, .510)]; M.tubo(GF, w_fal, lambda i, j: 'oro' if i == 4 else 'azul', tapa0=False, tapa1=False); M.facetar(f0, .05, 6)
M.pieza = 'enagua'; M.linea = .7; NE = 56; p0 = [fal(.550, 360 * j / NE, -.034) for j in range(NE)]; p1 = [fal(.466 + .004 * math.sin(j * 1.3), 360 * j / NE, .008) for j in range(NE)]; fu_ = [V((p.x, p.y - .02, .12)).normalized() for p in p0]; volante(M, p0, fu_, [b - a for a, b in zip(p0, p1)], lambda i: (p1[i] - p0[i]).length, w_fal, 'blanco', onda=.0125, grosor=.012, cerrado=True)
# delantal: hoja redondeada sobre la falda y su volante
AB_ = [(.822, .0900), (.780, .1180), (.720, .1450), (.665, .1600), (.625, .1580)]; M.pieza = 'delantal'; NU = 9; exA = lambda z: float(np.interp(z, [.56, .62, .72, .82], [.026, .024, .016, .010]))


def sobre(x, z, ex=0.0):
    rx, ry, yc = pchip(FAL, z)[0]; a = math.degrees(math.asin(max(-1, min(1, x / (rx + ex))))); return fal(z, a, ex)


def del_p(i, u, ex=0.0): z, w = AB_[i]; c = i / 4; z = z - .036 * c ** 3 * (1 - abs(u) ** 2.4) - .002; return sobre(w * u, z, exA(z) + ex)


GD = [[del_p(i, 2 * j / (NU - 1) - 1) for j in range(NU)] for i in range(5)]; ZD = P.zona('delantal', (704, 768, 960, 1024), GD, False, 'blanco'); M.linea = 0; ix = [[M.vert(p, w_fal(p)) for p in r] for r in GD]
for i in range(4):
    for j in range(NU - 1): k = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)); M.cara([ix[a][b] for a, b in k], None, V((GD[i][j].x, -1, .4)), [ZD.uv(None, a, b) for a, b in k])
X, Y, Z = ZD.puntos(); C = lienzo(X, BLANCO)
for t in ([(-.020, .822), (.012, .822), (.030, .700), (.006, .640), (-.004, .700)], [(-.070, .815), (-.055, .815), (-.090, .700), (-.110, .660)], [(.060, .815), (.075, .815), (.125, .690), (.098, .650)], [(-.030, .800), (-.045, .800), (-.055, .690), (-.038, .640)], [(-.012, .770), (.0, .752), (.014, .770), (.0, .738)]): C = tinta(C, poligono(X, Z, t), '#e0d4d6')
C = tinta(C, borde(.0022 - np.minimum(np.minimum(ZD.J, 8 - ZD.J) * .040 + (ZD.I < .9) * .0, (4 - ZD.I) * .038)), '#8f7f98'); P.pinta(ZD, C)
NB_ = 46; B = [del_p(i, -1, -.001) for i in range(4)] + [del_p(4, u, -.001) for u in np.linspace(-1, 1, 9)] + [del_p(i, 1, -.001) for i in range(3, -1, -1)]; B = reparte(B, NB_); cen = V((0, 0, .735)); fu_ = [V((p.x * 1.1, p.y - .01, .055)).normalized() for p in B]; ba = []
for i, p in enumerate(B): t = (B[min(i + 1, NB_ - 1)] - B[max(i - 1, 0)]).normalized(); d = t.cross(fu_[i]).normalized(); d = d if d.dot(p - cen) > 0 else -d; ba.append(d)
M.pieza = 'delantal_volante'; M.linea = .7; volante(M, B, [f + d * .10 for f, d in zip(fu_, ba)], [d + f * .10 for f, d in zip(fu_, ba)], lambda i: .040 * min(1, .35 + i / 7, .35 + (NB_ - 1 - i) / 7), w_fal, 'blanco', onda=.0085, grosor=.010); M.linea = 1.0
M.pieza = 'cinto_blanco'; M.tubo([[V((x, y + .002, z)) for j in range(16) for x, y in (se(TAU * j / 16, r, r * .945, 2.2),)] for z, r in ((.8130, .1000), (.8160, .1050), (.8500, .1015), (.8530, .0955))], lambda p, i=0, j=0: mez(('cadera', .55), ('torso', .45)), 'blanco', tapa0=False, tapa1=False)
M.pieza = 'mono_delantal'; mono(M, (0, .104, .835), (-1, 0, 0), (0, -.1, 1), (0, 1, .1), .080, .036, .018, lambda *_: mez(('cadera', .6), ('torso', .4)), 'blanco', seg=4, sube=-.15, cintura=.45)
for s in (1, -1): cinta(M, [(s * .012, .112, .825, .012), (s * .045, .165, .745, .024), (s * .062, .222, .650, .028)], (0, 1, .5), .005, w_fal, 'blanco', m=2, muesca=.012)
# cadena con cruz
M.pieza = 'cadena'; A0, A1, BAJA = V((-.092, 0, .812)), V((.096, 0, .812)), V((.047, 0, .716)); M.linea = .5; pts = [A0.lerp(BAJA, t) + V((0, 0, -.030 * math.sin(math.pi * t) * (1 - .35 * t))) for t in np.linspace(0, 1, 15)] + [BAJA.lerp(A1, t) + V((0, 0, -.016 * math.sin(math.pi * t))) for t in np.linspace(0, 1, 11)[1:]]; NK = 23; pts = reparte([sobre(p.x, p.z, exA(p.z) + .006) for p in pts], NK)
for i, p in enumerate(pts):
    t = (pts[min(i + 1, NK - 1)] - pts[max(i - 1, 0)]).normalized(); o = V((p.x, p.y - .01, .05)).normalized(); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); w = w_fal(p); ix = [M.vert(q, w) for q in (p - t * .0072, p + l * .0062, p + o * .0062, p - l * .0062, p - o * .0040, p + t * .0072)]
    for j in range(4): k = (j + 1) % 4; c = [V(M.v[ix[1 + j]]), V(M.v[ix[1 + k]])]; n = (c[0] + c[1]) / 2 - p; M.cara([ix[0], ix[1 + j], ix[1 + k]], 'oro', n - t * .004); M.cara([ix[1 + j], ix[1 + k], ix[5]], 'oro', n + t * .004)
pc = min(pts, key=lambda p: p.z); M.pieza = 'cruz'; M.linea = .8; ab = (sobre(pc.x + .006, pc.z - .080, exA(pc.z - .080) + .010) - pc).normalized(); o = V((pc.x, pc.y - .01, .10)); o = (o - ab * o.dot(ab)).normalized(); l = o.cross(ab); l = l if l.x > 0 else -l; cz = pc + o * .003 + ab * .006; a, b = .0072, .0285      # cuelga acostada sobre el delantal
M.placa([(-a, 0), (-a, -.022), (-b, -.022), (-b, -.0365), (-a, -.0365), (-a, -.082), (a, -.082), (a, -.0365), (b, -.0365), (b, -.022), (a, -.022), (a, 0)], cz, l, -ab, o, .009, lambda *_: {'cruz': 1.0}, 'oro', bisel=0); M.linea = 1.0
CRUZ, CRUZ2 = cz, cz + ab * .080

# ================================================= mangas, brazos y manos
HOM = V((.098, .012, 1.012)); ANG = 40; DIR_ = V((math.sin(rad(ANG)), 0, -math.cos(rad(ANG)))); TB, TA = .172, .150


def w_brazo(q, t):
    a = float(suave(-.045, .030, t)); b = float(suave(TB - .030, TB + .030, t)); c = float(suave(TB + TA - .012, TB + TA + .010, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - b)), ('antebrazo' + q, a * b * (1 - c)), ('mano' + q, a * b * c))


MANOS = {}
for s, q in S2:
    S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); up = V((-s * DIR_.z, 0, s * s * DIR_.x)); fr = V((0, -1, 0)); en = lambda t, x=0.0, y=0.0, S=S, d=d, up=up: S + d * t + up * x + fr * y; tt = lambda p, S=S, d=d: (V(p) - S).dot(d); wb = lambda p, i=0, j=0, q=q, tt=tt: w_brazo(q, tt(p))
    M.pieza = 'manga' + quita(q); NM = 9; f0 = len(M.f); M.tubo([[en(t + jit(.004), sube + r * math.cos(TAU * j / NM + .3) * (1 + jit(.04)), r * .95 * math.sin(TAU * j / NM + .3) * (1 + jit(.04))) for j in range(NM)] for t, r, sube in ((-.040, .040, .004), (-.012, .066, .012), (.032, .0775, .012), (.074, .0720, .004), (.104, .0500, .0))], wb, 'azul'); M.facetar(f0, .05, 11 + s, .7)
    NR = 18; pts = [en(.100, .0480 * math.cos(TAU * j / NR), .0480 * math.sin(TAU * j / NR)) for j in range(NR)]; o_ = [(p - en(.100)).normalized() for p in pts]; M.pieza = 'puno' + quita(q); volante(M, pts, o_, [d + o * .50 for o in o_], .031, wb, 'blanco', onda=.0050, grosor=.007, cerrado=True)
    M.pieza = 'brazo' + quita(q); M.liso = True; NB = 8; ix = M.tubo([[en(t, ra * math.cos(TAU * j / NB + .39), rb * math.sin(TAU * j / NB + .39)) for j in range(NB)] for t, ra, rb in ((.080, .0330, .0330), (.130, .0345, .0345), (TB, .0320, .0330), (TB + .040, .0330, .0335), (TB + .095, .0290, .0290), (TB + TA, .0225, .0215))], wb, 'piel', tapa0=False, tapa1=False); M.li[ix[-1][0]:ix[-1][-1] + 1] = [0] * NB
    M.pieza = 'mano' + quita(q); mano(M, q, lambda t, x, y, en=en: en(TB + TA + t, x, y), d, up, fr, .80, 'piel', wb, HU=MANOS); M.liso = False

# ================================================= piernas con medias a rayas
CAD, ROD, TOB = V((.066, .0, .560)), V((.074, -.004, .326)), V((.080, .004, .095)); M.pieza = 'medias'; M.liso = True
PIE_ = [(.590, .0540, .0560), (.500, .0535, .0550), (.420, .0500, .0520), (.362, .0480, .0500), (.326, .0470, .0490), (.290, .0465, .0480), (.235, .0460, .0470), (.180, .0440, .0450)]; NL = 10


def eje_p(z): return CAD.lerp(ROD, (CAD.z - z) / (CAD.z - ROD.z)) if z > ROD.z else ROD.lerp(TOB, (ROD.z - z) / (ROD.z - TOB.z))


def w_pierna(p, i=0, j=0):
    q = '.L' if p[0] > 0 else '.R'; m = float(suave(.62, .53, p[2])); k = float(suave(.362, .290, p[2])); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))


ani = lambda s: [[V((s * (c.x + rx * math.sin(TAU * j / NL)), c.y - ry * math.cos(TAU * j / NL), z)) for j in range(NL)] for z, rx, ry in PIE_ for c in (eje_p(z),)]
ZL = P.zona('medias', (704, 512, 896, 768), ani(1), True, 'blanco')
for s in (1, -1): M.tubo(ani(s), w_pierna, None, uvf=ZL.uv, tapa0=False, tapa1=False)
X, Y, Z = ZL.puntos(); C = lienzo(X, BLANCO); a = np.degrees(np.arctan2(X - .075, -Y)); C = tinta(C, borde(.0155 - np.abs(((Z - .4640 + .0025 * np.cos(np.radians(a * 3))) % .0620) - .0155)), '#33262f'); P.pinta(ZL, C); M.liso = False
# las medias siguen hasta el tobillo por dentro de la bota: asi tapan la pierna entera con cualquier zapato
tobillos(M, eje_p, PIE_[-1], (ROD.lerp(TOB, .85).z - .004, .0300, .0310), (.085, .145), 'blanco', NL)
M.pieza = 'pololos'; f0 = len(M.f); NB = 12; M.tubo([[V((r * math.sin(TAU * j / NB) * 1.12, -r * .95 * math.cos(TAU * j / NB) + .002, z)) for j in range(NB)] for z, r in ((.800, .088), (.700, .112), (.600, .122), (.535, .118), (.505, .095))], lambda p, i=0, j=0: mez(('cadera', .35 + .65 * float(suave(.52, .64, p[2]))), ('muslo.L', .65 * float(suave(.64, .52, p[2]) * suave(-.03, .05, p[0]))), ('muslo.R', .65 * float(suave(.64, .52, p[2]) * suave(.03, -.05, p[0])))), 'blanco', tapa0=False)

# ================================================= botas con piel y agujetas
YAW = 16; suela_f = lambda f: .040 + .006 * float(suave(.12, -.02, f)); PF = [(-.078, .026, .098), (-.066, .044, .120), (-.036, .053, .140), (.004, .055, .150), (.040, .056, .144), (.070, .058, .128), (.094, .061, .114), (.098, .064, .118), (.128, .066, .112), (.152, .060, .100), (.168, .046, .080)]
ZB = None; BOTA = {}
for s, q in S2:
    yaw = rad(YAW * s); fd_ = V((math.sin(yaw), -math.cos(yaw), 0)); la = V((math.cos(yaw), math.sin(yaw), 0)); O = V((s * TOB.x, TOB.y, 0)); en = lambda f, l, z, O=O, fd_=fd_, la=la: O + fd_ * f + la * l + V((0, 0, z)); M.pieza = 'bota' + quita(q)
    wp = lambda p, i=0, j=0, q=q, O=O, fd_=fd_: (lambda k, t: mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k)))(float(suave(.085, .145, p[2])), float(suave(.052, .104, (V(p) - O).dot(fd_)))); an = []
    for f, w, h in PF: b = suela_f(f); k = h - b; an.append([en(f, l, z) for l, z in ((-w * .94, b), (-w, b + k * .45), (-w * .80, b + k * .84), (-w * .30, h), (w * .30, h), (w * .80, b + k * .84), (w, b + k * .45), (w * .94, b))])
    f0 = len(M.f); M.tubo(an, wp, 'bota')
    CAN = [(.105, .0585, .0600, .000), (.150, .0580, .0590, .000), (.190, .0590, .0600, .002), (.215, .0600, .0610, .002)]; NC = 12; gc = [[en(r * math.cos(rad(a)) - dy + (.010 * float(suave(.17, .10, z)) * max(0, math.cos(rad(a)))), r * math.sin(rad(a)), z) for j in range(NC) for a in (360 * j / NC - 180,) for r in (1 / math.hypot(math.sin(rad(a)) / rx, math.cos(rad(a)) / ry),)] for z, rx, ry, dy in CAN]
    if ZB is None: ZB = P.zona('cana', (512, 512, 704, 768), gc, True, 'bota')
    M.tubo(gc, wp, None, uvf=(ZB.uv if s > 0 else lambda p, i, j: ZB.uv(p, i, NC - j)), tapa0=False, tapa1=False); M.facetar(f0, .06, 41, .8)
    M.pieza = 'suela' + quita(q); fs = [-.086, -.074, -.036, -.012, .006, .040, .070, .096, .134, .160, .178]; w = [.024, .046, .058, .058, .058, .060, .063, .070, .071, .062, .042]; ct = [(f, x) for f, x in zip(fs, w)] + [(f, -x) for f, x in list(zip(fs, w))[::-1]]; arco = lambda f: .016 if -.02 < f < .05 else 0
    M.tubo([[en(f, l * .97, arco(f)) for f, l in ct], [en(f * 1.004, l * 1.02, suela_f(f) - .002) for f, l in ct], [en(f * .97, l * .95, suela_f(f) + .006) for f, l in ct]], wp, 'suela', tapa1=False)
    M.pieza = 'piel_bota' + quita(q); NP = 16; an = []; M.linea = .8      # vuelta de piel con picos, mas corta por delante
    for i, (z, r) in enumerate(((.200, .064), (.190, .0790), (.222, .0880), (.262, .0880), (.297, .0760), (.288, .050))): an.append([en(r * math.cos(a) * (1 + jit(.04)) + .002, r * math.sin(a) * (1 + jit(.04)), z + (.024 if i < 2 else .010 if i == 2 else -.006 if i == 3 else -.020) * max(0, math.cos(a)) ** 3 + (.0095 * (-1) ** j if i in (1, 4) else jit(.007) if i in (2, 3) else 0)) for j in range(NP) for a in (TAU * j / NP + (i % 2) * .19,)])
    f0 = len(M.f); M.tubo(an, lambda p, i=0, j=0, q=q: {'pierna' + q: 1.0}, 'pelito', tapa0=False, tapa1=False); M.facetar(f0, .05, 17 + s, .5)
    M.pieza = 'agujetas' + quita(q); M.linea = .6; wl = lambda p, i=0, j=0, q=q: {'pierna' + q: 1.0}; c = en(.0905, 0, .238)
    for l in (1, -1): M.lazo([c + la * (l * x) + V((0, 0, z)) + fd_ * y for x, z, y in ((.003, .002, 0), (.016, .010, .004), (.030, -.004, .004), (.027, -.026, -.002), (.012, -.020, .000))], fd_ + V((0, 0, .15)), .0036, wl, 'blanco', seg=3); M.manguera([c + la * (l * .003), c + la * (l * .010) + V((0, 0, -.030)) - fd_ * .004, c + la * (l * .015) + V((0, 0, -.062)) - fd_ * .012], .0034, wl, 'blanco', seg=3)
    M.esfera(c + fd_ * .003, .0065, wl, 'blanco', seg=5, ani=3); M.linea = 1.0
# lengueta oscura y agujetas cruzadas, pintadas al frente de la cana
X, Y, Z = ZB.puntos(); J = ZB.J; l_ = (J - 6) * 360 / 12 / 57.3 * .060; C = lienzo(X, '#b38d74'); cf = np.abs(l_) < .06      # l_: metros hacia los lados desde el frente
C = tinta(C, poligono(l_, Z, [(-.019, .24), (.019, .24), (.024, .105), (-.024, .105)]) * cf, '#7d5a4b')
for k in (-1, 1): C = tinta(C, trazo(l_, Z, [(k * .0205, .24), (k * .0255, .105)], .0011, .0011) * cf, '#4a2f2c')
for z in (.124, .150, .176):
    for k in (-1, 1): C = tinta(C, trazo(l_, Z, [(k * .0215, z), (-k * .0215, z + .026)], .0036, .0036) * cf, '#5a3d37'); C = tinta(C, trazo(l_, Z, [(k * .0215, z), (-k * .0215, z + .026)], .0024, .0024) * cf, '#fffdf8'); C = tinta(C, elipse(l_, Z, (k * .0225, z), .0036, .0036) * cf, '#fffdf8')
C = tinta(C, trazo(l_, Z, [(-.022, .116), (.022, .116)], .0024, .0024) * cf, '#fffdf8'); C = tinta(C, trazo(np.abs(l_) - .1885, Z, [(0, .24), (0, .105)], .0009, .0009), '#6b4a40'); P.pinta(ZB, C)

# ================================================= esqueleto
HU = {'raiz': ((0, 0, 0), (0, 0, .15), None), 'cadera': ((0, .004, .600), (0, .004, .760), 'raiz'), 'torso': ((0, .004, .760), (0, .002, .900), 'cadera'), 'pecho': ((0, .002, .900), (0, .002, 1.045), 'torso'), 'cuello': ((0, .002, 1.045), (0, -.004, 1.105), 'pecho'), 'cabeza': ((0, -.004, 1.105), (0, 0, 1.385), 'cuello')}
for s, q in S2:
    m = lambda v: (s * v[0], v[1], v[2]); S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); fx = lambda f, z: (s * TOB.x + s * math.sin(rad(YAW)) * f, TOB.y - math.cos(rad(YAW)) * f, z)
    HU.update({'hombro' + q: ((s * .025, .004, 1.020), S, 'pecho'), 'brazo' + q: (S, S + d * TB, 'hombro' + q), 'antebrazo' + q: (S + d * TB, S + d * (TB + TA), 'brazo' + q), 'mano' + q: (S + d * (TB + TA), S + d * (TB + TA + .060), 'antebrazo' + q)})
    HU.update({k: v for k, v in MANOS.items() if k.endswith(q)}); HU.update({'muslo' + q: (m(CAD), m(ROD), 'cadera'), 'pierna' + q: (m(ROD), m(TOB), 'muslo' + q), 'pie' + q: (m(TOB), fx(.078, .030), 'pierna' + q), 'puntera' + q: (fx(.078, .030), fx(.170, .030), 'pie' + q)})
    HU.update({'trencita' + q: ((s * .100, -.076, 1.070), (s * .113, -.110, .840), 'cabeza'), 'trenza1' + q: ((s * .150, .040, 1.120), (s * .270, .062, .910), 'cabeza'), 'trenza2' + q: ((s * .270, .062, .910), (s * .322, .054, .620), 'trenza1' + q)})
for k, f in enumerate(CADM):
    pu = [masa(f, z, -.07) for z in ZM]
    for i in range(3): HU['melena%d_%d' % (k + 1, i + 1)] = (pu[i], pu[i + 1], 'cabeza' if i == 0 else 'melena%d_%d' % (k + 1, i))
for k in range(8): HU['falda%d' % (k + 1)] = (fal(.805, 45 * k, -.012), fal(.480, 45 * k), 'cadera')
HU['cruz'] = (tuple(CRUZ), tuple(CRUZ2), 'falda1'); HU.update(FAZ.HU); P.HU = HU = {n: (tuple(h), tuple(t), p) for n, (h, t, p) in HU.items()}
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'alice_mueve.py'), encoding='utf-8').read(), 'alice_mueve.py', 'exec'))
P.guarda()

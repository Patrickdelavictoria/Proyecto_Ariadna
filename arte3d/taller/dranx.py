# Dranx (tora): chico con capucha de tigre, chaqueta a rayas, mochila cargada y cola. Medidas y colores sacados de sus dos laminas.
# Aqui F es "hacia delante" (y = -F); las medidas estan a la escala de la lamina y al final se agranda todo con escala.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personaje import *
from andar import *
from partes import *
from rostro import *

P = Personaje('dranx', 'Dranx', muestras=(896, 384, 1024, 512), escala=1.245); M = P.M
P.tonos('morado', ['#2b1a34', '#41294c', '#5a4067', '#6e547b', '#8a7094'], [0, .10, .34, .72, .93]); P.tonos('ambar', ['#9c612e', '#b97c33', '#d19b41', '#e3b257', '#f2cf80'], [0, .08, .27, .68, .92])
P.tonos('blanco', ['#a8979a', '#c8bab4', '#ddd4cc', '#ebe5de', '#f8f4ee'], [0, .08, .24, .50, .92]); P.tonos('crema', ['#a69389', '#c2b2a5', '#d6cabe', '#e4dcd2', '#f3ede4'], [0, .10, .30, .54, .92])
P.tonos('piel', *escalera([(0, '#ba7b65'), (.08, '#cb8f75'), (.20, '#daa387'), (.36, '#e4b596'), (.54, '#ecc6a7'), (.72, '#f2d1b2'), (.92, '#fae0c6')])); P.color('piel_bajo', '#dda487', 'piel'); P.tonos('piel_cuello', ['#a96a53', '#ba7c63', '#c98d72'], [0, .15, .45]); P.tonos('ojo', ['#cdbcc6', '#ffffff'], [0, .10], 1); P.color('tinta', '#241018', 'fija'); P.tonos('ceja', ['#2e1712', '#472519', '#633722'], [0, .30, .62]); P.tonos('plata', ['#7d7389', '#bfb7c6', '#f6f2f4'], [0, .15, .45], 1); P.tonos('pelo', ['#532f2a', '#7f4e34', '#a87245', '#c59457', '#e2ba78'], [0, .10, .34, .72, .93])
P.rampa('mechas', ['#7b5a60', '#b5928c', '#ebe3da', '#f6f0e6', '#ffffff'], [0, .06, .20, .74, .93]); P.tonos('pelo_raiz', ['#2a1b33', '#3a2745', '#4b3459', '#5d446c'], [0, .10, .34, .74])
P.tonos('mochila', ['#1e1128', '#2f1f3a', '#433050', '#574063', '#74597d'], [0, .10, .34, .72, .93]); P.tonos('forro', ['#1d0f1b', '#2a192a', '#3c2740'], [0, .20, .52]); P.color('oro', '#fbe6a0', 'oro')
P.tonos('peluche', ['#98603a', '#c28846', '#dfb064', '#eec786'], [0, .08, .30, .70]); P.tonos('negro', ['#1a0f1c', '#2b1c2d', '#403043'], [0, .3, .7]); P.rampa('rayas', ['#6a5260', '#a07f78', '#d8c0ab', '#eddfcc', '#ffffff'], [0, .08, .28, .68, .92], 3)
MORADO, AMBAR, BLANCO, CREMA, PIEL_V = '#6e5798', '#f3ca72', '#f8f4ee', '#f0e9df', '#ecc6a7'
lienzo = lambda X, c: np.ones((*X.shape, 3)) * srgb(c); rnd = np.random.default_rng(8); jit = lambda a: float(rnd.uniform(-a, a)); S2 = ((1, '.L'), (-1, '.R')); Q3 = lambda x, f, z: V((x, -f, z)); cab = lambda p, i=0, j=0: {'cabeza': 1.0}


def w_tronco(p, i=0, j=0):
    z = p[2]; a = suave(.80, .90, z); b = suave(.96, 1.06, z); return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b))


# ================================================= playera blanca (solo se ve por delante; por detras la tapa la chaqueta)
SH = [(1.216, .064, .062, .000, 0), (1.190, .112, .096, .000, .004), (1.130, .146, .128, -.002, 0), (1.060, .152, .134, -.004, 0), (.985, .154, .139, -.007, 0), (.915, .161, .148, -.012, 0), (.862, .170, .159, -.018, .018), (.828, .171, .160, -.020, .062), (.832, .163, .150, -.017, .066), (.798, .161, .146, -.015, .066)]
AS = [0, 15, 31, 49, 72, 104, 142, 180]; AS = AS + [-a for a in AS[-2:0:-1]]
M.pieza = 'playera'; f0 = len(M.f); an = []
for i, (z, rx, ry, yc, baja) in enumerate(SH):
    fila = []
    for a in AS: x, y = se(rad(a), rx, ry, 2.2); c = max(0, math.cos(rad(a))); g = .0035 if 2 <= i <= 6 else 0; fila.append(V((x + jit(g), y + yc + jit(g), z - baja * c ** 1.5 + jit(g * 2) - (.012 * c ** 6 if i == 0 else 0))))
    an.append(fila)
M.tubo(an, w_tronco, 'blanco', tapa0=False, tapa1=False); M.facetar(f0, .05, 5, .7)
M.pieza = 'cuello'; M.liso = True; M.tubo([[V((r * math.sin(TAU * j / 9), -r * .95 * math.cos(TAU * j / 9) + y, z)) for j in range(9)] for z, y, r in ((1.170, .002, .047), (1.225, -.012, .040))] + [[V((.040 * math.sin(TAU * j / 9), -.038 * math.cos(TAU * j / 9) + y, z - b * math.cos(TAU * j / 9) - b * .5 * math.sin(TAU * j / 9))) for j in range(9)] for z, y, b in ((1.262, -.019, .016), (1.346, -.036, 0))], lambda p, i, j: ({'pecho': 1}, mez(('pecho', .35), ('cuello', .65)), mez(('cuello', .7), ('cabeza', .3)), {'cabeza': 1})[i], lambda i, j: 'piel_cuello' if i == 2 else 'piel', tapa0=False, tapa1=False); P.limpias.add('cuello')      # arriba, la sombra de la quijada

CV = [((.030, -.052, 1.290), (.036, -.066, 1.248)), ((.060, .000, 1.284), (.082, .000, 1.244)), ((.053, .055, 1.263), (.076, .080, 1.227)), ((.029, .084, 1.240), (.043, .115, 1.194)), ((.0, .098, 1.222), (.0, .130, 1.166))]; CV = CV + [((-a[0], *a[1:]), (-b[0], *b[1:])) for a, b in CV[-2::-1]]
M.pieza = 'cuello_playera'; M.liso = False; M.linea = .7; M.lamina([[Q3(*a).lerp(Q3(*b), u) for a, b in CV] for u in (0, 1)], .009, lambda p, i, j: mez(('pecho', .72), ('cuello', .28)) if i == 0 else {'pecho': 1.0}, 'blanco', signo=1); M.linea = 1.0

# ================================================= chaqueta abierta, con vivo blanco en el borde
CHA = [(1.234, .112, .092, .012, .066, 2.1), (1.218, .152, .112, .008, .072, 2.2), (1.190, .180, .126, .004, .076, 2.4), (1.145, .190, .137, .000, .077, 2.6), (1.075, .186, .143, -.002, .077, 2.7), (.995, .182, .146, -.004, .077, 2.6), (.935, .182, .149, -.005, .080, 2.5), (.880, .186, .153, -.005, .118, 2.4), (.832, .192, .155, -.004, .158, 2.4)]; NA = 19


def chaq(z, c, ex=0.0):
    """Punto de la chaqueta a la altura z; c va de 0 (borde derecho) a 1 (borde izquierdo) dando la vuelta por la espalda."""
    rx, ry, yc, o, n = pchip(CHA[::-1], z)[0]; a0 = math.asin(min(1, o / rx) ** (n / 2)); A = a0 + c * (TAU - 2 * a0); x, y = se(-A, rx + ex, ry + ex, n); return V((x, y + yc, z)), math.degrees(A)


def w_chaq(p, i=0, j=0):
    w = w_tronco(p); q = '.L' if p[0] > 0 else '.R'; h = float(suave(.085, .19, abs(p[0])) * suave(1.03, 1.17, p[2])) * .62; b = float(suave(.14, .19, abs(p[0])) * suave(.98, 1.05, p[2]) * suave(1.20, 1.12, p[2])) * .14; return mez(*[(k, x * (1 - h - b)) for k, x in w.items()], ('hombro' + q, h), ('brazo' + q, b))


M.pieza = 'chaqueta'; f0 = len(M.f); G = []
for i, r in enumerate(CHA):
    fila = []
    for j in range(NA): p, A = chaq(r[0], j / (NA - 1)); g = .004 if 2 <= i <= 7 and 0 < j < NA - 1 else 0; fila.append(p + V((jit(g), jit(g), jit(g * 2) - (.014 * max(0, -math.cos(rad(A))) if i == 8 else 0))))
    G.append(fila)
M.lamina(G, .009, w_chaq, ('morado', lambda i, j: 'morado' if i < 2 else 'blanco', lambda i, j: 'morado' if i == 0 and 0 < j < NA - 1 else 'blanco'), signo=-1)      # junto al cuello, borde morado: el blanco asomaba a picos; M.facetar(f0, .05, 5, .8)

M.pieza = 'vivo'; M.linea = .5
for s, q in S2:
    e_ = lambda c: c if s < 0 else 1 - c; M.manguera([chaq(z, e_(c), .001)[0] + V((0, -.001, b)) for z, c, b in ((1.190, 0, 0), (1.110, 0, 0), (1.020, 0, 0), (.940, 0, 0), (.905, 0, 0), (.870, 0, 0), (.842, .004, 0), (.834, .040, -.004), (.832, .100, -.003), (.832, .170, 0))], [(.0052, .0062)] * 10, w_chaq, 'blanco', seg=4, eje=(1, 0, 0), fase=.785)
M.linea = 1.0

# ================================================= mangas anchas con rayas de tigre
HOM = V((.146, .0, 1.148)); ANG = 38; DIR_ = V((math.sin(rad(ANG)), 0, -math.cos(rad(ANG)))); TB, TA = .252, .212
MAN = [(-.070, .046, .056, .006), (-.045, .076, .084, .008), (.010, .086, .094, .004), (.065, .081, .092, .0), (.125, .076, .088, .0), (.175, .080, .092, .0), (.225, .092, .102, .0), (.270, .086, .098, .0), (.315, .096, .106, .0), (.362, .088, .096, .0), (.402, .072, .077, .0), (.430, .061, .063, .0), (.462, .057, .058, .0), (.466, .047, .048, .0)]; NM = 9


def w_brazo(q, t):
    a = float(suave(-.06, .045, t)); b = float(suave(TB - .05, TB + .05, t)); c = float(suave(TB + TA - .012, TB + TA + .010, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - b)), ('antebrazo' + q, a * b * (1 - c)), ('mano' + q, a * b * c))


MANOS = {}; ZM_ = None
for s, q in S2:
    S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); up = V((-s * DIR_.z, 0, s * s * DIR_.x)); fr = V((0, -1, 0)); en = lambda t, x=0.0, y=0.0, S=S, d=d, up=up: S + d * t + up * x + fr * y; tt = lambda p, S=S, d=d: (V(p) - S).dot(d); wb = lambda p, i=0, j=0, q=q, tt=tt: w_brazo(q, tt(p))
    M.pieza = 'manga' + quita(q); r2 = np.random.default_rng(3); k_ = lambda a: float(r2.uniform(-a, a))      # las dos mangas, iguales en espejo
    an = [[en(t + (k_(.011) if 2 <= i <= 9 else 0), sube + (ra + (k_(.006) if 1 < i < 11 else 0)) * math.cos(TAU * j / NM), (rb + (k_(.006) if 1 < i < 11 else 0)) * math.sin(TAU * j / NM)) for j in range(NM)] for i, (t, ra, rb, sube) in enumerate(MAN)]
    if ZM_ is None: ZM_ = P.zona('manga', (768, 768, 1024, 1024), an, True, 'rayas')
    f0 = len(M.f); M.tubo(an, wb, lambda i, j: None if i < 12 else 'forro', uvf=ZM_.uv); M.facetar(f0, .06, 12, .75)
    M.pieza = 'mano' + quita(q); M.liso = True; mano(M, q, lambda t, x, y, en=en: en(TB + TA + t - .012, x, y), d, up, fr, .84, 'piel', wb, HU=MANOS); M.liso = False
ZM_.puntos(); G_ = (360 * ZM_.J / NM + 180) % 360 - 180; T_ = np.interp(ZM_.I, range(len(MAN)), [r[0] for r in MAN]); C = lienzo(G_, AMBAR); aG = np.abs(G_)


def raya(C, t0, w, sube, a0=-181, a1=181, punta=.35, c=MORADO, curva_=0.0):
    """Raya de tigre alrededor de la manga: t0 en la cara de fuera; sube: cuanto baja al alejarse de ella; entre los angulos a0 y a1, afilada en las puntas."""
    u = np.clip((G_ - a0) / (a1 - a0), 0, 1); e = np.minimum(1, np.minimum(u, 1 - u) / punta) if a1 - a0 < 360 else 1.0; return tinta(C, borde(w * e - np.abs(T_ - t0 - sube * aG - curva_ * np.sin(np.radians(G_ * 2)))) * ((G_ >= a0) & (G_ <= a1)), c)


C = tinta(C, borde(.022 + .00100 * aG - T_), MORADO)
for t0, w, su, a0, a1 in ((.112, .0220, .00086, -181, 128), (.150, .0170, .00070, 62, 181), (.196, .0210, .00060, -112, 181), (.214, .0170, .00052, -181, -58), (.272, .0190, .00040, -181, 104), (.268, .0160, .00046, 36, 181), (.332, .0150, .00026, -120, 181), (.322, .0120, .00034, -181, -52)): C = raya(C, t0, w, su, a0, a1)
for t0, w in ((.378, .0100), (.414, .0088), (.452, .0125)): C = tinta(C, borde(w - np.abs(T_ - t0)), MORADO)
P.pinta(ZM_, C)

# ================================================= pantalon cargo, holgado y con pliegues en zigzag
NP = 16; PEL = [(.850, .140, .116, -.004), (.780, .158, .126, -.004), (.715, .174, .133, -.003), (.660, .187, .138, -.002), (.622, .194, .141, -.001)]
GP = [[V((*(lambda e: (e[0], e[1] + yc))(se(TAU * j / NP, rx, ry, 2.25)), z)) for j in range(NP)] for z, rx, ry, yc in PEL]
ENT = [Q3(0, .080, .612), Q3(0, .000, .594), Q3(0, -.080, .614)]; AP = [-38, -10, 16, 44, 80, 114, 143, 170, 204, 240, 270, 300]
PIE_ = [(.575, .106, .000, .098, .122, .002), (.515, .120, .000, .101, .120, .005), (.455, .126, -.002, .099, .115, .006), (.398, .131, -.003, .101, .115, .010), (.344, .138, -.005, .111, .122, .014), (.302, .143, -.003, .101, .111, .010), (.270, .147, .000, .088, .096, .006), (.236, .150, .001, .101, .108, .012), (.206, .149, .008, .086, .086, .005), (.180, .148, .012, .068, .070, .002)]


def pierna(s):
    G = [[GP[-1][(j if s > 0 else -j) % NP] for j in range(9)] + ENT[::-1]]; r2 = np.random.default_rng(31); g_ = lambda a: float(r2.uniform(-a, a))
    for i, (z0, cx, cy, rx, ry, dz) in enumerate(PIE_):
        fila = []
        for k, a in enumerate(AP): sn, cs = math.sin(rad(a)), math.cos(rad(a)); r = rx if sn > 0 else min(rx, cx - .008); g = .005 if 0 < i < 9 else 0; fila.append(V((s * (cx + r * sn + g_(g)), cy - ry * cs + g_(g), z0 + dz * (1 if (k + i) % 2 else -1) + g_(g * 1.4))))
        G.append(fila)
    return G


def w_pant(p, i=0, j=0, lado=0):
    x, y, z = p; q = '.L' if (lado or x) > 0 else '.R'; m = float(suave(.76, .58, z) * suave(-.01, .09, abs(x))); m = max(m, float(suave(.60, .54, z))); k = float(suave(.450, .345, z)); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))


def teje(G, ix, mat, eje):
    for i in range(len(G) - 1):
        n = len(G[0])
        for j in range(n): k = (j + 1) % n; c = (G[i][j] + G[i][k] + G[i + 1][k] + G[i + 1][j]) / 4; e = eje(i); M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], mat, V((c.x - e[0], c.y - e[1], 0)))


M.pieza = 'pantalon'; GL, GR = pierna(1), pierna(-1); f0 = len(M.f); ip = [[M.vert(p, w_pant(p)) for p in r] for r in GP]; ie = [M.vert(p, mez(('cadera', .7), ('muslo.L', .15), ('muslo.R', .15))) for p in ENT]; teje(GP, ip, 'crema', lambda i: (0, 0))
for s, G in ((1, GL), (-1, GR)):
    ii = [[ip[-1][(j if s > 0 else -j) % NP] for j in range(9)] + ie[::-1]] + [[M.vert(p, w_pant(p, lado=s)) for p in r] for r in G[1:]]; teje(G, ii, 'crema', lambda i, s=s: (s * .10, 0) if i == 0 else (s * PIE_[min(i, 9)][1], PIE_[min(i, 9)][2]))
M.facetar(f0, .05, 21, .85)

# ================================================= insignias de tigre
ZN = P.zona('insignia', (320, 384, 448, 512), [[V((-1.2, 0, -1.2)), V((1.2, 0, -1.2))], [V((-1.2, 0, 1.2)), V((1.2, 0, 1.2))]], False, 'ambar'); X, _, Z = ZN.puntos(); A = np.abs(X); C = lienzo(X, '#f2cf80'); C = tinta(C, elipse(X, Z, (0, -.42), .52, .36), '#fff8ec'); C = tinta(C, elipse(A, Z, (.42, .12), .15, .19), '#2c1620'); C = tinta(C, elipse(A, Z, (.38, .19), .05, .06), '#ffffff')
C = tinta(C, poligono(X, Z, [(-.15, -.14), (.15, -.14), (.0, -.32)]), '#3a1c22')
for l, w in (([(.0, -.30), (.0, -.44), (.20, -.55), (.34, -.44)], .040), ([(.62, -.05), (.95, .02)], .050), ([(.62, -.25), (.92, -.28)], .050)): C = tinta(C, trazo(A, Z, l, w), '#5a2c22')
for l in ([(-.09, .85), (.09, .85), (.0, .38)], [(.24, .82), (.44, .74), (.26, .46)]): C = tinta(C, poligono(A if l[0][0] > 0 else X, Z, l), '#6e4a2a')
P.pinta(ZN, C); CIN = [(0, -1), (.68, -.76), (1, -.12), (.97, .98), (.42, .78), (-.42, .78), (-.97, .98), (-1, -.12), (-.68, -.76)]


def insignia(c, ex, ez, rx, ry, peso, grosor=.012):
    """Cabeza de tigre dorada. ez: hacia donde mira."""
    ez = V(ez).normalized(); ex = V(ex); ex = (ex - ez * ex.dot(ez)).normalized(); ey = ez.cross(ex); ey = ey if ey.z > 0 else -ey; n = len(CIN); at = [M.vert(c + ex * (x * rx) + ey * (y * ry), peso()) for x, y in CIN]; ad = [M.vert(c + ex * (x * rx * .94) + ey * (y * ry * .94) + ez * grosor, peso()) for x, y in CIN]; m = M.vert(c + ez * grosor * 1.7 - ey * ry * .1, peso())
    u = lambda x, y: (320 + 64 + x * 50, 384 + 64 + y * 50)
    for j in range(n): k = (j + 1) % n; M.cara([at[j], at[k], ad[k], ad[j]], 'mochila', ex * (CIN[j][0] + CIN[k][0]) + ey * (CIN[j][1] + CIN[k][1])); M.cara([ad[j], ad[k], m], None, ez, [u(*CIN[j]), u(*CIN[k]), u(0, -.1)])


def disco(c, ex, ez, r, peso, grosor=.010, n=12):
    """Insignia redonda: canto oscuro y cara de tigre."""
    ez = V(ez).normalized(); ex = V(ex); ex = (ex - ez * ex.dot(ez)).normalized(); ey = ez.cross(ex); ey = ey if ey.z > 0 else -ey; cs = [(math.cos(TAU * j / n), math.sin(TAU * j / n)) for j in range(n)]; an = [[M.vert(c + ex * (x * q) + ey * (y * q) + ez * h, peso()) for x, y in cs] for q, h in ((r, 0), (r, grosor), (r * .83, grosor * 1.15))]; m = M.vert(c + ez * grosor * 1.5, peso()); u = lambda x, y: (320 + 64 + x * 46, 384 + 64 + y * 46 - 4)
    for j in range(n):
        k = (j + 1) % n; o = ex * (cs[j][0] + cs[k][0]) + ey * (cs[j][1] + cs[k][1]); M.cara([an[0][j], an[0][k], an[1][k], an[1][j]], 'mochila', o); M.cara([an[1][j], an[1][k], an[2][k], an[2][j]], 'mochila', ez); M.cara([an[2][j], an[2][k], m], None, ez, [u(*cs[j]), u(*cs[k]), u(0, 0)])


# ================================================= tenis altos de suela gruesa
TOB = V((.148, .004, .100)); ROD = V((.136, -.008, .392)); CAD_ = V((.092, .0, .672)); YAW = 18
PF = [(-.093, .026, .118), (-.083, .043, .162), (-.052, .050, .186), (-.012, .053, .192), (.030, .055, .178), (.066, .0565, .154), (.100, .058, .130), (.130, .0595, .113), (.164, .0575, .101), (.192, .047, .088), (.206, .030, .076)]; suela = lambda f: .060 + .008 * float(suave(.10, .0, f)) + .014 * float(suave(.0, -.07, f)); ZT = None


def tenis(s, q):
    global ZT
    yaw = rad(YAW * s); fd = V((math.sin(yaw), -math.cos(yaw), 0)); la = V((math.cos(yaw), math.sin(yaw), 0)); O = V((s * TOB.x, TOB.y, 0)); en = lambda f, l, z: O + fd * f + la * (l * s) + V((0, 0, z)); wp = lambda p, i=0, j=0: (lambda k, t: mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k)))(float(suave(.150, .215, p[2])) * .8, float(suave(.075, .135, (V(p) - O).dot(fd))))
    M.pieza = 'tenis' + quita(q); an = []      # columnas: de la suela de dentro, por encima, a la suela de fuera
    for f, w, h in PF: b = suela(f) - .006; k = h - b; an.append([en(f, l, z) for l, z in ((-w * .97, b), (-w, b + k * .42), (-w * .80, b + k * .82), (-w * .36, h), (w * .36, h), (w * .80, b + k * .82), (w, b + k * .42), (w * .97, b))])
    if ZT is None: ZT = P.zona('tenis', (192, 256, 448, 384), an, True, 'rayas')
    f0 = len(M.f); M.tubo(an, wp, None, uvf=ZT.uv); M.facetar(f0, .07, 41, .8)
    M.tubo([[en(rx * math.cos(TAU * j / 10) - .014, ry * math.sin(TAU * j / 10), z + (.016 * max(0, -math.cos(TAU * j / 10)) ** 4 if i in (1, 2) else 0)) for j in range(10)] for i, (z, rx, ry) in enumerate(((.150, .062, .049), (.192, .066, .052), (.198, .058, .044), (.165, .052, .038)))], wp, lambda i, j: 'morado' if i < 2 else 'forro', tapa0=False, tapa1=False)
    M.pieza = 'suela' + quita(q); fs = [-.106, -.094, -.052, -.030, .004, .036, .075, .118, .160, .194, .216, .222]; w = [.026, .046, .055, .056, .057, .058, .061, .0645, .063, .054, .036, .020]; ct = [(f, x) for f, x in zip(fs, w)] + [(f, -x) for f, x in list(zip(fs, w))[::-1]]; arco = lambda f: .022 if -.035 < f < .040 else 0
    M.tubo([[en(f * .985, l * .94, arco(f)) for f, l in ct], [en(f, l, arco(f) + .007 + .013 * float(suave(.12, .17, f)) + .004 * float(suave(-.05, -.09, f))) for f, l in ct], [en(f * 1.012, l * 1.03, suela(f) - .010 - .012 * (f > .2)) for f, l in ct], [en(f * .985, l * .97, suela(f) + .004 - .006 * (f > .2)) for f, l in ct]], wp, lambda i, j: 'mochila' if i == 0 else 'blanco', tapa1=False)
    M.pieza = 'lengueta' + quita(q); M.linea = .8; ej = (fd * -.50 + V((0, 0, .866))).normalized(); no = ej.cross(la * s); no = no if no.dot(fd) > 0 else -no; c = en(.074, 0, .186); fo = [(-.040, -.036), (.040, -.036), (.044, .018), (.030, .034), (-.030, .034), (-.044, .018)]; M.placa(fo, c, la * s, ej, no, .010, wp, 'morado', bisel=.08)
    M.linea = .6; insignia(c + no * .012 + ej * .001, la * s, no, .031, .0245, lambda: wp(c), .007)
    M.pieza = 'agujetas' + quita(q)
    for k, (f, z, w) in enumerate(((.078, .150, .036), (.094, .139, .037), (.110, .129, .038), (.126, .1195, .038))): t = .10 * (-1) ** k; pts = [en(f - .010 * abs(u) + t * u * .10, w * u, z + .006 - .015 * abs(u) ** 3) for u in (-1, -.45, .45, 1)]; M.manguera(pts, [(.0044, .0078)] * 4, wp, 'blanco', seg=4, eje=no, fase=.785)
    M.manguera([en(.066, .034, .160), en(.054, .054, .166), en(.050, .063, .146), en(.056, .064, .118)], [.0042, .0046, .0042, .0036], wp, 'blanco', seg=4)
    M.linea = 1.0


for s, q in S2: tenis(s, q)
ZT.puntos(); F_ = np.interp(ZT.I, range(len(PF)), [r[0] for r in PF]); J = ZT.J; L = np.where(J <= 7, np.abs(J - 3.5), 0); C = lienzo(F_, MORADO); lado = L > 1.2      # L: 0 en el empeine, 3.5 en la suela
C = tinta(C, borde(F_ - .138 + .004 * L), AMBAR); C = tinta(C, borde(F_ - .190 + .003 * L), BLANCO)      # puntera
for l, c in (([(.012, 1.90), (.052, 1.75), (.070, 2.35), (.082, 3.6), (.034, 3.6), (.020, 2.60)], AMBAR), ([(-.080, 1.20), (-.052, 1.05), (-.030, 2.05), (-.002, 3.6), (-.052, 3.6), (-.060, 2.45)], AMBAR), ([(.034, 2.35), (.050, 2.42), (.056, 3.10), (.040, 3.10)], BLANCO)): C = tinta(C, poligono(F_, L, l), c)      # franjas del costado
C = tinta(C, borde(.0016 - np.abs(F_ - .138 + .004 * L)), '#6b4a55'); P.pinta(ZT, C)

# ================================================= cabeza: malla de muestra estirada a sus laminas (ver rostro.py)
mm = lambda l, f: [(x / 1000, z / 1000, f(x)) for x, z in l]      # milimetros del guion: los de la lamina entre 1,06
f_ojo = lambda x: float(np.interp(x, [28.5, 40, 54, 68, 78], [.1345, .1335, .1285, .1175, .1065]))
SUP = mm([(28.5, 1403.0), (31, 1407.8), (35.5, 1411.8), (42, 1415.2), (50, 1417.8), (57, 1419.0), (64, 1419.0), (70, 1417.6), (74.4, 1415.0), (77, 1411.6)], f_ojo)
INF = mm([(28.5, 1403.0), (29.5, 1399.4), (32.8, 1395.8), (38.5, 1392.8), (46, 1391.2), (54, 1391.2), (61.5, 1392.6), (67.5, 1395.6), (72.3, 1400.4), (75.6, 1406.2), (77, 1411.6)], f_ojo)
RAYA = [(0, 1.3310, .1500), (.0042, 1.3310, .1498), (.0085, 1.3313, .1490), (.0127, 1.3319, .1474), (.0168, 1.3330, .1452), (.0208, 1.3346, .1424), (.0240, 1.3364, .1392)]
DI = {n: (0, z, f) for n, z, f in ((252, 1.5030, .1400), (257, 1.4767, .1470), (275, 1.4545, .1502), (280, 1.4420, .1506), (250, 1.4285, .1500), (158, 1.4170, .1482), (157, 1.4030, .1476), (156, 1.3925, .1528), (153, 1.3835, .1596), (145, 1.3758, .1668), (152, 1.3712, .1712), (151, 1.3680, .1720), (150, 1.3625, .1662), (143, 1.3555, .1562), (159, 1.3480, .1542),
                                   (160, 1.3345, .1534), (207, 1.3262, .1484), (210, 1.3228, .1480), (122, 1.3130, .1425), (121, 1.3050, .1416), (109, 1.2970, .1402), (102, 1.2918, .1374), (101, 1.2894, .1310), (100, 1.2905, .1225), (99, 1.2980, .1085), (35, 1.3060, .0940))}      # perfil: frente, puente, punta de la nariz, labios y menton
DI.update({n: (x / 1000, z / 1000, f / 1000) for n, x, z, f in ((103, 3.9, 1290.2, 130.6), (104, 4.4, 1292.5, 137), (97, 5.2, 1291.6, 121.8), (105, 7.0, 1291.6, 129.8), (106, 7.4, 1293.8, 136.2), (107, 15.4, 1298.0, 128.4), (96, 13.6, 1294.7, 120), (91, 28, 1302.6, 104.5), (95, 30.5, 1305.6, 114), (90, 44.5, 1314.0, 102), (46, 43, 1310.8, 87), (49, 58.5, 1325.4, 91.5), (40, 55.2, 1318.4, 73), (45, 69.2, 1338.0, 85), (36, 63.5, 1327.6, 60.5), (42, 74, 1349.4, 81.5), (30, 70.4, 1338.8, 54.5), (37, 77.6, 1362, 79.5), (26, 75.6, 1351.8, 51), (31, 80.6, 1378, 76), (27, 78.6, 1366, 48), (32, 81.8, 1379.6, 45.5),
                                                                (38, 83.5, 1398.8, 73), (43, 85, 1417.5, 72), (47, 86, 1434.2, 72), (50, 86, 1450.6, 72), (39, 83.5, 1400.4, 48), (44, 85, 1419, 48), (48, 86, 1437, 48), (52, 86, 1453, 49))})      # menton en pico, quijada marcada con su angulo, y sien
P.rampa('cara', *escalera([(0, '#d8a088'), (.10, '#e1ad93'), (.25, '#eabb9f'), (.42, '#f0c8aa'), (.56, '#f4d1b3'), (.75, '#f9dcc1'), (.95, '#ffe9d4')])); PIEL_C = P.ram['cara'][0][P.ram['cara'][2]]
FAZ = Rostro(P, 'hombre', 1.123, (1.3680, .1720), (SUP, INF), RAYA, DI, (0, 512, 512, 1024), (-.090, 1.286, .090, 1.466), 'cara', corta=lambda x, z, f: f < .012 or z > 1.505, linea_=.42, parpado=.0075, bajo=.0080, pliegue=(.0080, .0085), sien=.012, cuello=(.036, .034, .030, .012, 'piel_bajo'), alisa=[(.010, .050, 1.318, 1.352, 14)]); FAZ.huesos((1.392, .030), (1.293, .135))
P.suaves |= {'cara', 'cuello', 'ojos', 'iris'}; P.redondos['cara'] = ((0, -.030, 1.400), (.098, .115, .135), .76); P.tinte = .8
FAZ.ojos((.0525, 1.4056), (.0124, .0158), (704, 384, 832, 512), (576, 384, 704, 512), forma=2.2); pinta_globo(FAZ, alto=.0068, sombra='#c9bbd0', oscuro='#9584a6', raya='#9a5f58', esquina='#eec0ae'); X, Z = FAZ.ZB.puntos(); P.A[FAZ.ZB.sl] = tinta(P.A[FAZ.ZB.sl], borde(X - .0742 - .10 * np.clip(1.4080 - Z, 0, 1)), '#3a1c24')      # rabillo de fuera, oscuro
iris_fino(FAZ, [(-1, '#dcdaf4'), (-.55, '#b6b3e0'), (-.10, '#857fbd'), (.30, '#5c5591'), (1, '#2d264f')], '#2a2247', '#1f1838', '#f0eefd', '#2f2752', p=(.33, .40), py=.05, destello=(-.42, .24, .19, .15), chispa=(.38, -.44, .08, .065), tapa=.34, motas=.8)
FAZ.pestanas([(0, .0001), (.12, .0024), (.35, .0043), (.60, .0052), (.85, .0058), (1, .0056)], (.0092, .0022), 'tinta', dentro=.0012, cola=.16, gordo=.40, abajo=((.0655, .0018, -.0033, .0007), (.0700, .0028, -.0032, .0007)))
FAZ.cejas([(.0162, 1.4352, .0010), (.0200, 1.4360, .0027), (.0320, 1.4406, .0032), (.0460, 1.4464, .0029), (.0590, 1.4502, .0022), (.0710, 1.4504, .0013), (.0815, 1.4470, 0)], 'ceja', sale=.0018)

# bocas de recambio: la carcajada de la lamina y el grunido del zarpazo
BO = [(-.0428, 1.3372), (-.0225, 1.3398), (.0, 1.3412), (.0215, 1.3428), (.0432, 1.3462), (.0412, 1.3330), (.0362, 1.3212), (.0280, 1.3118), (.0150, 1.3056), (.0, 1.3034), (-.0150, 1.3046), (-.0272, 1.3098), (-.0358, 1.3182), (-.0406, 1.3278)]; RZ = .0100; ZR = FAZ.boca('risa', [(x, z + RZ) for x, z in BO], (512, 832, 768, 1024), lisa=True, medio=[(x, z + RZ) for x, z in ((-.0310, 1.3290), (-.0160, 1.3262), (.0, 1.3255), (.0160, 1.3272), (.0320, 1.3318))]); X, Z = ZR.puntos(); Z = Z - RZ; A = np.abs(X); bo = poligono(X, Z, BO)
C = lienzo(X, '#4a141e'); C = tinta(C, elipse(X, Z, (.001, 1.3180), .0330, .0110), '#7a2a31'); C = tinta(C, elipse(X, Z, (.001, 1.3035), .0290, .0170), '#cf6664'); C = tinta(C, elipse(X, Z, (-.004, 1.3095), .0120, .0050), '#de8480', .8)
C = tinta(C, poligono(X, Z, [(-.045, 1.3500), (.045, 1.3500), (.0440, 1.3448), (.0395, 1.3392), (.0334, 1.3356), (.0298, 1.3276), (.0262, 1.3345), (.0100, 1.3328), (-.0120, 1.3312), (-.0262, 1.3302), (-.0292, 1.3230), (-.0328, 1.3298), (-.0385, 1.3322), (-.0436, 1.3362)]), '#fffaf2'); C = tinta(C, poligono(X, Z, [(-.045, 1.3500), (.045, 1.3500), (.0430, 1.3444), (.0215, 1.3402), (.0, 1.3384), (-.0225, 1.3372), (-.0428, 1.3356)]), '#dccdd0', .8); C = tinta(C, trazo(X, Z, BO + BO[:1], .0013, .0013), '#3d1218'); P.pinta(ZR, C, vista=True)
# gruñe de lado: el labio se levanta donde asoma el colmillo
DG = -.0205; q_ = lambda l: [(x, z + DG) for x, z in l]; BG = q_([(-.0325, 1.3435), (-.0228, 1.3572), (-.0080, 1.3592), (.0, 1.3582), (.0090, 1.3612), (.0200, 1.3668), (.0280, 1.3658), (.0350, 1.3490), (.0305, 1.3342), (.0160, 1.3272), (.0, 1.3258), (-.0150, 1.3268), (-.0280, 1.3330)]); ZG = FAZ.boca('grunido', BG, (448, 256, 640, 384), lisa=True, medio=q_([(-.0130, 1.3430), (.0140, 1.3450)])); X, Z = ZG.puntos(); Z = Z - DG
C = lienzo(X, '#3f0f18'); C = tinta(C, elipse(X, Z, (.001, 1.3400), .0125, .0050), '#9c3a3f')
C = tinta(C, poligono(X, Z, [(-.0262, 1.3368), (-.0172, 1.3378), (-.0132, 1.3448), (-.0098, 1.3384), (.0, 1.3378), (.0108, 1.3386), (.0146, 1.3458), (.0188, 1.3390), (.0282, 1.3385), (.0276, 1.3360), (.0152, 1.3302), (.0, 1.3288), (-.0142, 1.3298), (-.0255, 1.3348)]), '#e9dbd2')
C = tinta(C, poligono(X, Z, [(-.0256, 1.3490), (-.0216, 1.3546), (-.0080, 1.3565), (.0, 1.3556), (.0090, 1.3585), (.0200, 1.3638), (.0264, 1.3630), (.0308, 1.3530), (.0274, 1.3520), (.0236, 1.3380), (.0186, 1.3512), (.0140, 1.3506), (.0, 1.3488), (-.0118, 1.3490), (-.0150, 1.3494), (-.0194, 1.3382), (-.0230, 1.3486)]), '#fffaf2')
for x0, z0, z1 in ((-.0066, 1.3493, 1.3560), (.0010, 1.3492, 1.3550), (.0082, 1.3502, 1.3575), (-.0046, 1.3292, 1.3376), (.0046, 1.3292, 1.3376)): C = tinta(C, trazo(X, Z, [(x0, z0), (x0, z1)], .0004, .0004), '#c3aca6', .9)
C = tinta(C, trazo(X, Z + DG, BG + BG[:1], .0019, .0019), '#2c0b13'); P.pinta(ZG, C, vista=True)
M.pieza = 'orejas_persona'; M.liso = True; M.linea = .45
for s in (1, -1):
    pt = oreja(M, Q3(s * .0835, .047, 1.3740), s, .0270, 'piel', 'piel_bajo', cab); o = pt(.34, -.92, .34); M.linea = 0; M.lazo([o + V((s * .0008, 0, -.0060)) + V((0, math.cos(TAU * k / 6) * .0058, math.sin(TAU * k / 6) * .0066)) for k in range(6)], (1, 0, 0), .0017, cab, 'plata', seg=3); M.linea = .45
M.liso = False; M.linea = 1.0

# ================================================= pelo: gajos dorados en media luna sobre una masa morada que sale de la capucha. Medidas en milimetros: x, lo que sobresale, z y medio ancho
Y0 = -.035; fd = lambda p: V((p.x / .115 ** 2, (p.y - Y0) / .150 ** 2, max(0, p.z - 1.475) / .095 ** 2)); M.pieza = 'pelo_base'; an = []
for z, rx, ry, yc in ((1.440, .094, .113, -.037), (1.485, .098, .116, -.034), (1.530, .092, .110, -.031), (1.566, .070, .088, -.029)): an.append([V((*(lambda e: (e[0], e[1] + yc))(se(TAU * j / 12, rx, ry, 2.2)), z + (.045 * max(0, math.cos(TAU * j / 12)) if z < 1.47 else 0))) for j in range(12)])
M.liso = True; M.linea = 0; M.tubo(an, cab, 'pelo_raiz', tapa0=False); M.pieza = 'pelo'; ZP_ = P.zona('mechones', (0, 0, 512, 256), [[V((0, 0, 0))] * 2] * 2, False, 'mechas'); FR = [(1330, 108), (1377, 124), (1404, 155), (1425, 168), (1445, 180), (1470, 187), (1500, 187), (1530, 176), (1555, 154), (1578, 118)]
cas = lambda x, z: 35 + (float(np.interp(z, [a for a, _ in FR], [b for _, b in FR])) - 35) * math.sqrt(max(.03, 1 - (x / 116) ** 2))      # lo que sobresale la melena por delante
fr_ = lambda x, z: FAZ.frente(x, z) if z < 1.49 else 0


def lock(var, l, d=0, m=6, n=3, alto=2.4, curvo=.05, rep=.90, piel=True, aire=.004, fuera=None):
    """Mechon por su linea del centro: (x, sobresale o None, z, medio ancho); el ultimo punto es la punta. var: pintura (0 dorado, 1 dorado de raiz larga, 2 morado, 3 en sombra). d: cuanto mas afuera. piel: queda siempre por delante de la cara. fuera: hacia donde mira, si no es lo de siempre."""
    K = camino([(x / 1000, -((cas(x, z) if f is None else f) + d) / 1000, z / 1000, w / 1000) for x, f, z, w in l], 60, fuera or fd); K = [K[round(60 * (i / m) ** rep)] for i in range(m + 1)]; L = [[], [], []]
    for p, t, a, o, (w,) in K: q = o * (w * w / .115 + w * curvo); L[0].append(p + a * w - q); L[1].append(p + o * alto / 1000 * min(1, w / .006)); L[2].append(p - a * w - q)
    L[0][-1] = L[1][-1] = L[2][-1] = K[-1][0]; ix = panel(M, *L, cab, None, m=m, n=n, hondo=.0032, uvl=lambda v, u: ZP_.uv(None, v, (var + .04 + .92 * u) / 4), base=fr_ if piel else None, aire=aire)
    for i, k in ((0, .10), (1, .60)):      # la linea nace fina en la raiz
        for a in ix[i]: M.li[a] *= k


c_ = lambda l: [(x, None, z, w) for x, z, w in l]; M.linea = .30; M.pieza = 'pelo_lado'      # los de lado, aparte: no echan sombra sobre la cara
lock(2, c_([(-84, 1540, 15), (-107, 1482, 19), (-115, 1435, 14), (-108, 1392, 0)]), -6, m=4); lock(2, c_([(70, 1548, 15), (94, 1496, 19), (110, 1452, 13), (118, 1414, 0)]), -6, m=4)
lock(3, [(-100, 88, 1462, 7), (-109, 76, 1420, 12), (-102, 82, 1392, 10), (-88, 94, 1376, 6), (-70, 106, 1365, 0)], aire=.0090); lock(3, [(100, 86, 1456, 7), (107, 74, 1412, 12), (97, 84, 1384, 8.4), (73, 104, 1369, 0)], aire=.0065)
lock(0, [(-114, 60, 1450, 6), (-129, 52, 1408, 11), (-133, 50, 1378, 8.4), (-147, 50, 1352, 0)], m=5); lock(0, [(-110, 70, 1444, 6), (-119, 60, 1398, 10), (-114, 56, 1364, 7.6), (-107, 56, 1334, 0)], m=5)
lock(0, [(92, 98, 1462, 6), (99, 90, 1420, 10.6), (90, 96, 1394, 7.6), (66, 107, 1377, 0)], aire=.0055); lock(0, [(108, 62, 1452, 7), (115, 56, 1410, 12), (110, 60, 1376, 8.6), (99, 70, 1350, 0)], m=5); lock(3, [(114, 48, 1430, 6), (122, 44, 1396, 9), (122, 42, 1362, 0)], m=4); lock(0, [(118, 60, 1430, 5), (127, 52, 1398, 7), (136, 50, 1374, 0)], m=4)
for l in ([(98, 36, 1380, 5), (98, 38, 1352, 6), (108, 38, 1332, 0)], [(84, 34, 1362, 6), (78, 38, 1336, 6), (87, 40, 1312, 0)], [(72, 36, 1346, 6), (68, 42, 1321, 6), (78, 44, 1298, 0)], [(-86, 34, 1360, 6), (-80, 38, 1333, 6.5), (-91, 40, 1310, 0)], [(-71, 36, 1344, 6), (-65, 42, 1318, 6), (-75, 44, 1297, 0)]): lock(0, l, m=4, piel=False)      # bajo las orejas
for s in (1, -1): lock(3, [(s * 84, -14, 1440, 16), (s * 101, -14, 1390, 19), (s * 99, -10, 1346, 13), (s * 84, -12, 1298, 0)], m=4, piel=False); lock(3, [(s * 64, 4, 1430, 16), (s * 84, 10, 1376, 19), (s * 79, 12, 1332, 13), (s * 64, 6, 1290, 0)], m=4, piel=False)      # nuca y detras de las orejas
M.pieza = 'pelo'
lock(2, c_([(-8, 1574, 24), (-12, 1534, 29), (-13, 1496, 20), (-7, 1450, 0)]), -3, m=4, n=4); lock(2, c_([(36, 1570, 18), (42, 1532, 24), (41, 1503, 17), (36, 1467, 0)]), -3, m=4, n=4); lock(2, c_([(-48, 1564, 18), (-62, 1520, 23), (-62, 1484, 15), (-48, 1444, 0)]), -4, m=4, n=4)      # la masa morada de la raiz
for s in (1, -1): lock(2, [(s * 46, 118, 1556, 16), (s * 50, 144, 1518, 24), (s * 48, 158, 1478, 19), (s * 38, 164, 1434, 0)], m=4, fuera=V((s, -.45, 0))); lock(1 if s > 0 else 3, [(s * 62, 112, 1536, 9), (s * 72, 118, 1492, 15), (s * 81, 114, 1456, 11), (s * 85, 108, 1424, 0)], m=5, fuera=V((s, -.35, 0)))      # cortinas: vistas de lado llenan el hueco entre el fleco y la frente
lock(3, c_([(-49, 1502, 3.4), (-46, 1464, 5), (-39, 1438, 3.6), (-30, 1418, 0)]), 1, m=4); lock(3, c_([(-6, 1462, 4), (-3, 1436, 5.6), (2, 1416, 3.8), (13, 1398, 0)]), 2, m=4)
lock(0, c_([(-57, 1514, 3), (-67, 1484, 6.6), (-76, 1461, 5), (-81, 1442, 0)]), 3, m=5); lock(0, [(-76, None, 1512, 4), (-90, 122, 1466, 10), (-97, 100, 1431, 10.4), (-95, 97, 1405, 7.6), (-86, 111, 1387, 5), (-70, 129, 1373, 0)], 2, m=7, aire=.0085)
lock(0, [(56, None, 1524, 4), (70, None, 1478, 8.4), (91, 106, 1436, 9), (91, 98, 1409, 6.4), (84, 113, 1394, 5), (70, 128, 1383, 0)], 2, m=7); lock(1, [(42, None, 1530, 3), (51, None, 1490, 8.4), (66, None, 1457, 9.6), (88, 122, 1438, 7.8), (113, 98, 1424, 4.8), (142, 80, 1410, 0)], 5, m=7)
lock(1, c_([(-38, 1496, 5), (-36, 1462, 10), (-26, 1436, 10), (-14, 1415, 6), (-22, 1392, 0)]), 6, m=6); lock(1, c_([(37, 1532, 3), (27, 1490, 7.6), (16, 1458, 8.4), (16, 1434, 5.6), (28, 1411, 0)]), 5)
lock(1, c_([(22, 1548, 3), (15, 1506, 7.6), (7, 1474, 8.6), (7, 1451, 6), (17, 1430, 0)]), 9); lock(0, c_([(-21, 1562, 4), (-34, 1526, 9.4), (-34, 1493, 11), (-17, 1465, 9.8), (2, 1447, 6), (19, 1430, 0)]), 11, m=7)
lock(3, [(-22, 148, 1566, 5), (-50, 160, 1548, 9), (-78, 166, 1537, 8.6), (-106, 168, 1537, 5.4), (-134, 166, 1549, 0)]); lock(1, [(-86, 134, 1494, 5), (-114, 146, 1464, 10), (-142, 156, 1441, 9.4), (-170, 160, 1430, 6), (-201, 160, 1434, 0)]); lock(1, [(-100, 104, 1470, 5), (-120, 94, 1436, 9), (-134, 86, 1409, 7.6), (-150, 80, 1381, 0)], m=5)
lock(1, [(-42, 156, 1549, 5), (-72, 170, 1518, 10.4), (-106, 175, 1493, 10.4), (-140, 175, 1482, 7.6), (-168, 172, 1483, 4.4), (-193, 168, 1497, 0)], m=7)      # los que barren hacia fuera
# ---- la coronilla: el pelo que queda bajo la capucha. Solo se ve sin ella: la masa morada baja en gajos desde el remolino hasta la nuca y por debajo asoman los dorados
M.pieza = 'maniqui_coronilla'; M.linea = .30; CZ, CX, CY, CH, CC = 1.485, .1035, .1215, .119, -.033      # donde empieza a cerrarse la cupula, medio ancho, medio fondo, alto y centro


def coro(a, z, g=0.0):
    """Punto del casco de pelo. a: grados, 0 al frente y 180 en la nuca; z: altura; g: cuanto mas afuera."""
    k = math.sqrt(max(0.0, 1 - ((z - CZ) / CH) ** 2)) if z > CZ else 1 - .22 * float(suave(CZ, 1.36, z)); x, y = se(rad(a), (CX + g) * k, (CY + g) * k, 2.2); return V((x, y + CC, z))


def gajo(var, a, zs, ws, da=0.0, g=.004, d=0, m=4):
    """Mechon que baja por el casco. a: por donde nace; zs: alturas; ws: medios anchos en milimetros; da: cuanto gira hasta la punta."""
    l = []
    for i, (z, w) in enumerate(zip(zs, ws)): p = coro(a + da * (i / (len(zs) - 1)) ** 2, z, g); l.append((p.x * 1000, -p.y * 1000, z * 1000, w))
    lock(var, l, d, m=m, piel=False)


NC, TC = 12, (.05, .25, .50, .76, 1.0); orilla = lambda a: float(np.interp(abs(a), [0, 60, 90, 120, 150, 180], [1.535, 1.530, 1.478, 1.410, 1.370, 1.364]))      # hasta donde baja: por delante lo tapan los mechones de la frente; en la nuca llega al cuello
M.tubo([[coro(a, CZ + CH - (CZ + CH - orilla(a)) * t) for a in (-180 + 360 * j / NC for j in range(NC))] for t in TC], cab, None, tapa1=False, uvf=lambda p, i, j: ZP_.uv(None, .03, 2.5 / 4),
       uvc=lambda i, j: [ZP_.uv(None, .62 * v, (2 + .04 + .92 * u) / 4) for v, u in ((TC[i], 0), (TC[i], 1), (TC[i + 1], 1), (TC[i + 1], 0))])
gajo(2, 180, (1.588, 1.548, 1.495, 1.445, 1.398), (9, 25, 30, 22, 0), 7)
for s in (1, -1):
    gajo(2, s * 150, (1.586, 1.545, 1.495, 1.448, 1.408), (9, 25, 29, 21, 0), -s * 9); gajo(2, s * 119, (1.584, 1.545, 1.500, 1.458, 1.424), (9, 24, 28, 20, 0), s * 7)
    gajo(2, s * 87, (1.582, 1.550, 1.512, 1.478, 1.450), (8, 20, 23, 16, 0), -s * 6); gajo(2, s * 52, (1.590, 1.568, 1.545, 1.522), (7, 16, 14, 0), s * 10, m=3)
    gajo(0, s * 166, (1.468, 1.430, 1.396, 1.366), (11, 17, 12, 0), s * 5, g=.001); gajo(3, s * 136, (1.474, 1.440, 1.406, 1.380), (11, 17, 12, 0), -s * 6, g=.001)
gajo(1, 180, (1.452, 1.418, 1.384, 1.352), (10, 15, 11, 0), -5, g=.001)
M.pieza = 'pelo'
M.liso = False; M.linea = 1.0; P.redondos['pelo'] = P.redondos['pelo_lado'] = P.redondos['maniqui_coronilla'] = ((0, -.030, 1.465), (.165, .190, .150), .72)
ZP_.puntos(); J_, T_ = ZP_.J, ZP_.I; C = lienzo(J_, '#cf9437'); K_ = np.clip(np.floor(J_ * 4), 0, 3); U = np.clip((J_ * 4 - K_ - .04) / .92, 0, 1); en = lambda k: (K_ == k) * 1.0; zig = lambda a, b, n, s=0: a + (b - a) * np.abs(((U * n + s) % 1) * 2 - 1)      # U: a lo ancho del mechon; T_: de la raiz a la punta; K_: que pintura
for k, base, lado, luz, vivo, raya_, sr in ((0, '#d29a3a', '#a96a2b', '#e6b44f', '#f2cd74', '#8a5426', .14), (1, '#cd9436', '#a4662a', '#e2ae49', '#eec669', '#834e25', .30), (3, '#a96d31', '#85522a', '#bd853b', '#c9954a', '#643822', .20)):
    D = lienzo(J_, base); D = tinta(D, difumina(poligono(U, T_, [(.70, .00), (1.02, .00), (1.02, 1.02), (.48, 1.02), (.58, .76), (.72, .42)]), 2), lado, .90)      # filo en sombra
    D = tinta(D, difumina(poligono(U, T_, [(.12, .18), (.44, .14), (.52, .44), (.46, .74), (.34, .84), (.18, .58)]), 2), luz); D = tinta(D, poligono(U, T_, [(.22, .26), (.34, .23), (.39, .46), (.35, .62), (.26, .46)]), vivo, .85)      # plano de la luz y su brillo
    D = tinta(D, trazo(U, T_, [(.62, .10), (.66, .45), (.52, .94)], .016), raya_, .70); D = tinta(D, np.clip((T_ - .84) / .16, 0, 1), lado, .45)      # una hebra y la punta
    D = tinta(D, borde(zig(sr * .60, sr * 1.40, 2, .2) - T_), '#7a4a35', .90); D = tinta(D, borde(zig(sr * .30, sr * .95, 3, .6) - T_), '#4b3350'); C = C * (1 - en(k)[..., None]) + D * en(k)[..., None]      # raiz parda y morada, en picos
D = lienzo(J_, '#473253'); D = tinta(D, poligono(U, T_, [(.72, 0), (1.02, 0), (1.02, 1.02), (.55, 1.02), (.68, .55)]), '#38263f'); D = tinta(D, difumina(poligono(U, T_, [(.22, .22), (.44, .18), (.50, .60), (.40, .80), (.28, .55)]), 2), '#5b4266'); D = tinta(D, poligono(U, T_, [(.30, .32), (.37, .32), (.38, .50), (.33, .54)]), '#7a6189', .8)
for x0, x1, x2, w, c in ((.62, .60, .52, .022, '#9a6231'), (.15, .20, .44, .014, '#7d4d30')): D = tinta(D, trazo(U, T_, [(x0, .40), (x1, .66), (x2, .98)], w, w), c, .85)      # vetas doradas en lo morado
C = C * (1 - en(2)[..., None]) + D * en(2)[..., None]; P.pinta(ZP_, C, vista=True)

# ---- pintura de la cara: piel limpia; la definen el puente de la nariz, la quijada, el doble pliegue del parpado, el rubor y la sombra del pelo
X, Z = FAZ.Z.puntos(); A = np.abs(X); C = lienzo(X, PIEL_C); BORDE = [(0, 1.2915), *[(DI[n][0], DI[n][1]) for n in (96, 95, 90, 49, 45, 42)]]
C = tinta(C, difumina(trazo(A, Z, BORDE, .0066, .0084), 3) * np.clip((.077 - A) / .010, 0, 1), '#e0ab8f', .85)      # filo de la quijada
C = tinta(C, difumina(poligono(A, Z, [(.083, 1.384), (.068, 1.366), (.058, 1.344), (.047, 1.325), (.058, 1.318), (.082, 1.340)]), 5), '#e4b094', .60)      # costado de la mejilla
C = tinta(C, difumina(elipse(A, Z, (.0590, 1.3756), .0210, .0088), 10), '#f1a48e', .74); C = tinta(C, difumina(elipse(A, Z, (.0580, 1.3785), .0150, .0038), 5), '#ee8a7a', .40)      # rubor, justo bajo los ojos
C = tinta(C, difumina(poligono(X, Z, [(.0020, 1.4270), (.0150, 1.4275), (.0205, 1.4150), (.0135, 1.3950), (.0088, 1.3780), (.0020, 1.3765)]), 2), '#e6b598', .85)      # costado de la nariz, del lado de la sombra
C = tinta(C, difumina(poligono(X, Z, [(-.0026, 1.4080), (.0004, 1.4070), (.0008, 1.3930), (.0042, 1.3778), (.0002, 1.3764), (-.0046, 1.3752), (-.0026, 1.3920)]), 1), '#ffeedd', .58)      # luz del puente
C = tinta(C, difumina(poligono(X, Z, [(-.0076, 1.3636), (.0006, 1.3712), (.0092, 1.3634), (.0034, 1.3610), (-.0024, 1.3610)]), 1), '#d9a189', .80); C = tinta(C, poligono(X, Z, [(.0000, 1.3728), (.0029, 1.3712), (.0029, 1.3648), (.0014, 1.3612), (.0006, 1.3650)]), '#a0644f', .95)      # punta
C = tinta(C, sombra_de(M, {'pelo'}, FAZ.Z, [(0, -.0058), (.0026, -.0048), (-.0022, -.0052), (.0042, -.0016)], 1), '#d3967f', .92)      # sombra del pelo
sob = lambda l, dz, a=0, b=99: [(x, z + dz) for x, z, _ in l][a:b]
C = tinta(C, poligono(A, Z, [*sob(FAZ.sup, .0084, 1, 12), *sob(FAZ.sup, 0, 1, 13)[::-1]]), '#dfa48e', .62); C = tinta(C, trazo(A, Z, sob(FAZ.sup, .0088, 1, 12), .00080), '#8d5046', .92); C = tinta(C, trazo(A, Z, sob(FAZ.sup, .0118, 5, 11), .00042), '#ab6e60', .75)      # doble pliegue
C = tinta(C, trazo(A, Z, sob(FAZ.inf, -.0006, 3, 13), .00012, .00095), '#7c4239', .92); C = tinta(C, difumina(trazo(A, Z, sob(FAZ.inf, -.0040, 3, 9), .0008), 1), '#cf8f7d', .60)      # filo de abajo y ojera
C = tinta(C, difumina(poligono(X, Z, [(-.0070, 1.3180), (.0082, 1.3188), (.0052, 1.3154), (-.0044, 1.3148)]), 2), '#dfa78c', .75)      # sombra bajo el labio
C = tinta(C, poligono(X, Z, [(.0120, 1.3334), (.0170, 1.3352), (.0141, 1.3274)]), '#fffaf4'); C = tinta(C, trazo(X, Z, [(.0118, 1.3331), (.0140, 1.3270), (.0172, 1.3348)], .00050, .00050), '#7a3a30')      # colmillo que asoma
C = tinta(C, trazo(X, Z, curva2([(-.0215, 1.3320), (-.0120, 1.3306), (.0010, 1.3312), (.0140, 1.3342), (.0220, 1.3380), (.0262, 1.3412)]), .00115), '#5c261f'); P.pinta(FAZ.Z, C, vista=True)      # sonrisa de lado


# ================================================= capucha: arcos paralelos al borde, de la frente a la nuca
ARO = [(.168, 1.578, .184, .014, 1.350), (.150, 1.590, .1885, -.022, 1.350), (.105, 1.6045, .190, -.040, 1.350), (.045, 1.6165, .191, -.055, 1.350), (-.040, 1.607, .190, -.074, 1.350), (-.105, 1.572, .187, -.094, 1.348), (-.152, 1.515, .180, -.112, 1.345), (-.180, 1.445, .167, -.128, 1.338), (-.167, 1.366, .142, -.122, 1.316)]
SIL = [(0, 0, 0), (.18, .265, .066), (.36, .487, .217), (.58, .714, .518), (.79, .873, .780), (1, 1, 1)]; CS = [-1.17, -1, -.83, -.67, -.51, -.35, -.18, 0, .18, .35, .51, .67, .83, 1, 1.17]


def capu(r, c, ex=0.0):
    """Punto de la capucha: r, fila (0 borde, 8 nuca); c, de -1 (esquina derecha) a 1 (izquierda) pasando por arriba."""
    tf, tz, kx, kf, kz = pchip([(i, *q) for i, q in enumerate(ARO)], r)[0]; u = min(abs(c), 1); g, h = pchip(SIL, u)[0]; m = 1 if c >= 0 else -1; p = Q3(m * kx * g, tf + (kf - tf) * h ** .92, tz + (kz - tz) * h)
    if abs(c) > 1: dx, df, dz = pchip([(0, -.026, .042, -.047), (1, -.0165, .052, -.060), (2, -.012, .012, -.040), (8, -.014, .006, -.024)], r)[0]; p += Q3(m * dx, df, dz) * ((abs(c) - 1) / .17)
    return p + V((p.x / .19 ** 2, (p.y - .02) / .2 ** 2, (p.z - 1.44) / .17 ** 2)).normalized() * ex


GH = [[capu(r, c) for c in CS] for r in range(9)]; ZH_ = P.zona('capucha', (512, 512, 896, 768), GH, False, 'rayas'); M.pieza = 'capucha'; f0 = len(M.f); M.lamina(GH, .011, cab, (None, 'forro', lambda i, j: 'blanco' if i == 0 else 'ambar'), signo=-1, uvf=ZH_.uv); M.facetar(f0, .05, 6, .8)
ZH_.puntos(); K = np.interp(ZH_.J, range(15), CS); R = ZH_.I; AK = np.abs(K); C = lienzo(K, AMBAR)


for l in ([(0, 1.10), (.12, 1.06), (.26, 1.22), (.40, 1.30), (.36, 1.95), (.31, 2.45), (.17, 2.30), (0, 1.80)], [(0, 3.05), (.12, 2.95), (.26, 2.98), (.40, 3.30), (.24, 3.40), (.10, 3.52), (0, 3.55)], [(0, 4.38), (.20, 4.16), (.40, 4.02), (.52, 4.55), (.44, 4.82), (.30, 4.52), (.14, 4.82), (0, 4.94)],
          [(0, 5.28), (.21, 5.18), (.40, 4.98), (.58, 4.70), (.60, 5.10), (.46, 5.42), (.31, 5.48), (.14, 5.64), (0, 5.72)], [(0, 6.16), (.21, 6.16), (.42, 6.00), (.62, 5.62), (.70, 5.90), (.56, 6.26), (.40, 6.42), (.62, 6.66), (.40, 6.78), (.21, 6.82), (0, 6.74)],
          [(0, 7.18), (.24, 7.24), (.55, 7.14), (.80, 6.72), (.97, 6.30), (1.10, 6.30), (1.08, 7.30), (.94, 7.72), (.62, 7.66), (.31, 7.60), (0, 7.58)], [(.44, 2.62), (.46, 3.10), (.62, 3.42), (.73, 4.02), (.85, 4.90), (.93, 5.40), (1.10, 5.30), (1.02, 4.10), (.88, 3.46), (.75, 2.92), (.62, 2.46), (.52, 2.40)],
          [(.48, 3.62), (.52, 4.02), (.57, 4.66), (.63, 5.52), (.71, 6.36), (.82, 6.24), (.76, 5.24), (.69, 4.36), (.60, 3.70)]): C = tinta(C, poligono(AK * 4, R, [(k * 4, r) for k, r in l]), MORADO)
C = tinta(C, borde(.86 + .12 * np.clip(AK, 0, 1) - R), BLANCO); C = tinta(C, borde(.030 - np.abs(R - .86 - .12 * np.clip(AK, 0, 1))), '#8b6b6b'); P.pinta(ZH_, C)
# orejas de tigre
M.pieza = 'orejas'
for s, q in S2:
    ez = V((s * .62, -.78, .05)).normalized(); ey = V((s * .42, .06, .90)); ey = (ey - ez * ey.dot(ez)).normalized(); ex = ey.cross(ez); ex = ex if ex.x * s > 0 else -ex; c = Q3(s * .119, .004, 1.549); PO = lambda u, v, w: c + ex * (u * 1.06) + ey * (v * 1.05) + ez * w; we = lambda *_, q=q: {'oreja' + q: 1.0}
    co = [(-.036, -.052), (-.043, .004), (-.034, .046), (-.010, .068), (.020, .066), (.041, .040), (.046, -.006), (.036, -.056)]; n = len(co); an = [[PO(u * .80, v * .80 - .004, -.024) for u, v in co], [PO(u, v, -.006) for u, v in co], [PO(u * .97, v * .97, .008) for u, v in co], [PO(u * .80, v * .82 - .005, .004) for u, v in co]]
    M.tubo(an, we, lambda i, j: ('ambar' if j == 7 and i == 1 else 'morado') if i < 2 else 'blanco' if i >= 3 else ('ambar' if j in (7,) else 'morado'), tapa1=False); cen = M.vert(PO(.002, -.010, -.016), we()); ul = len(M.v) - 1 - n
    for j in range(n): k = (j + 1) % n; M.cara([ul + j, ul + k, cen], 'blanco', ez)
# insignia dorada
M.pieza = 'insignia_capucha'; M.linea = .7; c = capu(1.95, .43, .002); n = (capu(1.95, .43, .05) - c).normalized(); disco(c - n * .003, (1, 0, 0), n, .030, lambda: cab(None)); M.linea = 1.0

# ================================================= vuelta de la capucha sobre los hombros, solapas blancas, cordones y colgante
CU_ = [(4, (.010, .158, 1.160), (.012, .152, 1.146)), (22, (.044, .152, 1.196), (.054, .148, 1.170)), (42, (.092, .126, 1.236), (.118, .118, 1.198)), (64, (.140, .070, 1.262), (.182, .066, 1.220)), (90, (.160, .008, 1.292), (.206, .000, 1.236)), (118, (.140, -.066, 1.350), (.184, -.074, 1.248)), (150, (.080, -.102, 1.396), (.096, -.140, 1.236)), (180, (.0, -.116, 1.410), (.0, -.160, 1.206))]
CU_ += [(360 - a, (-t[0], *t[1:]), (-b[0], *b[1:])) for a, t, b in CU_[-2::-1]]; NCU = len(CU_); w_cu = lambda p, i=0, j=0: mez(('pecho', 1 - .35 * float(suave(1.23, 1.33, p[2]))), ('cuello', .35 * float(suave(1.23, 1.33, p[2])))); M.pieza = 'cuello_capucha'; f0 = len(M.f)
G = [[Q3(*t).lerp(Q3(*b), u) + V((t[0], -t[1], 0)).normalized() * (.016 if u == .5 else 0) for _, t, b in CU_] for u in (0, .5, 1)]; lado_ = lambda j: abs(180 - (CU_[j][0] + CU_[j + 1][0]) / 2); M.lamina(G, .010, w_cu, (lambda i, j: 'ambar' if lado_(j) > 100 else 'morado' if lado_(j) < 62 else ('ambar', 'blanco')[i], 'forro', lambda i, j: 'forro' if i == 0 else 'morado' if lado_(min(j, NCU - 2)) < 62 else 'ambar')); M.facetar(f0, .05, 4, .8)
M.pieza = 'solapas'; SO = [((.158, .056, 1.303), (.172, .030, 1.290)), ((.126, .102, 1.276), (.142, .088, 1.253)), ((.086, .142, 1.246), (.102, .135, 1.221)), ((.040, .166, 1.202), (.056, .161, 1.178)), ((.002, .173, 1.166), (.002, .170, 1.136))]
for s, q in S2: M.lamina([[Q3(s * a[0], *a[1:]).lerp(Q3(s * b[0], *b[1:]), u) + Q3(0, .004, .003) * (u == .5) for a, b in SO] for u in (0, .5, 1)], .009, lambda p, i, j: ({'cabeza': 1.0}, {'cabeza': .55, 'cuello': .45}, {'cuello': .6, 'pecho': .4}, {'pecho': .85, 'cuello': .15}, {'pecho': 1.0})[j], ('blanco', 'forro', 'blanco'), signo=-s)

# ================================================= cordones y colgante
fz = lambda z: (lambda r: r[1] - r[2])(pchip([(q[0], *q[1:4]) for q in SH[6::-1]], z)[0])      # hacia delante de la playera a esa altura
wc = lambda p, i=0, j=0: (lambda t: mez(('pecho', 1 - t), ('colgante', t)))(float(suave(1.185, 1.135, p[2]))); M.pieza = 'cordones'; M.linea = .6
for s in (1, -1): M.manguera([Q3(s * x, f, z) for x, f, z in ((.036, .152, 1.176), (.035, fz(1.14) + .012, 1.140), (.034, fz(1.08) + .008, 1.080), (.038, fz(1.02) + .008, 1.020), (.0425, fz(.975) + .009, .975), (.044, fz(.952) + .009, .952))], [.0046] * 4 + [.0052, .0040], wc, lambda i, j: 'blanco' if i == 4 else 'ambar', seg=4, fase=.785)
M.pieza = 'colgante'; M.linea = .8; insignia(Q3(0, fz(1.105) + .010, 1.106), (1, 0, 0), (0, -1, .06), .051, .034, lambda: {'colgante': 1.0}, .014)
HUB = {'colgante': (tuple(Q3(0, .165, 1.180)), tuple(Q3(0, .150, 1.060)), 'pecho')}


# ================================================= tirantes de la mochila, por encima de la chaqueta
def pech(x, z, ex=0.0): rx, ry, yc, _, n = pchip(CHA[::-1], z)[0]; return V((x, yc - (ry + ex) * (1 - min(.999, abs(x) / (rx + ex)) ** n) ** (1 / n), z))


w_ti = lambda p, i=0, j=0: (lambda w: mez(*[(k, x * .85) for k, x in w.items()], ('hombro.L' if p[0] > 0 else 'hombro.R', .15 * float(suave(1.02, 1.12, p[2])))))(w_tronco(p))
for s, q in S2:
    M.pieza = 'tirante' + quita(q); M.linea = .8; EJ = [V((s * .100, .150, 1.170)), V((s * .118, .090, 1.226)), V((s * .128, .010, 1.243)), V((s * .133, -.072, 1.222)), pech(s * .134, 1.170, .012), pech(s * .134, 1.100, .012), pech(s * .134, 1.035, .012), pech(s * .134, .985, .012)]
    G = [[e + V((u * .027, (.006 if u * s > 0 else 0) if i > 3 else 0, 0)) for u in (-1, 1)] for i, e in enumerate(EJ)]; M.lamina(G, .010, w_ti, 'mochila', signo=1)
    c = pech(s * .134, 1.182, .018); n = V((s * .10, -1, .22)).normalized(); ex = V((1, s * .10, 0)).normalized(); ey = n.cross(ex) * -1; ey = ey if ey.z > 0 else -ey; wt = lambda *_, p=c: w_ti(p); M.linea = .6; M.lazo([c + ex * x + ey * y for x, y in ((-.030, -.018), (.030, -.018), (.030, .018), (-.030, .018))], n, .0050, wt, 'oro', seg=4)
    M.linea = .8; insignia(pech(s * .134, 1.108, .014), (1, s * .1, 0), (s * .10, -1, .10), .031, .033, lambda: w_ti((s * .13, 0, 1.108)), .013); c = pech(s * .134, 1.022, .016); M.caja(c, (1, s * .1, 0), (0, 0, 1), V((s * .1, -1, 0)).normalized(), (.030, .024, .008), wt, 'morado', bisel=.15); c = pech(s * .134, .985, .016); M.caja(c, (1, s * .1, 0), (0, 0, 1), V((s * .1, -1, 0)).normalized(), (.022, .016, .007), wt, 'mochila', bisel=.15)
    M.linea = .6; M.manguera([pech(s * .135, .985, .010), pech(s * .143, .945, .009), pech(s * .158, .905, .008), V((s * .186, -.040, .872))], [(.0095, .0035)] * 4, w_tronco, 'ambar', seg=4, eje=(1, 0, 0))
M.linea = 1.0

# ================================================= mochila con el tigre de peluche
wm = lambda *_: {'mochila': 1.0}; SUBE = .030; v0 = len(M.v); M.pieza = 'mochila'; M.tubo([[V((x, y, z)) for x, y in ((-w * .86, a), (-w, a + .022), (-w, b - .032), (-w * .82, b), (w * .82, b), (w, b - .032), (w, a + .022), (w * .86, a))] for z, w, a, b in ((.780, .110, .160, .256), (.800, .135, .150, .282), (.950, .142, .150, .290), (1.090, .140, .150, .286), (1.150, .131, .152, .272), (1.178, .108, .160, .245))], wm, 'mochila')
M.pieza = 'mochila_tapa'; M.lamina([[V((u * w, y - .010 * u * u, z + (.030 if i == 4 and abs(u) > .9 else 0) - .010 * u * u)) for u in (-1, -.80, 0, .80, 1)] for i, (y, z, w) in enumerate(((.176, 1.186, .118), (.246, 1.189, .134), (.292, 1.160, .143), (.306, 1.100, .146), (.306, 1.026, .140)))], .012, wm, 'morado', signo=-1)
M.pieza = 'mochila_bolsas'; M.linea = .8; M.caja((0, .297, .884), (1, 0, 0), (0, 0, 1), (0, 1, 0), (.120, .080, .016), wm, 'mochila', bisel=.05)
for s in (1, -1):
    M.caja((s * .158, .218, .872), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.052, .076, .026), wm, 'mochila', bisel=.10); M.caja((s * .162, .218, .950), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.056, .020, .027), wm, 'morado', bisel=.10); M.caja((s * .190, .218, .925), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.013, .024, .005), wm, 'ambar'); M.caja((s * .184, .218, .826), (0, 1, 0), (0, 0, 1), (s, 0, 0), (.013, .018, .005), wm, 'ambar')
M.pieza = 'mochila_correas'; M.linea = .7
for x in (.080, -.080): M.manguera([V((x, y, z)) for y, z in ((.196, 1.194), (.262, 1.190), (.306, 1.160), (.319, 1.090), (.318, 1.020), (.316, .930), (.316, .815), (.286, .786))], [(.0140, .0042)] * 8, wm, 'mochila', seg=4, eje=(1, 0, 0), fase=.785)
M.manguera([V((x, y, z)) for x, y, z in ((-.052, .196, 1.180), (-.047, .206, 1.218), (-.022, .210, 1.232), (.022, .210, 1.232), (.047, .206, 1.218), (.052, .196, 1.180))], [(.0060, .0125)] * 6, wm, 'mochila', seg=4, eje=(0, 1, 0), fase=.785)
M.pieza = 'mochila_oro'; M.linea = .55
for x, y, z, w, h in ((.080, .323, .990, .021, .017), (-.080, .323, .990, .021, .017), (0, .318, 1.005, .019, .015), (.082, .322, .806, .020, .014), (-.082, .322, .806, .020, .014)): M.lazo([V((x + a * w, y, z + b * h)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, 1, 0), .0046, wm, 'oro', seg=3)
for x in (.080, -.080): M.placa([(-.036, -.009), (-.020, -.021), (.020, -.021), (.036, -.009), (.036, .009), (.020, .021), (-.020, .021), (-.036, .009)], (x, .322, 1.092), (1, 0, 0), (0, 0, 1), (0, 1, 0), .008, wm, 'oro', bisel=.16)
M.placa([(0, .025), (.016, .006), (.010, -.016), (-.010, -.016), (-.016, .006)], (0, .306, 1.108), (1, 0, 0), (0, 0, 1), (0, 1, 0), .007, wm, 'oro', bisel=.30)
for x, z in ((.024, 1.082), (-.024, 1.082), (0, 1.076)): M.placa([(-.010, 0), (0, -.005), (.010, 0), (0, .005)], (x, .306, z), (1, 0, 0), (0, 0, 1), (0, 1, 0), .006, wm, 'oro', bisel=0)
M.linea = .8; M.pieza = 'mochila_adornos'; ex = V((math.cos(rad(6)), 0, math.sin(rad(6)))); ey = V((-math.sin(rad(6)), 0, math.cos(rad(6)))); M.caja((.112, .320, .905), ex, ey, (0, 1, 0), (.024, .070, .007), wm, 'crema', bisel=.10); M.caja((.112, .328, .905), ex, ey, (0, 1, 0), (.011, .054, .003), wm, 'mochila')
M.linea = .5
for k in range(3): c = V((-.128 + .004 * k, .322, .978 - .036 * k)); a = V((0, .25, 1)).normalized() if k % 2 else V((.25, 0, 1)).normalized(); l = V((1, 0, 0)) if k % 2 == 0 else V((0, 1, 0)); M.lazo([c + a * y + l * x for x, y in ((-.010, -.014), (0, -.022), (.010, -.014), (.010, .014), (0, .022), (-.010, .014))], a.cross(l), .0042, wm, 'blanco', seg=3)
M.linea = .7; M.esfera((-.178, .270, .862), (.017, .014, .024), wm, 'blanco', seg=6, ani=4)
for x, y, z in ((.168, .272, .850), (.146, .290, .806), (-.152, .290, .812)): M.placa([(.017 * r * math.sin(TAU * j / 8), .017 * r * math.cos(TAU * j / 8)) for j in range(8) for r in (1 if j % 2 == 0 else .55,)], (x, y, z), (1, 0, 0), (0, 0, 1), V((x * 2, 1, 0)).normalized(), .007, wm, 'oro', bisel=0)
for s in (1, -1): insignia(V((s * .141, .222, 1.092)), (0, 1, 0), (s, 0, 0), .022, .024, wm, .010); M.placa([(.017 * r * math.sin(TAU * j / 8), .017 * r * math.cos(TAU * j / 8)) for j in range(8) for r in (1 if j % 2 == 0 else .55,)], (s * .142, .222, 1.034), (0, 1, 0), (0, 0, 1), (s, 0, 0), .007, wm, 'oro', bisel=0)
M.pieza = 'mochila_cintas'
for x0, y0, z0, x1, y1, z1, w0, w1 in ((-.116, .322, .905, -.140, .330, .735, .008, .020), (.128, .286, .800, .136, .300, .655, .010, .015), (.100, .276, .792, .096, .282, .700, .009, .012), (-.100, .276, .792, -.092, .284, .690, .009, .013)): M.tubo([[V((x0 - w0, y0, z0)), V((x0, y0 + .007, z0)), V((x0 + w0, y0, z0)), V((x0, y0 - .004, z0))], [V((x1 - w1, y1, z1)), V((x1, y1 + .009, z1)), V((x1 + w1, y1, z1)), V((x1, y1 - .004, z1))]], wm, 'ambar')
# peluche: cabeza pintada, panza blanca, brazos y patas
wp_ = lambda *_: {'peluche': 1.0}; M.pieza = 'peluche'; M.linea = .8; M.liso = True; ZU = P.zona('peluche', (192, 384, 320, 512), [[V((-.08, 0, -.06)), V((.08, 0, -.06))], [V((-.08, 0, .06)), V((.08, 0, .06))]], False, 'peluche'); PC = V((0, .362, .930)); uv_p = lambda p, i, j: (192 + 64 + (p.x - PC.x) / .16 * 122, 384 + 64 + (p.z - PC.z) / .12 * 122)
M.esfera(PC, (.072, .054, .052), wp_, None, seg=10, ani=6, uvf=uv_p); M.liso = False
for s in (1, -1): M.esfera((s * .050, .352, .976), (.019, .012, .019), wp_, 'peluche', seg=6, ani=3); M.esfera((s * .056, .350, .848), (.014, .015, .021), wp_, 'peluche', seg=5, ani=3); M.caja((s * .024, .346, .782), (1, 0, 0), (0, 1, 0), (0, 0, -1), (.014, .018, .016), wp_, 'peluche', bisel=.15)
M.esfera((0, .344, .836), (.052, .043, .052), wp_, lambda i, j: 'blanco' if j in (1, 2) and i < 4 else 'peluche', seg=8, ani=5)
X, _, Z = ZU.puntos(); A = np.abs(X); C = lienzo(X, '#f0c679'); C = tinta(C, poligono(X, Z, [(-.075, -.010), (-.045, .002), (-.018, -.004), (0, .006), (.018, -.004), (.045, .002), (.075, -.010), (.07, -.07), (-.07, -.07)]), '#fff8ee'); C = tinta(C, elipse(A, Z, (.0300, .0060), .0072, .0084), '#2c1a24'); C = tinta(C, elipse(A, Z, (.0300, .0045), .0040, .0042), '#7fa07a'); C = tinta(C, elipse(X - np.sign(X) * .028, Z, (0, .0095), .0020, .0022), '#ffffff')
C = tinta(C, poligono(X, Z, [(-.0075, -.0030), (.0075, -.0030), (0, -.0105)]), '#7a4a3a'); C = tinta(C, trazo(A, Z, [(0, -.0100), (.0040, -.0185), (.0110, -.0205), (.0170, -.0160)], .0013), '#6b3f36')
for l in ([(.044, .0000), (.066, .0040)], [(.046, -.0070), (.066, -.0070)]): C = tinta(C, trazo(A, Z, l, .0016), '#7a4a2c')
for l in ([(-.004, .050), (.004, .050), (0, .026)], [(.014, .049), (.021, .047), (.012, .029)]): C = tinta(C, poligono(A if l[0][0] > 0 else X, Z, l), '#8a5630')
P.pinta(ZU, C); M.linea = 1.0
for i in range(v0, len(M.v)): M.v[i] = V(M.v[i]) + V((0, -.004, SUBE))      # todo el bulto, algo mas arriba
HUB.update({'mochila': ((0, .150, 1.180), (0, .325, .880), 'pecho'), 'peluche': ((0, .318, 1.015), (0, .341, .830), 'mochila')})

# ================================================= bolsas, correas y cintas del pantalon
fuera_p = lambda z: float(np.interp(z, [r[0] for r in PIE_[::-1]] + [.622, .660, .715, .780, .850], [r[1] + r[3] for r in PIE_[::-1]] + [.194, .187, .174, .158, .140]))      # hasta donde llega el pantalon hacia los lados
for s, q in S2:
    wq = lambda p, i=0, j=0, s=s: w_pant(p, lado=s); X_ = lambda x: s * x; ez = V((s * .97, -.16, .14)).normalized(); ex = V((s * .16, .985, 0)).normalized(); ey = ez.cross(ex); ey = ey if ey.z > 0 else -ey
    M.pieza = 'bolsa' + quita(q); M.caja(Q3(s * .222, .030, .516), ex, ey, ez, (.072, .080, .024), wq, 'crema', bisel=.10); M.caja(Q3(s * .224, .031, .592), ex, ey, ez, (.077, .028, .029), wq, 'crema', bisel=.08); M.linea = .6; M.placa([(.008 * math.cos(TAU * j / 6), .008 * math.sin(TAU * j / 6)) for j in range(6)], Q3(s * .222, .030, .578) + ez * .030, ex, ey, ez, .005, wq, 'oro', bisel=0); M.linea = .8
    M.pieza = 'correa_lado' + quita(q); G = [[V((s * x, y + u * .016, z)) for u in (-1, 1)] for x, y, z in ((fuera_p(.79) + .008, .034, .790), (fuera_p(.70) + .010, .036, .700), (.242, .038, .630), (.270, .040, .588), (.270, .040, .500), (.262, .040, .400))]; M.lamina(G, .007, wq, lambda i, j: 'morado' if i < 3 else 'ambar', signo=-s)
    G = [[V((s * x, y + u * .017, z)) for u in (-1, 1)] for x, y, z in ((.244, -.028, .452), (.250, -.026, .398), (.258, -.022, .340), (.252, -.020, .272))]; M.lamina(G, .007, wq, lambda i, j: 'ambar' if i == 1 else 'morado', signo=-s)
    # correa de delante, con punta dorada
    wt = lambda *_, q=q: {'tira' + q: 1.0}; x0, zf = (.108, .578) if s > 0 else (.102, .530); M.pieza = 'correa' + quita(q); zs = [.768, .700, .620, zf + .040, zf]; ya = [-(r + .012) for r in (.129, .134, .132, .128, .126)]; G = [[V((s * (x0 + u * .0165), y, z)) for u in (-1, 1)] for z, y in zip(zs, ya)]; M.lamina(G, .006, wt, lambda i, j: 'ambar' if i == 3 else 'morado', signo=s)
    if s < 0: insignia(V((s * x0, ya[1] - .004, .684)), (1, 0, 0), (0, -1, 0), .027, .028, wt, .011)
    # cordon ambar de la cintura a la cadera, y cintas sueltas a los lados
    M.pieza = 'cordon_cadera' + quita(q); M.linea = .6; M.manguera([Q3(s * .134, .118, .776), Q3(s * .154, .121, .735), Q3(s * .186, .100, .672), Q3(s * .206, .074, .640)], [(.0062, .0040)] * 4, wq, 'ambar', seg=4)
    wl = lambda *_, q=q: {'cinta' + q: 1.0}; M.pieza = 'cintas' + quita(q); M.linea = .8
    for l in ([(.206, .062, .690), (.262, .074, .570), (.306, .076, .440)], [(.250, .066, .520), (.296, .076, .400), (.336, .078, .275)]): M.manguera([V((s * x, y, z)) for x, y, z in l], [(.0120, .0045), (.0145, .0040), (.0160, .0040)], wl, 'ambar', seg=4, eje=(s * .80, .60, 0), fase=.785)
    M.linea = 1.0; HUB.update({'tira' + q: ((s * x0, -.130, .790), (s * x0, -.138, zf), 'cadera'), 'cinta' + q: ((s * .200, .060, .700), (s * .318, .078, .340), 'cadera')})

# ================================================= cola a rayas con la punta blanca
M.pieza = 'cola'; KO = [(-.030, .100, .775), (-.072, .200, .705), (-.145, .325, .650), (-.240, .435, .610), (-.335, .500, .550), (-.392, .500, .465), (-.385, .450, .380)]; NK = 15; pk = reparte(curva([V(k) for k in KO], 60), NK + 1); RK = np.interp(np.linspace(0, 1, NK + 1), [0, .12, .65, .88, .96, 1], [.028, .031, .044, .047, .042, .022]); NHC = 5


def w_cola(p, i=0, j=0): t = i / NK * NHC; b = min(int(t), NHC - 1); g = float(suave(.55, 1.45, t - b + (0 if t - b > .5 else 1))); a, c = (b, min(b + 1, NHC - 1)) if t - b > .5 else (max(b - 1, 0), b); return mez(('cola%d' % (a + 1), 1 - g), ('cola%d' % (c + 1), g))


r2 = np.random.default_rng(5); M.manguera(pk, [float(r) * (1 + float(r2.uniform(-.04, .04))) for r in RK], w_cola, lambda i, j: 'blanco' if i >= NK - 2 else ('ambar' if i % 2 == 0 else 'morado'), seg=7, eje=(0, 0, 1), tapa0=False); pb = [pk[round(NK * k / NHC)] for k in range(NHC + 1)]
for k in range(NHC): HUB['cola%d' % (k + 1)] = (tuple(pb[k]), tuple(pb[k + 1]), 'cadera' if k == 0 else 'cola%d' % k)

# ================================================= esqueleto
HU = {'raiz': ((0, 0, 0), (0, 0, .15), None), 'cadera': ((0, .0, .700), (0, .0, .830), 'raiz'), 'torso': ((0, .0, .830), (0, .0, 1.000), 'cadera'), 'pecho': ((0, .0, 1.000), (0, .0, 1.200), 'torso'), 'cuello': ((0, .0, 1.200), (0, -.030, 1.290), 'pecho'), 'cabeza': ((0, -.030, 1.290), (0, -.030, 1.560), 'cuello')}
for s, q in S2:
    m = lambda v: (s * v[0], v[1], v[2]); S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); fx = lambda f, z: (s * TOB.x + s * math.sin(rad(YAW)) * f, TOB.y - math.cos(rad(YAW)) * f, z)
    HU.update({'hombro' + q: ((s * .030, .002, 1.180), S, 'pecho'), 'brazo' + q: (S, S + d * TB, 'hombro' + q), 'antebrazo' + q: (S + d * TB, S + d * (TB + TA), 'brazo' + q), 'mano' + q: (S + d * (TB + TA), S + d * (TB + TA + .070), 'antebrazo' + q)})
    HU.update({k: v for k, v in MANOS.items() if k.endswith(q)}); HU.update({'muslo' + q: (m(CAD_), m(ROD), 'cadera'), 'pierna' + q: (m(ROD), m(TOB), 'muslo' + q), 'pie' + q: (m(TOB), fx(.105, .030), 'pierna' + q), 'puntera' + q: (fx(.105, .030), fx(.215, .030), 'pie' + q)})
HU.update(FAZ.HU)
for s, q in S2: HU['oreja' + q] = ((s * .108, -.004, 1.520), (s * .140, -.010, 1.612), 'cabeza')
HU.update(HUB); P.HU = HU = {n: (tuple(h), tuple(t), p) for n, (h, t, p) in HU.items()}
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dranx_mueve.py'), encoding='utf-8').read(), 'dranx_mueve.py', 'exec'))
P.guarda()

# Brando (tiburon): alto, musculoso y con cabeza de tiburon. Medidas y colores sacados de su lamina.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personaje import *
from andar import *

P = Personaje('brando', 'Brando'); M = P.M
P.color('morado', '#a888ba'); P.color('forro', '#5d3c74'); P.color('cinto', '#c795b9'); P.color('banda', '#7c5592'); P.color('puno_dentro', '#3b2350')
P.color('oro', '#fbe6a0', 'oro'); P.color('hueso', '#fbf6f0', 'hueso'); P.color('garra', '#8f8fb8', 'garra'); P.color('bota', '#95809e', 'cuero'); P.color('suela', '#6f5d80', 'cuero')
P.color('piel', '#dcd5e4', 'piel'); P.color('piel_media', '#c6bbdc', 'piel'); P.color('boca', '#2a0d1a', 'fija'); P.color('encia', '#7d3a4c', 'fija'); P.color('lengua', '#6d2a3c', 'fija')
AZUL, AZUL2, TRAZO, TRAZO2, MEDIA = '#7b9dcb', '#6481b3', '#83799f', '#aaa1c2', '#b3a9ca'
BASE = '#a888ba'; TONO1, TONO2, HONDO = '#845b9d', '#5a3b6e', '#4a2c5c'
lienzo = lambda X, c: np.ones((*X.shape, 3)) * srgb(c)


def w_tronco(p, i=0, j=0):
    z = p[2]; a = suave(1.10, 1.24, z); b = suave(1.34, 1.48, z); return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b))


# ================================================= torso (por delante; la espalda la tapa el abrigo)
AN = .925      # anchura del torso
TOR = [(1.08, .176, .124, .004), (1.20, .176, .125, .003), (1.28, .180, .128, .002), (1.36, .194, .136, .0), (1.44, .216, .147, -.002), (1.51, .234, .155, -.004), (1.57, .240, .150, .0), (1.615, .232, .134, .005), (1.648, .204, .117, .010), (1.672, .152, .106, .014), (1.70, .106, .099, .016)]
Z_PEC = ([0, .02, .07, .13, .175, .205, .26], [1.547, 1.521, 1.506, 1.499, 1.504, 1.524, 1.57])


def musculo(x, z):
    ax = abs(x) / AN; d = z - float(np.interp(ax, *Z_PEC))
    h = .025 * suave(-.010, .012, d) * (1 - .92 * suave(.035, .135, d)) * (1 - suave(.175, .245, ax)) * (1 - .8 * math.exp(-(ax / .012) ** 2))
    h += .008 * math.exp(-((z - (1.618 + .16 * ax)) / .011) ** 2) * suave(.018, .04, ax) * (1 - suave(.16, .20, ax))    # clavicula
    h += .004 * suave(.10, .16, ax) * math.exp(-((z - 1.27) / .06) ** 2)                                                # oblicuo
    return float(h)


FT = np.concatenate([np.linspace(1.10, 1.24, 3)[:-1], np.linspace(1.24, 1.485, 7)[:-1], np.linspace(1.485, 1.545, 7)[:-1], np.linspace(1.545, 1.69, 8)]); NT = 21; GT = []
for z, (rx, ry, yc) in zip(FT, pchip(TOR, FT)):
    fila = []
    for j in range(NT):
        q = 2 * j / (NT - 1) - 1; a = rad(122) * math.copysign(abs(q) ** 1.12, q); x, y = se(a, rx, ry, 2.3); n = V((x / rx ** 2, y / ry ** 2, 0)).normalized()
        fila.append(V((x, y + yc, z)) + n * musculo(x, z) * float(suave(-.1, .35, math.cos(a))))
    GT.append(fila)
Z1 = P.zona('torso', (512, 384, 896, 768), GT, False, 'piel'); M.liso = True; M.pieza = 'torso'
ix = [[M.vert(p, w_tronco(p)) for p in r] for r in GT]
for i in range(len(GT) - 1):
    for j in range(NT - 1):
        k = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)); m = sum((GT[a][b] for a, b in k), V((0, 0, 0))) / 4
        M.cara([ix[a][b] for a, b in k], None, V((m.x, m.y - .02, 0)), [Z1.uv(None, a, b) for a, b in k])
X, Y, Z = Z1.puntos(); A = np.abs(X) / AN; C = lienzo(X, '#dcd5e4'); px = .0016
bz = poligono(A, Z, [(.100, 1.24), (.128, 1.287), (.158, 1.312), (.30, 1.322), (.30, 1.0), (.10, 1.0)], px); C = tinta(C, bz, AZUL); C = tinta(C, bz * borde(A - .172 - .25 * (Z - 1.25)), AZUL2)
for t in ([(.006, 1.3915), (.040, 1.3925), (.077, 1.3850), (.102, 1.4060), (.111, 1.3985), (.086, 1.3695), (.046, 1.3755), (.010, 1.3815)], [(.008, 1.3205), (.040, 1.3215), (.074, 1.3140), (.098, 1.3400), (.107, 1.3320), (.083, 1.2985), (.046, 1.3045), (.012, 1.3095)],
          [(.012, 1.4640), (.050, 1.4590), (.084, 1.4410), (.113, 1.4050), (.103, 1.4040), (.077, 1.4290), (.047, 1.4480), (.012, 1.4530)], [(.010, 1.2560), (.050, 1.2530), (.076, 1.2700), (.062, 1.2400), (.012, 1.2430)]): C = tinta(C, poligono(A, Z, t, px), MEDIA)
for t in ([(.205, 1.462), (.165, 1.452), (.126, 1.430), (.160, 1.438), (.205, 1.444)], [(.208, 1.418), (.168, 1.408), (.124, 1.382), (.162, 1.392), (.208, 1.399)], [(.208, 1.374), (.170, 1.366), (.130, 1.341), (.166, 1.350), (.208, 1.356)]): C = tinta(C, poligono(A, Z, t, px), TRAZO)
for pts, w, c in (([(.0, 1.612), (.0, 1.553)], .0042, TRAZO), ([(.003, 1.545), (.02, 1.519), (.07, 1.503), (.13, 1.496), (.175, 1.502), (.21, 1.524)], .0050, TRAZO), ([(.012, 1.4605), (.05, 1.455), (.082, 1.437), (.112, 1.404)], .0038, TRAZO),
                  ([(.0, 1.452), (.0, 1.386)], .0034, TRAZO), ([(.0, 1.370), (.0, 1.285)], .0038, TRAZO), ([(.008, 1.387), (.045, 1.385), (.08, 1.378), (.106, 1.398)], .0040, TRAZO), ([(.012, 1.3155), (.045, 1.314), (.076, 1.309), (.102, 1.342)], .0042, TRAZO),
                  ([(.090, 1.285), (.074, 1.262), (.060, 1.238)], .0036, TRAZO), ([(.03, 1.628), (.09, 1.634), (.15, 1.645)], .0026, TRAZO2)): C = tinta(C, trazo(A, Z, pts, w, px=px), c)
P.pinta(Z1, C)

# ================================================= cuello
CU = [(1.56, .108, .092, .024), (1.62, .099, .096, .022), (1.68, .094, .100, .019), (1.74, .094, .105, .015), (1.80, .098, .111, .010), (1.847, .101, .112, .006), (1.884, .088, .095, .004)]
FC = np.linspace(1.60, 1.887, 8); NC = 18; GC = [[V((*(lambda q: (q[0], q[1] + yc))(se(TAU * j / NC + math.pi, rx, ry, 2.15)), z)) for j in range(NC)] for z, (rx, ry, yc) in zip(FC, pchip(CU, FC))]


def w_cuello(p, i=0, j=0):
    a = suave(1.60, 1.70, p[2]); b = suave(1.72, 1.83, p[2]); return mez(('pecho', 1 - a), ('cuello', a * (1 - b)), ('cabeza', a * b))


M.pieza = 'cuello'; Z2 = P.zona('cuello', (768, 768, 1024, 1024), GC, True, 'piel'); M.tubo(GC, w_cuello, None, uvf=Z2.uv, tapa0=False, tapa1=False)
X, Y, Z = Z2.puntos(); A = np.abs(X); C = lienzo(X, '#dcd5e4'); px = .0018
lim = .030 - (1.787 - Z) * .40; C = tinta(C, borde(Y - lim), AZUL); C = tinta(C, borde(Y - lim - .035 - .5 * (1.79 - Z)), AZUL2)
C = tinta(C, poligono(X, Z, [(-.080, 1.86), (.080, 1.86), (.070, 1.775), (.046, 1.715), (.012, 1.668), (-.006, 1.672), (-.040, 1.722), (-.070, 1.778)], px) * (Y < 0), MEDIA)
for pts, w in (([(.018, 1.632), (.044, 1.695), (.080, 1.775)], .0036), ([(.008, 1.630), (.017, 1.680), (.026, 1.735)], .0024)): C = tinta(C, trazo(A, Z, pts, w, px=px) * (Y < 0), TRAZO)
P.pinta(Z2, C)

# ================================================= cabeza: s hacia el hocico, u hacia arriba, el ojo en (0, 0)
OJO = 1.912; EH = .90      # altura del ojo y tamano de la cabeza


def mu(s, u, x=0.0): return V((x * EH, -s * EH - .052, OJO + u * EH))


#        s      techo   labio   ancho  medio   labio x
SUP = [(-.205, -.090, -.150, .066, -.115, .056), (-.185, -.062, -.158, .092, -.100, .080), (-.13, -.006, -.135, .113, -.070, .100), (-.07, .020, -.095, .1235, -.050, .117), (-.043, .027, -.0735, .127, -.041, .1215), (0, .034, -.060, .126, -.030, .1205),
       (.046, .038, -.046, .1175, -.018, .1115), (.09, .039, -.044, .103, -.008, .093), (.110, .038, -.0490, .095, -.005, .076), (.124, .036, -.0540, .088, -.003, .054), (.134, .034, -.0510, .081, -.001, .012), (.160, .029, -.022, .060, .006, .006), (.180, .018, .003, .027, .010, .003), (.188, .012, .008, .005, .010, .001)]
FS = [-.205, -.185, -.16, -.13, -.10, -.07, -.043, -.02, 0, .022, .046, .068, .09, .108, .120, .1275, .134, .145, .158, .170, .180, .188]; GS = []
for s, (te, la, an_, me, xl) in zip(FS, pchip(SUP, FS)):
    h, b, k = te - me, me - la, min(1, xl / .05); q = xl - .009 if xl > .02 else xl * .5
    med = [(xl, la), (xl + (an_ - xl) * .6, la + b * .20), (an_ * .975, la + b * .56), (an_, me), (an_ * .955, me + h * .32), (an_ * .83, me + h * .61), (an_ * .61, me + h * .83), (an_ * .32, me + h * .96)]
    GS.append([mu(s, u, x) for x, u in med] + [mu(s, te)] + [mu(s, u, -x) for x, u in med[::-1]] + [mu(s, la + .002 * k, -q), mu(s, la + .017 * k, -q * .62), mu(s, la + .024 * k, 0), mu(s, la + .017 * k, q * .62), mu(s, la + .002 * k, q)])
cab = lambda p, i=0, j=0: {'cabeza': 1.0}
M.pieza = 'cabeza'; Z3 = P.zona('cabeza', (0, 512, 512, 1024), GS, True, 'piel'); v0 = len(M.v); M.tubo(GS, cab, lambda i, j: None if j < 16 or FS[i] >= .134 or FS[i] < -.05 else 'encia' if j in (16, 21) else 'boca', uvf=Z3.uv)
for i in range(v0, len(M.v)): k = (-M.v[i][1] - .052) / EH; M.li[i] *= 1 - .75 * float(suave(.140, .165, k))
OG = 1.22      # tamano del ojo pintado
X, Y, Z = Z3.puntos(); s_, u_ = (-Y - .052) / EH, (Z - OJO) / EH; A = np.abs(X) / EH; C = lienzo(X, '#dcd5e4'); px = .0011
lb = np.interp(s_, [-.112, -.104, -.098, -.07, -.04, 0, .02, .058, .119, .15, .181, .19], [-.30, -.10, -.069, -.054, -.040, -.0345, -.030, -.013, .012, .017, .012, .008])
az = borde(u_ - lb); C = tinta(C, az, AZUL); C = tinta(C, az * borde(lb + .016 + .10 * np.clip(-s_, -.2, .05) - u_) * (s_ < .06), AZUL2)
lado = A > .055
so, uo = s_ / OG, (u_ + .0125) / OG; C = tinta(C, trazo(so, uo, [(-.040, .012), (-.012, .0205), (.018, .017), (.046, .001)], .0052, px=px) * lado, '#34507e')
ojo = [(-.027, .002), (-.012, .0115), (.012, .0105), (.030, .0005), (.012, -.0085), (-.012, -.0085)]
C = tinta(C, poligono(so, uo, [(x * 1.16, y * 1.28) for x, y in ojo], px) * lado, '#1c1530'); C = tinta(C, poligono(so, uo, [(-.025, .001), (-.011, .0085), (.006, .0075), (.016, .000), (.006, -.0072), (-.012, -.0072)], px) * lado, '#fbf7f2')
C = tinta(C, borde(.0066 - np.hypot(so - .006, uo - .0012)) * lado * (uo < .0095), '#1c1530'); C = tinta(C, borde(.0019 - np.hypot(so - .003, uo - .0042)) * lado, '#ffffff')
C = tinta(C, trazo(so, uo, [(-.034, -.004), (-.006, -.0165), (.030, -.007)], .0020, px=px) * lado, '#4b6293'); C = tinta(C, trazo(s_, u_, [(.112, .0085), (.119, .002), (.1235, -.0045)], .0032, px=px) * (A > .03), '#1c1430')
C = tinta(C, trazo(s_, u_, [(-.052, -.060), (-.060, -.078), (-.056, -.098)], .0030, px=px) * lado, TRAZO); C = tinta(C, trazo(s_, u_, [(.128, .012), (.142, .002), (.150, -.012)], .0018, px=px) * lado, TRAZO2)
C = tinta(C, ((Z3.J < .34) | ((Z3.J > 15.66) & (Z3.J <= 16))) * (s_ > -.044) * (s_ < .1335), '#7d3a4c'); P.pinta(Z3, C)

# ------------------------------------------------- mandibula
INF = [(-.115, -.070, -.165, .104), (-.066, -.068, -.196, .119), (-.043, -.0745, -.201, .1205), (-.02, -.087, -.2025, .119), (0, -.098, -.202, .1135), (.046, -.1225, -.198, .0945), (.08, -.1385, -.190, .068), (.092, -.1435, -.184, .050), (.100, -.148, -.175, .031), (.105, -.154, -.165, .010)]
FI = [-.115, -.09, -.066, -.043, -.02, 0, .022, .046, .064, .08, .092, .100, .105]; GI = []
for s, (la, ba, an_) in zip(FI, pchip(INF, FI)):
    h = la - ba; k = min(1, an_ / .05); q = max(an_ - .009, an_ * .5); med = [(an_ * .35, ba + h * .015), (an_ * .66, ba + h * .10), (an_ * .90, ba + h * .33), (an_ * 1.015, ba + h * .66), (an_, la)]
    GI.append([mu(s, ba)] + [mu(s, u, x) for x, u in med] + [mu(s, la - .001, q), mu(s, la - .013 * k, q * .6), mu(s, la - .011 * k, 0), mu(s, la - .013 * k, -q * .6), mu(s, la - .001, -q)] + [mu(s, u, -x) for x, u in med[::-1]])


def w_mand(p, i=0, j=0):
    a = float(suave(-.085, -.035, (-p[1] - .052) / EH)); return mez(('mandibula', a), ('cabeza', 1 - a))


M.pieza = 'mandibula'; Z4 = P.zona('mandibula', (512, 768, 768, 1024), GI, True, 'piel'); M.tubo(GI, w_mand, lambda i, j: None if j < 5 or j > 10 or FI[i] < -.05 else 'encia' if j in (5, 10) else 'boca', uvf=Z4.uv)
X, Y, Z = Z4.puntos(); s_, u_ = (-Y - .052) / EH, (Z - OJO) / EH; C = lienzo(X, '#dcd5e4')
C = tinta(C, trazo(s_, u_, [(-.062, -.120), (-.050, -.145), (-.022, -.170)], .0034, px=.0016), TRAZO); C = tinta(C, (((Z4.J > 4.70) & (Z4.J <= 5)) | ((Z4.J >= 11) & (Z4.J < 11.30))) * (s_ > -.044), '#7d3a4c'); P.pinta(Z4, C)

# ------------------------------------------------- por dentro de la boca, lengua y dientes
M.pieza = 'boca'; M.linea = 0.0; sup = lambda s: pchip(SUP, s)[0]; inf = lambda s: pchip(INF, s)[0]; an = []
for s, kw in ((-.055, 1), (-.02, 1), (.02, 1), (.05, 1), (.072, .97), (.088, .80), (.097, .45)):
    a, b = sup(min(s, .080)), inf(min(s, .080)); w = (min(a[4], b[2]) - .014) * kw; t, f = a[1] + .014, b[0] - .009; an.append([mu(s, t, w * .9), mu(s, t, -w * .9), mu(s, (t + f) / 2, -w), mu(s, f, -w * .9), mu(s, f, w * .9), mu(s, (t + f) / 2, w)])
M.tubo(an, lambda p, i, j: {'cabeza': 1} if j < 2 else {'mandibula': 1} if j in (3, 4) else {'cabeza': .5, 'mandibula': .5}, 'boca')
f = inf(.03)[0]; M.esfera(mu(.034, f - .010), (.050, .056, .012), lambda p, i, j: {'mandibula': 1}, 'lengua', ejes=(V((1, 0, 0)), V((0, -.895, -.446)), V((0, -.446, .895))), seg=8, ani=5)


def borde_labio(tabla, k, sfin, n, rec):
    """Puntos repartidos por el labio, de comisura a comisura, con su tangente y hacia fuera."""
    S = np.linspace(-.010, sfin, 60); q = pchip(tabla, S); lab, xl = q[:, k[0]], q[:, k[1]] - rec
    Q = [mu(s, u, max(x, 0)) for s, u, x in zip(S, lab, xl)]; Q += [V((-p.x, p.y, p.z)) for p in Q[::-1]]; L = [0.0]
    for a, b in zip(Q, Q[1:]): L.append(L[-1] + (b - a).length)
    out = []
    for m in range(n):
        x = (m + .5) / n * L[-1]; i = min(max(np.searchsorted(L, x) - 1, 0), len(Q) - 2); f = (x - L[i]) / max(L[i + 1] - L[i], 1e-9); p = Q[i].lerp(Q[i + 1], f)
        a = Q[max(i - 3, 0)]; b = Q[min(i + 4, len(Q) - 1)]; t = (b - a).normalized(); o = t.cross(V((0, 0, 1))); o.normalize(); out.append((p, t, o if o.y < 0 or abs(o.x) > .3 and o.x * p.x > 0 else -o, abs(2 * x / L[-1] - 1)))
    return out


M.pieza = 'dientes'; M.liso = False; M.linea = .35
for tabla, k, sfin, n, rec, sen, hue in ((SUP, (1, 4), .1345, 18, .0055, -1, 'cabeza'), (INF, (0, 2), .1045, 16, .0055, 1, 'mandibula')):
    for m, (p, t, o, e) in enumerate(borde_labio(tabla, k, sfin, n, rec)):
        al = (.0300 if sen < 0 else .0255) * (1 - (.36 * (1 - e / .42) ** 2 if e < .42 else .58 * ((e - .42) / .58) ** 1.5)) * (1 + .08 * math.sin(m * 2.4)); an_ = .0112 * (1 - .32 * e); d = V((0, 0, sen)) if sen < 0 else V((0, -.21, .978)); pun = p + d * al - o * al * .10; ba = p - d * .005
        q = [ba - t * an_, ba + o * .0055, ba + t * an_, ba - o * .0055]; c = [M.vert(x, {hue: 1.0}) for x in q + [pun]]
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; M.cara([c[i], c[(i + 1) % 4], c[4]], 'hueso', (a + b) / 2 - ba)
M.linea = 1.0

# ================================================= gorra
GI_ = rad(17); C0 = V((0, .0128, OJO - .0040)); Gf = V((0, -math.cos(GI_), math.sin(GI_))); Gn = V((0, math.sin(GI_), math.cos(GI_))); Gx = V((1, 0, 0)); NG = 12


def go(a, h, rf, rw): return C0 + (Gx * (rw * math.sin(a)) + Gf * (rf * math.cos(a)) + Gn * (h + .034 * max(0, math.cos(a)) ** 1.6 * suave(.045, .11, h) - .042 * max(0, -math.cos(a)) ** 1.4)) * EH


M.pieza = 'gorra'; an = [[go(TAU * j / NG, h, rf, rw) for j in range(NG)] for h, rf, rw in ((-.006, .1235, .1150), (.0, .1265, .1180), (.033, .1265, .1180), (.036, .1285, .1205), (.062, .1400, .1390), (.082, .1440, .1450), (.101, .1220, .1240), (.113, .070, .072))]
f0 = len(M.f); M.tubo(an, cab, lambda i, j: 'banda' if i <= 1 else 'morado'); M.facetar(f0, .06, 3)
M.pieza = 'gorra_adorno'; cin = [go(rad(a), .0045, .1320, .1235) for a in np.linspace(-104, 104, 13)]; M.linea = .6; M.liso = True; M.manguera(cin, .0062, cab, 'oro', seg=4, eje=Gn, fase=.785)
for s in (1, -1): M.esfera(go(rad(104 * s), .0055, .1330, .1250), .0125, cab, 'oro', seg=6, ani=5)
M.liso = False; pi = go(0, .066, .1405, .14); no = (Gf * .985 + Gn * .16).normalized(); up = (Gn - no * Gn.dot(no)).normalized()
M.placa([(x * 1.22, y * 1.22) for x, y in ((0, .025), (.010, .020), (.020, .021), (.019, .002), (.012, -.013), (0, -.025), (-.012, -.013), (-.019, .002), (-.020, .021), (-.010, .020))], pi - no * .004, Gx, up, no, .009, cab, 'oro', bisel=.30, alto=1.5); M.linea = 1.0

# ================================================= abrigo (con aberturas a los lados, como en la lamina)
rnd = np.random.default_rng(11); jit = lambda a: float(rnd.uniform(-a, a))
ZC, ZH, ZE = 1.215, .385, .550      # cintura, bajo de los delanteros y bajo de la espalda
AB = [(1.700, .122, .108, .022, .112, .112, 2.1), (1.690, .176, .130, .021, .120, .122, 2.2), (1.671, .250, .150, .019, .130, .134, 2.4), (1.648, .298, .166, .019, .136, .142, 2.6), (1.600, .312, .186, .020, .142, .150, 2.9), (1.530, .294, .200, .019, .146, .158, 2.9), (1.450, .260, .1945, .0105, .150, .164, 2.7), (1.335, .230, .1765, .0065, .152, .170, 2.4), (1.215, .214, .156, .002, .158, .176, 2.2),
      (1.12, .258, .180, .010, .176, .190, 2.15), (.97, .318, .224, .018, .200, .213, 2.1), (.80, .372, .266, .026, .228, .238, 2.1), (.60, .424, .306, .034, .258, .266, 2.1), (.385, .474, .344, .042, .290, .296, 2.1)]
NF = 8      # fila de la cintura
NA = 21; PLI = [0, .15, -.30, .40, -.25, 0, -.35, .10, .03, 0, 0, 0, .03, .10, -.35, 0, -.25, .40, -.30, .15, 0]
PANOS = {'d': (0, 5, ZH, ((1, 40), (2, 104))), 'a': (5, 15, ZE, ((3, 112), (4, 136), (5, 180), (6, 224), (7, 248))), 'i': (15, 20, ZH, ((8, 256), (9, 320)))}      # columnas, bajo y cadenas (numero, angulo)


def abrigo(z, c, saca=0.0):
    """Punto del abrigo a la altura z; c va de 0 (borde derecho) a 1 (borde izquierdo) dando la vuelta por la espalda."""
    rx, ry, yc, o0, o1, n = pchip([r for r in AB[::-1]], z)[0]; a0, a1 = (math.asin(min(1, o / rx) ** (n / 2)) for o in (o0, o1)); A = a0 + c * (TAU - a0 - a1)
    t = max(0.0, (ZC - z) / (ZC - ZH)); f = c * (NA - 1); k = min(int(f), NA - 2); saca += .040 * t ** .75 * (PLI[k] * (1 - f + k) + PLI[k + 1] * (f - k))
    x, y = se(-A, rx + saca, ry + saca, n + (.9 + 1.5 * float(suave(1.20, 1.30, z))) * float(suave(-.05, -.45, math.cos(A)))); return V((x, y + yc, z)), math.degrees(A)


def pano(A): return 'd' if A < 108 else 'a' if A < 252 else 'i'


def w_falda(z, A, pa=None):
    _, _, zh, cad = PANOS[pa or pano(A)]; t = max(0.0, (ZC - z) / (ZC - zh)); an = [q[1] for q in cad]; k = int(np.clip(np.searchsorted(an, A) - 1, 0, len(an) - 2)); f = float(suave(0, 1, (A - an[k]) / (an[k + 1] - an[k]))); r = []
    x = t * 3; b = min(int(x), 2); g = x - b; o, q = (b, min(b + 1, 2)) if g > .5 else (b - 1, b); m = float(suave(0, 1, g - .5 if g > .5 else g + .5))
    for c, wc in ((cad[k][0], 1 - f), (cad[k + 1][0], f)):
        for h, wh in ((o, 1 - m), (q, m)): r += [(n_, x_ * wc * wh) for n_, x_ in w_tronco((0, 0, z)).items()] if h < 0 else [('abrigo%d_%d' % (c, h + 1), wc * wh)]
    return mez(*r)


def w_abrigo(p, A, pa=None):
    if p[2] < ZC - .02: return w_falda(p[2], A, pa)
    w = w_tronco(p); q = '.L' if p[0] > 0 else '.R'; h = float(suave(.15, .285, abs(p[0])) * suave(1.44, 1.60, p[2])) * .7; b = float(suave(.235, .30, abs(p[0])) * suave(1.36, 1.44, p[2]) * suave(1.62, 1.52, p[2])) * .14
    return mez(*[(k, x * (1 - h - b)) for k, x in w.items()], ('hombro' + q, h), ('brazo' + q, b))


TALLE = []
for i in range(NF + 1):
    fila = []
    for j in range(NA): p, A = abrigo(AB[i][0], j / (NA - 1)); g = (.0030 if abs(A - 180) > 62 else .0) if 4 <= i <= NF - 1 else 0; fila.append((p + V((jit(g), jit(g), jit(g * 1.5))), A))
    TALLE.append(fila)


def hoja(filas, pa=None, uvf=None, **k):
    f0 = len(M.f); r = M.lamina([[q[0] for q in r] for r in filas], .010, lambda p, i, j: w_abrigo(p, filas[i][j][1], pa), (None, 'forro', 'morado'), uvf=uvf, signo=-1, **k); M.facetar(f0, .13 if pa else .07, 5, 1.0); return r


M.pieza = 'abrigo'; ZT = P.zona('abrigo', (0, 256, 384, 512), [[q[0] for q in r] for r in TALLE], False, 'tela'); FT_, DT_ = hoja(TALLE, None, ZT.uv, abierto=(NF,)); FALDA = [[q for q in TALLE[NF]]] + [[None] * NA for _ in range(5)]
for pa, (j0, j1, zh, _) in PANOS.items():
    filas = [TALLE[NF][j0:j1 + 1]]
    for i in range(NF + 1, NF + 6):
        z = ZC - (ZC - AB[i][0]) * (ZC - zh) / (ZC - ZH); fila = []
        for j in range(j0, j1 + 1):
            p, A = abrigo(z, j / (NA - 1))
            if i == NF + 5: p.z += (-.030 if j in (j0, j1) else .016 * math.sin(j * 2.1) + .014) if pa != 'a' else (.100 * (abs(j - 10) / 5) ** 1.5 - .045)
            fila.append((p, A)); FALDA[i - NF][j] = (p, A)
        filas.append(fila)
    FALDA.append((pa, filas, j0))
ZF = P.zona('faldon', (0, 0, 384, 256), [[q[0] for q in r] for r in FALDA[:6]], False, 'tela')
for pa, filas, j0 in FALDA[6:]: j1 = PANOS[pa][1] + 1; hoja(filas, pa, lambda p, i, j, j0=j0: ZF.uv(None, i, j0 + j), pegado=(FT_[NF][j0:j1], DT_[NF][j0:j1]), abierto=(0,))
# pliegues pintados: rinones, uves de la cintura y tabla del centro de la espalda
X, Y, Z = ZT.puntos(); C = lienzo(X, BASE); at = Y > .02; px = .0030
C = tinta(C, poligono(X, Z, [(-.275, 1.505), (-.262, 1.520), (-.222, 1.578), (-.132, 1.540), (.132, 1.540), (.222, 1.578), (.262, 1.520), (.275, 1.505), (.30, 1.20), (-.30, 1.20)], px) * at, TONO1); C = tinta(C, poligono(X, Z, [(-.262, 1.480), (-.195, 1.430), (.195, 1.430), (.262, 1.480), (.30, 1.20), (-.30, 1.20)], px) * at, TONO2)
for t, c in (([(-.125, 1.268), (0, 1.256), (.125, 1.268), (0, 1.230)], TONO1), ([(-.085, 1.258), (0, 1.250), (.085, 1.258), (0, 1.238)], BASE)): C = tinta(C, poligono(X, Z, t, px) * at, c)
for s in (1, -1): C = tinta(C, poligono(X, Z, [(s * .185, 1.36), (s * .225, 1.42), (s * .155, 1.30)], px) * at, TONO1)
P.pinta(ZT, C)
X, Y, Z = ZF.puntos(); C = lienzo(X, BASE); ga = np.array([[q[1] for q in r] for r in FALDA[:6]]); fi, fj = ZF.I, ZF.J; i0 = np.minimum(fi.astype(int), 4); j0_ = np.minimum(fj.astype(int), NA - 2); a_, b_ = fi - i0, fj - j0_; D = ((ga[i0, j0_] * (1 - b_) + ga[i0, j0_ + 1] * b_) * (1 - a_) + (ga[i0 + 1, j0_] * (1 - b_) + ga[i0 + 1, j0_ + 1] * b_) * a_ - 180) * .0055; g = lambda l: [(a * .0055, z) for a, z in l]; px = .0036
for t in ([(0, .905), (27, .80), (31, .44), (8, .44)], [(0, .905), (-33, .81), (-41, .44), (-16, .44)], [(33, 1.215), (51, 1.215), (38, 1.03)], [(-33, 1.215), (-51, 1.215), (-38, 1.03)], [(108, 1.215), (122, 1.215), (112, .92)], [(-108, 1.215), (-122, 1.215), (-112, .92)]): C = tinta(C, poligono(D, Z, g(t), px), TONO1)
C = tinta(C, poligono(D, Z, g([(-74, 1.23), (-66, 1.10), (-57, 1.155), (-46, 1.06), (-37, 1.150), (-18, 1.140), (0, 1.118), (18, 1.140), (37, 1.150), (46, 1.06), (57, 1.155), (66, 1.10), (74, 1.23)]), px), TONO2)
for t, c in (([(-34, 1.196), (0, 1.176), (34, 1.196), (0, 1.146)], TONO1), ([(-24, 1.182), (0, 1.166), (24, 1.182), (0, 1.152)], BASE)): C = tinta(C, poligono(D, Z, g(t), px), c)
P.pinta(ZF, C)

# botones del borde derecho
M.pieza = 'botones'; M.liso = True; M.linea = .55
for z in (1.375, 1.262, 1.150, 1.035):
    p, A = abrigo(z, .024); q, _ = abrigo(z, .060); o, _ = abrigo(z - .02, .024); n = (q - p).cross(o - p).normalized(); n = n if n.y < 0 else -n; w = w_abrigo(p, A)
    ex = (q - p).normalized(); M.esfera(p + n * .003, (.0150, .0150, .0088), lambda *_, w=w: w, 'oro', ejes=(ex, n.cross(ex), n), seg=6, ani=4)
M.liso = False; M.linea = 1.0


def sobre(z, c, h):
    p, A = abrigo(z, c); a = abrigo(z, min(c + .01, 1))[0] - abrigo(z, max(c - .01, 0))[0]; b = abrigo(min(z + .006, 1.697), c)[0] - abrigo(z - .006, c)[0]; n = a.cross(b).normalized(); n = n if n.dot(V((p.x, p.y, .12))) > 0 else -n; return p + n * h, A


# solapas: tiras rectas a lo largo del borde; la izquierda es mas ancha y tiene muesca
M.pieza = 'solapas'; M.linea = .8
for s, c0, tira in ((1, 1.0, ((1.676, .070), (1.620, .066), (1.560, .060), (1.545, .034), (1.450, .030), (1.350, .022), (1.255, .008))), (-1, 0.0, ((1.676, .038), (1.620, .038), (1.550, .036), (1.480, .030), (1.420, .020), (1.365, .006)))):
    G = []; an_ = []
    for z, an in tira:
        an_.append([]); fila = []
        for k in range(3): c = abs(c0 - k / 2 * an); p, A = sobre(z, c, .009 + .006 * k / 2); fila.append(p); an_[-1].append(A)
        G.append(fila)
    f0 = len(M.f); M.lamina(G, .007, lambda p, i, j: w_abrigo(p, an_[i][j]), 'morado', signo=s); M.facetar(f0, .05, 9)

# cuello levantado y pegado al del tiburon, con forro claro; la punta izquierda va abierta
M.pieza = 'cuello_abrigo'; M.linea = 1.0; NC_ = 15; G = []; CA0, CA1 = 48, 46
for i, t in enumerate((0, .33, .66, .91, 1.0)):
    fila = []
    for j in range(NC_ + 1):
        jj = j; j = min(j, NC_ - 2) if j < NC_ else NC_ - 1; c = j / (NC_ - 1); g = CA0 + c * (360 - CA0 - CA1); A = rad(g); fr = max(0, math.cos(A)) if A < math.pi / 2 or A > 1.5 * math.pi else 0; x, y = se(-A, .128 + .024 * t + .030 * t * fr, .118 + .028 * t + .012 * t * fr, 2.1)
        p = V((x, y + .022, 1.674 + t * (.084 + .030 * float(suave(55, 135, abs(g - 180)))) - .012 * fr * (1 - t)))
        if j >= NC_ - 3: k = j - NC_ + 3; p = V(((.134, .176, .226)[k] + .014 * t, (.000, -.044, -.076)[k] - .014 * t, (1.672, 1.664, 1.656)[k] + t * (.100, .102, .096)[k]))
        if jj == NC_ - 1: p = None      # se calcula despues: columna del filo
        fila.append(p)
    fila[-2] = fila[-3].lerp(fila[-1], .86); G.append(fila)
f0 = len(M.f); M.lamina(G, .010, lambda p, i, j: mez(('pecho', 1 - .075 * i), ('cuello', .075 * i)), ('morado', lambda i, j: 'morado' if i == 3 or j == NC_ - 1 else 'piel_media', 'morado'), signo=1); M.facetar(f0, .05, 4)
M.linea = .3
for t in (.16, .74): p = V(G[1][-1]).lerp(V(G[4][-1]), t).lerp(V(G[1][-3]).lerp(V(G[4][-3]), t), .36); n = (V((.06, -.30, p.z)) - p).normalized(); M.esfera(p + n * .010, .0052, lambda *_: {'pecho': .8, 'cuello': .2}, 'garra', seg=5, ani=3)
M.linea = 1.0

# ================================================= mangas, punos y manos
HOM = V((.258, .005, 1.582)); DIR_ = V((math.sin(rad(40)), 0, -math.cos(rad(40)))); TB, TA = .310, .280; DT = TB + TA - .575       # hombro, direccion, largo de brazo y antebrazo
MAN = [(-.095, .058, .070), (-.055, .094, .098), (.012, .107, .106), (.075, .103, .102), (.122, .083, .087), (.155, .096, .095), (.220, .088, .089), (.275, .074, .080), (.312, .090, .088), (.360, .080, .082), (.430, .082, .081), (.500, .075, .076), (.545, .068, .068)]


def w_brazo(q, t):
    a = float(suave(-.09, .05, t)); b = float(suave(TB - .055, TB + .055, t)); c = float(suave(TB + TA - .02, TB + TA + .015, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - b)), ('antebrazo' + q, a * b * (1 - c)), ('mano' + q, a * b * c))


for s, q in ((1, '.L'), (-1, '.R')):
    S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); up = V((-s * DIR_.z, 0, s * s * DIR_.x)); fr = V((0, -1, 0)); en = lambda t, x=0.0, y=0.0: S + d * t + up * x + fr * y; tt_ = lambda p: (V(p) - S).dot(d)
    wb = lambda p, i=0, j=0: w_brazo(q, tt_(p)); NM = 8; M.pieza = 'manga' + quita(q)
    an = [[en(t + (jit(.010) if 1 < i < 11 else 0), (.0, .014, .010, .004)[i] * (i < 4) + (ra + jit(.005)) * math.cos(TAU * j / NM + .35) if i < 4 else (ra + jit(.005)) * math.cos(TAU * j / NM + .35), (rb + jit(.005)) * math.sin(TAU * j / NM + .35)) for j in range(NM)] for i, (t, ra, rb) in enumerate(MAN)]
    zm = P.zona('manga' + quita(q), (384, 0, 704, 192) if s > 0 else (704, 0, 1024, 192), an, True, 'tela'); f0 = len(M.f); M.tubo(an, wb, None, uvf=zm.uv); M.facetar(f0, .06, 7 + s, .75)
    # arrugas: 0 grados por fuera, 180 en la sisa y en el pliegue del codo
    zm.puntos(); G_ = (np.degrees(TAU * zm.J / NM + .35) + 180) % 360 - 180; T_ = np.interp(zm.I, range(len(MAN)), [r[0] for r in MAN]); D = np.abs(G_) * .0016; C = lienzo(D, BASE); g = lambda l: [(a * .0016, z) for a, z in l]
    for l, c in (([(182, .150), (110, .128), (28, .112), (110, .106), (182, .108)], TONO2), ([(182, .222), (120, .205), (62, .165), (130, .180), (182, .185)], TONO1), ([(182, .345), (120, .330), (45, .345), (110, .300), (182, .290)], TONO2), ([(182, .272), (120, .262), (70, .232), (125, .240), (182, .246)], TONO1), ([(182, .428), (130, .415), (88, .385), (140, .392), (182, .395)], TONO1)): C = tinta(C, poligono(D, T_, g(l), .0030), c)
    P.pinta(zm, C)
    M.pieza = 'puno' + quita(q); pol = lambda t, r: [en(t + DT, r * math.cos(TAU * j / NM + .39), r * math.sin(TAU * j / NM + .39)) for j in range(NM)]
    M.tubo([pol(.497, .066), pol(.495, .077), pol(.540, .0800), pol(.590, .0820), pol(.590, .0715), pol(.550, .063)], lambda *_: {'antebrazo' + q: 1.0}, lambda i, j: 'oro' if i < 4 else 'puno_dentro', tapa0=False)
    # palma
    M.pieza = 'mano' + quita(q); PAL = [(.510, .033, .029, 0), (.575, .037, .031, 0), (.612, .047, .035, .002), (.650, .057, .036, .004), (.700, .0625, .031, .007), (.742, .054, .017, .006)]; NP_ = 8
    M.linea = .75; wm = lambda p, i=0, j=0: {'mano' + q: 1.0} if tt_(p) > .575 + DT else w_brazo(q, tt_(p))

    def pal(t, a, b, sube):
        o = []
        for j in range(NP_): x, y = se(TAU * j / NP_ + .39, a, b, 2.5); o.append(en(t + DT, -y + sube - .013 * (x / .062) ** 2, x))
        return o
    M.tubo([pal(*r) for r in PAL], wm, 'piel')

    def dedo(P0, dirs, largos, radios, lat, garra, hueso):
        Q = [P0]
        for dd, l in zip(dirs, largos): Q.append(Q[-1] + dd * l)
        n = len(Q); an = []; fal = 'falange' + q if hueso[0] == 'd' else hueso; M.pieza = 'mano' + quita(q)
        for i, p in enumerate(Q):
            tg = (dirs[min(i, n - 2)] + dirs[max(i - 1, 0)]).normalized(); c = tg.cross(lat).normalized(); r = radios[i]; k = 1 / max(.75, dirs[min(i, n - 2)].dot(tg)); p = p - tg * (.004 if i == n - 1 else 0)
            an.append([p + lat * (r * math.cos(TAU * j / 6 + .52)) + c * (r * k * math.sin(TAU * j / 6 + .52)) for j in range(6)])
            if i < n - 2: r = (radios[i] + radios[i + 1]) / 2 * .87; m = Q[i].lerp(Q[i + 1], .52); c = dirs[i].cross(lat).normalized(); an.append([m + lat * (r * math.cos(TAU * j / 6 + .52)) + c * (r * math.sin(TAU * j / 6 + .52)) for j in range(6)])
        M.tubo(an, lambda p, i, j: {hueso: 1.0} if i < 2 else mez((hueso, .5), (fal, .5)) if i == 2 else {fal: 1.0}, 'piel')
        M.pieza = 'garras' + quita(q); g0 = Q[-1] - dirs[-1] * .005; g1 = dirs[-1]; nn = g1.cross(lat).normalized(); nn = nn if nn.dot(dirs[0]) > 0 else -nn; r = radios[-1]
        an = [[g0 + g1 * (garra * t) + nn * (-.10 * garra * t * t * 2.6 + r * .22) + lat * (r * w * math.cos(TAU * j / 5)) + nn * (r * w * .86 * math.sin(TAU * j / 5)) for j in range(5)] for t, w in ((0, .90), (.42, .70), (.78, .34))]
        ix = M.tubo(an, lambda *_: {fal: 1.0}, 'garra', tapa1=False); pu = M.vert(g0 + g1 * garra + nn * (-.26 * garra + r * .22), {fal: 1.0}); cen = sum((V(x) for x in an[-1]), V((0, 0, 0))) / 5
        for j in range(5): k = (j + 1) % 5; M.cara([ix[-1][j], ix[-1][k], pu], 'garra', (an[-1][j] + an[-1][k]) / 2 - cen)
    gira = lambda v, eje, g: Quaternion(eje, rad(g)) @ v
    for t0, u0, w_, ab, La, Ra, cu in ((.714, -.002, .0460, 20, (.074, .056, .034), (.0182, .0182, .0160, .0126), (-12, 36, 72)), (.727, .006, .0158, 6, (.082, .061, .036), (.0188, .0186, .0164, .0130), (-14, 40, 78)), (.720, .005, -.0155, -8, (.077, .058, .035), (.0182, .0182, .0160, .0126), (-12, 45, 86)), (.700, -.004, -.0450, -24, (.064, .046, .031), (.0164, .0162, .0144, .0112), (-9, 50, 92))):
        bas = d * math.cos(rad(ab)) + fr * math.sin(rad(ab)); lat = up.cross(bas).normalized(); di = [(bas * math.cos(rad(g)) - up * math.sin(rad(g))).normalized() for g in cu]
        dedo(en(t0 + DT, u0, w_) - bas * .014, di, (La[0] + .014, La[1], La[2]), Ra, lat, .052, 'dedos' + q)
    b0 = (d * .60 + fr * .62 - up * .50).normalized(); lat = b0.cross(up).normalized(); lat = (lat - b0 * lat.dot(b0)).normalized(); nn = lat.cross(b0).normalized(); nn = nn if nn.dot(up) < 0 else -nn
    di = [b0, (b0 * .80 - up * .36 + d * .46).normalized(), (b0 * .22 - up * .62 + d * .78).normalized()]; dedo(en(.612 + DT, -.008, .020), di, (.070, .050, .033), (.0350, .0245, .0222, .0168), lat, .048, 'pulgar' + q)
    M.linea = 1.0

# ================================================= pantalon
NP = 16; PEL = [(1.245, .180, .126, .004), (1.175, .192, .135, .004), (1.10, .205, .144, .005), (1.045, .215, .149, .006), (.990, .221, .152, .007)]
GP = [[V((*(lambda e: (e[0], e[1] + yc))(se(TAU * j / NP, rx, ry, 2.25)), z)) for j in range(NP)] for z, rx, ry, yc in PEL]
ENT = [V((0, -.088, .942)), V((0, .004, .924)), V((0, .092, .944))]; ANG = [-38, -10, 16, 44, 80, 114, 143, 170, 204, 240, 270, 300]
PIE_ = [(.925, .118, .004, .128, .140), (.84, .123, .001, .130, .137), (.735, .129, -.002, .122, .129), (.645, .133, -.006, .114, .122), (.575, .136, -.009, .110, .118), (.525, .139, .000, .095, .102), (.470, .142, .006, .101, .102), (.425, .145, .010, .094, .095), (.392, .147, .012, .087, .087)]


def pierna(s):
    ini = [GP[-1][(j if s > 0 else -j) % NP] for j in range(9)] + ENT[::-1]; G = [ini]
    for i, (z0, cx, cy, rx, ry) in enumerate(PIE_):
        fila = []
        for k, a in enumerate(ANG):
            z = z0; sn, cs = math.sin(rad(a)), math.cos(rad(a)); r = rx if sn > 0 else min(rx, cx - .006); g = .008 if i > 0 else .002; z += {4: .030, 5: .034, 6: .026}.get(i, 0) * math.cos(rad(a - {4: 100, 5: 40, 6: 200}.get(i, 0) + (0 if s > 0 else 60))) if i in (4, 5, 6) else 0
            fila.append(V((s * (cx + r * sn + jit(g)), cy - ry * cs + jit(g), z + jit(g * 1.6) * (0 < i < 8))))
        G.append(fila)
    return G


def w_pant(p, i=0, j=0, lado=0):
    x, y, z = p; q = '.L' if (lado or x) > 0 else '.R'; m = float(suave(1.09, .90, z) * suave(-.01, .10, abs(x))); m = max(m, float(suave(.93, .86, z))); k = float(suave(.645, .505, z))
    return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))


M.pieza = 'pantalon'; GL, GR = pierna(1), pierna(-1); zp = P.zona('pantalon', (384, 192, 640, 384), GP, True, 'tela'); zl = P.zona('pierna_izq', (640, 192, 832, 384), GL, True, 'tela'); zr = P.zona('pierna_der', (832, 192, 1024, 384), GR, True, 'tela')
f0 = len(M.f); ip = [[M.vert(p, w_pant(p)) for p in r] for r in GP]; ie = [M.vert(p, mez(('cadera', .7), ('muslo.L', .15), ('muslo.R', .15))) for p in ENT]


def teje(G, ix, zo, eje):
    for i in range(len(G) - 1):
        n = len(G[0])
        for j in range(n):
            k = (j + 1) % n; c = (G[i][j] + G[i][k] + G[i + 1][k] + G[i + 1][j]) / 4; e = eje(i); M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], None, V((c.x - e[0], c.y - e[1], 0)), [zo.uv(None, i, j), zo.uv(None, i, j + 1), zo.uv(None, i + 1, j + 1), zo.uv(None, i + 1, j)])


teje(GP, ip, zp, lambda i: (0, 0))
for s, G, zo in ((1, GL, zl), (-1, GR, zr)):
    ii = [[ip[-1][(j if s > 0 else -j) % NP] for j in range(9)] + ie[::-1]] + [[M.vert(p, w_pant(p, lado=s)) for p in r] for r in G[1:]]; teje(G, ii, zo, lambda i, s=s: (s * .11, 0) if i == 0 else (s * PIE_[min(i, 8)][1], PIE_[min(i, 8)][2]))
M.facetar(f0, .07, 21, .7)
for zo in (zp, zl, zr):
    X, Y, Z = zo.puntos(); C = lienzo(X, BASE); A = np.abs(X); fren = (Y < .01) if zo is not zp else (Y < 0); px = .0032
    for t in ([(.0, 1.000), (.006, 1.028), (.122, 1.090), (.020, 1.006)], [(.004, .985), (.012, 1.010), (.165, 1.040), (.020, .980)], [(.0, .950), (.012, .985), (.182, .965), (.016, .945)], [(.010, .915), (.018, .955), (.168, .885), (.030, .905)]): C = tinta(C, poligono(A, Z, t, px) * fren, TONO2)
    C = tinta(C, borde(.0022 - np.abs(X - .002)) * fren * (Z > .985), HONDO); C = tinta(C, trazo(X, Z, [(.040, 1.16), (.040, 1.06), (.022, 1.005), (.004, .985)], .0022, .0022, px) * fren, HONDO)
    if zo is not zp:
        s = 1 if zo is zl else -1; cx = np.interp(Z, [r[0] for r in PIE_[::-1]], [r[1] for r in PIE_[::-1]]); a = np.degrees(np.arctan2(s * X - cx, -Y)); D = a * .0022   # arco en metros, 0 al frente
        for t in ([(-.24, .590), (-.23, .655), (-.01, .610)], [(-.24, .545), (-.22, .588), (.055, .515)], [(.24, .500), (.23, .560), (.055, .462)]): C = tinta(C, poligono(D, Z, t, px), TONO2)
    P.pinta(zo, C)
# vuelta del bajo
for s, q in ((1, '.L'), (-1, '.R')):
    NM = 9; cen = V((s * .148, .013, .350)); ej = V((s * .05, .04, 1)).normalized(); bx = V((1, 0, 0)); bx = (bx - ej * bx.dot(ej)).normalized(); by = ej.cross(bx)
    an = [[cen + ej * h + bx * ((r + jit(.004)) * math.cos(TAU * j / NM + .2)) + by * ((r + jit(.004)) * math.sin(TAU * j / NM + .2)) for j in range(NM)] for h, r in ((.048, .084), (.044, .105), (.006, .1115), (-.034, .1085), (-.041, .098), (-.012, .079))]
    f0 = len(M.f); M.tubo(an, lambda *_: {'pierna' + q: 1.0}, lambda i, j: 'forro' if i == 4 else 'morado', tapa0=False); M.facetar(f0, .08, 31, .8)

# ================================================= cinturones
M.pieza = 'cinturones'


def cinto(a, z0, incl, rx, ry, saca=0.0): x, y = se(a, rx + saca, ry + saca, 2.25); return V((x, y + .004, z0 + incl * x))


for z0, incl, rx, ry, hv in ((1.222, -.02, .191, .137, 7), (1.155, -.17, .2020, .1470, 13)):
    w = lambda p, i=0, j=0: {'cadera': 1.0}; al = .0255; NM = 18; an = [[cinto(TAU * j / NM, z0 + h, incl, rx, ry, g) for j in range(NM)] for h, g in ((-al, -.004), (-al, .0060), (-al + .0040, .0068), (al - .0040, .0068), (al, .0060), (al, -.004))]
    M.linea = .7; M.tubo(an, w, lambda i, j: 'cinto' if i == 2 else 'boca', tapa0=False, tapa1=False); M.linea = .55; M.pieza = 'hebillas'

    def marco(a, w2, h2, r):
        c = cinto(rad(a), z0, incl, rx, ry, .012); e = cinto(rad(a + 4), z0, incl, rx, ry, .012); ex = (e - c).normalized(); ez = V((0, 0, 1)); n = ex.cross(ez).normalized(); n = n if n.dot(c) > 0 else -n; pts = [(-w2, -h2 * .7), (-w2 * .75, -h2), (w2 * .75, -h2), (w2, -h2 * .7), (w2, h2 * .7), (w2 * .75, h2), (-w2 * .75, h2), (-w2, h2 * .7)]
        M.lazo([c + ex * x + ez * y for x, y in pts], n, r, w, 'oro', seg=4); return c, ex, ez, n
    c, ex, ez, n = marco(hv, .036, .0300, .0060); M.manguera([c - ex * .036 + n * .004, c - ex * .010 + n * .007, c + ex * .006 + n * .004], [.0036, .0036, .0028], w, 'oro', seg=4)
    for a in ((40,) if hv == 7 else (38, 58)): marco(a, .006, .030, .0038)
    M.linea = .5; M.pieza = 'cinturones'
    for a in (-28, 100, -100, 180): c = cinto(rad(a), z0, incl, rx, ry, .009); e = cinto(rad(a + 4), z0, incl, rx, ry, .009); ex = (e - c).normalized(); n = V((c.x, c.y, 0)).normalized(); M.placa([(-.008, -.033), (.008, -.033), (.008, .033), (-.008, .033)], c, ex, V((0, 0, 1)), n, .004, w, 'morado', bisel=0)
    M.linea = 1.0

M.linea = .7; G = [[V(p) + V((0, 0, h)) for p in ((.172, -.128, 1.124), (.212, -.122, 1.102), (.248, -.106, 1.068), (.274, -.082, 1.028), (.286, -.066, 1.002))] for h in (.024, -.024)]; G[0][-1].z -= .014; G[1][-1].z += .014
M.lamina(G, .007, lambda *_: {'cadera': 1.0}, 'cinto', signo=-1); M.linea = 1.0
# ================================================= botas
PF = [(-.098, .024, .098), (-.088, .042, .125), (-.055, .052, .152), (.0, .054, .172), (.045, .055, .160), (.088, .058, .136), (.130, .061, .118), (.156, .062, .110), (.160, .067, .116), (.194, .067, .111), (.224, .058, .095), (.246, .041, .070), (.254, .020, .052)]
CANA = [(.110, .060, .064, .000), (.150, .064, .068, -.004), (.172, .071, .075, -.003), (.190, .062, .066, .000), (.285, .066, .068, .003), (.40, .069, .071, .004)]
suela = lambda f: .036 + .016 * float(suave(.14, -.02, f))
for s, q in ((1, '.L'), (-1, '.R')):
    yaw = rad(14 * s); fd = V((math.sin(yaw), -math.cos(yaw), 0)); la = V((math.cos(yaw), math.sin(yaw), 0)); O = V((s * .150, .020, 0)); en = lambda f, l, z: O + fd * f + la * l + V((0, 0, z)); M.pieza = 'bota' + quita(q)
    wp = lambda p, i=0, j=0: (lambda k, t: mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k)))(float(suave(.115, .195, p[2])), float(suave(.086, .150, (V(p) - O).dot(fd)))); an = []
    for f, w, h in PF: b = suela(f); k = h - b; an.append([en(f, l, z) for l, z in ((-w * .9, b), (-w, b + k * .42), (-w * .82, b + k * .78), (-w * .42, h - k * .03), (-.0095, h), (.0095, h), (w * .42, h - k * .03), (w * .82, b + k * .78), (w, b + k * .42), (w * .9, b))])
    f0 = len(M.f); v0 = len(M.v); M.linea = .7; M.tubo(an, wp, lambda i, j: 'oro' if j == 4 and 3 <= i <= 6 else 'bota'); M.linea = 1.0; M.li[v0 + 10 * (len(PF) - 1):] = [0] * (len(M.v) - v0 - 10 * (len(PF) - 1)); an = []
    for z, rx, ry, dy in CANA:
        fila = []
        for a in (-9, 9, 40, 72, 105, 140, 170, 190, 220, 255, 288, 320): r = 1 / math.hypot(math.sin(rad(a)) / rx, math.cos(rad(a)) / ry); g = 0 if abs(a) == 9 else .003; fila.append(en(r * math.cos(rad(a)) - dy - .004, r * math.sin(rad(a)) + jit(g), z + jit(g * 1.5)))
        an.append(fila)
    M.tubo(an, wp, lambda i, j: 'oro' if j == 0 and i >= 1 else 'bota', tapa0=False); M.facetar(f0, .07, 41, .8); ct = []; M.pieza = 'suela' + quita(q)
    for l_ in (1, -1):
        fs = [-.106, -.094, -.055, -.022, -.004, .045, .088, .130, .175, .212, .242, .259]; w = np.interp(fs, [-.106, -.094, -.055, .0, .05, .10, .165, .195, .225, .246, .259], [.022, .045, .058, .060, .060, .064, .072, .072, .064, .046, .020]); ct += [(f, l_ * x) for f, x in list(zip(fs, w))[::l_]]
    arco = lambda f: .0 if f < -.008 or f > .070 else .020
    M.tubo([[en(f, l * .96, arco(f)) for f, l in ct], [en(f, l, suela(f) - .004) for f, l in ct], [en(f * 1.006, l * 1.022, suela(f) - .003) for f, l in ct], [en(f * 1.006, l * 1.022, suela(f) + .005) for f, l in ct], [en(f, l * .97, suela(f) + .007) for f, l in ct]], wp, lambda i, j: 'oro' if i in (1, 2) else 'suela' if i < 1 else 'bota', tapa1=False)

# ================================================= cadena
M.pieza = 'cadena'; CAD = [(.188, .066, 1.662), (.178, .092, 1.690), (.130, .146, 1.694), (.050, .178, 1.690), (-.050, .178, 1.690), (-.130, .146, 1.694), (-.178, .080, 1.700), (-.188, .000, 1.702), (-.180, -.075, 1.690), (-.172, -.140, 1.640), (-.174, -.188, 1.560), (-.180, -.204, 1.470), (-.187, -.198, 1.370), (-.194, -.184, 1.262)]
cc = curva(CAD, 120); L = [0.0]
for a, b in zip(cc, cc[1:]): L.append(L[-1] + (b - a).length)
PASO = .0470; NE = int(L[-1] / PASO) + 1; M.linea = .62; M.liso = True
for m in range(NE):
    x = L[-1] - (NE - 1 - m) * PASO; i = min(max(int(np.searchsorted(L, x)) - 1, 0), 118); f = np.clip((x - L[i]) / (L[i + 1] - L[i]), 0, 1); p = cc[i].lerp(cc[i + 1], f); t = (cc[min(i + 4, 119)] - cc[max(i - 3, 0)]).normalized()
    eje = V((0, .01, p.z)); o = (p - eje); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); n = o if m % 2 else l; l = t.cross(n); ho, an_ = .0110, .0215
    pts = [p + t * (sg * ho + .0215 * sg * math.cos(a)) + l * (an_ * math.sin(a) * sg) for sg in (1, -1) for a in (-math.pi / 2, 0, math.pi / 2)]
    k = float(suave(1.60, 1.50, p.z)) if p.y < -.1 and p.x < 0 else 0; k2 = float(suave(1.46, 1.38, p.z)) * k; w = mez(('pecho', 1 - k), ('cadena1', k - k2), ('cadena2', k2)); M.lazo(pts, n, .0088, lambda *_, w=w: w, 'oro', seg=4)
M.linea = 1.0; M.liso = False

# ================================================= esqueleto
HU = {'raiz': ((0, 0, 0), (0, 0, .2), None), 'cadera': ((0, .010, 1.03), (0, .010, 1.18), 'raiz'), 'torso': ((0, .010, 1.18), (0, .005, 1.40), 'cadera'), 'pecho': ((0, .005, 1.40), (0, .012, 1.62), 'torso'),
      'cuello': ((0, .012, 1.62), (0, .010, 1.775), 'pecho'), 'cabeza': ((0, .010, 1.775), (0, 0, 2.03), 'cuello'), 'mandibula': (tuple(mu(-.043, -.0735)), tuple(mu(.10, -.15)), 'cabeza')}
for s, q in ((1, '.L'), (-1, '.R')):
    S = V((s * HOM.x, HOM.y, HOM.z)); d = V((s * DIR_.x, 0, DIR_.z)); K = V((s * .137, -.008, .575)); T = V((s * .150, .020, .125))
    HU.update({'hombro' + q: ((s * .05, .010, 1.62), S, 'pecho'), 'brazo' + q: (S, S + d * TB, 'hombro' + q), 'antebrazo' + q: (S + d * TB, S + d * (TB + TA), 'brazo' + q), 'mano' + q: (S + d * (TB + TA), S + d * (.72 + DT), 'antebrazo' + q),
               'dedos' + q: (S + d * (.72 + DT), S + d * (.80 + DT), 'mano' + q), 'falange' + q: (S + d * (.799 + DT) + V((-s * DIR_.z, 0, DIR_.x)) * .026, S + d * (.84 + DT) - V((-s * DIR_.z, 0, DIR_.x)) * .02, 'dedos' + q), 'pulgar' + q: (S + d * (.60 + DT) + V((0, -.03, 0)), S + d * (.65 + DT) + V((0, -.09, 0)), 'mano' + q),
               'muslo' + q: ((s * .108, .004, 1.02), K, 'cadera'), 'pierna' + q: (K, T, 'muslo' + q), 'pie' + q: (T, (s * (.150 + .112 * math.sin(rad(14))), .020 - .112 * math.cos(rad(14)), .030), 'pierna' + q),
               'puntera' + q: ((s * (.150 + .112 * math.sin(rad(14))), .020 - .112 * math.cos(rad(14)), .030), (s * (.150 + .25 * math.sin(rad(14))), .020 - .25 * math.cos(rad(14)), .030), 'pie' + q)})
for _, _, zh, cad in PANOS.values():
    for c, A in cad:
        def pu(t):
            z = ZC - t * (ZC - zh); rx, ry, yc = pchip([r[:4] for r in AB[::-1]], z)[0]; x, y = se(-rad(A), rx, ry, 2.1); return (x, y + yc, z)
        for k in range(3): HU['abrigo%d_%d' % (c, k + 1)] = (pu(k / 3), pu((k + 1) / 3), 'cadera' if k == 0 else 'abrigo%d_%d' % (c, k))
AC = {c: A for *_, cad in PANOS.values() for c, A in cad}
HU['cadena1'] = ((-.180, -.186, 1.560), (-.189, -.208, 1.440), 'pecho'); HU['cadena2'] = ((-.189, -.208, 1.440), (-.204, -.203, 1.29), 'cadena1')
P.HU = HU = {n: (tuple(h), tuple(t), p) for n, (h, t, p) in HU.items()}
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'brando_mueve.py'), encoding='utf-8').read(), 'brando_mueve.py', 'exec'))
P.guarda()

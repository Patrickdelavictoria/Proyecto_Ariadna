# Caldemora (NPC, 1.75 m): chandal gris mate con franjas rojas, cierre y hebilla dorados, pelo negro y azul con dos medias lunas blancas, orejas largas y cola de flecha.
# Medidas de su lamina. El gris de la ropa, la figura y el gesto del poste los pidio Patrick (24/12).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, pose
def brazo(s, q, fin, polo, dedos=None, dorso=None):      # en reposo el codo mira hacia atras, como al estar de pie: la manga no se retuerce en el hombro
    h, t, _ = s.H['brazo' + q]; d = V(t) - V(h); d = V((d.x, 0, d.z)).normalized(); m = 1 if q == '.L' else -1; r = s.miembro('brazo' + q, 'antebrazo' + q, fin, polo, V((0, 1, 0)))
    if dedos is not None: s.fija('mano' + q, pose.base(dedos, dorso) @ pose.base(d, V((-m * d.z, 0, m * d.x))).transposed())
    return r
pose.Pose.brazo = brazo
kit.PELO['hombre'] = [(1.600, .018, .022, .022), (1.594, .042, .050, .046), (1.580, .068, .084, .074), (1.560, .091, .112, .095), (1.535, .106, .132, .115), (1.500, .114, .146, .127), (1.460, .114, .150, .130), (1.430, .108, .147, .128), (1.395, .100, .140, .121), (1.355, .094, .128, .109), (1.310, .088, .115, .095), (1.260, .080, .104, .080)]      # el casco de debajo: no se ve, tapa los huecos
kit.CARA_H = [(0, '#dfae97'), (.10, '#e6bba3'), (.25, '#edc6ac'), (.42, '#f1cdb0'), (.56, '#f4d1b3'), (.75, '#f8dbc0'), (.95, '#fde6d0')]      # piel palida: sombras suaves
K = Kit('caldemora', 'Caldemora', 'hombre', 1.0, 1.4165, .133, piel='#f1d5c3'); P, M = K.P, K.M; tw = K.w_tronco
GR, GC, GP, RO, TN = '#76777b', '#5f6066', '#64656b', '#b2333e', '#383943'; mate = dict(k=(.76, .82, .88, .94, 1, 1.02, 1.04, 1.06, 1.08), cortes=(0, .07, .15, .24, .34, .55, .70, .82, .93), tinte='#22242c')      # tela mate: la luz cae poco a poco, y los pliegues los pone el dibujo
for n, c in (('cham', GR), ('cuello_t', GC), ('pant', GP), ('trabilla', '#4a4b52')): K.tela(n, c, pliega=True, **mate)
K.tela('rojo', RO, (.56, .78, 1, 1.12, 1.24), tinte='#3a0a20', pliega=True); K.tela('forro', '#2a2b32'); K.tela('cola', '#3b3c49', (.56, .78, 1, 1.14, 1.32), tinte='#14141f', pliega=True); K.tela('tenis', TN, (.55, .78, 1, 1.18, 1.40), tinte='#14141f'); K.tela('aguj', '#4a4c59', tinte='#14141f'); K.tela('suela', '#a62b3a', (.56, .78, 1, 1.12, 1.24), tinte='#3a0a20'); K.oro(); K.tela('oro_hondo', '#a8742c', tinte='#3a1c08')
P.limpias.add('cinturon'); P.suaves |= {'chamarra', 'cuello_alto', 'puno_izq', 'puno_der', 'pantalon', 'calzado_izq', 'calzado_der'}; LI = '#25222c'      # tinta de costuras
# ---- la tela va lisa y los pliegues son planos pintados, calcados de la lamina: cada uno aclara u oscurece lo que tiene debajo (a, el mas claro; f, el mas hondo)
CL = dict(a=1.52, b=1.25, c=1.0, d=.71, e=.51, f=.37); GE = .0012      # GE: metros que mide un grado en las piezas desenrolladas
def planea(X, Y, LL, S=None):
    S = np.ones_like(X) if S is None else S
    for q, l, *a in LL: m = poligono(X, Y, l) * (a[0] if a else 1); S = S * (1 - m) + CL[q] * m
    return S
tine = lambda C, S: np.clip(delin(lin(C) * S[..., None]), 0, 1)
def plana(n, r, caja, ra): Z_ = Plana(P.T, r, caja, ra, n); P.zonas.append(Z_); return Z_


def franja(U, V_):      # roja, gris y roja, con su costura
    q = np.abs(U - .5); C = lienzo(U, GR); C = tinta(C, borde(q - .180), RO); C = tinta(C, borde(q - .180) * borde(.300 - q), '#c23f49', .55)
    for u, w in ((.180, .020), (.5, .030)): C = tinta(C, borde(w - np.abs(q - u)), LI)
    return tine(tinta(C, borde(V_ - .950), LI), np.where(V_ < .5, .60, 1.0))      # abajo, la misma en sombra; arriba, la costura que la cruza


FR = K.azulejo('franja', (768, 0, 832, 64), 'cham', franja); FU = (0, .32, .68, 1); fr3 = lambda k, os=False, co=False: (lambda u0, u1: [FR(u0, .4 if os else .995 if co else .9), FR(u1, .4 if os else .995 if co else .9), FR(u1, .1 if os else .6), FR(u0, .1 if os else .6)])(FU[k], FU[k + 1])

# ---- cabeza: mirada seria de parpado pesado, ceja casi recta, nariz corta de puente marcado y boca chica que cae en las comisuras
F = K.rostro(dict(tonos=[(-1, '#8df4ff'), (-.55, '#4fbdf6'), (-.10, '#2c85de'), (.35, '#1d519f'), (1, '#10264f')], aro='#10264f', pupila='#0b2c74', luz='#d2fbff', sombra='#0f2350', p=(.23, .29), py=.02, destello=(-.40, .16, .085, .070), chispa=(.36, -.46, .045, .036), tapa=.36, motas=.8, hueco=.30), r=(.0152, .0160), raya=(.0190, -.0032, .80, -.0021), abre=.98, puntas=.55, cola=.12, ceja='#2b2539', bajas=(),
    ojos=([(25, 1408.6), (29, 1411.9), (34.5, 1414.5), (39, 1415.7), (45, 1416.5), (52, 1416.8), (58.5, 1416.6), (64.5, 1416.0), (70, 1414.8), (74.5, 1413.7), (78, 1412.7)], [(25, 1408.6), (26.6, 1406.0), (29.3, 1403.3), (33, 1399.6), (37, 1396.2), (41.6, 1393.8), (47, 1392.9), (54, 1392.7), (60, 1393.1), (65, 1394.4), (69, 1397.0), (72.5, 1401.0), (75.5, 1406.3), (78, 1412.7)], (49.7, 1407.9)),
    molde=([(1290, 1.03), (1297, 1.0), (1305, .945), (1314, .93), (1325, .92), (1338, .945), (1349, .965), (1362, 1.0), (1440, 1.01)], ()), mas={n: (x, z, f) for n, x, z, f in ((96, 11, 1294.7, 120), (91, 25, 1302.6, 104.5), (95, 27.2, 1305.6, 114), (46, 34, 1310.8, 87), (90, 39.5, 1314, 102), (40, 46, 1318.4, 73), (49, 51.5, 1325.4, 91.5), (36, 53.5, 1327.6, 60.5), (45, 62.8, 1338, 85), (30, 62, 1338.8, 54.5), (42, 70.2, 1349.4, 81.5), (26, 71, 1351.8, 51), (37, 77, 1362, 79.5), (27, 77.5, 1366, 48))},
    cejas=[(.0235, 1.4352, .0014), (.0300, 1.4369, .0027), (.0400, 1.4388, .0028), (.0500, 1.4399, .0024), (.0600, 1.4406, .0018), (.0680, 1.4407, .0011), (.0745, 1.4400, 0)]); K.cuello(1.375)
# ================================================= pelo: una copa lisa de una sola pieza que acaba en puntas; debajo, una capa oscura y otra azul; delante, las patillas y el fleco
# Aqui las medidas son las de la lamina, en metros de verdad; D las pasa a las de la cabeza de muestra
D = lambda p: K.de(V(p)); CE = V((0, .005, 1.58)); NE, NL, NS, NO, NH = '#3e3b51', '#6d6b85', '#343147', '#1b1828', '#292637'
P.rampa('mechas', ['#221f30', '#302d42', '#3e3b51', '#444158', '#54516b'], [0, .05, .20, .80, .95]); P.rampa('azules', ['#0e1f52', '#163a8c', '#2058c4', '#2c69d8', '#5790ee'], [0, .07, .24, .78, .95]); P.rampa('blancos', ['#a1949a', '#d6cdcc', '#f6f3ee', '#ffffff'], [0, .06, .22, .90], 2); K.tela('hondo', NH, (.60, .80, 1, 1.12, 1.25), tinte='#141022'); K.tela('azul_hondo', '#1b4cb2', (.62, .82, 1, 1.12, 1.25), tinte='#0c1a4a')
DOMO = [(1.490, .1400, .118, .1440), (1.540, .1500, .138, .1575), (1.565, .1520, .147, .1605), (1.590, .1505, .149, .1590), (1.615, .1450, .146, .1550), (1.639, .1365, .140, .1490), (1.664, .1250, .130, .1370), (1.688, .1110, .116, .1180), (1.709, .0930, .096, .0960), (1.724, .0720, .071, .0730), (1.7325, .0500, .049, .0520), (1.7375, .0240, .024, .0280)]
pol = lambda a, r, z: V((r * math.sin(rad(a)), .005 - r * math.cos(rad(a)), z))
def dom(a, z, d=0.0): x, f, b = pchip(DOMO, z)[0]; e, c = math.sin(rad(a)), math.cos(rad(a)); return V(((x + d) * e, .005 - ((f if c > 0 else b) + d) * c, z))
def ley(L, a, z, d=0.0): x, b = pchip(L, z)[0]; e, c = math.sin(rad(a)), math.cos(rad(a)); return V(((x + d) * e, .005 - (b + d) * c, z))


def manto(COL, TIP, zonas, w, pieza, ini=False, fin=False, grueso=.012, dobla=None, forro=None, rev='hondo', raya=None):
    """Pelo de una sola pieza, igual a los dos lados. COL: columnas de puntos de la raiz al borde, de delante a atras. TIP: {columna del lomo: [(punto, medio ancho, alto, hondo, hacia donde mira), ..., (punta,)]}, lo que sale del borde entre la columna de antes y la de despues.
    ini y fin: la primera o la ultima columna va por el centro de la cabeza y es de los dos lados. dobla: columnas cuyo borde se mete hacia dentro. forro: (primera columna, ultima, primera fila, cuanto se mete): la misma hoja vista por dentro. raya: color del fondo de la raya, que junta la primera fila de los dos lados. rev: color del reves de las puntas. zonas: (nombre, lugar en la imagen, de que columna, a cual, rampa)."""
    R, N = len(COL[0]), len(COL); G = [[V(COL[j][i]) for j in range(N)] for i in range(R)]; an, pu = [V(c[-1]) for c in COL], [V(c[-1]) for c in COL]
    for j, l in TIP.items(): pu[j] = V(l[-1][0]); an[j] = V(l[0][0]) if len(l) > 1 else an[j].lerp(pu[j], .5)
    ZS = [(a, b, P.zona(n, r, [f[a:b + 1] for f in [*G, an, pu]], False, ra)) for n, r, a, b, ra in zonas]; M.pieza = pieza; IX = {}
    def uv(i, j, j2): a, _, z = next(q for q in ZS if q[0] <= min(j, j2) and max(j, j2) <= q[1]); return z.uv(None, i, j - a)
    for l in (1, -1):
        e = lambda p, l=l: V((l * p[0], p[1], p[2])); vm = lambda p: M.vert(p, w(K.a(p))); ix = IX[l] = [[IX[1][i][j] if l < 0 and (ini and j == 0 or fin and j == N - 1) else vm(D(e(G[i][j]))) for j in range(N)] for i in range(R)]
        for i in range(R - 1):
            for j in range(N - 1): M.cara([ix[i][j], ix[i][j + 1], ix[i + 1][j + 1], ix[i + 1][j]], None, e((G[i][j] + G[i][j + 1] + G[i + 1][j + 1] + G[i + 1][j]) / 4 - CE), [uv(i, j, j + 1), uv(i, j + 1, j), uv(i + 1, j + 1, j), uv(i + 1, j, j + 1)])
        if dobla:
            q = [vm(D(e(G[-1][j] + V((.006, .022, .006))))) for j in range(dobla[0], dobla[1] + 1)]
            for v in q[:-1] + [ix[-1][j] for j in range(dobla[0], dobla[1])]: M.li[v] = 0
            for k in range(len(q) - 1): j = dobla[0] + k; M.cara([ix[-1][j], ix[-1][j + 1], q[k + 1], q[k]], 'hondo', e(V((-1, 0, -.5))))
        if forro:
            a, b, i0, d = forro; hx = [[vm(D(e(G[i][j] - V((G[i][j].x, G[i][j].y - .005, 0)).normalized() * d))) for j in range(a, b + 1)] for i in range(i0, R)]
            for r in hx:
                for v in r: M.li[v] = 0
            for i in range(len(hx) - 1):
                for k in range(b - a): j, m = a + k, i + i0; M.cara([hx[i][k], hx[i][k + 1], hx[i + 1][k + 1], hx[i + 1][k]], None, e(CE - G[m][j]) * V((1, 1, 0)), [uv(m, j, j + 1), uv(m, j + 1, j), uv(m + 1, j + 1, j), uv(m + 1, j, j + 1)])
        for j, l_ in TIP.items():
            cen = fin and j == N - 1; j3 = j - 1 if cen else j + 1
            if cen and l > 0: continue      # la del centro, cuando ya estan los dos lados
            f = [ix[-1][j - 1], ix[-1][j], (IX[1] if cen else ix)[-1][j3]]; A, B, C = (V(M.v[q]) for q in f); o0 = (B - D(CE)); o0 = V((o0.x, o0.y, 0)).normalized(); f.append(vm((A + C) / 2 - o0 * grueso)); ant, r0, nl = (A + C) / 2, R - 1, len(l_)
            for k, q in enumerate(l_):
                p = D(e(q[0])); r1 = R - 1 + 2 * (k + 1) / nl; ce = sum((V(M.v[x]) for x in f), V((0, 0, 0))) / 4
                if k == nl - 1:
                    t = vm(p)
                    for x, y, jx, jy in ((0, 1, j - 1, j), (1, 2, j, j3)): M.cara([f[x], f[y], t], None, (V(M.v[f[x]]) + V(M.v[f[y]])) / 2 - ce, [uv(r0, jx, jy), uv(r0, jy, jx), uv(r1, j, jx if jx != j else jy)])
                    for x, y in ((2, 3), (3, 0)): M.cara([f[x], f[y], t], rev, (V(M.v[f[x]]) + V(M.v[f[y]])) / 2 - ce)
                else:
                    tg = (D(e(l_[k + 1][0])) - ant).normalized(); o = e(q[4]) if len(q) > 4 else o0; o = (o - tg * o.dot(tg)).normalized(); s = A - C; s = (s - tg * s.dot(tg)); s = (s - o * s.dot(o)).normalized(); g = [vm(p + s * q[1]), vm(p + o * q[2]), vm(p - s * q[1]), vm(p - o * q[3])]; c2 = (ce + p) / 2
                    for x, y, jx, jy in ((0, 1, j - 1, j), (1, 2, j, j3)): M.cara([f[x], f[y], g[y], g[x]], None, (V(M.v[f[x]]) + V(M.v[f[y]]) + V(M.v[g[x]]) + V(M.v[g[y]])) / 4 - c2, [uv(r0, jx, jy), uv(r0, jy, jx), uv(r1, jy, jx), uv(r1, jx, jy)])
                    for x, y in ((2, 3), (3, 0)): M.cara([f[x], f[y], g[y], g[x]], rev, (V(M.v[f[x]]) + V(M.v[f[y]]) + V(M.v[g[x]]) + V(M.v[g[y]])) / 4 - c2)
                    f, ant, r0 = g, p, r1
    if raya:
        for j in range(N - 1): q = list(dict.fromkeys([IX[1][0][j], IX[1][0][j + 1], IX[-1][0][j + 1], IX[-1][0][j]])); M.cara(q, raya, V((0, 0, 1)))
    return [z for *_, z in ZS]


def asta(PT, uv, w=CAB, pieza='puntas', raiz=(0,)):
    """Mechon suelto de lomo levantado. PT: (punto, medio ancho, alto, hondo, hacia donde mira), ..., (punta,). Si el primero tampoco tiene ancho, nace en punta. raiz: grosor de la linea en los primeros aros."""
    M.pieza = pieza; pt = [D(q[0]) for q in PT]; n = len(PT) - 1; an = []; L = [0.0]
    for a, b in zip(pt, pt[1:]): L.append(L[-1] + (b - a).length)
    t_ = [x / L[-1] for x in L]; va = lambda p, i: M.vert(p, w(K.a(p)))
    for i, q in enumerate(PT):
        if len(q) == 1: an.append([va(pt[i], i)]); continue
        tg = (pt[min(i + 1, n)] - pt[max(i - 1, 0)]).normalized(); o = V(q[4]); o = (o - tg * o.dot(tg)).normalized(); s = tg.cross(o); an.append([va(p, i) for p in (pt[i] - s * q[1], pt[i] + o * q[2], pt[i] + s * q[1], pt[i] - o * q[3])])
    for r, g in zip(an, raiz if len(an[0]) > 1 else ()):
        for v in r: M.li[v] = g
    for i in range(n):
        A, B = an[i], an[i + 1]; c = (sum((V(M.v[x]) for x in A), V((0, 0, 0))) / len(A) + sum((V(M.v[x]) for x in B), V((0, 0, 0))) / len(B)) / 2
        for j in range(4):
            k = (j + 1) % 4; q = [A[j], A[k], B[k], B[j]] if len(A) > 1 and len(B) > 1 else [A[j], A[k], B[0]] if len(A) > 1 else [A[0], B[k], B[j]]; m = sum((V(M.v[x]) for x in q), V((0, 0, 0))) / len(q) - c
            u = ([(t_[i], j / 2), (t_[i], k / 2), (t_[i + 1], k / 2), (t_[i + 1], j / 2)] if len(q) == 4 else [(t_[i], j / 2), (t_[i], k / 2), (t_[i + 1], .5)] if len(A) > 1 else [(t_[i], .5), (t_[i + 1], k / 2), (t_[i + 1], j / 2)]) if j < 2 else None; M.cara(q, None if u else 'hondo', m, u and [uv(*x) for x in u])


# ---- la lamina vista desde cada lado: de un punto de la cabeza a su lugar en el recorte de esa vista (3409 puntos por metro)
def vf(X, Y, Z): k = 4.7 / (4.7 + Y); return (X * k + .22) * 3409.09, (.77 - (Z - 1) * k) * 3409.09
def vi(X, Y, Z): k = 4.7 / (4.7 - X); return (Y * k + .22) * 3409.09, (.77 - (Z - 1) * k) * 3409.09
def ve(X, Y, Z): k = 4.7 / (4.7 - Y); return (-X * k + .22) * 3409.09, (.77 - (Z - 1) * k) * 3409.09
def raya(C, v, l, w=5.0, c=NO, a=.95, m=1.0): return tinta(C, trazo(*v, curva2(l, 30), w, None, punta=(.10, .16)) * m, c, a)
def mancha(C, v, l, c, a=1.0, m=1.0): return tinta(C, poligono(*v, l) * m, c, a)


M.liso = True; M.linea = .30; pes = lambda b, z0, z1, k=1.0: (lambda p: (lambda t: mez(('cabeza', 1 - t), (b + (('.L' if p[0] > 0 else '.R') if b == 'mechon_l' else ''), t)))(k * float(suave(z0, z1, p[2]))))
hz = lambda n, h, t: K.HUL.__setitem__(n, (tuple(D(h)), tuple(D(t)), 'cabeza')); hz('mechon_c', (0, -.120, 1.665), (0, -.132, 1.515)); hz('mechon_a', (0, .125, 1.560), (0, .130, 1.400)); [hz('mechon_l' + q, (l * .122, -.020, 1.610), (l * .088, -.018, 1.440)) for l, q in S2]
zc_ = lambda a: float(np.interp(abs(a), [0, 25, 50, 75, 95, 130, 180], [1.505, 1.500, 1.470, 1.430, 1.395, 1.350, 1.340])); M.pieza = 'casco'; M.linea = 0; M.tubo([[K.cr(a, 1.598 - (1.598 - zc_(a)) * (i / 4) ** 1.5) for a in (-180 + 360 * j / 14 for j in range(14))] for i in range(5)], CAB, 'hondo', tapa0=True, tapa1=False); M.linea = .30

# ---- orejas: anchas donde nacen, hondas por delante y con la punta hacia atras
uo = K.azulejo('oreja_dentro', (832, 64, 896, 128), 'cara', lambda U, V_: tinta(tinta(tinta(tinta(lienzo(U, K.t('#eab9a0')), borde(.46 - U + .55 * np.abs(V_ - .45)), K.t('#cf8d7c')), borde(.20 - U + .30 * np.abs(V_ - .40)), K.t('#b87068')), trazo(U, V_, curva2([(.10, .80), (.30, .86), (.46, .68), (.44, .42), (.28, .24)], 20), .030, .018), '#8a4a46', .9), borde(V_ - .90), K.t('#d99a86'), .7))
OR = [(0, 1.5515, 1.5085, .0130), (.11, 1.5538, 1.5040, .0145), (.29, 1.5570, 1.5090, .0130), (.51, 1.5595, 1.5240, .0095), (.76, 1.5595, 1.5415, .0055)]; M.pieza = 'orejas'; M.liso = True; M.linea = .45
for l, q in S2:
    a, b = V((l * .1185, .0215, 0)), V((l * .1725, .0980, 1.5585)); h = V((b.x - a.x, b.y - a.y, 0)); n = V((l * h.y * l, -abs(h.x), 0)).normalized(); n = V((l * abs(h.y), -abs(h.x), 0)).normalized(); K.HUL['oreja' + q] = (tuple(D((l * .122, .027, 1.530))), tuple(D(b)), 'cabeza'); ix = []
    for i, (t, za, zb_, d) in enumerate(OR):
        c = a + h * t + V((0, 0, (za + zb_) / 2)); H = V((0, 0, (za - zb_) / 2)); k = float(suave(.02, .30, t)); w = mez(('cabeza', 1 - k), ('oreja' + q, k)); ix.append([M.vert(D(p), w) for p in (c + H, c + H * .60 - n * d * .60, c - H * .52 - n * d * .60, c - H, c - H * .50 - n * d * 1.35, c + H * .50 - n * d * 1.35)])
        for v in ix[-1]: M.li[v] = (0, .45, .45, .36, .22)[i]
    pu = M.vert(D(b), {'oreja' + q: 1.0}); M.li[pu] = .10; mt = (None, None, None, 'piel', 'piel', 'piel'); mt = ('piel', None, 'piel', 'piel', 'piel', 'piel')
    for i in range(5):
        A = ix[i]; B = ix[i + 1] if i < 4 else [pu] * 6; ce = sum((V(M.v[x]) for x in A), V((0, 0, 0))) / 6; ts = (OR[i][0], OR[i + 1][0] if i < 4 else 1)
        for j in range(6):
            k = (j + 1) % 6; r = [A[j], A[k], B[k], B[j]] if i < 4 else [A[j], A[k], pu]; ha = {0: n * .6 - V((0, 0, .5)), 1: n, 2: n * .6 + V((0, 0, .5))}.get(j) or (V(M.v[A[j]]) + V(M.v[A[k]])) / 2 - ce; u = ([uo(ts[0], 1), uo(ts[0], 0), uo(ts[1], 0), uo(ts[1], 1)] if i < 4 else [uo(ts[0], 1), uo(ts[0], 0), uo(1, .5)]) if j == 1 else None; M.cara(r, None if u else 'piel', ha, u)
M.linea = .30

# ---- copa
AH = [(0, 1.640), (16, 1.640), (31, 1.621), (46, 1.603), (60, 1.597), (74, 1.601), (87, 1.598), (99, 1.583), (109, 1.574), (121, 1.583), (132, 1.566), (142, 1.545), (151, 1.572), (159, 1.578), (168, 1.578), (180, 1.548)]
def col_copa(k):
    a, zh = AH[k]; L = [dom(a, z) for z in np.linspace(1.7375, zh, 60)]; L = [V((0, .005 - .042 * math.cos(rad(a)), 1.7325)) + V((.0018 * math.sin(rad(a)), 0, 0))] + reparte(L, 8); s = {8: ((.60, 0), (1, .013)), 9: ((.55, 0), (.82, .010), (1, .034)), 10: ((.60, 0), (1, .013)), 11: ((.8, 0), (1, .006)), 13: ((.6, 0), (.8, .004), (1, .014)), 15: ((.8, 0), (1, .006))}.get(k, ((0, 0), (1, 0))); L = [L[0]] + [p + V((math.sin(rad(a)), -math.cos(rad(a)), 0)) * float(np.interp(i / 7, *zip(*s))) for i, p in enumerate(L[1:])]
    return [p - V((0, 0, (.0050 if k in (0, 15) else 0) * float(suave(1.690, 1.728, p.z)))) for p in L]
arr = lambda a, k=.30: V((k * math.sin(rad(a)), -k * math.cos(rad(a)), 1)); n0 = len(M.v)
ZD, ZT_ = manto([col_copa(k) for k in range(16)], {9: [(pol(120.5, .1985, 1.5645), .0170, .0125, .0140, arr(121, .5)), (pol(119.5, .2170, 1.5555), .0095, .0075, .0070, arr(121)), (pol(118.5, .2350, 1.5555),)], 11: [(pol(144, .1600, 1.5080),)], 13: [(pol(160, .1840, 1.5570), .0135, .0060, .0090, arr(160, .8)), (pol(161, .2060, 1.5460),)], 15: [(dom(180, 1.500, .010),)]}, [('copa_delante', (320, 256, 576, 512), 0, 6, 'mechas'), ('copa_atras', (768, 128, 1024, 384), 6, 15, 'mechas')], CAB, 'pelo_copa', ini=True, fin=True, raya='hondo')
for v in range(n0, len(M.v)):      # la raya del pelo va hundida: sin contorno no salen astillas
    p = K.a(M.v[v])
    if p.z > 1.700 and abs(p.x) < .030: M.li[v] = 0
X, Y, Z = ZD.puntos(); A = np.degrees(np.arctan2(X, -(Y - .005))); f, i, e = vf(X, Y, Z), vi(X, Y, Z), ve(X, Y, Z); C = lienzo(X, NE); mf, mi = A < 55, A >= 55
C = mancha(C, f, [(975, 318), (1003, 285), (1012, 268), (1045, 280), (1085, 262), (1130, 285), (1190, 330), (1150, 332), (1108, 318), (1085, 345), (1062, 366), (1040, 352), (1018, 330)], NL, 1, mf); C = mancha(C, i, [(480, 330), (520, 352), (600, 352), (640, 340), (660, 300), (690, 330), (735, 300), (770, 345), (800, 300), (840, 395), (780, 392), (715, 415), (640, 408), (580, 414), (560, 395), (500, 400)], NL, 1, mi)
C = mancha(C, i, [(470, 440), (560, 455), (660, 490), (800, 480), (800, 700), (440, 700)], NS, .9, mi); C = raya(C, f, [(765, 165), (830, 168), (890, 190), (950, 235), (1010, 290), (1060, 350), (1095, 420), (1112, 478)], 5.5, m=mf); C = raya(C, f, [(800, 190), (850, 215), (900, 275), (950, 345), (1010, 405)], 3.0, a=.6, m=mf); C = raya(C, i, [(600, 185), (650, 235), (700, 320), (745, 420), (778, 460)], 5.5, m=mi); C = raya(C, i, [(690, 265), (740, 308), (780, 350), (806, 400)], 3.5, a=.7, m=mi); C = tinta(C, borde(.034 - np.abs(X)) * borde(1.7215 - Z) * mf, '#38354c'); P.pinta(ZD, C, vista=True)
X, Y, Z = ZT_.puntos(); A = np.degrees(np.arctan2(X, -(Y - .005))); i, e = vi(X, Y, Z), ve(X, Y, Z); C = lienzo(X, NE); mi, me = A < 134, A >= 134
C = mancha(C, i, [(700, 290), (770, 298), (850, 290), (930, 272), (978, 356), (900, 360), (850, 375), (805, 394), (740, 398), (690, 400)], NL, 1, mi); C = mancha(C, i, [(950, 262), (1010, 262), (1060, 255), (1080, 214), (1120, 240), (1170, 300), (1110, 300), (1060, 318), (1008, 346), (980, 300)], NL, 1, mi)
C = mancha(C, e, [(515, 270), (530, 300), (575, 330), (607, 338), (588, 393), (560, 372), (535, 385), (508, 425), (490, 400), (443, 396), (468, 330)], NL, 1, me); C = mancha(C, e, [(640, 328), (690, 318), (735, 345), (755, 348), (762, 362), (780, 345), (800, 342), (840, 360), (840, 412), (820, 412), (760, 435), (715, 468), (692, 410), (608, 410)], NL, 1, me); C = mancha(C, e, [(484, 460), (527, 462), (512, 500), (500, 547), (489, 540)], NL, .8, me)
C = mancha(C, i, [(815, 540), (880, 580), (950, 625), (1010, 645), (1090, 640), (1090, 780), (800, 780)], NH, .75, mi); C = tinta(C, np.clip((1.600 - Z) / .075, 0, 1), NS, .75); C = tinta(C, borde(1.5400 - Z), NH, .35)
for l, g, a in (([(780, 130), (850, 175), (910, 235), (960, 300), (1020, 380), (1070, 480), (1110, 590), (1150, 720), (1195, 860)], 5.5, .95), ([(880, 440), (905, 505), (950, 565), (1010, 612), (1070, 645)], 4.5, .9), ([(1150, 370), (1170, 440), (1190, 510), (1215, 590), (1235, 690), (1228, 780), (1205, 860)], 4.5, .85), ([(1000, 250), (1060, 320), (1105, 420), (1140, 530)], 2.6, .5)): C = raya(C, i, l, g, a=a, m=A < 141)
for l, g, a in (([(715, 165), (660, 230), (625, 310), (595, 390), (575, 480), (565, 610)], 5.0, .95), ([(620, 590), (650, 690), (700, 790), (775, 890)], 4.5, .9), ([(500, 285), (455, 370), (435, 460), (440, 560), (470, 660), (530, 760)], 4.0, .85), ([(700, 250), (680, 420), (690, 560)], 2.4, .4)): C = raya(C, e, l, g, a=a, m=A >= 137)
P.pinta(ZT_, C, vista=True)

# ---- capa oscura de abajo, con sus rizos, y la azul
L3 = [(1.440, .1200, .1300), (1.480, .1290, .1390), (1.505, .1360, .1455), (1.540, .1420, .1515), (1.580, .1440, .1540), (1.605, .1420, .1510)]; V3 = [(102, 1.512, -.028), (107, 1.500, -.015), (113, 1.508, -.004), (121, 1.541, .020), (127, 1.504, 0), (134, 1.486, .008), (141, 1.500, 0), (147, 1.482, .005), (153, 1.504, 0), (160, 1.530, .012), (168, 1.500, 0), (180, 1.472, .009)]; ra = lambda a: V((math.sin(rad(a)), -math.cos(rad(a)), 0)); dg = lambda a: V((.6 * math.sin(rad(a)), -.6 * math.cos(rad(a)), .8))
def col3(a, z, d): return [ley(L3, a, 1.580 if a < 115 else 1.600, -.004 - (.036 if a < 105 else .026 if a < 110 else .010 if a < 115 else 0)), ley(L3, a, (1.580 + z) / 2 + .004, d * .45 - (.022 if a < 110 else .006 if a < 115 else 0)), ley(L3, a, z, d)]
wa = pes('mechon_a', 1.555, 1.420, .9)
Z3, = manto([col3(*q) for q in V3], {1: [(pol(107, .1235, 1.4720),)], 3: [(pol(121.5, .1900, 1.5285), .0140, .0136, .0136, ra(121) * .7 + V((0, 0, .7))), (pol(121, .2000, 1.5130), .0110, .0112, .0112, ra(121) + V((0, 0, .15))), (pol(120, .1998, 1.5020), .0070, .0062, .0066, ra(120) - V((0, 0, .25))), (pol(119, .1930, 1.4870),)], 5: [(pol(134, .1700, 1.4700), .0150, .0085, .0090, dg(134)), (pol(134.5, .1890, 1.4570), .0085, .0050, .0055, dg(134)), (pol(135, .2070, 1.4500),)], 7: [(pol(147, .1420, 1.4500),)], 9: [(pol(160, .1560, 1.4760), .0120, .0060, .0070, dg(160)), (pol(161, .1650, 1.4560),)], 11: [(pol(180, .1430, 1.4420),)]}, [('pelo_bajo', (0, 256, 192, 512), 0, 11, 'mechas')], wa, 'pelo_bajo', fin=True)
Z3.puntos(); J, I = Z3.J, Z3.I; q = np.abs((J - 1 + 1) % 2 - 1); C = lienzo(J, NH); C = tinta(C, borde(.45 - np.abs((J % 2) - .62) - .10 * np.sin(I * 3)) * borde(I - 1.2), '#34304a', .9); C = tinta(C, borde(I - 2.6 - .5 * np.sin(J * 7)), '#231f33', .7); C = tinta(C, borde(.050 - np.minimum(J % 2, 2 - J % 2)) * borde(I - .6), NO, .95); C = tinta(C, borde(.030 - np.abs((J % 2) - 1.35 + .06 * I)) * borde(I - 1.1) * borde(3.6 - I), NO, .55); P.pinta(Z3, C, vista=True)
L4 = [(1.430, .1020, .1150), (1.460, .1100, .1220), (1.500, .1170, .1290), (1.530, .1200, .1330)]; V4 = [(97, 1.4700, -.030), (101, 1.4500, 0), (108.5, 1.4330, .004), (116, 1.4430, 0), (123, 1.4300, .004), (130, 1.4400, 0), (138.5, 1.4270, .007), (147, 1.4370, 0), (155.5, 1.4230, .004), (164, 1.4360, 0), (180, 1.4170, .004)]
def col4(a, z, d): t = 1.505 if a < 112 else 1.520; return [ley(L4, a, t, d - .010), ley(L4, a, (t + z) / 2 + .006, d), ley(L4, a, z, d)]
Z4, = manto([col4(*q) for q in V4], {2: [(pol(110, .1120, 1.4070),)], 4: [(pol(124, .1200, 1.4030),)], 6: [(pol(138, .1380, 1.4170), .0120, .0055, .0065, dg(138)), (pol(138, .1660, 1.4010),)], 8: [(pol(156, .1240, 1.3930),)], 10: [(pol(180, .1230, 1.3870),)]}, [('pelo_azul', (192, 256, 320, 512), 0, 10, 'azules')], wa, 'pelo_azul', fin=True, forro=(1, 10, 0, .0055), rev='azul_hondo')
Z4.puntos(); J, I = Z4.J, Z4.I; C = lienzo(J, '#2058c4'); jm = (J - 1) % 2; C = tinta(C, np.clip((1.25 - I) / .35, 0, 1), '#173a86', .95); C = tinta(C, borde(.42 - np.abs(jm - .62) - .12 * np.clip(I - 1.5, 0, 9)) * borde(I - 1.35 - .30 * np.abs(jm - .62)), '#2a66d4', .85); C = tinta(C, borde(.050 * np.clip(I - 1.0, 0, 1) - np.minimum(jm, 2 - jm)) * borde(I - 1.1), '#10275f', .95); C = tinta(C, borde(1 - J), '#173a86', .9); P.pinta(Z4, C, vista=True)

# ---- patillas: nacen debajo de la media luna, bordean el ojo y acaban en cuatro puntas; la tercera se vuelve azul
PA = [[(.0385, -.128, 1.652), (.0390, -.1245, 1.636), (.0385, -.1210, 1.621), (.0378, -.1165, 1.607)], [(.0560, -.124, 1.640), (.0590, -.1200, 1.612), (.0595, -.1130, 1.589), (.0580, -.1050, 1.5670)], [(.0800, -.108, 1.625), (.0850, -.0990, 1.598), (.0900, -.0865, 1.570), (.0888, -.0765, 1.5480)], [(.0930, -.098, 1.620), (.1000, -.0850, 1.590), (.0990, -.0740, 1.552), (.0862, -.0805, 1.514)], [(.1050, -.084, 1.618), (.1110, -.0700, 1.587), (.1085, -.0540, 1.552), (.0925, -.0490, 1.5170)], [(.1120, -.074, 1.617), (.1180, -.0600, 1.586), (.1150, -.0410, 1.546), (.0990, -.0330, 1.492)], [(.1190, -.061, 1.616), (.1240, -.0470, 1.585), (.1195, -.0290, 1.545), (.1030, -.0240, 1.482)],
      [(.1270, -.042, 1.615), (.1315, -.0300, 1.584), (.1270, -.0150, 1.543), (.1085, -.0140, 1.474)], [(.1330, -.022, 1.614), (.1360, -.0110, 1.583), (.1310, .0000, 1.542), (.1080, .0000, 1.468)], [(.1365, -.004, 1.613), (.1390, .0060, 1.582), (.1340, .0120, 1.541), (.1120, .0100, 1.476)], [(.1370, .012, 1.612), (.1395, .0190, 1.581), (.1320, .0215, 1.541), (.1130, .0190, 1.492)], [(.1200, .014, 1.610), (.1200, .0210, 1.580), (.1150, .0220, 1.541), (.0990, .0180, 1.494)]]
PA = [reparte(curva([V(p) for p in c], 40), 6) for c in PA]; wl_ = pes('mechon_l', 1.605, 1.480, .85); ZP_, = manto(PA, {3: [(V((.0830, -.0855, 1.5030)), .0085, .0040, .0036, V((.42, -.91, 0))), (V((.0695, -.0930, 1.4858)),)], 5: [(V((.0800, -.0400, 1.4620)),)], 7: [(V((.0930, -.0260, 1.4450)), .0085, .0040, .0050, ra(75)), (V((.0730, -.0420, 1.4150)),)], 9: [(V((.1000, .0080, 1.4540)), .0080, .0040, .0050, ra(92)), (V((.0830, .0020, 1.4340)),)]}, [('patillas', (0, 0, 256, 256), 0, 11, 'mechas')], wl_, 'patillas', grueso=.007, dobla=(0, 2))
X, Y, Z = ZP_.puntos(); J, I = ZP_.J, ZP_.I; I = np.where(I < 5, I * .6, I - 2); C = lienzo(X, NE); rl = lambda C, l, w, c=NO, a=.95: tinta(C, trazo(J * .013, I * .034, [(x * .013, y * .034) for x, y in curva2(l, 24)], w, None, punta=(.35, .05)), c, a); zl = lambda C, l, c, a=1.0: tinta(C, difumina(poligono(J * 13, I * 34, [(x * 13, y * 34) for x, y in l]), 1), c, a)
C = zl(C, [(4.9, .7), (6.5, .7), (6.6, 1.5), (6.2, 2.3), (5.3, 2.3), (4.9, 1.5)], '#46435a'); C = zl(C, [(8.9, .8), (10.2, .8), (10.0, 2.2), (9.2, 2.4)], '#46435a', .8); C = zl(C, [(5.2, 1.7), (6.2, 2.2), (6, 3), (5, 5), (4, 3)], NS); C = zl(C, [(-1, -1), (12, -1), (12, .35), (8, .55), (5, .40), (-1, .55)], NH, .9)
h7 = I - .45 * (J - 7); C = tinta(C, np.clip((h7 - 2.0) / .9, 0, 1) * borde(1 - np.abs(J - 7)), '#3a3a72', .95); C = tinta(C, np.clip((h7 - 2.8) / .5, 0, 1) * borde(1 - np.abs(J - 7)), '#1c50c0', 1); C = tinta(C, np.clip((I - 2.9) / .8, 0, 1) * borde(1 - np.abs(J - 9)), '#33407e', .75)
for l, w, a in (([(5.7, .8), (5.5, 1.5), (4.9, 2.3), (4.0, 3.02)], .0011, .95), ([(9.0, .5), (8.9, 1.3), (8.5, 2.2), (8.0, 3.02)], .0011, .95), ([(6.9, 1.8), (6.6, 2.4), (6.0, 3.02)], .0009, .95), ([(3.9, 1.3), (3.5, 2.2), (3.05, 3.2), (3.0, 4.3)], .0006, .5), ([(7.6, 1.7), (7.35, 2.7), (7.05, 3.8)], .0006, .5)): C = rl(C, l, w, a=a)
f = vf(X, Y, Z)
for a, b, g in ((0, 1, 7), (1, 2, 8), (2, 3, 8)): C = tinta(C, trazo(*f, [vf(*PA[a][-1]), vf(*PA[b][-1])], g, g) * borde(3.4 - J), NO)      # el filo que da a la cara
P.pinta(ZP_, C, vista=True)

# ---- fleco: un mechon ancho que acaba en dos puntas sobre la nariz y otro que se le cruza por encima
ZQ = Plana(P.T, (896, 512, 1024, 768), (-.050, 1.500, .046, 1.710), 'mechas', 'fleco'); P.zonas.append(ZQ); Y0 = [(1.505, .1160), (1.516, .1230), (1.535, .1380), (1.559, .1500), (1.591, .1550), (1.6145, .1520), (1.653, .1420), (1.685, .1245), (1.700, .1120), (1.712, .0990)]; YE = [(1.505, .1160), (1.535, .1180), (1.570, .1180), (1.600, .1200), (1.640, .1225), (1.685, .1125), (1.712, .0960)]
def fr(x, z, s=0.0): c, b = float(pchip(Y0, z)[0][0]), float(pchip(YE, z)[0][0]); u = min(1, abs(x) / .043) ** 2.3; return V((x, -(c - (c - b) * u) - s, z))
def tapa_(FIL, puntas, w, s=0.0, n=5, hondo=.012, raiz=.012):
    M.pieza = 'flequillo'; an = []
    for k, (z, a, b) in enumerate(FIL): r = [fr(a + (b - a) * j / (n - 1), z, s - (raiz if k == 0 else 0)) for j in range(n)]; an.append(r + [(r[0] + r[-1]) / 2 + V((0, .004 if k else .010, 0))])
    ix = [[M.vert(D(p), w(p)) for p in r] for r in an]
    for i in range(len(an) - 1):
        c = (sum(an[i], V((0, 0, 0))) + sum(an[i + 1], V((0, 0, 0)))) / (2 * n + 2)
        for j in range(n + 1): k = (j + 1) % (n + 1); q = (an[i][j], an[i][k], an[i + 1][k], an[i + 1][j]); M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], None if j < n - 1 else 'hondo', sum(q, V((0, 0, 0))) / 4 - c, [ZQ.uv(x) for x in q] if j < n - 1 else None)
    for a, b, t in puntas:
        T_ = V(t); it = M.vert(D(T_), w(T_)); c = (an[-1][a] + an[-1][b] + an[-1][n] + T_) / 4
        for j in range(a, b): M.cara([ix[-1][j], ix[-1][j + 1], it], None, (an[-1][j] + an[-1][j + 1] + T_) / 3 - c, [ZQ.uv(x) for x in (an[-1][j], an[-1][j + 1], T_)])
        for x, y in ((b, n), (n, a)): M.cara([ix[-1][x], ix[-1][y], it], 'hondo', (an[-1][x] + an[-1][y] + T_) / 3 - c)
wc_ = pes('mechon_c', 1.660, 1.545, .9); M.linea = .34
tapa_([(1.704, -.030, .028), (1.676, -.0365, .0310), (1.648, -.0410, .0350), (1.620, -.0428, .0368), (1.598, -.0425, .0362), (1.575, -.0368, .0308), (1.553, -.0258, .0238), (1.531, -.0135, .0166)], [(0, 2, (-.0150, -.1200, 1.5090)), (2, 4, (.0215, -.1210, 1.5095))], wc_)
tapa_([(1.708, -.012, .024), (1.682, -.0215, .0305), (1.654, -.0225, .0362), (1.628, -.0165, .0382), (1.603, -.0060, .0376), (1.580, .0085, .0318)], [(0, 4, (.0262, -.1500, 1.5560))], wc_, s=.0050, hondo=.008, raiz=.014)
X, Z = ZQ.puntos(); f = vf(X, -.146, Z); C = lienzo(X, NE); C = mancha(C, f, [(560, 700), (640, 470), (700, 500), (770, 620), (838, 690), (850, 880), (560, 880)], NS); C = tinta(C, np.clip((1.560 - Z) / .05, 0, 1), '#2f2b40', .8)
C = mancha(C, f, [(684, 325), (700, 360), (745, 374), (795, 362), (832, 308), (850, 372), (838, 452), (815, 425), (790, 419), (765, 431), (728, 466), (710, 428), (688, 420)], NL); C = mancha(C, f, [(636, 318), (660, 322), (668, 380), (673, 428), (650, 432), (640, 372)], NL, .95); C = raya(C, f, [(652, 262), (662, 350), (684, 440), (715, 535), (770, 622), (834, 690)], 5.0, a=.9); C = raya(C, f, [(735, 470), (752, 560), (790, 630)], 3.0, a=.5); C = raya(C, f, [(612, 420), (618, 540), (650, 640), (700, 730)], 3.0, a=.5); C = raya(C, f, [(850, 260), (862, 380), (858, 500), (835, 610)], 3.0, a=.5); C = tinta(C, np.clip((Z - 1.680) / .016, 0, 1), NH, .95); P.pinta(ZQ, C, vista=True)      # la raiz, en sombra

# ---- lo que rompe el contorno: puntas a los lados y atras, los dos copetes junto a la raya y las medias lunas blancas
M.linea = .30; uc = K.azulejo('copete', (768, 64, 832, 128), 'mechas', lambda U, V_: tinta(tinta(tinta(tinta(lienzo(U, NE), borde(.55 - V_), '#38354c'), borde(V_ - .46) * borde(.56 - V_) * np.clip((U - .14) / .14, 0, 1), '#5d5a7a', .9), borde(.20 - V_ + .10 * U), NS), borde(.075 - V_) * np.clip((1.02 - U) / .25, 0, 1), NO, .95))
CC = [col_copa(k) for k in range(16)]
def hondo_(x, z): q = pchip(DOMO, z)[0]; return .005 - q[1] * math.sqrt(max(0, 1 - (x / q[0]) ** 2))      # la frente de la copa ahi
def sobre_(x, y):      # altura de la copa en ese punto
    a, b = 1.60, 1.7375
    for _ in range(24): m = (a + b) / 2; q = pchip(DOMO, m)[0]; a, b = (m, b) if (x / q[0]) ** 2 + ((y - .005) / q[1 if y < .005 else 2]) ** 2 < 1 else (a, m)
    return a
def uv_copa(a, z):      # el lugar de la copa que cae en ese angulo y a esa altura
    j = float(np.interp(a, [q[0] for q in AH], range(16))); k = min(int(j), 14); f = lambda c: float(np.interp(-z, [-p.z for p in CC[c][1:]], range(1, 9))); return ZT_.uv(None, f(k) * (1 - j + k) + f(k + 1) * (j - k), j - 6)
for l in (1, -1):
    for a, l_, g in ((94, ((-.012, 1.650, .025, .003, .012, .5), (.000, 1.634, .024, .006, .012, .7), (.0085, 1.6265, .0165, .0065, .0085, 2), (.0230, 1.6225, .0085, .0045, .0050, 5), (.0420, 1.6265)), (0, 2, 5, 9, 14)), (180, ((-.012, 1.664, .017, .002, .012, .3), (.0005, 1.648, .0155, .0025, .014, .4), (.0095, 1.6350, .0120, .0030, .0160, .8), (.0215, 1.6260, .0065, .0030, .0085, 1.4), (.0385, 1.6215)), (0, 0, 0, 0, 0))):
        if a == 180 and l < 0: continue
        r0 = dom(a, 1.630); r0 = math.hypot(r0.x, r0.y - .005); q = []
        for k, x in enumerate(l_): p = (dom(a, x[1], x[0]) if k < 2 else pol(a + g[k], r0 + x[0], x[1])); p = V((l * p.x, p.y, p.z)); q.append((p,) if len(x) == 2 else (p, x[2], x[3], x[4], V((l * math.sin(rad(a)), -math.cos(rad(a)), x[5]))))
        T_ = np.cumsum([0.0] + [(V(y[0]) - V(x[0])).length for x, y in zip(q, q[1:])]); T_ /= T_[-1]; de = lambda t, i, T_=T_, l_=l_: float(np.interp(t, T_, [x[i] if len(x) > i else 0 for x in l_])); gt = lambda t, T_=T_, g=g: float(np.interp(t, T_, g))
        asta(q, (lambda t, u, a=a: uv_copa(180 - abs(1 - 2 * u) * de(t, 2) * 380, de(t, 1))) if a > 120 else (lambda t, u, a=a, l=l: uv_copa(max(87, a + gt(t) + (1 - 2 * u) * l * de(t, 2) * 380), de(t, 1))), pieza='puntas', raiz=(0, 0, 0, .12, .5) if a < 120 else (0, 0, 0, 0, .25))
    # copete: una onda lisa que va de la raya al costado; se levanta por delante y por debajo queda hueca
    ic = []
    for x, y, z, zp in ((.0006, -.0580, 1.7185, 1.7050), (.0110, -.0780, 1.7318, 1.7040), (.0225, -.0880, 1.7395, 1.7022), (.0350, -.0870, 1.7375, 1.6990), (.0480, -.0810, 1.7305, 1.6930), (.0610, -.0725, 1.7212, 1.6855), (.0740, -.0610, 1.7112, 1.6765), (.0865, -.0465, 1.6985, 1.6660)):
        e = min(1, (.0865 - x) / .02); at = y + .012 + .042 * e; f = hondo_(x, zp); ba = V((x, at, sobre_(x, at) - .0010)); cr = V((x, y, z)); c = [ba, ba.lerp(cr, .52) + V((0, 0, .0045 * e)), cr, V((x * .985, y + .0105, z - .0150)) if e == 1 else cr.lerp(V((x, f, zp)), .45), V((x, f - .0015, zp))]; ic.append([M.vert(D((l * p.x, p.y, p.z)), CAB()) for p in c])
    M.pieza = 'copete'
    for j, c in enumerate(ic):
        for v, g in zip(c, (0, 0, (.30, .34, .36, .36, .34, .30, .18, 0)[j], 0, 0)): M.li[v] = g
    for j in range(7):
        for k in range(4): u0, u1, v0, v1 = j / 7, (j + 1) / 7, (1, .78, .55, .32, 0)[k], (1, .78, .55, .32, 0)[k + 1]; M.cara([ic[j][k], ic[j + 1][k], ic[j + 1][k + 1], ic[j][k + 1]], None, V((0, -1, .2)) if k > 1 else V((0, .3, 1)), [uc(u0, v0), uc(u1, v0), uc(u1, v1), uc(u0, v1)])
# rizo de la nuca: sale hacia atras y vuelve
asta([(ley(L3, 180, 1.560, -.006), .0130, .0040, .0100, V((0, 1, .4))), (pol(180, .1700, 1.5330), .0125, .0065, .0085, V((0, 1, .7))), (pol(180, .1800, 1.5110), .0090, .0060, .0065, V((0, 1, .1))), (pol(180, .1790, 1.4930), .0055, .0040, .0045, V((0, 1, -.2))), (pol(180, .1690, 1.4760),)], lambda t, u: Z3.uv(None, .8 + 2.6 * t, 9.2 + .8 * (1 - abs(1 - 2 * u))), wa, pieza='puntas', raiz=(0, 0, .10, .22, .4))
ub = K.azulejo('media_luna', (640, 0, 768, 96), 'blancos', lambda U, V_: tinta(tinta(lienzo(U, '#f3f0e9'), borde(V_ - .66 - .05 * np.sin(U * 5)), '#c4b8b6'), borde(V_ - .66 - .05 * np.sin(U * 5)) * borde(.55 - U + .5 * (V_ - .6)) * borde(U - .10), '#d8cdca', .8))
def calca(px, py, d=0.0):      # punto de la copa que en la lamina de frente cae en ese pixel
    k = 1.0
    for _ in range(12): x, z = (px / 3409.09 - .22) / k, 1 + (.77 - py / 3409.09) / k; q = pchip(DOMO, z)[0]; a = math.degrees(math.asin(min(.999, x / (q[0] + d)))); k = 4.7 / (4.7 + .005 - (q[1] + d) * math.cos(rad(a)))
    return a, z
LU = [(*calca(x, y, .006), h / 3409.09) for x, y, h in ((850, 252, 0), (870, 308, 12), (893, 357, 23), (928, 412, 34), (976, 461, 45), (1033, 503, 52), (1096, 529, 53), (1156, 524, 40), (1200, 508, 19))]; LU.append((80, 1.6275, 0))
for l in (1, -1): asta([(dom(l * a, z, .0065 if h else .004), h, .0045 + h * .10, .0075, (lambda n: n + V((0, 0, .15)))((dom(l * a, z) - V((0, .005, z - .03))).normalized())) if h else (dom(l * a, z, .007),) for a, z, h in LU], (lambda t, u: ub(t, u)) if l > 0 else (lambda t, u: ub(t, 1 - u)), pieza='medias_lunas')
M.liso = False; M.linea = 1.0


def planos(C, X, Z, A, t):      # parpado cargado, cuenca, ojera leve y pomulo
    C = tinta(C, np.ones_like(X), P.ram['cara'][0][P.ram['cara'][2]], .50); sup = [(x, z) for x, z, _ in F.sup[1:12]]; C = tinta(C, difumina(poligono(A, Z, [(x, z + .0080) for x, z in sup] + sup[::-1]), 2), t('#d59c88'), .45); C = tinta(C, difumina(trazo(A, Z, [(x, z - .0050) for x, z, _ in F.inf[2:11]], .0016), 2), t('#dfae9b'), .40)
    C = tinta(C, difumina(poligono(A, Z, [(.0085, 1.4320), (.0200, 1.4290), (.0250, 1.4170), (.0215, 1.4050), (.0150, 1.3990), (.0090, 1.4100)]), 3), t('#dda58e'), .45); return tinta(C, difumina(poligono(A, Z, [(.080, 1.390), (.066, 1.379), (.054, 1.358), (.0465, 1.340), (.052, 1.331), (.063, 1.344), (.074, 1.366)]), 3), t('#e2ad96'), .30)


K.pinta(('flequillo',), rubor=.10, planos=planos, nariz=.0030, boca=dict(l=[(-.0150, 1.3258), (-.0088, 1.3281), (0, 1.3289), (.0088, 1.3281), (.0150, 1.3258)], w=.00100, sombra=(0, 1.3220, .0062, .0013)))
def retoca(Z_, fn):      # vuelve a pintar encima de lo que ya hay en ese trozo
    t, _, v = P.ram[Z_.rampa]; k = lin(t[v]) / np.maximum(lin(t[-1]), 1e-4); P.pinta(Z_, fn(np.clip(delin(lin(P.A[Z_.sl]) * k), 0, 1), *Z_.puntos()), vista=True)
def lineas_cara(C, X, Z):      # filo oscuro por debajo del iris y del rabillo, y la nariz en un trazo corto
    A = np.abs(X); I = F.inf; C = tinta(C, trazo(A, Z, [(x, z - .0008) for x, z, _ in I if x > .0635], .0006, .0013), '#2a1420', .95); C = tinta(C, trazo(A, Z, [(x, z - .0009) for x, z, _ in I if .0365 < x < .0655], .0011, punta=(.30, .22)), '#251a33', .92)
    ba = P.ram['cara'][0][P.ram['cara'][2]]; C = tinta(C, difumina(poligono(X, Z, [(-.0095, 1.3580), (-.0075, 1.3650), (.0085, 1.3650), (.0110, 1.3580), (.0040, 1.3560), (-.0030, 1.3560)]), 2), ba, .55); return tinta(C, trazo(X, Z, [(.0006, 1.3690), (.0012, 1.3650), (.0008, 1.3605)], .0011, punta=(.25, .20)), '#7a4a3e', .95)
retoca(F.Z, lineas_cara); K.sale()

# ---- cuerpo
K.cuerpo((.855, 1.030, 1.200, 1.385, 1.745), (.150, .046, 1.325), 22, .275, .262, (.092, .004, .880), (.112, .014, .465), (.130, .036, .100), 12)

# ---- tenis
su = lambda f: .026 + .015 * float(suave(.02, -.05, f)) + .008 * float(suave(.146, .166, f)); T_ = horma(TENIS, .885, .97, .92)
ZZ, ZC, ZS = K.calzado(T_['PF'], T_['SU'], su, [(.150, .040, .048), (.172, .041, .049), (.176, .034, .042)], (None, lambda i, j: 'forro', None, 'suela'), NC=8, pie=T_['pie'], sube=(.105, .165), arco=(.010, -.030, .022), lisa=True, dibujo=('tenis', (256, 0, 512, 256), (512, 0, 640, 96), (512, 96, 768, 128)))
# el dibujo va por el largo del pie y por lo que baja del empeine a la suela (0 en medio del empeine, .5 el canto de arriba, 3.5 la suela)
X, Y, Z = ZZ.puntos(); f = -Y; b = np.abs(ZZ.J - 3.5); C = lienzo(X, TN); LT = '#17161f'; zt = lambda l, c, a=1.0: tinta(C, poligono(f * 20, b, [(x * 20, y) for x, y in l]), c, a); rt_ = lambda l, w=.040: tinta(C, trazo(f * 20, b, [(x * 20, y) for x, y in curva2(l, 24)], w, w), LT)
C = zt([(-.10, 2.35), (.20, 2.55), (.20, 3.7), (-.10, 3.7)], '#2e2f39'); C = zt([(.108, -.1), (.108, .9), (.100, 1.45), (.018, 1.45), (.018, 1.9), (.088, 2.2), (.100, 3.0), (.112, 2.0), (.112, -.1)], '#42444f')
C = zt([(.119, -.1), (.119, .8), (.124, 1.35), (.146, 1.55), (.166, 1.35), (.174, .8), (.176, -.1)], '#50535f'); C = zt([(-.10, .9), (-.074, 1.05), (-.050, 2.1), (-.040, 3.7), (-.10, 3.7)], '#2b2c36')      # punta clara y talon
C = zt([(-.03, -.1), (-.03, 1.02), (.106, .92), (.110, -.1)], '#23242d'); C = rt_([(.112, 0), (.110, .9), (.104, 1.9), (.094, 2.8), (.088, 3.6)]); C = rt_([(.110, .95), (.070, 1.16), (.020, 1.22), (-.020, 1.05)]); C = rt_([(.012, 1.25), (-.006, 1.9), (-.022, 2.6)], .030); C = rt_([(-.078, .9), (-.066, 1.5), (-.050, 2.4), (-.040, 3.6)])
P.pinta(ZZ, C, vista=True); X, Y, Z = ZC.puntos(); P.pinta(ZC, lienzo(X, '#2b2c36'), vista=True)
X, Y, Z = ZS.puntos(); f = -Y; v = Z / np.vectorize(su)(f); C = lienzo(X, '#a62b3a'); C = tinta(C, borde(v - .74, .03), '#c13949'); C = tinta(C, borde(.30 - v, .03), '#8b2233'); P.pinta(ZS, C, vista=True)
for l, q in S2:
    e = K.pies[q]; en, w = e['en'], e['w']; M.pieza = 'agujetas'; M.linea = .4
    for f in (.059, .0715, .084, .0965, .1085): z = float(np.interp(f, [x[0] for x in T_['PF']], [x[2] for x in T_['PF']])); correa(M, [en(f - .003, -.0290, z - .0078), en(f, -.0165, z + .0022), en(f, .0165, z + .0022), en(f - .003, .0290, z - .0078)], (0, -.55, 1), .0037, .0030, w, 'aguj')

# ---- postura de base
F0 = K.firme(cab=(0, -1, 0), pecR=(-2, 0, 0), **lados(m=(.124, -.020, -.515), c=(.12, .99, .05), d=(.06, -.14, -.99), o=(.93, -.36, .02), f=(0, 1, -7)))

# ---- chamarra: hombro caido, pecho, cintura y el vuelo que cae sobre el cinturon. El tronco y las mangas son una sola tela, cosida en la sisa
PF = [(.954, .1435, .1235, -.0040), (.966, .1475, .1285, -.0045), (.985, .151, .134, -.005), (1.010, .153, .137, -.006), (1.042, .141, .122, -.003), (1.078, .1295, .110, .000), (1.110, .130, .109, .001), (1.160, .141, .115, .001), (1.205, .1475, .119, .002), (1.245, .1495, .114, .009), (1.285, .153, .104, .021), (1.322, .153, .092, .032), (1.340, .151, .086, .034), (1.357, .143, .080, .033), (1.368, .121, .076, .030), (1.378, .099, .073, .027), (1.387, .076, .069, .023), (1.396, .058, .064, .021)]
busto = lambda x, z: .031 * float(pchip([(0, .60), (.030, .82), (.062, 1), (.095, .66), (.125, .18), (.150, 0)], min(abs(x), .150))[0][0]) * float(pchip([(1.070, 0), (1.110, .38), (1.157, .90), (1.203, 1), (1.245, .66), (1.285, .22), (1.310, 0)], min(max(z, 1.070), 1.300))[0][0])
def tor(z, a, g=0.0): p = K.en(PF, z, a, g); return V((p.x, p.y - (busto(p.x, z) if p.y < .02 else 0), z))
class Hoja(Zona):      # trozo de la imagen para una tela de filas y columnas desiguales: a cada una le toca lo que mide
    def __init__(s, nombre, r, G, rampa):
        s.T, s.r, s.G, s.rampa, s.nombre = P.T, r, G, rampa, nombre; P.zonas.append(s); B = np.array([[tuple(p) for p in f] for f in G]); c = lambda D: (lambda q: q / q[-1])(np.concatenate([[0], np.cumsum(D)])); s.B, s.us, s.vs = B, c(np.linalg.norm(np.diff(B, axis=1), axis=2).max(0)), c(np.linalg.norm(np.diff(B, axis=0), axis=2).mean(1))
    def uv(s, i, j): x0, y0, x1, y1 = s.r; q = s.PAD; return (x0 + q + (x1 - x0 - 2 * q) * float(s.us[j]), y1 - q - (y1 - y0 - 2 * q) * float(s.vs[i]))
    def puntos(s):
        x0, y0, x1, y1 = s.r; q = s.PAD; f = lambda n, t: np.interp(np.clip((np.arange(n) + .5 - q) / (n - 2 * q), 0, 1), t, np.arange(len(t))); J, I = f(x1 - x0, s.us), f(y1 - y0, s.vs)[::-1]; j, i = np.minimum(J.astype(int), len(s.us) - 2), np.minimum(I.astype(int), len(s.vs) - 2); b, a = (J - j)[None, :, None], (I - i)[:, None, None]; L = lambda k, h: s.B[k][:, h]
        s.sl = (slice(y0, y1), slice(x0, x1)); C = (L(i, j) * (1 - b) + L(i, j + 1) * b) * (1 - a) + (L(i + 1, j) * (1 - b) + L(i + 1, j + 1) * b) * a; return C[..., 0], C[..., 1], C[..., 2]
ZT = (1.396, 1.387, 1.378, 1.368, 1.357, 1.340, 1.322, 1.285, 1.246, 1.203, 1.157, 1.110, 1.075, 1.040, 1.010, .985, .967, .9555); COS = [(.94, 74, 90, 106, 126, 152), (1.110, 72, 89, 106, 127, 152), (1.157, 71, 90, 108, 130, 154), (1.203, 71, 92, 113, 134, 156), (1.246, 73, 95, 117, 138, 158), (1.285, 70, 97, 125, 142, 160), (1.322, 72, 98, 125, 142, 160), (1.340, 76, 98, 121, 140, 160), (1.357, 82, 98.5, 115, 139, 160), (1.368, 81, 99, 117, 140, 160), (1.378, 80, 99.5, 119, 141, 161), (1.387, 80, 100, 121, 142, 161), (1.396, 80, 101, 124, 143, 162)]      # grados de las cinco columnas del costado, segun la altura
def cols(z): a, b, c, d, e = (float(np.interp(z, [q[0] for q in COS], [q[k] for q in COS])) for k in range(1, 6)); f = b - (c - a) * .16; g = b + (c - a) * .16; return (-f, -a, -45, -24, -7.5, 7.5, 24, 45, a, f, g, c, d, e, 180, 360 - e, 360 - d, 360 - c, 360 - g)
NT = 19; lomo = lambda i, j: 0 if i > 4 else {8: -.0085, 9: .0025, 10: .0025, 11: -.0080, 17: -.0080, 18: .0025, 0: .0025, 1: -.0085}.get(j, 0); GT = [[(lambda p, h: p + V((math.copysign(.42, p.x) * h, 0, .91 * h)))(tor(z, a), lomo(i, j)) for j, a in enumerate(cols(z))] for i, z in enumerate(ZT)]; SI = {1: [(4, 11), (4, 10), (4, 9), (4, 8), (5, 8), (6, 8), (7, 8), (8, 8), (8, 9), (8, 10), (8, 11), (7, 11), (6, 11), (5, 11)], -1: [(4, 17), (4, 18), (4, 0), (4, 1), (5, 1), (6, 1), (7, 1), (8, 1), (8, 0), (8, 18), (8, 17), (7, 17), (6, 17), (5, 17)]}      # la sisa: el hueco donde se cose la manga
ZF = Hoja('frente', (512, 640, 768, 1024), [r[:10] for r in GT], 'cham'); ZB = Hoja('espalda', (896, 768, 1024, 1024), [r[9:] + r[:1] for r in GT], 'cham')
M.pieza = 'chamarra'; M.linea = .85; M.liso = True; IT = [[M.vert(p, tw(p)) for p in r] for r in GT]; SJ = {8: 0, 9: 1, 10: 2, 17: 0, 18: 1, 0: 2}      # las caras de la franja
for i in range(len(ZT) - 1):
    for j in range(NT):
        if 4 <= i < 8 and j in SJ: continue
        k = (j + 1) % NT; q = ((i, j), (i, k), (i + 1, k), (i + 1, j)); u = fr3(SJ[j]) if i < 4 and j in SJ else [ZF.uv(a, b) for a, b in q] if j < 9 else [ZB.uv(a, (b or NT) - 9) for a, b in q]
        c = sum((GT[a][b] for a, b in q), V((0, 0, 0))) / 4; M.cara([IT[a][b] for a, b in q], None, V((c.x, c.y - .01, .6 * float(suave(1.33, 1.39, c.z)) * .1)), u)
iv = [M.vert(V((p.x * .90, (p.y + .004) * .90 - .004, p.z + .0050)), tw(p)) for p in GT[-1]]      # el bajo dobla hacia dentro: deja su filo sobre el cinturon
for j in range(NT): k = (j + 1) % NT; M.cara([IT[-1][j], IT[-1][k], iv[k], iv[j]], 'cham_som', V((0, 0, -1)))
for i in range(6):      # junto al cuello el contorno se apaga: visto desde abajo clavaba una cuna
    for j in range(NT): M.li[IT[i][j]] = (0, 0, .12, .45, .85, .85)[i] if j in (10, 11, 17, 18) else (0, 0, 0, 0, .40, .85)[i]
for i in range(8, len(ZT)):
    for j in (*range(9, 13), *range(16, 19), 0): M.li[IT[i][j]] = .62
for l in (1, -1):
    for a, b in SI[l][4:]: M.li[IT[a][b]] = .30
fondo = lambda z, s: float(pchip(sorted(PF), min(max(z, .9545), 1.395))[0][1] - s * pchip(sorted(PF), min(max(z, .9545), 1.395))[0][2]) + (.8 * busto(.05, z) if s > 0 else 0)
def jf(l):      # de la lamina de frente (2500 puntos por metro) a la tela
    r = []
    for px, py in l: z = 1.42 - py / 2500; k = 4.7 / (4.7 - fondo(z, 1)); r.append(((px - 897) / 2500 / k, 1 + (z - 1) / k))
    return r
def je(l):      # y de la de espalda
    r = []
    for px, py in l: z = 1.42 - py / 2500; k = 4.7 / (4.7 - fondo(z, -1)); r.append((-(px - 908) / 2500 / k, 1 + (z - 1) / k))
    return r
jm = lambda l: [(abs(x), z) for x, z in jf(l)]; pol = lambda C, X, Z, l, c, a=1.0: tinta(C, poligono(X, Z, l), c, a)
X, YF, Z = ZF.puntos(); A = np.abs(X)
S = planea(A, Z, [(q, jm(l), *a) for q, l, *a in (('d', [(640, 135), (700, 105), (712, 118), (790, 180), (897, 200), (897, 222), (800, 210), (715, 180), (660, 165)], .7), ('b', [(640, 245), (780, 278), (897, 300), (897, 402), (700, 408), (560, 432), (598, 335)], .85), ('b', [(600, 497), (700, 470), (897, 462), (897, 570), (720, 552), (638, 540)], .95),
    ('d', [(540, 545), (638, 540), (720, 552), (897, 570), (897, 930), (828, 912), (650, 800), (642, 792)]), ('e', [(500, 560), (545, 548), (642, 792), (607, 812), (560, 880), (500, 900)]), ('b', [(650, 805), (720, 850), (700, 905), (610, 1010), (560, 1020), (632, 830)], .45), ('e', [(440, 1030), (530, 1040), (640, 1082), (897, 1040), (897, 1200), (440, 1200)]), ('f', [(680, 1078), (897, 1046), (897, 1075), (770, 1092)], .8), ('d', [(520, 1125), (600, 1100), (760, 1130), (700, 1165), (540, 1165)], .5))])
S = planea(X, Z, [('a', jf([(665, 995), (850, 962), (945, 952), (1098, 945), (1098, 962), (945, 1004), (850, 1042), (742, 1020)]), .95), ('b', jf([(945, 1004), (1098, 962), (1060, 1010), (1000, 1035)]), .5)], S)
CB = [(0, 1.3340), (.020, 1.3385), (.040, 1.3480), (.056, 1.3600), (.070, 1.3745)]; CU = [*CB, (.090, 1.41), (0, 1.41)]; m = poligono(A, Z, CU); S = S * (1 - m) + m; S = planea(A, Z, [('d', [(.054, 1.41), (.050, 1.385), (.046, 1.350), (.075, 1.372), (.090, 1.41)], .9), ('b', [(.022, 1.41), (.034, 1.41), (.030, 1.352), (.022, 1.345)], .7), ('e', [(.0185, 1.3345), (.040, 1.3480), (.054, 1.3585), (.054, 1.3640), (.036, 1.3545), (.0185, 1.3425)], .6)], S)
C = lienzo(X, GR); C = tinta(C, m, GC); RP = jm([(897, 403), (700, 410), (640, 420), (567, 445), (530, 460), (440, 492)]), jm([(897, 460), (750, 464), (650, 480), (567, 505), (530, 522), (440, 556)]); C = pol(C, A, Z, [*RP[0], *RP[1][::-1]], RO); C = tinta(C, borde(.0185 - A), RO); C = tine(C, S)
for l in RP: C = tinta(C, trazo(A, Z, l, .0010, .0010) * borde(A - .0185), LI)
XS = np.cumsum(np.hypot(np.gradient(X, axis=1), np.gradient(YF, axis=1)), axis=1); XS = np.abs(XS - np.take_along_axis(XS, np.argmin(A, axis=1)[:, None], 1)); C = tinta(C, poligono(A, Z, [(.1470, 1.2400), (.1345, 1.2480), (.1405, 1.3000)]), '#38393e', .9)
def ar(a, z): q = [tor(z, a * k / 24) for k in range(25)]; return (sum((y - x).length for x, y in zip(q, q[1:])), z)      # sobre la tela: cuanto hay del cierre a ese angulo
PK = [ar(50.0, 1.0975), ar(55.5, 1.1005), ar(72.5, 1.0100), ar(67.5, 1.0065)]; C = pol(C, XS, Z, PK, '#5b5c62', .85)
for a, b in zip(PK, PK[1:] + PK[:1]): C = tinta(C, trazo(XS, Z, [a, b], .0011, .0011), LI)      # bolsillos
C = tinta(C, trazo(A, Z, CB, .0011, .0011), LI); C = tinta(C, borde(.0010 - np.abs(A - .0185)), LI); C = tinta(C, borde(.0050 - A), '#3d1a20'); C = tinta(C, borde(.0029 - A), '#d9b06a'); C = tinta(C, borde(.0029 - A) * borde(np.abs((Z * 170) % 1 - .5) - .30, .05), '#94662b'); C = tinta(C, borde(.0008 - np.abs(X + .0010)), '#f6e2b4', .8); P.pinta(ZF, C, vista=True)
X, _, Z = ZB.puntos(); A = np.abs(X)
S = planea(X, Z, [(q, je(l), *a) for q, l, *a in (('b', [(720, 110), (1090, 110), (1250, 270), (985, 425), (950, 432), (830, 415), (580, 280)], .45), ('d', [(790, 96), (1030, 96), (1005, 140), (960, 180), (830, 175)]), ('b', [(660, 160), (590, 275), (440, 285), (425, 235)]), ('b', [(1150, 150), (1240, 270), (1385, 262), (1395, 235)]), ('d', [(560, 480), (690, 440), (820, 436), (690, 715), (640, 680), (560, 600)], .6), ('d', [(985, 432), (1250, 480), (1270, 600), (1160, 830), (1100, 730)], .6),
    ('d', [(820, 435), (985, 435), (1100, 730), (1150, 830), (830, 965), (645, 900), (690, 700)]), ('e', [(905, 440), (990, 440), (1095, 725), (1060, 690)], .9), ('e', [(500, 560), (545, 590), (640, 780), (645, 850), (600, 950), (545, 1040), (480, 1060)]), ('e', [(1330, 560), (1280, 590), (1160, 830), (1275, 1050), (1340, 1060)]), ('e', [(800, 945), (920, 905), (1080, 845), (1150, 830), (1000, 920), (850, 968)]), ('b', [(850, 968), (1000, 920), (1150, 832), (1120, 960), (1080, 1030), (985, 1025)]), ('b', [(638, 1025), (745, 1000), (985, 1025), (1060, 1035), (745, 1095)], .7), ('a', [(695, 922), (850, 975), (985, 1025), (745, 1000), (638, 1025)], .9),
    ('e', [(440, 1080), (540, 1050), (640, 1050), (745, 1095), (1040, 1030), (1200, 1078), (1275, 1052), (1380, 1090), (1380, 1200), (440, 1200)]), ('f', [(560, 1130), (760, 1105), (1040, 1060), (1220, 1110), (1000, 1100), (760, 1140)], .7))]); S = planea(A, Z, [('d', [(.140, 1.345), (.108, 1.318), (.113, 1.236), (.140, 1.232)], .7)], S); C = tine(lienzo(X, GR), S); C = tinta(C, poligono(A, Z, [(.1370, 1.2370), (.1190, 1.2480), (.1265, 1.3080)]), '#38393e', .8); P.pinta(ZB, C, vista=True)

# ---- cuello alto y jaladera
AC = (-45, -22, -7.5, 7.5, 22, 45, 68, 90, 114, 140, 166, 194, 220, 246, 270, 292); ab_ = lambda a: abs((a + 180) % 360 - 180); zt_ = lambda a: float(np.interp(ab_(a), [0, 45, 90, 135, 180], [1.4035, 1.4140, 1.4275, 1.4340, 1.4370])); zb_ = lambda a: float(np.interp(ab_(a), [0, 22, 45, 68, 180], [1.3300, 1.3400, 1.3560, 1.3700, 1.3740]))
def cu(a, u, g=0.0): x, y = se(rad(a), .0715 - .0055 * u + g, .0765 + .0045 * u + g, 2.1); return V((x, y + .0210 - .0078 * u, zb_(a) + (zt_(a) - zb_(a)) * u))
def delantero(U, V_):      # el frente del cuello: grados desde el cierre y altura
    A = np.abs(U - .5) * 90; S = planea(A, V_, [('d', [(46, 1.1), (43, .62), (38, 0), (46, 0)], .9), ('b', [(17.5, 1.1), (28.5, 1.1), (25, .10), (17.5, .10)], .7), ('e', [(14, -.1), (46, -.1), (46, .10), (14, .10)], .6)]); C = lienzo(U, GC); C = tine(tinta(C, borde(15 - A), RO), S); C = tinta(C, borde(.9 - np.abs(A - 15)), LI); C = tinta(C, borde(.045 - V_), LI)
    C = tinta(C, borde(4.0 - A), '#3d1a20'); C = tinta(C, borde(2.35 - A), '#d9b06a'); C = tinta(C, borde(2.35 - A) * borde(np.abs((V_ * 12.5) % 1 - .5) - .30), '#94662b'); return tinta(C, borde(.7 - np.abs(U * 90 - 44.2)), '#f6e2b4', .8)
CUF = K.azulejo('cuello_frente', (832, 448, 896, 512), 'cham', delantero)
M.pieza = 'cuello_alto'; M.linea = .75; M.liso = True; GQ = [[cu(a, 0, .0015) for a in AC], [cu(a, .5, .0010) for a in AC], [cu(a, 1) for a in AC], [cu(a, 1, -.0050) - V((0, 0, .0010)) for a in AC], [cu(a, .45, -.0075) for a in AC]]
iq = M.tubo(GQ, lambda p, i=0, j=0: mez(('pecho', .55 if i in (1, 2, 3) else .8), ('cuello', .45 if i in (1, 2, 3) else .2)), lambda i, j: None if i < 2 else 'forro', uvc=lambda i, j: [CUF((AC[b] + 45) / 90 if j < 5 else (.80, .99)[b % 2], a / 2) for a, b in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))] if i < 2 else None, tapa0=False, tapa1=False); M.liso = False
for v in iq[0]: M.li[v] = 0      # al pie del cuello la linea va pintada
wj = uno('jalador'); J0 = V((0, -.0700, 1.4060)); K.HU['jalador'] = (tuple(J0), (0, -.0720, 1.3640), 'pecho'); M.pieza = 'jalador'; M.linea = .35; M.placa([(-.0022, .0200), (.0022, .0200), (.0058, -.0170), (.0040, -.0215), (-.0040, -.0215), (-.0058, -.0170)], (0, -.0705, 1.3860), (1, 0, 0), (0, .03, 1), (0, -1, .03), .0030, wj, 'oro_viejo', bisel=.22)

# ---- punos
CUP = K.azulejo('puno', (832, 0, 896, 48), 'cuello_t', lambda U, V_: tinta(tine(lienzo(U, GC), planea(U, V_, [('b', [(.16, 1), (.30, 1), (.26, 0), (.12, 0)], .8), ('a', [(.20, 1), (.23, 1), (.20, .2), (.17, .1)], .7), ('d', [(.46, 1), (.62, 1), (.66, 0), (.55, 0)], .8), ('e', [(.74, 1), (.90, 1), (.86, 0), (.78, 0)], .7), ('d', [(.36, 1), (.42, 1), (.39, .45)], .7)])), borde(V_ - .90, .03) + borde(.07 - V_, .03), LI, .55))
# ---- mangas: se dibujan donde se ven en la lamina (con el brazo colgando) y de ahi se llevan a la postura de armar. Estrechas arriba, quebradas en el codo y con vuelo sobre el puno; la franja va por fuera, en un lomo
# aro: canto de fuera (x, z), canto de dentro (x, z), centro y medio fondo, corrimiento de la franja hacia delante, cuanto lo lleva el brazo y cuanto el antebrazo
RM = [(.1790, 1.3415, .1475, 1.2470, .0370, .0535, .011, .32, 0), (.1935, 1.3205, .1500, 1.2370, .0430, .0565, .012, .68, 0), (.2040, 1.2930, .1510, 1.2260, .0480, .0595, .012, .92, 0), (.2165, 1.2290, .1515, 1.1900, .0565, .0630, .0115, 1, 0), (.2330, 1.1710, .1515, 1.1430, .0640, .0650, .011, 1, 0), (.2600, 1.1090, .1520, 1.0950, .0700, .0665, .010, 1, .05), (.2780, 1.0750, .1525, 1.0600, .0740, .0690, .012, 1, .35), (.2820, 1.0520, .1540, 1.0340, .0740, .0695, .012, 1, .65), (.2860, 1.0140, .1640, 1.0000, .0690, .0650, .013, 1, .95), (.3085, .9650, .1710, .9500, .0570, .0675, .014, 1, 1), (.3310, .9250, .1800, .9150, .0460, .0755, .014, 1, 1), (.3215, .8840, .1840, .8740, .0420, .0705, .014, 1, 1), (.3050, .8590, .2010, .8540, .0350, .0530, .012, 1, 1), (.2920, .8520, .2160, .8480, .0300, .0370, .010, 1, 1)]
en0 = K.posado(F0); W0 = en0.W; baja0 = V((0, 0, F0['cad'][2])); alza = lambda p: W0.punto('pecho', p).lerp(p + baja0, float(suave(1.31, 1.12, p.z)))
def giros(v, r2): e = min(1, r2 / .060); a = [math.degrees(math.asin(max(-.95, min(.95, (v + s * e) / r2)))) for s in (-.0275, -.0080, .0080, .0275)]; return a + [a[3] + (360 + a[0] - a[3]) * (k + 1) / 11 for k in range(10)] + [360 + a[0]]
AG = [giros(r[6], r[5]) for r in RM]; AG = [AG[0]] + AG; MZ = [(1.3015, .0555)] + [((r[1] + r[3]) / 2, (r[1] - r[3]) / 2) for r in RM]; ce_ = [V((.139, .036, 1.3015))] + [V(((r[0] + r[2]) / 2, r[4], (r[1] + r[3]) / 2)) for r in RM]; LM = [0.0]
for a, b in zip(ce_, ce_[1:]): LM.append(LM[-1] + (b - a).length)
ZM = plana('manga', (512, 512, 768, 640), (0, 12 * GE, LM[-1], 362 * GE), 'cham'); M.liso = True
for l, q in S2:
    M.pieza = 'chamarra'; M.linea = .85; ix = [[IT[a][b] for a, b in SI[l]]]; pts = [[alza(GT[a][b]) for a, b in SI[l]]]
    for (xo, zo, xi, zi, yc, r2, v, br, an), g in zip(RM, AG[1:]):
        c, h = V(((xo + xi) / 2, yc, (zo + zi) / 2)), V(((xo - xi) / 2, 0, (zo - zi) / 2)); u = h.normalized(); w = mez(('hombro' + q, 1 - br), ('brazo' + q, br * (1 - an)), ('antebrazo' + q, br * an)); fila = []
        for j, a in enumerate(g[:14]): p = c + h * math.cos(rad(a)) + V((0, -r2 * math.sin(rad(a)), 0)) + u * (-.0070, .0025, .0025, -.0080, *[0] * 10)[j]; fila.append(alza(V((l * p.x, p.y, p.z))))
        pts.append(fila); ix.append([M.vert(en0(p, w), w) for p in fila])
        for j in range(4, 14): M.li[ix[-1][j]] = (.30 if len(ix) == 2 else .62 if 5 < j < 12 else 1)
    ro = [[en0(p, {'pecho': 1.0}) for p in f] for f in pts]
    for i in range(len(ix) - 1):
        c = (sum(pts[i], V((0, 0, 0))) + sum(pts[i + 1], V((0, 0, 0)))) / 28
        for j in range(14):
            k = (j + 1) % 14; q4 = ((i, j), (i, k), (i + 1, k), (i + 1, j)); h = sum((pts[a][b] for a, b in q4), V((0, 0, 0))) / 4 - c; r = [V(M.v[ix[a][b]]) for a, b in q4]
            u = fr3(j, i >= 11, i == 0) if j < 3 else [ZM.uv((LM[a], 0, AG[a][b] * GE)) for a, b in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]; t = [pts[a][b] for a, b in q4]; n = (t[2] - t[0]).cross(t[3] - t[1]); f = [ix[a][b] for a, b in q4]
            if n.dot(h) < 0: f, u = f[::-1], u[::-1]
            M.mete(f, None, u)
    M.pieza = 'puno' + quita(q); M.linea = .8; E, R = W0.pos('antebrazo' + q), W0.pos('mano' + q); d = (R - E).normalized(); o = V((l, 0, 0)); o = (o - d * o.dot(d)).normalized(); f_ = V((0, -1, 0)); f_ = (f_ - d * f_.dot(d) - o * f_.dot(o)).normalized(); wa_ = {'antebrazo' + q: 1.0}
    CF = ((.479, .0385, .0405), (.4845, .0415, .0440), (.514, .0420, .0450), (.5430, .0410, .0440), (.5290, .0335, .0360)); M.tubo([[en0(E + d * (t - K.TB) + o * (r1 * math.cos(TAU * j / 9) + .002) + f_ * (r2 * math.sin(TAU * j / 9)), wa_) for j in range(9)] for t, r1, r2 in CF], lambda *_, w=wa_: w, lambda i, j: None if i in (1, 2) else 'cuello_t' if i == 0 else 'forro', uvc=lambda i, j: [CUP(j / 9, 1 - (i - 1) / 2), CUP((j + 1) / 9, 1 - (i - 1) / 2), CUP((j + 1) / 9, 1 - i / 2), CUP(j / 9, 1 - i / 2)] if i in (1, 2) else None, tapa0=False, tapa1=False); M.liso = False; K.mano(q, .95, 'piel'); M.liso = True
M.liso = False
# contorno del brazo en la lamina: (altura, centro, medio ancho); de frente y de espalda en metros, de lado en puntos de su recorte
BF = [(1.32, .152, .040), (1.268, .160, .045), (1.20, .175, .046), (1.14, .195, .048), (1.076, .212, .063), (1.02, .2245, .0585), (.98, .229, .070), (.924, .252, .074), (.86, .244, .063), (.845, .2655, .040)]; BD = [(1.32, .159, .040), (1.26, .172, .045), (1.20, .187, .046), (1.14, .207, .048), (1.072, .220, .063), (1.02, .2300, .0585), (.98, .233, .070), (.916, .2560, .0744), (.86, .242, .063)]; BL = [(1.324, 985, 165), (1.26, 962, 227), (1.199, 967, 225), (1.132, 980, 225), (1.084, 997, 228), (1.049, 997, 240), (1.004, 982, 218), (.959, 940, 220), (.905, 895, 255), (.876, 905, 225), (.854, 850, 150)]
def bz(v, l):      # del recorte de una vista a la manga desenrollada: cuanto baja y grados desde fuera (90, delante; 180, dentro; 270, atras)
    r = []
    for px, py in l:
        if v == 'i': za = 1.42 - py / 3125; c, w = (np.interp(-za, [-q[0] for q in BL], [q[k] for q in BL]) for k in (1, 2)); g = math.degrees(math.asin(max(-.98, min(.98, (c - px) / w)))); z = 1 + (za - 1) / 1.056; g = g if g > -20 else g + 360
        else: T, x = (BF, (897 - px) / 2500) if v == 'f' else (BD, (908 - px) / 2500); z = 1.42 - py / 2500; c, w = (np.interp(-z, [-q[0] for q in T], [q[k] for q in T]) for k in (1, 2)); g = math.degrees(math.acos(max(-.98, min(.98, (x - c) / w)))); g = g if v == 'f' else 360 - g
        r.append((float(np.interp(-z, [-(m + h * math.cos(rad(g))) for m, h in MZ], LM)), g * GE))
    return r
X, Z = ZM.puntos(); S = planea(X, Z, [(q, bz(v, l), *a) for v, q, l, *a in (
    ('f', 'e', [(424, 562), (474, 662), (492, 560), (500, 480), (530, 470), (560, 830), (560, 950), (478, 940), (452, 800), (440, 690)]), ('f', 'b', [(400, 420), (450, 470), (470, 640), (420, 545), (372, 600)], .5), ('f', 'b', [(315, 775), (385, 862), (262, 868), (245, 850)]), ('f', 'e', [(292, 878), (390, 866), (455, 905), (560, 940), (560, 1000), (470, 1035), (430, 1000), (350, 925)]),
    ('f', 'a', [(290, 893), (355, 940), (372, 975), (335, 1040), (318, 1000)], .9), ('f', 'e', [(475, 1030), (560, 1000), (560, 1395), (440, 1395), (380, 1440), (345, 1440), (365, 1345), (355, 1240), (430, 1110), (445, 1040)]), ('f', 'd', [(100, 1292), (215, 1310), (300, 1350), (370, 1355), (440, 1395), (380, 1440), (160, 1420), (120, 1390)]), ('f', 'b', [(262, 1292), (312, 1252), (370, 1355), (300, 1350), (215, 1310)], .8), ('f', 'a', [(135, 1277), (225, 1240), (300, 1213), (312, 1252), (262, 1292), (200, 1285)], .9), ('f', 'a', [(262, 1030), (268, 1030), (310, 1235), (302, 1240)], .8),
    ('b', 'b', [(425, 330), (475, 440), (485, 560), (400, 600), (395, 900), (345, 980), (240, 905), (300, 700)], .45), ('b', 'd', [(400, 600), (485, 560), (480, 800), (410, 900)], .9), ('b', 'e', [(485, 440), (560, 560), (560, 960), (480, 972), (480, 600)]), ('b', 'a', [(390, 680), (410, 900), (378, 955), (380, 800)], .9), ('b', 'd', [(235, 910), (345, 980), (270, 1040), (300, 1290), (190, 1320), (100, 1290), (150, 1120), (200, 1040)]), ('b', 'e', [(270, 1045), (350, 975), (560, 968), (560, 1390), (440, 1390), (390, 1440), (340, 1320), (300, 1290)]), ('b', 'e', [(90, 1300), (215, 1385), (290, 1355), (345, 1310), (440, 1390), (380, 1450), (130, 1430)]), ('b', 'c', [(110, 1300), (300, 1290), (345, 1310), (290, 1355), (215, 1385)]),
    ('i', 'b', [(918, 885), (935, 1105), (860, 1108), (800, 1138), (762, 1155), (850, 1010)], .8), ('i', 'a', [(800, 1290), (805, 1390), (700, 1560), (655, 1600), (680, 1500)], .6))])
C = tine(lienzo(X, GR), S); C = tinta(C, trazo(X, Z, bz('i', [(928, 878), (850, 1010), (800, 1090), (766, 1155)]), .0019, .0012), '#33343a'); ag = lambda l: [(t, a * GE) for t, a in l]
for l, a, b in (([(.0045, 24), (.0045, 90), (.0040, 142)], .0013, .0022), ([(.0045, 336), (.0045, 270), (.0040, 215)], .0013, .0022), ([(.0040, 140), (.0040, 217)], .0022, .0022)): C = tinta(C, trazo(X, Z, ag(l), a, b), LI)      # la costura de la sisa
P.pinta(ZM, C, vista=True)

# ---- pantalon: cadera, muslo, rodilla, corva y el bajo recogido sobre el tenis
PEL = [(.952, .133, .110, .000), (.918, .143, .116, .003), (.880, .166, .122, .010), (.838, .188, .1245, .0165), (.795, .199, .1230, .0190), (.757, .197, .1145, .0165)]; PE_ = sorted(PEL); NP = 22; zent = .728
PIE_ = [(.700, .1035, .0110, .0885, .1000), (.620, .1050, .0130, .0860, .0930), (.530, .1070, .0180, .0810, .0865), (.468, .1125, .0225, .0815, .0865), (.424, .1140, .0280, .0735, .0820), (.375, .1185, .0370, .0790, .0840), (.315, .1230, .0460, .0865, .0865), (.250, .1255, .046, .0715, .0775), (.190, .1290, .050, .0880, .0890), (.158, .1290, .050, .0675, .0740), (.138, .1305, .0560, .0745, .0800), (.119, .1320, .0558, .0705, .0778)]; NZ = len(PIE_) - 1
TI_ = (0,) * 9 + (.009, .020, .027); AP = (-38, -14, 12, 46, None, None, None, None, 136, 160, 184, 208, 240, 270, 300)      # TI_: el bajo sube por delante y cae por detras
def tira_(cy, ry, z, e=2.0):      # los cuatro filos de la franja: cuanto quedan detras del centro, y de ahi su angulo
    v = float(np.interp(z, [.11, .19, .32, .42, .53, .62, .72, .757, .795, .838, .880, .918, .952], [.008, .010, .010, .013, .016, .0175, .018, .0135, .0120, .0105, .0120, .0130, .0120])); W = float(np.interp(z, [.11, .30, .60], [.0220, .0240, .0270])); return [v + s for s in (-W, -W * .29, W * .29, W)]
def anca(z):      # cadera: del frente a la espalda por su izquierda, y de vuelta
    q = pchip(PE_, z)[0]; y = tira_(q[2], q[1], z); m = [K.en(PE_, z, a, 0, 2.25) for a in (0, 24, 46, 68)] + [V((q[0] * (1 - (abs(v) / q[1]) ** 2.25) ** (1 / 2.25) + g, q[2] + v, z)) for v, g in zip(y, (-.0085, .0025, .0025, -.0080))] + [K.en(PE_, z, a, 0, 2.25) for a in (122, 141, 160, 180)]; return m + [V((-p.x, p.y, p.z)) for p in m[-2:0:-1]]
zc, zr = K.CAD.z, K.ROD.z; GH = [anca(z) for z, *_ in PEL]; ENT = [Q3(0, .068, zent + .018), Q3(0, 0, zent), Q3(0, -.096, zent + .020)]
def wp(p, i=0, j=0, lado=0):      # la entrepierna se queda con la cadera: si no, al levantar un muslo se voltea la tela del centro
    x, y, z = p; q = '.L' if (lado or x) > 0 else '.R'; m = float(max(suave(zc + .060, zc - .110, z) * suave(-.01, .09, abs(x)), suave(zc - .085, zc - .150, z) * suave(0, .085, abs(x)), suave(.765, .600, z))); k = float(suave(zr + .055, zr - .045, z)); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k))
def teje(G, ix, eje, uv):
    for i in range(len(G) - 1):
        n = len(G[0])
        for j in range(n): k = (j + 1) % n; c = (G[i][j] + G[i][k] + G[i + 1][k] + G[i + 1][j]) / 4; e = eje(i); u = uv(i, j, [G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]]); M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], None if u else 'pant', V((c.x - e[0], c.y - e[1], 0)) if u or i < 9 else V((0, 0, -1)), u)
ZP = plana('pantalon_frente', (512, 128, 768, 256), (-.200, .750, .200, .955), 'pant'); ZA = plana('pantalon_asiento', (960, 0, 1024, 128), (0, .750, .200, .955), 'pant'); ZL = plana('pernera', (768, 512, 896, 1024), (106 * GE, .096, 434 * GE, .765), 'pant')
APR = [[a if a is not None else math.degrees(math.acos(-tira_(cy, ry, z)[j - 4] / ry)) for j, a in enumerate(AP)] for z, cx, cy, rx, ry in PIE_]; APR = [[-38, -14, 12, 46, *APR[0][4:8], 136, 160, 184, 208, 240, 270, 300]] + APR
def pernera(l): return [[GH[-1][(j if l > 0 else -j) % NP] for j in range(12)] + ENT[::-1]] + [[V((l * (cx + (rx if math.sin(rad(a)) > 0 else min(rx, cx - .008)) * math.sin(rad(a)) + ((-.0085, .0025, .0025, -.0080)[j - 4] if 3 < j < 8 else 0)), cy - ry * math.cos(rad(a)), z + t * math.cos(rad(a)))) for j, a in enumerate(A_)] for (z, cx, cy, rx, ry), t, A_ in zip(PIE_, TI_, APR[1:])]
def uv_h(i, j, p):
    if j in (4, 5, 6, 15, 16, 17): return fr3((j - 4) % 11)
    return [ZP.uv(x) for x in p] if j < 4 or j > 17 else [ZA.uv((abs(x.x), 0, x.z)) for x in p]
def uv_p(i, j, p):
    if j in (4, 5, 6): return fr3(j - 4, i in (8, 10, 11))
    k = (j + 1) % 15; m, n = 360 * (j < 4), 360 * (j < 4 or j == 14); return [ZL.uv((g * GE, 0, x.z)) for g, x in zip((APR[i][j] + m, APR[i][k] + n, APR[i + 1][k] + n, APR[i + 1][j] + m), p)]
M.pieza = 'pantalon'; M.linea = .85; M.liso = True; ip = [[M.vert(p, wp(p)) for p in r] for r in GH]; ie = [M.vert(p, mez(('cadera', .7), ('muslo.L', .15), ('muslo.R', .15))) for p in ENT]; teje(GH, ip, lambda i: (0, 0), uv_h)
for v in ip[0]: M.li[v] = 0      # bajo el cinturon
for l in (1, -1): G = pernera(l); G.append([V((l * PIE_[-1][1] + (p.x - l * PIE_[-1][1]) * .86, .0558 + (p.y - .0558) * .86, p.z + .006)) for p in G[-1]]); teje(G, [[ip[-1][(j if l > 0 else -j) % NP] for j in range(12)] + ie[::-1]] + [[M.vert(p, wp(p, lado=l)) for p in r] for r in G[1:]], lambda i, l=l: (l * .10, 0) if i == 0 else (l * PIE_[min(i, NZ)][1], PIE_[min(i, NZ)][2]), lambda i, j, p: uv_p(i, j, p) if i <= NZ else None)
M.liso = False
# contorno de la pierna en la lamina: (altura, centro, medio ancho); de frente y de espalda en metros, de lado en puntos de su recorte
LF = [(.96, .072, .072), (.80, .0985, .0985), (.72, .098, .098), (.64, .1003, .0885), (.54, .108, .081), (.47, .1126, .0816), (.428, .1134, .0754), (.38, .1197, .0777), (.322, .1241, .0861), (.255, .1245, .0745), (.193, .130, .0872), (.159, .1312, .0672), (.134, .1313, .0713), (.103, .134, .058)]; LL_ = [(.704, 772.5, 302), (.64, 790, 298), (.512, 811, 271), (.479, 816, 268), (.455, 845, 280), (.434, 851, 266), (.399, 887, 267), (.335, 947, 272), (.258, 960, 252), (.2008, 967, 277), (.185, 988, 276), (.159, 990, 235), (.1336, 961, 243), (.10, 985, 200)]
GP1 = pernera(1); zf = [sum(p.z for p in r) / len(r) for r in GP1]
def corte(z):      # el contorno de la pernera a esa altura: (grados, x, y)
    i = next((i for i in range(len(zf) - 1) if zf[i + 1] <= z <= zf[i]), 0 if z > zf[0] else len(zf) - 2); t = min(1, max(0, (zf[i] - z) / (zf[i] - zf[i + 1]))); return [(APR[i][k] * (1 - t) + APR[i + 1][k] * t, *(GP1[i][k].lerp(GP1[i + 1][k], t))[:2]) for k in range(15)]
def pz(v, l):      # del recorte de una vista (3125 puntos por metro) a la pernera desenrollada: grados desde el frente (90, fuera; 180, atras; 270, dentro)
    r = []
    for px, py in l:
        za = (.96 if v[1] == '1' else .54) - py / 3125; T = LL_ if v[0] == 'i' else LF; c, w = (np.interp(-za, [-q[0] for q in T], [q[k] for q in T]) for k in (1, 2)); s = (px / 3125 - c) / w if v[0] != 'i' else (px - c) / w; s = max(-.98, min(.98, s)); Q = corte(1 + (za - 1) / 1.018)
        o = {'f': (13, 14, 0, 1, 2, 3, 4, 5), 'e': (13, 12, 11, 10, 9, 8, 7, 6), 'i': (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)}[v[0]]; g = [Q[k][0] - (360 if v[0] == 'f' and Q[k][0] > 200 else 0) for k in o]; x = np.maximum.accumulate([Q[k][2 if v[0] == 'i' else 1] for k in o]) + np.arange(len(o)) * 1e-6; a = float(np.interp(x[0] + (x[-1] - x[0]) * (s + 1) / 2, x, g)); r.append(((a if a > 100 else a + 360) * GE, 1 + (za - 1) / 1.018))
    return r
pm = lambda y0, l: [(x / 3125 / 1.02, 1 + (y0 - y / 3125 - 1) / 1.02) for x, y in l]
FA = [('e', [(-20, 605), (80, 597), (230, 538), (160, 612), (88, 672), (-20, 725)]), ('d', [(90, 680), (145, 688), (205, 722), (90, 706)]), ('d', [(15, 715), (85, 705), (235, 1090), (115, 920), (15, 730)]), ('b', [(343, 610), (363, 760), (375, 1150), (350, 860), (215, 748), (320, 775)]), ('d', [(252, 135), (300, 200), (332, 370), (292, 250)])]
EA = [('b', [(-10, 185), (300, 185), (330, 320), (90, 430), (-10, 430)], .8), ('e', [(-10, 560), (80, 565), (200, 610), (420, 660), (300, 705), (190, 722), (-10, 735)]), ('d', [(80, 750), (200, 740), (350, 900), (220, 840)]), ('d', [(15, 760), (120, 780), (200, 1010), (315, 1365), (180, 1130), (100, 900)])]
X, Z = ZP.puntos(); A = np.abs(X); S = planea(A, Z, [(q, pm(.96, l), *a) for q, l, *a in FA] + [('d', [(.112, .930), (.133, .880), (.170, .812), (.230, .80), (.23, .96), (.112, .96)], .8), ('e', [(-.01, .96), (.23, .96), (.23, .912), (.13, .905), (.06, .910), (-.01, .904)])]); C = tine(lienzo(X, GP), S)
for l, w in (([(-.0075, .930), (-.0070, .793)], .0009), ([(.0205, .930), (.0200, .820), (.0095, .800), (-.0070, .793)], .0009)): C = tinta(C, trazo(X, Z, l, w, w), LI)
for l, w in (([(.112, .930), (.133, .880), (.170, .812)], .0011), ([(.045, .925), (.048, .860), (.053, .800)], .0010)): C = tinta(C, trazo(A, Z, l, w, w * .5), LI)
P.pinta(ZP, C, vista=True); X, Z = ZA.puntos(); S = planea(X, Z, [(q, pm(.96, l), *a) for q, l, *a in EA] + [('e', [(-.01, .96), (.23, .96), (.23, .915), (.10, .912), (.05, .905), (-.01, .908)]), ('d', [(.150, .92), (.23, .92), (.23, .74), (.175, .75), (.168, .84)], .8)]); C = tine(lienzo(X, GP), S); C = tinta(C, trazo(X, Z, pm(.96, [(6, 200), (6, 560)]), .0008, .0008), LI, .8); C = tinta(C, trazo(X, Z, [(.0222, .8785), (.0185, .8850), (.0105, .8925), (0, .8947)], .0036, punta=(0, .55)), LI); P.pinta(ZA, C, vista=True)      # con el filo de donde sale la cola
X, Z = ZL.puntos(); bajo = [(100 * GE, .4126 + .03), (200 * GE, .470), (230 * GE, .468), (290 * GE, .440), (330 * GE, .470), (440 * GE, .470), (440 * GE, .05), (100 * GE, .05)]
S = planea(X, Z, [('d', bajo)] + [(q, pz('f1', l), *a) for q, l, *a in FA] + [(q, pz('e1', l), *a) for q, l, *a in EA] + [(q, pz(v, l), *a) for v, q, l, *a in (
    ('f1', 'e', [(-20, 735), (15, 740), (105, 930), (170, 1436), (-20, 1436)]), ('e1', 'e', [(-20, 750), (15, 760), (145, 1060), (185, 1436), (-20, 1436)]), ('f2', 'e', [(90, 0), (158, 0), (190, 290), (200, 440), (195, 740), (260, 840), (212, 960), (90, 960)], .9),
    ('f2', 'c', [(152, 0), (545, 0), (543, 195), (388, 398), (190, 290)]), ('f2', 'c', [(210, 435), (395, 735), (518, 432), (592, 700), (408, 1005), (262, 840), (195, 740)]), ('f2', 'c', [(212, 1072), (342, 972), (472, 1032), (590, 978), (618, 1060), (402, 1138)]), ('f2', 'b', [(330, 1085), (420, 1038), (480, 1042), (560, 1075), (430, 1138), (370, 1135)]), ('f2', 'e', [(190, 1100), (400, 1150), (620, 1080), (620, 1190), (430, 1170), (290, 1230), (190, 1200)], .9), ('f2', 'c', [(295, 1240), (428, 1180), (575, 1260), (570, 1280), (430, 1262), (300, 1270)]),
    ('i2', 'd', [(590, 285), (800, 490), (750, 720), (690, 700), (620, 480)], .5), ('i2', 'c', [(800, 490), (830, 440), (930, 850), (740, 1040), (750, 720)]), ('i2', 'e', [(930, 865), (945, 992), (735, 1040)]), ('i2', 'b', [(695, 1060), (740, 1035), (945, 992), (975, 1152), (910, 1165)]), ('i2', 'e', [(690, 1085), (910, 1167), (1000, 1150), (1000, 1240), (870, 1250), (760, 1190)]), ('i2', 'b', [(735, 1215), (870, 1255), (740, 1292)], .8),
    ('e2', 'c', [(200, 0), (560, 0), (545, 215), (350, 195), (190, 262)]), ('e2', 'e', [(185, 265), (350, 195), (480, 275), (355, 325)]), ('e2', 'b', [(200, 285), (355, 330), (480, 280), (560, 240), (420, 410), (350, 490), (295, 395)]), ('e2', 'e', [(145, 300), (200, 290), (295, 400), (225, 410), (140, 400)]), ('e2', 'c', [(220, 410), (420, 410), (560, 300), (612, 690), (430, 940), (400, 1040), (350, 950), (195, 700)]), ('e2', 'e', [(430, 945), (615, 700), (640, 960), (595, 960), (405, 1040)]), ('e2', 'c', [(205, 1070), (290, 1005), (395, 1045), (595, 960), (645, 1095), (450, 1205)]), ('e2', 'b', [(275, 1075), (405, 1080), (450, 1205), (320, 1130)]), ('e2', 'c', [(225, 1250), (435, 1240), (530, 1290), (455, 1325), (320, 1310)]))]); C = tine(lienzo(X, GP), S); C = tinta(C, trazo(X, Z, [(a * GE, .1205 + .027 * math.cos(rad(a))) for a in range(100, 441, 10)], .0026, .0026), LI); P.pinta(ZL, C, vista=True)

# ---- cinturon con hebilla, trabillas y la tira que cuelga a su derecha
wc = lambda p, i=0, j=0: {'cadera': 1.0}; M.pieza = 'cinturon'; M.linea = .7; L = [K.en(PE_, .9368, a, .0035, 2.25) for a in range(0, 360, 20)]; correa(M, L, [V((p.x, p.y * 1.3, 0)) for p in L], .0136, .0042, wc, 'rojo', cierra=True)
M.pieza = 'trabillas'; M.linea = .5
for x, at in ((-.092, 0), (.091, 0), (-.096, 1), (.105, 1)): p, o = K.sobre(PE_, x, .9362, .0065, 2.25, atras=bool(at)); M.caja(p, *ejes(V((o.x, o.y, 0))), (.0072, .0170, .0028), wc, 'trabilla', bisel=.10)
p = Q3(.0025, .1265, .9365); E3 = ((1, 0, 0), (0, 0, 1), (0, -1, 0)); M.pieza = 'hebilla'; M.linea = .6; M.caja(p, *E3, (.0325, .0190, .0042), wc, 'oro_viejo', bisel=.10); M.caja(p + Q3(0, .0046, 0), *E3, (.0215, .0098, .0008), wc, 'oro_hondo', bisel=.06)
TI = [(-.0750, .1235, .9400), (-.0790, .1330, .8700), (-.0840, .1380, .7900), (-.0885, .1395, .7100), (-.0925, .1390, .6400), (-.0955, .1375, .5850)]
for k in range(3): K.HU['tira%d' % (k + 1)] = (tuple(Q3(*TI[(0, 2, 3)[k]])), tuple(Q3(*TI[(2, 3, 5)[k]])), 'cadera' if k == 0 else 'tira%d' % k)
def wt(p, i, j=0): return ({'cadera': 1.0}, {'tira1': 1.0}, mez(('tira1', .5), ('tira2', .5)), mez(('tira2', .5), ('tira3', .5)), {'tira3': 1.0}, {'tira3': 1.0})[i]
M.pieza = 'tira'; M.linea = .8; M.lamina([[Q3(x - .0105 - .0085 * min(1, i / 2), f, z + (.010 if i == 5 else 0)), Q3(x + .0105 + .0085 * min(1, i / 2), f + .002, z - (.006 if i == 5 else 0))] for i, (x, f, z) in enumerate(TI)], .0042, wt, 'rojo', signo=-1)

# ---- cola con punta de flecha: baja, da la vuelta y se levanta al final
CO = [(0, .100, .886, .0195), (0, .156, .848, .0212), (.006, .204, .778, .0200), (.022, .234, .700, .0187), (.056, .256, .616, .0176), (.106, .284, .548, .0165), (.172, .327, .498, .0152), (.250, .380, .467, .0138), (.325, .428, .462, .0125), (.382, .465, .476, .0113), (.420, .492, .502, .0102)]; NC_ = 16; ct = reparte(curva([V(p[:3]) for p in CO], 66), NC_); rt = pchip([(i, p[3]) for i, p in enumerate(CO)], np.linspace(0, len(CO) - 1, NC_))[:, 0]; nh = 6; hc = [round((NC_ - 1) * k / nh) for k in range(nh + 1)]
def marco(i): t = (ct[min(i + 1, NC_ - 1)] - ct[max(i - 1, 0)]).normalized(); u = V((0, 0, 1)); u = (u - t * u.dot(t)).normalized(); return t, u, t.cross(u)
TF = V((.56, .52, .64)).normalized(); PU = ct[-1] + TF * .118
for k in range(nh): K.HU['cola%d' % (k + 1)] = (tuple(ct[hc[k]]), tuple(ct[hc[k + 1]] if k < nh - 1 else PU), 'cadera' if k == 0 else 'cola%d' % k)
def wq(i):
    k = max(0, sum(h <= i for h in hc[1:-1])); t = (i - hc[k]) / (hc[k + 1] - hc[k]); g = float(suave(.55, 1.0, t)) if k < nh - 1 else 0; b = 'cola%d' % (k + 1); r = float(suave(1.6, 0, i)); return mez(('cadera', r), (b, (1 - r) * (1 - g)), ('cola%d' % min(k + 2, nh), (1 - r) * g))
M.pieza = 'cola'; M.linea = .85; M.liso = True; an = [[p + u * (rt[i] * math.cos(TAU * j / 8)) + s * (rt[i] * math.sin(TAU * j / 8)) for j in range(8)] for i, p in enumerate(ct) for t, u, s in (marco(i),)]; ix = M.tubo(an, lambda p, i, j: wq(i), lambda i, j: 'cola_luz' if j == 0 else 'cola_som' if j in (3, 4) else 'cola', tapa0=False); M.liso = False
# flecha: dos puas hacia atras, base hundida y lomo arriba y abajo
o = V((-.30, -1, .35)); o = (o - TF * o.dot(TF)).normalized(); s = TF.cross(o); wf = lambda *_: {'cola%d' % nh: 1.0}; B0 = ct[-1] - TF * .004; M.pieza = 'flecha'; M.linea = .8; fl = lambda d, a, b: M.vert(B0 + TF * d + s * a + o * b, wf())
T_f, cu_, cd = fl(.126, 0, 0), fl(.034, 0, .0150), fl(.034, 0, -.0150); pb = {l: (fl(-.020, l * .0440, 0), fl(.012, l * .0140, .0125), fl(.012, l * .0140, -.0125), fl(.030, l * .0330, 0)) for l in (1, -1)}
for l in (1, -1):
    a, b, c, d = pb[l]
    for q, m, h in (((a, d, cu_, b), 'rojo', o), ((d, T_f, cu_), 'rojo_luz' if l > 0 else 'rojo', o + s * l), ((a, d, cd, c), 'rojo_som', -o), ((d, T_f, cd), 'rojo_som', -o + s * l), ((a, b, c), 'rojo_som', -TF)): M.cara(list(q), m, h)
M.cara([pb[1][1], cu_, pb[-1][1]], 'rojo', o); M.cara([pb[1][2], cd, pb[-1][2]], 'rojo_som', -o); M.cara([pb[1][1], pb[1][2], pb[-1][2], pb[-1][1]], 'rojo_som', -TF)

# ---- su gesto (lo pidio Patrick): saca el celular, mira redes, algo la desconcierta, camina sin ver por donde va y se pega contra un poste
# Lo que solo sale ahi: celular, dos corazones, la duda, tres estrellas, el golpe y un farol. En los demas movimientos va guardado dentro del cuerpo
TP, TH, PSI, EP = 10.0, 5.15, 58, 1.32      # segundos que dura; cuando choca; cuanto gira para caminar; cuanto crece el farol (de fabrica mide menos que ella)
K.tela('amor', '#ff4f74', (.74, .88, 1, 1.08, 1.18), tinte='#8a1038'); K.tela('amarillo', '#ffd23e', (.76, .90, 1, 1.06, 1.12), tinte='#a0600a'); K.tela('fierro', '#4b5663', (.50, .74, 1, 1.22, 1.50), tinte='#14141f'); P.color('foco', '#fff0b8', 'fija'); P.color('marfil', '#f6f3ee', 'fija'); K.tela('vidrio', '#16161f', tinte='#05050a')
def pantalla(U, V_):      # una red social: foto de un atardecer, corazon y comentarios
    y = V_ * 2; C = lienzo(U, '#eef1fb')
    for x0, x1, y0, y1, c in ((0, 1, 1.84, 2, '#2a3a78'), (.06, .94, .74, 1.46, '#ff9a76'), (.30, .74, 1.66, 1.725, '#8d97b5'), (.30, .54, 1.555, 1.605, '#c3c9dc'), (.32, .86, .60, .655, '#8d97b5'), (.07, .78, .475, .53, '#b4bbd2'), (0, 1, .385, .400, '#c3c9dc'), (.30, .68, .245, .305, '#8d97b5'), (.06, .94, -.1, .13, '#57b8c9')): C = tinta(C, borde(np.minimum(np.minimum(U - x0, x1 - U), np.minimum(y - y0, y1 - y))), c)
    for x, v, r, c in ((.17, 1.635, .078, '#ffb43a'), (.17, .270, .078, '#63c98b'), (.62, 1.18, .13, '#ffe28f')): C = tinta(C, elipse(U, y, (x, v), r, r), c)
    C = tinta(C, poligono(U, y, [(.06, .74), (.06, 1.00), (.27, 1.17), (.45, .96), (.68, 1.10), (.94, .90), (.94, .74)]), '#6a3fa6')
    return tinta(C, np.maximum.reduce([elipse(U, y, (.130, .650), .052, .052), elipse(U, y, (.215, .650), .052, .052), poligono(U, y, [(.083, .630), (.262, .630), (.172, .530)])]), '#ff2f5e')
PZ = K.azulejo('pantalla', (896, 0, 960, 128), 'fija', pantalla); BZ = K.azulejo('franjas_poste', (832, 384, 896, 448), 'amarillo', lambda U, V_: tinta(tinta(lienzo(U, '#f2c22e'), borde(.25 - np.abs((U + V_ * 2.2) % 1 - .5), .02), '#1d1b22'), borde(np.abs(V_ - .5) - .475), '#1d1b22'))
# celular: funda roja con su media luna, como las de su pelo. Descansa atravesado en la palma
AL = rad(35); AG = (.084, -.030, .035); en, (d_, u_, f_) = K.objeto('celular', '.R', *AG); wz = uno('celular'); cz = en(*AG); Lc, Wc, Nc = f_ * math.cos(AL) + d_ * math.sin(AL), d_ * math.cos(AL) - f_ * math.sin(AL), -u_; CW, CH = .0395, .0800
aro = lambda k, z: [cz + Wc * (x * CW * k) + Lc * (y * CH * k) + Nc * z for x, y in ((.72, 1), (1, .86), (1, -.86), (.72, -1), (-.72, -1), (-1, -.86), (-1, .86), (-.72, 1))]
M.pieza = 'celular'; M.linea = .5; ix = M.tubo([aro(.94, -.0062), aro(1, -.0036), aro(1, .0036), aro(.95, .0058), aro(.89, .0060)], wz, lambda i, j: 'vidrio' if i == 3 else 'rojo', tapa1=False); M.cara(ix[-1], None, Nc, [PZ(.5 - .5 * (V(M.v[v]) - cz).dot(Wc) / (CW * .89), .5 + .5 * (V(M.v[v]) - cz).dot(Lc) / (CH * .89)) for v in ix[-1]])
M.linea = 0; lu_ = [[M.vert(cz - Nc * .0069 + Lc * (.012 + r * math.sin(rad(a))) + Wc * (x - .008 + r * math.cos(rad(a))), wz()) for r, a, x in ((.0230, 40 + 280 * k / 6, 0), (.0176, 62 + 236 * k / 6, .0102))] for k in range(7)]
for a, b in zip(lu_, lu_[1:]): M.cara([a[0], b[0], b[1], a[1]], 'marfil', -Nc)
M.caja(cz - Nc * .0074 + Lc * .0530 + Wc * .0180, Wc, Lc, -Nc, (.0115, .0165, .0016), wz, 'vidrio', bisel=.10); tachuela(M, cz - Nc * .0090 + Lc * .0590 + Wc * .0180, Wc, Lc, -Nc, .0052, wz, 'marfil', n=5, alto=.0006)
# lo que flota, de frente
LUG = {}
def suelto(b, p, pieza, li): LUG[b] = V(p); K.HU[b] = (tuple(p), tuple(V(p) + V((0, 0, .05))), 'raiz'); K.OBJ.append(b); M.pieza = pieza; M.linea = li; return V(p), uno(b)
CZ_ = [(0, -1), (.50, -.46), (.96, .06), (1, .50), (.70, .86), (.28, .84), (0, .50)]; CZ_ += [(-x, y) for x, y in CZ_[-2:0:-1]]
for k in (1, 2):
    c, w = suelto('corazon%d' % k, (-.52, -.30, 1.02 + .16 * k), 'corazones', .45); ix = [M.vert(c + V((x * .047, 0, y * .047)), w()) for x, y in CZ_]
    for s_ in (-1, 1): m = M.vert(c + V((0, .015 * s_, .004)), w()); [M.cara([ix[j], ix[(j + 1) % 12], m], 'amor', V((0, s_, 0))) for j in range(12)]
c, w = suelto('duda', (-.52, -.30, 1.52), 'duda', .75); M.manguera([c + V((x * .088, 0, y * .088)) for x, y in ((-.50, .50), (-.38, .84), (0, 1.0), (.40, .84), (.48, .48), (.24, .16), (.02, -.06), (0, -.34))], [(.0165, .0130)] * 8, w, 'marfil', seg=5, eje=(0, 1, 0)); M.esfera(c + V((0, 0, -.064)), (.0185, .0150, .0185), w, 'marfil', seg=6, ani=4)
for k in (1, 2, 3): c, w = suelto('astro%d' % k, (-.52, -.30, .62 + .13 * k), 'estrellas', .4); estrella(M, c, *E3, 5, .056, .0250, .014, w, 'amarillo', fondo=True)
c, w = suelto('pum', (-.70, -.30, 1.10), 'golpe', .4); estrella(M, c, *E3, 8, .125, .052, .012, w, 'foco', largos=[1, .72], fondo=True)
# farol: base ancha, poste con franjas de cuidado a la altura de la frente y una linterna que se queda temblando
C0, wp_ = suelto('poste', (.66, -.45, 0), 'poste', .8); an_ = lambda z, r, n=8: [C0 + V((r * math.sin(TAU * (j + .5) / n), -r * math.cos(TAU * (j + .5) / n), z)) / EP for j in range(n)]
M.tubo([an_(*q) for q in ((0, .088), (.045, .088), (.062, .064), (.150, .060), (.178, .046), (.80, .0415), (1.438, .0395), (1.442, .0430), (1.742, .0428), (1.746, .0385), (1.935, .0365))], wp_, lambda i, j: None if i == 7 else 'fierro', uvc=lambda i, j: [BZ(j / 4 % 1, 0), BZ(j / 4 % 1 + .25, 0), BZ(j / 4 % 1 + .25, 1), BZ(j / 4 % 1, 1)] if i == 7 else None)
K.HU['farola'] = (tuple(C0 + V((0, 0, 1.93)) / EP), tuple(C0 + V((0, 0, 2.20)) / EP), 'poste'); wf_ = uno('farola'); M.pieza = 'farola'; M.tubo([an_(z, r, 6) for z, r in ((1.925, .030), (1.940, .056), (1.962, .056), (1.966, .046), (2.120, .070), (2.124, .092), (2.146, .092), (2.205, .034), (2.225, .014))], wf_, lambda i, j: 'foco' if i == 3 else 'fierro'); M.linea = .3
for j in range(6): a, b = (an_(z, r, 6)[j] for z, r in ((1.962, .0475), (2.126, .0715))); M.manguera([a, b], [.0050, .0050], wf_, 'fierro', seg=3, tapa0=False, tapa1=False)

# ---- movimientos
TELA = [dict(h=['mechon_c'], k=210, c=15, g=0, aire=.35, r=.004, no=BRAZOS), dict(h=['mechon_a'], k=170, c=13, g=0, aire=.45, r=.010, no=BRAZOS)] + [dict(h=['mechon_l' + q], k=190, c=14, g=0, aire=.45, r=.006, no=BRAZOS) for q in LR] + [dict(h=['tira1', 'tira2', 'tira3'], k=(190, 150, 120), c=(20, 17, 14), g=.9, aire=(.9, 1.1, 1.3), r=.012, no=BRAZOS), dict(h=['jalador'], k=130, c=7, g=1, aire=.3, r=.004, no=BRAZOS), dict(h=['cola%d' % (k + 1) for k in range(nh)], k=(150, 120, 95, 75, 60, 52), c=(11, 9.5, 8.2, 7, 6, 5.4), g=.0, aire=(.4, .5, .6, .8, 1.0, 1.1), r=.030, no=BRAZOS, pide=True)]
# por donde camina: da la vuelta poco a poco, choca, se hace para atras y vuelve a su lugar. t va en segundos
sv = lambda a, b, t: float(suave(a, b, t)); pul = lambda a, b, c, d, t: sv(a, b, t) * sv(d, c, t); lleva = lambda a, x, l: V((x * math.sin(rad(a)) + l * math.cos(rad(a)), l * math.sin(rad(a)) - x * math.cos(rad(a)), 0))      # x: hacia delante; l: hacia su izquierda
def rumbo(t): return (PSI * sv(2.85, 4.0, t) - 8 * sv(TH + .07, TH + .50, t)) * sv(9.50, 8.50, t)
NC, VA = 1000, .195; CM = [V((0, 0, 0))]
for k in range(NC): m = (k + .5) / NC * TP; CM.append(CM[-1] + lleva(rumbo(m), VA * sv(2.85, 3.20, m) * (m < TH) * TP / NC, 0))
def lugar(t): x = min(t, TH) / TP * NC; i = min(int(x), NC - 1); p = CM[i].lerp(CM[i + 1], x - i); return (p + lleva(rumbo(TH), -.145 * sv(TH + .07, TH + .55, t), 0)).lerp(V((0, 0, 0)), sv(8.50, 9.45, t))
def huella(t, l, x=0.0, ancho=.078, g=-8): p = lugar(t) + lleva(rumbo(t), x - K.TOB.y, l * ancho); return p.x, p.y, rumbo(t) + g * l
PASOS = {'.L': [(2.90, 3.25, huella(3.55, 1)), (3.84, 4.20, huella(4.50, 1)), (4.80, 5.14, huella(TH, 1)), (5.50, 5.74, huella(6.5, 1, .02, .112, 6)), (8.95, 9.27, (K.TOB.x, K.TOB.y, 0))],
         '.R': [(3.36, 3.72, huella(4.02, -1)), (4.32, 4.68, huella(5.0, -1)), (5.28, 5.50, huella(6.5, -1, -.05, .115, 6)), (8.55, 8.87, huella(9.1, -1, 0, .10, 0)), (9.34, 9.62, (-K.TOB.x, K.TOB.y, 0))]}
def pisa(q, t):      # cada pie se queda clavado hasta que le toca dar el paso
    a = ((1 if q == '.L' else -1) * K.TOB.x, K.TOB.y, 0)
    for t0, t1, b in PASOS[q]:
        if t < t1:
            if t <= t0: break
            u = (t - t0) / (t1 - t0); s = sv(0, 1, u); return (a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, K.TOB.z + (.024 + .10 * math.hypot(b[0] - a[0], b[1] - a[1])) * math.sin(math.pi * u), a[2] + (b[2] - a[2]) * s, 5 * math.sin(TAU * u), 0)
        a = b
    return a[0], a[1], K.TOB.z, a[2], 0, 0
# posturas, como si estuviera de pie en el centro y mirando al frente
def cel(c, nor, sube, f=(26, 34, 8), codo=(-.60, .42, -.68), **k):      # lleva la mano hasta que el celular quede en c, con la pantalla hacia nor y lo de arriba hacia sube
    N = V(nor).normalized(); L = V(sube); L = (L - N * L.dot(N)).normalized(); return K.sostiene({**F0, 'c.R': codo, 'f.R': f, **k}, '.R', c, L * math.cos(AL) - N.cross(L) * math.sin(AL), N, AG)
def cola_a(dirs):      # giros para que cada tramo de la cola mire hacia alli
    W = Pose(K.HU); r = {}
    for k, d in enumerate(dirs): b = 'cola%d' % (k + 1); h, t, pa = K.HU[b]; W.q[b] = (V(t) - V(h)).rotation_difference(W.giro(pa).inverted() @ V(d)); r[b] = tuple(math.degrees(x) for x in W.q[b].to_euler('XYZ'))
    return r
TIESA = cola_a([(0, .92, -.10), (0, .86, .45), (0, .62, .80), (0, .45, .90), (0, .40, .92), (0, .35, .94)]); CAIDA = cola_a([(0, .50, -.86), (.02, .55, -.84), (.06, .72, -.66), (.12, .90, -.38), (.18, .97, -.10), (.22, .95, .25)])
AT = {**F0, 'cab': (-15, 8, 3), 'pecR': (-1, 0, -7), 'h.R': (0, -4, -8), 'm.R': (-.062, .112, -.392), 'c.R': (-.72, .66, .15), 'd.R': (.24, .06, -.97), 'o.R': (-.95, .22, -.20), 'f.R': (30, 34, 8)}; SA = cel((-.232, -.165, 1.065), (.70, .20, .62), (-.10, -.85, .35), cab=(-10, 15, 1), pecR=(1, 0, -4))
LE = cel((-.066, -.330, 1.245), (.16, .84, .52), (0, -.52, .85), cab=(-5, 11, -2), pecR=(2, 0, -2)); RA = cel((-.062, -.292, 1.280), (.18, .84, .50), (0, -.50, .86), cab=(-6, 5, 12), pecR=(3, 0, -2)); LC = cel((-.108, -.318, 1.215), (.24, .66, .72), (.05, -.72, .69), cab=(-11, 20, 2), pecR=(4, 0, -2))
BO = cel((-.135, -.305, 1.150), (.10, .10, 1), (0, -1, .10), (4, 8, -6), cab=(-17, -15, -7), cad=(0, .012, -.030), torR=(-5, 0, -2), pecR=(-9, 0, -7), mas=TIESA, **{'m.L': (.250, -.150, -.200), 'c.L': (.72, .55, -.42), 'd.L': (.45, -.72, .42), 'o.L': (.20, .50, .84), 'f.L': (0, 6, -8)})
B2 = cel((-.145, -.285, 1.095), (0, .15, 1), (0, -1, .15), (32, 38, 12), cab=(-6, 6, -5), cad=(0, .006, -.034), pecR=(3, 0, -3), mas=TIESA, **{k: BO[k] for k in ('m.L', 'c.L', 'd.L', 'o.L', 'f.L')}); MA = cel((-.150, -.262, 1.060), (.05, .30, .95), (0, -1, .20), cab=(-2, 4, 0), cad=(0, 0, -.016), pecR=(1, 0, 0), mas=CAIDA)
MB = cel((-.165, -.235, 1.030), (.10, .25, .95), (0, -1, .20), cab=(5, 12, 2), pecR=(0, 0, 2)); MI = {**MB, 'cab': (5, -19, 4), 'pecR': (-4, 0, 3)}; LD = {**MB, 'cab': (-36, 3, -2), 'pecR': (-1, 0, -5)}; LI = {**MB, 'cab': (32, 3, 2), 'pecR': (-1, 0, 5)}
LOC = guion([(t / TP, e, m) for t, e, m in ((0, F0, ''), (.42, AT, 'suave'), (.62, AT, 'igual'), (.86, SA, 'golpe'), (1.22, LE, 'frena'), (2.45, LE, 'igual'), (2.90, RA, 'suave'), (3.50, RA, 'igual'), (4.10, LC, 'suave'), (TH + .05, LC, 'igual'), (TH + .18, BO, 'frena'), (TH + .50, B2, 'suave'), (6.00, MA, 'suave'), (7.05, MA, 'igual'), (7.25, MB, 'suave'), (7.72, MI, 'suave'), (7.98, MI, 'igual'), (8.20, LD, 'suave'), (8.40, LD, 'igual'), (8.66, LI, 'suave'), (8.82, LI, 'igual'), (9.12, AT, 'suave'), (9.34, AT, 'igual'), (TP, F0, 'suave'))])
desliza = lambda t: sum(math.sin(math.pi * (t - a) / .26) for a in (1.50, 1.92, 2.32, 3.62, 4.26, 4.86) if a < t < a + .26)      # el pulgar sube por la pantalla
def poste_(t):
    e = dict(LOC(t / TP)); a, B = rumbo(t), lugar(t); w = pul(2.95, 3.25, TH - .08, TH, t); u = math.pi * (t - 3.075) / .474; c, s = math.cos(u) * w, math.sin(u) * w; n = pul(5.60, 6.00, 6.90, 7.30, t); h = TAU * (t - 5.60) / 1.15; cm, sm = math.cos(h) * n, math.sin(h) * n; d = desliza(t)
    mas_ = lambda k, v: tuple(x + y for x, y in zip(e.get(k, (0, 0, 0)), v)); e.update({'cad': mas_('cad', (-.015 * c + .012 * sm, .008 * cm, .005 * math.cos(2 * u) * w)), 'cadR': mas_('cadR', (0, 2 * c, 3.5 * s)), 'pecR': mas_('pecR', (2 * cm, 3 * sm - 2.2 * c, -4.5 * s)), 'cab': mas_('cab', (6 * sm + s, 5 * cm - .8 * d, 5 * sm + 1.2 * c)), 'm.L': mas_('m.L', (0, .045 * s, 0)), 'f.R': mas_('f.R', (0, 0, 16 * d))})
    e['mas'] = {**e.get('mas', {}), **{b: tuple(x + y for x, y in zip(e.get('mas', {}).get(b, (0, 0, 0)), (0, 0, 5 * math.sin(TAU * (t / 3.3 - .11 * k)) * pul(0, .5, TP - .5, TP, t) + 6 * w * math.sin(u - .5 * k)))) for k in range(nh) for b in ('cola%d' % (k + 1),)}}
    kf = pul(TH + .20, TH + .58, 7.95, 8.40, t)      # la mano a la frente, y se soba
    if kf > 0:
        W = arma(K.HU, e, None); R = W.giro('cabeza'); r = math.sin(TAU * (t - 5.80) / .60) * pul(5.80, 6.05, 7.15, 7.50, t); g = K.sostiene({**e, 'c.L': (.74, -.22, -.64)}, '.L', W.punto('cabeza', V((.046, -.1475, 1.628))) + R @ V((.012 * r, 0, .008 * r)), R @ V((.60, 0, .80)), R @ V((0, 1, 0)), (.058, -.0215, .004)); e = {**e, **{k: v for k, v in mezcla(e, {**g, 'f.L': (10, 14, -4)}, kf).items() if k[-2:] == '.L'}}
    c, s = math.cos(rad(a)), math.sin(rad(a)); gi = lambda v: (v[0] * c - v[1] * s, v[0] * s + v[1] * c, *v[2:]); o = K.HU['cadera'][0]; x, y = gi((o[0] + e['cad'][0], o[1] + e['cad'][1])); e.update({'cad': (x + B.x - o[0], y + B.y - o[1], e['cad'][2]), 'cadR': (*e['cadR'][:2], e['cadR'][2] + a), 'cab': (e['cab'][0] + a, *e['cab'][1:])})
    for q in LR: e.update({k + q: gi(e[k + q]) for k in 'mcdok'}); e['p' + q] = pisa(q, t)
    return e
# el farol queda justo donde la frente lo toca al dar el ultimo paso
WH = arma(K.HU, poste_(TH), None); DH, NH_ = lleva(rumbo(TH), 1, 0), lleva(rumbo(TH), 0, 1); LP = lugar(TH).dot(NH_) + .052; RP = .0430; toca_ = max(((q.dot(DH) + math.sqrt(RP * RP - (q.dot(NH_) - LP) ** 2), q.z) for p, w in zip(M.v, M.w) if w.get('cabeza', 0) > .5 for q in (WH.punto('cabeza', p),) if abs(q.dot(NH_) - LP) < RP)); PO = DH * toca_[0] + NH_ * LP; CHO = PO - DH * RP + V((0, 0, toca_[1])); print('farol en', tuple(round(x, 3) for x in PO), 'lo toca a', round(toca_[1], 3))
PALMA = tuple(V(K.HU['mano.R'][0]).lerp(V(K.HU['mano.R'][1]), .5) - cz)      # donde va el celular cuando no sale: dentro de la mano
def cara_poste(Q, p):
    t = p * TP; W = arma(K.HU, poste_(t), None); k = lambda a, b, c, d: pul(a, b, c, d, t); bota = lambda a, b, t: (lambda u: 1 + 2.9 * (u - 1) ** 3 + 1.9 * (u - 1) ** 2)(min(1, max(0, (t - a) / (b - a)))); x = t - TH
    # cara
    lee = k(.95, 1.2, TH, TH + .02); du = k(2.50, 2.72, 3.40, 3.90); sig = k(3.3, 3.8, TH, TH + .02); ay = k(TH, TH + .035, 5.95, 6.25); bobo = k(6.0, 6.25, 6.95, 7.20); ve = k(7.22, 7.40, 7.86, 8.0); se = k(7.90, 8.05, 8.95, 9.4); g = max(guino(t, c, .16) for c in (.82, 2.06, 7.12, 7.40, 8.43, 9.15)); r = TAU * 1.25 * (t - 6)
    K.FAZ.gesto(Q, parp=(max(.05 + .33 * lee - .30 * du + .44 * bobo - .04 * ve + .22 * se, .98 * ay, g), max(.05 + .34 * lee - .02 * du + .22 * bobo - .04 * ve + .22 * se, .98 * ay, g)), parp2=.03 + .15 * ay + .04 * lee + .05 * se,
        mira=((.30 * math.sin(TAU * t / .84) * (1 - du) - .1) * lee + .85 * bobo * math.cos(r) + .1 * ve - k(7.97, 8.03, 8.36, 8.44) + k(8.44, 8.52, 8.78, 8.92), -1.55 * lee + .75 * bobo * math.sin(r) + ve * (-.6 + 1.45 * sv(7.36, 7.70, t))),
        ceja=((3.0 * du + 1.4 * sig - 1.5 * ay + .8 * bobo + 2.4 * ve - .7 * se, -2 * du + 7 * ay - 7 * bobo - 2 * ve + 2 * se), (-.8 * du - 1.5 * ay + .3 * bobo + 2.4 * ve - .7 * se, 3 * du + 7 * ay - 7 * bobo - 2 * ve + 2 * se)), boca='abierta' if .02 < x < .62 else None, quijada=5 * k(TH, TH + .06, TH + .45, TH + .62))
    al = 1.25 * (sv(TH, TH + .06, t) * sv(TH + .55, TH + .20, t)); ca = k(TH + .30, TH + .70, 7.1, 7.6); Q.gira('oreja.L', ('Z', 12 * ca - 8 * du - 6 * lee), ('Y', -26 * al + 24 * ca - 7 * ve + 5 * math.sin(TAU * t / 1.7) * lee)); Q.gira('oreja.R', ('Z', -12 * ca + 12 * du), ('Y', 26 * al - 21 * ca + 7 * ve + 9 * du))
    # celular: aparece en la bolsa de atras, brinca con el golpe y vuelve a caer en la mano
    ce = k(.50, .62, 9.18, 9.30); Q.es['celular'] = ce if ce > .07 else .001; mano = lambda W_: W_.punto('mano.R', cz); u = (x - .03) / .48
    if 0 < u < 1: p0, p1 = (mano(arma(K.HU, poste_(TH + .03 + .48 * i), None)) for i in (0, 1)); Q.mv['celular'] = tuple(W.giro('mano.R').inverted() @ (p0.lerp(p1, u) + V((0, 0, .88 * u * (1 - u))) - mano(W))); Q.gira('celular', (Wc, -360 * u))
    if ce <= .07: Q.mv['celular'] = PALMA
    # lo que flota
    def pon(b, donde, tam): Q.mv[b] = tuple((donde if max(tam(t + d) for d in (-1 / 30, 0, 1 / 30)) > .07 else W.punto('pecho', V((0, .01, 1.15)))) - LUG[b]); Q.es[b] = tam(t) if tam(t) > .07 else .001      # sin tamano se guarda en el cuerpo, un cuadro despues
    for i, sale in ((1, (1.52, 2.42)), (2, (1.96,))):
        a = max([s for s in sale if s - .1 < t] or [sale[0]]); u_ = lambda t: min(1, max(0, (t - a) / .92)); u = u_(t); pon('corazon%d' % i, mano(arma(K.HU, poste_(a), None)) + V((.030 * math.sin(TAU * u * .9 + 2 * i) + .035 * (2 * i - 3) * u, -.030, .040 + .33 * u ** .8)), lambda t: min(1.12, u_(t) / .14) * float(suave(1, .74, u_(t)))); Q.gira('corazon%d' % i, ('Y', 14 * math.sin(TAU * u + i)))
    co = W.punto('cabeza', V((0, .020, 1.742))); pon('duda', co + V((-.150, .010, .150 + .010 * math.sin(TAU * t * .9))), lambda t: bota(2.68, 2.98, t) * sv(TH + .09, TH, t)); Q.gira('duda', ('Y', 9 * math.sin(TAU * t * .55)))
    for i in range(3): a = TAU * (t / 1.05 + i / 3); f = lambda t: bota(TH + .24 + .07 * i, TH + .50 + .07 * i, t) * sv(7.35, 7.05, t); j = min(1, 1.6 * max(0, f(t))); pon('astro%d' % (i + 1), co + V((.178 * math.cos(a), .150 * math.sin(a), .140 + .022 * math.sin(a + 1))) * j - V((0, 0, .10)), f); Q.gira('astro%d' % (i + 1), ('Y', 150 * t + 40 * i))
    pon('pum', CHO + V((-.020, -.100, .020)), lambda t: 1.35 * math.sin(math.pi * min(1, max(0, (t - TH + .01) / .19)))); Q.gira('pum', ('Y', 90 * x))
    # farol: brota del piso, se queda temblando y se va
    v = lambda t: min(1, max(0, (t - 8.72) / .26)); pon('poste', PO, lambda t: EP * bota(3.25, 3.62, t) * (1 + 1.9 * v(t) ** 2 - 2.9 * v(t) ** 3)); eje = V((-DH.y, DH.x, 0))
    if x > 0: Q.gira('poste', (eje, 3.2 * math.exp(-2.8 * x) * math.sin(TAU * 4.6 * x))); Q.gira('farola', (eje, 11 * math.exp(-1.9 * x) * math.sin(TAU * 3.4 * x - .5)))
DEN = [(i / 600, poste_(i / 600 * TP), 'igual') for i in range(1, 600)]; TK = [t / TP for t in (*np.arange(0, 2.89, .085), *np.arange(2.90, 5.09, .055), *np.arange(5.10, 6.05, 1 / 30), *np.arange(6.08, 9.97, .08), TP)]
def gesto(Q, p, clip):
    if clip != 'gesto_poste': Q.mv.update({b: tuple(V((0, .02, 1.05)) - o) for b, o in LUG.items()}); Q.mv['celular'] = PALMA
    f = lambda c: float(suave(c - .02, c, p) * suave(c + .05, c + .02, p)); r = 2 if clip == 'reposo' else 1
    if clip in ('pose', 'reposo'):
        for k, (e, g) in enumerate((('Z', 5), ('Z', 6), ('Z', 6), ('X', 6), ('X', 8), ('X', 10))): Q.gira('cola%d' % (k + 1), (e, g * S_(r * p - .11 * k)))
        Q.gira('oreja.L', ('Z', -9 * f(.30)), ('Y', 5 * f(.33))); Q.gira('oreja.R', ('Z', 9 * f(.72)), ('Y', -5 * f(.75)))
K.anima(F0, TELA, [('cadera', (0, .008, .900), (0, .008, .800), .125, .140), ('pecho', (0, .005, 1.10), (0, .010, 1.28), .130, .130)], cara=dict(parp=(.05, .05), parp2=.03, ceja=((0, 0), (0, 0))), toca={'cab': (4, 5, 5), 'pecR': (-4, 0, 0), 'm.R': (.108, -.195, .092), 'c.R': (-.70, -.10, -.70), 'd.R': (.80, -.10, .58), 'o.R': (-.10, -.98, -.10), 'f.R': (16, 26, 10), 'cierra': True}, golpe='puno', piernas=(.100, .082), gesto=gesto, propio=('gesto_poste', TP, DEN, cara_poste)); q_ = P.clips['gesto_poste']; P.clips['gesto_poste'] = (*q_[:2], TK, *q_[3:])      # mas claves donde camina y donde choca
P.alza = 18; P.escala = 1.0065; K.guarda()      # 1.75 m justos hasta lo mas alto del pelo

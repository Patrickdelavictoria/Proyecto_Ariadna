# Cara por planos: la misma malla de facetas para todos (frente, puente y costados de la nariz, pomulo, quijada y menton).
# Cada personaje da sus medidas y su pintura. Ojos, iris, parpados, pestanas y cejas son piezas con hueso: la cara mira, parpadea y hace gestos.
from malla import *


class Plana(Zona):
    """Trozo de la imagen pintado de frente: cada pixel es un punto (x, z). caja = x0, z0, x1, z1 en metros."""
    def __init__(s, T, r, caja, rampa, nombre): s.T, s.r, s.caja, s.rampa, s.nombre = T, r, caja, rampa, nombre

    def uv(s, p, *_):
        (x0, y0, x1, y1), (a, b, c, d), q = s.r, s.caja, s.PAD; f = lambda v: min(max(v, 0), 1); return (x0 + q + (x1 - x0 - 2 * q) * f((p[0] - a) / (c - a)), y0 + q + (y1 - y0 - 2 * q) * f((p[2] - b) / (d - b)))

    def puntos(s):
        (x0, y0, x1, y1), (a, b, c, d), q = s.r, s.caja, s.PAD; w, h = x1 - x0, y1 - y0; s.sl = (slice(y0, y1), slice(x0, x1)); u = (np.arange(w) + .5 - q) / (w - 2 * q); v = (np.arange(h) + .5 - q) / (h - 2 * q)
        return np.broadcast_to((a + (c - a) * u)[None, :], (h, w)).copy(), np.broadcast_to((b + (d - b) * v)[:, None], (h, w)).copy()


def escalera(claves, n=16):
    """Sombras de piel: muchos pasos pequenos entre los tonos clave (luz de 0 a 1, color). Cada faceta sale de un solo tono y al girar cambia sin saltos."""
    x = [c[0] for c in claves]; T = np.array([lin(c[1]) for c in claves]); h = lambda v: '#' + ''.join('%02x' % int(round(255 * float(12.92 * q if q <= .0031308 else 1.055 * q ** (1 / 2.4) - .055))) for q in v)
    return [h([np.interp((k + .5) / n, x, T[:, c]) for c in range(3)]) for k in range(n)], [k / n for k in range(n)]


# ---------------------------------------------------------------- la malla
# Nombres de los puntos de media cara; con "-" delante, los del otro lado. Un cuadro se parte por su primer y tercer punto.
MEDIO = {'f0', 'f1', 'sn', 'mo', 'ml', 'v0'}      # los que caen en el centro
FACETAS = '''
f0 h1 i1 f1 | h1 h2 i2 i1 | h2 h3 i3 i2 | f1 i1 b1 | f1 b1 b0 | i1 b2 b1 | i1 i2 b3 b2 | i2 b4 b3 | i2 i3 s1 b4
b0 n1 n0 | b0 b1 e0 | b0 e0 n1 | b1 u1 e0 | b1 b2 u2 u1 | b2 b3 u3 u2 | b3 b4 u4 u3 | b4 s1 e5 | b4 e5 u4 | s1 k3 e5
e0 u1 l1 | u1 u2 l2 l1 | u2 u3 l3 l2 | u3 u4 l4 l3 | u4 e5 l4 | e0 m1 o1 | m1 m2 o2 o1 | m2 m3 o3 o2 | m3 m4 o4 o3 | m4 e5 o4
n1 e0 k0 | e0 o1 k0 | o1 k1 k0 | o1 o2 k1 | o2 o3 k1 | o3 k2 k1 | o3 o4 k2 | o4 e5 k3 | o4 k3 k2
n0 n1 w0 | n0 w0 t0 | t0 w0 sn | n1 k0 w0 | w0 k0 nl | k0 k1 nl | sn w0 mc | sn mc mo | w0 nl mc
mo mc ll | ll mc ml | mc c0 ml | mc q3 c0 | mc nl q3 | nl q2 q3 | nl k1 q2 | k1 k2 q2 | k2 q1 q2 | k2 k3 q1
k3 g q1 | q1 g j1 | q1 j1 j2 q2 | q2 j2 j3 q3 | q3 j3 c1 c0 | c1 j3 v0 | j3 v1 v0 | j3 j2 v1 | j2 j1 v1 | j1 v2 v1 | j1 g v2
h3 z0 z1 i3 | i3 z1 s1 | s1 z1 z2 | s1 z2 k3 | k3 z2 g | z0 y0 y1 z1 | z1 y1 y2 z2 | z2 y2 g
'''
CENTRO = 'f1 b0 -b0 | b0 -b0 -n0 n0 | n0 -n0 -t0 t0 | t0 -t0 sn | mo ll -ll | ll ml -ll | ml c0 -c0 | c0 -c0 -c1 c1 | c1 -c1 v0'
QUIJADA = {'c0': 1, 'c1': 1, 'ml': 1, 'll': 1, 'j3': .85, 'q3': .75, 'v0': .75, 'mc': .35, 'j2': .50, 'q2': .30, 'v1': .30, 'j1': .15}      # cuanto baja cada punto al abrir la boca
OJO = ('e0', 'e5') + tuple(a + str(i) for a in 'ulmo' for i in (1, 2, 3, 4))
SALE = .036      # lo que esperan escondidas, dentro de la cabeza, las bocas de recambio


# Lo que debe verse como un solo plano, aunque sean varias facetas: la mejilla de frente, el costado, el bisel de la quijada y la frente.
PLANOS = ('n1 e0 k0 | e0 o1 k0 | o1 k1 k0 | o1 o2 k1 | o2 o3 k1 | o3 k2 k1 | w0 k0 nl | k0 k1 nl | w0 nl mc | mc nl q3 | nl q2 q3 | nl k1 q2 | k1 k2 q2 | mc q3 c0',
          'k2 q1 q2 | k2 k3 q1 | o3 o4 k2 | o4 k3 k2 | o4 e5 k3 | k3 g q1', 'q1 j1 j2 q2 | q2 j2 j3 q3 | q3 j3 c1 c0 | q1 g j1', 'f1 i1 b1 | i1 b2 b1 | i1 i2 b3 b2 | i2 b4 b3 | i2 i3 s1 b4 | h1 h2 i2 i1 | h2 h3 i3 i2')
SUELTOS = {'k0': .012, 'k1': .012, 'k2': .008, 'k3': .008, 'nl': .015, 'q1': .008, 'q2': .010, 'q3': .010, 'mc': .004, 'i1': .010, 'i2': .010, 'i3': .010, 'j1': .006, 'j2': .006, 'j3': .004}      # cuanto se deja mover cada punto


def alisa(med, planos=PLANOS, sueltos=SUELTOS, fijo=.0008):
    """Mueve hacia delante o atras los puntos sueltos para que cada plano quede parejo, sin tocar el dibujo de frente ni los filos entre planos."""
    N = [n for n in med]; ix = {n: i for i, n in enumerate(N)}; A, B = [], []; f0 = np.array([med[n][2] for n in N])
    for g in planos:
        lados = {}
        for t in [c.split() for c in g.split('|')]:
            for q in ([t] if len(t) == 3 else [[t[0], t[1], t[2]], [t[0], t[2], t[3]]]):
                for k in range(3): lados.setdefault(frozenset((q[k], q[(k + 1) % 3])), []).append((q[k], q[(k + 1) % 3], q[(k + 2) % 3]))
        for l in lados.values():
            if len(l) != 2: continue
            (a, b, c), (_, _, d) = l; P = [np.array(med[n][:2]) for n in (a, b, c, d)]; M = np.array([[*P[0], 1], [*P[1], 1], [*P[2], 1]]).T
            if abs(np.linalg.det(M)) < 1e-9: continue
            w = np.linalg.solve(M, np.array([*P[3], 1])); e = P[1] - P[0]; h = abs(e[0] * (P[3] - P[0])[1] - e[1] * (P[3] - P[0])[0]) / np.hypot(*e); r = np.zeros(len(N)); r[ix[d]] += 1 / h
            for n, x in zip((a, b, c), w): r[ix[n]] -= x / h
            A.append(r); B.append(0)
    for n in N: r = np.zeros(len(N)); s = sueltos.get(n, fijo); r[ix[n]] = 1 / s; A.append(r); B.append(med[n][2] / s)
    f = np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]; return {n: (*med[n][:2], float(f[ix[n]])) for n in N}


class Cara:
    def __init__(s, P, med, zona, caja, rampa, linea=.55, nariz=.34, bisagra=None, bajo=None):
        """med: punto -> (x, z, frente) en metros. zona: lugar de la pintura de la cara. caja: lo que abarca de frente. bisagra: (z, frente) donde gira la quijada. bajo: color de lo que queda debajo de la quijada."""
        s.P, s.M = P, P.M; M = s.M; med = alisa(med); P.limpias |= {'cara', 'ojos', 'iris', 'pestanas', 'cejas'}; s.med = med; s.bajo = bajo; s.HU = {}; s.p = {}; s.ab = {}
        for n, (x, z, f) in med.items():
            s.p[n] = V((0 if n in MEDIO else x, -f, z))
            if n not in MEDIO: s.p['-' + n] = V((-x, -f, z))
        s.zm = (s.p['f1'].z + s.p['c1'].z) / 2; s.Z = Plana(P.T, zona, caja, rampa, 'cara'); P.zonas.append(s.Z)
        # cuanto cierra cada punto del parpado: el filo de arriba cae justo sobre el de abajo
        d = [s.p['l%d' % i].z - s.p['m%d' % i].z for i in (1, 2, 3, 4)]; s.D = max(d); s.w = {i + 1: v / s.D for i, v in enumerate(d)}
        ant = M.pieza, M.liso, M.linea; M.pieza, M.liso = 'cara', False; s.ix = {}
        for n, p in s.p.items():
            b = n.lstrip('-'); M.linea = 0 if b in OJO or b in ('n1', 'k0', 'b1') else nariz * .6 if b == 'b0' else nariz if b in ('n0', 't0', 'w0', 'sn', 'mo', 'll') else linea; s.ix[n] = M.vert(p, s.peso(n))
        s.tri = []
        for t in [c.split() for c in CENTRO.split('|')]: s.faceta(t)
        for t in [c.split() for c in FACETAS.replace('\n', '|').split('|') if c.strip()]: s.faceta(t); s.faceta([n if n in MEDIO else '-' + n for n in t])
        zb, fb = bisagra or (s.p['g'].z + .020, -s.p['g'].y); s.HU['mandibula'] = ((0, -fb, zb), (0, s.p['c1'].y, s.p['c1'].z), 'cabeza'); M.pieza, M.liso, M.linea = ant

    def peso(s, n):
        b = n.lstrip('-'); q = '.R' if n[0] == '-' else '.L'
        if b[0] in 'lm' and b[1:].isdigit(): h = ('parpado' if b[0] == 'l' else 'parpado2') + q; return mez(('cabeza', 1 - s.w[int(b[1])]), (h, s.w[int(b[1])]))
        k = QUIJADA.get(b, 0); return mez(('cabeza', 1 - k), ('mandibula', k))

    def faceta(s, t):
        p = [s.p[n] for n in t]; c = sum(p, V((0, 0, 0))) / len(p); ha = c - V((0, 0, s.zm)); par = [t]
        if len(t) == 4:
            n1, n2 = (p[1] - p[0]).cross(p[2] - p[0]), (p[2] - p[0]).cross(p[3] - p[0])
            if min(n1.length, n2.length) < 1e-12 or n1.angle(n2) > .015: par = [[t[0], t[1], t[2]], [t[0], t[2], t[3]]]
        de = s.bajo if any(n.lstrip('-') in ('v0', 'v1', 'v2') for n in t) else None
        for q in par: s.M.cara([s.ix[n] for n in q], de, ha, None if de else [s.Z.uv(s.p[n]) for n in q]); s.tri += [q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]

    def frente(s, x, z):
        """Lo que sobresale la cara en (x, z), vista de frente. Los ojos se toman cerrados."""
        m = -1e9
        for a, b, c in s.tri:
            A, B, C = s.p[a], s.p[b], s.p[c]; d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z)
            if abs(d) < 1e-12: continue
            u = ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / d; v = ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / d; w = 1 - u - v
            if min(u, v, w) > -1e-6: m = max(m, -(u * A.y + v * B.y + w * C.y))
        if m < -1:      # hueco del ojo: entre los dos filos
            k = -1 if x < 0 else 1; L = [(s.p[n].x, -s.p[n].y) for n in ('e0', 'l1', 'l2', 'l3', 'l4', 'e5')]; m = float(np.interp(k * x, [a for a, _ in L], [b for _, b in L]))
        return m

    def filo(s, letra):
        """El borde del parpado (l: arriba, m: abajo) del lado izquierdo, de la nariz hacia fuera."""
        return [s.p['e0']] + [s.p[letra + str(i)] for i in (1, 2, 3, 4)] + [s.p['e5']]

    # ---- ojos
    def ojos(s, c, r, zona_b, zona_i, rampa='ojo', hondo=.0042, sale=.0014):
        """Globo e iris. c: centro del iris (x, z); r: medio ancho y medio alto. Deja las pinturas s.ZB (globo, lado izquierdo) y s.ZI (iris, los dos iguales)."""
        P, M = s.P, s.M; ant = M.pieza, M.liso, M.linea; M.liso = False; M.linea = 0; A, B = s.filo('l'), s.filo('m'); X = [(a.x + b.x) / 2 for a, b in zip(A, B)]; X[-1] -= .0005
        F = [-max(a.y, b.y) - hondo for a, b in zip(A, B)]; F[-1] -= .0025; abajo = [min(b.z, a.z) - .008 for a, b in zip(A, B)]; arriba = [max(a.z, b.z) + .005 for a, b in zip(A, B)]
        e = A[0]; X[:1] = [e.x - .0006, e.x + .0010]; F[:1] = [-e.y - .0004, -e.y - .0018]; abajo[:1] = [e.z - .003, min(q.z for q in B) - .001]; arriba[:1] = [e.z + .003, max(q.z for q in A) + .001]; s.gx, s.gf = X, F      # junto a la nariz el globo sube hasta el lagrimal: de perfil no queda hueco
        s.ZB = Plana(P.T, zona_b, (X[0], min(abajo), X[-1], max(arriba)), rampa, 'ojo'); s.ZI = Plana(P.T, zona_i, (-1.04, -1.04, 1.04, 1.04), rampa, 'iris'); P.zonas += [s.ZB, s.ZI]; s.ci, s.ri = c, r; g = lambda x: float(np.interp(x, X, F))
        tg = V((2 * r[0], -(g(c[0] + r[0]) - g(c[0] - r[0])), 0)).normalized(); s.tg = tg; f0 = (g(c[0] - r[0]) + g(c[0] + r[0])) / 2; f0 = max(f0, g(c[0])) + sale; N = 14
        for k, q in ((1, '.L'), (-1, '.R')):
            M.pieza = 'ojos'; ix = [[M.vert((k * x, -f, z), {'cabeza': 1.0}) for x, f, z in zip(X, F, zz)] for zz in (abajo, arriba)]; fu = V((k * .4, -1, 0))
            for j in range(len(X) - 1): e = ((0, j), (0, j + 1), (1, j + 1), (1, j)); M.cara([ix[a][b] for a, b in e], None, fu, [s.ZB.uv((X[b], 0, (abajo, arriba)[a][b])) for a, b in e])
            M.pieza = 'iris'; h = 'iris' + q; pt = lambda u, v, k=k: V((k * (c[0] + tg.x * u * r[0] / tg.x), -(f0 - tg.y * u * r[0] / tg.x), c[1] + v * r[1])); m = M.vert(pt(0, 0) + V((k * .0002, -.0006, 0)), {h: 1.0}); an = [(math.cos(TAU * (i + .5) / N), math.sin(TAU * (i + .5) / N)) for i in range(N)]; ar = [M.vert(pt(u, v), {h: 1.0}) for u, v in an]
            for i in range(N): j = (i + 1) % N; M.cara([m, ar[i], ar[j]], None, fu, [s.ZI.uv((k * u, 0, v)) for u, v in ((0, 0), an[i], an[j])])
            s.HU[h] = (tuple(pt(0, 0)), tuple(pt(0, 0) + V((k * .3, -1, 0)).normalized() * .03), 'cabeza')
            o = V((k * c[0], s.p['l2'].y, s.p['l2'].z)); s.HU['parpado' + q] = (tuple(o), tuple(o + V((k * .3, -1, .3)).normalized() * .03), 'cabeza'); o = V((k * c[0], s.p['m2'].y, s.p['m2'].z)); s.HU['parpado2' + q] = (tuple(o), tuple(o + V((k * .3, -1, -.3)).normalized() * .03), 'cabeza')
        M.pieza, M.liso, M.linea = ant

    def pestanas(s, alto, ala, color, sale=.0036, puas=(), dentro=.0):
        """Tira oscura sobre el filo de arriba. alto: grosor en cada punto (de la nariz hacia fuera, 6). ala: la punta de fuera, (dx, dz, df) desde el rabillo.
        puas: pestanas sueltas (lugar de 0 a 5, largo x, largo z, medio ancho). dentro: cuanto se adelanta hacia la nariz."""
        M = s.M; ant = M.pieza, M.liso, M.linea; M.pieza, M.liso, M.linea = 'pestanas', False, 0; L = s.filo('l'); w = [.0, *(s.w[i] for i in (1, 2, 3, 4)), .0]; n = len(L)
        for k, q in ((1, '.L'), (-1, '.R')):
            h = 'parpado' + q; an = []; W = []
            for i, p in enumerate(L):
                t = L[min(i + 1, n - 1)] - L[max(i - 1, 0)]; fu = V((-t.y, t.x, 0)); fu = V((abs(fu.x), -abs(fu.y), 0)).normalized(); g = sale * (.45 if i == 0 else 1); p = p + V((-dentro if i == 0 else 0, 0, 0)); an.append([p + fu * g + V((0, 0, -.0006)), p + fu * .0008 + V((0, 0, alto[i])), p - fu * .0030 + V((0, 0, .0004))]); W.append(w[i])
            e = L[-1]; an.append([e + V((ala[0], ala[2], ala[1]))]); W.append(0); esp = lambda p: V((k * p.x, p.y, p.z)); pe = lambda a: mez(('cabeza', 1 - a), (h, a)); ix = [[M.vert(esp(p), pe(a)) for p in r] for r, a in zip(an, W)]; ce = [sum(r, V((0, 0, 0))) / len(r) for r in an]
            for i in range(n - 1):
                for j in range(3): b = (j + 1) % 3; c = [an[i][j], an[i][b], an[i + 1][b], an[i + 1][j]]; m = sum(c, V((0, 0, 0))) / 4 - (ce[i] + ce[i + 1]) / 2; M.cara([ix[i][j], ix[i][b], ix[i + 1][b], ix[i + 1][j]], color, esp(m))
            for j in range(3): b = (j + 1) % 3; M.cara([ix[n - 1][j], ix[n - 1][b], ix[n][0]], color, esp((an[n - 1][j] + an[n - 1][b]) / 2 - ce[n - 1]))
            M.cara(ix[0], color, esp(V((-1, 0, 0))))
            for lu, dx, dz, me in puas:
                i = min(int(lu), n - 2); u = lu - i; mz = lambda j, u=u, i=i: an[i][j].lerp(an[i + 1][j], u); a = W[i] + (W[i + 1] - W[i]) * u; ej = (L[i + 1] - L[i]).normalized() * me; B = mz(1); fr = mz(0); pu = B + V((dx, abs(dx) * .35, dz)); pp = [B - ej, B + ej, fr.lerp(B, .5), pu]; jj = [M.vert(esp(x), pe(a)) for x in pp]; c = sum(pp, V((0, 0, 0))) / 4
                for x, y, z in ((0, 2, 3), (2, 1, 3), (0, 1, 3)): M.cara([jj[x], jj[y], jj[z]], color, esp((pp[x] + pp[y] + pp[z]) / 3 - c))
        M.pieza, M.liso, M.linea = ant

    def cejas(s, puntos, color, sale=.0030, linea=0, punta=None):
        """puntos: (x, z, medio alto) de la nariz hacia fuera; el ultimo es la punta. Si las dos cejas no son iguales: {1: la izquierda, -1: la derecha}."""
        M = s.M; ant = M.pieza, M.liso, M.linea; M.pieza, M.liso, M.linea = 'cejas', False, linea
        for k, q in ((1, '.L'), (-1, '.R')):
            h = {'ceja' + q: 1.0}; an = []; pt = puntos[k] if isinstance(puntos, dict) else puntos
            for x, z, a in pt[:-1]: f = s.frente(k * x, z); up = s.frente(k * x, z + a); dn = s.frente(k * x, z - a); an.append([V((k * x, -(up + .0006), z + a)), V((k * x, -(max(f, up, dn) + sale), z - a * .15)), V((k * x, -(dn + .0006), z - a))])
            x, z, _ = pt[-1]; pu = V((k * x, -(s.frente(k * x, z) + .0010), z)); fin = an + [[pu, pu, pu]]
            for _ in range(3):      # donde la frente es mas redonda que la tira, la tira se adelanta
                for i in range(len(fin) - 1):
                    for j in range(3):
                        a, b = fin[i][j], fin[i + 1][j]; falta = max(s.frente(*(lambda m: (m.x, m.z))(a.lerp(b, u))) + a.lerp(b, u).y for u in (.25, .5, .75)) + .0004
                        if falta > 0: a.y -= falta; b.y -= falta
            ix = [[M.vert(p, h) for p in r] for r in an]; ip = M.vert(pu, h); fu = V((k * .3, -1, 0))
            for i in range(len(an) - 1):
                for j, d in ((0, .6), (1, -.6)): M.cara([ix[i][j], ix[i][j + 1], ix[i + 1][j + 1], ix[i + 1][j]], color, fu + V((0, 0, d)))
            for j, d in ((0, .6), (1, -.6)): M.cara([ix[-1][j], ix[-1][j + 1], ip], color, fu + V((0, 0, d)))
            M.cara(ix[0], color, V((-k, -.2, 0))); c = an[1][1]; s.HU['ceja' + q] = (tuple(c), tuple(c + V((k * .02, -.02, 0))), 'cabeza')
        M.pieza, M.liso, M.linea = ant

    def boca(s, nombre, cont, zona, rampa='ojo', sale=.0016, medio=None, baja=0.0, lisa=False):
        """Boca de recambio: placa pintada con el contorno dado (x, z), escondida dentro de la cabeza hasta que el gesto la saca. Devuelve su pintura.
        lisa: toda la boca recibe la misma luz, mire a donde mire cada trozo; sin ella, de lado se notan sus facetas."""
        M = s.M; ant = M.pieza, M.liso, M.linea; M.pieza, M.liso, M.linea = 'boca_' + nombre, lisa, 0; h = 'boca_' + nombre; xs, zs = [c[0] for c in cont], [c[1] for c in cont]; Z = Plana(s.P.T, zona, (min(xs) - .001, min(zs) - .001, max(xs) + .001, max(zs) + .001), rampa, h); s.P.zonas.append(Z); s.P.limpias.add('boca_' + nombre)
        if lisa: s.P.redondos['boca_' + nombre] = ((0, 0, sum(zs) / len(zs)), (9, .05, 9), 1)
        pu = lambda x, z: V((x, -(max(s.frente(x, z), s.frente(x * .5, z)) + sale), z)); md = medio or [(sum(xs) / len(xs), sum(zs) / len(zs))]; n = len(cont); Q = [pu(*c) for c in (*cont, *md)]; e = V((0, SALE, 0)); fu = V((0, -1, 0)); cer = [n + min(range(len(md)), key=lambda k: abs(md[k][0] - x) + .15 * abs(md[k][1] - z)) for x, z in cont]; T = []
        for i in range(n): j = (i + 1) % n; T += [(i, j, cer[i])] + ([(j, cer[j], cer[i])] if cer[i] != cer[j] else [])
        for _ in range(8):      # la placa se empuja hasta quedar delante de los labios en todos sus puntos
            for t in T:
                for k in ((.34, .33, .33), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.1, .45, .45), (.45, .1, .45), (.45, .45, .1)):
                    p = sum((Q[i] * w for i, w in zip(t, k)), V((0, 0, 0))); falta = s.frente(p.x, p.z) + .0009 + p.y
                    if falta > 0:
                        for i, w in zip(t, k): Q[i].y -= falta * w / sum(w * w for w in k)
        ix = [M.vert(p + e, {h: 1.0}) for p in Q]
        for t in T: M.cara([ix[i] for i in t], None, fu, [Z.uv(Q[i]) for i in t])
        o = V((0, -(s.frente(0, md[0][1]) - SALE), md[0][1])); s.HU[h] = (tuple(o), tuple(o + V((0, -.03, 0))), 'cabeza'); M.pieza, M.liso, M.linea = ant; return Z

    # ---- gestos
    def gesto(s, P, parp=0, parp2=0, mira=(0, 0), ceja=(0, 0), boca=None, quijada=0):
        """Pone la cara en una postura. parp: cuanto baja el parpado de arriba (0 a 1); parp2: cuanto sube el de abajo; mira: (hacia su izquierda, arriba), de -1 a 1;
        ceja: (milimetros hacia arriba, grados: + levanta la punta de fuera); boca: nombre de la de recambio; quijada: grados. Donde caben dos valores: (izquierda, derecha).
        Con parp, mira o ceja en None esa parte no se toca (asi el juego puede poner sus propios parpadeos)."""
        par = lambda v: v if isinstance(v, (tuple, list)) else (v, v); t = s.tg; ce = ceja and (ceja if isinstance(ceja[0], (tuple, list)) else (ceja, ceja))
        for i, (k, q) in enumerate(((1, '.L'), (-1, '.R'))):
            if parp is not None: b = par(parp2)[i]; P.mv['parpado' + q] = (0, 0, -s.D * min(par(parp)[i], 1 - b)); P.mv['parpado2' + q] = (0, 0, s.D * b)
            if mira is not None: P.mv['iris' + q] = (t.x * mira[0] * .0075, k * t.y * mira[0] * .0075, mira[1] * .0050)
            if ce: P.mv['ceja' + q] = (0, -abs(ce[i][1]) * .00030 - abs(ce[i][0]) * .0002, ce[i][0] / 1000); P.gira('ceja' + q, ('Y', -k * ce[i][1]))
        if boca: P.mv['boca_' + boca] = (0, -SALE, 0)
        if quijada: P.gira('mandibula', ('X', quijada))
        return P


def guino(p, c, d=.05):
    """Un parpadeo: 1 en c, y a los lados cae en d (baja rapido y sube mas lento)."""
    x = (p - c) / d; return float(np.clip(1 - (abs(x) * 1.7 - .25 if x < 0 else x * 1.05 - .25), 0, 1))


def parpadeo(P, F):
    """Movimiento corto que solo mueve los parpados: el juego lo lanza de vez en cuando sobre los movimientos que no los tocan (caminar, correr)."""
    P.clip('parpadeo', None, .2333, 1, bucle=False, gesto=lambda Q, p: F.gesto(Q, parp=guino(p, .42, .45), mira=None, ceja=None))


def saltos(p, l, d=.012):
    """Como se mueve la mirada: se queda quieta y cambia de golpe. l: (momento, valor), el primero es el de partida; d: lo que tarda cada cambio."""
    v = l[0][1]
    for (_, a), (t, b) in zip(l, l[1:]): v += (b - a) * float(suave(t, t + d, p))
    return v


def ojeada(meta, cabeza): return max(-1.0, min(1.0, (meta - cabeza) / 14))      # los ojos van antes que la cabeza y vuelven al centro cuando ella llega (grados)


def prueba_gestos(P, F, boca, grados=6):
    """Movimiento de prueba, un segundo por gesto: normal, cerrados, risa, medio, izquierda, derecha y arriba, boca abierta con ceno, sorpresa."""
    L = [{}, dict(parp=1), dict(parp2=1, ceja=(2.5, -2)), dict(parp=.5, parp2=.25), dict(mira=(1, 0)), dict(mira=(-1, .9)), dict(boca=boca, quijada=grados, ceja=(-1.2, 5), parp2=.12), dict(ceja=(3, -5), parp=-.18)]; P.clip('prueba', None, 8.0, 1, gesto=lambda Q, p: F.gesto(Q, **L[min(int(p * 8), 7)]))


def luces(F, giro=0.0, cabeceo=0.0):
    """Para afinar: con cuanta luz (0 a 1) queda cada faceta, vista de frente. Devuelve {faceta: luz}."""
    L = V((-.36, -.58, .73)).normalized(); R = Quaternion((0, 0, 1), rad(giro)) @ Quaternion((1, 0, 0), rad(cabeceo)); out = {}
    for t in F.tri:
        a, b, c = (F.p[n] for n in t); n = (b - a).cross(c - a).normalized(); n = -n if n.dot((a + b + c) / 3 - V((0, 0, F.zm))) < 0 else n; out[' '.join(t)] = max(0, (R @ n).dot(L))
    return out


def pinta_globo(F, claro='#f8f0ea', medio='#d8c8cf', oscuro='#a8909f', carne='#c98d79', raya='#8a4f45', lagrimal='#dfa594', hondo=.0062):
    """Blanco del ojo con la sombra que echa el parpado."""
    X, Z = F.ZB.puntos(); L, m = F.filo('l'), F.filo('m'); zl = np.interp(X, [p.x for p in L], [p.z for p in L]); zm = np.interp(X, [p.x for p in m], [p.z for p in m]); C = np.ones((*X.shape, 3)) * srgb(claro)
    C = tinta(C, borde(hondo * 1.7 - (zl - Z)), medio); C = tinta(C, borde(hondo - (zl - Z)), oscuro); C = tinta(C, borde(L[0].x + .0055 - X), lagrimal, .9); C = tinta(C, borde(.0009 - np.abs(Z - zm - .0003)), raya); C = tinta(C, borde(zm - .0006 - Z), carne); F.P.pinta(F.ZB, C, vista=True)


def pinta_iris(F, tonos, aro, pupila, brillo='#fffaf0', reflejo=None, abajo=None, p=(.36, .50), destello=((-.62, .30), (-.40, .58), (-.18, .40), (-.36, .12))):
    """tonos: (altura de -1 a 1, color), de abajo hacia arriba. p: medio ancho y medio alto de la pupila."""
    U, W = F.ZI.puntos(); R = np.hypot(U, W); C = np.stack([np.interp(W, [k[0] for k in tonos], [srgb(k[1])[i] for k in tonos]) for i in range(3)], -1)
    if abajo: C = tinta(C, elipse(U, W, (0, -.60), .52, .24), abajo, .75)
    C = tinta(C, elipse(U, W, (0, .06), *p), pupila); C = tinta(C, borde(R - .84), aro); C = tinta(C, poligono(U, W, list(destello)), brillo)
    if reflejo: C = tinta(C, elipse(U, W, (.40, -.42), .10, .10), reflejo, .85)
    F.P.pinta(F.ZI, C, vista=True)


def oreja(M, c, s, h, piel, dentro, peso, abre=.55, tumba=.18):
    """Oreja de persona en facetas. c: donde nace; s: lado; h: medio alto."""
    PER = [(-.10, .35, 0), (.22, .92, .30), (.72, .98, .75), (1.02, .55, 1.0), (.90, -.10, .85), (.46, -.72, .45), (.10, -1.0, .15), (-.12, -.45, 0)]; pt = lambda u, w, o: V(c) + V((s * o * h * abre, (u * .62 + w * tumba) * h, w * h)); fu = V((s, -.35, 0)); L = []
    for k, dx in ((1, 0), (.62, -.10)): L.append([M.vert(pt(.40 + (u - .40) * k, .0 + w * k, o * k + (1 - k) * .45 + dx), peso(c)) for u, w, o in PER])
    n = len(PER); m = M.vert(pt(.36, .0, .10), peso(c)); at = [M.vert(pt(u, w, max(0, o - .28)), peso(c)) for u, w, o in PER[1:6]]
    for i in range(n): j = (i + 1) % n; M.cara([L[0][i], L[0][j], L[1][j], L[1][i]], piel, fu); M.cara([L[1][i], L[1][j], m], dentro, fu)
    for i in range(4): M.cara([L[0][1 + i], L[0][2 + i], at[i + 1], at[i]], piel, V((s * .3, 1, 0)))
    return pt

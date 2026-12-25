# Cara anime: una malla profesional y libre (cabeza de muestra de VRoid Studio, licencia CC0, en base/) estirada a las medidas de cada personaje.
# La piel es lisa y va pintada; ojos, iris, parpados, pestanas y cejas son piezas con hueso: la cara mira, parpadea y hace gestos.
import json, os
from cara import *

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'base')


def linea(ctrl, m):
    """m puntos a distancias iguales sobre una curva suave que pasa por los puntos dados (x, z, frente)."""
    return [tuple(p) for p in reparte(curva(ctrl, 12 * len(ctrl)), m)]


cab_ = {'cabeza': 1.0}


class Rostro(Cara):
    def __init__(s, P, base, k, punta, ojo, boca, dianas, zona, caja, rampa, corta, linea_=.5, parpado=.0095, bajo=.0095, suelta=.004, cuello=None, alisa=(), pone=None, pliegue=None, sien=.001, puente=None):
        """base: mujer u hombre. k: tamano respecto de la base. punta: donde va la punta de la nariz (z, frente).
        ojo: (filo de arriba, filo de abajo), de la nariz hacia fuera, con los dos rabillos en ambos. boca: raya de la boca, del centro a la comisura. Puntos (x, z, frente).
        dianas: numero de punto de la base -> (x, z, frente); None deja la medida de la base. corta(x, z, frente): lo que tapa el pelo y no hace falta.
        cuello: (medio ancho, medio fondo, frente del centro, cuanto sube, color): cierra por debajo, de la quijada al cuello.
        alisa: cajas (x0, x1, z0, z1, veces) donde se quitan los escalones pequenos de la base, como el de la comisura.
        pone: numero de punto de la base -> cuanto sobresale, o (x, z, frente). Mueve solo ese punto, ya estirada la cara: para quitar a mano un escalon o un doblez.
        pliegue: (arriba, abajo), a que distancia del ojo quedan los puntos que lo rodean. De ahi hacia fuera la piel no se mueve al cerrar: la raya del parpado y el rubor van pintados mas alla y no se deforman.
        sien: hasta donde, por fuera del rabillo, la piel va sin raya de tinta. Si de lado asoma una rayita junto al ojo, subelo."""
        j = json.load(open(os.path.join(BASE, base + '.json'))); B = np.array(j['v'], float); B[:, 1] *= -1; nz = max(j['medio'], key=lambda i: B[i][1]); b0 = B[nz].copy()      # x, frente, z
        Q = np.stack([B[:, 0] * k, punta[1] + (B[:, 1] - b0[1]) * k, punta[0] + (B[:, 2] - b0[2]) * k], 1); meta = {}; v_ = {int(a): b for a, b in j['viejo'].items()}
        for a, (x, z, f) in dianas.items(): i = v_[a]; meta[i] = [Q[i][0] if x is None else x, Q[i][1] if f is None else f, Q[i][2] if z is None else z]
        s.sup, s.inf = [linea(l, 13) for l in ojo]; O = j['ojo']; R = j['borde_ojo']; aro = [*s.sup, *s.inf[-2:0:-1]]; ce = np.mean([(x, z) for x, z, _ in aro], 0)
        for i, r, a in zip(O, R, range(24)):
            x, z, f = aro[a]; xa, za, fa = aro[a - 1]; xb, zb, fb = aro[(a + 1) % 24]; n = np.array([-(zb - za), xb - xa]); n = n / max(np.hypot(*n), 1e-9); n = n if n.dot(np.array([x, z]) - ce) > 0 else -n
            meta[i] = [x, f, z]; meta[r] = [x + n[0] * .0026, f + .0010, z + n[1] * .0026]
        s.raya = linea(boca, len(j['boca']))
        for i, (x, z, f) in zip(j['boca'], s.raya): meta[i] = [x, f, z]
        # ---- estira la base: cada punto guia va a su sitio y los demas los siguen con suavidad
        ig = list(meta); A = Q[ig]; D = np.array([meta[i] for i in ig]) - A; la = A[:, 0] > 1e-6; A = np.vstack([A, A[la] * [-1, 1, 1]]); D = np.vstack([D, D[la] * [-1, 1, 1]]); n = len(A); nu = lambda a, b: np.sqrt(((a[:, None] - b[None]) ** 2).sum(2) + suelta ** 2)
        K = np.zeros((n + 4, n + 4)); K[:n, :n] = nu(A, A) - np.eye(n) * 1e-5; K[:n, n] = 1; K[:n, n + 1:] = A; K[n:, :n] = K[:n, n:].T; W = np.linalg.solve(K, np.vstack([D, np.zeros((4, 3))])); Q = Q + nu(Q, A) @ W[:n] + W[n] + Q @ W[n + 1:]
        for i in j['medio']: Q[i][0] = 0
        vec = {}
        for f in j['f']:
            for a in range(len(f)): b = (a + 1) % len(f); vec.setdefault(f[a], set()).add(f[b]); vec.setdefault(f[b], set()).add(f[a])
        for x0, x1, z0, z1, veces in alisa:
            us = [i for i in vec if x0 < Q[i][0] < x1 and z0 < Q[i][2] < z1 and Q[i][1] > punta[1] - .072 and len(vec[i]) > 2]
            for _ in range(veces):
                nue = {}
                for i in us: n = list(vec[i]); A = np.c_[np.ones(len(n)), Q[n][:, 0] - Q[i][0], Q[n][:, 2] - Q[i][2]]; nue[i] = Q[i][1] * .4 + .6 * float(np.linalg.lstsq(A, Q[n][:, 1], rcond=None)[0][0])      # a donde caeria en el plano de sus vecinos
                for i, f in nue.items(): Q[i][1] = f
        for a, p in (pone or {}).items(): i = v_[a]; Q[i] = (p[0], p[2], p[1]) if isinstance(p, tuple) else (Q[i][0], p, Q[i][2])
        if pliegue:
            for i in {n for r in R for n in vec[r]} - set(O) - set(R):
                x, f, z = Q[i]; up, dn = s.z_de('s', x), s.z_de('i', x); nz = up + pliegue[0] if z > up + .004 else dn - pliegue[1] if z < dn - .004 else None
                if nz is None or not -.13 < (x - s.sup[0][0]) / (s.sup[-1][0] - s.sup[0][0]) < (.88 if z > up else .70): continue      # junto a los rabillos el filo va empinado: ahi no
                r = min(R, key=lambda r: abs(Q[r][0] - x) + (9 if (Q[r][2] > (up + dn) / 2) != (z > up) else 0)); Q[i] = (x, f + (f - Q[r][1]) / (z - Q[r][2]) * (nz - z) if abs(z - Q[r][2]) > .002 else f, nz)
        fuera = [corta(x, z, f) for x, f, z in Q]; F = [f for f in j['f'] if not all(fuera[i] for i in f)]
        # ---- la malla
        s.P, s.M = P, P.M; M = s.M; P.limpias |= {'cara', 'ojos', 'iris', 'pestanas', 'cejas'}; s.HU = {}; s.Z = Plana(P.T, zona, caja, rampa, 'cara'); P.zonas.append(s.Z); s.Q = Q; s.v_ = v_
        s.D = max(a[1] - s.z_de('i', a[0]) for a in s.sup); s.oj = set(O); s.lagrimal = O[0]; s.lash1 = linea(s.sup, 9)[1][0]; s.lab = set(j['boca']); s.pa, s.ba = parpado, bajo; ant = M.pieza, M.liso, M.linea; M.pieza, M.liso, M.linea = 'cara', True, linea_
        ix = {}; aro_ = set(O) | set(R); us = sorted({i for f in F for i in f}); mm = set(j['medio']); par = dict(zip(R, O))
        for i in us:
            x, f, z = Q[i]; M.linea = 0 if i in aro_ or (s.sup[0][0] - .013 < x < s.sup[-1][0] + sien and s.z_de('i', max(x, s.sup[0][0] + .008)) - .015 < z < s.z_de('s', x) + .015) else puente if puente is not None and abs(x) < s.sup[0][0] and s.sup[0][1] - .010 < z < s.sup[0][1] + .022 else linea_; o = par.get(i, i); xo, fo, zo = Q[o]
            for q in ('.L',) if i in mm else ('.L', '.R'): ix[i, q] = M.vert((x if q == '.L' else -x, -f, z), s.peso(o, xo, zo, fo, q))
        for i in mm: ix[i, '.R'] = ix.get((i, '.L'))
        tri = []; s.TI = []
        for f in F:
            p = [V((Q[i][0], -Q[i][1], Q[i][2])) for i in f]; c = sum(p, V((0, 0, 0))) / len(p); no = sum(((p[a] - p[0]).cross(p[a + 1] - p[0]) for a in range(1, len(p) - 1)), V((0, 0, 0))); o = list(f)
            if set(f) <= aro_ and no.y > 0: o = o[::-1]
            for q, l in (('.L', o), ('.R', [o[0], *o[:0:-1]])): u = [((1 if q == '.L' else -1) * Q[i][0], 0, Q[i][2]) for i in l]; M.mete([ix[i, q] for i in l], None, [s.Z.uv(e) for e in u]); g = [ix[i, q] for i in l]; s.TI += [(g[0], g[a], g[a + 1]) for a in range(1, len(g) - 1)]
        s.T3 = np.array([[M.v[i] for i in t] for t in s.TI]); s.afloja({ix[i, q] for i in O for q in ('.L', '.R')})
        if cuello:
            veces = {}; [veces.__setitem__(e, veces.get(e, 0) + 1) for f in F for e in (frozenset((f[a], f[(a + 1) % len(f)])) for a in range(len(f)))]; suel = [tuple(e) for e, n in veces.items() if n == 1 and not e <= mm and not e <= aro_]; fila = [j['medio'][-1]]
            while True:
                sig = [b if a == fila[-1] else a for a, b in suel if fila[-1] in (a, b)]; sig = [x for x in sig if x not in fila]
                if not sig or Q[sig[0]][1] < cuello[2] - cuello[1] or Q[sig[0]][2] > punta[0] + .01: break
                fila.append(sig[0])
            rx, rf, fc, sube, color = cuello; M.linea = 0
            for q, l in (('.L', 1), ('.R', -1)):
                d = [M.vert((l * rx * math.sin(a), -(fc + rf * math.cos(a)), Q[i][2] + sube), cab_) for i in fila for a in (math.atan2(Q[i][0], Q[i][1] - fc),)]
                for a in range(len(fila) - 1): M.cara([ix[fila[a], q], ix[fila[a + 1], q], d[a + 1], d[a]], color, V((0, 0, -1)))
        s.n = len(us) * 2 - len(mm & set(us)); M.pieza, M.liso, M.linea = ant

    def afloja(s, filo):
        """Al cerrar los ojos ningun trozo de piel debe darse la vuelta (saldria una raya suelta): donde pasa, sus puntos se mueven un poco menos. filo: puntos del borde del ojo, que casi no ceden porque cierran."""
        M = s.M; H = ('parpado.L', 'parpado.R', 'parpado2.L', 'parpado2.R'); us = sorted({i for t in s.TI for i in t}); ix = {i: k for k, i in enumerate(us)}; T = np.array([[ix[i] for i in t] for t in s.TI]); X = np.array([M.v[i] for i in us]); W = np.array([[M.w[i].get(h, 0) for h in H] for i in us]); W0 = W.copy(); tope = np.array([.055 if i in filo else 1 for i in us])[:, None]
        ar = lambda z: (X[T[:, 1], 0] - X[T[:, 0], 0]) * (z[T[:, 2]] - z[T[:, 0]]) - (X[T[:, 2], 0] - X[T[:, 0], 0]) * (z[T[:, 1]] - z[T[:, 0]]); a0 = ar(X[:, 2]); sg = np.sign(a0); ok = np.abs(a0) > 3e-7; L = ((1, 0), (.7, .3), (0, 1), (.5, .25), (.35, .1)); mal = 0
        for v in range(160):
            m = np.zeros(len(T), bool)
            for a, b in L: m |= ok & (sg * ar(X[:, 2] + s.D * (-a * W[:, :2].sum(1) + b * W[:, 2:].sum(1))) < 6e-8)
            mal = int(m.sum())
            if not mal: break
            q = np.unique(T[m]); W[q] = np.maximum(W[q] * .97, np.maximum(W0[q] - tope[q], 0))
        for k in np.nonzero(np.abs(W - W0).max(1) > 1e-6)[0]: w = dict(M.w[us[k]]); [w.__setitem__(h, float(x)) for h, x in zip(H, W[k])]; w['cabeza'] = 1 - sum(x for h, x in w.items() if h != 'cabeza'); M.w[us[k]] = mez(*w.items())
        if mal and np.abs(a0[m]).sum() * 5e5 > 60: print('  aviso: al cerrar los ojos se doblan', mal, 'trozos de piel', round(np.abs(a0[m]).sum() * 5e5), 'mm2', [tuple(round(1000 * float(x), 1) for x in X[T[k]].mean(0)[[0, 2]]) for k in np.nonzero(m)[0]][:6])

    def p_(s, viejo): x, f, z = s.Q[s.v_[viejo]]; return V((x, -f, z))      # un punto de la base, ya en su sitio

    def z_de(s, cual, x): l = s.sup if cual == 's' else s.inf; return float(np.interp(abs(x), [p[0] for p in l], [p[1] for p in l]))

    def f_de(s, x): return float(np.interp(abs(x), [p[0] for p in s.sup], [(a[2] + s.f_inf(a[0])) / 2 for a in s.sup]))

    def f_inf(s, x): return float(np.interp(abs(x), [p[0] for p in s.inf], [p[2] for p in s.inf]))

    def cierra(s, x): return max(0.0, s.z_de('s', x) - s.z_de('i', x)) / s.D      # cuanto baja ahi el parpado para cerrar justo

    def peso(s, i, x, z, f, q):
        """Parpados: el filo entero y, al alejarse, cada vez menos. Quijada: del labio de abajo al menton."""
        x0, x1 = s.sup[0][0], s.sup[-1][0]; xc = min(max(x, x0), x1); w = s.cierra(xc); up, dn = s.z_de('s', xc), s.z_de('i', xc); lado = max(0, x0 - x, x - x1); a = b = 0.0
        if i == s.lagrimal: a = .55 * s.cierra(s.lash1)      # el rabillo de dentro baja con el arranque de la pestana
        elif z >= (up + dn) / 2: d = math.hypot(max(0, z - up), lado * 1.6); a = w * (1 - float(suave(.003, s.pa, d)))
        else: d = math.hypot(max(0, dn - z), lado * 1.6); b = w * (1 - float(suave(.002, s.ba, d)))
        xb = [p[0] for p in s.raya]; zb = float(np.interp(x, xb, [p[1] for p in s.raya])); c = float(suave(-.001, .012, zb - z)) * float(suave(.045, .085, f)); c = .35 if i in s.lab and x < xb[-1] * .9 else c * float(1 - .6 * suave(xb[-1], xb[-1] * 3.2, x))
        return mez(('cabeza', max(0, 1 - a - b - c)), ('parpado' + q, a), ('parpado2' + q, b), ('mandibula', c))

    def gesto(s, P, parp=0, parp2=0, **k):
        """Igual que en Cara, pero al cerrar del todo los dos parpados se encuentran un poco mas arriba del filo de abajo: la raya queda suave."""
        par = lambda v: v if isinstance(v, (tuple, list)) else (v, v)
        if parp is not None: parp2 = tuple(max(b, .30 * float(suave(.45, 1, a))) for a, b in zip(par(parp), par(parp2)))
        super().gesto(P, parp=parp, parp2=parp2, **k)
        if parp is not None:      # el parpado cerrado se abomba sobre el ojo y monta un poco sobre el otro
            for a, b, q in zip(par(parp), par(parp2), ('.L', '.R')):
                c = float(min(1, max(a, 0) + b)); m = .055 * s.D * float(suave(.85, 1, c))
                for h, d in (('parpado', -m * (1 - b)), ('parpado2', m * b)): x, _, z = P.mv[h + q]; P.mv[h + q] = (x, -.0016 * float(suave(.3, 1, c)), z + d)
        return P

    def huesos(s, bisagra, menton): s.HU['mandibula'] = ((0, -bisagra[1], bisagra[0]), (0, -menton[1], menton[0]), 'cabeza')

    def frente(s, x, z):
        """Lo que sobresale la cara en (x, z), vista de frente. Los ojos se toman cerrados."""
        A, B, C = s.T3[:, 0], s.T3[:, 1], s.T3[:, 2]; d = (B[:, 2] - C[:, 2]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 2] - C[:, 2]); d = np.where(np.abs(d) < 1e-12, 1e9, d)
        u = ((B[:, 2] - C[:, 2]) * (x - C[:, 0]) + (C[:, 0] - B[:, 0]) * (z - C[:, 2])) / d; v = ((C[:, 2] - A[:, 2]) * (x - C[:, 0]) + (A[:, 0] - C[:, 0]) * (z - C[:, 2])) / d; w = 1 - u - v; m = np.minimum(np.minimum(u, v), w) > -1e-6
        if s.sup[0][0] < abs(x) < s.sup[-1][0] and s.z_de('i', x) < z < s.z_de('s', x): return s.f_de(x)
        return float((-(u * A[:, 1] + v * B[:, 1] + w * C[:, 1]))[m].max()) if m.any() else 0.0

    def filo(s, letra): return [V((x, -f, z)) for x, z, f in (s.sup if letra == 'l' else s.inf)]

    # ---- ojos
    def ojos(s, c, r, zona_b, zona_i, rampa='ojo', hondo=.0036, sale=.0012, col=8, lados=20, forma=2.0):
        """Globo e iris. c: centro del iris (x, z); r: medio ancho y medio alto. forma: 2 es un ovalo; mas, un ovalo de hombros anchos. Deja las pinturas s.ZB (globo, lado izquierdo) y s.ZI (iris, los dos iguales)."""
        P, M = s.P, s.M; ant = M.pieza, M.liso, M.linea; M.liso = True; M.linea = 0; x0, x1 = s.sup[0][0], s.sup[-1][0]; X = [x0 - .0045, *(float(x) for x in np.linspace(x0 + .0020, x1 - .0020, col - 2)), x1 + .0040]; g = lambda x: s.f_de(min(max(x, x0), x1)) - hondo; zl_ = s.sup[0][1]
        F = [min(s.frente(X[0], zl_ + d) for d in (-.008, 0, .008)) - .0012, *(g(x) for x in X[1:-1]), min(s.frente(x1 + .0040, s.z_de('s', x1)) - .0055, g(X[-2]) - .004)]; ab = [min(s.z_de('i', min(max(x, x0), x1)), *(p[1] for p in s.inf if abs(p[0] - x) < .0075)) - .009 for x in X]; ar = [s.z_de('s', min(max(x, x0), x1)) + .005 for x in X]; s.gx, s.gf = X, F; IN = .064; cz = c[1]      # IN: el globo se inclina y por abajo casi toca el filo del parpado: de lado no queda rendija
        s.ZB = Plana(P.T, zona_b, (X[0], min(ab), X[-1], max(ar)), rampa, 'ojo'); s.ZI = Plana(P.T, zona_i, (-1.04, -1.04, 1.04, 1.04), rampa, 'iris'); P.zonas += [s.ZB, s.ZI]; s.ci, s.ri, s.forma = c, r, forma; h_ = lambda x: float(np.interp(x, X, F))
        tg = V((2 * r[0], -(h_(c[0] + r[0]) - h_(c[0] - r[0])), 0)).normalized(); s.tg = tg; f0 = max((h_(c[0] - r[0]) + h_(c[0] + r[0])) / 2, h_(c[0])) + sale; N = lados
        for k, q in ((1, '.L'), (-1, '.R')):
            M.pieza = 'ojos'; ix = [[M.vert((k * x, -(f + (cz - z) * IN * (1 if 0 < a < len(X) - 1 else 0)), z), {'cabeza': 1.0}) for a, (x, f, z) in enumerate(zip(X, F, zz))] for zz in (ab, ar)]; fu = V((k * .4, -1, 0))
            for a in range(len(X) - 1): e = ((0, a), (0, a + 1), (1, a + 1), (1, a)); M.cara([ix[u][v] for u, v in e], None, fu, [s.ZB.uv((X[v], 0, (ab, ar)[u][v])) for u, v in e])
            M.pieza = 'iris'; h = 'iris' + q; pt = lambda u, v, k=k: V((k * (c[0] + u * r[0]), -(f0 - tg.y * u * r[0] / tg.x - v * r[1] * IN), c[1] + v * r[1])); m = M.vert(pt(0, 0), {h: 1.0}); an = [tuple(math.copysign(abs(e) ** (2 / forma), e) for e in (math.cos(TAU * (i + .5) / N), math.sin(TAU * (i + .5) / N))) for i in range(N)]; aa = [M.vert(pt(u, v), {h: 1.0}) for u, v in an]
            for i in range(N): b = (i + 1) % N; M.cara([m, aa[i], aa[b]], None, fu, [s.ZI.uv((k * u, 0, v)) for u, v in ((0, 0), an[i], an[b])])
            s.HU[h] = (tuple(pt(0, 0)), tuple(pt(0, 0) + V((k * .3, -1, 0)).normalized() * .03), 'cabeza')
            for n, l, dz in (('parpado', s.sup, .3), ('parpado2', s.inf, -.3)): p = l[6]; o = V((k * p[0], -p[2], p[1])); s.HU[n + q] = (tuple(o), tuple(o + V((k * .3, -1, dz)).normalized() * .03), 'cabeza')
        M.pieza, M.liso, M.linea = ant

    def pestanas(s, alto, ala, color, m=9, sale=.0030, puas=(), dentro=0.0, baja=.0008, cola=None, gordo=.45, hueco=None, abajo=(), panza=None):
        """Trazo grueso sobre el filo de arriba, pegado a la piel. alto: grosor a lo largo, (avance de 0 a 1, metros). ala: la punta de fuera (dx, dz) desde el rabillo.
        puas: pestanas sueltas (avance, largo x, largo z, medio ancho en avance). dentro: cuanto se adelanta hacia la nariz. baja: cuanto tapa del ojo.
        cola: hasta donde baja por fuera (avance en el parpado de abajo, de 0 a 1). gordo: a que altura del ala empieza a adelgazar; hueco: o el punto justo, por debajo, desde el rabillo (dx, dz).
        abajo: pestanitas del filo de abajo (x, largo x, largo z, medio ancho); suben con su parpado. panza: engorda la cola: punto de su borde de fuera (dx, dz) desde el rabillo."""
        M = s.M; ant = M.pieza, M.liso, M.linea; M.pieza, M.liso, M.linea = 'pestanas', False, 0; L = [V((x, -f, z)) for x, z, f in linea([(x, z, f) for x, z, f in s.sup], m)]; w = [s.cierra(p.x) for p in L]; w[-1] = 0; w[0] = w[1] * .55; al = lambda u: float(np.interp(u, [a for a, _ in alto], [b for _, b in alto])); n = m
        no = []; piel = lambda p, d=.0014: V((p.x, min(p.y, -(s.frente(p.x, p.z) + d)), p.z))
        for i in range(n): t = L[min(i + 1, n - 1)] - L[max(i - 1, 0)]; e = V((-t.z, 0, t.x)); no.append(e.normalized() if e.z > 0 else -e.normalized())
        no[0] = (no[0] + no[1]).normalized(); no[-1] = (no[-2] * .5 + V((.25, 0, .75))).normalized()
        for k, q in ((1, '.L'), (-1, '.R')):
            h = 'parpado' + q; esp = lambda p: V((k * p.x, p.y, p.z)); pe = lambda a: mez(('cabeza', 1 - a), (h, a)); an = []
            for i, p in enumerate(L):
                u = i / (n - 1); g = sale * (.4 if i == 0 else 1); fu = V((0, -1, 0)) if p.x < .6 * L[-1].x else V((.45, -.9, 0)).normalized(); b = p + V((-dentro if i == 0 else 0, 0, 0)); an.append([b + fu * g - no[i] * baja, piel(b + fu * .0010 + no[i] * al(u)), b - fu * .0024 - no[i] * baja * .4])
            cae = lambda p: max(0.0, (p.z - L[-1].z) * .8 / s.D); ix = [[M.vert(esp(p), pe(cae(p) if i == n - 1 and j == 1 else a)) for j, p in enumerate(r)] for i, (r, a) in enumerate(zip(an, w))]; fr = V((k * .25, -1, 0)); R = an[-1][0]; A = L[-1] + V((ala[0], 0, ala[1])); pu = M.vert(esp(piel(A, .0022)), pe(cae(A))); W = piel(L[-1] + V((hueco[0], 0, hueco[1])) if hueco else R.lerp(A, gordo) - V((0, 0, .0014)), .0022); iw = M.vert(esp(W), pe(cae(W)))      # el ala baja con el parpado hasta juntarse con el rabillo
            for i in range(n - 1): M.cara([ix[i][0], ix[i + 1][0], ix[i + 1][1], ix[i][1]], color, fr); M.cara([ix[i][0], ix[i + 1][0], ix[i + 1][2], ix[i][2]], color, V((0, 0, -1)))
            M.cara([ix[-1][0], iw, ix[-1][1]], color, fr); M.cara([iw, pu, ix[-1][1]], color, fr); M.cara([ix[-1][0], iw, ix[-1][2]], color, V((0, 0, -1)))
            if cola: x, z, f = linea(s.inf, 41)[round(40 * (1 - cola))]; k2 = s.cierra(x); co = M.vert(esp(piel(V((x + .0008, -(f + sale * .5), z)), .0016)), mez(('cabeza', 1 - k2), ('parpado2' + q, k2))); g = M.vert(esp(piel(L[-1] + V((panza[0], 0, panza[1])), .0018)), pe(0)) if panza else None; [M.cara(c, color, fr) for c in ([[ix[-1][0], iw, g], [ix[-1][0], g, co]] if panza else [[ix[-1][0], iw, co]])]
            for x, dx, dz, me in abajo: k3 = s.cierra(x); l3 = [V((x + d, -s.f_inf(x + d), s.z_de('i', x + d) + .0004)) for d in (-me, me)] + [V((x + dx, -s.f_inf(x), s.z_de('i', x) + dz))]; M.cara([M.vert(esp(piel(p, .0013)), mez(('cabeza', 1 - k3), ('parpado2' + q, k3))) for p in l3], color, fr)
            for u, dx, dz, me in puas:
                a, b = (max(0, min(1, u + d)) * (n - 1) for d in (-me, me)); pt = lambda x, j_: an[min(int(x), n - 2)][j_].lerp(an[min(int(x), n - 2) + 1][j_], x - min(int(x), n - 2)); wt = lambda x: w[min(int(x), n - 2)] * (1 - x + min(int(x), n - 2)) + w[min(int(x), n - 2) + 1] * (x - min(int(x), n - 2)); c = pt((a + b) / 2, 1); baj = lambda x: pt(x, 1).lerp(pt(x, 0), .35)
                wm = wt((a + b) / 2); e = [(baj(a), wm), (piel(c + V((dx, 0, dz)), .0018), wm), (baj(b), wm)]; M.cara([M.vert(esp(p) + V((0, -.0003, 0)), pe(x)) for p, x in e], color, fr)
        M.pieza, M.liso, M.linea = ant


def sombra_de(M, piezas, Z, corre, blando=0):
    """Mancha (0 a 1) que echa el pelo sobre la pintura Z: sus piezas vistas de frente, corridas (dx, dz) metros. corre: lista de corrimientos."""
    X, Y = Z.puntos(); H = np.zeros(X.shape); (h, w) = X.shape; dx, dz = X[0, 1] - X[0, 0], Y[1, 0] - Y[0, 0]; x0, z0 = X[0, 0], Y[0, 0]; T = []
    for q, (n, _) in zip(M.f, M.fp):
        if n in piezas: p = [M.v[i] for i in q]; T += [((p[0][0], p[0][2]), (p[a][0], p[a][2]), (p[a + 1][0], p[a + 1][2])) for a in range(1, len(p) - 1)]
    m = np.zeros(X.shape, bool)
    for t in T:
        a = np.array(t); i0, j0 = np.floor((a.min(0) - (x0, z0)) / (dx, dz)).astype(int) - 1; i1, j1 = np.ceil((a.max(0) - (x0, z0)) / (dx, dz)).astype(int) + 1; i0, j0, i1, j1 = max(i0, 0), max(j0 - 60, 0), min(i1, w - 1), min(j1 + 60, h - 1); d = (a[1][1] - a[2][1]) * (a[0][0] - a[2][0]) + (a[2][0] - a[1][0]) * (a[0][1] - a[2][1])
        if i1 <= i0 or j1 <= j0 or abs(d) < 1e-12: continue
        x, y = X[j0:j1, i0:i1], Y[j0:j1, i0:i1]; u = ((a[1][1] - a[2][1]) * (x - a[2][0]) + (a[2][0] - a[1][0]) * (y - a[2][1])) / d; v = ((a[2][1] - a[0][1]) * (x - a[2][0]) + (a[0][0] - a[2][0]) * (y - a[2][1])) / d; m[j0:j1, i0:i1] |= (u >= 0) & (v >= 0) & (u + v <= 1)
    for a, b in corre:
        i, k = round(a / dx), round(b / dz); r = np.zeros_like(m); r[max(k, 0):h + min(k, 0), max(i, 0):w + min(i, 0)] = m[max(-k, 0):h - max(k, 0), max(-i, 0):w - max(i, 0)]; H = np.maximum(H, r)
    return difumina(H, blando) if blando else H


def difumina(A, r):
    """Desenfoque parejo de r pixeles (tres pasadas de promedio)."""
    for _ in range(3):
        for e in (0, 1): k = np.ones(2 * r + 1) / (2 * r + 1); B = np.pad(A, [(r, r) if i == e else (0, 0) for i in (0, 1)], mode='edge'); c = np.cumsum(np.insert(B, 0, 0, axis=e), axis=e); A = (np.take(c, range(2 * r + 1, c.shape[e]), axis=e) - np.take(c, range(0, c.shape[e] - 2 * r - 1), axis=e)) / (2 * r + 1)
    return A


def pinta_globo(F, claro='#fffaf4', sombra='#cdb9c9', oscuro='#a38ca4', alto=.0100, raya='#a5705f', esquina='#e3b3a2'):
    """Blanco del ojo: la sombra que echa la pestana, en dos tonos, y las esquinas un poco mas oscuras."""
    X, Z = F.ZB.puntos(); en = lambda l: np.interp(X, [p.x for p in l], [p.z for p in l]); L, m = F.filo('l'), F.filo('m'); h = en(L) - Z; zm = en(m); x0, x1 = L[0].x, L[-1].x; C = np.ones((*X.shape, 3)) * srgb(claro)
    C = tinta(C, np.clip((x0 + .0075 - X) / .006, 0, 1), esquina, .75); C = tinta(C, np.clip((X - x1 + .0085) / .006, 0, 1), sombra, .8); C = tinta(C, np.clip((alto - h) / .0020 + .5, 0, 1), sombra); C = tinta(C, np.clip((alto * .45 - h) / .0014 + .5, 0, 1), oscuro, .8)
    C = tinta(C, borde(.0007 - np.abs(Z - zm - .0002)) * np.clip((X - x0 - .010) / .015, 0, 1), raya, .8); F.P.pinta(F.ZB, C, vista=True)


def pinta_iris(F, tonos, aro, pupila, luz, sombra, brillo='#fffaf0', p=(.33, .42), py=.06, destello=(-.44, .34, .23, .19), chispa=(.36, -.40, .10, .08), tapa=.42, rayos=.16):
    """tonos: (altura de -1 a 1, color), de abajo hacia arriba. luz: media luna clara de abajo. sombra: la que echa el parpado (tapa: a que altura empieza). destello y chispa: (x, z, medio ancho, medio alto)."""
    U, W = F.ZI.puntos(); R = np.hypot(U, W); an = np.arctan2(U, -W + .1); C = np.stack([np.interp(W, [k[0] for k in tonos], [srgb(k[1])[i] for k in tonos]) for i in range(3)], -1)
    ray = np.clip(np.cos(an * 11) * .5 + .5 * np.cos(an * 17 + 1), 0, 1) * np.clip((.90 - R) / .15, 0, 1) * np.clip((R - .42) / .15, 0, 1) * np.clip((.25 - W) / .3, 0, 1); C = tinta(C, ray, luz, rayos)
    me = difumina(elipse(U, W, (0, -.60), .58, .30) * (1 - elipse(U, W, (0, -.22), .52, .36)), 3); C = tinta(C, me, luz, .95)
    C = tinta(C, difumina(elipse(U, W, (0, py), p[0] + .10, p[1] + .09), 2), aro, .45); C = tinta(C, elipse(U, W, (0, py), *p), pupila); C = tinta(C, np.clip((W - tapa) / .22, 0, 1), sombra, .80); C = tinta(C, np.clip((R - .80) / .07, 0, 1), aro)
    C = tinta(C, elipse(U, W, destello[:2], *destello[2:]), brillo); C = tinta(C, elipse(U, W, chispa[:2], *chispa[2:]), brillo, .85); F.P.pinta(F.ZI, C, vista=True)


def iris_fino(F, tonos, aro, pupila, luz, sombra, brillo='#ffffff', p=(.28, .38), py=.06, destello=(-.40, .32, .20, .17), chispa=(.36, -.42, .09, .07), tapa=.34, motas=1.0, hueco=.45):
    """Iris con detalle: fondo por alturas, orla oscura que se funde, fibras, media luna clara de filo neto, sombra del parpado curva, aro fino (mas grueso arriba) y brillos.
    tonos: (altura de -1 a 1, color), de abajo hacia arriba. destello y chispa: (x, z, medio ancho, medio alto)."""
    U, W = F.ZI.puntos(); n = getattr(F, 'forma', 2.0); R = (np.abs(U) ** n + np.abs(W) ** n) ** (1 / n); an = np.arctan2(U, -W); H = W - .16 * U * U + .04; C = np.stack([np.interp(H, [k[0] for k in tonos], [srgb(k[1])[i] for k in tonos]) for i in range(3)], -1)
    C = tinta(C, np.clip((R - .58) / .34, 0, 1) ** 1.5 * np.clip((W + .75) / .9, .15, 1), aro, .55)
    f = np.clip(np.cos(an * 13 + .6) * .6 + np.cos(an * 21 + 2.1) * .5, 0, 1); C = tinta(C, f * np.clip((.86 - R) / .10, 0, 1) * np.clip((R - .40) / .12, 0, 1) * np.clip((.30 - W) / .45, 0, 1), luz, .34 * motas)
    me = elipse(U, W, (0, -.52), .60, .40) * (1 - elipse(U, W, (0, -.22), .62, .46)); C = tinta(C, difumina(me, 1), luz, .92); C = tinta(C, difumina(elipse(U, W, (0, -.74), .34, .10), 1), brillo, .55)
    C = tinta(C, difumina(elipse(U, W, (0, py), p[0] + .13, p[1] + .12), 3), pupila, .55); C = tinta(C, elipse(U, W, (0, py), *p), pupila); C = tinta(C, elipse(U, W, (.02, py - p[1] * .30), p[0] * .55, p[1] * .42), tonos[-2][1], hueco)
    lid = tapa - .20 * U * U; C = tinta(C, np.clip((W - lid) / .10 + .5, 0, 1), sombra, .62); C = tinta(C, np.clip((W - lid - .26) / .16 + .5, 0, 1), sombra, .70)
    C = tinta(C, borde(R - (.915 - .055 * np.clip(W * 1.4, 0, 1) - .015 * np.abs(U))), aro)
    a, b, c, d = destello; k = math.radians(24); q = lambda x, z: ((x - a) * math.cos(k) + (z - b) * math.sin(k), -(x - a) * math.sin(k) + (z - b) * math.cos(k)); x, z = q(U, W); C = tinta(C, difumina(elipse(x, z, (0, 0), c * 1.45, d * 1.5), 2), luz, .40); C = tinta(C, elipse(x, z, (0, 0), c, d), brillo)
    C = tinta(C, elipse(U, W, chispa[:2], *chispa[2:]), brillo, .92); C = tinta(C, elipse(U, W, (chispa[0] * .35, chispa[1] - .16), chispa[2] * .45, chispa[3] * .5), brillo, .75 * motas); F.P.pinta(F.ZI, C, vista=True)

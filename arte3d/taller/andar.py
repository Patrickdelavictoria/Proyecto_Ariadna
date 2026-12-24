# Caminar y correr de cualquier personaje, y el vuelo de telas, pelo y colas.
# El paso sale de la anatomia: talon, pie plano, empuje con la puntera y vuelo. El pie apoyado queda clavado en el piso.
from pose import *


def suma_curva(xs, ys, m0=None, m1=None):
    """Curva suave que pasa por los puntos dados. m0 y m1: pendiente en las puntas (sin dar, libre)."""
    x, y = np.array(xs, float), np.array(ys, float); n = len(x); h = np.diff(x); d = np.diff(y) / h; A = np.zeros((n, n)); b = np.zeros(n)
    for i in range(1, n - 1): A[i, i - 1], A[i, i], A[i, i + 1] = 1 / h[i - 1], 2 / h[i - 1] + 2 / h[i], 1 / h[i]; b[i] = 3 * (d[i - 1] / h[i - 1] + d[i] / h[i])
    if m0 is None: A[0, 0], A[0, 1], b[0] = 2, 1, 3 * d[0]
    else: A[0, 0], b[0] = 1, m0
    if m1 is None: A[-1, -1], A[-1, -2], b[-1] = 2, 1, 3 * d[-1]
    else: A[-1, -1], b[-1] = 1, m1
    m = np.linalg.solve(A, b)

    def f(t):
        i = int(np.clip(np.searchsorted(x, t, 'right') - 1, 0, n - 2)); H = h[i]; s = min(max((t - x[i]) / H, 0), 1)
        return float((2 * s ** 3 - 3 * s * s + 1) * y[i] + (s ** 3 - 2 * s * s + s) * H * m[i] + (3 * s * s - 2 * s ** 3) * y[i + 1] + (s ** 3 - s * s) * H * m[i + 1])
    return f


def halla(f, a, b, n=40):
    """Donde f cambia de signo entre a y b."""
    fa = f(a)
    for _ in range(n):
        m = (a + b) / 2; fm = f(m)
        if (fm > 0) == (fa > 0): a, fa = m, fm
        else: b = m
    return (a + b) / 2


giro_ = lambda e, g: Quaternion(EJE[e], rad(g))
CAMINA = dict(
    zancada=1.42, dur=1.06, apoyo=.62,        # metros y segundos por ciclo (dos pasos); parte del ciclo con el pie en el piso
    ancho=.10, fuera=10, talon=20, rod=.16,   # separacion de los pies, punta hacia fuera, talon al pisar, rodillas hacia fuera
    rodilla=(5, 8, 40), alza=.42, vuelo=((.27, 63), (.68, 24), (.93, 5)), pierna=((.52, 6), (.86, 25)), pie=((.32, .42), (.62, .0), (.86, -.8)),
    bajo=.05, medio=.27, sube=.019, lado=.026, alto=.285, giro=7, cae=4.5, pelvis=3,      # cadera
    inclina=3, pecho=7, pecho_cae=2.6, hombro=3, cabeza=2, mira=.12, retraso=.03,         # tronco y cabeza
    abre=15, brazo=2, amp=22, codo=(18, 22), sale=35, atras=.05, palma=18, muneca=(6, 8))   # brazos
CORRE = dict(CAMINA, zancada=2.70, dur=.50, apoyo=.33, ancho=.075, fuera=6, talon=6, rod=.10, rodilla=(24, 42, 20), alza=.17, vuelo=((.36, 106), (.62, 84), (.90, 34)), pierna=((.48, 6), (.84, 27)), pie=((.30, .72), (.62, .30), (.88, -.10)),
             bajo=.155, medio=.155, sube=.040, lado=.012, alto=.16, giro=9, cae=4, pelvis=9, inclina=12, pecho=13, pecho_cae=3, hombro=5, cabeza=3, mira=.10, abre=17, brazo=6, amp=42, codo=(88, 22), sale=26, atras=.0, palma=10, muneca=(4, 6))


class Andar:
    """pie: medidas desde el tobillo: tal (talon, hacia atras), bola y punta (hacia delante), alto (del piso al tobillo) y yaw (hacia donde mira en reposo)."""

    def __init__(s, HU, pie, base_=CAMINA, extra=None, **e):
        s.HU, s.pie, s.e, s.extra = HU, pie, {**base_, **e}, extra; h = lambda b: V(HU[b][0]); s.l1 = (h('pierna.L') - h('muslo.L')).length; s.l2 = (V(HU['pierna.L'][1]) - h('pierna.L')).length
        s.baja, s.fm = .03, .27; e = s.e; s.vel = e['zancada'] / e['dur']; K = e['rodilla']
        for _ in range(8):      # la cadera baja lo justo para que la rodilla quede como se pide a media zancada, y el pie cae donde alcanza la pierna
            def alto(b): s.baja = b; return (s.cadera(e['medio']) - s.tobillo(e['medio'], 0)).length - s.largo(K[1])
            s.baja = halla(alto, -.05, .35)
            def cae(f): s.fm = f; return (s.cadera(0) - s.tobillo(0, s.pisa(0))).length - s.largo(K[0])
            s.fm = halla(cae, .05, .45)
        s.tabla()

    def largo(s, k): return math.sqrt(s.l1 ** 2 + s.l2 ** 2 + 2 * s.l1 * s.l2 * math.cos(rad(k)))
    def dobla(s, d): return math.degrees(math.acos(max(-1, min(1, (d * d - s.l1 ** 2 - s.l2 ** 2) / (2 * s.l1 * s.l2)))))
    def cadera(s, p): return s.tronco(p, True).pos('muslo.L')

    def pisa(s, f): a = .10 * s.e['apoyo'] / .62; return -s.e['talon'] * float(suave(a, -.02, f))      # la punta baja despues de tocar el talon

    def tobillo(s, f, th):
        """Tobillo izquierdo con el pie apoyado: gira sobre el talon (th < 0) o sobre la bola y luego la punta (th > 0)."""
        e, q = s.e, s.pie; Z = giro_('Z', e['fuera']); O = V((e['ancho'], -e['zancada'] * (s.fm - f), q['alto'])); al = q['alto']
        if th <= 0: return O + Z @ V((0, q['tal'], -al)) + Z @ (giro_('X', th) @ V((0, -q['tal'], al)))
        t = min(th, 40); bola = O + Z @ V((0, -q['pun'], -al)) + Z @ (giro_('X', th - t) @ V((0, q['pun'] - q['bola'], 0))); return bola + Z @ (giro_('X', th) @ V((0, q['bola'], al)))

    def tabla(s, n=240):
        """Tobillo, giro del pie y doblez de la puntera en cada momento del ciclo, para la pierna izquierda."""
        e, st, K = s.e, s.e['apoyo'], s.e['rodilla']; w = 1 - st

        def apoyo(f):
            if f < .10 * st / .62: return s.pisa(f)
            if f <= e['alza'] * .5: return 0.0
            h = s.cadera(f); u = (f - e['alza']) / (st - e['alza']); k = K[1] + (K[2] - K[1]) * max(0, u) ** 1.7; D = s.largo(k)
            return 0.0 if (h - s.tobillo(f, 0)).length <= D else halla(lambda t: (h - s.tobillo(f, t)).length - D, 0, 85)
        polar = lambda f, A: (lambda d: (math.degrees(math.atan2(-d.y, -d.z)), s.dobla(d.length), d.x))(A - s.cadera(f))
        A1, A0 = [(f, apoyo(f)) for f in (st, st - .012)], [(f, apoyo(f)) for f in (0.0, .012)]; P1, P0 = [polar(f, s.tobillo(f, t)) for f, t in A1], [polar(f, s.tobillo(f, t)) for f, t in A0]; m1 = [(a - b) / .012 for a, b in zip(*P1)]; m0 = [(b - a) / .012 for a, b in zip(*P0)]
        en = lambda l: [st + w * u for u, _ in l]; kf = suma_curva([st] + en(e['vuelo']) + [1], [P1[0][1]] + [y for _, y in e['vuelo']] + [P0[0][1]], m1[1], m0[1]); bf = suma_curva([st] + en(e['pierna']) + [1], [P1[0][0]] + [y for _, y in e['pierna']] + [P0[0][0]], m1[0], m0[0])
        th1 = A1[0][1]; tf = suma_curva([st] + en(e['pie']) + [1], [th1] + [th1 * y if y > 0 else e['talon'] * y for _, y in e['pie']] + [s.pisa(0)], (A1[0][1] - A1[1][1]) / .012 * .5, 0); s.T = []; s.dato = dict(empuje=th1, roce=1.0)
        for i in range(n):
            f = i / n
            if f <= st: th = apoyo(f); s.T.append((s.tobillo(f, th), th, max(0, min(th, 40)))); continue
            u = (f - st) / w; b, k, th = bf(f), kf(f), tf(f); d = s.largo(max(2, k)); x = P1[0][2] + (P0[0][2] - P1[0][2]) * float(suave(0, 1, u)); r = math.sqrt(max(d * d - x * x, 0)); A = s.cadera(f) + V((x, -r * math.sin(rad(b)), -r * math.cos(rad(b))))
            be = 40 * float(suave(.42, 0, u)) if th1 > 0 else 0; bajo = s.suela(A, th, be); pide = e.get('libra', .014) * math.sin(math.pi * u); s.dato['roce'] = min(s.dato['roce'], bajo) if .1 < u < .9 else s.dato['roce']; A.z += max(0, pide - bajo); s.T.append((A, th, be))

    def suela(s, A, th, be):
        """Altura del punto mas bajo del pie."""
        q = s.pie; X = giro_('X', th); bola = X @ V((0, -q['bola'], -q['alto'])); return A.z + min((X @ V((0, q['tal'], -q['alto']))).z, bola.z, (bola + giro_('X', th - be) @ V((0, q['bola'] - q['pun'], 0))).z)

    def en(s, f):
        n = len(s.T); x = f % 1 * n; i = int(x); u = x - i; (a, b, c), (d, e, g) = s.T[i % n], s.T[(i + 1) % n]; return a.lerp(d, u), b + (e - b) * u, c + (g - c) * u

    def tronco(s, p, solo=False):
        e = s.e; P = Pose(s.HU); c, r = (lambda x: math.cos(TAU * x)), e['retraso']
        P.mv['cadera'] = (e['lado'] * c(p - e['alto']), e.get('va', 0), -s.baja - e['sube'] * c(2 * (p - e['bajo'])) + e['sube'] * c(2 * (e['medio'] - e['bajo'])))
        P.gira('cadera', ('X', e['pelvis'] + 1.0 * c(2 * p - .1)), ('Y', -e['cae'] * math.sin(TAU * (p + .06))), ('Z', -e['giro'] * c(p)))
        if solo: return P
        q = p - r; R = giro_('Z', e['pecho'] * c(q)) @ giro_('X', e['inclina'] + 1.2 * c(2 * (q - .08))) @ giro_('Y', e['pecho_cae'] * math.sin(TAU * (q + .05)))
        P.fija('torso', P.giro('cadera').slerp(R, .45)); P.fija('pecho', R); q -= r * 1.4
        P.fija('cuello', R.slerp(giro_('Z', e['mira'] * e['pecho'] * c(q)), .5)); P.fija('cabeza', giro_('Z', e['mira'] * e['pecho'] * c(q)) @ giro_('X', e['cabeza'] + 1.3 * c(2 * (q - .10))) @ giro_('Y', -.45 * e['pecho_cae'] * math.sin(TAU * (q + .05))))
        for q_, m in (('.L', 1), ('.R', -1)):
            f = p - (.5 if m > 0 else 0) - e['atras']; sw = c(f); P.gira('hombro' + q_, ('Z', -m * e['hombro'] * sw), ('Y', m * (1.2 * c(2 * (p - .02)) - .8)))
            brazo_ang(P, q_, e['abre'] + 2.0 * (1 - sw) / 2, e['brazo'] + e['amp'] * sw, e['codo'][0] + e['codo'][1] * (.5 + .5 * c(f - .06)), e['sale'], e['palma'], e['muneca'][0] - e['muneca'][1] * math.sin(TAU * (f - .02)))
        return P

    def __call__(s, p):
        P = s.tronco(p); e = s.e; y0 = s.pie.get('yaw', 0)
        for q, m, f in (('.L', 1, p), ('.R', -1, p + .5)):
            A, th, be = s.en(f); A = V((m * A.x, A.y, A.z)); P.miembro('muslo' + q, 'pierna' + q, A, (m * e['rod'], -1, 0), (0, -1, 0)); P.fija('pie' + q, giro_('Z', m * e['fuera']) @ giro_('X', th) @ giro_('Z', -m * y0))
            if 'puntera' + q in s.HU: P.gira('puntera' + q, ((math.cos(rad(y0)), m * math.sin(rad(y0)), 0), -be))
        if s.extra: s.extra(P, p)
        return P

    def informe(s):
        """Lo que se puede comprobar sin mirar: rodillas, empuje y altura del pie en el aire."""
        k = [s.dobla((s.cadera(i / 40) - s.en(i / 40)[0]).length) for i in range(40)]; return 'vel %.2f m/s | cadera baja %.3f | rodilla al pisar %.0f, carga %.0f, apoyo %.0f, vuelo %.0f | empuje %.0f | libra %.3f | centro %.2f' % (s.vel, s.baja, k[0], max(k[1:9]), min(k[9:18]), max(k), s.dato['empuje'], s.dato['roce'], s.fm)


def brazo_ang(P, q, abre, lleva, codo, sale=35, palma=18, muneca=6, sigue=.5):
    """Brazo por angulos: separado del cuerpo, llevado hacia delante, codo doblado. sale: cuanto apunta el codo hacia fuera. palma: 0 hacia el muslo, 90 hacia atras."""
    m = 1 if q == '.L' else -1; F = Quaternion().slerp(P.giro('pecho'), sigue); u = F @ (giro_('X', -lleva) @ V((m * math.sin(rad(abre)), 0, -math.cos(rad(abre))))); k = F @ V((m * math.sin(rad(sale)), math.cos(rad(sale)), 0)); k = (k - u * k.dot(u)).normalized()
    f = u * math.cos(rad(codo)) - k * math.sin(rad(codo)); d0 = V(P.H['brazo' + q][1]) - V(P.H['brazo' + q][0]); d0 = V((d0.x, 0, d0.z)).normalized(); up0 = V((-m * d0.z, 0, m * d0.x)); B0 = base(d0, up0).transposed()
    P.fija('brazo' + q, base(u, k) @ B0); P.fija('antebrazo' + q, base(f, k) @ B0); o = F @ V((m * math.cos(rad(palma)), -math.sin(rad(palma)), 0)); o = (o - f * o.dot(f)).normalized(); P.fija('mano' + q, base(f * math.cos(rad(muneca)) - o * math.sin(rad(muneca)), o) @ B0); return P


# ---------------------------------------------------------------- telas, pelo y colas
def vuela(HU, fn, dur, cadenas, bucle=True, vel=0.0, choques=(), pares=(), vueltas=4, hz=240, previo=1.6, rafaga=0.0):
    """Hace colgar, retrasarse y chocar a las cadenas de huesos mientras dura un movimiento. Devuelve otra funcion como fn.
    cadenas: [dict(h=[huesos], k=firmeza, c=freno, g=peso, aire=resistencia, r=grosor)]. Con no=[huesos] una cadena atraviesa esas capsulas; con pide=True busca la postura que fn le de a sus propios huesos (si no, la de reposo). choques: [(hueso, a, b, ra, rb)] capsulas en reposo. pares: [(i, j)] cadenas vecinas."""
    nk = max(24, round(dur * 60)); P = [fn((i / nk) % 1 if bucle else i / nk) for i in range(nk + 1)]; if_ = lambda v, n: list(v) + [v[-1]] * (n - len(v)) if isinstance(v, (list, tuple)) else [v] * n
    ini, ant, L, O, ks, cs, gs, ai, gr, niv = [], [], [], [], [], [], [], [], [], []; RA, GA = [], []
    for c in cadenas:
        h = c['h']; n = len(h); p0 = V(HU[h[0]][0]); pa = HU[h[0]][2]; ini.append(len(ant)); RA.append([tuple(x.pos(h[0])) for x in P]); qa = [np.array(x.giro(pa).to_matrix()) for x in P]
        for i, b in enumerate(h):
            ant.append(len(ant) - 1 if i else -1); L.append((V(HU[b][1]) - V(HU[b][0])).length); O.append(tuple(V(HU[b][1]) - p0)); niv.append(i); GA.append([tuple(x.cola(b)) for x in P] if c.get('pide') else np.array(RA[-1]) + np.array(qa) @ np.array(O[-1]))
        ks += if_(c.get('k', 60), n); cs += if_(c.get('c', 6), n); gs += if_(c.get('g', 1), n); ai += if_(c.get('aire', 1.5), n); gr += if_(c.get('r', .02), n)
    N = len(ant); cad = np.array([k for k, c in enumerate(cadenas) for _ in c['h']]); ant, L, O, niv = np.array(ant), np.array(L), np.array(O), np.array(niv); ks, cs, gs, ai, gr = (np.array(x, float)[:, None] for x in (ks, cs, gs, ai, gr)); RA, GA = np.array(RA), np.array(GA)      # cadena (o hueso), muestra, xyz
    CA = np.array([[(tuple(x.punto(b, a_)), tuple(x.punto(b, b_))) for x in P] for b, a_, b_, _, _ in choques]) if choques else None; ra, rb = np.array([c[3] for c in choques]), np.array([c[4] for c in choques]); nm = int(niv.max()) + 1; toca = np.array([[0.0 if c[0] in cadenas[k].get('no', ()) else 1.0 for k in cad] for c in choques])[:, :, None] if choques else None
    PA = [(ini[i] + k, ini[j] + k) for i, j in pares for k in range(min(len(cadenas[i]['h']), len(cadenas[j]['h'])))]; pi, pj = (np.array([a[k] for a in PA], int) for k in (0, 1)); H0 = np.array([tuple(V(HU[c['h'][0]][0])) for c in cadenas]); rest = H0[cad] + O; dp = np.linalg.norm(rest[pi] - rest[pj], axis=1)[:, None] if PA else None

    def muestra(t):      # t en segundos dentro del movimiento
        x = (t / dur % 1 if bucle else min(max(t / dur, 0), 1)) * nk; i = min(int(x), nk - 1); u = x - i; r = RA[:, i] * (1 - u) + RA[:, i + 1] * u; g = GA[:, i] * (1 - u) + GA[:, i + 1] * u; c = CA[:, i] * (1 - u) + CA[:, i + 1] * u if choques else None
        return r[cad], g, c
    dt = 1 / hz; t0 = -dur * (vueltas - 1) if bucle else -previo; pasos = round((dur - t0) * hz); dt = (dur - t0) / pasos; r, G, c = muestra(t0); X = G.copy(); Xa = X.copy(); Ga = G; G9 = np.array([0, 0, -9.8]); sal = []; tg = []; aire = np.array([0, vel, 0.0])
    for paso in range(pasos + 1):
        t = t0 + paso * dt
        if t >= -1e-9 and (not sal or t - tg[-1] >= dur / 96 - 1e-9 or paso == pasos): sal.append(X.copy()); tg.append(t)
        r, G, c = muestra(t + dt); v = (X - Xa) / dt; vg = (G - Ga) / dt; Ga = G; viento = aire + (np.array([.35, 1, .1]) * rafaga * np.sin(TAU * (2 * t / dur) - 2.2 * X[:, :1] - 3 * X[:, 2:3]) if rafaga else 0)
        a = G9 * gs + ks * (G - X) - cs * (v - vg) - ai * (v - viento); Xn = X + v * dt + a * dt * dt; Xa = X
        for it in range(4):
            if PA: d = Xn[pj] - Xn[pi]; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; q = d / l * (l - np.clip(l, dp * .80, dp * 1.18)) * .22; np.add.at(Xn, pi, q); np.add.at(Xn, pj, -q)
            if choques:
                for z in range(len(choques)):
                    A, B = c[z]; e = B - A; w = np.clip(((Xn - A) @ e) / (e @ e), 0, 1)[:, None]; d = Xn - A - e * w; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; R = (ra[z] + (rb[z] - ra[z]) * w) + gr; Xn = Xn + d / l * np.maximum(0, R - l) * toca[z]
                    M = (Xn + np.where(ant[:, None] < 0, r, Xn[ant])) / 2; w = np.clip(((M - A) @ e) / (e @ e), 0, 1)[:, None]; d = M - A - e * w; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; R = (ra[z] + (rb[z] - ra[z]) * w) + gr; Xn = Xn + d / l * np.maximum(0, R - l) * toca[z]
            for z in range(nm):
                b = np.nonzero(niv == z)[0]; o = r[b] if z == 0 else Xn[ant[b]]; d = Xn[b] - o; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; q = d * (1 - L[b][:, None] / l)
                if z and it < 3: Xn[ant[b]] += q * .35; Xn[b] -= q * .65
                else: Xn[b] -= q
        X = Xn
    S, tg = np.array(sal), np.array(tg) / dur; mal = np.abs(S[-1] - S[0]).max(1); error = float(mal.max()); peor = cadenas[int(cad[int(mal.argmax())])]['h'][int(niv[int(mal.argmax())])]
    if bucle: S = S + (S[0] - S[-1])[None] * suave(0, 1, tg)[:, None, None]

    def fn2(p):
        x = p % 1 if bucle else min(max(p, 0), 1); i = int(np.clip(np.searchsorted(tg, x, 'right') - 1, 0, len(tg) - 2)); u = (x - tg[i]) / (tg[i + 1] - tg[i]); Y = S[i] * (1 - u) + S[i + 1] * u; Q = fn(p)
        for k, c in enumerate(cadenas): Q.hacia(c['h'], [V(Y[ini[k] + j]) for j in range(len(c['h']))])
        return Q
    fn2.error, fn2.peor = error, peor; return fn2

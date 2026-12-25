# Posturas por calculo directo: giros por hueso, piernas y brazos por objetivo (donde va el tobillo o la muneca).
# Todos los huesos descansan alineados con el mundo, igual que en Blockbench: un giro de X, Y o Z es el mismo para todos.
from malla import *

EJE = {'X': V((1, 0, 0)), 'Y': V((0, 1, 0)), 'Z': V((0, 0, 1))}


def base(d, f):
    d = V(d).normalized(); f = V(f); f = (f - d * f.dot(d)).normalized(); return Matrix((d, f, d.cross(f))).transposed()


class Pose:
    def __init__(s, HU): s.H = HU; s.q = {}; s.mv = {}; s.es = {}      # es: tamano de los huesos que aparecen y desaparecen (objetos de mano)

    def giro(s, b):
        p = s.H[b][2]; q = s.q.get(b, Quaternion()); return s.giro(p) @ q if p else q

    def pos(s, b):
        h, _, p = s.H[b]; m = V(s.mv.get(b, (0, 0, 0)))
        return V(h) + m if not p else s.pos(p) + s.giro(p) @ (V(h) - V(s.H[p][0]) + m)

    def cola(s, b): h, t, _ = s.H[b]; return s.pos(b) + s.giro(b) @ (V(t) - V(h))

    def punto(s, b, p): return s.pos(b) + s.giro(b) @ (V(p) - V(s.H[b][0]))

    def gira(s, b, *l):
        """Suma giros (eje, grados) en ejes del mundo en reposo."""
        q = s.q.get(b, Quaternion())
        for e, g in l: q = Quaternion(EJE[e] if isinstance(e, str) else V(e).normalized(), rad(g)) @ q
        s.q[b] = q; return s

    def fija(s, b, R):
        """Giro absoluto (ejes del mundo) de un hueso."""
        p = s.H[b][2]; s.q[b] = (s.giro(p).inverted() if p else Quaternion()) @ (R if isinstance(R, Quaternion) else R.to_quaternion())

    def miembro(s, a, b, fin, polo, fr0):
        """Dos huesos hasta un objetivo. polo: hacia donde se dobla. fr0: frente de esos huesos en reposo."""
        A, B, C = V(s.H[a][0]), V(s.H[b][0]), V(s.H[b][1]); l1, l2 = (B - A).length, (C - B).length; o = s.pos(a); t = V(fin) - o; D = max(min(t.length, (l1 + l2) * .9995), abs(l1 - l2) * 1.02); t.normalize()
        x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = math.sqrt(max(l1 * l1 - x * x, 0)); p = V(polo); p = (p - t * p.dot(t)).normalized(); k = o + t * x + p * h; f = o + t * D
        for bu, d0, d1 in ((a, B - A, k - o), (b, C - B, f - k)): s.fija(bu, base(d1, p) @ base(d0, fr0).transposed())
        return k, f

    def pierna(s, q, fin, polo, giro=0.0, punta=0.0, lado=0.0):
        r = s.miembro('muslo' + q, 'pierna' + q, fin, polo, (0, -1, 0)); s.fija('pie' + q, Quaternion((0, 0, 1), rad(giro)) @ Quaternion((1, 0, 0), rad(punta)) @ Quaternion((0, 1, 0), rad(lado))); return r

    def brazo(s, q, fin, polo, dedos=None, dorso=None):
        """polo: hacia donde apunta el codo. dedos y dorso: hacia donde miran los dedos y el dorso de la mano."""
        d0 = V(s.H['brazo' + q][1]) - V(s.H['brazo' + q][0]); d0 = V((d0.x, 0, d0.z)).normalized(); m = 1 if q == '.L' else -1; up0 = V((-m * d0.z, 0, m * d0.x))
        r = s.miembro('brazo' + q, 'antebrazo' + q, fin, polo, up0)
        if dedos is not None: s.fija('mano' + q, base(dedos, dorso) @ base(d0, up0).transposed())
        return r

    def cadena(s, nombres, ang, fuera, lado=0):
        """Balancea una cadena: ang = [(hacia fuera, de lado)...] en grados, uno por hueso."""
        o = V(fuera).normalized(); k = V((0, 0, -1)).cross(o)
        for n, (a, b) in zip(nombres, ang): s.gira(n, (o, b), (k, a))

    def hacia(s, nombres, puntos, mundo=False):
        """Orienta una cadena para que vaya pasando por esos puntos. El giro es el mas corto medido desde el hueso padre (o desde el mundo)."""
        for n, p in zip(nombres, puntos):
            h, t, pa = s.H[n]; d0 = V(t) - V(h); d1 = V(p) - s.pos(n)
            if mundo: s.fija(n, d0.rotation_difference(d1))
            else: s.q[n] = d0.rotation_difference(s.giro(pa).inverted() @ d1 if pa else d1)

    def copia(s): c = Pose(s.H); c.q = {k: q.copy() for k, q in s.q.items()}; c.mv = dict(s.mv); return c


def cabeza_a(P, giro, cabeceo, ladeo=0, cuello=.45):
    """Orienta la cabeza en absoluto y reparte parte del giro en el cuello."""
    R = Quaternion((0, 0, 1), rad(giro)) @ Quaternion((1, 0, 0), rad(cabeceo)) @ Quaternion((0, 1, 0), rad(ladeo)); P.fija('cuello', P.giro('pecho').slerp(R, cuello)); P.fija('cabeza', R)


def mezcla(a, b, t):
    """Mezcla dos posturas escritas con numeros (ver arma). Lo que falte en una vale cero."""
    def m(x, y):
        if isinstance(x, dict) or isinstance(y, dict): x, y = x or {}, y or {}; return {k: m(x.get(k), y.get(k)) for k in {**x, **y}}
        if x is None: x = tuple(0 for _ in y) if isinstance(y, tuple) else 0
        if y is None: y = tuple(0 for _ in x) if isinstance(x, tuple) else 0
        return tuple(m(i, j) for i, j in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * t
    return m(a, b)


def arma(HU, e, dedos=None):
    """Monta una postura a partir de numeros; asi se mezclan posturas sin que los pies resbalen.
    cad: cadera; cadR, torR, pecR: giros XYZ; cab: giro, cabeceo y ladeo; h: hombro; p: tobillo x y z, giro, punta, puntera; k: rodilla hacia;
    m: muneca desde el hombro; c: codo hacia; d, o: hacia donde miran los dedos y el dorso; f: lo que pida dedos(P, lado, ...); mas: giros de otros huesos."""
    P = Pose(HU); P.mv['cadera'] = e['cad']; g = lambda b, t: P.gira(b, *zip('XYZ', t)); g('cadera', e.get('cadR', (0, 0, 0))); g('torso', e.get('torR', (0, 0, 0))); g('pecho', e.get('pecR', (0, 0, 0))); cabeza_a(P, *e.get('cab', (0, 0, 0)))
    for q in ('.L', '.R'):
        g('hombro' + q, e.get('h' + q, (0, 0, 0))); x = (*e['p' + q], 0, 0, 0)[:6]; P.pierna(q, x[:3], e['k' + q], giro=x[3], punta=x[4])
        if x[5]: P.gira('puntera' + q, ('X', -x[5]))
        P.brazo(q, P.pos('brazo' + q) + V(e['m' + q]), e['c' + q], dedos=e['d' + q], dorso=e['o' + q])
        if dedos: dedos(P, q, *e.get('f' + q, ()))
    for b, t in e.get('mas', {}).items(): g(b, t)
    return P


def guion(T, suaviza=None):
    """Movimiento por posturas clave: T = [(momento, postura, entrada)]. entrada: 'suave', 'golpe' (acelera) o 'frena'."""
    F = {'suave': lambda u: u * u * (3 - 2 * u), 'golpe': lambda u: u ** 2.2, 'frena': lambda u: 1 - (1 - u) ** 2.4, 'igual': lambda u: u}
    def f(p):
        for (t0, a, _), (t1, b, m) in zip(T, T[1:]):
            if p <= t1: return mezcla(a, b, F[m]((p - t0) / (t1 - t0)))
        return T[-1][1]
    return f


def mezcla_pose(A, B, t):
    """Pose intermedia, hueso por hueso."""
    P = Pose(A.H)
    for b in A.H:
        qa, qb = A.q.get(b, Quaternion()), B.q.get(b, Quaternion()); P.q[b] = qa.slerp(qb, t); ma, mb = V(A.mv.get(b, (0, 0, 0))), V(B.mv.get(b, (0, 0, 0))); P.mv[b] = tuple(ma.lerp(mb, t))
    return P


S_ = lambda x: math.sin(TAU * x)
C_ = lambda x: math.cos(TAU * x)

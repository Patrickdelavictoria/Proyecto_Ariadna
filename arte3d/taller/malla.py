# Piezas comunes de los personajes 3D de Ariadna: geometria por facetas, colores y pintura.
# En el taller el personaje mira a -Y, Z es arriba, su izquierda es +X y 1 unidad = 1 metro.
import math
import numpy as np
from mathutils import Vector, Matrix, Quaternion

V = Vector; TAU = math.tau; rad = math.radians


# ---------------------------------------------------------------- numeros
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def lin(h):
    c = srgb(h) if isinstance(h, str) else np.asarray(h, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def pchip(ctrl, xs):
    """Interpola una tabla (x, a, b...) sin pasarse de los valores."""
    c = np.array(ctrl, float); x, v = c[:, 0], c[:, 1:]; h = np.diff(x)[:, None]; d = np.diff(v, axis=0) / h; m = np.zeros_like(v)
    a, b = d[:-1], d[1:]; m[1:-1] = np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0); m[0], m[-1] = d[0], d[-1]
    xs = np.atleast_1d(np.asarray(xs, float)); i = np.clip(np.searchsorted(x, xs, 'right') - 1, 0, len(x) - 2); H = h[i]; s = np.clip((xs - x[i])[:, None] / H, 0, 1)
    return (2 * s ** 3 - 3 * s ** 2 + 1) * v[i] + (s ** 3 - 2 * s ** 2 + s) * H * m[i] + (-2 * s ** 3 + 3 * s ** 2) * v[i + 1] + (s ** 3 - s ** 2) * H * m[i + 1]


def curva(pts, m):
    """m puntos repartidos sobre una curva suave que pasa por pts (reparto por indice)."""
    c = np.array([tuple(p) for p in pts], float); t = np.arange(len(c)); d = np.gradient(c, axis=0); T = np.linspace(0, len(c) - 1, m); out = []
    for x in T:
        i = int(min(max(math.floor(x), 0), len(c) - 2)); s = x - i
        out.append(V((2 * s ** 3 - 3 * s ** 2 + 1) * c[i] + (s ** 3 - 2 * s ** 2 + s) * d[i] + (-2 * s ** 3 + 3 * s ** 2) * c[i + 1] + (s ** 3 - s ** 2) * d[i + 1]))
    return out


def reparte(pts, m):
    """Los mismos puntos de una linea, vueltos a repartir a distancias iguales."""
    P = [V(p) for p in pts]; L = [0.0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    out = []
    for k in range(m):
        x = L[-1] * k / (m - 1); i = min(max(int(np.searchsorted(L, x, 'right')) - 1, 0), len(P) - 2); out.append(P[i].lerp(P[i + 1], min(1, (x - L[i]) / max(L[i + 1] - L[i], 1e-9))))
    return out


def se(a, rx, ry, n=2.0):
    """Punto de una elipse cuadrada. a=0 al frente; positivo hacia su izquierda."""
    c, s = math.cos(a), math.sin(a); p = 2 / n
    return rx * math.copysign(abs(s) ** p, s), -ry * math.copysign(abs(c) ** p, c)


def mez(*l):
    """Mezcla de huesos (nombre, peso) que suma 1."""
    r = {}
    for b, x in l:
        if x > 1e-4: r[b] = r.get(b, 0) + float(x)
    t = sum(r.values()); return {b: x / t for b, x in r.items()}


# ---------------------------------------------------------------- malla
class Malla:
    """Caras de colores. Cada cara recuerda su pieza (nombre que se ve en Blockbench), si es lisa o plana y su color.
    Un color es el nombre de una muestra de la paleta; None quiere decir que la cara usa la pintura (uv)."""

    def __init__(s):
        s.v, s.w, s.li, s.f, s.mat, s.uv, s.fp = [], [], [], [], [], [], []
        s.pieza, s.liso, s.linea = 'cuerpo', False, 1.0      # linea: grosor del contorno, 1 normal

    def vert(s, p, w): s.v.append(tuple(p)); s.w.append(w); s.li.append(s.linea); return len(s.v) - 1

    def mete(s, q, mat, uv=None): s.f.append(tuple(q)); s.mat.append(mat); s.uv.append(uv); s.fp.append((s.pieza, s.liso))

    def tubo(s, an, peso, mat, tapa0=True, tapa1=True, uvf=None, uvc=None):
        """Anillos de puntos unidos. mat: color, o funcion (fila, columna) -> color. uvf: punto, fila, columna -> uv. uvc: fila y columna de un cuadro -> sus cuatro uv, para dibujos que se repiten."""
        M, N = len(an), len(an[0]); f0 = len(s.f); cc = [sum((V(p) for p in r), V((0, 0, 0))) / N for r in an]
        ix = [[s.vert(p, peso(V(p), i, j)) for j, p in enumerate(r)] for i, r in enumerate(an)]; mf = mat if callable(mat) else (lambda i, j: mat); signo = 0
        u_ = (lambda p, i, j: uvf(p, i, j)) if uvf else (lambda *_: None)
        for i in range(M - 1):
            for j in range(N):
                k = (j + 1) % N; q = (ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]); a, b, c, d = (V(s.v[x]) for x in q); n = (c - a).cross(d - b)
                signo += n.dot((a + b + c + d) / 4 - (cc[i] + cc[i + 1]) / 2); s.mete(q, mf(i, j), uvc and uvc(i, j) or [u_(a, i, j), u_(b, i, j + 1), u_(c, i + 1, j + 1), u_(d, i + 1, j)])
        for lado, on, i in ((0, tapa0, 0), (1, tapa1, M - 1)):
            if not on: continue
            if N <= 4:      # tapa chica: una sola cara
                q = ix[i][::-1] if lado == 0 else ix[i]; o = range(N)[::-1] if lado == 0 else range(N); s.mete(q, mf(min(i, M - 2), 0), [u_(V(s.v[ix[i][j]]), i, j) for j in o]); continue
            c = s.vert(cc[i], peso(cc[i], i, 0))
            for j in range(N):
                k = (j + 1) % N; t = (ix[i][k], ix[i][j], c) if lado == 0 else (ix[i][j], ix[i][k], c)
                s.mete(t, mf(min(i, M - 2), j), [u_(V(s.v[t[0]]), i, j + 1 - lado), u_(V(s.v[t[1]]), i, j + lado), u_(cc[i], i, j)])
        if signo < 0:
            for q in range(f0, len(s.f)): s.f[q] = s.f[q][::-1]; s.uv[q] = s.uv[q][::-1]
        return ix

    def esfera(s, c, r, peso, mat, ejes=None, seg=10, ani=7, forma=None, **k):
        ex, ey, ez = ejes or (V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))); an = []
        r = r if isinstance(r, (tuple, list)) else (r, r, r)
        for i in range(ani):
            e = rad(-84 + 168 * i / (ani - 1)); fila = []
            for j in range(seg):
                f = TAU * j / seg; x, y, z = math.cos(f) * math.cos(e), math.sin(f) * math.cos(e), math.sin(e)
                if forma: x, y, z = forma(x, y, z)
                fila.append(V(c) + ex * (x * r[0]) + ey * (y * r[1]) + ez * (z * r[2]))
            an.append(fila)
        return s.tubo(an, peso, mat, **k)

    def manguera(s, pts, radios, peso, mat, seg=8, plano=1.0, eje=None, fase=0.0, **k):
        """Tubo a lo largo de una linea. radios: uno por punto (o par ancho, grueso)."""
        an = []; n = len(pts); ref = V(eje or (0, 1, 0))
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); b = ref - t * ref.dot(t)
            if b.length < 1e-3: b = V((1, 0, 0)) - t * t.x
            b.normalize(); c = t.cross(b); r = radios[i] if isinstance(radios, (list, tuple, np.ndarray)) else radios; ra, rb = (r if isinstance(r, (tuple, list, np.ndarray)) else (r, r * plano))
            an.append([p + b * (math.cos(TAU * j / seg + fase) * ra) + c * (math.sin(TAU * j / seg + fase) * rb) for j in range(seg)])
        return s.tubo(an, peso, mat, **k)

    def mechon(s, pts, fuera, ancho, alto, peso, mat, sec=None, punta=.04, lleno=(.55, .30), afila=1.9, **k):
        """Mechon de pelo con lomo y punta. fuera: hacia donde mira el lomo (un vector o uno por punto).
        ancho y alto: medio ancho y alto del lomo. lleno: grosor al nacer y donde llega a todo su ancho. sec: perfil (de -1 a 1, altura)."""
        SEC = sec or ((-1, 0), (-.42, .80), (.16, 1), (1, 0), (.1, -.45)); n = len(pts); an = []; P = [V(p) for p in pts]; O = fuera if isinstance(fuera, list) else [fuera] * n
        for i, p in enumerate(P):
            t = i / (n - 1); tg = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); o = V(O[i]); o = (o - tg * o.dot(tg)).normalized(); l = tg.cross(o)
            g = (lleno[0] + (1 - lleno[0]) * float(suave(0, lleno[1], t))) * ((1 - t ** afila) ** .85 * (1 - punta) + punta); an.append([p + l * (a * ancho * g) + o * (b * alto * g) for a, b in SEC])
        return s.tubo(an, peso, mat, **k)

    def cara(s, q, mat, hacia, uv=None):
        """Poligono orientado para que mire hacia el vector dado."""
        p = [V(s.v[i]) for i in q]; n = V((0, 0, 0))
        for k in range(1, len(p) - 1): n += (p[k] - p[0]).cross(p[k + 1] - p[0])
        uv = uv or [None] * len(q)
        if n.dot(hacia) < 0: q, uv = q[::-1], uv[::-1]
        s.mete(q, mat, list(uv))

    def lamina(s, G, grosor, peso, mats, signo=1, uvf=None, pegado=None, abierto=(), facetas=None, uvc=None, uvd=None):
        """Hoja abierta con grosor. mats = fuera, dentro, canto (color o funcion de fila y columna).
        pegado: filas de puntos ya creadas (fuera, dentro) que hacen de primera fila. abierto: filas sin canto.
        facetas = (umbral, semilla, cresta): parte los cuadros torcidos por la misma diagonal en las dos caras; si no, la de dentro asoma por fuera.
        uvc y uvd: fila y columna de un cuadro -> sus cuatro uv, por fuera y por dentro."""
        M, N = len(G), len(G[0]); P = [[V(p) for p in r] for r in G]; mats = (mats,) * 3 if isinstance(mats, str) or callable(mats) else mats
        fu, de, ca = [(m if callable(m) else (lambda i, j, m=m: m)) for m in mats]; n = [[None] * N for _ in range(M)]
        for i in range(M):
            for j in range(N): a = P[min(i + 1, M - 1)][j] - P[max(i - 1, 0)][j]; b = P[i][min(j + 1, N - 1)] - P[i][max(j - 1, 0)]; n[i][j] = a.cross(b).normalized() * signo
        g = grosor if callable(grosor) else (lambda i, j: grosor); F, D = [], []
        for i in range(M):
            if i == 0 and pegado: F.append(list(pegado[0])); D.append(list(pegado[1])); continue
            F.append([s.vert(P[i][j], peso(P[i][j], i, j)) for j in range(N)]); D.append([s.vert(P[i][j] - n[i][j] * g(i, j), peso(P[i][j], i, j)) for j in range(N)])
        uv = (lambda i, j: uvf(P[i][j], i, j)) if uvf else (lambda i, j: None); gf = np.random.default_rng(facetas[1]) if facetas else None
        for i in range(M - 1):
            for j in range(N - 1):
                k = ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)); h = n[i][j] + n[i + 1][j + 1] + n[i][j + 1] + n[i + 1][j]; u = uvc and uvc(i, j) or [uv(*x) for x in k]; ud = uvd and uvd(i, j) or u
                T = ((0, 1, 2, 3),)
                if facetas:
                    a, b, c, d = (P[x][y] for x, y in k); n1, n2 = (b - a).cross(c - a), (c - a).cross(d - a)
                    if min(n1.length, n2.length) > 1e-9 and n1.angle(n2) > facetas[0]: lomo = (d - a).dot(n1) * (1 if n1.dot(h) > 0 else -1) < 0; T = ((0, 1, 2), (0, 2, 3)) if lomo == (gf.random() < facetas[2]) else ((0, 1, 3), (1, 2, 3))
                for t in T: s.cara([F[k[x][0]][k[x][1]] for x in t], fu(i, j), h, [u[x] for x in t]); s.cara([D[k[x][0]][k[x][1]] for x in t], de(i, j), -h, [ud[x] for x in t])
        for i in range(M - 1):
            for j, o in ((0, 1), (N - 1, N - 2)): s.cara([F[i][j], F[i + 1][j], D[i + 1][j], D[i][j]], ca(i, j), P[i][j] - P[i][o])
        for j in range(N - 1):
            for i, o in ((0, 1), (M - 1, M - 2)):
                if i not in abierto: s.cara([F[i][j], F[i][j + 1], D[i][j + 1], D[i][j]], ca(i, j), P[i][j] - P[o][j])
        return F, D

    def lazo(s, pts, nor, r, peso, mat, seg=4, rb=None, giro=.785):
        """Tubo cerrado sobre si mismo: eslabones, hebillas y aros."""
        n = len(pts); nor = V(nor).normalized(); L = []; an = []
        for i, p in enumerate(pts):
            t = (pts[(i + 1) % n] - pts[i - 1]).normalized(); c = t.cross(nor).normalized(); fila = [p + c * (math.cos(TAU * k / seg + giro) * r) + nor * (math.sin(TAU * k / seg + giro) * (rb or r)) for k in range(seg)]
            an.append(fila); L.append([s.vert(q, peso(q, i, k)) for k, q in enumerate(fila)])
        for i in range(n):
            a = (i + 1) % n
            for k in range(seg): b = (k + 1) % seg; m = (an[i][k] + an[i][b] + an[a][k] + an[a][b]) / 4; s.cara([L[i][k], L[i][b], L[a][b], L[a][k]], mat, m - (pts[i] + pts[a]) / 2)

    def placa(s, cont, c, ex, ey, ez, grosor, peso, mat, bisel=.12, alto=1.35, atras=True):
        """Placa con contorno 2D (cont: puntos x, y): canto recto y cara biselada."""
        c, ex, ey, ez = V(c), V(ex), V(ey), V(ez); P = lambda x, y, z: c + ex * x + ey * y + ez * z; an = [[P(x, y, 0) for x, y in cont], [P(x, y, grosor) for x, y in cont]]
        if bisel: an.append([P(x * (1 - bisel), y * (1 - bisel), grosor * alto) for x, y in cont])
        return s.tubo(an, peso, mat, tapa0=atras)

    def caja(s, c, ex, ey, ez, t, peso, mat, bisel=0.0):
        """Caja de medios lados t; bisel achica la cara de afuera (+ez)."""
        c, ex, ey, ez = V(c), V(ex), V(ey), V(ez); k = 1 - bisel; q = lambda z, g: [c + ex * (x * t[0] * g) + ey * (y * t[1] * g) + ez * (z * t[2]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return s.tubo([q(-1, 1), q(1, k)], peso, mat)

    def facetar(s, f0=0, umbral=.10, semilla=1, cresta=.62):
        """Parte en dos los cuadros que no son planos: asi salen las facetas irregulares."""
        g = np.random.default_rng(semilla); n = [x[:f0] for x in (s.f, s.mat, s.uv, s.fp)]
        for q, qm, qu, qp in zip(s.f[f0:], s.mat[f0:], s.uv[f0:], s.fp[f0:]):
            if len(q) == 4 and not qp[1]:
                a, b, c, d = (V(s.v[i]) for i in q); n1, n2 = (b - a).cross(c - a), (c - a).cross(d - a)
                if min(n1.length, n2.length) > 1e-9 and n1.angle(n2) > umbral:
                    lomo = (d - a).dot(n1) < 0; ac = lomo if g.random() < cresta else not lomo
                    for t in (((0, 1, 2), (0, 2, 3)) if ac else ((0, 1, 3), (1, 2, 3))):
                        for l, x in zip(n, (tuple(q[i] for i in t), qm, [qu[i] for i in t], qp)): l.append(x)
                    continue
            for l, x in zip(n, (q, qm, qu, qp)): l.append(x)
        s.f, s.mat, s.uv, s.fp = n

    def cuenta(s): return len(s.v), sum(len(q) - 2 for q in s.f)


# ---------------------------------------------------------------- pintura
class Zona:
    """Trozo de la imagen para una pieza hecha de filas y columnas de puntos. r = x0, y0, x1, y1 en pixeles, desde abajo."""
    PAD = 2.5

    def __init__(s, T, r, G, cerrado, rampa=None, nombre=None):
        s.T, s.r, s.G, s.cer, s.rampa, s.nombre = T, r, G, cerrado, rampa, nombre; s.M, s.N = len(G), len(G[0]); s.C = s.N if cerrado else s.N - 1

    def uv(s, p, i, j):
        x0, y0, x1, y1 = s.r; q = s.PAD; return (x0 + q + (x1 - x0 - 2 * q) * j / s.C, y0 + q + (y1 - y0 - 2 * q) * i / (s.M - 1))

    def puntos(s):
        """Posicion 3D de cada pixel. Deja tambien I y J (fila y columna, con decimales) y sl (donde se pega)."""
        x0, y0, x1, y1 = s.r; w, h = x1 - x0, y1 - y0; A = np.array([[tuple(p) for p in r] for r in s.G]); q = s.PAD
        f = lambda n: np.clip((np.arange(n) + .5 - q) / (n - 2 * q), 0, 1)
        fi = f(h) * (s.M - 1); i = np.minimum(fi.astype(int), s.M - 2); a = (fi - i)[:, None, None]; fj = f(w) * s.C; j = np.minimum(fj.astype(int), s.C - 1); b = (fj - j)[None, :, None]; k = (j + 1) % s.N
        Q = (A[i][:, j] * (1 - b) + A[i][:, k] * b) * (1 - a) + (A[i + 1][:, j] * (1 - b) + A[i + 1][:, k] * b) * a
        s.sl = (slice(y0, y1), slice(x0, x1)); s.J = np.broadcast_to(fj[None, :], (h, w)); s.I = np.broadcast_to(fi[:, None], (h, w)); return Q[..., 0], Q[..., 1], Q[..., 2]


def tinta(C, m, c, a=1.0):
    m = (np.clip(m, 0, 1) * a)[..., None]; return C * (1 - m) + (srgb(c) if isinstance(c, str) else np.asarray(c)) * m


def borde(D, px=0.0):
    """Relleno donde D > 0. El filo mide lo que un punto de la imagen en ese sitio: ni dientes ni manchas."""
    if D.ndim < 2 or min(D.shape) < 3: return np.clip(.5 + D / max(px, 1e-9), 0, 1)
    a, b = np.gradient(D); return np.clip(.5 + D / np.maximum(np.hypot(a, b) * 1.1, 1e-7), 0, 1)


def trazo(X, Y, pts, w0, w1=None, px=.0012, punta=(.0, .0)):
    """Pincelada con grosor que cambia: w0 en el centro, afinada en las puntas."""
    P = [np.array(p, float) for p in pts]; L = [0.0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + float(np.hypot(*(b - a))))
    M = np.full_like(X, -1e9); T = L[-1]
    for k, (a, b) in enumerate(zip(P, P[1:])):
        d = b - a; n = d.dot(d) + 1e-12; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / n, 0, 1)
        q = np.hypot(X - a[0] - d[0] * t, Y - a[1] - d[1] * t); u = (L[k] + t * (L[k + 1] - L[k])) / T
        if w1 is None: w = w0 * np.sqrt(np.clip(np.minimum((u + punta[0]) / .45, (1 - u + punta[1]) / .55), 0, 1))
        else: w = w0 + (w1 - w0) * u
        M = np.maximum(M, w - q)
    return borde(M, px)


def poligono(X, Y, pts, px=.0012):
    """Relleno de un poligono cualquiera, con borde suave."""
    P = [np.array(p, float) for p in pts]; D = np.full_like(X, 1e9); C = np.zeros(X.shape, bool)
    for a, b in zip(P, P[1:] + P[:1]):
        d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / (d.dot(d) + 1e-12), 0, 1)
        D = np.minimum(D, np.hypot(X - a[0] - d[0] * t, Y - a[1] - d[1] * t))
        if abs(b[1] - a[1]) > 1e-12: C ^= ((a[1] > Y) != (b[1] > Y)) & (X < (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0])
    return borde(np.where(C, D, -D), px)


def elipse(X, Y, c, rx, ry, px=.0012): return borde((1 - np.hypot((X - c[0]) / rx, (Y - c[1]) / ry)) * min(rx, ry), px)


def curva2(pts, m=24):
    """Curva 2D suave (Catmull-Rom) por los puntos dados: para ojos, labios y mechones pintados."""
    return [(p.x, p.y) for p in curva([(x, y, 0) for x, y in pts], m)]

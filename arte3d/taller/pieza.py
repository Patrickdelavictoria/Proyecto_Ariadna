# Muebles, maquinas y trastos del escenario. Medidas en metros: la casilla mide 1, el suelo es z = 0 y el frente mira a -Y.
# Cada cara se pinta a su tamano real, recibe la sombra que le hacen las demas y todo queda en una sola imagen, que se repinta en Blockbench.
# Una parte cuyo nombre empieza por «luz» brilla sola y una que empieza por «vidrio» deja ver a traves.
import base64, hashlib, json, os, sys, uuid, zlib
import bmesh
from mathutils.bvhtree import BVHTree
from malla import *
from personaje import png, torcido, ID, PX, RAIZ

HUELLAS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'huellas.json')
PAD = 2; CEL = 6      # pixeles de margen de cada cara y lado de las muestras de los cantos
SOMBRA = srgb('#5d4468')      # hacia donde se van los rincones: el violeta de las sombras de los personajes
CARAS = {(1, -1): 'f', (1, 1): 'b', (0, -1): 'l', (0, 1): 'r', (2, 1): 't', (2, -1): 'u'}      # frente, atras, izquierda, derecha, arriba, abajo


def azar2(a, b, s): x = np.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return x - np.floor(x)


def ruido(X, Y, s=0):
    i, j = np.floor(X), np.floor(Y); f, g = X - i, Y - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    return (azar2(i, j, s) * (1 - f) + azar2(i + 1, j, s) * f) * (1 - g) + (azar2(i, j + 1, s) * (1 - f) + azar2(i + 1, j + 1, s) * f) * g


def nubes(X, Y, s=0, n=3):
    """Ruido suave de 0 a 1, con detalle a varias escalas."""
    r = sum(ruido(X * 2 ** k, Y * 2 ** k, s + k * 9) * .5 ** k for k in range(n)); return r / (2 - .5 ** (n - 1))


def tono(c, k): return np.clip((srgb(c) if isinstance(c, str) else np.asarray(c)) * k, 0, 1)


class Mat:
    """Un material: su color, como se pinta una cara y como quedan los cantos, que son lo que mas roce recibe."""
    def __init__(s, base, fn=None, canto=1.16, orilla=.09): s.base, s.fn, s.canto, s.orilla = srgb(base) if isinstance(base, str) else base, fn, canto, orilla


# ---------- materiales
def madera(base='#7a4a2c', veta=1., tablas=0, canto=1.2):
    """tablas: ancho de cada tabla, 0 si es una sola pieza."""
    def f(c):
        a, b = (c.X, c.Y) if c.w >= c.h else (c.Y, c.X); s = c.s; t = 0
        if tablas: k = np.floor((b + 9) / tablas + .5 * 0); q = (b + 9) / tablas - k; t = azar2(k, k * 0 + 3, s); a = a + t * 7
        o = nubes(a * 1.6, b * 7, s) * .05; v = nubes(a * 2.2, (b + o) * 46, s + 3, 2); n = np.abs(((b + o * 1.6) * 21 + nubes(a * .9, b * 3, s + 7) * 2.2) % 1 - .5) * 2
        k = .90 + (.20 * v + .10 * (1 - suave(0, .16, n)) * -1 + .05) * veta
        if tablas: k = k * (.92 + .16 * t) * (1 - .45 * (1 - suave(.0, .05, np.minimum(q, 1 - q))))
        return c.base * k[..., None]
    return Mat(base, f, canto)


def metal(base='#8b9097', oxido=0., canto=1.2):
    def f(c):
        k = .95 + .08 * nubes(c.X * 3, c.Y * 3, c.s) + .05 * (c.Y / max(c.h, .01)); r = nubes(c.X * 90, c.Y * 2.2, c.s + 4, 2); C = c.base * (k + .035 * (r - .5))[..., None]
        if oxido:
            m = nubes(c.X * 9, c.Y * 9, c.s + 8, 4); z = suave(.80 - oxido * .34, .90 - oxido * .34, m + .22 * np.exp(-c.D / .02) + .16 * suave(.0, -.5, c.Y / max(c.h, .01)))
            C = tinta(C, z * .9, '#7c4527'); C = tinta(C, suave(.72, .86, m) * z, '#a8653a')
        return C
    return Mat(base, f, canto)


def tela(base='#8f3f42', costura=.018, canto=1.14):
    def f(c):
        k = .93 + .12 * nubes(c.X * 5, c.Y * 5, c.s) + .05 * (azar2(np.floor(c.X * 170), np.floor(c.Y * 170), c.s) - .5); C = c.base * k[..., None]
        if costura and min(c.w, c.h) > costura * 5: C = tinta(C, borde(.0022 - np.abs(c.D - costura), c.px) * (np.sin((c.X + c.Y) * 260) > -.4), tono(c.base, .66)); C = tinta(C, borde(.004 - np.abs(c.D - costura * .55), c.px), tono(c.base, 1.18), .5)
        return C
    return Mat(base, f, canto, .05)


def carton(base='#b98654', canto=1.2):
    def f(c):
        k = .95 + .08 * nubes(c.X * 4, c.Y * 4, c.s) + .018 * np.sin(c.X * 520); C = c.base * k[..., None]; return tinta(C, suave(.60, .78, nubes(c.X * 3 + 5, c.Y * 3, c.s + 2)), tono(c.base, .86), .5)
    return Mat(base, f, canto, .12)


def plastico(base='#2f3440', canto=1.35, brillo=.10):
    def f(c): return c.base * (.97 + .05 * nubes(c.X * 3, c.Y * 3, c.s) + brillo * suave(.03, .0, np.abs(c.X * .7 + c.Y - c.h * .12) - .02) * (min(c.w, c.h) > .12))[..., None]
    return Mat(base, f, canto, .08)


def liso(base, canto=1.12): return Mat(base, lambda c: c.base * (.97 + .05 * nubes(c.X * 6, c.Y * 6, c.s))[..., None], canto, .05)


def papel(base='#efe9d6'):
    def f(c):
        C = c.base * (.96 + .05 * nubes(c.X * 9, c.Y * 9, c.s))[..., None]
        if min(c.w, c.h) > .05: q = (c.Y + c.h) / .014; C = tinta(C, (np.abs(q % 1 - .5) < .18) * (c.D > .016) * (azar2(np.floor(q), 0 * q, c.s) * 1.1 > (c.X / c.w + .5)), '#8d8a8f', .55)
        return C
    return Mat(base, f, 1.02, .0)


# ---------- lienzo: una cara (o una tira de caras) puesta en plano
class Isla:
    def __init__(s, mat, polis): s.mat, s.polis, s.pinta = mat, polis, []      # polis: [(puntos 3D, puntos 2D, normal)]

    def pon(s, f): s.pinta.append(f); return s

    def mide(s): q = np.concatenate([np.array(p[1]) for p in s.polis]); s.q0, s.q1 = q.min(0), q.max(0); s.w, s.h = s.q1 - s.q0


class Lienzo:
    def __init__(s, isla, px, semilla, cerrada):
        n = lambda k: max(1, math.ceil(k / px)) + 2 * PAD; s.px, s.s, s.w, s.h, s.base = px, semilla, isla.w, isla.h, isla.mat.base; w, h = n(isla.w), n(isla.h)
        x = (np.arange(w) + .5 - w / 2) * px; y = (np.arange(h) + .5 - h / 2) * px; s.X, s.Y = np.meshgrid(x, y); m = (isla.q0 + isla.q1) / 2; s.D = np.full(s.X.shape, 1e9); fuera = np.full(s.X.shape, 1e9); s.P = np.zeros((*s.X.shape, 3)); s.N = np.zeros((*s.X.shape, 3))
        lados = {}
        for p3, p2, no in isla.polis:      # los lados que comparten dos caras no son borde
            for a, b in zip(p2, [*p2[1:], p2[0]]): k = tuple(sorted((tuple(np.round(a, 4)), tuple(np.round(b, 4))))); lados[k] = lados.get(k, 0) + 1
        for p3, p2, no in isla.polis:
            q = np.array(p2) - m; ar = sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(q, np.roll(q, -1, 0))); f = np.full(s.X.shape, -1e9)
            for a, b in zip(q, np.roll(q, -1, 0)): d = b - a; l = math.hypot(*d) or 1; f = np.maximum(f, ((s.X - a[0]) * d[1] - (s.Y - a[1]) * d[0]) / l * (1 if ar > 0 else -1))
            A = np.array([[*u, 1] for u in q]); T, *_ = np.linalg.lstsq(A, np.array([tuple(v) for v in p3]), rcond=None); g = f < fuera; fuera = np.where(g, f, fuera); s.P[g] = (np.stack([s.X, s.Y, np.ones_like(s.X)], -1) @ T)[g]; s.N[g] = tuple(no)
            for a, b in zip(q, np.roll(q, -1, 0)):
                if lados[tuple(sorted((tuple(np.round(a + m, 4)), tuple(np.round(b + m, 4)))))] > 1: continue
                if cerrada and abs(a[0] - b[0]) < 1e-6 and abs(abs(a[0]) - s.w / 2) < 1e-4: continue
                d = b - a; t = np.clip(((s.X - a[0]) * d[0] + (s.Y - a[1]) * d[1]) / (d.dot(d) + 1e-12), 0, 1); s.D = np.minimum(s.D, np.hypot(s.X - a[0] - d[0] * t, s.Y - a[1] - d[1] * t))
        s.C = np.broadcast_to(s.base, (*s.X.shape, 3)).copy(); s.F = fuera

    def tinta(s, m, c, a=1.): s.C = tinta(s.C, m, c, a); return s

    def caja(s, x0, y0, x1, y1, c, a=1., r=0.):
        """Rectangulo de esquina a esquina, en metros desde el centro. r: esquinas redondas."""
        dx, dy = np.abs(s.X - (x0 + x1) / 2) - abs(x1 - x0) / 2 + r, np.abs(s.Y - (y0 + y1) / 2) - abs(y1 - y0) / 2 + r; return s.tinta(np.clip(.5 - (np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r) / s.px, 0, 1), c, a)

    def marco(s, x0, y0, x1, y1, g, c, a=1.):
        dx, dy = np.abs(s.X - (x0 + x1) / 2) - abs(x1 - x0) / 2, np.abs(s.Y - (y0 + y1) / 2) - abs(y1 - y0) / 2; return s.tinta(np.clip(.5 - (np.abs(np.maximum(dx, dy) + g / 2) - g / 2) / s.px, 0, 1), c, a)

    def elipse(s, x, y, rx, ry, c, a=1.): return s.tinta(np.clip(.5 + (1 - np.hypot((s.X - x) / rx, (s.Y - y) / ry)) * min(rx, ry) / s.px, 0, 1), c, a)

    def linea(s, pts, g, c, a=1.): return s.tinta(trazo(s.X, s.Y, pts, g / 2, g / 2, s.px), c, a)

    def poli(s, pts, c, a=1.): return s.tinta(poligono(s.X, s.Y, pts, s.px), c, a)

    def nubes(s, e, k=0, n=3): return nubes(s.X * e, s.Y * e, s.s + 31 + k, n)


# ---------- la pieza
class Pieza:
    def __init__(s, nombre, titulo, T=256, tope=330, suelo=True, afuera=.45):
        """T: lado de la imagen. tope: pixeles por metro que no hace falta pasar. afuera: hasta donde llega la sombra de una parte sobre otra."""
        s.nombre, s.titulo, s.T, s.tope, s.suelo, s.afuera = nombre, titulo, T, tope, suelo, afuera; s.semilla = zlib.crc32(nombre.encode()) % 997; s.caras, s.islas, s.pila = [], [], [Matrix.Identity(4)]; s.parte = 'cuerpo'

    def en(s, x=0, y=0, z=0, giro=0, inclina=0, ladea=0, escala=1):
        """Con «with»: lo de dentro se arma con su propio centro. Grados: giro sobre el suelo, inclina hacia el frente y ladea a su derecha."""
        class Dentro:
            def __enter__(_): s.pila.append(s.pila[-1] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rad(giro), 4, 'Z') @ Matrix.Rotation(rad(inclina), 4, 'X') @ Matrix.Rotation(rad(ladea), 4, 'Y') @ Matrix.Scale(escala, 4))
            def __exit__(_, *a): s.pila.pop()
        return Dentro()

    def _cara(s, p3, mat, isla=None, p2=None): p = [s.pila[-1] @ V(p) for p in p3]; s.caras.append([p, mat, s.parte, isla, p2]); return p

    def isla(s, polis, mat):
        """polis: [(puntos 3D, puntos 2D en metros)]. Se pintan juntos."""
        i = Isla(mat, []); i.parte = s.parte; s.islas.append(i)
        for p3, p2 in polis:
            p = s._cara(p3, mat, i, [tuple(map(float, q)) for q in p2]); n = V((0, 0, 0))
            for a, b in zip(p[1:], p[2:]): n += (a - p[0]).cross(b - p[0])
            i.polis.append((p, s.caras[-1][4], n.normalized()))
        i.mide(); return i

    def plana(s, p3, mat):
        """Una cara suelta. Se ve de frente: su derecha a la derecha y su arriba arriba."""
        p = [V(q) for q in p3]; n = V((0, 0, 0))
        for a, b in zip(p[1:], p[2:]): n += (a - p[0]).cross(b - p[0])
        n.normalize(); u = V((0, 1, 0)) if abs(n.z) > .8 else V((0, 0, 1)); r = u.cross(n).normalized(); u = n.cross(r); return s.isla([(p3, [(q.dot(r), q.dot(u)) for q in p])], mat)

    def _bm(s, bm, cantos, mat, mats, quita):
        bm.normal_update(); r = {}
        for f in list(bm.faces):
            p = [v.co.copy() for v in f.verts]
            if f in cantos: s._cara(p, mat); continue
            n = f.normal; k = max(range(3), key=lambda i: abs(n[i])); l = CARAS.get((k, 1 if n[k] > 0 else -1)) if abs(n[k]) > .5 else 'x'
            if l in quita: continue
            r.setdefault(l, s.plana(p, (mats or {}).get(l, mat)))
        bm.free(); return r

    def caja(s, x, y, z, ax, ay, az, mat, bisel=.008, seg=1, quita='', mats=None, infla=0.):
        """Centro en x, y; apoyada en z. Devuelve sus caras: f frente, b atras, l izquierda, r derecha, t arriba, u abajo. infla: abomba lo de arriba, como un cojin."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.)
        for v in bm.verts: v.co = V((x + v.co.x * ax, y + v.co.y * ay, z + az / 2 + v.co.z * az))
        ca = set()
        if bisel: ca = set(bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisel, .42 * min(ax, ay, az)), segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)['faces'])
        if infla: bm.normal_update(); t = max((f for f in bm.faces if f not in ca), key=lambda f: f.normal.z); ca |= set(bmesh.ops.inset_individual(bm, faces=[t], thickness=min(ax, ay) * .2, depth=infla)['faces'])
        return s._bm(bm, ca, mat, mats, quita)

    def prisma(s, pts, grueso, mat, eje='y', x=0, y=0, z=0, bisel=.008, quita='', mats=None):
        """Silueta con grosor. eje: hacia donde se extruye. pts son (x, z) con eje y, (x, y) con eje z e (y, z) con eje x."""
        P = {'y': lambda a, b, g: (x + a, y + g, z + b), 'z': lambda a, b, g: (x + a, y + b, z + g), 'x': lambda a, b, g: (x + g, y + a, z + b)}[eje]; bm = bmesh.new(); a = [bm.verts.new(P(*p, -grueso / 2)) for p in pts]; b = [bm.verts.new(P(*p, grueso / 2)) for p in pts]; n = len(pts)
        bm.faces.new(a); bm.faces.new(b[::-1]); [bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        ca = set(bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisel, .4 * grueso), segments=1, profile=.5, affect='EDGES', clamp_overlap=True)['faces']) if bisel else set(); return s._bm(bm, ca, mat, mats, quita)

    def torno(s, perfil, mat, n=12, x=0, y=0, z=0, eje='z', tapas=True, fase=0., mats=None, iguales=False):
        """Pieza redonda. perfil: [(radio, altura)...] de abajo arriba. Devuelve una tira por tramo, y t y u para las tapas.
        iguales: sus lados comparten un solo dibujo. Para lo grande y de pocos lados, que en tira no cabria."""
        E = {'z': lambda a, b, h: (x + a, y + b, z + h), 'y': lambda a, b, h: (x + a, y - h, z + b), 'x': lambda a, b, h: (x + h, y + a, z + b)}[eje]; an = [TAU * (i + fase) / n + TAU / 4 for i in range(n + 1)]; r = {}      # la costura queda atras: el centro de cada tira es el frente
        for k, ((r0, h0), (r1, h1)) in enumerate(zip(perfil, perfil[1:])):
            R = max(r0, r1); l = math.hypot(r1 - r0, h1 - h0); u = lambda i: (i / n - .5) * TAU * R; po = []
            for i in range(n):
                p = [E(r0 * math.cos(an[i]), r0 * math.sin(an[i]), h0), E(r0 * math.cos(an[i + 1]), r0 * math.sin(an[i + 1]), h0), E(r1 * math.cos(an[i + 1]), r1 * math.sin(an[i + 1]), h1), E(r1 * math.cos(an[i]), r1 * math.sin(an[i]), h1)]; q = [(u(i), 0), (u(i + 1), 0), (u(i + 1), l), (u(i), l)]
                if r0 < 1e-5: p, q = p[1:], q[1:]
                elif r1 < 1e-5: p, q = p[:3], q[:3]
                if iguales: m = (u(i) + u(i + 1)) / 2; q = [((a - m) * (r1 if b else r0) / R * math.sin(math.pi / n) / (math.pi / n), b) for a, b in q]; e = s.isla([(p, q)], (mats or {}).get(k, mat)); r.setdefault(k, e); e.como = r[k]; continue
                po.append((p, q))
            if iguales: continue
            r[k] = s.isla(po, (mats or {}).get(k, mat)); r[k].cerrada = True
        if tapas:
            for l, (R, h), o in (('u', perfil[0], -1), ('t', perfil[-1], 1)):
                if R > 1e-5: r[l] = s.plana([E(R * math.cos(a), R * math.sin(a), h) for a in an[:-1]][::o], (mats or {}).get(l, mat))
        return r

    def tubo(s, pts, r, mat, n=6, tapas=True):
        """Barra o cable por una linea de puntos."""
        P = [V(p) for p in pts]; an = []; ref = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); ref = ref or (V((0, 0, 1)) if abs(t.z) < .9 else V((0, 1, 0))); b = (ref - t * ref.dot(t)).normalized(); c = t.cross(b); R = r[i] if isinstance(r, (list, tuple)) else r; an.append([p + b * (math.cos(TAU * j / n) * R) + c * (math.sin(TAU * j / n) * R) for j in range(n)])
        po = []; L = 0.; R = r if not isinstance(r, (list, tuple)) else max(r); u = lambda j: (j / n - .5) * TAU * R
        for i in range(len(P) - 1):
            l = (P[i + 1] - P[i]).length; po += [([an[i][j], an[i][(j + 1) % n], an[i + 1][(j + 1) % n], an[i + 1][j]], [(u(j), L), (u(j + 1), L), (u(j + 1), L + l), (u(j), L + l)]) for j in range(n)]; L += l
        i = s.isla(po, mat); i.cerrada = True
        if tapas: s._cara(an[0][::-1], mat); s._cara(an[-1], mat)
        return i

    # ---------- lo editado a mano no se pisa (huellas.json, igual que con los personajes)
    def archivo(s): return os.path.join(RAIZ, 'piezas', s.nombre + '.bbmodel')
    def huellas(s): return json.load(open(HUELLAS)) if os.path.exists(HUELLAS) else {}
    def huella(s): return hashlib.sha1(open(s.archivo(), 'rb').read().replace(b'\r\n', b'\n')).hexdigest()
    def libre(s): return not os.path.exists(s.archivo()) or os.environ.get('PISA') == 'si' or s.huellas().get('pieza/' + s.nombre) == s.huella()

    # ---------- pintar
    def reparte(s, px):
        """Coloca cada cara en la imagen, por estantes. None si a ese tamano no caben."""
        T = s.T; y = CEL * math.ceil(s.muestras / (T // CEL)) + 1; x = alto = 0; L = {}
        for i in sorted(s.unicas, key=lambda i: (-i.h, -i.w)):
            w, h = (max(1, math.ceil(k / px)) + 2 * PAD for k in (i.w, i.h))
            if w > T: return None
            if x + w > T: x, y, alto = 0, y + alto, 0
            if y + h > T: return None
            L[id(i)] = (x, y, w, h); x += w; alto = max(alto, h)
        return L

    def sombra(s, c):
        """Cuanto tapan a cada punto las demas partes y el suelo: 0 nada, 1 todo. Se mide cada dos centimetros y se suaviza."""
        H, W = c.X.shape; k = max(1, round(.022 / c.px)); ys, xs = [np.unique(np.minimum(np.arange(k // 2, n + k, k), n - 1)) for n in (H, W)]; A = np.full((len(ys), len(xs)), np.nan)
        for a, y in enumerate(ys):
            for b, x in enumerate(xs):
                if c.F[y, x] > 0: continue
                n = V(c.N[y, x]); o = V(c.P[y, x]) + n * .004; t = n.orthogonal().normalized(); u = n.cross(t); z = 0.
                for q0, q1, q2 in s.rayos:
                    d = t * q0 + u * q1 + n * q2; l = s.afuera
                    if s.suelo and d.z < -1e-4 and o.z > -.001: l = min(l, max(o.z, 0) / -d.z)
                    h = s.arbol.ray_cast(o, d, l)[3]; z += 1 - (l if h is None else h) / s.afuera
                A[a, b] = z / len(s.rayos)
        while np.isnan(A).any() and not np.isnan(A).all():      # fuera de la cara se sigue con lo de al lado
            B = np.pad(A, 1, constant_values=np.nan); v = np.stack([B[1:-1, :-2], B[1:-1, 2:], B[:-2, 1:-1], B[2:, 1:-1]]); n = (~np.isnan(v)).sum(0); A = np.where(np.isnan(A) & (n > 0), np.nansum(v, 0) / np.maximum(n, 1), A)
        A = np.nan_to_num(A); A = np.stack([np.interp(np.arange(W), xs, f) for f in A]); return np.stack([np.interp(np.arange(H), ys, A[:, j]) for j in range(W)], 1)

    def nivel(s, p):
        """Que tan metido en un rincon esta un canto: 0 al aire, 3 al fondo."""
        m = sum(p, V((0, 0, 0))) / len(p); n = (p[1] - p[0]).cross(p[2] - p[0]).normalized(); o = m + n * .006; t = n.orthogonal().normalized(); u = n.cross(t); z = 0
        for q0, q1, q2 in s.rayos:
            d = t * q0 + u * q1 + n * q2; l = s.afuera
            if s.suelo and d.z < -1e-4: l = min(l, max(o.z, 0) / -d.z)
            h = s.arbol.ray_cast(o, d, l)[3]; z += 1 - (l if h is None else h) / s.afuera
        return min(3, int(z / len(s.rayos) * 5.5))

    def guarda(s):
        if not s.libre(): return print('ALTO: %s.bbmodel se cambio a mano en Blockbench y no se toca. Para rehacerlo de todos modos, PISA=si' % s.nombre)
        T = s.T; pts, pol = [], []
        for c in s.caras:
            if not c[2].startswith('vidrio'): pol.append(tuple(range(len(pts), len(pts) + len(c[0])))); pts += c[0]
        s.arbol = BVHTree.FromPolygons(pts, pol); g = np.random.default_rng(5); s.rayos = []
        for k in range(26): r, a = math.sqrt((k + .5) / 26), k * 2.39996; s.rayos.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
        # las caras chicas e iguales (patas, tiradores) comparten su trozo de imagen
        igual, s.unicas = {}, []
        for i in s.islas:
            i.usa = getattr(i, 'como', i)      # como: esta cara lleva el mismo dibujo que otra
            if i.usa is not i: continue
            if not i.pinta and i.w * i.h < .03:
                k = (id(i.mat), round(i.w, 3), round(i.h, 3), len(i.polis)); i.usa = igual.setdefault(k, i)
            if i.usa is i: s.unicas.append(i)
        cantos = {}
        for c in s.caras:
            if c[3] is None: c[4] = cantos.setdefault((id(c[1]), s.nivel(c[0])), (len(cantos), c[1]))[0]
        s.muestras = len(cantos); a, b = 1 / s.tope, .2
        L = s.reparte(a)
        if L: b = a
        else:
            for _ in range(18): m = (a * b) ** .5; r = s.reparte(m); a, b, L = (a, m, r) if r else (m, b, L)
        A = np.ones((T, T, 3)) * srgb('#6a5f70')
        for (_, k), (n, m) in cantos.items(): x, y = n * CEL % (T - T % CEL), n * CEL // (T - T % CEL) * CEL; A[y:y + CEL, x:x + CEL] = tono(m.base, m.canto) * (1 - (1 - SOMBRA) * min(1, k * .30))
        for n, i in enumerate(s.unicas):
            x, y, w, h = L[id(i)]; c = Lienzo(i, b, s.semilla + n * 3.7, getattr(i, 'cerrada', False))
            if i.mat.fn: c.C = np.array(i.mat.fn(c))
            o = i.mat.orilla
            if o: c.C = c.C * (1 + o * 1.5 * np.exp(-c.D / .006) - o * .5 * np.exp(-c.D / .03))[..., None]
            for f in i.pinta: f(c)
            z = np.clip(s.sombra(c) * (.5 if i.parte.startswith('luz') else 1.45), 0, 1)[..., None]; c.C = c.C * (1 - (1 - SOMBRA) * z)      # a lo que tiene luz propia le pesa menos
            A[y:y + h, x:x + w] = c.C
        s.escribe(np.clip(A, 0, 1), L, b)

    def escribe(s, A, L, px):
        T = s.T; idd = lambda *a: str(uuid.uuid5(ID, 'ariadna/pieza/' + s.nombre + '/' + '/'.join(map(str, a)))); el, ramas, partes = [], [], {}; tri = tot = 0; w = T - T % CEL
        for c in s.caras: partes.setdefault(c[2], []).append(c)
        for n, l in partes.items():
            ids, vs, fs = {}, [], {}
            def clave(p):
                k = tuple(round(x, 4) for x in p)
                if k not in ids: ids[k] = 'v' + np.base_repr(len(ids), 36).lower(); vs.append(p)
                return ids[k]
            for p, _, _, i, q in l:
                if i is None: x, y = q * CEL % w + CEL / 2, q * CEL // w * CEL + CEL / 2; uv = [[x, T - y]] * len(p)
                else:
                    x, y, a, h = L[id(i.usa)]; m = (i.q0 + i.q1) / 2; uv = [[round(x + a / 2 + (u - m[0]) / px, 2), round(T - (y + h / 2 + (v - m[1]) / px), 2)] for u, v in q]
                k = [clave(v) for v in p]; tri += len(p) - 2
                for t in ([range(len(p))] if len(p) <= 4 and not torcido(p) else [(0, j, j + 1) for j in range(1, len(p) - 1)]):
                    if len({k[j] for j in t}) > 2: fs['f' + np.base_repr(len(fs), 36).lower()] = {'uv': {k[j]: uv[j] for j in t}, 'vertices': [k[j] for j in t], 'texture': 0}
            bb = lambda p: [round(-p[0] * PX, 4), round(p[2] * PX, 4), round(p[1] * PX, 4)]; q = np.array([tuple(v) for v in vs]); o = np.round((q.min(0) + q.max(0)) / 2, 3); u = idd('malla', n); tot += len(vs); ramas.append(u)
            el.append({'name': n, 'color': len(el) % 10, 'origin': bb(o), 'rotation': [0, 0, 0], 'shading': 'flat', 'export': True, 'visibility': True, 'locked': False, 'render_order': 'default', 'allow_mirror_modeling': True, 'vertices': {ids[k]: bb(np.array(tuple(v)) - o) for k, v in zip(ids, vs)}, 'faces': fs, 'type': 'mesh', 'uuid': u})
        im = png(A); tex = {'path': '', 'name': s.nombre + '.png', 'folder': '', 'namespace': '', 'id': '0', 'group': '', 'width': T, 'height': T, 'uv_width': T, 'uv_height': T, 'particle': False, 'use_as_default': False, 'layers_enabled': False, 'sync_to_project': '', 'render_mode': 'default', 'render_sides': 'auto', 'wrap_mode': 'limited', 'pbr_channel': 'color', 'frame_time': 1, 'frame_order_type': 'loop', 'frame_order': '', 'frame_interpolate': False, 'visible': True, 'internal': True, 'saved': False, 'uuid': idd('imagen'), 'source': 'data:image/png;base64,' + base64.b64encode(im).decode()}
        pro = {'meta': {'format_version': '5.0', 'model_format': 'free', 'box_uv': False}, 'name': s.titulo, 'model_identifier': '', 'visible_box': [2, 2, 0], 'variable_placeholders': '', 'variable_placeholder_buttons': [], 'timeline_setups': [], 'unhandled_root_fields': {}, 'resolution': {'width': T, 'height': T}, 'elements': el, 'groups': [], 'outliner': ramas, 'textures': [tex]}
        f = s.archivo(); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w', encoding='utf-8', newline='\n').write(json.dumps(pro, ensure_ascii=False, separators=(',', ':'))); h = s.huellas(); h['pieza/' + s.nombre] = s.huella(); open(HUELLAS, 'w', newline='\n').write(json.dumps(h, indent=1) + '\n')
        print('GUARDADA %-18s %5d triangulos | %3d px por metro | %3d KB' % (s.nombre, tri, round(1 / px), os.path.getsize(f) // 1024))


def construye(G, **mas):
    """Hace las piezas de un archivo: cada funcion sin argumentos es una. Con nombres detras de «--», solo esas."""
    todas = {n: f for n, f in G.items() if callable(f) and n[0] != '_' and getattr(f, '__module__', '') == '__main__' and not f.__code__.co_argcount}; pedidas = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in {**todas, **mas}.items():
        if not pedidas or n.replace('_', '-') in pedidas: f()

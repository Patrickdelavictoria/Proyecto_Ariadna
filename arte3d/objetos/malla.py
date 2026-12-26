"""Piezas convexas en mm. X a la derecha, Y arriba, Z hacia quien mira."""
import json
import struct
from math import cos, sin, tau, hypot
from pathlib import Path

DESTINO = Path(__file__).resolve().parents[2] / "media/items/3d"
TINTA = "21192f"
HUESO = "fff2d6"
ORO = "e9a951"
LUZ = "ffe398"
COBRE = "a45636"
ACERO = "80768c"


def circulo(x, y, radio, n=12, giro=0):
    return [(x+radio*cos(giro+i*tau/n), y+radio*sin(giro+i*tau/n)) for i in range(n)]


def rect(x, y, w, h, corte=0):
    a, b, c, d = x-w/2, x+w/2, y-h/2, y+h/2
    k = corte
    if not k:
        return [(a,c), (b,c), (b,d), (a,d)]
    return [(a+k,c), (b-k,c), (b,c+k), (b,d-k), (b-k,d), (a+k,d), (a,d-k), (a,c+k)]


def resta(a, b):
    return tuple(x-y for x, y in zip(a, b))


def cruz(a, b):
    x,y,z = a
    i,j,k = b
    return y*k-z*j, z*i-x*k, x*j-y*i


def unidad(vec):
    largo = hypot(*vec)
    if largo < 1e-8:
        raise ValueError("Cara sin área")
    return tuple(v/largo for v in vec)


def color(rgb, borde):
    # Lineal en glTF. El alfa de la malla opaca regula la tinta de Linea3D.
    return bytes([round(255*((v/255+.055)/1.055)**2.4) for v in bytes.fromhex(rgb)]+[round(128+127*borde)])


class Malla:
    def __init__(self):
        self.vertices = []
        self.indices = []
        self.brillo = {}

    def solido(self, vertices, caras, borde=1):
        # Normales compartidas para el contorno. El sombreador ilumina por faceta.
        normales = [[0,0,0] for _ in vertices]
        areas = []
        for cara, tono in caras:
            a,b,c = [vertices[i] for i in cara[:3]]
            normal = unidad(cruz(resta(b,a), resta(c,a)))
            for i in cara:
                for k in range(3):
                    normales[i][k] += normal[k]
            areas.append((cara, tono))
        cache = {}
        for cara, tono in areas:
            ids = []
            for i in cara:
                clave = i, tono
                if clave not in cache:
                    cache[clave] = len(self.vertices)
                    p = tuple(v/1000 for v in vertices[i])
                    self.vertices.append((p, unidad(normales[i]), color(tono, borde)))
                ids.append(cache[clave])
            for j in range(2, len(ids)):
                self.indices.extend([ids[0], ids[j-1], ids[j]])

    def placa(self, puntos, z, espesor, tono, canto=None, bisel=0, borde=1):
        """Sección convexa paralela a la cubierta. Z es la cara que se ve."""
        area = sum(x*v-y*u for (x,y),(u,v) in zip(puntos,puntos[1:]+puntos[:1]))
        if area < 0:
            puntos = puntos[::-1]
        n = len(puntos)
        capas = [(z-espesor, 0), (z, 0)]
        if bisel:
            h = min(bisel, espesor*.42)
            capas = [(z-espesor,bisel), (z-espesor+h,0), (z-h,0), (z,bisel)]
        v, caras = [], []
        for l,(prof, corte) in enumerate(capas):
            for i,(x,y) in enumerate(puntos):
                if corte:
                    u = unidad(resta(puntos[i-1],(x,y)))
                    w = unidad(resta(puntos[(i+1)%n],(x,y)))
                    x += corte*(u[0]+w[0])
                    y += corte*(u[1]+w[1])
                v.append((x,y,prof))
                if l:
                    a,b = (l-1)*n+i, (l-1)*n+(i+1)%n
                    caras.append(([a,b,b+n,a+n], canto if canto and (not bisel or l==2) else tono))
        caras.extend([(list(reversed(range(n))),tono), (list(range(len(v)-n,len(v))),tono)])
        self.solido(v,caras,borde)

    def caja(self, x,y,z,w,h,d,tono,corte=0,**kw):
        self.placa(rect(x,y,w,h,corte),z,d,tono,**kw)

    def linea(self, a,b,z,ancho,tono):
        x,y = a
        u,v = b
        m = ancho*.5/hypot(u-x,v-y)
        dx,dy = (v-y)*m,(x-u)*m
        # Trazos planos, sin el contorno de las piezas volumétricas.
        self.plano([(x+dx,y+dy),(u+dx,v+dy),(u-dx,v-dy),(x-dx,y-dy)],z,tono)

    def plano(self, puntos,z,tono):
        ids = []
        for x,y in puntos:
            ids.append(len(self.vertices))
            self.vertices.append(((x/1000,y/1000,z/1000),(0,0,1),color(tono,0)))
        for j in range(2,len(ids)):
            self.indices.extend([ids[0],ids[j-1],ids[j]])

    def trazo(self, puntos,z,ancho,tono):
        for a,b in zip(puntos,puntos[1:]):
            self.linea(a,b,z,ancho,tono)

    def aro(self, x,y,z,r,ancho,tono,n=16):
        p = circulo(x,y,r,n)
        self.trazo(p+[p[0]],z,ancho,tono)

    def prisma(self, a,b,radio,tono,n=8,final=None,borde=.65):
        eje = unidad(resta(b,a))
        u = unidad(cruz(eje, (0,0,1) if abs(eje[2])<.95 else (1,0,0)))
        v = cruz(eje,u)
        vs = [tuple(p[k]+r*(x*u[k]+y*v[k]) for k in range(3))
              for p,r in [(a,radio),(b,radio if final is None else final)] for x,y in circulo(0,0,1,n)]
        caras = [(list(reversed(range(n))),tono),(list(range(n,2*n)),tono)]
        for i in range(n):
            j = (i+1)%n
            caras.append(([i,j,j+n,i+n],tono))
        self.solido(vs,caras,borde)

    def joya(self, x,y,z,r,h,tono,brillo,n=6):
        self.pliegue(circulo(x,y,r,n,tau/4), (x-r*.18,y+r*.18),z,h,[tono,brillo]+[tono]*(n-2),.42)

    def pliegue(self, puntos, centro, z, altura, colores, borde=.78):
        vs = [(x,y,z) for x,y in puntos]+[(*centro,z+altura),(*centro,z-altura)]
        n = len(puntos)
        caras = []
        for i,(x,y) in enumerate(puntos):
            j = (i+1)%n
            if (x-centro[0])*(puntos[j][1]-centro[1]) < (y-centro[1])*(puntos[j][0]-centro[0]):
                a,b = j,i
            else:
                a,b = i,j
            caras += [([a,b,n],colores[i]),([b,a,n+1],colores[i])]
        self.solido(vs,caras,borde)

    def guardar(self, item, nombre, extras=None):
        pos, normales, colores = zip(*self.vertices)
        datos, vistas, accesos = bytearray(), [], []
        def bloque(valores, fmt, tipo, comp, **kw):
            inicio = len(datos)
            for val in valores:
                datos.extend(struct.pack('<'+fmt,*val))
            vistas.append(dict(buffer=0,byteOffset=inicio,byteLength=len(datos)-inicio,
                               target=34963 if tipo=='SCALAR' else 34962))
            datos.extend(bytes(-len(datos)%4))
            accesos.append(dict(bufferView=len(vistas)-1,componentType=comp,count=len(valores),type=tipo,**kw))
        bloque(pos,'3f','VEC3',5126,min=list(map(min,zip(*pos))),max=list(map(max,zip(*pos))))
        bloque(normales,'3f','VEC3',5126)
        bloque(colores,'4B','VEC4',5121,normalized=True)
        bloque([(i,) for i in self.indices],'H','SCALAR',5123)
        prim = dict(attributes=dict(POSITION=0,NORMAL=1,COLOR_0=2),indices=3,material=0)
        if self.brillo:
            # Intensidad de emisión y posición a lo largo de la hoja.
            prim["attributes"]["TEXCOORD_0"] = len(accesos)
            bloque([(self.brillo.get(i,0.),y) for i,(_,y,_) in enumerate(pos)],'2f','VEC2',5126)
        gltf = dict(asset=dict(version='2.0',generator='Ariadna'),scene=0,scenes=[dict(nodes=[0])],
                    nodes=[dict(name=nombre,mesh=0,extras=extras or dict(item=item))],meshes=[dict(primitives=[prim])],
                    materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.87))],
                    buffers=[dict(byteLength=len(datos))],bufferViews=vistas,accessors=accesos)
        js = json.dumps(gltf,separators=(',',':')).encode()
        js += b' '*(-len(js)%4)
        path = DESTINO / f'{item}.glb'
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(datos),len(js),b'JSON')+js+
                         struct.pack('<I4s',len(datos),b'BIN\0')+datos)
        print(item,nombre,len(pos),'vértices',len(self.indices)//3,'triángulos')

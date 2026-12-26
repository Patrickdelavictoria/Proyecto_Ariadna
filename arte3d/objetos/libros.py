"""Tapas en relieve. La tableta lleva pantalla, cantos de goma y una correa."""
from math import cos, sin, tau
from malla import Malla, TINTA, HUESO, ORO, LUZ, COBRE, ACERO, circulo, rect

MALVA = 'f9abff'
ROSA = 'ee63f7'
AZUL = '66f6ff'


def estrella(m,x,y,z,r,tono,n=4,giro=0):
    p = circulo(x,y,r,n,giro)
    v = circulo(x,y,r*.29,n,giro-tau/(2*n))
    for i in range(n):
        m.plano([v[i],p[i],v[(i+1)%n],(x,y)],z,tono)


def tapa(m,cuero,lomo):
    m.caja(0,0,24,207,263,48,'ffe3b1',5,canto='d2a77e',bisel=2)
    for z in (-15,-8,5,9,17):
        m.caja(0,0,z,208,264,1.4,'ad785e',5,borde=0)
    for z in (-23,34):
        m.caja(0,0,z,221,276,11,cuero,9,canto=lomo,bisel=2)
        for s in (-1,1):
            for t in (-1,1):
                x,y = s*99,t*128
                m.placa([(x,y-t*40),(x-s*43,y),(x-s*3,y)],z+1,13,ORO,COBRE,borde=.47)
    m.prisma((-99,-138,0),(-99,138,0),36,lomo,12)
    for y in (-125,-74,68,119):
        m.prisma((-99,y-5,0),(-99,y+5,0),38,ORO,12,borde=.45)
        m.prisma((-99,y-1,0),(-99,y+1,0),38.5,LUZ,12,borde=.1)
    for s in (-1,1):
        for t in (-1,1):
            x,y = 9+s*87,t*124
            m.plano([(x,y-t*34),(x-s*35,y),(x,y)],36,cuero)
            m.trazo([(x,y-t*41),(x-s*18,y-t*17),(x-s*41,y)],36.4,3.2,LUZ)
            m.joya(x-s*9,y-t*9,37,7,4,ORO,LUZ,4)
            m.joya(x-s*34,y-t*15,37,3,2,LUZ,HUESO,4)
            m.joya(x-s*15,y-t*34,37,3,2,LUZ,HUESO,4)
    for d,col in [(0,ORO),(5,COBRE)]:
        p = rect(9,0,176-d*2,249-d*2,12)
        m.trazo(p+[p[0]],36,2.3,col)
    for t in (-1,1):
        m.joya(9,t*118,37,8,4,ORO,LUZ,4)
        m.linea((-21,t*116),(39,t*116),36,2.2,ORO)


def habilidad():
    m = Malla()
    tapa(m,'582574','331637')
    for r,a,c in [(78,2.8,ORO),(69,1.5,MALVA),(57,2.4,ROSA)]:
        m.aro(9,0,36,r,a,c,32)
    for i,(x,y) in enumerate(circulo(9,0,74,24)):
        m.linea((x,y),(x+(9-x)*.1,y*.9),36.6,2.1,LUZ if i%3==0 else MALVA)
    for x,y in circulo(9,0,79,8):
        m.joya(x,y,37,6,4,ORO,LUZ,4)
    estrella(m,9,0,37,63,MALVA,8)
    estrella(m,9,0,37.5,73,HUESO)
    estrella(m,9,0,38,46,'d777fa',4,tau/8)
    m.joya(9,0,39,16,8,'ffe9ff','ffffff',8)
    for t in (-1,1):
        m.trazo([(-47,89*t),(-18,91*t),(9,103*t),(36,91*t),(65,89*t)],36,3,ORO)
        estrella(m,9,95*t,37,8,LUZ)
    m.caja(-78,0,43,23,33,16,ORO,4,bisel=2)
    m.joya(-78,0,44,8,5,'ee6dff',MALVA,4)
    return m


def clases():
    m = Malla()
    tapa(m,'542041','361c35')
    for r in (44,70):
        m.aro(5,0,36,r,2.2,ROSA,24)
    # Emblema central de la capucha y ocho medallones de clase.
    m.placa([(-24,-24),(-18,14),(7,32),(28,13),(34,-24),(4,-34)],40,5,'ae45cf',borde=.45)
    m.plano([(-16,-13),(-10,9),(7,22),(21,7),(22,-13),(5,-22)],41,TINTA)
    for i,(x,y) in enumerate(circulo(5,0,69,8)):
        m.placa(circulo(x,y,15,8),39,4,'812580',borde=.4)
        m.aro(x,y,40,15,2.4,MALVA,12)
        if i%3==0:
            m.trazo([(x-7,y+3),(x-5,y-5),(x,y-9),(x+5,y-5),(x+7,y+3),(x,y+8),(x-7,y+3)],41,2.4,HUESO)
        elif i%3==1:
            estrella(m,x,y,41,11,HUESO)
        else:
            m.linea((x-7,y-7),(x+7,y+7),41,3,HUESO)
            m.linea((x-7,y+7),(x+7,y-7),41,3,HUESO)
    m.caja(106,0,42,27,39,84,'763657',6,bisel=3)
    m.caja(97,0,44,29,30,8,ORO,6)
    m.joya(96,0,45,10,6,'ed6ffb',MALVA,5)
    m.prisma((1,-114,0),(1,-151,0),4,COBRE)
    m.caja(1,-160,7,38,43,12,HUESO,5,canto=COBRE)
    m.trazo([(-8,-154),(-6,-148),(5,-148),(9,-155),(1,-161),(1,-165)],8,5,'853475')
    m.joya(1,-172,8,3,1,'853475','853475',4)
    return m


def magia():
    m = Malla()
    tapa(m,'2f2866','20204a')
    m.aro(8,0,36,78,4,ORO,32)
    m.aro(8,0,36,85,1.6,LUZ,32)
    colores = ['47baff','ff6737','42ded3','a371ff','bb7840','ffda67']
    for i,(x,y) in enumerate(circulo(8,0,53,6,tau/4)):
        m.placa(circulo(x,y,21,12),38,4,'251f4c',borde=.2)
        m.aro(x,y,39,21,2,ORO)
        c = colores[i]
        if i==0:
            m.pliegue([(x,y+18),(x-12,y-4),(x,y-15),(x+12,y-4)],(x-3,y-3),40,6,[AZUL,c,c,c])
        elif i==1:
            for j in (-1,1,0):
                m.plano([(x+j*7-6,y-6),(x+j*7-3,y+18-10*abs(j)),(x+j*7+7,y-6),(x,y-14)],40,c)
            estrella(m,x,y-4,41,9,LUZ)
        elif i==2:
            p = [(x+cos(k*.45)*k*.68,y+sin(k*.45)*k*.68) for k in range(23)]
            m.trazo(p,40,3,c)
        elif i==3:
            m.plano(circulo(x,y,14,14),40,c)
            m.plano(circulo(x+5,y+5,11,12),40.5,'251f4c')
        elif i==4:
            m.joya(x,y-2,39,14,6,c,LUZ,5)
        else:
            estrella(m,x,y,40,18,c,8)
            m.joya(x,y,41,6,3,LUZ,HUESO)
    estrella(m,8,0,41,44,ORO,6)
    estrella(m,8,0,42,29,LUZ,6)
    m.joya(8,0,43,9,5,HUESO,LUZ)
    m.placa([(-53,-117),(-19,-117),(-19,-159),(-35,-147),(-53,-159)],38,6,'7546c6',borde=.45)
    estrella(m,-36,-133,39,10,LUZ)
    return m


def tableta():
    m = Malla()
    m.caja(0,0,14,222,282,29,'533951',24,canto='322841',bisel=4)
    m.caja(0,0,17,203,262,5,'9261a0',14,borde=.6)
    m.caja(0,0,19,192,249,4,'102546',11,borde=.45)
    m.caja(0,3,-13,129,171,7,'423c59',20,bisel=3)
    m.prisma((0,27,-20),(0,27,-26),32,TINTA,8)
    m.prisma((0,27,-24),(0,27,-27),24,'334374',8)
    m.joya(0,27,-27,12,3,'547bbd',AZUL)
    for s in (-1,1):
        for t in (-1,1):
            m.caja(s*90,t*121,21,48,49,42,'594e70',12,bisel=4)
            m.caja(s*91,t*121,23,31,28,4,'262437',8,borde=.3)
            m.linea((s*84,t*117),(s*98,t*125),24,4,ROSA)
        m.caja(s*109,10,11,13,70,28,TINTA,4)
        m.caja(s*109,21,13,8,27,5,MALVA,2,borde=.15)
        m.linea((s*63,129),(s*34,129),18,3,AZUL)
    m.caja(0,129,19,45,13,5,TINTA,4)
    m.joya(0,128,20,4,2,'4674ae',AZUL)
    m.aro(0,54,20,41,2.2,AZUL,24)
    m.aro(0,54,20,35,1,'3e93e0',24)
    for s in (-1,1):
        m.trazo([(0,28),(s*22,41),(s*26,75),(s*11,67),(0,71)],21,4,'e8f6ff')
        m.linea((s*8,48),(s*17,54),22,4,AZUL)
        m.trazo([(s*56,21),(s*56,89),(s*78,89)],20,1.8,'4894d9')
        for j in range(3):
            m.linea((s*65,79-j*10),(s*78,79-j*10),20,3,MALVA)
    m.linea((-81,8),(81,8),20,2,AZUL)
    m.linea((-81,-90),(81,-90),20,2,AZUL)
    for x in [-52,0,52]:
        m.aro(x,-58,20,19,2,'508edd',10)
        estrella(m,x,-58,21,13,AZUL if x==0 else MALVA,5 if x else 4)
    for i in range(14):
        x = -77+11*i
        m.linea((x,-26),(x,-21+i*5%13),20,5,AZUL if i<9 else ROSA)
    for y in (-100,-110):
        m.linea((-43,y),(37,y),20,3,'598ddb')
    # Asa y amuleto de la Alianza.
    m.prisma((-107,74,0),(-142,57,0),6,ACERO)
    m.prisma((-142,57,0),(-149,-28,0),3,TINTA)
    for y in (52,28,4,-18):
        m.joya(-146,y,0,7,7,'ba90d4',MALVA)
    m.placa(circulo(-149,-43,26,6),8,16,'743397',TINTA,bisel=3)
    m.aro(-149,-43,9,17,2.5,MALVA,6)
    estrella(m,-149,-43,10,13,HUESO)
    return m

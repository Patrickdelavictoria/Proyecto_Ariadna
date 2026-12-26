"""El origen de las armas está en el centro del puño."""
from math import sin, cos, pi
from malla import Malla, TINTA, HUESO, ACERO, circulo, rect

MARFIL = 'fff9ef'
LILA = 'c5aedf'
SOMBRA = '947ab3'
NOCHE = '34204c'
NEON = 'ff70ec'
HIELO = '8dedff'


def puno(m, claro, oscuro, aro):
    m.prisma((0,-135,0),(0,126,0),22,oscuro)
    for i in range(10):
        y = -132+i*25
        # Aros inclinados y cinta en rombos.
        m.prisma((0,y,0),(0,y+16,0),23,claro,borde=.32)
        for s in (-1,1):
            for j in range(6):
                a,b = j*pi/6,(j+1)*pi/6
                m.prisma((22*cos(a),y+10+13*cos(a),s*22*sin(a)),
                         (22*cos(b),y+10+13*cos(b),s*22*sin(b)),3.1,aro,4,borde=0)
    for y in (-141,114):
        m.prisma((0,y,0),(0,y+18,0),32,aro,8,39)
        m.prisma((0,y+18,0),(0,y+25,0),37,claro,8,30)
    m.prisma((0,-145,0),(0,-175,0),39,claro,6,28)
    m.prisma((0,-175,0),(0,-214,0),28,aro,6,1)


def papel():
    m = Malla()
    puno(m,'efe4fb',SOMBRA,'b098d0')
    # Cada pliegue cambia de canto y de plano. La hoja es igual por detrás.
    for puntos,centro,h in [
        ([(-64,310),(0,995),(76,691),(8,281)],(-4,606),26),
        ([(-67,329),(76,691),(83,476),(3,244)],(4,435),32),
        ([(-67,329),(83,476),(95,366),(-10,214)],(2,334),38),
        ([(-58,201),(-67,329),(95,366),(67,211)],(-7,252),40)]:
        m.pliegue(puntos,centro,0,h,[MARFIL,'f5eafe',LILA,'e1d3f6'])
    for s in (-1,1):
        def ala(puntos,centro,h):
            m.pliegue([(s*x,y) for x,y in puntos],(s*centro[0],centro[1]),0,h,
                       [MARFIL,'ebddfa',LILA,'f1e7ff'])
        ala([(0,198),(132,250),(225,198),(128,162)],(91,198),38)
        ala([(0,155),(103,204),(169,103),(71,122)],(68,163),43)
        ala([(0,192),(116,314),(94,204),(66,169)],(57,222),50)
        ala([(0,146),(38,222),(124,182),(64,159)],(40,179),61)
    m.pliegue([(-52,188),(0,267),(52,188),(0,129)],(0,189),0,76,
               [MARFIL,'e9d8fe',SOMBRA,LILA])
    m.prisma((29,127,0),(119,31,0),4.5,NOCHE,5,borde=.2)
    m.joya(87,65,0,9,7,SOMBRA,LILA,4)
    m.placa([(93,24),(139,48),(184,-39),(129,-28)],4,8,MARFIL,SOMBRA,borde=.4)
    m.aro(135,3,4.6,16,4,'744c91',5)
    m.joya(135,3,5,7,4,SOMBRA,LILA,5)
    return m


def micelunara():
    m = Malla()
    puno(m,'67408c',NOCHE,'cc7bcf')
    # Hoz irregular de micelio con un nervio luminoso y branquias entre las puntas.
    tonos = ['be55da','803dd4','4447bf','267ed4','8b51de','d358e5']
    m.pliegue([(-76,194),(-60,710),(0,1001),(64,729),(90,244)],(0,410),0,33,
               ['54318a','8571e6','f970ed','7936b7','c84dc1'])
    for s in (-1,1):
        for i,(y,r) in enumerate([(239,118),(362,112),(480,102),(590,91),(693,76),(784,55)]):
            y += 27 if s==1 else 0
            c = tonos[i] if s<0 else tonos[5-i]
            m.pliegue([(0,y-68),(s*r,y-4),(s*r*.62,y+61),(0,y+112)],
                      (s*36 if r>65 else s*22,y+15),0,42,[c,'f893e6' if s>0 else HIELO,c,NOCHE])
            m.pliegue([(s*r*.55,y+12),(s*r,y-4),(s*(r+13),y+48)],
                      (s*r*.88,y+14),0,21,[c,HIELO if s<0 else NEON,c])
            for cara in [-1,1]:
                m.prisma((0,y+4,39*cara),(s*r*.87,y,13*cara),5,
                         'ffbad7' if s==1 else HIELO,5,.9,borde=0)
        m.pliegue([(0,180),(s*97,254),(s*186,196),(s*201,100)],
                  (s*86,198),0,47,['a378cf','f8beec','673697',NOCHE])
        m.pliegue([(s*19,168),(s*107,158),(s*140,56)],
                  (s*86,138),0,33,['bc70e1','f1a4da',NOCHE])
        m.joya(s*94,185,0,25,51,'7e5dec',HIELO,5)
        m.prisma((0,229,41*s),(0,860,23*s),9,NEON,5,4,borde=.12)
        for y in [320,459,576,690]:
            m.joya(0,y,39*s,14,12,'ff9beb','ffecc5',4)
        m.prisma((0,810,26*s),(0,997,1*s),5,'ffcdf7',5,.4,borde=.1)
    m.pliegue([(-78,170),(0,289),(78,170),(0,110)],(0,183),0,65,
               ['eebcfd','ae61c8','944fd3','55238c'])
    for k,r,c in [(54,39,NOCHE),(65,31,NEON),(74,18,'fff3ff')]:
        for s in (-1,1):
            m.joya(0,182,k*s,r,13,c,HIELO,5)
    m.joya(0,-157,0,40,47,'ae50cb',NEON)
    return m


def pistolagrapadora(siete):
    m = Malla()
    led = 'ff55eb' if siete else 'd9b1ff'
    cuerpo, oscuro, claro = '6c3688','373243','eee3eb'
    # La boca abierta y las dos guías conservan la silueta de una engrapadora.
    m.placa([(-32,64),(19,64),(46,-62),(-3,-68)],22,44,oscuro,TINTA,4)
    m.placa([(-52,42),(-165,39),(-189,62),(-195,109),(20,111),(41,62),(15,31)],25,50,TINTA,oscuro,3)
    m.placa([(-201,76),(-199,117),(-127,125),(-24,115),(15,89),(-49,66)],
            29,58,claro,ACERO,4)
    m.caja(-130,40,20,144,14,40,claro,5,canto=ACERO,bisel=2)
    m.caja(-192,62,10,12,35,20,ACERO,2)
    m.caja(-118,54,11,139,9,22,oscuro,2)
    m.caja(-192,78,17,21,12,34,ACERO,3,bisel=1)
    m.caja(-203,82,14,5,41,28,TINTA,2)
    m.caja(-206,82,9,3,23,18,led,1)
    m.caja(-112,55,24,117,5,48,ACERO,2,borde=.42)
    m.caja(-189,101,22,23,14,44,TINTA,3)
    m.caja(-7,118,13,39,10,26,oscuro,3)
    m.caja(23,-61,25,58,14,50,cuerpo,4,bisel=2)
    for a,b in [((-94,35),(-86,1)),((-86,1),(-10,1)),((-58,34),(-54,17)),((-54,17),(-62,10))]:
        m.prisma((*a,0),(*b,0),4,ACERO if a[0]>-65 else oscuro)
    for s in (-1,1):
        def tapa(puntos,z,d,c):
            m.placa(puntos,z if s==1 else d-z,d,c,TINTA,borde=.56)
        tapa([(-37,53),(-6,55),(37,-53),(8,-53)],25,5,claro)
        tapa([(-71,70),(-40,110),(36,105),(48,81),(34,45),(-46,48)],34,10,cuerpo)
        tapa([(-64,71),(-34,101),(29,99),(39,82),(27,54),(-43,55)],35,3,'4c285d')
        tapa([(-153,71),(-103,122),(-83,120),(-128,69)],30.2,3,oscuro)
        tapa([(-145,75),(-105,116),(-98,115),(-136,75)],31,1,led if siete else ACERO)
        # Ranura de salida, seguro y ventilación.
        tapa([(-172,49),(-86,49),(-93,58),(-163,58)],25,3,oscuro)
        tapa([(-164,51),(-130,51),(-128,55),(-163,55)],26,2,led)
        for k in range(3):
            x = -96+7*k
            tapa([(x,80),(x+5,80),(x+12,88),(x+7,88)],30,2,ACERO)
        for i in range(5):
            t = 6-11*i
            tapa([(t*-.24-12,t),(t*-.24+9,t),(t*-.24+9,t-5),(t*-.24-12,t-5)],26,5,oscuro)
        for x,y,z in [(-181,84,29),(-52,89,30),(-43,62,34),(23,62,35),(25,-42,25)]:
            m.prisma((x,y,(z-1)*s),(x,y,(z+1.5)*s),2.7,ACERO,6,borde=.25)
        cifra = [(-16,93),(12,93),(-9,61)] if siete else [(7,92),(-10,92),(-19,67),(-15,61),(1,61),(6,74),(-12,74)]
        for a,b in zip(cifra,cifra[1:]):
            m.prisma((a[0]*s,a[1],35*s),(b[0]*s,b[1],35*s),3.6,led,6,borde=0)
        m.prisma((-192,47,s*16),(-124,47,s*16),2,led,6,borde=.05)
        if siete:
            m.prisma((20,-52,25*s),(4,-9,25*s),2,led,6,borde=0)
    return m


def escudo():
    m = Malla()
    # Tapa de impresora con asa, dos bisagras y muesca de salida.
    m.prisma((0,-95,-72),(0,95,-72),16,TINTA)
    for y in [-82,82]:
        m.caja(0,y,70,46,25,142,ACERO,6,bisel=4)
    m.caja(0,0,89,368,429,32,'554e61',42,canto=TINTA,bisel=7)
    m.caja(0,0,101,350,415,23,'e3d5ce',36,canto=ACERO,bisel=5)
    m.caja(0,-3,104,291,336,8,'635566',26,borde=.35)
    m.caja(0,-3,108,281,325,7,'fff0db',25,bisel=3,borde=.3)
    for s in (-1,1):
        x = 96*s
        m.caja(x,192,111,33,52,59,TINTA,6,bisel=5)
        m.caja(x,197,114,19,24,6,ACERO,4)
        m.caja(s*167,-77,104,31,157,42,'393346',9,bisel=4)
        for y in (-137,-32,103):
            m.prisma((s*165,y,99),(s*165,y,106),5,TINTA,6)
    m.caja(0,-189,116,165,43,24,'847787',10,bisel=4)
    m.caja(0,-194,118,129,25,6,TINTA,4)
    for s in (-1,1):
        m.prisma((s*96,195,114),(s*96,195,117),6,TINTA,8)
        for t in (-1,1):
            m.prisma((s*116,t*136,108),(s*116,t*136,110),4,ACERO,8,borde=.17)
            m.linea((s*113,t*136),(s*119,t*136),111,1.5,TINTA)
    m.caja(0,0,109,83,41,2,'4d445c',5,borde=.1)
    for y in (-19,22):
        m.caja(0,y,110,48,28,2,'4d445c',2,borde=0)
        m.caja(0,y,111,38,16,2,HUESO,borde=0)
    m.linea((-14,-20),(14,-20),112,3,TINTA)
    m.joya(29,7,110,4,2,'75d1c7','b9ffdd')
    # El origen queda en el asa, con holgura para la manga del personaje.
    m.vertices = [((x,y,z+.072),n,c) for (x,y,z),n,c in m.vertices]
    return m

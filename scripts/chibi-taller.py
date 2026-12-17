"""Dibuja las piezas modulares del taller. Python 3 y Pillow, sin entradas externas."""
import json, math
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
out=root/'media/chibi'
kit=json.loads((out/'kit.json').read_text())
kit.update(version=3,rows=17,note='Taller modular de Ariadna. Consulta docs/CHIBI.md.')
kit['pieces']=[p for p in kit['pieces'] if not p['id'].startswith('t-')]
for key,row,label,seq in [('reposo',8,'Reposo',[0,1,2]),('distancia',12,'Distancia',[0,1,2]),('fuerte',13,'Crítico',[0,1,1,2]),('defensa',14,'Defensa',[0,1,2]),('nivel',15,'Subir de nivel',list(range(6)))]:
    kit['anims'][key]=dict(row=row,label=label,seq=seq,optional=True,fps=3 if row==8 else 8,loop=row==8,dir=row==8)
for ch,name,colors in [('metal','Metal','69354b c17442 ffb64b ffe997'),('aura','Aura','772570 e85090 ff9abd fff3d5')]:
    kit['palettes'][ch]=dict(label=name,presets=[dict(id=ch,name=name,colors=['#'+c for c in colors.split()])])
    kit['default']['colors'][ch]=ch
for p in kit['palettes']['ojos']['presets']:
    if len(p['colors'])==3:p['colors'].append('#fff4f8')
S,H,E,R,B,G,M,A=[p['presets'][0]['colors'] for p in kit['palettes'].values()]
I='#1a1420'
W='#fff2da'
def frame(slot,n,layer,row,c):
    im=Image.new('RGBA',(48,48))
    d=ImageDraw.Draw(im)
    face=row if row<4 else row-8 if 8<=row<12 else 0 if row>=15 else 2
    side=face in (1,2)
    back=face==3
    step=c-1 if row<4 else 0
    j=(row-15)*3+c
    jump=[1,0,-1,-1,0,0][j] if row>=15 else 0
    x=24+({4:[-1,1,0],6:[-1,-1,0],12:[0,0,-1],13:[-1,1,0],14:[0,-1,-1]}.get(row,[0]*3)[c])
    y=jump+abs(step)+(1 if 8<=row<=11 and c==1 else 0)+(-1 if row==7 and c==1 else 0)
    if row==6 and c==1:y=-1
    def poly(points,f,o=I):
        d.polygon([(x+a,y+b) for a,b in points],fill=f,outline=o)
    def oval(a,b,u,v,f,o=I):
        d.ellipse((x+a,y+b,x+u,y+v),fill=f,outline=o)
    def line(coords,f,w=1):
        d.line([(x+a,y+b) for a,b in coords],fill=f,width=w)
    def dot(a,b,f):d.point((x+a,y+b),fill=f)
    def flower(a,b):
        for u,v in [(0,-3),(-3,-1),(3,-1),(-2,2),(2,2)]:
            oval(a+u-2,b+v-2,a+u+2,b+v+2,A[2],A[0]);dot(a+u,b+v-1,W)
        oval(a-1,b-1,a+1,b+1,M[3],M[1])
    def limb(a,b,u,v,p,w):
        line([(a,b),(u,v)],I,w+2);line([(a,b),(u,v)],p[1],w)
        line([(a-1,b),(u-1,v)],p[3])
    arms=[(-6,29,-8,34+step),(6,29,8,34-step)]
    if side:
        end={4:[(-6,29),(10,29),(4,33)],5:[(3,32),(7,22),(10,26)],12:[(6,28),(11,27),(7,25)],13:[(-7,23),(10,26),(8,34)],14:[(6,31),(10,28),(11,29)]}.get(row,[(1-step*4,34)]*3)[c]
        arms=[(0,29,*end)]
    if row==7 or row>=15 and j in [2,3,5]:arms=[(a,b,10 if a>=0 else -10,22) for a,b,_,_ in arms]
    legs=[(a,(a if not side else a//2)+step*sign*(4 if side else 0),45-y+jump-(3 if step*sign>0 else 0)) for sign,a in [(-1,-3),(1,3)]]
    if slot=='cuerpo':
        for a,u,v in legs:limb(a,36,u,v-1,S,4)
        for a,b,u,v in arms:limb(a,b,u,v,S,4);oval(u-2,v-2,u+2,v+2,S[3])
        w=[6,5,7,5,6,6,6][n]
        oval(-w,24,w,38,S[2]);poly([(-5,33),(5,33),(5,38),(-5,38)],B[1])
        oval(-10,8,10,27,S[1]);oval(-9,9,9,26,S[3],None)
        oval(-9,9,9,20,S[2],None)
        if n==2:oval(-8,27,8,34,S[2])
        if n==3:oval(-11,7,11,26,S[3])
        if n==1:line([(-9,21),(-7,22)],H[1]);line([(9,21),(7,22)],H[1])
        if n==4:poly([(-6,28),(-10,24),(-8,30)],W)
        if n in (5,6):
            for a in [-8,8]:line([(a,17),(a,22),(a//2,25)],M[1] if n==6 else A[1],2)
    elif slot=='cara' and not back:
        for a in ([6] if side else [-5,5]):
            b=19+n%2
            line([(a-2,23),(a+1,23)],'#ec998f')
            if row in [8,9,10] and c==2 or row==6 and c!=1 or n==5:
                line([(a-2,21),(a,20),(a+2,21)],I);continue
            oval(a-2,b-1,a+2,22,I)
            line([(a-2,b-1),(a+2,b-1-(n==2))],I,2)
            for z in range(3):line([(a-1,b+z),(a+1,b+z)],E[z])
            dot(a-1,b,E[3]);dot(a+1,b+2,W)
            if n in (1,3):dot(a+(3 if a>0 else -3),b-2,I)
            if n==4:line([(a,23),(a,25)],A[1])
        q=8 if side else 0
        line([(q-1,24),(q,24+(n==3)),(q+1,24)],'#913955')
    elif slot=='pelo':
        length=[23,38,27,32,40,26,36,25,31,40][n]
        if n==9:length=36+step
        if layer=='pelo_atras' or back:
            if (layer=='pelo_atras')==back:return im
            oval(-11,6,11,length,H[0])
            for a in range(-10,11,5):
                u=a+(-3 if a<0 else 3)
                poly([(a-2,14),(u,25),(u-2,length-3),(a,length),(a+3,length-6),(a+3,14)],H[1],H[0])
                line([(a,16),(u,24),(a,length-5)],H[2],2)
            if not back:return im
        oval(-12,5,12,24 if back else 17,H[1]);oval(-10,6,10,16,H[2],None)
        if n in (1,4,6,9):line([(-4,7),(-7,5),(-4,4),(0,4),(2,6)],H[3],2)
        if n in (1,4,8,9):
            for a in [-1,1]:
                if side and a==1:continue
                for z in range(2):
                    pts=[(a*(9+z),14),(a*(12+z),20),(a*(10+z),26),(a*(13+z),length-5),(a*(11+z),length)]
                    line(pts,H[0],4);line(pts,H[1],2);line(pts[1:3],H[2])
        if n==6:
            for a in [-10,10]:oval(a-5,6,a+5,16,H[1]);oval(a-3,8,a+3,12,H[2],None)
        for idx,a in enumerate(range(-10,11,4)):
            v=[[17,14,17,15,14,16],[16,14,13,17,15,14],[16,15,13,14,17,16],[16]*6,[14,13,15,17,16,14],[15,16,17,14,13,16],[14,15,17,16,15,14],[16,13,16,17,15,13],[16,15,14,13,15,17],[14,15,16,17,14,16]][n][idx]+(7 if abs(a)>7 and not(side and a>0) else 0)
            if back:v+=4
            if side and a<0:v+=6
            z=a+[-2,1,3,0,-3,2,1,-3,3,0][n]+(1 if side else 0)
            poly([(a-2,9),(a-3,v-3),(z,v),(a+3,v-3),(a+2,9)],H[1],H[0])
            line([(a,8),(a-1,11),(z,v-2)],H[2],2)
            dot(a-1,10+(idx%2),H[3])
            if a%3==0:dot(a,12,W)
        if n in (2,6,8):oval(-13,6,-6,13,H[2]);line([(-11,8),(-9,7)],H[3])
    elif slot=='camisa':
        w=5 if side else 6
        poly([(-w,27),(w,27),(w+1,36+n%3),(-w-1,36+n%3)],R[1])
        for a in range(-w+2,w,3):line([(a,28),(a,35)],R[2],2)
        line([(-w,35),(w,35)],M[2] if n%2 else B[3])
        if not back:
            poly([(-4,27),(4,27),(0,31+n%3)],W)
            if n%2:line([(0,30),(0,34)],A[1],2)
            else:oval(-2,30,2,34,M[2]);dot(0,32,I)
        for a,b,u,v in arms:
            limb(a,b,u,(v+b)//2 if n==4 else v-1,R,5)
            if n in (0,3,6):line([(u-2,v-2),(u+2,v-2)],B[0],2)
            if n>=2:oval(a-3,b-2,a+3,b+1,M[2] if n%2 else R[3])
            oval(u-2,v-1,u+2,v+2,S[3])
    elif slot in ('pantalon','calzado'):
        for a,u,v in legs:
            if slot=='pantalon':
                limb(a,36,u,v-(3 if n%2 else 5),B,4+n%3)
                if n>=3:poly([(-5,35),(5,35),(8,38+n%3),(-8,38+n%3)],B[2]);line([(-6,38+n%3),(6,38+n%3)],M[2])
            else:
                oval(u-3,v-4-n%3,u+3+int(side),v,B[0])
                line([(u-2,v-2),(u+2,v-2)],R[3] if n%2 else M[2],2)
                line([(u-2,v-1),(u+2,v-1)],W if n<3 else B[2])
    elif slot=='orejas':
        for a in ([-1] if side else [-1,1]):
            h=[4,4,4,4,8,12,2,4,9,3,5,3][n]
            if n in (4,5,8):
                poly([(a*9,36),(a*17,h),(a*14,21),(a*9,22)],S[2] if n==5 else A[1])
                line([(a*11,18),(a*15,h+4)],S[3]);oval(a*12-1,21,a*12+1,23,M[2])
            elif n in (3,7,10):
                radius=6 if n==7 else 5
                oval(a*10-radius,h,a*10+radius,h+radius*2,H[0]);oval(a*10-3,h+2,a*10+3,h+8,S[2])
            else:
                u={1:7,2:15,6:14,9:10}.get(n,12)
                poly([(a*4,9),(a*u,h),(a*(u+1),h+3),(a*11,14)],H[1])
                line([(a*7,9),(a*u,h+3),(a*10,11)],S[3],2)
                if n==11:line([(a*11,8),(a*13,5),(a*15,5)],M[2],2)
    elif slot=='cola':
        if back!=(layer=='cola_frente'):return im
        for z in range(3 if n==2 else 1):
            u=13+z; v=24+n%7+z*6+step
            if n==1:
                oval(-13,31,-6,38,W);break
            if n==2:
                poly([(-3,35),(-14,v+5),(-21,v-4),(-20,v-11),(-12,v-5)],H[2],I)
                line([(-19,v-8),(-16,v-4)],W,3);continue
            pts=[(-3,34),(-10,39),(-u,37),(-u-2,v)]
            w=3+n%4
            fur=R if n==3 else H
            for color,width in [(I,w+3),(fur[1],w+1),(fur[2],w-1)]:line(pts,color,width)
            oval(-u-4,v-2,-u+1,v+4,W if n%2 else H[3])
            if n in (3,7,9):line([(-u-4,v+6),(-u+2,v+4)],I,2)
            if n in (4,5,8):poly([(-u,v+2),(-20,v-7),(-14,v-4),(-9,v-8)],A[2])
    elif slot=='sombrero':
        if n==0:
            oval(-14,4,14,25,R[2])
            for a in [-1,1]:
                poly([(a*5,7),(a*12,4),(a*13,12)],R[3]);line([(a*10,10),(a*11,5)],W,3)
                for b in [11,16,21]:line([(a*13,b),(a*8,b-3)],I,3)
            if not back:
                d.ellipse((x-11,y+10,x+11,y+28),fill=(0,0,0,0),outline=W,width=2)
                line([(-8,8),(-2,5),(4,6)],I,2);oval(6,8,13,15,M[2]);dot(8,11,I);dot(11,11,I);dot(10,13,I)
        elif n==1:flower(10,10);flower(5,8);line([(9,16),(11,21)],M[2])
        elif n in (2,3):
            if n==3:
                for i in range(13):
                    a=i*math.pi/12
                    line([(round(r*math.cos(a)),17-round((r-1)*math.sin(a))) for r in [12,15]],M[2],2)
                d.ellipse((x-13,y+3,x+13,y+28),outline=M[2])
            oval(-13,4,13,13,B[1]);line([(-10,9),(-4,6),(6,6)],R[3],2)
            poly([(-12,11),(11,11),(14,14),(-10,13)],B[0])
            q=8 if side else 0
            poly([(q,6),(q+3,9),(q,12),(q-3,9)],A[1],W)
            if n==2:oval(-13,14,-7,20,A[0]);oval(-12,15,-8,19,I,A[3])
        elif n==4:oval(-10,4,10,7,None,M[3]);oval(-8,4,8,6,None,M[1])
        else:
            for a in [-1,1]:
                poly([(a*5,10),(a*10,4),(a*(n+7),4),(a*11,11)],M[1] if n!=7 else A[1])
                line([(a*7,8),(a*12,4)],M[3])
                if n==6:line([(a*11,6),(a*9,4)],M[2],2)
    elif slot=='capa' and back==(layer=='capa_frente'):
        for a in [-1,1]:
            if n==3:
                poly([(a*5,30),(a*18,12),(a*21,30),(a*17,26),(a*14,34),(a*9,30),(a*6,39)],B[0])
                line([(a*6,30),(a*18,13),(a*14,32)],A[1]);continue
            if n==2:
                for z in [0,1]:
                    u=a*15;v=21+13*z
                    oval(u-6,v-7,u+6,v+7,A[1]);oval(u-4,v-4,u+4,v+4,A[2],A[0])
                    line([(a*7,30),(u,v)],W)
                continue
            for z in range(4):
                u=20-2*z;v=(11+5*z if n==0 else 20+4*z)
                poly([(a*4,27),(a*u,v),(a*(u-2),v+7),(a*7,35)],(R,B,A,H)[n][2])
                line([(a*7,29),(a*(u-2),v+3)],(R,B,A,H)[n][3])
    elif slot=='arma' and back==(layer=='arma_atras'):
        _,_,u,v=arms[-1]
        off=0 if row not in (4,12,13) else [0,9,5][c]
        line([(u,v+2),(u+off,v-14+off)],I,5)
        line([(u,v),(u+off,v-13+off)],M[3],3)
        line([(u-3,v-2),(u+3,v-2)],M[1],2)
    elif slot=='accesorio':
        if n==0:flower(-7,29)
        elif n==2:
            oval(-12,29,-3,38,R[1]);oval(-9,31,-5,35,B[0])
            line([(-7,34),(13,25)],I,4);line([(-7,34),(13,25)],M[2])
        elif n==3:
            line([(-12,39),(-12,20)],I,4);line([(-12,39),(-12,20)],M[1],2)
            poly([(-18,19),(-6,19),(-6,25),(-18,25)],B[2]);line([(-17,21),(-7,21)],M[2])
        else:
            d.ellipse((x-18,y+16,x+18,y+24),outline=A[2])
            if not back:d.rectangle((x-11,y+16,x+11,y+23),fill=(0,0,0,0))
    if row==6 and c==2:im=im.transpose(Image.Transpose.ROTATE_90).transform(im.size,Image.Transform.AFFINE,(1,0,0,0,1,-2))
    # Los adornos asimétricos conservan su lado anatómico al girar.
    if face==1:
        if slot=='sombrero' and n==1:
            im=Image.new('RGBA',(48,48))
            d=ImageDraw.Draw(im);flower(-9,9)
        if slot=='sombrero' and n==2:
            d.rectangle((x-13,y+14,x-7,y+20),fill=(0,0,0,0))
        if slot=='accesorio' and n==0:
            im=Image.new('RGBA',(48,48))
        im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if slot=='cara' and n==4:ImageDraw.Draw(im).point((15,22),A[3])
    return im

names=dict(cuerpo='Humano Bestial Robusto Pequeño Alado Escamas Astral',cara='Ámbar Serena Firme Alegre Rúnica Soñadora',pelo='Mechones Cascada Coleta Bob Ondas Puntas Moños Rebelde Trenza Melena',camisa='Sudadera Gala Cadete Oficial Verano Abrigo Piloto Uniforme',pantalon='Cargo Viaje Corto Plisada Falda Túnica',calzado='Urbanas Botines Botas Tenis Altas Grebas',sombrero='Tigre Camelias Visera Engranaje Halo Cuernos Astas Diablo',capa='Plumas Cuervo Cristal Murciélago',orejas='Gato Conejo Zorro Oso Aletas Elfo Lobo Ratón Dragón Caballo Panda Cornamenta',cola='Gato Conejo Zorro Tigre Acuática Sirena Lobo Mapache Dragón Panda Ratón Caballo',arma='Estoque',accesorio='Flor Órbita Guitarra Martillo')
def pid(s,n):return 't-'+s+'-'+str(n)
for slot,labels in names.items():
    for n,name in enumerate(labels.split()):
        layers=[]
        for layer in next(s['layers'] for s in kit['slots'] if s['key']==slot):
            sheet=Image.new('RGBA',(144,816))
            for row in range(17):
                for c in range(3):sheet.paste(frame(slot,n,layer,row,c),(48*c,48*row))
            if not sheet.getbbox():continue
            file='taller/'+pid(slot,n)+'-'+layer+'.png'
            (out/'taller').mkdir(exist_ok=True)
            sheet.save(out/file,optimize=True)
            layers.append(dict(layer=layer,file=file))
        kit['pieces'].append(dict(id=pid(slot,n),slot=slot,name=name,razas=[],layers=layers))
kit['default']['parts']={s:pid(s,0) for s in ['cuerpo','cara','pelo','camisa','pantalon','calzado']}
# Cada línea sigue el orden del PDF. Cuerpo, orejas, cola, sombrero, alas, pelo, acento.
lines="""1 0 0 - - d697ad b95a84
5 5 4 - - d4bdc7 755092
2 3 - 5 - c68150 945235
0 - - 2 0 373456 40599c
1 9 11 - - ab5139 b93540
4 5 - - 3 9a588e 693595
1 6 6 - - ca7756 c53230
1 1 1 - - f995ad f07596
1 2 2 - - f8dabe ce3221
4 - - 5 0 f86924 ff8820
5 8 5 - - 354594 236dc4
2 3 - - - 865339 58353a
2 3 0 5 - 9c3b38 cd2628
6 4 - 4 - bba4fc 647ffa
3 - - 5 - e57839 8a4422
0 5 - - - e9d98f 679053
5 4 5 - - 88bef4 3979d0
1 6 6 - - d7e3ff 687db3
1 9 1 6 - c39a66 52844a
6 - - 3 - cdc2e6 9a3668
3 5 - - - a46442 a4452a
3 7 1 - - e69f55 d38131
2 4 4 - 1 8b7950 638669
4 5 - 1 2 f3daac 89ae59
1 10 7 - - 90664d 975031
1 10 9 - - df6a42 c84523
3 7 10 - - f4e5ed c46882
1 0 3 0 - 492337 ff9226
4 - - - 0 d5cebf 927458
2 8 8 7 - b33847 c12639
1 3 1 5 - f2dbea b886ca
0 5 - 1 - c494be 95ac4a
6 - - 3 - eddbea b72b49
2 11 8 6 - a89068 856e45
5 8 4 - - cf90cd 99568c
4 5 - - 2 e29bee b940af
4 - - - 1 462760 5c3db1
5 4 5 5 - ffe5d9 f85a33
6 - - 4 - 9570c2 6f439c
4 5 - 4 1 393458 475dc0
4 11 3 - 2 fac533 e89f32
2 8 4 - - 5c8664 487453
5 4 8 - - 243553 4977ba
2 5 - 7 3 d52e57 e23347
4 - - 4 0 fff3cf e9b642
4 10 - - 1 9e80b6 765196
0 5 - - 3 ee97a8 b8224b
4 8 8 6 0 4381dc 157bd9
2 3 - - - 503a33 8e563b
6 8 8 5 3 e4dce1 ad2533"""
races=json.loads((root/'src/catalog.json').read_text())['races']
kit['plantillas']={}
def parts(**kw):return {s:pid(s,n) for s,n in kw.items() if n is not None}
def outfit(i):
    return parts(pelo=[1,4,2,0,8,7,9,6,5,3][i%10],cara=i%5,camisa=i%8,pantalon=i%6,calzado=(i//2)%6)
profiles={}
for i,(r,l) in enumerate(zip(races,lines.splitlines(),strict=True)):
    b,e,t,h,w,hair,tint=l.split()
    p={s:pid(s,int(n)) for s,n in zip(['cuerpo','orejas','cola','sombrero','capa'],[b,e,t,h,w]) if n!='-'}
    if i in (19,32):p.update(parts(accesorio=1))
    if i==31:p.update(parts(accesorio=0))
    colors={'extra':'#'+tint,'aura':'#'+tint}
    if i==27:colors['ropa']='#ff9226'
    if i==19:p['sombrero']=pid('sombrero',2)
    sug=outfit(i)
    if i==27:sug.update(parts(pelo=0,camisa=0,pantalon=0))
    if i==31:sug.update(parts(pelo=4,camisa=1,pantalon=3))
    if i==19:sug.update(parts(pelo=7,camisa=2))
    kit['plantillas'][r['name']]=dict(parts=p,colors=colors,sugeridas=list(sug.values()))
    profiles[r['name']]=dict(parts={**sug,**p},colors={**colors,'pelo':'#'+hair,'ropa':'#'+tint})
# Orden de lore/npcs.json. Raza visual opcional, pelo, vestuario y motivo.
npcdata="""3 d97242 387267 1 -
0 f3c8eb 893bb2 4 1
40 332240 512b76 5 -
11 c88751 782896 7 -
1 f2dfcf c39551 9 4
0 cb984e a72e24 5 -
0 2e2d4e 495587 0 -
44 f1a9c2 bb2040 9 7
39 41213d bd2866 6 -
37 42213e 892455 1 -
40 c6a6e5 8044b3 0 -
28 d66739 893847 7 -
0 cbd6ff 3a67b4 4 1
0 8db440 5c861c 5 -
0 e1d3ca 514590 0 -
0 d7dfff 356498 8 -
0 9582f9 697edc 9 -
0 e8804c 925437 2 5
0 d1b8dd 614894 1 -
0 b85a34 da5a23 7 -"""
npc={}
for i,(r,l) in enumerate(zip(json.loads((root/'lore/npcs.json').read_text()),npcdata.splitlines(),strict=True)):
    race,hair,tint,cut,hat=l.split()
    p=dict(kit['plantillas'][races[int(race)-1]['name']]['parts']) if int(race) else parts(cuerpo=2 if i in (5,17) else 0)
    if hat!='-':p.update(parts(sombrero=int(hat)))
    if i in [7,8]:p.update(parts(capa=3))
    if i==11:
        p.pop('sombrero',None);p.update(parts(accesorio=2))
    if i in (5,17):p.update(parts(accesorio=3))
    npc[r['name']]=dict(parts={**outfit(i),**p,**parts(pelo=int(cut))},colors=dict(pelo='#'+hair,ropa='#'+tint,aura='#'+tint))
kit['npc']=npc
kit['muestras']=profiles
(out/'kit.json').write_text(json.dumps(kit,ensure_ascii=False,indent=1)+'\n')

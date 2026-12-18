"""Arte original para la mesa. Ejecutar con Python 3 y Pillow desde la raíz."""
from PIL import Image,ImageDraw,ImageColor
from pathlib import Path
import json, math
out=Path("media/chibi/combate")
out.mkdir(exist_ok=True)
ink='#1b152b'
gold='#ffdb85'
white='#fff4db'
def shade(c,k):
    return tuple(min(255,int(v*k)) for v in ImageColor.getrgb(c))
def box(x,y,w,h,c):
    d.rectangle((x,y,x+w-1,y+h-1),fill=c,outline=ink if w>3 and h>3 else None)
def ball(x,y,w,h,c):
    d.ellipse((x-w,y-h,x+w,y+h),fill=c,outline=ink)
def poly(c,*pts):d.polygon(pts,fill=c,outline=ink)
def line(c,*pts,w=1):d.line(pts,fill=c,width=w)
def frame():
    global d
    im=Image.new('RGBA',(48,48));d=ImageDraw.Draw(im);return im
def glow(x,y,c):
    line(c,(x-3,y),(x+3,y));line(c,(x,y-3),(x,y+3));box(x-1,y-1,3,3,white)
# Silueta, pelo, túnica, accesorio
styles="""cat 463451 b44d78 claw
snake 33585a 60ac83 fang
tusk 906456 567892 axe
penguin 253155 6daecb shield
horse 8a4937 416f95 lance
bat 473b69 a33b60 fang
dog b87149 417d84 claw
rabbit fce4dd be6496 orb
fox e58042 a52b46 orb
fire d5413b f58c31 lance
fin 245079 2995a4 lance
bear 71412f 96573c claw
bull 49353d b33c38 axe
jelly d992ea 7050bc orb
beard d37d42 465873 axe
elf eeca79 39816b bow
fin 358696 695ab1 orb
wolf d0eafa 5887c1 claw
antler 985937 58845d bow
robot c963ae 4e426a gun
curl 855239 689041 blade
round e0a666 955838 shield
shell 536e49 cba645 shield
fairy f29ed7 5dc2bf orb
mask 81798b 366597 axe
mask d36338 72403e claw
round e1ddf3 8375b5 flask
tiger ed963d 943d30 claw
bird e5d9ba 6e4839 bow
dino 577b4a a74b36 fang
ram fff2d5 a693bb orb
leaf 84b44d 287873 orb
steel bfc6d6 544daa blade
spike 926947 785650 shield
lizard 75bd83 3e6c66 fang
fairy 7c67be d24e9f orb
bird 262b51 4c54a6 lance
fin f18051 4172ab blade
ghost 9ee4ef 5866a9 orb
dark 48365b 812c63 blade
bee d99e31 554172 lance
dino 346b57 4f8a63 claw
orca 242642 4995bf fang
oni cd5558 594697 axe
angel fff1b7 6ca5d9 lance
owl 89604a c79058 orb
bat 473040 a22145 blade
crystal 6ccde8 405faa orb
bear 453b45 86614b shield
dragon 335a69 c24752 lance""".splitlines()
def hero(i,row,j):
    im=frame()
    kind,h,c,item=styles[i].split();h='#'+h;c='#'+c
    dark=shade(c,.55);light=shade(h,1.24);skin=['#f6bd96','#d78a66','#ffdbb4','#ad6856'][i%4]
    side=row in (1,2,4,5,6);back=row==3
    x=22 if side else 24
    y=18+(j!=1 if row<4 else [0,-2,0][j] if row==7 else 0)
    if row==4:x+=[-2,3,1][j]
    if row==6:x-=3
    if row==6 and j==1:y-=4
    if row==5:y-=j
    for z in [-1,1]:
        def pt(a,b):return x+z*a,y+b
        if kind in ('bat','bird','fire','angel','dark','dragon','owl','fairy','bee'):
            wing=white if kind in ('angel','bee') else light if kind=='fairy' else h
            poly(wing,pt(5,13),pt(20,0-j),pt(18,12),pt(15,10),pt(14,17),pt(8,20))
            line(dark,pt(8,14),pt(17,7))
        if kind in ('fox','cat','mask','tiger','wolf','snake','dino','lizard','orca','fin','horse','dog') and z==-1:
            line(ink,pt(4,21),pt(13,20),pt(17,12+j),w=7)
            line(h,pt(4,21),pt(13,20),pt(17,12+j),w=5)
            line(white,pt(16,14+j),pt(17,12+j),w=3)
        step=(j-1)*z if row<4 else 0
        box(x+z*4-3+step*2,y+19-abs(step),7,8,dark)
        box(x+z*4-3+step*2,y+24-abs(step),8,4,ink)
        box(x+z*4-2+step*2,y+24-abs(step),5,1,gold)
    poly(dark,(x-6,y+8),(x+6,y+8),(x+10,y+21),(x-9,y+21))
    box(x-6,y+9,13,12,c);box(x-5,y+18,11,2,ink);box(x-1,y+18,3,2,gold)
    if kind=='shell':ball(x-6,y+15,7,9,'#596e41')
    for z in [-1,1]:
        ball(x+z*7,y+14,3,4,c);ball(x+z*7,y+17,2,2,skin)
    ball(x,y,12,11,shade(h,.62));ball(x,y-2,11,9,h)
    if not back:
        a=x+(4 if side else 0)
        ball(a,y+3,8 if side else 10,7,skin)
        if kind in ('mask','penguin','orca','robot','owl'):box(a-7,y,16,6,ink)
        for b in ([4] if side else [-5,5]):
            box(a+b-2,y+1,4,5,ink);box(a+b-1,y+3,2,2,gold if i%2 else '#69e0ed');box(a+b-1,y+1,1,1,white)
        if kind in ('bird','owl','penguin'):poly(gold,(a,y+5),(a+4,y+5),(a+2,y+8))
        if kind=='beard':poly(h,(a-8,y+6),(a+7,y+6),(a,y+15))
        if kind=='tusk':
            for z in [-1,1]:poly(white,pt(z*6,6),pt(z*10,3),pt(z*7,11))
    for z in [-1,1]:
        if kind in ('cat','tiger','fox','wolf','bat','owl','elf','dog','horse'):
            ear=15 if kind=='elf' else 11
            poly(h,pt(3,-7),pt(ear,-14 if kind!='elf' else -3),pt(10,1))
            line('#fa9d99',pt(7,-6),pt(ear-1,-9 if kind!='elf' else -3),w=2)
        if kind in ('bear','round','ram','curl','mask','tusk','robot'):
            ball(*pt(10,-6),5,5,h);ball(*pt(10,-6),3,3,gold if kind=='ram' else c)
        if kind=='rabbit':ball(*pt(6,-10),3,7,h);line('#ee98ac',pt(6,-15),pt(6,-9),w=2)
        if kind in ('bull','oni','dragon','steel','antler'):
            poly(gold,pt(6,-7),pt(13,-16),pt(11,-4))
            if kind=='antler':line(ink,pt(11,-9),pt(15,-11),pt(15,-15),w=2)
        if kind in ('angel','dark'):d.ellipse((x-10,y-16,x+10,y-12),outline=gold if kind=='angel' else ink,width=2)
        if kind in ('bee','fairy'):line(ink,pt(4,-8),pt(8,-14));ball(*pt(8,-14),2,2,gold)
        if kind in ('fin','jelly','orca','snake','lizard'):poly(c,pt(9,-5),pt(16,-8),pt(11,5))
        if kind in ('spike','crystal','fire','leaf','dino','ghost'):poly(c,pt(0,-8),pt(6,-15),pt(9,-6))
        if kind in ('mask','tiger','bee'):line(ink,pt(9,-8),pt(6,-4),w=2)
    if not back:
        for u in range(-8,9,4):
            poly(h,(x+u-3,y-5),(x+u+3,y-5),(x+u-1,y+(u+i)%4-1))
    line(light,(x-7,y-6),(x-3,y-8),(x+1,y-8),w=2)
    box(x-6,y+10,13,3,gold if i%3 else c)
    if not back:
        X=x+9+(5 if row==4 and j==1 else 0);Y=y+16-(j*4 if row==5 else 0)
        if item=='shield':poly(gold,(X-5,Y-5),(X+5,Y-5),(X+4,Y+3),(X,Y+7),(X-4,Y+3));ball(X,Y,3,3,c)
        elif item in ('claw','fang'):
            for u in [-3,0,3]:line(white,(X,Y+u),(X+6,Y+u-3),w=2)
        elif item in ('orb','flask'):ball(X,Y-2,4,5,ink);ball(X,Y-2,3,3,'#68eeed');box(X-2,Y-7,4,2,gold)
        elif item=='gun':box(X-1,Y-4,10,5,ink);box(X,Y-3,7,2,'#9aeaff')
        elif item=='bow':line(gold,(X,Y-9),(X+5,Y),(X,Y+8),w=2);line(white,(X,Y-9),(X,Y+8))
        else:
            line(ink,(X-1,Y+5),(X+2,Y-10),w=3);line(gold,(X-1,Y+4),(X+2,Y-9))
            if item=='axe':box(X-2,Y-12,9,6,'#c3c8db')
            else:poly(white,(X-1,Y-4),(X+3,Y-16),(X+4,Y-5))
        if row==5:glow(X,Y-7,'#62eafa')
        if row==4 and j==1:glow(43,26,gold)
    if row==1:im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if row==6 and j==2:im=im.rotate(90,center=(24,24)).transform((48,48),Image.Transform.AFFINE,(1,0,0,0,1,-5))
    return im
assert len(styles)==50
for i in range(50):
    sheet=Image.new('RGBA',(144,384))
    for r in range(8):
        for j in range(3):sheet.paste(hero(i,r,j),(48*j,48*r))
    sheet.save(out/('raza_%02d.png'%(i+1)))
# Bestiario: las tiras miran a la izquierda, como las invocaciones.
def monster(n,r,j):
    im=frame();x=25-([0,6,2][j] if r==1 else 0);y=27-(j if r==2 else int(j==1))
    if r==3:x+=3
    if r==4:y-=4
    c='#'+('a45869 423453 b58049 75868f b25357 5e9869 6fcde2 ae80df ece4d3 706b88 9cabc0 7f7c96 f8ad46 db7738 923e33 bd8550 84bc57 6e3839 e380ae c87937 d88578 72b6a0 733b74 bb4235 9da7ae 704350 e3a166'.split()[n])
    hi=shade(c,1.28);lo=shade(c,.55)
    for z in (-1,1):
        for a in range(3 if n in (0,5,7,25) else 1):
            pts=[(x+z*(6+a*2),y+2),(x+z*(11+a*3),y+5-a*3),(x+z*(12+a*3),y+15-a*3-j)]
            line(ink,*pts,w=5);line(c,*pts,w=2)
    ball(x,y,14,12,lo);ball(x,y-2,13,11,c)
    if n==0:
        for a in [-10,7]:poly(c,(x+a-3,y-7),(x+a,y-17),(x+a+6,y-9))
        ball(x-4,y+6,7,4,'#fa9f9a')
        for a in [-7,-2]:box(x+a,y+5,2,2,ink)
    elif n in (1,6,8,10):
        for t in range(13):
            a=t*math.pi*2/13
            u,v=int(11*math.cos(a)),int(11*math.sin(a))
            poly(hi if t%2 else c,(x+u-4,y+v),(x+u*3//2,y+v*3//2),(x+u+4,y+v+3))
        if n==10:
            for a in [-9,0,9]:d.ellipse((x+a-5,y-17,x+a+5,y+2),outline=white,width=2)
    elif n in (2,3,9,11,21,22,24):
        box(x-14,y-13,29,26,c);box(x-12,y-11,25,7,lo)
        if n==2:
            for z in [-1,1]:poly(hi,(x,y-12),(x+z*13,y-15),(x+z*19,y-7),(x+z*5,y-6))
        if n in (9,11,24):box(x-9,y-19,18,13,white);line(lo,(x-6,y-15),(x+4,y-15))
        if n==11:box(x-16,y-18,7,23,lo)
        if n==21:box(x-8,y-19,16,7,ink);box(x-6,y-17,12,3,'#7effcb')
        if n==22:ball(x,y-10,12,11,gold);ball(x,y-10,9,9,ink);ball(x,y-10,4,4,c)
        box(x-11,y+5,23,5,ink)
        for a in range(-9,10,4):poly(white,(x+a-2,y+5),(x+a+2,y+5),(x+a,y+9))
    elif n in (4,5,7):
        ball(x,y-8,17,10,c);line(ink,(x-16,y-5),(x+16,y-5),w=3)
        for a in [-9,1,8]:ball(x+a,y-12+a%4,3,2,white)
        if n==5:poly(hi,(x-8,y+9),(x-17,y-9),(x-17,y+6))
    elif n in (12,13,14,23):
        for a in ([-10,0,10] if n==14 else [0]):
            w=8 if n==14 else 15
            poly(gold,(x+a-w,y-11),(x+a+w,y-11),(x+a,y+13))
            line(c,(x+a-w,y-11),(x+a+w,y-11),w=5)
            for b in [-4,4]:ball(x+a+b,y-6,3,3,'#bc3d35')
        if n in (13,23):box(x-13,y-17,27,7,lo)
    elif n in (15,16,17,25):
        poly(c,(x-14,y-11),(x+14,y-11),(x+9,y+13),(x-9,y+13))
        box(x-15,y-14,30,5,white);box(x-4,y-20,4,8,lo)
        if n>=17:d.arc((x+5,y-8,x+20,y+9),270,90,fill=gold,width=3)
    elif n==18:
        for a in [-9,-2,6]:ball(x+a,y-8,7,6,hi)
        ball(x,y-16,4,4,'#e43b52')
    elif n==19:
        ball(x,y-5,17,9,gold)
        for a in [-8,0,8]:line(lo,(x+a-3,y-10),(x+a+2,y-4),w=2)
    elif n==20:
        ball(x,y-5,13,10,hi);ball(x,y-7,5,4,ink)
    elif n==26:
        box(x-14,y-11,28,21,c);ball(x-11,y,6,9,white);box(x-11,y-18,22,9,ink);box(x-15,y-11,30,3,ink)
    for a in [-8,2]:
        ball(x+a,y,4,4,ink);box(x+a-1,y-2,2,4,'#ff5362');box(x+a-1,y-2,2,1,white)
    if r==1:
        for a in range(3):line(white,(x-9,y-8+a*4),(x-17,y-3+a*4),(x-18,y+1+a*4),w=2)
        if j==1:glow(5,23,gold)
    if r==2:glow(x-12,y-10-j*3,hi)
    if r==3:glow(x-9,y-6,white)
    if r==5:im=im.resize((48,36-j*10),Image.Resampling.NEAREST);base=frame();base.paste(im,(0,46-im.height));im=base
    return im
for n,m in enumerate(json.load(open('lore/maple.json'))['creatures']):
    if m['id'] in (21,1013): continue  # Hojas de Patrick, ver docs/CHIBI.md.
    for r,anim in enumerate(['quieto','ataque','magia','golpe','esquiva','caer']):
        strip=Image.new('RGBA',(144,48))
        for j in range(3):strip.paste(monster(n,r,j),(48*j,0))
        strip.save(out/f"enemigo_{m['id']}_{anim}.png")

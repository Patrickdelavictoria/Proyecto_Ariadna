"""Vistas frontales originales sobre una cuadrícula de 96 px. Sin escalado de ilustraciones."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,math
root=Path(__file__).resolve().parents[1]
kit=json.loads((root/'media/chibi/kit.json').read_text())
def mix(c,t,a):
    return '#'+bytes(round(x*(1-a)+y*a) for x,y in zip(bytes.fromhex(c[1:]),bytes.fromhex(t[1:]))).hex()
def retrato(name,look):
    im=Image.new('RGBA',(96,96));d=ImageDraw.Draw(im)
    n=lambda s:int(look['parts'].get(s,'x-99').split('-')[-1])
    hair=look['colors']['pelo'];cloth=look['colors']['ropa']
    ink='#160f22';black='#292039';steel='#4b425c';white='#fff1da';gold='#ffc85c';bronze='#a36343'
    skin='#ffcaab';blush='#c47776'
    h=mix(hair,ink,.54);light=mix(hair,white,.5)
    r=mix(cloth,ink,.58);shine=mix(cloth,white,.38)
    def poly(pts,c,o=ink):d.polygon([(48+x,y) for x,y in pts],c,o)
    def line(pts,c,w=1):d.line([(48+x,y) for x,y in pts],c,w)
    def oval(x,y,u,v,c,o=ink):d.ellipse((48+x,y,48+u,v),c,o)
    def gem(x,y,c):poly([(x-2,y),(x,y-3),(x+2,y),(x,y+3)],c)
    def flower(x,y):
        for a,b in [(0,-3),(-3,-1),(3,-1),(-2,3),(2,3)]:
            oval(x+a-2,y+b-2,x+a+2,y+b+2,white,blush)
        gem(x,y,gold)
    def both(pts,c,o=ink):
        for s in [-1,1]:poly([(x*s,y) for x,y in pts],c,o)
    wings=n('capa');hat=n('sombrero');ear=n('orejas');tail=n('cola')
    robust=n('cuerpo')==2 or name in ['Brando','Edwin','Thorgar','Raegar']
    long=n('pelo') in [1,3,4,6,8,9] and not robust
    skirt=n('pantalon')>=3 and not robust
    if name in ['Alice','Hoshika','Siren','Hada','Siren','Ninfa','Noire','Astrid']:skirt=True
    if wings!=99:
        for s in [-1,1]:
            if wings==3:
                both([(7,35),(31,17),(43,12),(37,23),(42,51),(32,43),(26,55),(22,48),(10,60)],r)
                for z in [26,36]:line([(s*12,42),(s*32,22),(s*z,45)],cloth,2)
            elif wings==2:
                for z in [0,1]:
                    a=27*s;b=28+25*z
                    oval(a-12,b-16,a+12,b+16,r)
                    oval(a-9,b-13,a+9,b+13,cloth,shine)
                    gem(a,b,white);line([(a,b),(s*10,41)],gold)
            else:
                for z in range(6):
                    a=42-3*z;b=(7 if wings==0 else 18)+8*z
                    poly([(s*9,35),(s*a,b),(s*(a-3),b+12),(s*8,55)],cloth if wings==0 else black)
                    line([(s*13,39),(s*(a-3),b+6)],white if wings==0 else shine,2)
    if tail!=99:
        if tail in [4,5,8]:
            poly([(-5,50),(-22,63),(-32,57),(-32,38),(-38,42),(-39,58),(-30,71),(-15,75),(5,61)],r)
            line([(-8,57),(-24,68),(-33,63),(-36,49)],cloth,4)
            poly([(-34,46),(-45,31),(-35,35),(-28,26),(-30,41)],shine)
        elif tail==2:
            for s in [-1,1]:
                for z in range(3):
                    a=40-z*6;b=28+18*z
                    poly([(s*6,52),(s*(a-11),b),(s*a,b-12),(s*(a+2),b+6),(s*(a-7),b+12)],cloth)
                    line([(s*a,b-9),(s*(a-3),b+1)],white,4)
        elif tail==1:oval(-22,49,-9,62,white)
        else:
            pts=[(-4,52),(-18,58),(-29,69),(-35,66),(-36,52)]
            w=4 if tail in (0,10) else 10
            for col,width in [(ink,w+2),(r,w),(cloth,w-3)]:line(pts,col,width)
            oval(-36-w//2,45,-36+w//2,55,white)
            if tail in [3,7,9]:
                for a,b in [(-35,58),(-33,64),(-25,64)]:line([(a-4,b),(a+4,b+3)],ink,3)
    coat=name in ['Jojaro','Kanaria','Kaien Arashi','Orion','Kairo','Sebastián','Ciel','Ulfar','Lucerian','Ex-Machina','Datenshi','Vampir','Elfo','Fukurō'] or n('camisa')==5
    if coat:both([(6,35),(14,37),(24,77),(14,72),(6,81)],r)
    if long:
        for s in [-1,1]:
            for z in range(3):
                a=s*(10+z*3);b=43+4*z
                poly([(s*9,14),(a,22),(a+s*5,b-5),(a,b+5),(a-s*3,b),(s*6,32)],h)
                line([(s*10,21),(a,b-11),(a+s*2,b-4),(a,b)],hair,2)
    w=14 if robust else 10
    for s in [-1,1]:
        a=s*(8 if robust else 6);u=a+s*2
        poly([(s,49),(a+s*5,50),(u+s*4,65),(u+s*3,81),(u-s*3,81),(s*2,68)],skin if skirt else black)
        line([(a+s*2,55),(a+s*3,65),(u,78)],blush if skirt else steel,2)
        poly([(u-4,68),(u+4,68),(u+4,81),(u+5,87),(u+5,89),(u-5,89),(u-5,84)],black)
        for b in (69,75,84,87):line([(u-3,b),(u+3,b)],gold if b==69 else steel,2)
        line([(u-3,86),(u,85),(u+3,86)],shine)
    poly([(-5,29),(-w,32),(-w+2,45),(-w,55),(w,55),(w-2,45),(w,32),(5,29)],r)
    both([(1,34),(w-1,31),(w-3,44),(w-2,49),(3,46)],cloth,r)
    if skirt:
        poly([(-8,47),(-15,61),(0,64),(15,61),(8,47)],r)
        for a in range(-10,11,4):line([(a//2,50),(a,60)],cloth,3)
        line([(-13,60),(0,62),(13,60)],gold)
    if coat:both([(3,38),(w,33),(w-1,48),(19,72),(12,68),(6,57)],black)
    poly([(-5,31),(0,43),(5,31)],white)
    both([(1,36),(6,30),(9,34),(6,35),(8,38),(1,44)],steel)
    for a in range(37,48,4):gem(0,a,gold if a==37 else bronze)
    line([(-w+2,49),(w-2,49)],ink,4);line([(-w+2,48),(w-2,48)],bronze)
    gem(0,49,gold)
    for s in [-1,1]:
        a=s*(w+4)
        oval(a-3,53,a+3,61,skin);line([(a-1,56),(a-1,59)],blush)
        poly([(s*(w-2),31),(a+s*2,33),(a+s*3,45),(a+s*5,52),(a+s*3,56),(a-s*4,55),(a-s*4,42)],r)
        line([(a,35),(a+s,45),(a,51)],cloth,4)
        line([(a-3,52),(a+3,52)],gold,2)
        if robust or hat==3:oval(a-6,30,a+5,38,bronze);line([(a-4,34),(a+3,34)],gold,2)
        else:line([(a-2,36),(a,41),(a+2,40)],shine)
    if hat==0:
        oval(-15,9,15,35,cloth);oval(-13,11,13,33,white)
        for a in [17,23,29]:both([(14,a-3),(9,a),(14,a+2)],ink)
    if ear in [4,5,8]:both([(8,21),(18,16),(13,25),(8,26)],skin)
    elif ear in [3,7,10]:
        for a in [-10,10]:oval(a-5,7,a+5,17,h);oval(a-3,9,a+3,15,blush)
    elif ear!=99:
        top=1 if ear==1 else 5
        both([(4,13),(13,top),(15,top+4),(11,20)],cloth if hat==0 else hair)
        both([(7,13),(12,top+4),(12,15)],skin,blush)
    oval(-11,10,11,31,blush);oval(-9,14,9,30,skin,None)
    for a in [-5,5]:
        line([(a-2,22),(a+2,22)],ink,2)
        oval(a-2,22,a+2,26,cloth);line([(a-1,25),(a+1,25)],shine)
        d.point((48+a-1,23),white);line([(a-2,27),(a,27)],blush)
    line([(-1,28),(1,28)],r)
    oval(-12,9,12,20,h);oval(-10,10,10,18,hair,None)
    for idx,a in enumerate(range(-10,11,4)):
        b=18+(idx*3+n('pelo'))%4+(8 if abs(a)>8 else 0)
        u=a+[1,-2,3,-1,2,-3,1,3,0,-2][n('pelo')]
        poly([(a-2,15),(a-3,b-3),(u,b),(a+3,b-5),(a+2,13)],hair,h)
        line([(a-1,13),(a+1,14)],light)
    if hat==1 or name in ['Alice','Astrid','Akari']:flower(10,14);flower(6,10)
    if hat in (2,3):
        if hat==3:
            for z in range(15):
                a=z*math.pi/14
                line([(round(k*math.cos(a)),18-round(k*math.sin(a))) for k in (13,16)],gold,2)
        oval(-14,6,14,16,black);line([(-11,13),(0,10),(11,13)],cloth,2)
        line([(-10,15),(0,14),(10,15)],ink,3);gem(0,10,gold)
    if hat==4:oval(-11,4,11,8,None,gold)
    if hat in (5,6,7):
        both([(6,15),(13,9),(16,4),(17,12),(11,18)],bronze if hat!=7 else r)
        if hat==6:both([(11,11),(9,3),(14,8)],gold)
    if n('accesorio')==1:
        for a in [-1,1]:line([(a*13,20),(a*20,23),(a*13,26)],shine,2)
    # Variaciones de vestuario dibujadas para las siluetas de cada lámina.
    if name in ['Neko’s','Usagi','Astrid','Alice','Akari','Hada','Hoshika','Hamusuta','Ninfa','Aphrodi','Shironezumi','Hitsuji','Kurage-zoku','Noire','Ciel']:
        both([(1,36),(8,32),(9,41),(6,47),(15,58),(10,63),(1,61)],cloth,ink)
        both([(1,36),(7,31),(5,39)],white,blush)
        for a in range(-12,13,4):
            line([(a//2,47),(a,59)],shine,2)
            oval(a-2,59,a+2,62,white,blush)
        line([(-8,46),(8,46)],r,3)
        gem(0,38,gold);gem(0,46,white)
        for a in [-6,6]:line([(a,64),(a,68)],skin,5)
        if name in ['Alice','Ninfa','Hada','Hoshika']:flower(7,45)
        if name=='Alice':
            both([(0,40),(4,42),(5,47),(9,57),(0,58)],white,blush)
            oval(-14,5,14,14,bronze);line([(-11,12),(11,12)],gold,2);flower(9,10)
    if name in ['Hebi','Siren','Shachi','Umikage-zoku','Koizoku','Kurage-zoku','Yamori','Kame','Wani']:
        both([(0,41),(10,34),(9,46),(16,76),(7,70),(0,57)],cloth)
        for s in [-1,1]:
            line([(s*9,43),(s*13,69),(s*5,58)],shine,2)
            for z in range(3):gem(s*(6+z),49+5*z,white)
        gem(0,46,gold)
        if name=='Kame':
            oval(-14,31,14,57,r);poly([(-8,40),(0,34),(8,40),(8,48),(0,54),(-8,48)],cloth,gold)
    if name in ['Fénix','Washi','Gekkō Penguin','Tenshi','Elfo','Chōzoku','Datenshi','Fukurō','Shika','Arashigarasu','Jojaro','Kanaria','Lucerian','Sebastián','Orion']:
        both([(1,33),(12,30),(19,40),(11,38),(12,42),(5,41)],r)
        for s in [-1,1]:
            for z in range(3):line([(s*(5+3*z),34),(s*(9+3*z),38)],gold,2)
            line([(s*4,45),(s*10,67),(s*12,60)],shine,2)
        gem(0,35,white)
    if robust:
        both([(2,37),(11,32),(13,41),(6,47),(3,44)],steel)
        both([(3,38),(10,35),(12,39),(5,41)],bronze)
        line([(-11,51),(11,51)],gold,2)
        for a in [-10,10]:
            oval(a-5,61,a+5,72,bronze);gem(a,66,gold)
        if name in ['Mamútida','Alice']:both([(8,32),(14,29),(15,23),(16,32),(11,37)],white)
    if name in ['Tora','Raegar','Reddopanda','Rakun','Inu','Ōkami Ártico','Kuma','Gorirā','Hobbit','Uma','Kairo']:
        both([(1,35),(10,29),(13,36),(9,46),(12,59),(3,57)],cloth)
        both([(1,35),(8,30),(7,37),(2,44)],r)
        for s in [-1,1]:
            line([(s*5,36),(s*5,48)],white)
            poly([(s*4,49),(s*9,48),(s*9,54),(s*5,54)],r)
        if name=='Tora':
            both([(1,56),(12,55),(14,68),(11,79),(5,79),(3,71)],white)
            for s in [-1,1]:
                line([(s*9,61),(s*11,69),(s*7,75)],blush,2)
                for a in (38,44,50):line([(s*11,a+3),(s*16,a)],ink,3)
            oval(-4,36,4,44,gold);line([(-2,39),(-2,40)],ink);line([(2,39),(2,40)],ink)
    if name in ['Oni','Vampir','Kōmori','Lycoris','Tauruzoku','Ryūzoku','Brando','Kaien Arashi','Buki','Ex-Machina']:
        both([(0,38),(15,28),(11,39),(6,45),(15,67),(7,62),(2,48)],r)
        for s in [-1,1]:
            line([(s*13,31),(s*3,42),(s*11,60)],shine,2)
            for z in range(3):gem(s*4,40+5*z,gold)
    if name in ['Jōōbachi','Kitsune','Rurizoku','Phantasma','Ankylosaurusu','Tiranozoku']:
        for z in range(4):
            both([(0,37+4*z),(9,34+4*z),(8,40+4*z),(0,43+4*z)],cloth if z%2 else black)
        if name=='Jōōbachi':
            for s in [-1,1]:line([(s*6,12),(s*11,3),(s*15,4)],ink,2);gem(s*15,5,gold)
    if name in ['Kuma','Gorirā','Ulfar','Thorgar','Hobbit','Enano','Hamusuta','Mamútida']:
        for a in range(-w,w+1,4):oval(a-3,30+abs(a)//3,a+3,37+abs(a)//3,light,h)
    if name in ['Ulfar','Ōkami Ártico']:
        both([(3,14),(12,3),(14,16)],light)
    if name in ['Vampir','Kōmori','Noire','Lycoris']:
        both([(7,11),(16,6),(14,14),(19,17),(9,17)],r)
    if name in ['Kairo','Kaien Arashi','Kanaria','Raegar','Brando','Hobbit','Jojaro']:
        for a in range(-10,11,4):
            poly([(a-3,14),(a+2,5+abs(a)//3),(a+2,11),(a+5,9),(a+1,16)],hair,h)
    if name in ['Hada','Chōzoku','Jōōbachi','Kurage-zoku']:
        both([(3,10),(10,4),(10,10),(15,6),(9,15)],shine)
    if name in ['Datenshi','Jojaro','Lucerian','Tenshi']:oval(-14,3,14,7,None,gold)
    if name=='Phantasma':
        both([(2,45),(12,37),(20,80),(13,73),(10,83),(6,66)],r)
    if name in ['Astrid','Hoshika','Ciel','Akari']:
        for s in [-1,1]:
            line([(s*10,17),(s*18,36),(s*21,55),(s*17,67),(s*23,62)],h,6)
            line([(s*10,17),(s*18,36),(s*21,55),(s*17,67),(s*23,62)],hair,4)
            line([(s*18,36),(s*20,55)],light)
    if name in ['Edwin','Thorgar','Ulfar','Raegar']:
        poly([(-9,25),(-5,28),(0,27),(6,28),(9,25),(6,35),(0,40),(-7,35)],h)
        for a in [-4,0,4]:line([(a,30),(a,34)],hair,2)
    if name in ['Thorgar','Edwin']:
        line([(-24,79),(-24,29)],ink,5);line([(-24,77),(-24,29)],bronze,3)
        poly([(-35,22),(-12,22),(-12,33),(-35,33)],steel);line([(-34,24),(-15,24)],gold,2)
    if name=='Raegar':
        oval(-22,47,-4,64,cloth);oval(-15,51,-8,58,black)
        line([(-12,56),(27,39)],ink,6);line([(-12,56),(27,39)],gold,2)
    return im

for group,path in [('muestras','vistas'),('npc','npcs')]:
    folder=root/'media'/path
    for i,(name,look) in enumerate(kit[group].items()):
        file='raza-%02d'%(i+1) if group=='muestras' else json.loads((root/'lore/npcs.json').read_text())[i]['img'][5:-5]+'-retro'
        retrato(name,look).save(folder/(file+'.png'),optimize=True)

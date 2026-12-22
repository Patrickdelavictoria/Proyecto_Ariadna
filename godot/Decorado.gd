extends Node2D
var efecto={}
var avance:=0.0:
 set(x):
  avance=x
  queue_redraw()
var caida=AnimationPlayer.new()
var juego

func _ready():
 juego=get_parent().get_parent()
 add_child(caida)
 var clip=Animation.new()
 clip.length=5.4
 var pista=clip.add_track(Animation.TYPE_VALUE)
 clip.track_set_path(pista,NodePath(".:avance"))
 for k in [[0.,0.],[.72,.02],[1.13,.065],[1.6,.22],[2.4,.46],[3.7,.81],[5.4,1.]]:
  clip.track_insert_key(pista,k[0],k[1])
 var lib=AnimationLibrary.new()
 lib.add_animation("hundimiento",clip)
 caida.add_animation_library("",lib)

func sprite(k,p,tam,paso=1,fila=0):
 var tex=juego.arte.get(k)
 if tex:draw_texture_rect_region(tex,Rect2(p-Vector2.ONE*tam/2,Vector2.ONE*tam),Rect2(48*paso,48*fila,48,48))

func pieza(k,p,s):
 if juego.piezas.has(k):draw_texture_rect_region(juego.atlas,Rect2(p-Vector2.ONE*s/2,Vector2.ONE*s),juego.piezas[k])

func _draw():
 var u=avance
 var c=Vector2(640,332)
 match efecto.get("tipo",""):
  "origen":
   draw_rect(Rect2(0,0,1280,720),Color("070715"))
   var centro=c-Vector2(0,u*290)
   var escala=1-u*.97
   draw_set_transform(centro,0,Vector2.ONE*escala)
   for i in range(-8,9):
    for j in range(-5,6):
     if abs(i)<=1 and abs(j)<=1 and u>.04:continue
     pieza("to"+str(abs(i+j)%4),Vector2(i,j)*86,87)
   for i in [-1,1]:
    pieza("pQ",Vector2(280*i,80),120)
    pieza("pD",Vector2(390*i,-160),142)
   draw_rect(Rect2(-116,-290,232,16),Color("fffcdd"))
   draw_set_transform(Vector2.ZERO)
   for i in 65:
    var t=Vector2.from_angle(i*2.4)
    var a=centro+t*(103+fmod(i*61+u*640,600))*escala
    draw_line(a,a+t*38*u,Color(1,.9,.66,.48*u),2)
   sprite("dranx/cuerpo",c+Vector2(0,u*176),110+48*u)
  "anda_a":
   var a=efecto.desde
   var b=efecto.hasta
   var p=Vector2(a[0],a[1]).lerp(Vector2(b[0],b[1]),u)
   sprite("combate/enemigo_21_hoja",c+p*48-Vector2(0,abs(sin(15*u))*6),36,int(u*11)%3,2 if b[0]>a[0] else 1)
  "puertas":
   var alfa=1-smoothstep(.74,1.,u)
   modulate.a=alfa
   draw_rect(Rect2(0,0,1280,720),Color("171021df"))
   for i in range(-5,6):
    for j in range(-3,4):pieza("tf0" if i==0 else "ta1",c+Vector2(i,j)*74,75)
   for lado in [-1,1]:
    for j in [-1,0,1]:
     var p=c+Vector2(lado*(180+abs(j)*30),j*139)
     for radio in [62,83,99]:draw_circle(p,radio,Color(1,.8,.34,.14))
     pieza("p7",p,124)
    pieza("pG",c+Vector2(lado*87,-84),80)
   sprite("dranx/cuerpo",c+Vector2(0,100-125*u),84,int(20*u)%3,3)
   var ancho=643*(1-smoothstep(0,.37,u))
   for x in [0,1280-ancho]:
    draw_rect(Rect2(x,0,ancho,720),Color("211925"))
    if ancho>0:draw_rect(Rect2(x,0,ancho,720),Color("b98b48"),false,5)
  "premio":
   draw_rect(Rect2(0,0,1280,720),Color(.035,.02,.09,.82))
   for i in 54:
    var d=Vector2.from_angle(i*2.4+u)
    draw_circle(c+d*(48+fmod(i*13+u*320,210)),1+i%3,Color(1,.83,.44,abs(sin(i+u*5))))
   draw_arc(c,100+16*sin(u*6),0,TAU,96,Color("ffdb80"),4)
   var q=smoothstep(.18,.43,u)
   if juego.arte.has("bolsa"):
    draw_texture_rect(juego.arte.bolsa,Rect2(c+Vector2(-69,-60+95*q),Vector2(138,138)),false)
   if q>0 and juego.arte.has("libro"):
    draw_texture_rect(juego.arte.libro,Rect2(c+Vector2(-68,-135)*q,Vector2(136,136)*q),false)

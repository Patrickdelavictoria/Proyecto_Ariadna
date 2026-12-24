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
   var foto=juego.gente.retrato(juego.mi_nombre())
   if foto:
    juego.gente.caer(u)
    draw_texture_rect(foto,Rect2(c+Vector2(0,u*176)-Vector2.ONE*(150+50*u),Vector2.ONE*(300+100*u)),false)
   else:sprite(juego.estado.get("aspecto",juego.estado.nombre.to_lower()+"/cuerpo"),c+Vector2(0,u*176),110+48*u)
  "puertas":
   # Cortinilla sobre el campamento real. Las paredes y carpas vienen de Node.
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

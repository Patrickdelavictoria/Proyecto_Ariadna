extends CanvasLayer
# Pantalla de entrada a una mesa real. En la web, Menú → «Vincular Godot» da un código de un solo uso
# (dura dos minutos). Aquí se pegan la dirección de la mesa y ese código; Mesa.gd lo cambia por la sesión.
# Solo se recuerda la dirección, nunca el código ni la sesión.
signal entrar(direccion,codigo)
const Tema=preload("res://Tema.gd")
const GUARDADO="user://mesa.cfg"

var direccion:=LineEdit.new()
var codigo:=LineEdit.new()
var boton:=Button.new()
var aviso:=Label.new()

func _ready():
 layer=20
 var fondo=ColorRect.new()
 fondo.color=Color(Tema.NOCHE,.96)
 fondo.set_anchors_preset(Control.PRESET_FULL_RECT)
 add_child(fondo)
 var caja=PanelContainer.new()
 caja.add_theme_stylebox_override("panel",Tema.caja(Tema.NOCHE_CLARA,Color(Tema.BORDE,.8),12,24,12))
 caja.custom_minimum_size=Vector2(520,0)
 caja.set_anchors_and_offsets_preset(Control.PRESET_CENTER,Control.PRESET_MODE_MINSIZE)
 caja.grow_horizontal=Control.GROW_DIRECTION_BOTH
 caja.grow_vertical=Control.GROW_DIRECTION_BOTH
 fondo.add_child(caja)
 var col=VBoxContainer.new()
 col.add_theme_constant_override("separation",10)
 caja.add_child(col)
 col.add_child(texto("Entrar en la mesa",Tema.titulo(),26,Tema.ORO))
 col.add_child(texto("En la web abre Menú → «Vincular Godot» y copia el código. Sirve una vez durante dos minutos.",Tema.texto(),15,Tema.TENUE))
 col.add_child(texto("Dirección de la mesa",Tema.negrita(),14,Tema.MARFIL))
 direccion.placeholder_text="https://…"
 col.add_child(direccion)
 col.add_child(texto("Código",Tema.negrita(),14,Tema.MARFIL))
 codigo.placeholder_text="ABCD-EFGH-JKLM"
 codigo.max_length=20
 col.add_child(codigo)
 aviso.add_theme_color_override("font_color",Tema.PELIGRO)
 aviso.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 col.add_child(aviso)
 boton.text="Entrar"
 col.add_child(boton)
 for c in [direccion,codigo,boton]:c.add_theme_font_override("font",Tema.texto())
 boton.pressed.connect(enviar)
 codigo.text_submitted.connect(func(_t):enviar())
 direccion.text_submitted.connect(func(_t):codigo.grab_focus())
 var cfg=ConfigFile.new()
 if cfg.load(GUARDADO)==OK:direccion.text=str(cfg.get_value("mesa","direccion",""))
 (codigo if direccion.text else direccion).grab_focus()

func texto(s,fuente,n,color):
 var l=Label.new()
 l.text=s
 l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 l.add_theme_font_override("font",fuente)
 l.add_theme_font_size_override("font_size",n)
 l.add_theme_color_override("font_color",color)
 return l

func enviar():
 if boton.disabled:return
 var d=direccion.text.strip_edges()
 if not d or not codigo.text.strip_edges():
  aviso.text="Falta la dirección o el código."
  return
 aviso.text=""
 boton.disabled=true
 boton.text="Entrando…"
 entrar.emit(d,codigo.text)

# Mesa.gd respondió: sin texto, se entró y se guarda la dirección; con texto, se muestra y se pide otro código.
func resultado(fallo):
 boton.disabled=false
 boton.text="Entrar"
 if not fallo:
  var cfg=ConfigFile.new()
  cfg.set_value("mesa","direccion",direccion.text.strip_edges().trim_suffix("/"))
  cfg.save(GUARDADO)
  queue_free()
  return
 aviso.text=fallo
 codigo.text=""
 codigo.grab_focus()

extends RefCounted
# Contar lo que hace el personaje: se escribe, se tira 1d20 y contesta el DM. Lo que se iba escribiendo no se pierde al cerrar.
const Tema=preload("res://Tema.gd")
const LARGO=600
static var borrador:=""

static func pintar(p,d):
 if d.turno:
  if d.turno.action==borrador.strip_edges():borrador=""
  pendiente(p,d)
 else:escribir(p)
 if d.hechos.is_empty():return
 p.texto("LO QUE HA PASADO",15,Tema.ORO)
 for t in d.hechos:
  p.raya()
  p.texto(t.skill+("   ·   D20 %d"%t.roll if t.get("roll") else ""),14,Tema.TENUE,Tema.cifras())
  p.texto(t.action,15,Tema.ORO_SUAVE,Tema.texto())
  p.texto(t.final,17)
  if t.get("damage"):p.texto("−%d PV"%t.damage,15,Tema.PELIGRO)

static func pendiente(p,d):
 var t=d.turno
 p.texto(t.action,18)
 p.texto(t.skill+"   ·   Dificultad 10",15,Tema.TENUE)
 if not d.get("tirada"):
  p.bandeja({"lados":20})
  p.boton("Lanzar D20",func():p.pedido.emit({"accion":"lanzar"}))
  return
 var n=int(t.roll)
 p.bandeja(d.tirada.merged({"suena":"golpeCritico" if n==20 else "falla" if n==1 else "cae"}),func():
  p.resultado(n,("¡Crítico! " if n==20 else "Pifia. " if n==1 else "")+("Supera la dificultad 10." if n>=10 else "No alcanza la dificultad 10."),Tema.ORO if n>1 else Tema.PELIGRO)
  p.texto("Tu DM está decidiendo qué pasa. Te avisamos cuando conteste.",16,Tema.TENUE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER)

static func escribir(p):
 p.texto("Cuenta qué hace tu personaje. Después tiras 1d20 y tu DM dice qué pasa.",15,Tema.TENUE)
 var t=TextEdit.new()
 t.text=borrador
 t.placeholder_text="Me asomo despacio a la esquina y escucho…"
 t.wrap_mode=TextEdit.LINE_WRAPPING_BOUNDARY
 t.custom_minimum_size=Vector2(0,122)
 p.cuerpo.add_child(t)
 var cuenta=p.texto("",14,Tema.TENUE,Tema.cifras())
 var al_escribir=func():
  if t.text.length()>LARGO:
   t.text=t.text.left(LARGO)
   t.set_caret_line(t.get_line_count()-1)
   t.set_caret_column(t.get_line(t.get_line_count()-1).length())
  borrador=t.text
  cuenta.text="%d / %d   ·   Enter envía, Mayús + Enter baja de línea"%[t.text.length(),LARGO]
 var enviar=func():
  if t.text.strip_edges():p.pedido.emit({"accion":"actuar","texto":t.text.strip_edges()})
  else:p.aviso.text="Escribe primero qué haces."
 al_escribir.call()
 t.text_changed.connect(al_escribir)
 t.gui_input.connect(func(e):
  if e is InputEventKey and e.pressed and not e.shift_pressed and e.keycode in [KEY_ENTER,KEY_KP_ENTER]:
   t.accept_event()
   enviar.call())
 p.boton("Enviar acción",enviar)
 (func():if t.is_inside_tree():t.grab_focus()).call_deferred()
 t.set_caret_line(t.get_line_count()-1)
 t.set_caret_column(t.get_line(t.get_line_count()-1).length())

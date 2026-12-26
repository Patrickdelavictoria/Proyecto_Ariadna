#!/bin/sh
# sh piezas.sh oficina               rehace desde el código los muebles de oficina.py y los pasa al juego
# sh piezas.sh oficina escritorio    solo ese
# Lo editado a mano en Blockbench no se toca. Para rehacerlo de todos modos: PISA=si sh piezas.sh oficina escritorio
cd "$(dirname "$0")" || exit 1
de=$1; shift
"/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --factory-startup --python-exit-code 7 --python "$de.py" -- "$@" > ".$de.log" 2>&1; mal=$?
grep -vE "^Blender 5|^Read|^$|Blender quit" ".$de.log"; rm -f ".$de.log"
[ "$mal" = 0 ] || { echo "FALLO: revisa $de.py"; exit 1; }
node piezas.mjs "$@"

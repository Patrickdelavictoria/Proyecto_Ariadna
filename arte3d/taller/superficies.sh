#!/bin/sh
# sh superficies.sh                  pinta otra vez todos los suelos, paredes y techos del juego (media/3d/superficies)
# sh superficies.sh ruta salida      solo esos. Pisa lo que hayas repintado a mano en ellos.
cd "$(dirname "$0")" || exit 1
"/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --factory-startup --python-exit-code 7 --python superficies.py -- "$@" > .superficies.log 2>&1; mal=$?
grep -E "^SUPERFICIE|Error|error" .superficies.log; rm -f .superficies.log
[ "$mal" = 0 ] || { echo "FALLO: revisa superficies.py"; exit 1; }

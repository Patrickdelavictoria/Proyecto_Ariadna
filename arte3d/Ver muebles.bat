@echo off
title Muebles 3D de Ariadna
cd /d "%~dp0taller"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Instalalo desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
node ver.mjs --muebles
pause

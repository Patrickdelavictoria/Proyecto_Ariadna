@echo off
rem Abre la demostracion de Ariadna con doble clic. Instrucciones: docs/DEMO-WINDOWS.txt
chcp 65001 >nul
title Ariadna - demostracion
cd /d "%~dp0"

if not exist "scripts\abrir-demo.js" (
  echo.
  echo  Primero descomprime el ZIP.
  echo  Clic derecho sobre el ZIP, "Extraer todo...", y luego abre
  echo  "Jugar Ariadna" desde la carpeta nueva.
  echo.
  pause
  exit /b 1
)

set "NODE_ARIADNA=node"
if exist "%~dp0node\node.exe" set "NODE_ARIADNA=%~dp0node\node.exe"

"%NODE_ARIADNA%" --version >nul 2>&1
if errorlevel 1 (
  echo.
  echo  Falta Node.js en esta computadora.
  echo  Pide a Patrick el ZIP "Ariadna-demo-windows", que ya lo trae dentro.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\better-sqlite3" (
  if exist "%~dp0node\node.exe" (
    echo  Al ZIP le falta la carpeta node_modules. Pide a Patrick el ZIP otra vez.
    pause
    exit /b 1
  )
  echo  Instalando lo que falta, solo la primera vez...
  call npm ci --omit=dev
  if errorlevel 1 (
    echo  No se pudo instalar. Revisa tu conexion a internet.
    pause
    exit /b 1
  )
)

"%NODE_ARIADNA%" scripts\abrir-demo.js
echo.
echo  Ariadna se cerro.
pause

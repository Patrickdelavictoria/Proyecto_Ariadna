@echo off
setlocal
cd /d "%~dp0"
title Ariadna - Mesa compartida en Godot
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js 22 o 24 y abre de nuevo este archivo.
 goto error
)
if not exist "node_modules\better-sqlite3\build\Release\better_sqlite3.node" (
 call npm.cmd ci --omit=dev
 if errorlevel 1 goto error
)
if not exist "godot\node_modules\playwright-core\index.js" (
 call npm.cmd install --prefix godot --no-package-lock --no-audit --no-fund --ignore-scripts
 if errorlevel 1 goto error
)
echo.
echo   La partida se guarda en este equipo. Abre este archivo una vez por cada jugador.
echo.
echo   1  Vincere
echo   2  Dranx
echo   3  Mira
echo   4  Dirigir como DM en el navegador
echo.
choice /c 1234 /n /m "Elige con quien entrar (1-4): "
set "QUIEN="
if errorlevel 1 set "QUIEN=lyra"
if errorlevel 2 set "QUIEN=kael"
if errorlevel 3 set "QUIEN=mira"
if errorlevel 4 set "QUIEN=dm"
start "Ariadna - Servidor de la mesa (no cerrar)" /min node godot\compartida.mjs servidor
node godot\compartida.mjs espera
if errorlevel 1 goto error
if "%QUIEN%"=="dm" (
 start "" "http://localhost:3010/dev/login?as=patrick&papel=dm"
 exit /b 0
)
set "MOTOR=%~1"
if not defined MOTOR if defined GODOT_EXE set "MOTOR=%GODOT_EXE%"
if not defined MOTOR for %%G in (godot.exe godot4.exe) do if not "%%~$PATH:G"=="" set "MOTOR=%%~$PATH:G"
if not defined MOTOR for %%G in ("Godot_v4*win64.exe") do if exist "%%~fG" set "MOTOR=%%~fG"
if not defined MOTOR (
 echo Selecciona el ejecutable de Godot 4.8 para Windows.
 for /f "usebackq delims=" %%G in (`powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='Godot |Godot*.exe'; if($d.ShowDialog() -eq 'OK'){$d.FileName}"`) do set "MOTOR=%%G"
)
if not defined MOTOR goto error
"%MOTOR%" --path "%CD%\godot" -- --mesa=http://localhost:3010 --como=%QUIEN%
if errorlevel 1 goto error
exit /b 0
:error
echo No se pudo iniciar. Revisa Node, Godot y Microsoft Edge.
pause
exit /b 1

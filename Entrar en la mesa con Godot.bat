@echo off
setlocal
cd /d "%~dp0"
title Ariadna - Entrar en la mesa con Godot
set "MOTOR=%~1"
if not defined MOTOR if defined GODOT_EXE set "MOTOR=%GODOT_EXE%"
if not defined MOTOR for %%G in (godot.exe godot4.exe) do if not "%%~$PATH:G"=="" set "MOTOR=%%~$PATH:G"
if not defined MOTOR for %%G in ("Godot_v4*win64.exe") do if exist "%%~fG" set "MOTOR=%%~fG"
if not defined MOTOR (
 echo Selecciona el ejecutable de Godot 4.8 para Windows.
 for /f "usebackq delims=" %%G in (`powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='Godot |Godot*.exe'; if($d.ShowDialog() -eq 'OK'){$d.FileName}"`) do set "MOTOR=%%G"
)
if not defined MOTOR goto error
rem Pide la direccion de la mesa y el codigo de la web (Menu, Vincular Godot).
"%MOTOR%" --path "%CD%\godot" -- --entrar
if errorlevel 1 goto error
exit /b 0
:error
echo No se pudo iniciar Godot.
pause
exit /b 1

@echo off
rem Abre el visor 3D: levanta el servidor local y abre el navegador.
rem Dejar esta ventana abierta mientras se use el visor (cerrarla apaga el servidor).
cd /d "%~dp0"
start "" "http://localhost:8000/"
python servidor.py
pause

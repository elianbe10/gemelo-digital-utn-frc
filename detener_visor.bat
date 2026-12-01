@echo off
rem Apaga el servidor del visor 3D (el que escucha en el puerto 8000).
for /f "tokens=5" %%a in ('netstat -ano ^| findstr "127.0.0.1:8000" ^| findstr LISTENING') do taskkill /PID %%a /F
echo Listo: servidor apagado (si no habia ninguno, no pasa nada).
pause

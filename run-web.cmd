@echo off
set TEMP=E:\Temp
set TMP=E:\Temp
set npm_config_cache=E:\DevTools\npm-cache
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-dev.ps1"

echo.
echo Started backend + frontend dev windows.
echo Web: http://127.0.0.1:5173
echo Server: http://127.0.0.1:3000/api/health
echo Keep the two new PowerShell windows open.
echo.
pause

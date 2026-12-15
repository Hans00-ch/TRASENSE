@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONDONTWRITEBYTECODE=1"
set "PYTHONPATH="
set "PYEXE=%~dp0runtime\python.exe"
"%PYEXE%" -c "import sys; assert sys.version_info >= (3,10)" >nul 2>nul
if not errorlevel 1 goto ready
set "PYEXE=py"
py -c "import sys; assert sys.version_info >= (3,10)" >nul 2>nul
if not errorlevel 1 goto ready
set "PYEXE=python"
python -c "import sys; assert sys.version_info >= (3,10)" >nul 2>nul
if not errorlevel 1 goto ready
echo Python 3.10 atau lebih baru diperlukan.
pause
exit /b 1
:ready
if /i "%~1"=="demo" goto demo
if /i "%~1"=="sensor" goto sensor
echo.
echo    SMART TRASH  /  Dashboard lokal
echo.
echo    1. Demo interaktif tanpa sensor
echo    2. Mulai EMQX dengan Docker dan buka dashboard sensor
echo    3. Buka broker lokal yang sudah berjalan
echo.
choice /c 123 /n /m "Pilih 1, 2 atau 3: "
if errorlevel 3 goto sensor
if errorlevel 2 goto broker
:demo
"%PYEXE%" mulai.py --demo --open
goto done
:broker
docker compose version >nul 2>nul
if errorlevel 1 (
 echo Docker Compose belum tersedia. Lihat README.md atau pilih 1 untuk demo.
 pause
 exit /b 1
)
"%PYEXE%" siapkan.py
if errorlevel 1 goto done
docker compose up -d
if errorlevel 1 goto done
echo EMQX dijalankan. Saat selesai, hentikan broker dengan docker compose stop
:sensor
"%PYEXE%" mulai.py --lokal --open
:done
if errorlevel 1 pause

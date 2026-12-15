@echo off
setlocal
cd /d "%~dp0"
set "PYTHONPATH="
set "PYTHONNOUSERSITE=1"
set "PYTHONUTF8=1"
set "PYTHONDONTWRITEBYTECODE=1"
echo Smart Trash - data asli EMQX Cloud melalui TLS
echo http://127.0.0.1:5050/
echo Biarkan jendela server tetap terbuka. Tekan Ctrl+C untuk berhenti.
if exist "%~dp0runtime\python.exe" (
  "%~dp0runtime\python.exe" -s -B "%~dp0mulai.py" --open
) else (
  python -B "%~dp0mulai.py" --open
)
if errorlevel 1 pause

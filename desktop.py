"""Titik masuk aplikasi Windows, dipanggil oleh SmartTrash.exe."""
import os
import sys
import traceback
from pathlib import Path

root = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.argv = [str(root / 'SmartTrash.exe')]
sys.stdout = sys.stderr = (root/'server.log').open('w', encoding='utf-8', buffering=1)
try:
    from app import run
    run()
except Exception:
    traceback.print_exc()
finally:
    sys.stdout.flush()

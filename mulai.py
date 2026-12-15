"""Jalankan langsung dari paket lokal, tanpa mengubah instalasi Python pengguna."""
import sys
from pathlib import Path
from zipfile import ZipFile

folder = Path(__file__).resolve().parent
lib = folder / '.packages'
if not (lib / 'ready-v1').exists():
    # Modul yang digunakan murni Python. MarkupSafe menyediakan implementasi
    # Python saat ekstensi akselerasi native tidak dipasang.
    for wheel in sorted((folder/'wheels').glob('*.whl')):
        with ZipFile(wheel) as archive:
            for member in archive.namelist():
                if member.endswith(('.py', 'METADATA')) or '/licenses/' in member:
                    archive.extract(member, lib)
    (lib/'ready-v1').touch()
sys.path.insert(0, str(lib))

from app import run
if __name__ == '__main__':
    if '--open' in sys.argv and '--port' not in sys.argv:
        import json
        import webbrowser
        from http.client import HTTPConnection
        demo = '--demo' in sys.argv
        port = 5051 if demo else 5050
        local = HTTPConnection('127.0.0.1', port, timeout=1)
        try:
            local.request('GET', '/data?minutes=5')
            state = json.loads(local.getresponse().read(500000))
            if isinstance(state,dict) and state.get('demo') is demo and 'bins' in state and (demo or state.get('cloud') == ('--lokal' not in sys.argv)):
                webbrowser.open(f'http://127.0.0.1:{port}/')
                sys.exit(0)
        except (OSError, ValueError):
            pass
        finally:
            local.close()
    run()

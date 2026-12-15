"""Akun EMQX dilindungi untuk akun Windows yang menyiapkan aplikasi ini."""
import ctypes as c
from ctypes import wintypes as w
import json
from pathlib import Path

ACCOUNT = Path(__file__).resolve().parent / 'akun-emqx.dpapi'
import os
HOST = os.environ.get('TRASENSE_MQTT_HOST', '').strip()

class Blob(c.Structure):
    _fields_ = [('size', w.DWORD), ('ptr', c.c_void_p)]

def protect(data, decrypt=False):
    crypt = c.WinDLL("crypt32", use_last_error=True)
    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.LocalFree.argtypes = [c.c_void_p]
    kernel.LocalFree.restype = c.c_void_p
    func = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    func.argtypes = [c.POINTER(Blob),c.c_void_p,c.c_void_p,c.c_void_p,c.c_void_p,w.DWORD,c.POINTER(Blob)]
    func.restype = w.BOOL
    buf = c.create_string_buffer(data)
    src, dst = Blob(len(data),c.addressof(buf)), Blob()
    if not func(c.byref(src),None,None,None,None,1,c.byref(dst)):
        raise c.WinError(c.get_last_error())
    try:
        return c.string_at(dst.ptr,dst.size)
    finally:
        kernel.LocalFree(dst.ptr)

def read_account():
    if not HOST:
        raise SystemExit('Isi TRASENSE_MQTT_HOST atau gunakan --demo atau --lokal.')
    user = os.environ.get('TRASENSE_MQTT_USER')
    password = os.environ.get('TRASENSE_MQTT_PASSWORD')
    if not user or not password:
        if not ACCOUNT.is_file() or os.name != 'nt':
            raise SystemExit('Isi TRASENSE_MQTT_USER dan TRASENSE_MQTT_PASSWORD.')
        user, password = json.loads(protect(ACCOUNT.read_bytes(), True))
    return dict(host=HOST, port=8883, tls=True, user=user, password=password)

def save_account(user, password):
    assert user and password
    data = json.dumps([user,password]).encode()
    sealed = protect(data)
    assert protect(sealed,True) == data
    with ACCOUNT.open('xb') as file:
        file.write(sealed)

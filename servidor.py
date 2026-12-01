"""Servidor local sin caché para el visor 3D.

Uso (desde esta carpeta):  python servidor.py
Abrir:  http://localhost:8000/   (inicio)  o  http://localhost:8000/visor.html
Solo accesible desde esta PC (escucha en 127.0.0.1, no en la red).

Igual que `python -m http.server`, pero le indica al navegador que NO guarde
copias de los archivos, así siempre se ve la última versión sin Ctrl+F5.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os

PUERTO = 8000


class SinCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f"Sirviendo en http://localhost:{PUERTO}/ (sin caché)")
    ThreadingHTTPServer(("127.0.0.1", PUERTO), SinCache).serve_forever()

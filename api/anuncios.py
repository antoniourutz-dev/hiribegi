"""Función pública de solo lectura y origen fijo. Nunca utiliza credenciales ni un buzón."""
import json, tempfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler
import canales
def summary():
 with tempfile.TemporaryDirectory() as folder:
  records,health=canales.boe('',Path(folder))
 return {'day':str(canales.madrid()),'cases':records,'note':health}
class handler(BaseHTTPRequestHandler):
 def do_GET(self):
  try:
   data=summary()
   code=200
  except Exception:
   code=503;data={'error':'No se han podido consultar los sumarios.'}
  raw=json.dumps(data,ensure_ascii=False).encode()
  self.send_response(code)
  self.send_header('Content-Type','application/json; charset=utf-8')
  self.send_header('Cache-Control','public, s-maxage=10800, stale-while-revalidate=1800' if code==200 else 'no-store')
  self.send_header('Content-Length',str(len(raw)))
  self.end_headers();self.wfile.write(raw)

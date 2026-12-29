"""Lectura interna para las revisiones programadas. Solo se admiten fuentes conocidas."""
import hmac,json,os,tempfile,re
from pathlib import Path
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs,urlsplit
import rastreo,canales,consulta,banca

def gather():
 with tempfile.TemporaryDirectory() as tmp:
  root=Path(tmp)
  jobs=[job for job in rastreo.FEEDS if job[0]!='boe']
  jobs+=[('boe','BOE · anuncios judiciales',canales.LEGAL,lambda url:canales.boe(url,root))]
  if os.getenv('HIRI_PROVEEDORES'):
   (root/'proveedores.json').write_text(os.environ['HIRI_PROVEEDORES'],'utf8')
  jobs+=rastreo.subscribers(root)+rastreo.private_jobs(root)
  return rastreo.download(jobs=jobs)

class handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def reply(self,status,body,mime='application/json'):
  self.send_response(status)
  self.send_header('Cache-Control','private, no-store')
  self.send_header('Content-Type',mime)
  self.send_header('Content-Length',str(len(body)))
  self.end_headers();self.wfile.write(body)
 def do_GET(self):
  secret=os.getenv('CRON_SECRET','')
  if not secret or not hmac.compare_digest(self.headers.get('authorization','').encode(),('Bearer '+secret).encode()):return self.reply(401,b'{}')
  path=parse_qs(urlsplit(self.path).query).get('op',[''])[0]
  try:
   if path=='lectura':data=gather()
   elif path=='bancos':data=banca.refresh()
   elif re.fullmatch('unidad-59[0-9A-Z]{12}',path):
    rc=path[7:];data={'rc':rc,'rows':consulta.obtain(rc)}
   elif re.fullmatch('plano-[0-9]{5,6}',path):
    pdf=consulta.plano_publico(path[6:])
    if len(pdf)>4200000:return self.reply(413,b'{}')
    return self.reply(200,pdf,'application/pdf')
   else:return self.reply(404,b'{}')
   raw=json.dumps(data,ensure_ascii=False,allow_nan=False).encode()
   if len(raw)>4200000:return self.reply(413,b'{}')
   self.reply(200,raw)
  except Exception:return self.reply(502,b'{}')


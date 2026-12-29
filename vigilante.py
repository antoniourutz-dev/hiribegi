"""Vigilancia sin pestaña. Ningún correo sale sin un destinatario y activación explícita en el entorno."""
import os,ssl,json,time,hashlib,shutil,subprocess,threading,sys,smtplib,argparse,platform
from pathlib import Path
from email.message import EmailMessage
from urllib.parse import urlsplit
import rastreo,canales
ROOT=Path(__file__).resolve().parent
def env(name):return os.getenv('HIRI_'+name,'').strip()
def mail_ready():return env('ENVIAR')=='SI' and all(env(s) for s in ('SMTP_HOST','SMTP_USER','SMTP_PASSWORD','DESTINO'))
def ready():return bool(shutil.which('node'))
def digest(s):return hashlib.sha256(s.encode()).hexdigest()
def valid(profile):
 if type(profile)!=dict or profile.get('version')!=1:raise ValueError()
 if any(not isinstance(profile.get(x,{}),dict) for x in ['people','studies','config','mapping']):raise ValueError()
 if not all(type(v) in (float,int) and 0<=v<=10**10 for v in profile.get('config',{}).values()):raise ValueError()
 return profile
def evaluate(profile,feeds,inventory=None):
 payload={'vault':bool(inventory),'profile':valid(profile),'feeds':feeds,'today':str(canales.madrid())}
 proc=subprocess.run([shutil.which('node') or 'node',str(ROOT/'evaluar_avisos.cjs')],input=json.dumps(payload,allow_nan=False).encode(),capture_output=True,timeout=85,check=True)
 return json.loads(proc.stdout)
def euros(n):return f'{n:,.2f}'.replace(',','_').replace('.',',').replace('_','.')+' €' if n is not None else 'sin margen'
def clean(s):return ' '.join(str(s).split())[:190]
def content(items):
 sections=[]
 for k,label in [('precio','Precios por debajo del límite'),('puja','Subastas · verificar puja y cargas'),('revisión','Pendientes de identificar · sin recomendación de compra')]:
  selected=[x for x in items if x['kind']==k]
  if not selected:continue
  sections.append(label+' ('+str(len(selected))+')')
  for x in selected[:40]:
   t=clean(x['name'])+' · '+clean(x['source'])+' · '+clean(x['scenario'])
   if x.get('price'):t+='\nImporte '+euros(x['price'])
   if x.get('max'):t+=' · Máximo '+euros(x['max'])+' · Margen '+euros(x['gap'])+'\nInversión '+euros(x['total'])+' · Máximo con estrés '+euros(x.get('stress'))
   u=x.get('url') or ''
   if u.startswith('https://') and '\n' not in u and urlsplit(u).hostname and not urlsplit(u).username:t+='\n'+u[:500]
   sections.append(t)

 sections.append('HiriBegi · Vitoria-Gasteiz. Cálculo orientativo con tus supuestos. Confirma la documentación, el régimen, la disponibilidad y los impuestos antes de ofertar. Datos judiciales basados en la Agencia Estatal Boletín Oficial del Estado · https://www.boe.es/')
 return '\n\n'.join(sections)
def send(items):
 if not mail_ready():raise ValueError('Correo no habilitado')
 dest=env('DESTINO')
 if any(c in dest for c in ',;\r\n') or '@' not in dest:raise ValueError()
 msg=EmailMessage();msg['From']=env('SMTP_DESDE') or env('SMTP_USER');msg['To']=dest
 msg['Subject']=f'HiriBegi · {len(items)} novedades en Vitoria-Gasteiz'
 msg.set_content(content(items))
 with smtplib.SMTP_SSL(env('SMTP_HOST'),int(env('SMTP_PORT') or '465'),timeout=25,context=ssl.create_default_context()) as server:
  server.login(env('SMTP_USER'),env('SMTP_PASSWORD'))
  server.send_message(msg)
def desktop(count):
 # El contenido privado queda en la aplicación. La notificación solo muestra el recuento.
 title='HiriBegi';msg=f'{count} novedades en Vitoria-Gasteiz. Consulta el registro de vigilancia.'
 flags=dict(stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 if os.name=='nt':
  subprocess.Popen(['powershell.exe','-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',
   "Add-Type -AssemblyName System.Windows.Forms; Add-Type -AssemblyName System.Drawing; $n=New-Object System.Windows.Forms.NotifyIcon; $n.Icon=[System.Drawing.SystemIcons]::Information; $n.Visible=$true; $n.ShowBalloonTip(8000,'HiriBegi','"+msg+"',[System.Windows.Forms.ToolTipIcon]::Info); Start-Sleep -Seconds 10; $n.Dispose()"],**flags)
 elif platform.system()=='Darwin':subprocess.Popen(['osascript','-e',f'display notification "{msg}" with title "HiriBegi"'],**flags)
 elif shutil.which('notify-send') and os.getenv('DISPLAY'):subprocess.Popen(['notify-send',title,msg],**flags)
def run(profile,feeds,folder,cloud=False):
 folder.mkdir(exist_ok=True,parents=True,mode=0o700)
 file=folder/'avisados.json';previous=rastreo.load(file,{})
 events=evaluate(profile,feeds,cloud and env("SB_URL"))
 today=int(time.time())
 posted={k:v for k,v in previous.items() if isinstance(v,int) and today-v<86400*90}
 pending=[i for i in events if digest(i['token']) not in posted]
 if pending:
  if mail_ready():pending=pending[:40]
  if not cloud:
   journal=folder/'avisos.json'
   records=rastreo.load(journal,[])
   known={e.get('token') for e in records}
   changes=[dict(x,time=rastreo.now()) for x in pending if x['token'] not in known]
   if changes:
    rastreo.store(journal,(changes+records)[:1000])
    try:desktop(len(changes))
    except OSError:pass
  if mail_ready():send(pending)
  elif cloud:raise RuntimeError('Falta configurar la entrega')
  for x in pending:posted[digest(x['token'])]=today
 rastreo.store(file,posted)
 return len(pending)
class Agent:
 def __init__(self,monitor):
  self.monitor=monitor
  self.folder=monitor.base/'.privado'
  self.config=self.folder/'perfil.json'
  self.lock=threading.Lock();self.stamp='';self.new=0;self.message='';self.last=''
  self.retry=0;self.enabled=self.config.exists()
 def settings(self,data):
  with self.lock:
   self.folder.mkdir(exist_ok=True,mode=0o700)
   if data.get('enabled') is True:
    if not ready():return 'Instala Node.js 20 o posterior y reinicia el servidor.'
    p=valid(data['profile'])
    rastreo.store(self.config,p);self.enabled=True;self.stamp='';self.retry=0
    self.message='Criterios guardados. Se evaluarán en cuanto estén disponibles las fuentes.'
   else:
    self.enabled=False
    if self.config.is_file():self.config.replace(self.folder/'perfil-pausado.json')
    self.message='Vigilancia en pausa. Los avisos ya registrados se conservan.'
  return self.message
 def tick(self):
  if not self.enabled or not self.monitor.finished or time.monotonic()<self.retry:return
  with self.lock:
   if not self.enabled:return
   try:
    data=self.monitor.payload()
    sig=digest(json.dumps([(p['id'],p['ok'],p['rows']) for p in data['feeds']],sort_keys=True)+str(canales.madrid()))
    if sig==self.stamp and time.monotonic()-self.last_attempt<1800:return
    self.last_attempt=time.monotonic()
    self.new=run(rastreo.load(self.config,{}),data['feeds'],self.folder)
    self.message='Revisión completada. '+('Envío SMTP habilitado.' if mail_ready() else 'Registro local activo. Sin correo configurado.')
    self.last=rastreo.now();self.stamp=sig
   except Exception as e:
    self.retry=time.monotonic()+300
    self.message='No se completó el envío o la evaluación. Se reintentará. Revisa configuración y credenciales. '+type(e).__name__
 def loop(self):
  while True:
   self.tick()
   time.sleep(30)
 def status(self):
  return dict(enabled=self.enabled,ready=ready(),mail=mail_ready(),inbox=bool(env('IMAP_HOST')),last=self.last,new=self.new,message=self.message,items=rastreo.load(self.folder/'avisos.json',[])[:60])
def once(cloud=False):
 folder=ROOT/'.privado';folder.mkdir(exist_ok=True,mode=0o700)
 vault=None
 if cloud and env('SB_URL'):
  if not mail_ready():raise ValueError('SMTP incompleto')
  from archivo_privado import Archivo
  vault=Archivo()
  profile=vault.restore(folder,folder)
 elif cloud:
  if not env('PERFIL') or not mail_ready():raise ValueError('Configura el perfil y SMTP en los secretos.')
  profile=json.loads(env('PERFIL'))
 else:profile=rastreo.load(folder/'perfil.json',None)
 if not profile:raise ValueError('Activa un perfil de vigilancia primero.')
 jobs=rastreo.FEEDS+rastreo.subscribers(ROOT)+rastreo.private_jobs(ROOT)
 if cloud and env('PROVEEDORES'):
  import tempfile
  with tempfile.TemporaryDirectory() as d:
   (Path(d)/'proveedores.json').write_text(env('PROVEEDORES'),encoding='utf-8')
   jobs+=rastreo.subscribers(Path(d))
 data=rastreo.download(jobs=jobs)
 feeds=data['feeds']+rastreo.inbox(ROOT)
 if not cloud:rastreo.store(ROOT/'.seguimiento.json',data)
 print('Fuentes leídas',sum(f['ok'] for f in feeds),'de',len(feeds))
 print('Novedades entregadas',run(profile,feeds,folder,cloud))
 if vault:vault.save(folder)
 if any(not f['ok'] for f in feeds):raise RuntimeError('Una o más fuentes fallaron. Comprueba los accesos.')
if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('--nube',action='store_true')
 args=parser.parse_args()
 try:once(args.nube)
 except Exception as ex:
  print('Vigilancia incompleta ·',type(ex).__name__,file=sys.stderr);sys.exit(1)

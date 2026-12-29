"""Acceso mínimo del proceso de vigilancia a tres objetos del bucket privado hiribegi."""
import os,json,re,ssl,hashlib,hmac
from urllib.request import build_opener,Request,HTTPSHandler
from canales import Fixed
class Archivo:
 def __init__(self):
  self.url=os.environ['HIRI_SB_URL'].rstrip('/')
  key=os.environ['HIRI_SB_PUBLICA'].strip()
  if not re.fullmatch(r'https://[a-z0-9]{20}\.supabase\.co',self.url) or not key.startswith('sb_publishable_'):
   raise ValueError('Usa el dominio de proyecto y una clave publicable')
  self.headers={'apikey':key,'Cache-Control':'no-cache'}
  creds={'email':os.environ['HIRI_SB_USUARIO'],'password':os.environ['HIRI_SB_PASSWORD']}
  r=json.loads(self.call('/auth/v1/token?grant_type=password',100000,creds))
  if r['user']['id']!=os.environ['HIRI_SB_UID']:raise ValueError('Usuario inesperado')
  self.headers['Authorization']='Bearer '+r['access_token']
 def call(self,path,n,data=None):
  hdr=self.headers.copy()
  payload=None
  if data is not None:
   hdr['Content-Type']='application/json'
   if path.startswith('/storage/'):hdr['x-upsert']='true'
   payload=json.dumps(data,allow_nan=False).encode()
  req=Request(self.url+path,data=payload,headers=hdr)
  with build_opener(Fixed,HTTPSHandler(context=ssl.create_default_context())).open(req,timeout=25) as f:
   b=f.read(n+1)
   if not 0<len(b)<=n:raise ValueError('Tamaño inesperado')
   return b
 def restore(self,root,folder):
  path='/storage/v1/object/authenticated/hiribegi/'
  raw=self.call(path+'inventario.gz',6000000)
  if not hmac.compare_digest(hashlib.sha256(raw).hexdigest(),os.environ['HIRI_INVENTARIO_SHA256'].lower()):
   raise ValueError('Revisar el inventario')
  state=json.loads(self.call(path+'avisados.json',5000000))
  if not isinstance(state,dict) or not all(re.fullmatch('[a-f0-9]{64}',k) and type(t)==int for k,t in state.items()):
   raise ValueError('Estado incorrecto')
  (root/'inventario.gz').write_bytes(raw)
  (folder/'avisados.json').write_text(json.dumps(state),encoding='utf8')
  return json.loads(self.call(path+'perfil.json',2000000))
 def save(self,folder):
  state=json.loads((folder/'avisados.json').read_text('utf8'))
  self.call('/storage/v1/object/hiribegi/avisados.json',20000,state)


"""HiriBegi. Sumarios del BOE y entrada privada de avisos. Nunca se cargan las páginas de los portales."""
import os,re,ssl,imaplib,json,html,hashlib,time
from pathlib import Path
from datetime import datetime,timezone,timedelta
from email import policy
from email.parser import BytesParser
from email.utils import parseaddr,parsedate_to_datetime
from urllib.parse import urlsplit,urlunsplit
from urllib.request import build_opener,Request,HTTPRedirectHandler
from urllib.error import HTTPError
from xml.etree import ElementTree as XML
import unicodedata
ROOT=Path(__file__).resolve().parent
API='https://www.boe.es/datosabiertos/api/boe/sumario/'
LEGAL='https://www.boe.es/datosabiertos/api/api.php'
def madrid():
 try:
  from zoneinfo import ZoneInfo
  return datetime.now(ZoneInfo('Europe/Madrid')).date()
 except Exception:
  today=datetime.now(timezone.utc)
  def sunday(month):
   end=datetime(today.year,month,31,1,tzinfo=timezone.utc)
   return end-timedelta(days=(end.weekday()+1)%7)
  return (today+timedelta(hours=2 if sunday(3)<=today<sunday(10) else 1)).date()
def norm(t):
 return unicodedata.normalize('NFKD',t).encode('ascii','ignore').decode().lower()
def many(obj):
 return obj if isinstance(obj,list) else [obj] if obj else []
class Fixed(HTTPRedirectHandler):
 def redirect_request(self,*args):return None
def public(url,accept):
 if not url.startswith('https://www.boe.es/'):raise ValueError()
 with build_opener(Fixed).open(Request(url,headers={'Accept':accept,'User-Agent':'HiriBegi/1.0 (sumarios y anuncios de Vitoria-Gasteiz)'}),timeout=15) as result:
  data=result.read(6_000_001)
  if not 0<len(data)<=6_000_000:raise ValueError()
  return data
def daily(day):
 fecha=day.strftime('%Y%m%d')
 try:out=json.loads(public(API+fecha,'application/json'))
 except HTTPError as e:
  if e.code==404:return []
  raise
 s=out['data']['sumario']
 if s['metadatos']['fecha_publicacion']!=fecha:raise ValueError('Sumario de otra fecha')
 ads=[]
 for edition in many(s['diario']):
  for section in many(edition['seccion']):
   if section['codigo'] not in ['4','5B','5C']:continue
   for dept in many(section.get('departamento')):
    for rec in many(dept.get('item')):
     title=norm(rec.get('titulo',''))
     if not re.search(r'\b(?:vitoria|gasteiz)\b',title) or section['codigo']!='4' and 'subasta' not in title:continue
     code=rec['identificador']
     if not re.fullmatch(r'BOE-B-\d{4}-\d+',code):continue
     raw=public('https://www.boe.es/diario_boe/xml.php?id='+code,'application/xml')
     tree=XML.fromstring(raw)
     if tree.findtext('metadatos/identificador')!=code:raise ValueError('Documento inesperado')
     body=' '.join(tree.find('texto').itertext())
     for key in sorted(set(re.findall(r'\bSUB-[A-Z]{2}-\d{4}-\d{4,12}\b',body))):
      ads.append(dict(id=key,address=key,type='subasta',role='otro',locked=True,amount=None,seen=str(day),boe=code,
       link='https://subastas.boe.es/ds.php?id='+key,document='https://www.boe.es/diario_boe/txt.php?id='+code,
       detail=f'{code} · Publicado el {day:%d/%m/%Y}. Vitoria es la sede del órgano anunciante. Verifica municipio, tipo de bien, lotes, pujas, cargas y plazo en el portal.'))
 return ads
def boe(_url,base=ROOT,span=5):
 cache=base/'.privado'/'boe'
 cache.mkdir(parents=True,exist_ok=True)
 today=madrid();seen={};ok=0;bad=0
 def one(i):
  d=today-timedelta(days=i)
  path=cache/(str(d)+'.json')
  try:
   if path.exists() and (i>1 or time.time()-path.stat().st_mtime<3600):
    return json.loads(path.read_text('utf8'))
   data=daily(d)
   if i or data:path.write_text(json.dumps(data,ensure_ascii=False),'utf8')
   return data
  except Exception:return None
 from concurrent.futures import ThreadPoolExecutor
 days=[i for i in range(span) if (today-timedelta(days=i)).weekday()!=6]
 with ThreadPoolExecutor(3) as pool:
  for data in pool.map(one,days):
   if data is None:bad+=1;continue
   for r in data:seen.setdefault(r['id'],r)
   ok+=1
 if not ok:raise ValueError('Sin sumarios accesibles')
 return list(seen.values()),f'{ok} días consultados de los últimos {span}. {bad} lecturas fallidas. Basado en datos de la Agencia Estatal Boletín Oficial del Estado. No acredita la ubicación del bien.'
ORIGINS={'idealista.com':'Idealista','fotocasa.es':'Fotocasa','servihabitat.com':'Servihabitat','alisedainmobiliaria.com':'Aliseda','solvia.es':'Solvia','diglo.es':'Diglo','boe.es':'BOE'}
def provider(host):
 return next((v for k,v in ORIGINS.items() if host==k or host.endswith('.'+k)),None)
def parse_mail(raw):
 if len(raw)>2_000_000:raise ValueError()
 msg=BytesParser(policy=policy.default).parsebytes(raw)
 origin=provider(parseaddr(str(msg.get('From','')))[1].split('@')[-1].lower().rstrip('.'))
 if not origin:raise ValueError('Emisor desconocido')
 date=parsedate_to_datetime(str(msg['Date']))
 if date.tzinfo is None:date=date.replace(tzinfo=timezone.utc)
 seen=date.astimezone(timezone.utc).date()
 if seen>madrid() or (madrid()-seen).days>7:raise ValueError('Aviso fuera de plazo')
 part=msg.get_body(preferencelist=('html','plain'))
 if not part:raise ValueError()
 content=part.get_content()[:300000];subject=str(msg.get('Subject',''))[:300]
 text=html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'(?is)<(script|style).*?</\1>','',content)))
 t=' '.join((subject+' '+text).split());s=norm(t)
 if not re.search(r'\b(vitoria|gasteiz)\b',s):raise ValueError('Sin municipio')
 if re.search(r'\b(alquiler|alquilar|arrendamiento|traspaso)\b',norm(subject)):raise ValueError()
 # Nunca se sigue una redirección, ni se guardan identificadores de campaña o rastreo.
 links=set()
 for rawurl in re.findall(r'https://[^<>"\'\s]+',content):
  try:
   url=urlsplit(html.unescape(rawurl))
   if url.username or url.password or provider(url.hostname or '')!=origin:continue
   if origin=='BOE':
    if url.hostname=='subastas.boe.es' and url.path=='/ds.php' and re.fullmatch(r'id=SUB-[A-Z]{2}-\d{4}-\d+',url.query):links.add(url.geturl())
    continue
   if re.search(r'/(?:inmueble|comprar|venta|vivienda|local|inmuebles|inmobiliaria|es/(?:comprar|venta))/',url.path,re.I) and re.search(r'\d{4}',url.path) and len(url.path)<380:links.add(urlunsplit(('https',url.hostname,url.path,'','')))
  except ValueError:pass
 prices={float(num.replace('.','').replace(',','.')) for num in re.findall(r'(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d{4,8})(?=\s*(?:€|EUR)(?!\w))',t) if float(num.replace('.',''))>=1000}
 kindHome=bool(re.search(r'\b(vivienda|casa|chalet|piso|atico|duplex|apartamento)\b',s))
 kindShop=bool(re.search(r'\b(local|lonja|locales)\b',s))
 usage='vivienda' if kindHome and not kindShop else 'local' if kindShop and not kindHome else ''
 isSale=bool(re.search(r'\b(venta|comprar|compra)\b',s))
 individual=len(links)==1 and len(prices)==1 and usage and isSale and origin!='BOE' and not re.search(r'\b(alquiler|arrendamiento|subasta|traspaso)\b',s)
 token=next(iter(links)) if len(links)==1 else str(msg.get('Message-ID','')) or t
 return dict(id=hashlib.sha256(token.encode()).hexdigest()[:26],type='subasta' if origin=='BOE' else 'venta' if individual else 'aviso',
     usage=usage,review=True,locked=not individual,amount=next(iter(prices)) if individual else None,role='precio' if individual else 'otro',
     address=origin+' · '+({'vivienda':'Vivienda','local':'Local'}.get(usage,'Novedad'))+' en Vitoria',link=next(iter(links)) if len(links)==1 else '',
     seen=str(seen),mail=True,detail='Aviso privado de '+origin+'. '+('Revisa el anuncio y confirma la unidad antes de activar la comparación.' if individual else 'No se ha podido aislar una oferta de venta. Revisa el mensaje original.'))
def emails(_url,base=ROOT):
 # La carpeta está reservada a alertas y se abre en modo de solo lectura.
 messages=[];fails=0
 for path in sorted((base/'entradas').glob('*.eml'))[:250]:
  if not path.is_symlink() and path.stat().st_size<=2_000_000:messages.append(path.read_bytes())
 if os.getenv('HIRI_IMAP_HOST'):
  folder=os.getenv('HIRI_IMAP_FOLDER','HiriBegi')
  if not re.fullmatch(r'[A-Za-z0-9._/-]{1,90}',folder) or folder.upper()=='INBOX':raise ValueError('Carpeta exclusiva necesaria')
  with imaplib.IMAP4_SSL(os.environ['HIRI_IMAP_HOST'],993,ssl_context=ssl.create_default_context(),timeout=20) as im:
   im.login(os.environ['HIRI_IMAP_USER'],os.environ['HIRI_IMAP_PASSWORD'])
   if im.select(folder,readonly=True)[0]!='OK':raise ValueError('Carpeta no disponible')
   state,items=im.uid('search',None,'ALL')
   if state!='OK':raise ValueError()
   ids=items[0].split()[-80:]
   for i in range(0,len(ids),10):
    state,chunk=im.uid('fetch',b','.join(ids[i:i+10]),'(BODY.PEEK[]<0.2000001>)')
    if state!='OK':raise ValueError()
    messages.extend(part[1] for part in chunk if isinstance(part,tuple))
 results={}
 for raw in messages:
  try:
   r=parse_mail(raw);prior=results.get(r['id'])
   if not prior or prior['seen']<=r['seen']:results[r['id']]=r
  except Exception:fails+=1
 return list(results.values()),f'Buzón privado · {len(messages)} mensajes examinados. {fails} omitidos. Verifica el emisor y los datos. No se descargan imágenes ni se abren enlaces.'


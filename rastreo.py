"""Fuentes de lectura pública y ficheros locales. Python 3.10+ sin dependencias."""
import canales
import os, re, time, threading, json, html, hashlib, csv, io, unicodedata, concurrent.futures
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import build_opener, Request, HTTPRedirectHandler
from urllib.parse import urlsplit, urljoin
from xml.etree import ElementTree as XML

BASE=Path(__file__).resolve().parent
PORTAL='https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid='
E21=PORTAL+'u_63bbbc03_1648793fbea__7f50'
OPCION='u_646af3b2_19ed8668024__31fe'
DFA='https://web.araba.eus/es/diputacion-foral/boletin-oficial-anuncios/subastas'
ANEXO='https://www.vitoria-gasteiz.org/docs/wb021/contenidosEstaticos/adjuntos/es/68/26/106826.pdf'
EDICTO='https://www.araba.eus/botha/Boletines/2026/133/2026_133_03272_C.pdf'
RSS='https://www.hacienda.gob.es/_layouts/15/'
VISESA='https://apps.visesa.eus/ws/local/filtro?idioma=es&poblacion=Vitoria-Gasteiz&idProvincia=1'
VLINK='https://www.visesa.euskadi.eus/webvis01-localeslistado/es/?pageSize=10&rowIni=1&idioma=es&poblacion=Vitoria-Gasteiz&idProvincia=1'
# Solo habilitar con autorización escrita. No se distribuye su inventario.
PERMISO_VISESA=os.getenv('VISESA_AUTORIZADA')=='1'
def now():
 return datetime.now(timezone.utc).isoformat(timespec='seconds')
def plain(s):
 return ' '.join(html.unescape(re.sub('<[^>]*>',' ',s)).split())
def norm(s):
 return unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
def money(s):
 return float(s.replace('.','').replace(',','.'))
def fingerprint(s):
 return hashlib.sha256(s.encode()).hexdigest()[:20]
class Strict(HTTPRedirectHandler):
 def redirect_request(self, *args):return None
def fetch(url):
 if urlsplit(url).hostname not in ['www.vitoria-gasteiz.org','web.araba.eus','www.hacienda.gob.es','apps.visesa.eus'] or not url.startswith('https://'):raise ValueError('Destino no autorizado')
 with build_opener(Strict).open(Request(url,headers={'User-Agent':'HiriBegi/1.0 (consulta privada de convocatorias públicas)'.encode('ascii','ignore').decode()}),timeout=16) as r:
  data=r.read(3_000_001)
  if not data or len(data)>3_000_000:raise ValueError('Respuesta vacía o demasiado grande')
  return data
def text(url):
 return fetch(url).decode('utf-8-sig')
def row(id,type,address,link,amount=None,role='otro',**kw):
 return dict(id=str(id),type=type,address=address[:240],link=link,amount=amount,role=role,**kw)
def fecha(s):
 p=re.search(r'(\d{1,2}) de ([a-z]+) de (\d{4})',norm(s))
 if not p:return ''
 return datetime(int(p[3]),'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split().index(p[2])+1,int(p[1])).date().isoformat()
def findref(s):
 rc={re.sub(r'[^A-Z0-9]','',x) for x in re.findall(r'(?<![A-Z0-9])59-?\d{2}-?\d{4}-?[0-9A-Z]{2}-?\d{4}-?\d{4}[A-Z]{2}(?![A-Z0-9])',s.upper())}
 return next(iter(rc)) if len(rc)==1 else ''
def uso(title):
 t=norm(title);shop=bool(re.search(r'\b(local|lonja|locales)\b',t))
 house=bool(re.search(r'\b(piso|viviendas?|casa|duplex|apartamento|chalet)\b',t))
 return 'local' if shop and not house else 'vivienda' if house and not shop else ''
def foral(url):
 s=text(url)
 if 'Subastas' not in s:raise ValueError('Formato foral')
 sections=re.split(r'<h4\b[^>]*>',s,flags=re.I)[1:]
 out=[]; seen={}
 fixed={46049.13:(1,'2,88','Mariturri · S6-RD24',500),43843:(2,'2,35','Mariturri · S6-RD24',500),319236:(3,'5,96','Elejalde · S4-M-8',1000),305705.5:(4,'21,31','Arcayate · Salburua',1000)}
 for part in sections:
  name=plain(part.split('</h4>')[0])
  if not re.search(r'vitoria|gasteiz',norm(name)):continue
  t=plain(part.split('<hr')[0].split('</article>')[0])[:850]
  f=fecha(t)
  v=re.search(r'subasta\s*:\s*([\d.,]+)\s*(?:euros|€)',t,re.I)
  val=money(v[1]) if v else None
  a=re.search(r'href="(https://www\.araba\.eus/botha/[^"]+?\.pdf)"',part)
  href=a[1] if a else url
  if href==EDICTO and val in fixed and f=='2027-01-19':
   lot,q,place,step=fixed[val]
   out.append(row('03272-'+str(lot),'subasta',place,href,val,'salida',until=f,share=q+' %',detail=f'Lote {lot} · Solo {q} % del pleno dominio de la parcela. Acto a las 10 h. Tramo {step} €. Revisar cargas y depósito.',locked=True))
  else:
   k=fingerprint(name+href);seen[k]=seen.get(k,0)+1
   out.append(row(k+'-'+str(seen[k]),'subasta',name,href,val,'salida',until=f,ref=findref(t),locked=not uso(name),usage=uso(name),review=True,detail='Comprobar el edicto, la participación, la puja vigente y las cargas antes de comparar.'))
 if not out and not re.search('no (existen|hay|se han encontrado)',norm(plain(s))) and not any("fecha de celebracion" in norm(plain(b)) for b in sections):raise ValueError('No se puede confirmar el listado')
 return out,'Se distinguen los lotes aunque compartan parcela.'
def estado(url):
 venta='ventasdirectas' in url
 xml=fetch(url)
 if b'<!DOCTYPE' in xml.upper():raise ValueError('RSS inesperado')
 root=XML.fromstring(xml)
 if root.find('channel/title') is None:raise ValueError('RSS sin canal')
 items=root.findall('./channel/item');out=[]
 for it in items:
  title=plain(it.findtext('title',''));desc=plain(it.findtext('description',''))
  if not re.search(r'\b(araba|alava|vitoria|gasteiz)\b',norm(title+' '+desc)):continue
  href=urljoin(url,it.findtext('link','').strip().replace(' ','%20'))
  if not href.startswith('https://www.hacienda.gob.es/'):continue
  d=re.search(r'(\d\d/\d\d/\d{4})',desc)
  end=datetime.strptime(d[1],'%d/%m/%Y').date().isoformat() if d else ''
  data=title+' '+desc
  try:
   page=text(href)
   data+=' '+plain(re.sub(r'<(script|style)\b[^>]*>.*?</\1>','',page,flags=re.I|re.S))[:28000]
  except Exception:pass
  figures=set(re.findall(r'(?:precio de venta(?: directa)?|tipo de subasta)\s*:?\s*([\d.,]+)\s*(?:€|euros)',data,re.I))
  value=money(next(iter(figures))) if len(figures)==1 else None
  certain=bool(re.search(r'\b(vitoria|gasteiz)\b',norm(title)) and uso(title))
  out.append(row(fingerprint(href),'venta' if venta else 'subasta',title,href,value,('precio' if venta else 'salida') if value else 'otro',ref=findref(data),until=end,usage=uso(title),locked=not certain,detail='Anuncio de Hacienda. Contrasta el municipio, la unidad, las condiciones y el plazo en la ficha.',review=True))
 return out,f'{len(items)} anuncios recientes en el canal nacional. Se muestran coincidencias de Álava. El RSS no incluye todo el archivo.'
def municipal(url):
 s=html.unescape(text(url))
 a=re.search(r'Procedimientos abiertos\s*</h2>(.*?)<h2[^>]*>\s*Procedimientos cerrados',s,re.S|re.I)
 if not a:raise ValueError('No se distingue el cierre de la convocatoria')
 out=[]
 for uid,raw in re.findall(r'href="[^"]*?uid=([\w-]+)"[^>]*>(.*?)</a>',a[1],re.I|re.S):
  desc=plain(raw); t=norm(desc)
  if 'garaje' in t and not uso(t):continue
  if uid==OPCION:
   # Transcripción verificada contra la imagen, unida al contenido exacto del anexo.
   if '106826.pdf' in text(PORTAL+uid) and hashlib.sha256(fetch(ANEXO)).hexdigest()=='192ea7455b3515b586c60e7d46bdc0038cd04729bae277a54f35566e12a8a787':
    for i,(calle,area,valor) in enumerate([('Correría 48',45.79,71700),('Correría 93',44.67,40200),('Cuchillería 45',60.73,51500),('Cuchillería 47',49.24,41700),('Nueva Dentro 10',28.28,44600),('Pintorería 20',47.94,36102),('Pintorería 86',108.28,92500),('Zapatería 8',62.42,106700),('Zapatería 21',80.73,96700)]):
     out.append(row('106826-'+str(i+1),'opcion',calle,PORTAL+uid,valor,'tasacion',m2=area,document=ANEXO,locked=True,detail='Alquiler con opción de compra para actividad comercial o de servicios. Confirmar disponibilidad.'+(' Dos superficies de 38,90 y 41,83 m².' if i==8 else '')))
    continue
   out.append(row(uid,'opcion','Nuevo anexo del Casco Medieval',PORTAL+uid,detail='El documento ha cambiado. Revisar la relación de locales.',locked=True));continue
  if not any(w in t for w in ['enajenacion','local','vivienda','venta','inmueble','parcela']):continue
  plot='parcela' in t
  name=desc
  if uid=='u31039bda_1a19737c4f2_616f':name='Elejalde · S4-M7A y S4-M7B'
  if uid=='u33e46ec9_1a0e908ff7d_2dfb':name='Arkaiate · S12-RCT-1'
  try:
   detail=plain(text(PORTAL+uid))
   period=re.search(r'hasta las ([0-9:]+) horas del d.a ([0-9]+ de [a-z]+ de [0-9]{4})',detail,re.I)
   end=fecha(period[2]) if period else ''
  except Exception:end=''
  out.append(row(uid,'suelo' if plot else 'aviso',name,PORTAL+uid,until=end,locked=True,detail='Procedimiento de Ensanche 21. '+('Fin de presentación a las '+period[1]+' h.' if end else 'Revisar el pliego.')))
 return out,'Solo se consulta la sección de procedimientos abiertos. Se comprueba también el plazo publicado.'
def visesa(url):
 if not PERMISO_VISESA:raise ValueError('Requiere autorización')
 d=json.loads(fetch(url));result=[]
 if len(d['rows'])!=int(d['totalRows']):raise ValueError('Paginación pendiente')
 for a in d['rows']:
  field=a.get('precioCompra') or ''
  amount=re.fullmatch(r'\s*CV:\s*([\d.,]+)\s*€\s*\(\+\s*IVA\)\s*',field,re.I)
  if not amount:continue
  area=re.match(r'([\d.,]+)',a.get('superficie') or '')
  name=re.sub(r'\.?\s*\(Vitoria-Gasteiz\).*','',a.get('ubicacion') or '').strip(' .')
  result.append(row(a['idContenido'],'activo',name,VLINK,money(amount[1]),'precio',m2=money(area[1]) if area else None,review=True,detail='Precio antes de IVA. Confirmar unidad y revisar gastos e impuestos antes de activar la comparación.'))
 return result,'Catálogo autorizado. Solo compraventa con precio reconocido.'


FEEDS=[('dfa','Diputación de Álava',DFA,foral),('e21','Ensanche 21',E21,municipal),('ae','Hacienda · Subastas',RSS+'rsssubastas.aspx?hiloid=12',estado),('ve','Hacienda · Venta directa',RSS+'rssventasdirectas.aspx?hiloid=15',estado)]
FEEDS.append(('boe','BOE · anuncios judiciales',canales.LEGAL,canales.boe))
def private_jobs(base):
 if os.getenv('HIRI_IMAP_HOST') or any((base/'entradas').glob('*.eml')):
  return [('mail','Buzón de alertas','',lambda u:canales.emails(u,base))]
 return []
if PERMISO_VISESA:FEEDS.append(('vi','Visesa',VISESA,visesa))
def load(f,default):
 try:return json.loads(f.read_text('utf-8'))
 except (ValueError,OSError):return default
def subscribers(base=BASE):
 # La configuración solo puede editarse en el equipo, nunca a través de HTTP.
 p=base/'proveedores.json'
 if not p.exists():return []
 result=[]
 try:
  entries=json.loads(p.read_text(encoding='utf-8-sig'))
  if not isinstance(entries,list) or len(entries)>12:raise ValueError()
  for data in entries:
   name,url=data['nombre'],data['url']
   if not isinstance(name,str) or not re.fullmatch(r'[\w .-]{1,60}',name):raise ValueError()
   parts=urlsplit(url)
   if parts.scheme!='https' or parts.port not in (443,None) or not parts.hostname or parts.username or parts.password or parts.fragment or not parts.hostname.count('.'):raise ValueError()
   key='cartera-'+fingerprint(name)
   if key in [r[0] for r in result]:raise ValueError()
   result.append((key,name,url,partner))
 except (ValueError,TypeError,KeyError,OSError,AttributeError):
  result=[('error-config','Revisar proveedores.json','',invalid)]
 return result
def invalid(url):raise ValueError()
def partner(url):
 import ipaddress,socket
 host=urlsplit(url).hostname
 if not all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(host,443)):raise ValueError()
 with build_opener(Strict).open(Request(url,headers={'Accept':'text/csv','User-Agent':'HiriBegi/1.0'}),timeout=18) as r:
  data=r.read(4*1024*1024+1)
  if len(data)>4*1024*1024:raise ValueError()
 rows,errors=parse_prices(data.decode('utf-8-sig'))
 return rows,f'Catálogo autorizado por HTTPS. {errors} registros omitidos por errores o duplicados.'
def pull(job,old):
 key,name,url,fn=job
 obj=dict(id=key,name=name,url=VLINK if key=='vi' else '' if key.startswith('cartera-') else url,at=now())
 try:
  rows,msg=fn(url)
  if len({r['id'] for r in rows})!=len(rows):raise ValueError('Identificador repetido')
  obj.update(ok=True,rows=rows,note=msg)
 except Exception as e:
  last=old.get(key,{})
  obj.update(ok=False,at=last.get('at',''),rows=last.get('rows',[]),note='Fallo de consulta o formato. Última lectura en pausa. '+type(e).__name__)
 return obj
def download(old=None,jobs=None):
 lookup={p['id']:p for p in (old or {}).get('feeds',[])}
 with concurrent.futures.ThreadPoolExecutor(4) as pool:
  result=list(pool.map(lambda job:pull(job,lookup),jobs or FEEDS))
 return dict(stamp=now(),feeds=result)
def store(f,d):
 tmp=f.with_suffix('.tmp')
 tmp.write_text(json.dumps(d,ensure_ascii=False,allow_nan=False,indent=1),encoding='utf8')
 tmp.replace(f)
COLUMNS='id;tipo;referencia;direccion;precio;fecha;fin;url;cargas;pleno;estado'
def read_prices(path):
 if path.stat().st_size>4*1024*1024 or path.is_symlink():raise ValueError()
 return parse_prices(path.read_text(encoding='utf-8-sig'))
def parse_prices(contents):
 rows=csv.DictReader(io.StringIO(contents),delimiter=';',strict=True)
 if rows.fieldnames not in [COLUMNS.split(';'),COLUMNS.split(';')+['inmueble','regimen']]:raise ValueError()
 out=[];errors=0;counts={}
 def eur(s):
  if not re.fullmatch(r'\d{1,9}([,.]\d{1,2})?',s):raise ValueError()
  return float(s.replace(',','.'))
 def date(s):
  return datetime.strptime(s,'%Y-%m-%d').date().isoformat()
 for r in rows:
  try:
   if None in r or None in r.values():raise ValueError()
   key,kind,ref,name,price,seen,end,link,charge,full,status=[x.strip() for x in list(r.values())[:11]]
   usage=r.get('inmueble','').strip()
   regime=r.get('regimen','').strip()
   if usage not in ('','vivienda','local') or regime not in ('','libre','protegida','pendiente'):raise ValueError()
   if not re.fullmatch(r'[A-Za-z0-9._-]{1,80}',key):raise ValueError()
   counts[key]=counts.get(key,0)+1
   if status in ('retirada','adjudicada','vendida'):continue
   if status!='activa' or kind not in ['venta','activo','subasta'] or not (name or ref) or full not in ('si','no','pendiente'):raise ValueError()
   if ref and not re.fullmatch(r'59[A-Z0-9]{18}',ref):raise ValueError()
   if link and (not link.startswith('https://') or not urlsplit(link).hostname or len(link)>1200):raise ValueError()
   if not eur(price) or kind=='subasta' and not end:raise ValueError()
   charges=eur(charge) if charge else None
   desc='Precio de venta comunicado por el proveedor.'
   if kind=='subasta':desc='Se compara la salida más las cargas con el límite. Confirmar puja, depósito y plazos.'
   if full=='no':desc='No se ofrece el pleno dominio de la unidad completa.'
   out.append(row(key,kind,name or ref,link,eur(price),'salida' if kind=='subasta' else 'precio',ref=ref,seen=date(seen),until=date(end) if end else '',usage=usage,regime=regime,locked=full=='no' or regime=='protegida',review=full!='si' or charges is None,charges=charges,detail=desc))
  except (TypeError,ValueError):errors+=1
 if len(out)>15000:raise ValueError()
 return [o for o in out if counts[o['id']]==1],errors+sum(1 for o in out if counts[o['id']]>1)
def inbox(base):
 output=[]
 for path in sorted((base/'entradas').glob('*.csv'))[:30]:
  if path.name=='plantilla.csv':continue
  info=dict(id='csv-'+fingerprint(path.name),name=path.stem[:66],url='',at=now())
  try:
   rows,errors=read_prices(path)
   info.update(rows=rows,ok=True,note=f'Archivo local · {len(rows)} vigentes según el proveedor. {errors} omitidas por errores o duplicados.')
  except Exception:info.update(rows=[],ok=False,note='Revisar el formato de la plantilla y la codificación UTF-8.')
  output.append(info)
 return output
class Monitor:
 def __init__(self,base=BASE):
  self.base=base;self.state=base/'.seguimiento.json';self.lock=threading.Lock()
  self.jobs=FEEDS+subscribers(base)+private_jobs(base)
  self.last=load(self.state,load(base/'fuentes-iniciales.json',dict(feeds=[],stamp='')))
  self.last['feeds']=[p for p in self.last['feeds'] if p['id'] in [s[0] for s in self.jobs]]
  self.busy=False;self.finished=0;self.problem=False
 def start(self):
  with self.lock:
   if self.busy or (self.finished and time.monotonic()-self.finished<900):return False
   self.busy=True
  threading.Thread(target=self.worker,daemon=True).start()
  return True
 def worker(self):
  try:
   self.jobs=FEEDS+subscribers(self.base)+private_jobs(self.base)
   result=download(self.last,self.jobs)
   self.last=result
   try:store(self.state,result);self.problem=False
   except OSError:self.problem=True
   print('Radar actualizado ·',', '.join(p['name']+' '+(str(len(p['rows'])) if p['ok'] else 'sin conexión') for p in result['feeds']),flush=True)
  finally:
   with self.lock:self.busy=False;self.finished=time.monotonic()
 def mail_cycle(self):
  with self.lock:
   if self.busy or not self.finished:return
   jobs=private_jobs(self.base)
   if not jobs and not any(p['id']=='mail' for p in self.last['feeds']):return
   self.busy=True
  try:
   feeds=[p for p in self.last['feeds'] if p['id']!='mail']
   if jobs:feeds.extend(download(self.last,jobs)['feeds'])
   self.last={**self.last,'feeds':feeds}
   try:store(self.state,self.last)
   except OSError:self.problem=True
  finally:
   with self.lock:self.busy=False
 def periodic(self):
  while True:
   self.start()
   for i in range(24):
    time.sleep(900)
    if i<23:self.mail_cycle()
 def payload(self):
  body=self.last
  return {**body,'feeds':body['feeds']+inbox(self.base),'busy':self.busy,'fresh':bool(self.finished),'problem':self.problem,'checked':now(),'wait':max(0,int(901-(time.monotonic()-self.finished))) if self.finished else 0}


if __name__=='__main__':
 ans=download()
 for i in ans['feeds']:print(i['id'],i['ok'],len(i['rows']),i['note'])
 if all(i['ok'] for i in ans['feeds']) and not PERMISO_VISESA:store(BASE/'fuentes-iniciales.json',ans)



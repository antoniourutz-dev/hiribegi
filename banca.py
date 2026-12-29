"""Lectura a demanda de tipos en las páginas públicas de las entidades. Sin perfil del solicitante."""
from pathlib import Path
import shutil,subprocess
import threading, time, html, re, json, concurrent.futures, datetime
from urllib.request import Request,urlopen
from urllib.parse import urlparse
root=Path(__file__).parent
sources=[s.split(' ',1)[1] for s in (root/'banks').read_text().splitlines() if s]
names=['Santander','Bankinter','Openbank','CaixaBank','ABANCA','BBVA','ING','Laboral Kutxa','Kutxabank','Ibercaja']
conditions=[
'Fija online · hasta 30 años en vivienda habitual. Seis meses iniciales. La rebaja posterior depende de productos y requisitos.',
'Fija. La página remite a un cálculo por perfil. Solicita tipos y costes antes de comparar.',
'Fija · TIN por plazo. Tres meses iniciales. Revisar nómina, seguros de hogar y vida e importe mínimo.',
'CasaFácil Fijo · comprobar nómina, productos vinculados, seguros y coste de servicios. El ejemplo de TAE usa el final de cada tramo.',
'Fija Mari Carmen · ejemplos de 150.000 €. Contrastar nómina, seguros y productos financieros. La TAE puede subir con las bonificaciones.',
'Fija. Solicita simulación personalizada y FEIN. El lector no obtuvo una tabla pública comprobable.',
'La página consultada es de hipoteca mixta. El tramo variable se debe simular por separado.',
'Entidad adherida a Gazteaval. Solicita una simulación junto con el estudio del aval.',
'Fija. El banco remite a sus gestores. Solicita propuesta escrita con y sin los productos opcionales.',
'Vamos Fija · vivienda habitual. Plazo del ejemplo 25 años y mínimo de 100.000 €. Edad al vencimiento inferior a 75 años. Primer año promocional.']
def clean(s):
 s=re.sub(r'<!--.*?-->|<(script|style|svg)\b[^>]*>.*?</\1\s*>',' ',s,flags=re.S|re.I)
 return ' '.join(html.unescape(re.sub(r'<[^>]+>',' ',s)).replace('\u200b','').split())
def parse(i,text):
 s=clean(text);out=[]
 n=r'(\d{1,2},\d{1,3})\s*%'
 def add(start,end,bon,a,h,b,t):
  a,b,t=[float(v.replace(',','.')) for v in (a,b,t)]
  if not (0<a<15 and 0<b<15 and 0<t<20 and t>=min(a,b)-.15):raise ValueError()
  out.append([start,end,bon,a,h,b,t])
 if i==0:
  rows=re.findall('Tipo Fijo '+n+' TIN los seis primeros meses y '+n+' TIN a partir del séptimo mes, (sin cumplir|cumpliendo) condiciones: TAE '+n,s,re.I)
  for a,b,q,t in rows[:2]:add(1,30,q.lower()=='cumpliendo',a,6,b,t)
  if '15 de enero de 2027' not in s:raise ValueError()
 if i==2:
  block=s.split('Hasta 15 Años 16-20 Años 21-25 Años 26-30 Años')[1][:565]
  if '3 primeros meses' not in s or 'Sin cumplir' not in block and 'Sin condiciones' not in block:raise ValueError()
  r=re.findall(n+r'\s*TIN 1 \('+n+' TAE',block)
  if len(r)!=8:raise ValueError()
  for j,(b,t) in enumerate(r):add([1,16,21,26][j%4],[15,20,25,30][j%4],j<4,r[j%4][0],3,b,t)
 if i==3:
  q=re.findall(r'Plazo de (hasta 15|16 a 20|21 a 30) años Con la bonificación máxima .{1,35}?tendrás un '+n+' TIN y un '+n+r' TAE \d . Sin bonificación tendrás un '+n+' TIN y un '+n+' TAE',s)
  for r,b,t,a,u in q:
   l,h={'hasta 15':(1,15),'16 a 20':(16,20),'21 a 30':(21,30)}[r];add(l,h,True,b,0,b,t);add(l,h,False,a,0,a,u)
 if i==4:
  part=s.split('Sin bonificación A 15 años (180 cuotas)')[1][:1000]
  start='A 15 años (180 cuotas)'+part
  for j,part in enumerate(start.split('Con bonificación máxima')[:2]):
   rr=re.findall(r'A (15|20|25|30) años \(\d+ cuotas\) 150.000 € '+n+r' [\d.,]+ € [\d.,]+ € '+n,part)
   for y,b,t in rr:add(int(y),int(y),bool(j),b,0,b,t)
 if i==9:
  r=re.findall(r'bonificación TAE '+n+r' \*+ TIN primer año '+n+r' , resto '+n,s)
  if '31 de diciembre de 2026' not in s or 'menos 100.000 €' not in s:raise ValueError()
  for j,(t,a,b) in enumerate(r[:2]):add(25,25,bool(j),a,12,b,t)
 if len(out)!={0:2,2:8,3:6,4:8,9:2}.get(i,0) or len({tuple(q[:3]) for q in out})!=len(out):raise ValueError('Tabla incompleta')
 return out
def one(i,local=False):
 d={'id':i,'name':names[i],'url':sources[i],'av':i in (3,4,6,7,8),'note':conditions[i],'until':{9:'2026-12-31',0:'2027-01-15'}.get(i),'rates':[],'status':'Requiere oferta'}
 if i not in (0,2,3,4,9):return d
 try:
  if local:s=(root/('in/b'+str(i))).read_text(errors='ignore')
  elif shutil.which('curl'):
   out=subprocess.run([shutil.which('curl'),'-q','-fsSL','--max-redirs','2','--max-time','27','--proto','=https','--max-filesize','3800000','-A','VitoriaEstudio/4.0 (comparador de condiciones publicas)',sources[i]],capture_output=True,timeout=31,check=True)
   s=out.stdout.decode('utf8','ignore')
  else:
   with urlopen(Request(sources[i],headers={'User-Agent':'VitoriaEstudio/4.0 (comparador de condiciones publicas)'}),timeout=27) as r:
    if not r.url.startswith('https://') or urlparse(r.url).hostname!=urlparse(sources[i]).hostname:raise ValueError()
    s=r.read(3800000).decode('utf8','ignore')
  d['rates']=parse(i,s);d['status']='Lectura confirmada'
 except Exception as error:
  if __name__=='__main__':print(names[i],str(error)[-104:],flush=True)
  d['status']='Sin lectura verificable'
 return d
lock=threading.Lock();last=0;result=None
def refresh():
 global last,result
 with lock:
  if result and time.monotonic()-last<900:return result
  with concurrent.futures.ThreadPoolExecutor(5) as pool:
   banks=list(pool.map(one,range(len(names))))
  result={'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),'banks':banks}
  last=time.monotonic()
  return result
if __name__=='__main__':
 import sys
 out=refresh() if '--online' in sys.argv else {'timestamp':'2026-12-28','banks':[one(i,True) for i in range(len(names))]}
 print([(b['name'],len(b['rates'])) for b in out['banks']])
 if '--online' in sys.argv:print(out['timestamp'])
 else:(root/'src/bancos.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf-8')


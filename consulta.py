"""Lectura acotada del catastro foral y planos municipales."""
import re, json, time, html, threading, hashlib
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlencode
DOCS=[{'id': '83766', 'sha256': '0cabb3aaa26e4d4f68ea066ee01aa7727b458d23e7c57d64da9c3133f97bc934'}, {'id': '83768', 'sha256': 'f080801641d2b0f27fa2ab55a4655a49089ce24a5eeb396986ecd390dc79ea15'}, {'id': '83769', 'sha256': 'fe48471086db5843bca11eca073fcf81ba4f20d6d93b80e3a0b090cc87392b7d'}, {'id': '83774', 'sha256': 'e27d59c83c8f6cbe4afb5a68e080301ba7bb1080859acaabba5da97929e33ef4'}, {'id': '83775', 'sha256': '5af67151c557a6fa5be891540ee7a81262570af974651f2a8d1cfca9152f14d2'}, {'id': '83776', 'sha256': 'e7888b81b9b12e22ea89e9341bc4c8a7c2c21bd4cf123d5b841aed513ecddd63'}, {'id': '83777', 'sha256': '03293461579b1a9d716f5ad404d867715a95b89c7a9297e52627c8eb7040c50b'}, {'id': '83778', 'sha256': 'b13edea71f070e801fe050fb481add2a8b2a65494ae153d5a5c34f12444ea4fa'}, {'id': '83779', 'sha256': '4ec88e7f2f2ca088ab5c99ea9a61baded1f159fe164e4943e1faf3b9b0279730'}, {'id': '83780', 'sha256': '138226222dfd549c2e4b6905197f31c7f4f3b4a4f26579c5fea0875573dff4fd'}, {'id': '83781', 'sha256': '7c69885e1bea8558541f87799edc23f78a4249926a8802ff98334c7f0e91156b'}, {'id': '83783', 'sha256': 'adf25ff2e1e3df804df0944f66445fc14bbce997e3fb82cb542f86f70c512f92'}, {'id': '83784', 'sha256': 'bc16da6e0e5b6bee7b4e20348035bc24245d9c96d8018581bfc4ccf5178ab9c8'}, {'id': '83785', 'sha256': '021ea0d9cf33ba824b7e09d078777123e46e67e932d4a5686401e56819ce6c8f'}, {'id': '83787', 'sha256': '262690015b69470764363a9c13cb39416145478d64d4069111a92c1f37b534ac'}]
CACHE = {}
LOCK = threading.Lock()
last = 0

def url(rc):
    if not re.fullmatch(r'59\d{6}[A-Z0-9]{2}\d{4}',rc):
        raise ValueError('Referencia fuera del índice residencial.')
    args = dict(C=59, PO=int(rc[2:4]), PA=int(rc[4:8]))
    if rc[8:10]!='00':
        args['S']=re.sub('^0','',rc[8:10])
    args['E']=int(rc[10:])
    return 'https://catastroalava.tracasa.es/ref_catastral/unidades.aspx?'+urlencode(args)

def parse(text, rc):
    rows, seen, homes = [], set(), set()
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',text,re.I|re.S):
        cells = [html.unescape(re.sub(r'<[^>]+>', '', s)).strip() for s in
                 re.findall(r"""<td\b[^>]*class\s*=\s*['"]?celda2\b[^>]*>(.*?)</td>""",tr,re.I|re.S)]
        if len(cells)!=8 or not cells[-1].startswith('VIV.'):
            continue
        ref,stair,floor,door,area,common = cells[:6]
        if not re.fullmatch(r'BAJA|[0-9]{1,2}',floor):
            continue
        if not ref.startswith(rc) or not re.fullmatch('[A-Z0-9]{20}',ref) or ref in seen:
            raise ValueError('Referencia de unidad no verificable.')
        key=(stair,floor,door)
        if key in homes or max(map(len,key))>39:
            raise ValueError('La planta y puerta no son unívocas.')
        seen.add(ref)
        homes.add(key)
        def number(s):
            n=float(s.replace('.','').replace(',','.'))
            if not 0<=n<5000:
                raise ValueError('Superficie fuera de rango.')
            return n
        if not number(area):
            raise ValueError('Superficie no informada.')
        rows.append([*key,number(area),number(common) if common else None,ref])
    if not 0<len(rows)<=600:
        raise ValueError('No se pudo identificar una tabla de viviendas.')
    return rows

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def obtain(rc):
    global last
    target=url(rc)
    with LOCK:
        if rc in CACHE and time.monotonic()-CACHE[rc][0]<3600:
            return CACHE[rc][1]
        if time.monotonic()-last<1.5:
            raise ValueError('Espere unos segundos para la siguiente consulta.')
        last=time.monotonic()
        req=Request(target,headers={'User-Agent':'HiriBegi/1.0 (consulta individual de vivienda)'})
        with build_opener(NoRedirect).open(req, timeout=14) as response:
            data=response.read(4_000_001)
            if len(data)>4_000_000 or response.geturl()!=target:
                raise ValueError('Respuesta inesperada.')
            rows=parse(data.decode(response.headers.get_content_charset() or 'utf8'),rc)
        CACHE[rc]=time.monotonic(),rows
        return rows

def url_pdf(n):
 if not re.fullmatch('[0-9]{5,6}',n):raise ValueError('Número no válido')
 return f'https://www.vitoria-gasteiz.org/docs/wb021/contenidosEstaticos/adjuntos/es/{n[-4:-2]}/{n[-2:]}/{n}.pdf'
class Fixed(HTTPRedirectHandler):
 def redirect_request(self,*args):return None
def leer(url):
 if not url.startswith('https://www.vitoria-gasteiz.org/'):raise ValueError('Origen no incluido')
 with build_opener(Fixed).open(Request(url,headers={'User-Agent':'Atlas Urbano Vitoria/1.0 consulta documental'}),timeout=32) as f:
  b=f.read(35*1024*1024+1)
  if len(b)>35*1024*1024:raise ValueError('Documento demasiado grande')
  return b
def digest(b):
 if not b.startswith(b'%PDF-') or b'%%EOF' not in b[-2048:]:raise ValueError('PDF inválido o incompleto')
 return hashlib.sha256(b).hexdigest()
def plano_publico(n):
 info=next((x for x in DOCS if x['id']==n),None)
 if not info:raise ValueError('Documento fuera del catálogo')
 b=leer(url_pdf(n))
 if digest(b)!=info['sha256']:raise ValueError('El documento ha cambiado. Revisar la fuente.')
 return b

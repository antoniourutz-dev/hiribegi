"""Pruebas reproducibles sin conexión, credenciales ni datos de inmuebles reales."""
import json,os,shutil,tempfile,gzip,hashlib
from email.message import EmailMessage
from email.utils import formatdate
from pathlib import Path
from unittest.mock import patch
import canales,rastreo,vigilante,archivo_privado
from datetime import timedelta

def test():
 for host in ('idealista.com','fotocasa.es','alisedainmobiliaria.com','servihabitat.com','solvia.es','diglo.es'):
  for uso in ('vivienda','local'):
   msg=EmailMessage();msg['From']='prueba@'+host;msg['Subject']=uso+' en venta en Vitoria';msg['Date']=formatdate()
   msg.set_content('Precio 99.000 € https://www.'+host+'/venta/123456/?utm=test')
   raw=msg.as_bytes()
   v=canales.parse_mail(raw)
   assert v['review'] and v['amount']==99000 and v['usage']==uso and '?' not in v['link']
   msg.set_content('Anuncio 99.000 € y otro 120.000 € https://www.'+host+'/venta/123456/')
   assert canales.parse_mail(msg.as_bytes())['locked']
 with tempfile.TemporaryDirectory() as d:
  base=Path(d);private=base/'.privado';private.mkdir()
  with patch.dict(os.environ,{'HIRI_IMAP_HOST':'imap.example.org','HIRI_IMAP_USER':'test','HIRI_IMAP_PASSWORD':'test','HIRI_IMAP_FOLDER':'HiriBegi'},clear=True),patch('canales.imaplib.IMAP4_SSL') as fake:
   client=fake.return_value.__enter__.return_value
   client.select.return_value=('OK',[])
   client.uid.side_effect=[('OK',[b'1']),('OK',[(b'1',raw)])]
   messages,note=canales.emails('',base)
   client.select.assert_called_once_with('HiriBegi',readonly=True)
   assert len(messages)==1 and 'BODY.PEEK' in client.uid.call_args.args[-1]
  day=canales.madrid()
  ref='59'+'X'*18
  row=[ref,'Ejemplo','Ejemplo','Sector',1,'A',75,3000,900,'','']
  inventory=gzip.compress(json.dumps([[],[row]]).encode())
  with patch.dict(os.environ,{'HIRI_SB_URL':'https://'+'x'*20+'.supabase.co','HIRI_SB_PUBLICA':'sb_publishable_test','HIRI_SB_USUARIO':'test@example.org','HIRI_SB_PASSWORD':'test','HIRI_SB_UID':'qa','HIRI_INVENTARIO_SHA256':hashlib.sha256(inventory).hexdigest()}),patch.object(archivo_privado.Archivo,'call') as req:
   req.side_effect=[b'{"user":{"id":"qa"},"access_token":"test"}',inventory,b'{}',b'{"version":1}',b'{}']
   vault=archivo_privado.Archivo();profile=vault.restore(private,private)
   vault.save(private)
   assert req.call_args.args[0].endswith('/hiribegi/avisados.json')
  for name in ('motor.cjs','evaluar_avisos.cjs'):shutil.copyfile(Path(__file__).parent/name,base/name)
  csv=rastreo.COLUMNS+';inmueble;regimen\n'
  def feed(amount,regime='libre',when=day):
   s=csv+f'A1;venta;{ref};Ejemplo;{amount};{when};;;0;si;activa;vivienda;{regime}\n'
   rows,n=rastreo.parse_prices(s);assert n==0
   return [dict(id='qa',name='Simulación',ok=True,rows=rows,at=str(day))]
  (base/'lib').mkdir()
  shutil.copyfile(Path(__file__).parent/'lib/calcular.cjs',base/'lib/calcular.cjs')
  with patch.object(vigilante,'ROOT',base),patch.dict(os.environ,{'HIRI_SB_URL':'prueba','HIRI_ENVIAR':'SI','HIRI_DESTINO':'qa@example.org','HIRI_SMTP_HOST':'example.org','HIRI_SMTP_USER':'qa@example.org','HIRI_SMTP_PASSWORD':'test'}),patch('vigilante.smtplib.SMTP_SSL') as smtp:
   run=lambda f:vigilante.run({**profile,'inform':False},f,private,True)
   assert run(feed(80000,'protegida'))==0 and run(feed(80000,'pendiente'))==0
   assert run(feed(80000,when=day-timedelta(days=8)))==0
   events=vigilante.evaluate(profile,feed(80000),True)
   assert len(events)==2
   limit=max(e['max'] for e in events)
   assert run(feed(limit))==0 and run(feed(limit-1))==1
   assert run(feed(80000))==2 and run(feed(80000))==0
   mail=smtp.return_value.__enter__.return_value
   assert mail.send_message.call_count==2
   mail.send_message.side_effect=TimeoutError()
   try:run(feed(75000))
   except TimeoutError:pass
   else:raise AssertionError()
   mail.send_message.side_effect=None
   assert run(feed(75000))==2 and run(feed(75000))==0
   assert not (private/'avisos.json').exists()
  print('Verificados 12 avisos ficticios, lectura IMAP, almacenamiento privado, umbrales, exclusiones, envío simulado y reintento.')
if __name__=='__main__':test()

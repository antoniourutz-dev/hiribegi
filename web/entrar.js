(()=>{
 const $=id=>document.getElementById(id);
 const module=location.pathname.slice(1).split('/')[0];
 const atlas=module==='atlas', annexes={guia:'Buscador de planos',comparador:'Locales por barrio',formas:'Seis distribuciones en 3D',comparacion:'Comparador de reformas',diagnostico:'Ejemplo de diagnóstico',ejemplos:'Ejemplos y guías'};
 const annex=Object.hasOwn(annexes,module);
 const action=location.hash.slice(1);
 const go=(url,data)=>fetch(url,{method:data?'POST':'GET',cache:'no-store',headers:{'X-Vitoria':'radar','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 const priv=(id,data)=>go('/api/privado?op='+encodeURIComponent(id),data);
 $('where').textContent=atlas?'Atlas urbano y 3D':annex?annexes[module]:'Radar inmobiliario';
 if(!atlas){$('other').href='/atlas';$('other').textContent='Ir al atlas 3D'}
 async function login(code){
  const res=await go('/api/acceso',code?{code}:null);
  if(res.status===401||res.ok&&!(await res.json()).active){
   $('in').hidden=false;$('progress').hidden=true;$('code').value='';
   $('state').textContent=code?'Clave incorrecta. Comprueba que has copiado todos los caracteres.':'Usa tu clave de acceso para abrir el inventario de viviendas y locales.';
   $('code').focus();return false
  }
  if(!res.ok)throw Error();return true
 }
 async function start(code){
  try{
   $('retry').hidden=true;
   if(!await login(code))return;
   $('in').hidden=true;$('progress').hidden=false;$('state').textContent='Abriendo el inventario privado…';
   const versions=await priv('version');if(!versions.ok)throw Error();
   const v=await versions.json();const ids=atlas?v.atlas:[annex?module+'.bin':'radar.bin'];
   let next=0,done=0;const items=[];
   $('progress').max=ids.length;$('progress').value=0;
   async function load(){
    while(next<ids.length){
     const n=next++;
     let res=await priv(ids[n]);if(!res.ok)res=await priv(ids[n]);if(!res.ok)throw Error();
     items[n]=await res.arrayBuffer();$('progress').value=++done;
     $('state').textContent=done===ids.length?'Preparando viviendas y locales…':'Cargando el atlas · '+Math.round(done*100/ids.length)+' %';
    }
   }
   await Promise.all(Array.from({length:Math.min(4,ids.length)},load));
   if(module==='ejemplos'){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(items,{type:'application/zip'}));a.download='HiriBegi-Ejemplos.zip';a.textContent='Descargar ejemplos y guías';$('state').replaceChildren(a);$('progress').hidden=true;a.click();return
   }
   const html=await new Response(new Blob(items).stream().pipeThrough(new DecompressionStream('gzip'))).text();
   if(!/^<!doctype html>/i.test(html))throw Error();
   document.open();document.write(html);document.close();
   if('serviceWorker' in navigator)navigator.serviceWorker.register('/avisos.js').catch(()=>{});
   const go=q=>document.querySelector(q)?.click();
   if(annex){
    const a=document.createElement('a');a.href='/';a.textContent='← HiriBegi';a.style.cssText='position:fixed;bottom:15px;left:15px;z-index:10000;background:#134439;color:white;font:600 14px system-ui;padding:10px 15px;border-radius:20px;text-decoration:none';document.body.appendChild(a);return
   }
   if(atlas){
    const home=document.querySelector('.shell>header h1');
    if(home){home.style.cursor='pointer';home.title='Todas las herramientas';home.onclick=()=>location.assign('/');home.setAttribute('role','link');home.tabIndex=0;home.onkeydown=e=>{if(e.key==='Enter')location.assign('/')}}
    const back=document.querySelector('.shell>header .date');
    if(back){back.href='/';back.textContent='Inicio ↗'}
    const routes={barrios:'.prNav [data-ob-open="zone"]',precios:'.prNav [data-ob-open="price"]',negocios:'.prNav [data-ob-open="biz"]',obras:'.prNav [data-ob-open="works"]',viviendas:'.prNav [data-register="home"]',ite:'#prStats',locales:'.prNav [data-local]',visita:'#vFirst',reforma:'#vDesign',decorar:'#obTry',compra:'#vDecision',bancos:'#vDecision',ayudas:'#vDecision',planos:'[data-library]:not([data-library="studio"])',foto:'[data-scan]'};
    if(Object.hasOwn(routes,action))setTimeout(()=>{
      go(routes[action]);
      if(action==='bancos')go('[data-go="mx_hip"]');
      if(action==='ayudas')go('[data-go="mx_apoyo"]');
      if(action==='decorar')setTimeout(()=>go('#vDress'),250)
    },175)
   }else if(action==='vigilancia'){
    let n=0;const timer=setInterval(()=>{
     const btn=document.querySelector('#opSolo>div')?.shadowRoot?.querySelector('.rTabs [data-v="watch"]');
     if(btn||++n>180)clearInterval(timer);if(btn)btn.click()
    },120)
   }
  }catch{
   if($('state')){$('state').textContent='No se ha podido abrir el área privada. Comprueba tu conexión y vuelve a intentarlo.';$('retry').hidden=false;$('progress').hidden=true}
  }
 }
 window.HBsalir=async()=>{
  if(!confirm('¿Cerrar la sesión de HiriBegi en este navegador? Tus estudios siguen guardados en este dispositivo.'))return;
  const r=await go('/api/acceso',{exit:true});if(r.ok)location.replace('/')
 };
 window.HBpush=async(enabled,panel)=>{
  const note=s=>{if(panel)panel.textContent=s};
  try{
   if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window))throw Error();
   if(enabled&&await Notification.requestPermission()!=='granted')return note('Permiso denegado. Revisa las notificaciones de este sitio en el navegador.');
   await navigator.serviceWorker.register('/avisos.js');
   const reg=await navigator.serviceWorker.ready;
   let sub=await reg.pushManager.getSubscription();
   if(enabled&&!sub){
    const {key}=await (await priv('vapid')).json();
    const arr=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:arr})
   }
   if(sub){
    const r=await priv('suscripcion',{enabled,subscription:sub.toJSON()});
    if(!r.ok)throw Error();
    if(!enabled)await sub.unsubscribe()
   }
   note(enabled?'Notificaciones activas. Comprueba que la vigilancia esté activa y que hayas guardado tus criterios.':'Notificaciones desactivadas en este dispositivo.')
  }catch{note('No se pudo completar la suscripción. Comprueba que el navegador admita avisos y que tengas permiso.')}
 };
 $('in').onsubmit=e=>{e.preventDefault();start($('code').value.trim())};
 $('passfile').onchange=async e=>{
  const f=e.target.files[0];if(!f||f.size>3000)return;
  const value=(await f.text()).match(/^([a-zA-Z0-9_-]{43})$/m)?.[1];
  if(value)start(value);else $('state').textContent='Selecciona tu fichero privado de HiriBegi.';
  e.target.value=''
 };
 $('retry').onclick=()=>start();start()
})();

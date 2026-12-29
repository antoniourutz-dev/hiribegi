(()=>{
// Extensión del estudio privado. Este adaptador se firma junto con el visor en la CSP.
const hbAttach=`
async function hbSketch(button){
 if(document.getElementById('hbDrawing'))return;
 if(UI('Studio').hidden)startStudio(chosen,'home',1,'B');
 if(UI('Studio').hidden||!project)return;
 endReveal();const key=projectKey,dlg=document.createElement('dialog');
 dlg.id='hbDrawing';
 dlg.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;overflow:hidden;padding:0;border:0;margin:0;background:#f9faf7;z-index:10001;border-radius:0';
 document.body.appendChild(dlg);dlg.innerHTML='<div style="padding:24px">Preparando el dibujo…</div>';
 dlg.showModal();let dispose;
 function exit(){if(dlg.open)dlg.close();dlg.remove()}
 dlg.addEventListener('cancel',e=>{e.preventDefault();if(dispose)dispose();else exit()});
 try{
  const {mount}=await import('/plano.mjs');
  if(!dlg.open)return;
  const host=document.createElement('div');dlg.replaceChildren(host);
  dispose=mount(host,{key,title:block.name+' · '+homeLabel(),exit,apply(data,furn){
   if(projectKey!==key||!validProject(data))throw Error('Comprueba la vivienda y la distribución antes de aplicar.');
   const old=clone(project);
   try{
    project=data;
    for(const k of ['book','usage','deal','regime','unitName'])if(old[k]!==undefined)project[k]=old[k];
    recalc();
    if(roomSet.some(r=>r.area<.25||r.interrupted))throw Error('Hay una estancia demasiado pequeña o aislada.');
    const holes=Object.entries(data.mods).filter(([,m])=>m.kind!=='solid');
    if(holes.some(([id,m])=>!edges.some(e=>e.key===id&&e.it===m.kind&&Math.abs(e.size-m.width)<.001)))throw Error('Revisa las puertas y ventanas antes de transferir el plano.');
    if(furn){furnishAll();recalc()}
    if(!validProject(project))throw Error('No se pudo validar la propuesta.');
   }catch(error){project=old;recalc();throw error}
   record(old);bg=null;eye=null;plans=[];snapshot=null;baseDraft=null;focus='';changeMode('home');saveLocal();
   if(!changed)message('Boceto aplicado a esta vivienda. Puedes deshacerlo o iniciar la visita.')
  }})
 }catch{exit();message('No se ha podido iniciar el dibujo. Vuelve a intentarlo.')}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-hb-sketch]');if(b)hbSketch(b)});
`;
function hbPrepare(html){
 const marker="window.addEventListener('resize',()=>{if(!UI('Studio').hidden)";
 return html.replace('<button data-go="scan" id="prScan">＋ Plano','<button data-hb-sketch id="hbDraw">Dibujar<span> plano</span></button><button data-go="scan" id="prScan">Foto o PDF')
  .replace('<button data-scan="','<button data-hb-sketch class="scPortal">Dibujar plano a mano</button><button data-scan="')
  .replace(marker,hbAttach+marker)
}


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
   document.open();
   document.write(atlas?hbPrepare(html):module==='diagnostico'?html.replace('onclick="window.print()"','id="hbPrint"'):html);
   document.close();
   const icon=document.createElement('link');
   icon.rel='icon';icon.href='/HiriBegi.svg?v=2';document.head.append(icon);
   if(module==='diagnostico')$('hbPrint')?.addEventListener('click',()=>window.print());
   if('serviceWorker' in navigator)navigator.serviceWorker.register('/avisos.js').catch(()=>{});
   const go=q=>document.querySelector(q)?.click();
   if(annex){
    const print=document.createElement('style');print.media='print';print.textContent='#hbHome,#hbPrint{display:none!important}';document.head.append(print);
    const a=document.createElement('a');a.id='hbHome';a.href='/';a.textContent='HiriBegi';a.style.cssText='position:fixed;bottom:15px;left:15px;z-index:10000;background:#103b35;color:white;font:650 15px system-ui;letter-spacing:-.4px;padding:8px 15px 8px 11px;border-radius:24px;text-decoration:none;display:inline-flex;align-items:center;gap:7px;box-shadow:0 2px 8px #082e2326';
    const mark=new Image(24,24);mark.alt='';mark.src='/simbolo.svg';a.prepend(mark);document.body.appendChild(a);return
   }
   // El radar tiene sus propios estilos y vuelve a dibujar su cabecera al cambiar de pestaña.
   const brand=(root,selector,layout='')=>{
    const style=document.createElement('style');
    style.textContent=selector+'{background:url("/simbolo.svg") no-repeat center/contain;flex-shrink:0}'+selector+'>*{display:none}'+layout;
    root.appendChild(style)
   };
   let tries=0;
   const radarBrand=()=>{
    const root=document.querySelector('#atlasFinder>div,#opSolo>div')?.shadowRoot;
    if(root)brand(root,'.rTitle>svg',`
     @media(max-width:780px){
      .rHead .bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
      .rHead .bar button,.rHead .bar button:first-child{display:block;min-width:0;font-size:12px;white-space:normal;line-height:1.15;padding:6px 3px;min-height:34px}
      .rHead .bar button.hbBell{display:block}
      .rStats span{white-space:normal}
     }
    `);
    else if(++tries<100)setTimeout(radarBrand,120)
   };
   radarBrand();
   if(atlas){
    brand(document.head,'.shell>header>svg:first-child',`
     .shell>header>svg:first-child{cursor:pointer}
     #vStudio .vtop #hbDraw{background:#d6f4df;color:#103b35;font-weight:650;white-space:nowrap}
     #vStudio .vtop{overflow-x:auto}
     @media(max-width:1150px){#hbDraw span{display:none}}
     @media(max-width:560px){#vStudio .vtop{flex-wrap:wrap;height:auto;gap:3px}#vStudio .vtop button{font-size:11px;padding:7px 5px}}
     #hbDrawing::backdrop{background:#103b35}
     .scPortal[data-hb-sketch]{margin-bottom:5px}
     @media(min-width:360px) and (max-width:780px){
      .shell>header{gap:9px}
      .shell>header .date{display:block;white-space:nowrap;text-decoration:none}
      .shell>header #how{margin-left:3px;padding:8px;font-size:12px}
     }
    `);
    const mark=document.querySelector('.shell>header>svg:first-child');
    if(mark)mark.addEventListener('click',()=>location.assign('/'));
    const home=document.querySelector('.shell>header h1');
    if(home){home.style.cursor='pointer';home.title='Todas las herramientas';home.onclick=()=>location.assign('/');home.setAttribute('role','link');home.tabIndex=0;home.onkeydown=e=>{if(e.key==='Enter')location.assign('/')}}
    const back=document.querySelector('.shell>header .date');
    if(back){back.href='/';back.textContent='Inicio ↗'}
    const routes={dibujo:'#hbDraw',barrios:'.prNav [data-ob-open="zone"]',precios:'.prNav [data-ob-open="price"]',negocios:'.prNav [data-ob-open="biz"]',obras:'.prNav [data-ob-open="works"]',viviendas:'.prNav [data-register="home"]',ite:'#prStats',locales:'.prNav [data-local]',visita:'#vFirst',reforma:'#vDesign',decorar:'#obTry',compra:'#vDecision',bancos:'#vDecision',ayudas:'#vDecision',planos:'[data-library]:not([data-library="studio"])',foto:'[data-scan]'};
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

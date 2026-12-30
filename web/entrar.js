(()=>{
// Extensión del estudio privado. Este adaptador se firma junto con el visor en la CSP.
const hbAttach=`
let hbTour=null,hbTourModule=null,hbStarting=false,hbFailed=false,hbRoom;
function hbVisit(){
 if(active!=='tour'){
  hbTour?.close();hbTour=null;hbFailed=false;hbRoom=undefined;return false
 }
 if(hbFailed)return false;
 if(!hbTourModule){
  if(!hbStarting){
   hbStarting=true;
   import('/recorrido.mjs').then(mod=>{hbTourModule=mod}).catch(()=>{hbFailed=true}).finally(()=>{hbStarting=false;later()})
  }
  return true
 }
 try{
  if(!hbTour?.active||hbTour.rooms!==roomSet){
   hbTour?.close();
   hbTour=hbTourModule.mountTour({project,roomSet,edges,outlineM,posts,extrasM,library,loadGeo,bodyHeight},hbRoom)
  }else if(hbRoom!==undefined)hbTour.jump(hbRoom);
  hbRoom=undefined;return true
 }catch{
  hbTour?.close();hbTour=null;hbFailed=true;return false
 }
}
function hbValid(p){
 try{
  const geom=window.hbGeo.compute(p.trazado);
  if(!p.trazado.closed||!geom.box||Math.abs(geom.box.w-p.w)>.001||Math.abs(geom.box.d-p.d)>.001)return false;
  const walk=(n,ref)=>n&&n.id===ref.id&&(ref.axis?n.axis===ref.axis&&walk(n.left,ref.left)&&walk(n.right,ref.right):!n.axis);
  return !!walk(p.tree,p.trazado.tree)
 }catch{return false}
}
function hbRecalc(){
 const geom=window.hbGeo.compute(project.trazado),nodes=new Map(),dx=geom.box.x,dy=geom.box.y;
 const local=([a,b])=>[a-dx,b-dy];
 function scan(n){if(n.axis){scan(n.left);scan(n.right)}else nodes.set(n.id,n)}
 scan(project.tree);
 calculateShape();extrasM=[];
 for(const raw of geom.rooms){
  const poly=raw.poly.map(local),bounds=window.hbGeo.bounds(poly);
  let usable=[[poly]],half=project.th/2;
  for(const [a,b] of ringEdges(poly)){
   const l=Math.hypot(a[0]-b[0],a[1]-b[1]);if(l<.0001)continue;
   const u=half*(b[0]-a[0])/l,v=half*(b[1]-a[1])/l;
   const t=([x,y],s,h)=>[x+u*s-v*h,y+v*s+u*h];
   usable=polygonClipping.difference(usable,[[t(a,-1,1),t(a,-1,-1),t(b,1,-1),t(b,1,1)]])
  }
  for(const post of posts)if(usable.length)usable=polygonClipping.difference(usable,rectP(post.x-post.w/2,post.y-post.d/2,post.w,post.d));
  roomSet.push({...bounds,path:[],width:bounds.w-project.th,depth:bounds.d-project.th,area:mpArea(usable),node:nodes.get(raw.n.id),mark:local(raw.at),flat:[[poly]],customPoly:poly})
 }
 for(const wall of geom.walls){
  const A=getRoom(wall.r.n.id),B=wall.s?getRoom(wall.s.n.id):null;
  const holes=wall.holes.slice().sort((a,b)=>a.a-b.a);
  const pos=(u,v=0)=>[wall.a[0]-dx+wall.u*u-wall.v*v,wall.a[1]-dy+wall.v*u+wall.u*v];
  const inv=(x,y)=>[(x+dx-wall.a[0])*wall.u+(y+dy-wall.a[1])*wall.v,(y+dy-wall.a[1])*wall.u-(x+dx-wall.a[0])*wall.v];
  const angle=Math.atan2(wall.v,wall.u);
  let a=0;
  if(!holes.length)holes.push({kind:'solid',a:0,b:0,width:0});
  holes.forEach((o,j)=>{
   const b=j===holes.length-1?wall.len:(o.b+holes[j+1].a)/2;
   edges.push({key:'wallhb'+edges.length,A,B,side:wall.side||'oblicua',a,b,L:b-a,pos:.5,max:b-a,margin:0,start:o.a,end:o.b,size:o.width,it:o.kind,axis:'h',c:0,height:Math.min(project.h,o.kind==='window'?1.35:2.08),sill:o.kind==='window'?.85:0,vent:50,hb:{pos,inv,angle}});
   a=b
  })
 }
 for(const f of project.items)fitItem(f)
}

function hbLook(r){
 const poly=r.customPoly,lines=ringEdges(poly);
 let best=-1,at=r.mark;
 const clear=(x,y)=>insideRing(x,y,poly)&&clearPost(x,y,.16);
 if(!clear(...at)){
  for(let i=1;i<15;i++)for(let j=1;j<15;j++){
   const x=r.x+r.w*i/15,y=r.y+r.d*j/15;
   if(!clear(x,y))continue;
   const d=Math.min(...lines.map(e=>dSeg(x,y,e)));
   if(d>best){best=d;at=[x,y]}
  }
 }
 [eye.x,eye.y]=at;
 let aim=null,score=0;
 for(const e of edges){
  if(e.A!==r&&e.B!==r)continue;
  const [u,v]=e.hb.pos(e.it==='solid'?(e.a+e.b)/2:(e.start+e.end)/2);
  const x=u-eye.x,y=v-eye.y;
  let d=Math.hypot(x,y);
  if(d<.2)continue;
  for(let j=1;j<12;j++)if(!clear(eye.x+x*j/12,eye.y+y*j/12)){d*=j/12;break}
  const weight=d*(e.it==='window'?1.5:e.it==='door'?1.35:1);
  if(weight>score){score=weight;aim=Math.atan2(y,x)}
 }
 eye.yaw=aim??0
}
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
 const changes=new Map([
  ["if(UI('Studio').hidden||!block)return;let w=canvas.clientWidth", "if(UI('Studio').hidden||!block||hbVisit())return;let w=canvas.clientWidth"],
  ["function locateEye(r){","function locateEye(r){hbRoom=r?.node.id||'';"],
  ["if(!project)return;\n function walk(n,x,y,w,d,path=[]){","if(!project)return;if(project.trazado)return hbRecalc();\n function walk(n,x,y,w,d,path=[]){"],
  ["if(!walk(p.tree,0,p.w,p.d)","if((p.trazado&&!hbValid(p))||!walk(p.tree,0,p.w,p.d)"],
  ["if(!['x','y'].includes(n.axis)||!finite(n.t,.01,.99))return false;","if(p.trazado)return walk(n.left,depth+1,1,1)&&walk(n.right,depth+1,1,1);if(!['x','y'].includes(n.axis)||!finite(n.t,.01,.99))return false;"],
  ["box(vert?e.c+sh:mid,vert?mid:e.c+sh,z,vert?t:to-from,vert?to-from:t,h,c)","if(e.hb){let u=e.hb.pos(mid,sh);rotateAt(...u,e.hb.angle,()=>box(0,0,z,to-from,t,h,c));return}box(vert?e.c+sh:mid,vert?mid:e.c+sh,z,vert?t:to-from,vert?to-from:t,h,c)"],
  ["rotateAt(x,y,(vert?pi/2:0)+(vert?-.95:.95),","if(e.hb)[x,y]=e.hb.pos(e.start);rotateAt(x,y,(e.hb?e.hb.angle:vert?pi/2:0)+(vert?-.95:.95),"],
  ["function roomExtras(r,H){","function roomExtras(r,H){if(project.trazado)return;"],
  ["pos=(u,v=0)=>vert?[e.c+v,u]:[u,e.c+v]","pos=e.hb?e.hb.pos:(u,v=0)=>vert?[e.c+v,u]:[u,e.c+v]"],
  ["let sel=focus===r.node.id;c.fillStyle=sel?", "if(r.customPoly){c.save();c.beginPath();r.customPoly.forEach(([a,b],i)=>i?c.lineTo(...pt(a,b)):c.moveTo(...pt(a,b)));c.closePath();c.clip()}let sel=focus===r.node.id;c.fillStyle=sel?"],
  ["c.fillStyle='#fffef87d';c.fillRect(...pt(r.x,r.y),r.w*S,r.d*S);","c.fillStyle='#fffef87d';c.fillRect(...pt(r.x,r.y),r.w*S,r.d*S);if(r.customPoly)c.restore();"],
  ["edge=edges.find(e=>e.axis==='h'?", "edge=edges.find(e=>e.hb?dSeg(a,b,[e.hb.pos(e.a),e.hb.pos(e.b)])<tol:e.axis==='h'?"],
  ["roomSet.find(r=>a>=r.x&&a<=r.x+r.w&&b>=r.y&&b<=r.y+r.d)","roomSet.find(r=>r.customPoly?insideRing(a,b,r.customPoly):a>=r.x&&a<=r.x+r.w&&b>=r.y&&b<=r.y+r.d)"],
  ["let [u,v]=e.axis==='h'?[x,y]:[y,x];","let [u,v]=e.hb?e.hb.inv(x,y):e.axis==='h'?[x,y]:[y,x];"],
  ["if(!clearPost(eye.x,eye.y,.16))","if(r.customPoly)return hbLook(r);if(!clearPost(eye.x,eye.y,.16))"],
  ["let target=door?(door.axis","let target=door?.hb?door.hb.pos((door.start+door.end)/2):door?(door.axis"],
  ["let path=(u,v)=>{c.beginPath();if(e.axis==='h')","let path=(u,v)=>{c.beginPath();if(e.hb){c.moveTo(...e.hb.pos(u));c.lineTo(...e.hb.pos(v))}else if(e.axis==='h')"],
  ["roomSet.find(a=>eye.x>=a.x", "roomSet.find(a=>a.customPoly?insideRing(eye.x,eye.y,a.customPoly):eye.x>=a.x"],
  ["if(['live','day','bed','study'].includes(r.node.kind)){", "if(!r.customPoly&&['live','day','bed','study'].includes(r.node.kind)){"],
  ["function itemInside(f,r,x=f.x,y=f.y){", "function itemInside(f,r,x=f.x,y=f.y){if(r.customPoly){const [W,D]=boxSize(f),m=project.th/2;for(let i of [-1,1])for(let j of [-1,1])if(!insideRing(r.x+x+i*(W/2+m),r.y+y+j*(D/2+m),r.customPoly))return false}"],
  ["if(e.axis==='h')areas.push([e.start-r.x-hw", "if(e.hb){let [x,y]=e.hb.pos(e.start),[u,v]=e.hb.pos(e.end);areas.push([Math.min(x,u)-r.x-hw-.32,Math.max(x,u)-r.x+hw+.32,Math.min(y,v)-r.y-hd-.32,Math.max(y,v)-r.y+hd+.32])}else if(e.axis==='h')areas.push([e.start-r.x-hw"],
  ["function review(full=true){", "function review(full=true){if(project?.trazado)return [{ok:null,key:'',name:'Plano de geometría libre',msg:'Verifica con un técnico los pasos, huecos, superficies e iluminación.',ref:'Boceto sin comprobación normativa'}];"],
  ["function edgeLabel(e){", "function edgeLabel(e){if(e.hb)return (e.B?'Tabique':'Fachada')+' · '+({door:'Puerta',entry:'Acceso',window:'Ventana',solid:'Pared'})[e.it];"],
  ["if(e){\n  let options=e.B?", "if(e?.hb)return pad(back+'<h2>Geometría libre</h2><button class=\"vwide vhot\" data-hb-sketch>Editar en Dibujar plano</button>');if(e){\n  let options=e.B?"],
  ["function buttons(a){","function buttons(a){if(project?.trazado&&['shape','splitX','splitY','merge'].includes(a))return hbSketch();"],
  ["function addSplit(axis){","function addSplit(axis){if(project.trazado)return hbSketch();"],
  ["function changeField(k,s){","function changeField(k,s){if(project.trazado&&['w','h','d','th'].includes(k)){right();return hbSketch()}"],
  ["let plan={...before,source:'lectura'","let plan={...before,trazado:undefined,source:'lectura'"],
 ]);
 const matcher=new RegExp([...changes.keys()].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
 html=html.replace(matcher,key=>changes.get(key));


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
   if(atlas)window.hbGeo=await import('/trazo.mjs');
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

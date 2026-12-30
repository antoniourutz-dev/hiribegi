import {readStroke,uses} from './interior.mjs';
import {gallery} from './galeria.mjs';
import {projects} from './nube.mjs';
import {infer} from './pulso.mjs';
import {adjustWall,splitLine,names,colors,round,clamp,blank,rectangle,sample,dist,segments,near,nearest,line,point,inside,compute,check,divide,resize,studioProject} from './trazo.mjs';
import {makeView} from './maqueta.mjs';
const paths={
 cloud:'M5 18a4 4 0 0 1-1-8 7 7 0 0 1 13-2 5 5 0 0 1 1 10z',
 ink:'M3 19C0 13 14 2 15 4c3 3-13 12-9 15 2 2 7-8 9-6s-4 7 6 3',
 select:'M5 3l14 10-7 1-3 7z',draw:'M3 19V5h11l7 7v7z M3 9h4V5m10 14v-4h4',
 wall:'M3 4v16M21 4v16M3 10h18v4H3m6-4v4m6-4v4',
 door:'M2 19h4V5a14 14 0 0 1 14 14h2M6 19h4m4 0h2',
 window:'M3 4h18v16H3zM12 4v16M3 13h18',post:'M4 4h16v16H4zM4 12l8-8M4 19 19 4m-7 16 8-8',
 pan:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4',
 undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6m5-6H10q-7 0-7 8',
 fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M9 12h6M12 9v6',
 file:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',open:'M3 18V5h7l3 3h8v3M3 19l3-8h16l-3 8z',
 cube:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16'
};
const tools={select:'Editar',draw:'Contorno',ink:'A mano',wall:'Tabique',door:'Puerta',window:'Ventana',post:'Pilar',pan:'Mover'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const esc=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';');
const fmt=n=>n.toLocaleString('es-ES',{maximumFractionDigits:2}),val=v=>Math.round(v*100)/100;
const button=(key,label,cls='wide')=>`<button data-a="${key}" class="${cls}">${label}</button>`;
const number=(k,l,v,min=.1,max=35,step=.01)=>`<label>${l}<input data-f="${k}" type="number" step="${step}" min="${min}" max="${max}" value="${val(v)}"></label>`;
const path=pts=>pts.length?'M'+pts.map(p=>p.join(',')).join('L'):'';
const pair=(a,b)=>'<div class="row">'+a+b+'</div>';
const rule='<div class="rule"></div>';
const baseKey='hiribegi:trazo:1';
export function mount(host,ctx=null){
 const root=host.attachShadow({mode:'open'}),$=id=>root.getElementById(id);
 const key=ctx?baseKey+':'+ctx.key:baseKey;
 const card=(k,title,cls='')=>`<button title="${title}" aria-label="${title}" data-a="${k}" class="${cls}">${icon(k)}</button>`;
 const model=(cls='')=>button('scene',icon('cube')+'Ver 3D',cls);
 root.innerHTML=`<link rel="stylesheet" href="/plano.css"><div class="layout" id="layout">
 <header><a class="logo" href="/" title="Inicio"><img src="/simbolo.svg" alt=""><span>HiriBegi</span></a><h1>Dibujar plano</h1><span id="save"></span>
 <button data-a="cloud" aria-label="Mis proyectos en Supabase">${icon('cloud')}<span id="cloudName">Proyectos</span></button>
 <button data-a="load"  class="file" aria-label="Abrir boceto" title="Abrir boceto">${icon('open')}<span>Abrir</span></button>
 <button data-a="export" class="file" aria-label="Descargar boceto" title="Descargar boceto">${icon('file')}<span>Descargar</span></button>
 ${button('new','＋ Nuevo','new')}${ctx?button('back','Volver',''):''}</header>
 <main><nav aria-label="Herramientas">${Object.entries(tools).map(([k,n])=>button(k,icon(k)+n,'')).join('')}</nav>
 <div class="work"><div class="top"><div class="switch">${button('plan','Plano 2D','active')}${model()}</div>
 <div class="toolbar">${card('undo','Deshacer','undo')+card('redo','Rehacer','undo')+button('low','Altura real','viewonly')+card('minus','Alejar')+card('plus','Acercar')+card('fit','Centrar')}</div></div>
 <div class="board" id="board"><svg id="art" role="application" aria-label="Lienzo de dibujo con cuadrícula en metros" xmlns="http://www.w3.org/2000/svg"></svg><div id="model" hidden></div><output id="measure" hidden></output><div id="tip" aria-live="polite" role="status"></div></div>
 <div class="foot"><strong id="total"></strong><span id="count"></span><label><span>Cuadrícula</span><select id="snap" aria-label="Ajuste de cuadrícula"><option value=".05">5 cm</option><option value=".1" selected>10 cm</option><option value=".25">25 cm</option><option value=".5">50 cm</option></select></label></div></div>
 <aside id="side"><div class="state"><strong id="title"></strong><span id="example" class="example">Ejemplo</span></div>
 <div id="mini"><canvas id="canvas" aria-label="Maqueta 3D interactiva"></canvas><div class="eyebrow">3D en vivo</div>${button('scene','Ampliar ↗','')}</div>
 <div id="intelligence"></div><div id="apply"></div><div id="info"></div><div id="rooms"></div>
 <div class="rule"></div>
 <div id="extras">${button('sample','Probar el ejemplo en L')}</div>
 <p class="local">Boceto orientativo entre ejes. Guardado local en este navegador. Usa Proyectos para continuar en otro dispositivo. <a href="/licencias.txt" target="_blank" rel="noopener">Licencias</a></p></aside>
 </main></div><dialog id="cloudPanel"></dialog><dialog id="modal"></dialog><input id="file" type="file" accept=".json,application/json" hidden>`;
 const art=$('art'),modal=$('modal');
 // Con una galería abierta de inicio, el editor queda detrás del diálogo.
 // Esperar al regreso al plano para crear su segundo contexto gráfico.
 let view=null;
 const editor=()=>view??=makeView($('canvas'));
 let p,g,tool='select',axis='x',sel=null,scene=false,past=[],future=[],zoom=1,offset=[0,0],drag=null,ghost=null,temp=null,toast,example=false,low=true,destroyed=false;
 const load=k=>{try{const data=localStorage.getItem(k);if(data){const obj=JSON.parse(data);compute(obj);return obj}}catch{}};
 p=load(key);if(!p){p=ctx?blank():sample();example=!ctx}
 g=compute(p);tool=p.closed?'select':'draw';
 const shared=ctx&&load(baseKey)?.closed;
 let gesture='auto',lastStroke=null,strokeInfo='',predicted=new Map(),drawing=[];
 function guess(){
  const o=uses(p);
  predicted=new Map(compute(o.p).rooms.map(r=>[r.n.id,r.n]));
  return o
 }
 function finishStroke(){
  const pts=drawing;drawing=[];
  const result=readStroke(p,pts,gesture,unit(),lastStroke);
  commit(result.p,()=>{
   tool='inside';lastStroke=result.last;strokeInfo=result.summary;gesture='auto'
  });
  $('side').scrollTop=0
 }
 const interiorPanel=()=>{
  const o=guess();
  const mode=(key,label)=>button('mode:'+key,label,gesture===key?'active':'');
  return `<div class="iTools"><h2>Interior a mano alzada</h2>
  <div class="inkModes">${mode('auto','Auto')+mode('wall','Tabique')+mode('door','Puerta')+mode('window','Ventana')}</div>
  <div class="legend"><span><svg viewBox="0 0 42 23"><path d="M2 19L39 4"/></svg>Línea</span>
  <span><svg viewBox="0 0 42 23"><path d="M2 20H39M10 20V3Q27 3 27 20"/></svg>Arco</span>
  <span><svg viewBox="0 0 42 23"><path d="M2 14H40M10 9H31"/></svg>Raya</span></div>
  <p>Traza un tabique, un arco de puerta o una raya corta sobre la fachada para una ventana. Si dudas, elige el tipo antes del trazo.</p>
  ${strokeInfo?'<div class="recognition">'+esc(strokeInfo)+'</div>':''}
  <h3>Usos sugeridos</h3><p>Según tamaño, accesos y ventanas. Corrige cada uso en la lista antes de generar propuestas.</p>
  ${o.suggested.length?button('adopt','Aceptar usos sugeridos','wide light'):''}
  ${button('select','Terminar dibujo','wide')}</div>`
 };
 let ink=[],proposal=null,smooth=5,preview=0,liveDirty=false,liveAt=0,latest=null,angle=90;
 const cloud=projects({root,read:()=>p,openProject:(n,accept)=>replace(n,false,accept),title:'Mi vivienda',alert:warn,standalone:!ctx});
 function stopLive(){
  clearTimeout(preview);preview=0;latest=null;
  if(liveDirty){editor().build(p,g);liveDirty=false}
  $('mini').hidden=!p.closed
 }
 function live(fn){
  latest=fn;if(preview)return;
  preview=setTimeout(()=>{
   preview=0;liveAt=performance.now();
   try{
    const next=latest(),info=compute(next);
    if(!next.closed)return;
    $('mini').hidden=false;editor().build(next,info,[]);liveDirty=true
   }catch{if(liveDirty)stopLive()}
  },Math.max(0,55-(performance.now()-liveAt)))
 }
 function clearInk(){
  ink=[];proposal=null;stopLive()
 }
 function interpret(){
  try{
   proposal=infer(ink,smooth,unit());const b=compute(proposal);
   $('mini').hidden=false;editor().build(proposal,b);liveDirty=true;
   $('proposal').textContent=proposal.ring.length+' esquinas · '+fmt(b.area)+' m² aprox.';
   $('acceptInk').disabled=false
  }catch(e){proposal=null;$('proposal').textContent=e.message;$('acceptInk').disabled=true;stopLive()}
  paint()
 }
 function wallAt(start,end,move){
  const n=structuredClone(p),calc=compute(n),mid=start.map((v,i)=>(v+end[i])/2);
  const r=calc.rooms.find(r=>inside(r.poly,mid))||calc.rooms.find(r=>inside(r.poly,start))||calc.rooms.find(r=>inside(r.poly,end));
  check(r,'Marca un punto dentro de la estancia que quieres dividir.');
  const a=start.map(snap),b=end.map(snap);
  if(move&&dist(a,b)>.1){
   if(Math.abs(b[0]-a[0])<.0001||Math.abs(b[1]-a[1])<.0001){
    const v=b[0]===a[0];divide(n,r,v,a[v?0:1])
   }else splitLine(n,r,a,b)
  }else if(axis==='a'&&angle%90===0){
   divide(n,r,angle===90,a[angle===90?0:1])
  }else if(axis==='a'){
   const t=angle*Math.PI/180;splitLine(n,r,a,[a[0]+Math.cos(t),a[1]+Math.sin(t)])
  }else divide(n,r,axis==='x',a[axis==='x'?0:1]);
  return {n,id:r.n.id}
 }
 function moveCorner(newRing){
  const n=structuredClone(p);n.ring=newRing;
  const before=segments(p.ring),after=segments(newRing);
  for(const [j,h] of p.holes.entries()){
   if(h.kind==='door')continue;
   const i=before.findIndex(([a,b])=>near(line(a,b),h.p).dist<.001);
   if(i<0)continue;
   const src=line(...before[i]),dst=line(...after[i]);
   n.holes[j].p=point(dst,near(src,h.p).t/src.len*dst.len)
  }
  return n
 }
 function newHole(raw,precision){
  const hit=nearest(g.walls,raw);
  check(hit&&hit.dist<Math.max(.24,precision*1.6),'Toca directamente sobre una pared.');
  const n=structuredClone(p),{e,t}=hit,win=tool==='window';
  check(!win||!e.s,'Las ventanas se colocan en la fachada.');
  const kind=win?'window':e.s?'door':'entry',margin=p.th/2+.03;
  const width=Math.min(win?1.4:e.s?.82:.95,Math.floor((e.len-2*margin)*100)/100);
  check(width>=.4,'Este tramo es demasiado corto.');
  const k=margin+width/2;
  n.holes.push({kind,width,p:point(e,clamp(snap(t),k,e.len-k))});return n
 }
 function moveOpening(i,raw){
  const n=structuredClone(p),o=n.holes[i],e=nearest(g.walls,o.p).e,k=p.th/2+.026+o.width/2;
  o.p=point(e,clamp(snap(near(e,raw).t),k,e.len-k));return n
 }
 function rotatePartition(n,c,info,deg){
  const parts=info.walls.filter(e=>e.split===c).sort((a,b)=>b.len-a.len);
  check(parts.length,'Elige un tramo de pared.');
  const a=point(parts[0],parts[0].len/2),rad=deg*Math.PI/180;
  const dir=c.edge.u*Math.cos(rad)+c.edge.v*Math.sin(rad)>=0?1:-1;
  adjustWall(n,c.n,info,a,[a[0]+dir*Math.cos(rad),a[1]+dir*Math.sin(rad)])
 }
 function degrees(e){return val((Math.atan2(e.v,e.u)*180/Math.PI+180)%180)}


 const selectedRoom=()=>sel?.type==='room'?g.rooms.find(r=>r.n.id===sel.id):null;
 const unit=()=>+ $('snap').value;
 const snap=n=>round(Math.round(n/unit())*unit());
 function save(){
  cloud.change();
  try{localStorage.setItem(key,JSON.stringify(p));$('save').textContent='Guardado en este navegador'}
  catch{$('save').textContent='Sin guardar';warn('No hay almacenamiento disponible. Descarga una copia para conservarla.')}
 }
 function warn(msg){clearTimeout(toast);$('tip').textContent=msg;$('tip').classList.add('warn');toast=setTimeout(hint,4300)}
 function hint(){
  $('measure').hidden=true;
  clearTimeout(toast);$('tip').classList.remove('warn');
  $('tip').textContent=scene?'Arrastra para girar y usa + o − para acercarte.':({
   select:example?'Ejemplo editable. Pulsa «Nuevo» para dibujar tu casa.':'Selecciona una estancia, un tabique o una esquina.',
   inside:gesture==='auto'?'Línea para tabique · Arco para puerta · Raya en fachada para ventana':({wall:'Traza una línea por la estancia.',door:'Marca el ancho de la puerta sobre la pared.',window:'Marca la ventana sobre la fachada.'})[gesture],
   ink:proposal?'Revisa el contorno verde antes de aplicarlo.':'Dibuja el perímetro de una sola vez. Termina cerca del inicio.',
   draw:p.closed?'Arrastra una esquina o toca un lado para añadir otro punto.':p.ring.length?'Marca otra esquina o toca la primera para cerrar.':'Toca la cuadrícula para empezar el perímetro.',
   wall:'Arrastra en cualquier dirección o toca para usar el ángulo elegido.',
   door:'Toca una pared para abrir una puerta.',window:'Toca una fachada para colocar la ventana.',
   post:'Toca el interior para colocar un pilar.',pan:'Arrastra el plano para desplazarlo.'
  })[tool]
 }
 function historyPut(){
  past.push({p,example});if(past.length>70)past.shift();future=[]
 }
 function commit(next,after,reset=false){
  const calc=compute(next);clearInk();historyPut();lastStroke=null;strokeInfo="";p=next;g=calc;example=false;
  sel=null;ghost=null;temp=null;if(reset){zoom=1;offset=[0,0];tool=p.closed?'select':'draw';scene=false;editor().reset()}
  after?.();refresh();save()
 }
 function undo(redo=false){
  const a=redo?future:past;if(!a.length)return;clearInk();lastStroke=null;strokeInfo="";
  (redo?past:future).push({p,example});({p,example}=a.pop());g=compute(p);sel=ghost=temp=null;tool=p.closed?(tool==='inside'?'inside':'select'):'draw';if(!p.closed)scene=false;
  zoom=1;offset=[0,0];refresh();save()
 }
 function safe(fn){try{fn()}catch(err){temp=null;ghost=null;stopLive();paint();panel();warn(err.message||'Revisa el dibujo e inténtalo de nuevo.')}}
 function home(){
  const W=$('board').clientWidth||660,H=$('board').clientHeight||480;
  let b=g.box;
  let extent=p.closed&&tool!=='ink'?b:{x:-1,y:-1,w:14,d:10};
  if(!p.closed&&b&&tool!=='ink'){const x=Math.min(-1,b.x-1),y=Math.min(-1,b.y-1);extent={x,y,w:Math.max(13,b.x+b.w+1)-x,d:Math.max(9,b.y+b.d+1)-y}}
  const inset=matchMedia('(max-width:860px)').matches&&p.closed&&tool!=='ink'?Math.min(138,W*.2,Math.max(0,H-255)):0;
  const scale=Math.max(.5,Math.min((W-70)/extent.w,Math.max(70,H-111-inset)/extent.d))*zoom;
  const w=W/scale,h=H/scale;
  return {x:extent.x+(extent.w-w)/2+offset[0],y:extent.y+(extent.d-h)/2+offset[1]+(13-inset/2)/scale,w,h,s:scale}
 }
 let camera;
 function paint(){
  if(destroyed||scene)return;const {x,y,w,h,s}=camera=home(),px=1/s;
  $('measure').hidden=!ghost;
  if(ghost)$('measure').textContent='X '+fmt(ghost[0])+' m  ·  Y '+fmt(ghost[1])+' m';
  art.setAttribute('viewBox',[x,y,w,h].join(' '));art.dataset.mode=tool;
  const step=Math.max(unit(),s<13?.5:s<32?.25:0);
  let html=`<defs><pattern id="grid" patternUnits="userSpaceOnUse" width="${step}" height="${step}"><path d="M${step} 0H0V${step}" stroke="#dbe4dd" stroke-width="${.72*px}" fill="none"/></pattern>
  <pattern id="big" patternUnits="userSpaceOnUse" width="1" height="1"><path d="M1 0H0V1" stroke="#bccdc4" stroke-width="${1.15*px}" fill="none"/></pattern></defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#grid)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#big)"/>`;
  const text=(x,y,n,size=12,color='#204339',weight=570,rotate=0)=>`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-weight="${weight}" font-size="${size*px}" fill="${color}" transform="rotate(${rotate} ${x} ${y})">${esc(n)}</text>`;
  const stroke=(a,b,color,width,extra='')=>`<path d="M${a}L${b}" stroke="${color}" stroke-width="${width}" ${extra} fill="none"/>`;
  const dot=(a,r,fill,col)=>`<circle cx="${a[0]}" cy="${a[1]}" r="${r*px}" fill="${fill}" stroke="${col}" stroke-width="${2*px}"/>`;
  if(tool==='ink'){
   if(ink.length)html+=`<path d="${path(ink)}" fill="none" stroke="#ab7e4c" stroke-width="${px*2.7}" stroke-linejoin="round"/>`+dot(ink[0],6,'#ffdea2','#8a6333');
   if(proposal){
    const r=proposal.ring;
    html+=`<path d="${path(r)}Z" fill="#77d1ad35" stroke="#087253" stroke-width="${px*3}"/>`;
    for(const a of r)html+=dot(a,4,'white','#087253');
    for(const [a,b] of segments(r))if(dist(a,b)>45*px)html+=text((a[0]+b[0])/2,(a[1]+b[1])/2-13*px,fmt(dist(a,b))+' m')
   }
   art.innerHTML=html;return
  }
  const label=r=>tool==='inside'&&predicted.has(r.n.id)?predicted.get(r.n.id):r.n;
  if(p.closed){
   for(const r of g.rooms)html+=`<path d="${path(r.poly)}Z" fill="${selectedRoom()===r?'#bcebd7':colors[label(r).kind]}" />`;
   for(const e of g.walls){
    const t=Math.max(px*3,p.th+(e.s?0:.05)),chosen=sel?.type==='cut'&&e.split?.n.id===sel.id;
    html+=stroke(e.a,e.b,chosen?'#da8131':'#284740',t,'stroke-linecap="square"')
   }
   for(const e of g.walls)for(const o of e.holes){
    const win=o.kind==='window',selected=sel?.type==='hole'&&sel.id===o.i;
    const t=Math.max(px*3,p.th+(e.s?0:.05)),col=selected?'#c86d1d':win?'#2481a1':'#91663c';
    html+=`<g transform="translate(${point(e,o.a)}) rotate(${Math.atan2(e.v,e.u)*180/Math.PI})"><rect y="${-t*.62}" width="${o.width}" height="${t*1.24}" fill="${win?'#ddf8ff':'#fff9ee'}"/>`;
    if(win){for(const v of [-t*.4,0,t*.4])html+=stroke([0,v],[o.width,v],col,Math.max(px,.018))}
    else{
     const side=inside(p.ring,point(e,o.t).map((v,i)=>v+(i?e.u:-e.v)*.08))?1:-1;
     html+=stroke([0,0],[0,side*o.width],col,Math.max(.038,1.9*px))+`<path d="M${o.width} 0 A${o.width} ${o.width} 0 0 ${side>0?1:0} 0 ${side*o.width}" fill="none" stroke="${col}" stroke-width="${Math.max(.017,px)}"/>`
    }
    html+='</g>';if(selected)html+=dot(o.p,5,col,'white')
   }
   for(const [i,[a,b,t]] of p.posts.entries())html+=`<rect x="${a-t/2}" y="${b-t/2}" width="${t}" height="${t}" fill="${sel?.type==='post'&&sel.id===i?'#dd8338':'#8c6247'}" stroke="#fffcf6" stroke-width="${px}"/>`;
   for(const [i,r] of g.rooms.entries()){
    let [a,b]=r.at,fs=clamp(s*.26,10,14),wide=(label(r).name.length*.56+1)*fs<r.w*s;
    html+=text(a,b-(wide?8*px:0),wide?label(r).name:i+1,fs,'#233e35',680);
    if(wide&&r.d*s>44)html+=text(a,b+10*px,fmt(r.size)+' m²',fs-1,'#53695f',480)
   }
   let {x:a,y:b,w:W,d:D}=g.box,Y=b-21*px,X=a-22*px;
   for(const [l,r,n,v] of [[[a,Y],[a+W,Y],W,false],[[X,b],[X,b+D],D,true]]){
    html+=stroke(l,r,'#768f85',px);for(const [u,z] of [l,r])html+=stroke([u-4*px,z+4*px],[u+4*px,z-4*px],'#768f85',px);
    const m=(l[0]+r[0])/2,q=(l[1]+r[1])/2;
    html+=`<rect x="${m-(v?9:30)*px}" y="${q-(v?30:9)*px}" width="${(v?18:60)*px}" height="${(v?60:18)*px}" fill="#f9faf7"/>`+text(m,q,fmt(n)+' m',12,'#32594f',600,v?-90:0)
   }
  }else if(p.ring.length){
   html+=`<path d="${path(p.ring)}" fill="#ace7cd55" stroke="#0a6954" stroke-width="${3*px}"/>`;
   for(const [a,b] of segments(p.ring).slice(0,-1))html+=text((a[0]+b[0])/2,(a[1]+b[1])/2-12*px,fmt(dist(a,b))+' m')
  }
  if(tool==='inside'&&drawing.length)html+=stroke(drawing[0],drawing[0],'#167663',px)+`<path d="${path(drawing)}" stroke="#d87827" stroke-linecap="round" stroke-width="${3.3*px}" fill="none"/>`;
  if(temp)html+=`<path d="${path(temp)}Z" stroke="#0a875e" fill="#65c6a42c" stroke-dasharray="${6*px} ${4*px}" stroke-width="${3*px}"/>`;
  if(tool==='draw'||tool==='select')for(const [i,a] of (temp||p.ring).entries()){
   const active=i===0&&!p.closed||sel?.type==='vertex'&&sel.id===i;
   html+=dot(a,active?6:tool==='draw'?5:3.6,active?'#ffcd81':'#fff','#096552')
  }
  if(ghost){
   if(!p.closed&&p.ring.length){let a=p.ring.at(-1);html+=stroke(a,ghost,'#0c785e',2*px,`stroke-dasharray="${4*px} ${3*px}"`)+text((ghost[0]+a[0])/2,(ghost[1]+a[1])/2-12*px,fmt(dist(ghost,a))+' m')}
   if(tool==='wall'){
    const a=drag?.start.map(snap)||ghost,b=ghost;
    const rad=drag?.move&&dist(a,b)>.1?Math.atan2(b[1]-a[1],b[0]-a[0]):(axis==='a'?angle:axis==='x'?90:0)*Math.PI/180;
    const mid=a.map((v,i)=>(v+b[i])/2),r=g.rooms.find(r=>inside(r.poly,mid));
    if(r){
     const u=Math.cos(rad)*70,v=Math.sin(rad)*70;
     html+=`<clipPath id="local"><path d="${path(r.poly)}Z"/></clipPath>`+stroke([a[0]-u,a[1]-v],[a[0]+u,a[1]+v],'#c86d1d',3*px,'clip-path="url(#local)"');
     $('measure').textContent=fmt(val((rad*180/Math.PI+180)%180))+'° · '+fmt(dist(a,b))+' m de trazo'
    }
   }html+=dot(ghost,4,'#0f755b','white')
  }
  art.innerHTML=html
 }

 const dim=(w,d)=>pair(number('w','Ancho (m)',w,1),number('d','Fondo (m)',d,1));
 function panel(){
  const q=selectedRoom(),s=sel?.type,i=sel?.id;
  let html='';
  if(scene){
   html='<h2>Maqueta de la vivienda</h2><p>El modelo usa las medidas del plano. Vuelve a 2D para cambiar la distribución.</p>'+button('low',low?'Levantar paredes a '+fmt(p.h)+' m':'Bajar paredes')+button('plan','Seguir dibujando','hot wide')
  }else if(tool==='inside'){
   html=interiorPanel()
  }else if(tool==='ink'){
   html=(p.closed?button('inside','Dibujar el interior de este plano','hot wide'):'')+'<h2>Boceto a mano alzada</h2><p>Traza la silueta con el ratón, un lápiz o el dedo. Ajusta la corrección antes de aceptar.</p><label>Suavizado<input type="range" min="0" max="10" value="'+smooth+'" id="smooth"></label><p id="proposal">Las medidas son aproximadas. Comprueba la escala.</p><div class="row"><button id="acceptInk" class="hot" data-a="acceptInk" disabled>Usar contorno</button>'+button('clearInk','Repetir','')+'</div>'+button('leaveInk','Volver al plano')
  }else if(!p.closed){
   html='<h2>Dibuja el perímetro</h2><p>Marca las esquinas en orden. Puedes hacer chaflanes y entrantes.</p>';
   if(p.ring.length)html+=button('close','Cerrar contorno · '+p.ring.length+' puntos','hot wide');
   else html+='<h3>O empieza con un rectángulo</h3>'+dim(10,8)+button('rect','Crear rectángulo','hot wide')
  }else if(tool==='wall'){
   html='<h2>Ángulo del tabique</h2>'+pair(button('vertical','Vertical',axis==='x'?'active':''),button('horizontal','Horizontal',axis==='y'?'active':''))+number('angle','Ángulo libre desde la horizontal (°)',axis==='a'?angle:axis==='x'?90:0,0,180,.01)+'<p>Al arrastrar, el tabique se prolonga hasta las dos paredes de la estancia.</p>'
  }else if(tool==='door'||tool==='window'||tool==='post'){
   html='<h2>'+({door:'Colocar puertas',window:'Colocar ventanas',post:'Colocar pilares'})[tool]+'</h2><p>'+({door:'Elige una fachada para la entrada o un tabique para una puerta interior.',window:'Marca el centro del hueco en la fachada.',post:'Marca el centro del pilar en el plano.'})[tool]+'</p>'
  }else if(q){
   html='<h2>Estancia · '+fmt(q.size)+' m²</h2><label>Uso<select data-f="kind">'+Object.entries(names).map(([k,n])=>`<option value="${k}" ${k===q.n.kind?'selected':''}>${n}</option>`).join('')+'</select></label><label>Nombre<input data-f="name" maxlength="40" value="'+esc(q.n.name)+'"></label>'
  }else if(s==='cut'){
   const t=g.cuts.find(c=>c.n.id===i),v=t.n.axis==='x',l=v?t.w:t.d;
   html='<h2>Editar tabique</h2>'+(t.n.axis==='a'?'':number('position',v?'Desde la izquierda (m)':'Desde arriba (m)',l*t.n.t,.4,l-.4))+number('rotate','Ángulo (°)',degrees(t.edge),0,180,.01)+button('remove','Unir estancias','danger wide')
  }else if(s==='hole'){
   const o=p.holes[i],e=g.walls.find(e=>e.holes.some(f=>f.i===i)),t=near(e,o.p).t;
   html='<h2>'+({entry:'Puerta de entrada',door:'Puerta interior',window:'Ventana'})[o.kind]+'</h2>'+pair(number('width','Ancho (m)',o.width,.4,5),number('center','Centro (m)',t,.2,e.len))+'<p>Centro medido desde el inicio del tramo de '+fmt(e.len)+' m.</p>'+button(o.kind==='window'?'window':'door',o.kind==='window'?'Añadir otra ventana':'Añadir otra puerta','light wide')+button('remove','Quitar hueco','danger wide')
  }else if(s==='post'||s==='vertex'){
   const post=s==='post',a=post?p.posts[i]:p.ring[i];
   html='<h2>'+(post?'Pilar':'Esquina '+(i+1))+'</h2>'+pair(number('x','X (m)',a[0],-100,100),number('y','Y (m)',a[1],-100,100))+(post?number('side','Lado (m)',a[2],.1,1.5):'<p>Arrastra el punto o cambia sus coordenadas en la cuadrícula.</p>')+button('remove',post?'Quitar pilar':'Quitar esquina','danger wide')
  }else html='<h2>Medidas del plano</h2>'+dim(g.box.w,g.box.d)+'<p>Al cambiar las medidas se escala el dibujo. Las puertas y ventanas conservan su ancho.</p>';
  if(p.closed&&!['ink','inside'].includes(tool))html+='<details '+(scene||!sel&&tool==='select'?'open':'')+'><summary>Altura y grosor</summary>'+pair(number('height','Altura (m)',p.h,1.9,5),number('th','Tabique (cm)',p.th*100,6,36,1))+'</details>';
  const interior=tool==='inside'&&!scene;
  $('intelligence').innerHTML=p.closed&&tool!=='ink'?'<div class="designBar">'+(!interior&&!scene?button('inside',icon('ink')+'Interior a mano',''):'')+button('ideas','✦ Reformas 3D','')+'</div>'+(interior?'':button('request','Pide tu reforma por voz o texto','wide orderButton')):'';
  $('info').innerHTML=html;
  $('rooms').innerHTML=p.closed?rule+'<div class="state"><strong>Estancias</strong><small>'+fmt(g.area)+' m²</small></div>'+g.rooms.map((r,j)=>button('room:'+r.n.id,`<i style="background:${colors[r.n.kind]}"></i><span>${j+1}. ${esc(r.n.name)}</span><b>${fmt(r.size)} m²</b>`,'room '+(q===r?'selected':''))).join(''):'';
  $('apply').innerHTML=ctx?((p.closed?button('apply','Aplicar al estudio 3D','hot wide'):'')+(shared?button('personal','Cargar mi boceto de la portada','light wide'):''))
   :p.closed&&!example?button('transfer','Llevar al estudio de vivienda →','hot wide'):'';
  const sketch=tool==='ink'&&!scene;
  $('apply').hidden=interior||sketch||!$('apply').innerHTML;
  $('rooms').hidden=sketch;
  if(interior)$('rooms').innerHTML=g.rooms.map((r,j)=>{
   const n=predicted.get(r.n.id);
   return `<label class="roleChoice"><span>${j+1} · ${fmt(r.size)} m²</span><select data-use="${n.id}">${Object.entries(names).filter(([k])=>k!=='neutral').map(([k,label])=>`<option value="${k}" ${k===n.kind?'selected':''}>${label}</option>`).join('')}</select></label>`
  }).join('');
  $('title').textContent=ctx?ctx.title:example?'Vivienda en L':'Mi vivienda';$('example').hidden=!example;
  $('count').textContent=p.closed?g.rooms.length+(g.rooms.length===1?' estancia':' estancias')+' · '+p.holes.length+(p.holes.length===1?' hueco':' huecos'):p.ring.length+' esquinas';
  $('total').textContent=p.closed?fmt(g.area)+' m²':'Plano nuevo';
  if(sketch){$('title').textContent='Trazo libre';$('example').hidden=true;$('total').textContent='A mano alzada';$('count').textContent=''}
  $('mini').hidden=!p.closed;
  for(const b of root.querySelectorAll('button[data-a]')){
   const k=b.dataset.a;
   if(Object.hasOwn(tools,k)||k==='scene'||k==='plan'){
    const active=k==='scene'?scene:k==='plan'?!scene:tool===k||k==='ink'&&interior;
    b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)
   }
   if(k==='scene'||['wall','door','window','post'].includes(k))b.disabled=!p.closed||sketch;
   if(k==='undo'||k==='redo')b.disabled=!(k==='undo'?past:future).length
  }
  $('layout').classList.toggle('scene',scene);$('model').hidden=!scene;
  root.querySelector('.toolbar [data-a="low"]').textContent=low?'Altura real':'Cortadas';
  const parent=scene?$('model'):$('mini');if($('canvas').parentElement!==parent)parent.append($('canvas'));
 }
 function refresh(build=true){
  panel();hint();paint();if(build)editor().build(p,g);else editor().draw()
 }
 function field(k,v,previewOnly=false){
  if(k==='angle'){axis='a';angle=Number(v);panel();return}
  if(!p.closed)return;
  const n=structuredClone(p),calc=compute(n),i=sel?.id,s=sel?.type,x=Number(v);
  if(['x','y','side'].includes(k)) (s==='post'?n.posts:n.ring)[i][{x:0,y:1,side:2}[k]]=x;
  if(k==='th')n.th=x/100;if(k==='height')n.h=x;
  if(k==='w'||k==='d')resize(n,k==='w'?x:g.box.w,k==='d'?x:g.box.d);
  if(k==='kind'||k==='name'){
   const r=calc.rooms.find(r=>r.n.id===i).n;
   if(k==='kind'){if(r.name===names[r.kind])r.name=names[v];r.kind=v}else r.name=v.trim()||names[r.kind]
  }
  if(k==='width')n.holes[i].width=x;
  if(k==='center')n.holes[i].p=point(nearest(calc.walls,n.holes[i].p).e,x);
  if(k==='position'){
   const c=calc.cuts.find(a=>a.n.id===i),vert=c.n.axis==='x';
   c.n.t=x/(vert?c.w:c.d);
   for(const e of calc.walls)if(e.split===c)for(const o of e.holes)n.holes[o.i].p[vert?0:1]=(vert?c.x:c.y)+x
  }
  if(k==='rotate')rotatePartition(n,calc.cuts.find(c=>c.n.id===i),calc,x);
  const result=s==='vertex'&&(k==='x'||k==='y')?moveCorner(n.ring):n;
  if(previewOnly)return result;
  const old=sel;commit(result,()=>sel=old)
 }
 function remove(){
  if(!sel)return;let n=structuredClone(p),{type,id}=sel;
  if(type==='hole')n.holes.splice(id,1);
  else if(type==='post')n.posts.splice(id,1);
  else if(type==='vertex'){check(n.ring.length>3,'Conserva al menos tres esquinas.');n.ring.splice(id,1)}
  else if(type==='cut'){
   const calc=compute(n),c=calc.cuts.find(t=>t.n.id===id);
   check(!c.n.left.axis&&!c.n.right.axis,'Une primero las subdivisiones de estas dos estancias.');
   const drop=calc.walls.filter(e=>e.split===c).flatMap(e=>e.holes.map(h=>h.i));n.holes=n.holes.filter((_,j)=>!drop.includes(j));
   const left=c.n.left;for(const k of Object.keys(c.n))delete c.n[k];Object.assign(c.n,left)
  }else return;
  commit(n)
 }
 function closeRing(){
  check(p.ring.length>=3,'Marca al menos tres esquinas.');commit({...p,closed:true},()=>tool='select',true)
 }
 function confirmBox(title,body,ok,fn){
  modal.innerHTML='<h2>'+title+'</h2><p>'+body+'</p>'+pair(button('cancel','Cancelar',''),button('yes',ok,'hot'));
  modal.querySelector('[data-a="yes"]').onclick=()=>{modal.close();safe(fn)};modal.showModal()
 }
 function replace(n,demo=false,done=null){
  compute(n);
  const exec=()=>{cloud.detach();commit(n,()=>example=demo,true);past=[];future=[];panel();done?.();$('side').scrollTop=0};
  if(!example&&p.ring.length)confirmBox('¿Cambiar de boceto?','Se sustituirá el borrador de este navegador. Descarga una copia antes de continuar si quieres conservarlo.','Continuar',exec);else exec()
 }
 function changeZoom(n){
  if(scene)editor().scale(n);else{zoom=clamp(zoom*n,.48,5);paint()}
 }
 function activate(k){
  if(k==='ideas'||k==='request'||k==='visit'){
   check(p.closed,'Cierra el contorno primero.');
   stopLive();
   let decorated=false;
   return gallery(root,p,next=>{commit(p.looks?{...next,looks:p.looks}:next,null,true);$('side').scrollTop=0},k==='request',k==='visit',()=>{
    if(!destroyed){if(!view)refresh();else if(decorated)panel()}
   },{
    label:cloud.linked?'Borrador y proyecto de Supabase':'En el borrador de este navegador',
    read:()=>p.looks,
    write(looks){
     const next={...p,looks};
     localStorage.setItem(key,JSON.stringify(next));
     historyPut();p=next;decorated=true;example=false;cloud.change();
     $('save').textContent='Guardado en este navegador';
     return cloud.linked?'Guardado local · Revisa la sincronización en Proyectos':'Guardado en este navegador'
    }
   })
  }
  if(k==='inside'){
   check(p.closed,'Cierra el contorno primero.');clearInk();drawing=[];lastStroke=null;strokeInfo='';gesture='auto';sel=ghost=null;tool='inside';scene=false;refresh(false);$('side').scrollTop=0;return
  }
  if(k.startsWith('mode:')){gesture=k.slice(5);lastStroke=null;panel();hint();return}
  if(k==='adopt'){const o=uses(p);return commit(o.p,()=>tool='select')}
  if(k==='cloud')return cloud.list();
  if(k==='acceptInk'&&proposal){const next=proposal;return replace(next,false,()=>activate('inside'))}
  if(k==='leaveInk')k=p.closed?'select':'draw';
  if(k==='clearInk')k='ink';
  if(k==='plan'&&tool==='ink')k=p.closed?'select':'draw';
  if(Object.hasOwn(tools,k)){clearInk();sel=ghost=null;tool=k;scene=false;refresh(false);$('side').scrollTop=0;return}
  if(k.startsWith('room:')){scene=false;tool='select';sel={type:'room',id:k.slice(5)};refresh(false);$('side').scrollTop=0;return}
  if(k==='low'){low=editor().toggle();panel();return}
  if(k==='back')return exit();
  if(k==='undo'||k==='redo')return undo(k==='redo');
  if(k==='apply'){
   const data=studioProject(p);
   return confirmBox('Aplicar el boceto',esc(ctx.title)+' · '+fmt(g.area)+' m² entre ejes. Se reemplazarán la distribución y los muebles actuales. Podrás deshacerlo en el estudio.<label class="row"><input type="checkbox" id="furn" style="flex:none;width:auto"> Amueblar según el uso de cada estancia</label>','Aplicar en 3D',()=>{
    ctx.apply(data,$('furn').checked);exit()
   })
  }
  if(k==='transfer'){
   check(load(baseKey)?.closed&&JSON.stringify(load(baseKey))===JSON.stringify(p),'Descarga el boceto y ábrelo desde Dibujar plano en la vivienda elegida.');
   return confirmBox('Elegir vivienda','Abre el mapa privado y elige un edificio. En Bloque y plantas selecciona la planta y la puerta. Entra en <b>Dibujar plano</b>, pulsa <b>Cargar mi boceto de la portada</b> y revisa el resultado antes de aplicarlo. El dibujo se conserva en este navegador.','Abrir el mapa',()=>location.assign('/atlas'))
  }
  if(k==='personal'){const n=load(baseKey);check(n?.closed,'Primero guarda un contorno cerrado en Dibujar plano, desde la portada.');return replace(n)}
  if(k==='new')return replace(blank());
  if(k==='sample')return replace(sample(),true);
  if(k==='close')return closeRing();
  if(k==='rect'){
   const value=f=>+root.querySelector('[data-f="'+f+'"]').value;
   return commit(rectangle(value('w'),value('d')),null,true)
  }
  if(k==='remove')return remove();
  if(k==='vertical'||k==='horizontal'){axis=k==='vertical'?'x':'y';panel();return}
  if(k==='scene'||k==='plan'){
   scene=k==='scene';ghost=null;refresh(false);$('side').scrollTop=0;if(scene)editor().rise();return
  }
  if(k==='fit'){zoom=1;offset=[0,0];editor().reset();paint();return}
  if(k==='minus'||k==='plus')return changeZoom(k==='plus'?1.22:1/1.22);
  if(k==='export'){
   const link=document.createElement('a');link.download='HiriBegi-Plano.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);return
  }
  if(k==='load')$('file').click();if(k==='cancel')modal.close()
 }
 root.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)safe(()=>activate(b.dataset.a))});
 root.addEventListener('input',e=>{
  const f=e.target;
  if(f.id==='smooth'){smooth=Number(f.value);if(ink.length)interpret();return}
  if(f.dataset.f&&f.type==='number'&&f.dataset.f!=='angle'&&f.checkValidity()&&f.value&&p.closed)live(()=>field(f.dataset.f,f.value,true))
 });
 root.addEventListener('change',e=>{
  const f=e.target;
  if(f.dataset.use)return safe(()=>{
   const n=structuredClone(p),node=compute(n).rooms.find(r=>r.n.id===f.dataset.use).n;
   if(node.name===names[node.kind])node.name=names[f.value];
   node.kind=f.value;commit(n)
  });
  if(f.dataset.f)safe(()=>{check(f.value.trim()&&f.checkValidity(),'Revisa el valor y los límites del campo.');field(f.dataset.f,f.value)})
 });
 $('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{check(f.size<=120000);const n=JSON.parse(await f.text());compute(n);if(!n.closed)n.tree=blank().tree;replace(n)}catch{warn('Archivo no válido. Elige un boceto JSON descargado desde Dibujar plano.')}
 };
 const where=e=>{const r=art.getBoundingClientRect();return [camera.x+(e.clientX-r.left)/camera.s,camera.y+(e.clientY-r.top)/camera.s]};
 function clickAt(raw,at,action,precision){
  let n=structuredClone(p),calc=compute(n);
  const v=p.ring.findIndex(a=>dist(a,raw)<precision),post=p.posts.findIndex(t=>dist(t,raw)<Math.max(t[2]*.7,precision));
  if(!p.closed&&tool!=='pan'){
   if(p.ring.length>=3&&(v===0||dist(at,p.ring[0])<.001))return closeRing();
   n.ring.push(at);return commit(n,()=>tool='draw')
  }
  if(tool==='pan')return;
  const hit=nearest(calc.walls,raw),room=calc.rooms.find(r=>inside(r.poly,raw));
  const select=(type,id)=>{sel={type,id};tool='select'};
  const pick=(type,id)=>{select(type,id);refresh(false);$('side').scrollTop=0};
  if(tool==='select'||tool==='draw'){
   if(v>=0)return pick('vertex',v);
   if(post>=0)return pick('post',post);
   if(hit&&hit.dist<precision){
    let o=hit.e.holes.find(o=>hit.t>=o.a-.04&&hit.t<=o.b+.04);
    if(o)return pick('hole',o.i);
    if(hit.e.split)return pick('cut',hit.e.split.n.id);
    if(tool==='draw'&&!hit.e.s){
     const idx=segments(n.ring).findIndex(([a,b])=>near(line(a,b),point(hit.e,hit.t)).dist<.001);
     if(idx>=0){n.ring.splice(idx+1,0,point(hit.e,hit.t));return commit(n,()=>{sel={type:'vertex',id:idx+1};tool='draw'})}
    }
   }
   sel=room?{type:'room',id:room.n.id}:null;refresh(false);$('side').scrollTop=0;return
  }
  if(tool==='wall'){
   const {n,id}=wallAt(action.start,raw,action.move);
   return commit(n,()=>select('cut',id))
  }
  if(tool==='post'){n.posts.push([...at,.3]);return commit(n,()=>select('post',n.posts.length-1))}
  if(tool==='door'||tool==='window'){
   const next=newHole(raw,precision);
   return commit(next,()=>select('hole',next.holes.length-1))
  }
 }
 art.onpointerdown=e=>{
  if(drag||!camera)return;e.preventDefault();art.setPointerCapture(e.pointerId);
  let a=where(e),radius=(e.pointerType==='touch'?17:10)/camera.s;
  const v=p.closed&&['select','draw'].includes(tool)?p.ring.findIndex(o=>dist(o,a)<radius):-1;
  const hit=p.closed&&tool==='select'?nearest(g.walls,a):null;
  const hole=hit&&hit.dist<radius?hit.e.holes.find(o=>hit.t>=o.a&&hit.t<=o.b)?.i:undefined;
  if(tool==='inside'){drawing=[a];paint()}
  if(tool==='ink'){clearInk();ink=[a];$('acceptInk').disabled=true;$('proposal').textContent='Dibujando…';paint()}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:a,v,hole,radius,origin:offset,move:false,pan:tool==='pan'||e.button===1}
 };
 art.onpointermove=e=>{
  const a=where(e);
  if(drag){
   if(e.pointerId!==drag.id)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.move||=Math.hypot(dx,dy)>6;
   if(drag.pan){offset=[drag.origin[0]-dx/camera.s,drag.origin[1]-dy/camera.s];return paint()}
   if(tool==='inside'){
    if(dist(drawing.at(-1),a)>1/camera.s&&drawing.length<2000){
     drawing.push(a);paint();
     if(drawing.length>2)live(()=>readStroke(p,drawing,gesture,unit(),lastStroke).p)
    }
    return
   }
   if(tool==='ink'){
    if(dist(ink.at(-1),a)>1.3/camera.s&&ink.length<2500){ink.push(a);paint();if(ink.length>=6)live(()=>infer(ink,smooth,unit(),true))}
    return
   }
   if(drag.v>=0&&drag.move){temp=structuredClone(p.ring);temp[drag.v]=a.map(snap);live(()=>moveCorner(temp));return paint()}
   if(drag.hole!==undefined&&drag.move){const i=drag.hole;ghost=a;live(()=>moveOpening(i,a));return paint()}
   if(tool==='wall'&&drag.move){const start=drag.start;live(()=>wallAt(start,a,true).n)}
  }else if(tool==='ink')return;
  if(tool==='door'||tool==='window'){
   const hit=nearest(g.walls,a);
   if(hit.dist<Math.max(.26,13/camera.s))live(()=>newHole(a,13/camera.s));else stopLive()
  }
  if(!p.closed||['wall','door','window','post'].includes(tool)){
   ghost=a.map(snap);
   if(!p.closed&&p.ring.length>=2&&dist(ghost,p.ring[0])>.15)live(()=>({...p,closed:true,ring:[...p.ring,ghost]}));
   paint()
  }
 };
 art.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;ghost=null;
  safe(()=>{
   if(d.pan)return;
   stopLive();
   if(tool==='inside'){drawing.push(where(e));return finishStroke()}
   if(tool==='ink'){ink.push(where(e));interpret();hint();return}
   if(temp){const next=moveCorner(temp);temp=null;return commit(next,()=>sel={type:'vertex',id:d.v})}
   if(d.move&&d.hole!==undefined)return commit(moveOpening(d.hole,where(e)),()=>sel={type:'hole',id:d.hole});
   const a=where(e);clickAt(a,a.map(snap),d,d.radius);
   if(!p.closed&&p.ring.length>=3)live(()=>({...p,closed:true}))
  })
 };
 art.onpointercancel=()=>{drawing=[];drag=ghost=temp=null;stopLive();paint()};art.onpointerleave=()=>{if(!drag){ghost=null;if(!proposal)stopLive();paint()}};

 art.onwheel=e=>{e.preventDefault();changeZoom(e.deltaY>0?.9:1/.9)};
 function keyboard(e){
  if(destroyed||root.querySelector('dialog.gallery[open]'))return;
  if(ctx)e.stopPropagation();
  if(!modal.open&&!$('cloudPanel').open&&e.key==='Enter'&&e.composedPath()[0].tagName==='INPUT'){e.composedPath()[0].blur();return}
  if($('cloudPanel').open||modal.open||/INPUT|SELECT|TEXTAREA/.test(e.composedPath()[0].tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey)}
  if(e.key==='Enter'&&!p.closed&&p.ring.length>=3&&e.composedPath()[0].tagName!=='BUTTON')safe(closeRing);
  if(e.key==='Escape'){e.preventDefault();if(scene)activate('plan');else if(tool!=='select'&&p.closed)activate('select');else if(ctx)exit()}
  if(e.key==='Delete'&&!scene)safe(remove)
 }
 const observer=new ResizeObserver(()=>paint());observer.observe(art);
 function exit(){
  destroyed=true;clearTimeout(preview);cloud.destroy();observer.disconnect();view?.destroy();clearTimeout(toast);window.removeEventListener('keydown',keyboard,true);ctx?.exit()
 }
 const direct=!ctx&&['#reformas','#disenar','#visita'].includes(location.hash);
 window.addEventListener('keydown',keyboard,true);
 if(!direct||!p.closed)refresh();
 $('save').textContent=example?'Ejemplo editable':p.ring.length?'Guardado en este navegador':'Nuevo boceto';
 if(direct){
  if(p.closed)activate(location.hash==='#disenar'?'request':location.hash==='#visita'?'visit':'ideas');else warn('Cierra el contorno para comparar reformas en 3D.')
 }
 return exit
}
if(document.getElementById('dibujar'))mount(document.getElementById('dibujar'));

import {clip,area,bounds,segments,near,line,dist,inside,point} from './trazo.mjs';
export const law='https://www.euskadi.eus/bopv2/datos/2022/09/2203803a.pdf#page=29';
export const rehab='https://www.euskadi.eus/web01-ejeduki/es/contenidos/informacion/aplica_dec_habit_faq2/es_def/index.shtml';
export const pgou='https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&lang=es&locale=es&uid=u486aac1e_16fefc125ff__7f91';
export const dim=n=>n.toLocaleString('es-ES',{maximumFractionDigits:2});
export const count=(g,k)=>g.rooms.filter(r=>r.n.kind===k).length;
export function standard(beds,noOutdoor=false){
 const i=Math.min(4,Math.max(0,beds-1));
 const extra=noOutdoor?8:0;
 return {bed:11.5,bath:3.5,wc:2.5,hall:1.6,live:[14,16,18,20,22][i]+extra,day:[20,22,24,26,28][i]+extra,kitchen:[7,8,9,10,12][i],laundry:2}
}
const rect=(x,y,w,d)=>[[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]];
const measure=parts=>parts.reduce((s,[r,...holes])=>s+area(r)-holes.reduce((v,h)=>v+area(h),0),0);
function surface(p,r){
 const half=p.th/2;
 const cuts=p.posts.map(([x,y,d])=>rect(x-d/2,y-d/2,d,d));
 for(const [a,b] of segments(r.poly)){
  if(dist(a,b)<1e-6)continue;
  const {u,v}=line(a,b),at=(q,k,m)=>[q[0]+half*(u*k-v*m),q[1]+half*(v*k+u*m)];
  cuts.push([[at(a,-1,1),at(a,-1,-1),at(b,1,-1),at(b,1,1)]])
 }
 const net=clip.difference([r.poly],...cuts);
 return {net,size:measure(net)}
}
function fits(net,w,h=w){
 for(const [poly,...holes] of net){
  const b=bounds(poly),dx=b.w-w,dy=b.d-h;
  if(dx<-.00001||dy<-.00001)continue;
  if(!holes.length&&Math.abs(area(poly)-b.w*b.d)<.00001)return true;
  const cuts=[poly,...holes];
  for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
   const x=b.x+i*dx/6,y=b.y+j*dy/6;
   if(!inside(poly,[x+w/2,y+h/2]))continue;
   if(measure(clip.intersection(cuts,rect(x,y,w,h)))>w*h-.0001)return true
  }
 }
 return false
}
function links(g){
 const joints=g.walls.filter(e=>e.s&&e.holes.length);
 const neighbours=r=>joints.filter(e=>e.r===r||e.s===r).map(e=>e.r===r?e.s:e.r);
 const entry=g.walls.find(e=>e.holes.some(h=>h.kind==='entry'))?.r;
 const start=entry||g.rooms.find(r=>r.n.kind==='hall')||g.rooms.find(r=>['live','day'].includes(r.n.kind))||g.rooms[0];
 function reach(limited){
  const queue=[start],seen=new Set(queue);
  for(const r of queue){
   if(limited&&['bed','kitchen','bath','wc','study'].includes(r.n.kind))continue;
   for(const t of neighbours(r))if(!seen.has(t)){seen.add(t);queue.push(t)}
  }
  return seen.size
 }
 return {entry,neighbours,all:reach(false)===g.rooms.length,paths:reach(true)===g.rooms.length}
}
export function review(p,g,quick=false,t={}){
 const beds=count(g,'bed'),min=standard(beds,t.noOutdoor),L=links(g),issues=[],pending=[],sizes=[],checks=[];
 const flag=(ok,name,problem,weight=1)=>{
  checks.push({ok,name,problem,weight});
  if(!ok)issues.push(problem)
 };
 flag(beds>=1,'Dormitorios','Falta un dormitorio independiente. Revisa si procede el régimen de estancia única.',3);
 flag(count(g,'day')>0||count(g,'kitchen')>0&&count(g,'live')>0,'Zona de día','Falta salón o cocina.',3);
 flag(count(g,'bath')>0,'Baño completo','Se necesita al menos un baño completo.',4);
 if(beds>=3)flag(count(g,'bath')+count(g,'wc')>=2,'Segundo aseo','Con tres dormitorios o más se toma como referencia un segundo aseo.',3);
 flag(p.h>=2.5,'Altura','La altura general dibujada es inferior a 2,50 m. Revisa las reducciones admisibles.',2);
 flag(L.all,'Conectividad','Hay zonas sin conexión por puertas.',12);
 flag(L.paths,'Recorrido','El acceso obliga a cruzar un dormitorio, una cocina independiente, un despacho o un baño.',5);
 if(!L.entry)pending.push('No consta la entrada exterior. Marca su posición y paso libre.');
 else flag(['day','live','hall'].includes(L.entry.n.kind),'Entrada','Revisa a qué estancia abre la entrada.',3);
 for(const k of ['entry','door']){
  const hs=p.holes.filter(h=>h.kind===k),w=k==='entry'?.9:.8;
  if(hs.length)flag(hs.every(h=>h.width>=w),'Anchura de huecos','Algún hueco de '+(k==='entry'?'entrada':'puerta interior')+' mide menos de '+dim(w)+' m.',3)
 }
 let total=0;
 for(const [i,r] of g.rooms.entries()){
  const k=r.n.kind,tag=(i+1)+'. '+r.n.name;
  const perimeter=segments(r.poly).reduce((s,[a,b])=>s+dist(a,b),0);
  const approx=r.size-perimeter*p.th/2+p.th*p.th;
  const {net,size}=quick?{size:approx}:surface(p,r);
  total+=size;
  const windows=g.walls.filter(e=>e.r===r&&!e.s).flatMap(e=>e.holes.filter(h=>h.kind==='window'));
  const living=['live','day','kitchen','bed'].includes(k);
  let required=min[k]||0;
  if(k==='bed'&&size<11.5&&size>=10){required=10;pending.push(tag+' debe resolver el almacenaje fuera de los 10 m².')}
  if(k==='bed'&&beds===3&&size>=8.5&&size<10)pending.push(tag+' requiere estudiar la compensación de superficie del anexo I.');
  if(required)flag(size+.0001>=required,'Superficie',tag+' tiene '+dim(size)+' m² útiles estimados. Objetivo de '+dim(required)+' m².',size<required*.8?5:2);
  if(living)flag(windows.length>0,'Ventana',tag+' sin ventana exterior dibujada.',4);
  if(k==='bath'||k==='wc'){
   const near=L.neighbours(r);
   if(k==='bath'&&beds>1)flag(near.some(o=>o.n.kind==='hall'),'Acceso al baño',tag+' precisa acceso desde un distribuidor.',3);
   if(beds===1&&near.some(o=>['live','day'].includes(o.n.kind)))pending.push(tag+' debe comprobar la separación del inodoro respecto a la zona de día.');
   else flag(!near.some(o=>['day','kitchen','live'].includes(o.n.kind)),'Privacidad',tag+' abre a la zona de día. Revisa la separación del inodoro.',2)
  }
  const sq=({bed:2.5,live:3,day:3,kitchen:2.2,hall:1.2,bath:1.2,wc:1.2})[k];
  const b=bounds(r.poly);
  if(sq){
   const check=(w,h=w)=>quick?Math.min(b.w-p.th-w,b.d-p.th-h)>=-.001:fits(net,w,h);
   const fit=check(sq)||k==='kitchen'&&(check(3.1,1.6)||check(1.6,3.1));
   if(k==='kitchen'&&fit&&!check(sq))pending.push(tag+' requiere comprobar si se equipa en un único frente.');
   flag(fit,'Dimensión',tag+' sin encaje detectado de '+dim(sq)+' × '+dim(sq)+' m. Revisa su geometría.',2)
  }
  sizes.push({name:r.n.name,size,required,n:windows.length})
 }
 flag(total>=35,'Vivienda','Superficie útil estimada inferior a 35 m². Comprueba el régimen aplicable.',4);
 if(!count(g,'laundry'))pending.push('Reserva 2 m² para el ciclo de ropa o comprueba el incremento de 1 m² si lo integras en cocina o aseo.');
 pending.push(t.noOutdoor?'Se han sumado 8 m² al objetivo de la zona de estar. Comprueba con un técnico si procede esta compensación.':'Verifica el espacio exterior de 4 m² o la alternativa admisible. Si no dispones de él, prueba a escribir «sin terraza» para ampliar en 8 m² el objetivo de estar.');
 if(!count(g,'hall'))pending.push('Verifica el vestíbulo de 1,60 m² y el giro de 1,20 m en el acceso.');
 pending.push('Mide los pasos libres reales, giros, barridos y alturas acabadas. Los huecos dibujados no descuentan marcos.');
 pending.push('Verifica la superficie acristalada y practicable, la profundidad, el patio, la ventilación y los espacios exteriores.');
 pending.push('Contrasta estructura, bajantes, extracción, accesibilidad, CTE, PGOU y permisos con un técnico.');
 return {issues,checks,pending,sizes,total,penalty:checks.reduce((s,f)=>s+(f.ok?0:f.weight),0),connected:L.all}
}

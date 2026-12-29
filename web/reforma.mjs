import {compute,divide,adjustWall,point,near,names,round,dist,check} from './trazo.mjs';
import {uses} from './interior.mjs';
import {furnish} from './muebles.mjs';

const day=r=>['live','day','kitchen'].includes(r.n.kind);
const dry=r=>['live','day','study','bed','neutral','store'].includes(r.n.kind);
const adjoining=(e,r)=>e.r===r||e.s===r;
export function connect(p){
 const g=compute(p),ids=new Map(g.rooms.map(r=>[r,r]));
 function root(r){while(ids.get(r)!==r)r=ids.get(r);return r}
 function join(e){ids.set(root(e.r),root(e.s))}
 const links=g.walls.filter(e=>e.s);
 for(const e of links)if(e.holes.length)join(e);
 const score=e=>[e.r,e.s].reduce((s,r)=>s+(r.n.kind==='hall'?100:day(r)?30:['bath','wc'].includes(r.n.kind)?-60:0),e.len);
 let added=0;
 for(const e of links.sort((a,b)=>score(b)-score(a))){
  if(root(e.r)===root(e.s))continue;
  const w=Math.min(.86,e.len-p.th-.08);
  if(w<.7)continue;
  for(const t of [.22,.78,.5,.34,.66]){
   const off=p.th/2+w/2+.03;
   const h={p:point(e,Math.max(off,Math.min(e.len-off,t*e.len))),kind:'door',width:round(w)};
   p.holes.push(h);
   try{compute(p)}catch{p.holes.pop();continue}
   join(e);added++;break
  }
 }
 return {added,isolated:new Set(g.rooms.map(root)).size-1}
}
function merge(seed){
 const p=structuredClone(seed),g=compute(p);
 const options=g.walls.filter(e=>e.s&&!(e.split.n.left.axis||e.split.n.right.axis)&&
  (day(e.r)||day(e.s))&&[e.r,e.s].every(r=>dry(r)||day(r)||r.n.kind==='hall'));
 const rank=e=>Number(day(e.r)&&day(e.s))*100+e.len;
 for(const e of options.sort((a,b)=>rank(b)-rank(a))){
  const n=e.split.n;
  const drops=g.walls.filter(w=>w.split===e.split).flatMap(w=>w.holes.map(h=>h.i));
  p.holes=p.holes.filter((_,i)=>!drops.includes(i));
  const k=[e.r,e.s].some(r=>['day','kitchen'].includes(r.n.kind))?'day':'live';
  const id=n.id;for(const key of Object.keys(n))delete n[key];Object.assign(n,{id,kind:k,name:names[k]});
  compute(p);
  return [p,'Zona de día abierta','Une dos estancias al retirar un tabique de '+fmt(e.len)+' m. Comprueba su función estructural.']
 }
}
const fmt=v=>v.toLocaleString('es-ES',{maximumFractionDigits:1});
function split(seed,office=true,other=false){
 const g=compute(seed);
 const targets=g.rooms.filter(r=>dry(r)&&r.size>=12).sort((a,b)=>b.size-a.size);
 for(const r of targets){
  const first=(r.w>=r.d)!==other;
  for(const v of [first,!first])for(const ratio of (office?[.32,.68,.39,.61,.45,.55]:[.42,.58,.5,.37,.63])){
   const pos=round((v?r.x:r.y)+ratio*(v?r.w:r.d));
   const p=structuredClone(seed),f=compute(p).rooms.find(s=>s.n.id===r.n.id);
   divide(p,f,v,pos);
   let h;try{h=compute(p)}catch{continue}
   const [small,big]=h.rooms.filter(o=>o.n===f.n.left||o.n===f.n.right).sort((a,b)=>a.size-b.size);
   if(!big||small.size<(office?4.6:7)||big.size<(day(r)?9:6)||Math.min(small.w,small.d)<1.75)continue;
   const edge=h.walls.find(e=>e.split?.n===f.n);
   if(!edge||edge.len<1.6||p.posts.some(q=>near(edge,q).dist<q[2]*.71+p.th/2))continue;
   const hasWindow=h.walls.some(e=>e.r===small&&e.holes.some(o=>o.kind==='window'));
   if(!office&&!hasWindow&&p.holes.some(o=>o.kind==='window'))continue;
   const kind=office?'study':'bed';
   Object.assign(big.n,{kind:r.n.kind,name:r.n.name});Object.assign(small.n,{kind,name:names[kind]});
   return [p,office?'Espacio de trabajo':'Un dormitorio más','Separa '+fmt(small.size)+' m² con un tabique de '+fmt(edge.len)+' m.'+(!hasWindow?' Revisa la luz natural.':'')]
  }
 }
}
function enlarge(seed){
 const g=compute(seed);
 for(const r of g.rooms.filter(day).sort((a,b)=>b.size-a.size))for(const e of g.walls.filter(e=>e.s&&adjoining(e,r))){
  if(!dry(e.s===r?e.r:e.s))continue;
  for(const shift of [.65,-.65,.4,-.4]){
   const p=structuredClone(seed),h=compute(p),edge=h.walls.find(w=>w.key===e.key);
   const v=edge.split.edge;
   const move=([x,y])=>[x-v.v*shift,y+v.u*shift];
   adjustWall(p,edge.split.n,h,move(v.a),move(v.b));
   try{
    const c=compute(p),diff=c.rooms.find(s=>s.n.id===r.n.id).size-r.size;
    if(diff>.5&&c.rooms.every(a=>a.size>=Math.min(4,g.rooms.find(o=>o.n.id===a.n.id).size)))
     return [p,'Salón ampliado','Desplaza un tabique '+fmt(Math.abs(shift)*100)+' cm y gana '+fmt(diff)+' m² en la zona de día.']
   }catch{}
  }
 }
}
function apartment(seed,two=false){
 const initial=compute(seed);
 if(initial.rooms.length!==1||initial.area<(two?52:26))return;
 const {x,y,w,d}=initial.box;
 for(const v of [w>=d,w<d])for(const fraction of [.36,.64,.42,.58,.32,.68]){
  const p=structuredClone(seed),r=compute(p).rooms[0];
  const cut=(r,v,t)=>divide(p,r,v,round(t));
  const assign=(r,kind)=>Object.assign(r.n,{kind,name:names[kind]});
  try{
   cut(r,v,v?x+w*fraction:y+d*fraction);
   const rooms=compute(p).rooms.sort((a,b)=>a.size-b.size);
   const [service,living]=rooms;
   if(service.size<(two?22:12)||living.size<13)continue;
   assign(living,'day');
   const start=v?service.y:service.x,length=v?service.d:service.w;
   const depth=Math.max(1.7,Math.min(2.4,6/(v?service.w:service.d)));
   const first=start+(two?(length-depth)/2:depth);
   cut(service,!v,first);
   let g=compute(p);
   if(two){
    const lower=g.rooms.find(s=>s.n===service.n.right);
    cut(lower,!v,first+depth);g=compute(p)
   }
   const other=g.rooms.filter(t=>t.n!==living.n).sort((a,b)=>a.size-b.size);
   if(other[0].size<2.8||other[0].size>11||other.slice(1).some(t=>t.size<7||Math.min(t.w,t.d)<2.05))continue;
   if(g.walls.some(e=>e.s&&p.posts.some(t=>near(e,t).dist<t[2]*.71+p.th/2)))continue;
   assign(other[0],'bath');other.slice(1).forEach(t=>assign(t,'bed'));
   return [p,two?'Dos dormitorios':'Un dormitorio','Reserva '+fmt(living.size)+' m² para salón y cocina. Propone un baño de '+fmt(other[0].size)+' m². Verifica los desagües.']
  }catch{continue}
 }
}
function widen(seed){
 const p=structuredClone(seed);let n=0;
 for(const h of p.holes.filter(h=>h.kind==='door'&&h.width<1.28)){
  const w=h.width;
  for(const k of [1.35,1.15,.98]){
   if(k<w+.1)break;
   h.width=k;try{compute(p);n++;break}catch{h.width=w}
  }
 }
 if(n)return [p,'Pasos amplios','Amplía '+n+(n===1?' puerta interior.':' puertas interiores.')]
}
export function variants(plan){
 check(plan.closed,'Cierra el contorno antes de generar alternativas.');
 const seed=uses(plan).p,list=[],seen=new Set();
 const initial=compute(plan);
 const signature=g=>JSON.stringify(g.walls.filter(e=>e.s).map(e=>[...e.a,...e.b,...e.holes.map(h=>h.width)].map(v=>Math.round(v*100))));
 function add(v,style,fallback=false){
  if(!v||list.length>=3)return;
  const [p,title,text]=v;
  const {isolated}=connect(p);
  const g=compute(p),sig=signature(g);
  if(!fallback&&(seen.has(sig)||list.length&&isolated))return;
  seen.add(sig);p.ambiente=style;
  const items=furnish(p,g,style);
  const notes=[];
  const added=g.walls.filter(e=>e.s).flatMap(e=>e.holes).filter(h=>!plan.holes.some(o=>o.kind==='door'&&dist(h.p,o.p)<.025)).length;
  if(added)notes.push(added+(added===1?' puerta sugerida':' puertas sugeridas'));
  if(isolated)notes.push('Hay zonas sin conexión interior');
  if(!p.holes.some(o=>o.kind==='entry'))notes.push('Falta situar la entrada');
  if(g.rooms.some(r=>r.n.kind==='bed'&&!g.walls.some(e=>e.r===r&&e.holes.some(h=>h.kind==='window'))))notes.push('Dormitorio sin ventana dibujada');
  if(!g.rooms.some(r=>['bath','wc'].includes(r.n.kind)))notes.push('Sin baño identificado');
  const beds=initial.rooms.filter(r=>r.n.kind==='bed').length-g.rooms.filter(r=>r.n.kind==='bed').length;
  if(beds>0)notes.push('La propuesta pierde un dormitorio');
  const empty=g.rooms.filter(r=>!items.some(o=>o.room===r.n.id));
  if(empty.length)notes.push('Revisa el espacio libre en '+empty.map(r=>r.n.name).join(', '));
  list.push({p,g,items,title,text,notes,style})
 }
 add([seed,'Distribución actual','Conserva las divisiones y los huecos dibujados.'],seed.ambiente||'natural');
 const base=list[0].p;
 const styles=['natural','oliva','arcilla'].filter(x=>x!==base.ambiente);
 for(const make of [apartment,p=>apartment(p,true),merge,split,enlarge,p=>split(p,false,true),widen,p=>split(p,true,true)]){
  if(list.length===3)break;
  try{add(make(base),styles[list.length-1])}catch{continue}
 }
 while(list.length<3){
  const style=styles[list.length-1];
  add([structuredClone(base),'Interior '+style,'Se mantienen los tabiques. Cambian los acabados y la colocación del mobiliario según el espacio disponible.'],style,true)
 }
 return list
}

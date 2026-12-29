import {check,round,dist,near,line,point,inside,compute,clamp,splitLine,divide,names} from './trazo.mjs';

const on=(e,p)=>(p[0]-e.a[0])*e.u+(p[1]-e.a[1])*e.v;
const normal=(e,p)=>(p[1]-e.a[1])*e.u-(p[0]-e.a[0])*e.v;
function trace(raw){
 const pts=[];
 for(const a of raw)if(!pts.length||dist(pts.at(-1),a)>.014)pts.push(a);
 check(pts.length>1,'Haz un trazo un poco más largo.');
 return pts
}
function straight(pts,step){
 // Regresión ortogonal. Conserva la inclinación y absorbe el temblor de la mano.
 const n=pts.length,m=[0,1].map(k=>pts.reduce((s,p)=>s+p[k],0)/n);
 let xx=0,yy=0,xy=0;
 for(const p of pts){const [x,y]=p.map((v,k)=>v-m[k]);xx+=x*x;yy+=y*y;xy+=x*y}
 let t=Math.atan2(2*xy,xx-yy)/2;
 const axis=Math.round(t/(Math.PI/2))*Math.PI/2;
 if(Math.abs(t-axis)<.123)t=axis;
 const c=m.map(v=>round(Math.round(v/step)*step)),e=line(c,[c[0]+Math.cos(t),c[1]+Math.sin(t)]);
 const ts=pts.map(p=>on(e,p));
 return line(point(e,Math.min(...ts)),point(e,Math.max(...ts)))
}
function segmentsOf(pts){
 const a=pts[0],b=pts.at(-1),d=dist(a,b);
 if(d<.6)return [pts];
 const e=line(a,b);let max=Math.max(.24,d*.055),k=0;
 for(let i=1;i<pts.length-1;i++){
  const h=near(e,pts[i]).dist;
  if(h>max&&dist(pts[i],a)>.78&&dist(pts[i],b)>.78){max=h;k=i}
 }
 return k?[...segmentsOf(pts.slice(0,k+1)),...segmentsOf(pts.slice(k))]:[pts]
}
function partition(n,pts,step){
 const g=compute(n),e=straight(pts,step);
 check(e.len>.5,'Alarga la línea para marcar un tabique.');
 const ids=[],seen=new Set();
 for(let i=1;i<40;i++){
  const a=point(e,e.len*i/40);
  const r=g.rooms.find(r=>inside(r.poly,a));
  if(!r||seen.has(r))continue;
  const sides=r.poly.map(p=>normal(e,p));
  if(Math.min(...sides)>-.42||Math.max(...sides)<.42)continue;
  if(!Array.from({length:5},(_,k)=>point(e,e.len*i/40+(k+1)*.07)).every(p=>inside(r.poly,p)))continue;
  seen.add(r);
  const v=Math.abs(e.u)<1e-6,h=Math.abs(e.v)<1e-6;
  if(v||h)divide(n,r,v,round(e.a[v?0:1]));
  else splitLine(n,r,e.a,e.b);
  ids.push(r.n.id)
 }
 check(ids.length,'Prolonga el trazo por el interior. Si quieres marcar un hueco, dibuja sobre la pared.');
 compute(n);
 return {e,ids}
}
function opening(n,e,t,w,kind){
 const margin=n.th/2+.035;
 const width=round(Math.min(w,e.len-2*margin));
 check(width>=.4,'El tramo es demasiado corto.');
 const k=margin+width/2;
 n.holes.push({kind,p:point(e,clamp(t,k,e.len-k)),width});compute(n);
 return {p:n,summary:(kind==='entry'?'Entrada':kind==='door'?'Puerta':'Ventana')+' · '+width.toLocaleString('es-ES')+' m',type:kind}
}
function symbol(n,pts,mode,prev){
 const g=compute(n);
 let best=null;
 for(const e of g.walls){
  if(mode==='window'&&e.s)continue;
  const ts=pts.map(p=>on(e,p)),ds=pts.map(p=>normal(e,p));
  const l=Math.min(...ts),r=Math.max(...ts),w=r-l,mid=(l+r)/2;
  const furthest=Math.max(...ds.map(Math.abs)),amplitude=Math.max(...ds)-Math.min(...ds);
  const touch=Math.min(...ds.map(Math.abs));
  const mean=ds.reduce((a,b)=>a+Math.abs(b),0)/ds.length;
  if(mid<-.12||mid>e.len+.12||l<-.4||r>e.len+.4)continue;
  if(mode==='auto'&&e.s&&prev?.ids?.includes(e.split?.n.id)&&furthest<.2){
   const last=[on(e,prev.e.a),on(e,prev.e.b)],left=Math.min(...last),right=Math.max(...last);
   const gap=l>right?[right,l]:r<left?[r,left]:null;
   if(gap&&gap[1]-gap[0]>=.58&&gap[1]-gap[0]<=1.55)
    return opening(n,e,(gap[0]+gap[1])/2,round(gap[1]-gap[0]),'door')
  }
  if(touch>(mode==='auto'?.24:.5)||furthest>1.65)continue;
  const curved=amplitude>.31&&w>.34&&w<1.95&&pts.length>=4&&
   (dist(pts[0],pts.at(-1))<.2||pts.some(p=>near(line(pts[0],pts.at(-1)),p).dist>.115));
  const along=w>=.32&&mean<=.22&&furthest<.38&&w<=(e.s?1.8:4.5);
  if(mode==='auto'&&!curved&&!along)continue;
  const kind=mode==='door'||mode==='auto'&&(curved||e.s)?(e.s?'door':'entry'):'window';
  const score=mean+touch+Math.max(0,-l,r-e.len)+(along?0:.07);
  if(!best||best.score>score)best={score,e,t:mid,w:kind==='window'?clamp(w||1.2,.5,4.5):w<.55?.84:clamp(w,.65,1.65),kind}
 }
 if(best)return opening(n,best.e,best.t,round(Math.round(best.w/.05)*.05),best.kind)
}
export function readStroke(p,raw,mode='auto',step=.1,prev=null){
 const pts=trace(raw),n=structuredClone(p);
 if(mode!=='wall'){
  const hit=symbol(n,pts,mode,prev);
  if(hit)return hit
 }
 check(mode==='wall'||mode==='auto','Acerca el trazo a la pared. Las ventanas se sitúan en la fachada.');
 const groups=segmentsOf(pts);
 check(groups.length<=7,'Separa el dibujo en varios trazos.');
 let last,count=0;
 for(const part of groups){last=partition(n,part,Math.min(step,.1));count+=last.ids.length}
 return {p:n,last,type:'wall',summary:count===1?'Tabique reconocido':count+' tabiques reconocidos'}
}
export function uses(p){
 const copy=structuredClone(p),g=compute(copy);
 const rooms=g.rooms.map(r=>{
  const walls=g.walls.filter(e=>e.r===r||e.s===r),hs=walls.flatMap(e=>e.holes);
  return {...r,windows:hs.filter(h=>h.kind==='window').length,access:hs.some(h=>h.kind==='entry'),doors:hs.filter(h=>h.kind==='door').length}
 }).sort((a,b)=>b.size-a.size);
 const suggested=[];
 const mark=(r,k)=>{
  if(!r)return;
  r.n.kind=k;if(r.n.name===names.neutral||!r.n.name)r.n.name=names[k];
  suggested.push(r.n.id)
 };
 const empty=r=>r.n.kind==='neutral',has=(...k)=>rooms.some(r=>k.includes(r.n.kind));
 if(!has('live','day'))mark(rooms.find(empty),has('kitchen')?'live':'day');
 if(!has('hall'))mark(rooms.find(r=>empty(r)&&r.size<=15&&(r.access||r.doors>=3)),'hall');
 if(!has('bath','wc')){
  const small=rooms.filter(r=>empty(r)&&r.size<=8.5).sort((a,b)=>a.windows-b.windows||a.size-b.size);
  if(small.length)mark(small[0],small[0].size<3?'wc':'bath')
 }
 for(const r of rooms.filter(empty)){
  if(r.size<3.6)mark(r,'store');
  else if(Math.min(r.w,r.d)<1.55)mark(r,'hall');
  else if(r.size<8||!r.windows&&has('bed'))mark(r,'study');
  else mark(r,'bed')
 }
 return {p:copy,suggested}
}

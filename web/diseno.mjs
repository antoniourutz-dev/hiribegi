import {compute,dist,near,names,bounds,round} from './trazo.mjs';
import {connect,variants} from './reforma.mjs';
import {uses} from './interior.mjs';
import {count,review,standard,dim} from './habitabilidad.mjs';
import {estimate} from './mediciones.mjs';
import {furnish} from './muebles.mjs';
const types=['bed','bath','wc','study'];
const label={bed:'dormitorios',bath:'baños',wc:'aseos',study:'despachos'};
const set=(r,kind)=>Object.assign(r.n,{kind,name:names[kind]});
const hasOpen=g=>!!count(g,'day');
export function unmet(g,t,p){
 const missing=[];
 for(const k of types)if(t[k]!=null&&t[k]!==count(g,k))missing.push(label[k]+' '+count(g,k)+' de '+t[k]);
 if(t.open!=null&&(t.open?!hasOpen(g):hasOpen(g)||!count(g,'kitchen')))missing.push(t.open?'falta cocina abierta':'falta cocina independiente');
 if(t.wide&&p.holes.some(h=>h.kind!=='window'&&h.width<.9))missing.push('hay pasos menores de 90 cm');
 return missing
}
function signature(g){
 return g.rooms.map(r=>r.n.kind+'-'+[r.at[0],r.at[1],r.size/3].map(x=>Math.round(x*2)).join('.')).sort().join('/')
}
function augment(p,t){
 const g=compute(p);
 if(t.wide){
  for(const h of p.holes.filter(h=>h.kind==='door'&&h.width<.92)){
   const orig=h.width;h.width=.92;
   try{compute(p)}catch{h.width=orig}
  }
 }
 return t.wide?compute(p):g
}
function tune(proposal,t){
 const p=structuredClone(proposal),g=compute(p);
 const only=k=>g.rooms.filter(r=>r.n.kind===k);
 const windowed=r=>g.walls.some(e=>e.r===r&&e.holes.some(o=>o.kind==='window'));
 if(t.open===true&&!hasOpen(g)&&only('live').length){
  set(only('live')[0],'day');for(const r of only('kitchen'))set(r,'neutral')
 }
 if(t.open===false&&hasOpen(g)){
  const r=g.rooms.find(s=>['study','neutral','bed'].includes(s.n.kind)&&windowed(s));
  if(r){set(only('day')[0],'live');set(r,'kitchen')}
 }
 for(const k of types){
  if(t[k]==null)continue;
  const surplus=only(k).sort((a,b)=>a.size-b.size);
  while(surplus.length>t[k])set(surplus.shift(),'neutral')
 }
 for(const k of ['bath','wc','bed','study']){
  const desired=t[k]??(k==='bath'||k==='bed'?1:0);
  const score=r=>k==='bed'?r.size+Number(windowed(r))*25:-r.size;
  while(only(k).length<desired){
   const r=only('neutral').sort((a,b)=>score(b)-score(a))[0];
   if(!r)break;
   set(r,k)
  }
 }
 for(const r of only('neutral'))set(r,t.study===0?'store':'study');
 return p
}
function shellBuilder(){
 let n=0;
 const id=()=>'ehb'+(++n);
 const leaf=k=>({id:id(),kind:k,name:names[k]});
 function row(parts,axis,reverse=false){
  const blocks=reverse?parts.slice().reverse():parts;
  const total=blocks.reduce((s,[w])=>s+w,0);
  const [w,node]=blocks[0];
  const left=typeof node==='string'?leaf(node):node;
  if(blocks.length===1)return left;
  return {id:id(),axis,t:w/total,left,right:row(blocks.slice(1),axis)}
 }
 return row
}
// Explora bandas en las cuatro orientaciones sin cambiar fachada, huecos exteriores ni pilares.
function* layouts(seed,t){
 const b=bounds(seed.ring),exterior=seed.holes.filter(o=>o.kind!=='door');
 const beds=Math.min(5,Math.max(1,t.bed??1)),study=Math.min(2,t.study??0);
 const baths=Math.min(3,Math.max(1,t.bath??1)),wc=Math.min(2,t.wc??(beds>=3&&baths===1?1:0));
 const wet=[...Array(baths).fill('bath'),...Array(wc).fill('wc')];
 const night=[...Array(beds).fill('bed'),...Array(study).fill('study'),...(t.open===false?['kitchen']:[])];
 const day=t.open===false?'live':'day';
 const primary=standard(beds,t.noOutdoor);
 const tries=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6];
 for(const step of tries)for(const vertical of [b.w<b.d,b.w>=b.d])for(const flip of [false,true])for(const reverse of [false,true]){
  const W=vertical?b.d:b.w,H=vertical?b.w:b.d,U=vertical?'y':'x',V=vertical?'x':'y';
  const base=Math.min(H*.53,Math.max(3,12.5*night.length/W+.15,H*.4));
  const depth=round(base+step*.16);
  if(depth<2.58||H-depth<3.08)continue;
  const dimensions=night.map(k=>k==='bed'?1:k==='kitchen'?.81:.72);
  const spans=dimensions.map(v=>v*W/dimensions.reduce((s,n)=>s+n));
  if(spans.length>1){spans[0]+=step*.075;spans[spans.length-1]-=step*.075}
  if(Math.min(...spans)<1.76)continue;
  for(const pattern of [0,1,2,3]){
   const row=shellBuilder(),corridor=pattern===1?1.38:0,L=H-depth-corridor;
   if(L<3.09)continue;
   const rooms=row(night.map((k,i)=>[spans[i],k]),U,reverse);
   let south;
   if(pattern===0||pattern===2){
    const hall=1.48+Math.abs(step%3)*.17;
    const service=Math.min(W-3.18,Math.max(wet.length>1?2.45:2.1,W-hall-primary[day]/(L-.15)-.39))+(step%3)*.11;
    const band=W-hall-service;
    if(band<3.06||service<1.38||L/wet.length<1.32)continue;
    const baths=row(wet.map(k=>[k==='wc'?.82:1,k]),V,pattern===2);
    south=row([[band,day],[hall,'hall'],[service,baths]],U,reverse)
   }else if(pattern===1){
    const service=Math.max(1.7,Math.min(2.6,4.7/(L-.14)+.3))+step*.055;
    const band=W-service*wet.length;
    if(band<3.08)continue;
    south=row([[band,day],...wet.map(k=>[service,k])],U,reverse)
   }else{
    const service=Math.max(2.15,wet.length*1.76)+.16*Math.abs(step);
    const hall=1.42+.12*Math.abs(step%3);
    if(W-service<3.08||L-hall<1.48)continue;
    const wetRow=row(wet.map(k=>[1,k]),U,reverse);
    const serviceRow=row([[hall,'hall'],[L-hall,wetRow]],V,flip);
    south=row([[W-service,day],[service,serviceRow]],U,reverse)
   }
   const tree=row([[depth,rooms],...(corridor?[[corridor,'hall']]:[]),[L,south]],V,flip);
   yield {...seed,tree,holes:exterior.slice()}
  }
 }
}
function compare(t,before,o){
 const e=o.cost;
 const budget=t.budget?(e.lo>t.budget?'supera el presupuesto':e.hi>t.budget?'el rango rebasa el presupuesto':'dentro del presupuesto'):null;
 const time=t.weeks?(e.from>t.weeks?'supera el plazo':e.to>t.weeks?'el plazo podría superarse':'dentro del plazo'):null;
 o.limit=[budget,time].filter(Boolean).join(' · ');
 o.risk=t.budget&&e.hi>t.budget||t.weeks&&e.to>t.weeks;
 o.match=unmet(o.g,t,o.p);
 if(t.style&&o.style&&t.style!==o.style)o.match.push('otro acabado');
 o.notes=[...new Set(o.notes||[])];
 const price=t.budget?Math.max(0,e.hi/t.budget-1)*3:0;
 const week=t.weeks?Math.max(0,e.to/t.weeks-1)*3:0;
 const distance=types.reduce((s,k)=>s+(t[k]==null?0:Math.abs(t[k]-count(o.g,k))),0);
 const lostBeds=Math.max(0,(t.bed||0)-count(o.g,'bed'));
 return o.audit.penalty+o.match.length*6+distance*4+lostBeds*7+price+week+e.mid/240000
}
export function inspect(before,o,t={},rates){
 o.cost=estimate(before,o,rates,t.level);
 o.audit=review(o.p,o.g,false,t);
 compare(t,before,o);
 return o
}
export function original(plan,rates){
 const g=compute(uses(plan).p);
 return variants(plan).map(o=>inspect(g,o,{},rates))
}
export async function design(plan,target,rates,yieldWork=async()=>{}){
 const seed=uses(plan).p,before=compute(seed),candidates=[],seen=new Set();
 const wants={bed:Math.max(1,count(before,'bed')),open:hasOpen(before)||!count(before,'kitchen'),bath:Math.max(1,count(before,'bath')),...target};
 function offer(p,title,text,rebuild=false){
  const geom=compute(p),key=signature(geom);
  if(seen.has(key))return;
  seen.add(key);
  if(rebuild&&geom.walls.some(e=>e.s&&p.posts.some(q=>near(e,q).dist<q[2]*.49)))return;
  if(geom.rooms.some(r=>r.size<1.6||Math.min(r.w,r.d)<1.1))return;
  if(connect(p).isolated)return;
  const g=augment(p,target),audit=review(p,g,true,target),o={p,g,title,text,audit,notes:[]};
  if(!audit.connected)return;
  o.cost=estimate(before,o,rates,target.level);
  const score=compare(target,before,o);
  const implicit=types.filter(k=>wants[k]!=null&&target[k]==null&&wants[k]!==count(g,k)).length;
  o.preference=implicit*1.6+Number(wants.open!==hasOpen(g))+Number(rebuild)*.15;
  o.rank=score+o.preference;
  candidates.push(o)
 }
 const attempt=(p,...args)=>{try{offer(p,...args)}catch{}};
 const baseline=variants(plan);
 const seedCandidates=target.keep?[[seed,'Tabiques actuales','Conserva las divisiones existentes.']]:baseline.map(o=>[o.p,o.title,o.text]);
 for(const [p,title,text] of seedCandidates){
  attempt(tune(p,target),'Aprovechar lo existente','Reasigna usos y conserva los tabiques de esta alternativa.');
  if(target.bed>1||target.study){
   // Ensaya también liberar la cocina para ganar una estancia con ventana.
   const flexible={...target,open:true,bath:1,wc:0};
   attempt(tune(p,flexible),title,text);
   if(target.bed>2)attempt(tune(p,{...flexible,bed:2}),title,text)
  }
  attempt(structuredClone(p),title,text)
 }
 if(!target.keep){
  let j=0;
  const searches=[wants];
  if(target.open==null&&!wants.open&&(target.bed>1||target.study))searches.push({...wants,open:true});
  for(const search of searches)for(const p of layouts(seed,search)){
    attempt(p,'Redistribución','Organiza la zona de descanso y los servicios en bandas.',true);
    if(++j%55===0)await yieldWork()
  }
 }
 const ordered=candidates.sort((a,b)=>a.rank-b.rank);
 const top=[...new Set([...ordered.slice(0,16),...ordered.filter(o=>!o.audit.penalty).slice(0,4),...ordered.filter(o=>!o.match.length).slice(0,4)])];
 for(const o of top){
  try{
   o.audit=review(o.p,o.g,false,target);o.rank=compare(target,before,o)+o.preference
  }catch{o.rank=Infinity}
 }
 const valid=top.filter(o=>Number.isFinite(o.rank)).sort((a,b)=>a.rank-b.rank);
 const chosen=[];
 function distinct(o){return chosen.every(t=>Math.abs(t.cost.mid-o.cost.mid)>450||t.g.rooms.length!==o.g.rooms.length||o.g.rooms.some((r,i)=>dist(t.g.rooms[i].at,r.at)>.65))}
 for(const strict of [true,false])for(const o of valid){
  if(chosen.length>=3||chosen.includes(o)||strict&&(!distinct(o)||o.rank>valid[0].rank+2))continue;
  chosen.push(o)
 }
 if(!chosen.length)throw Error('No hay una distribución conectada para esta planta. Revisa los pasos, los pilares y la escala.');
 const exact=valid.find(o=>!o.match.length&&!o.audit.penalty);
 const safe=exact||valid.find(o=>!o.audit.penalty);
 if(safe){
  if(chosen.includes(safe))chosen.splice(chosen.indexOf(safe),1);
  chosen.unshift(safe);chosen.length=Math.min(3,chosen.length)
 }
 const full=valid.find(o=>!o.match.length);
 if(full&&chosen.every(o=>o.match.length))chosen[chosen.length-1]=full;
 while(chosen.length<3){
  const dup=chosen[0];
  chosen.push({...dup,p:structuredClone(dup.p),title:'Mismos tabiques',text:'Solo cambia el acabado de la propuesta 1.',notes:[]})
 }
 const finishes=['natural','oliva','arcilla'];
 const extra=finishes.filter(x=>x!==(target.style||'natural'));
 for(const [i,o] of chosen.entries()){
  const copied=o.title==='Mismos tabiques';
  o.style=copied?extra[i-1]:target.style||finishes[i];
  if(copied)o.title='Acabado '+o.style;
  o.p.ambiente=o.style;
  const beds=count(o.g,'bed'),baths=count(o.g,'bath'),wc=count(o.g,'wc'),study=count(o.g,'study');
  o.program=[beds+' dorm.',baths+' baño'+(baths===1?'':'s'),wc?wc+' aseo'+(wc===1?'':'s'):'',study?study+' despacho'+(study===1?'':'s'):'',hasOpen(o.g)?'cocina abierta':'cocina separada'].filter(Boolean).join(' · ');
  const q=o.cost.q;
  if(!copied){
   o.title=['Opción A','Opción B','Opción C'][i];
   o.text=q.remove+q.make>.05?'Retira '+dim(q.remove)+' m² de tabique y construye '+dim(q.make)+' m².':'Mantiene el trazado de los tabiques.';
   if(q.drain)o.text+=' Revisa '+q.drain+' posibles traslados o altas de zonas húmedas.'
  }
  const living=o.g.rooms.findIndex(r=>['live','day'].includes(r.n.kind));
  if(living>=0)o.program+=' · '+(hasOpen(o.g)?'zona de día':'salón')+' de '+dim(o.audit.sizes[living].size)+' m² útiles aprox.';
  if(copied&&target.style&&target.style!==o.style)o.match=[...o.match,'otro acabado'];
  o.items=furnish(o.p,o.g,o.style);
  await yieldWork()
 }
 return chosen
}

import {dist} from './trazo.mjs';
import {count} from './habitabilidad.mjs';
export const tariffs={
 base:['Acabados e instalaciones generales','€/m²',435,20,3000],
 remove:['Demolición y retirada','€/m²',29,1,400],
 make:['Tabique nuevo acabado','€/m²',86,5,700],
 door:['Puerta interior','€/ud.',495,30,5000],
 kitchen:['Equipamiento de cocina','€/ud.',9500,200,80000],
 bath:['Baño completo','€/ud.',6800,300,45000],
 wc:['Aseo secundario','€/ud.',3900,100,30000],
 drain:['Traslado o alta de punto húmedo','€/ud.',1350,0,20000],
 reserve:['Imprevistos','%',10,0,50],
 pace:['Ritmo de ejecución','%',100,40,200]
};
export const defaults=()=>Object.fromEntries(Object.entries(tariffs).map(([k,v])=>[k,v[2]]));
function overlap(a,b){
 const pos=p=>(p[0]-a.a[0])*a.u+(p[1]-a.a[1])*a.v;
 const offset=p=>Math.abs((p[0]-a.a[0])*a.v-(p[1]-a.a[1])*a.u);
 if(offset(b.a)>.055||offset(b.b)>.055)return 0;
 const t=pos(b.a),u=pos(b.b);
 return Math.max(0,Math.min(a.len,Math.max(t,u))-Math.max(0,Math.min(t,u)))
}
const length=walls=>walls.reduce((s,e)=>s+e.len,0);
export function quantities(before,g,p){
 const old=before.walls.filter(e=>e.s),now=g.walls.filter(e=>e.s);
 const same=now.reduce((n,a)=>n+Math.min(a.len,old.reduce((s,b)=>s+overlap(a,b),0)),0);
 const moved=(types)=>{
  const prior=before.rooms.filter(r=>types.includes(r.n.kind));
  let n=0;
  for(const r of g.rooms.filter(r=>types.includes(r.n.kind))){
   const i=prior.findIndex(t=>dist(r.at,t.at)<2.05);
   if(i<0)n++;else prior.splice(i,1)
  }
  return n
 };
 return {base:g.area,remove:Math.max(0,length(old)-same)*p.h,make:Math.max(0,length(now)-same)*p.h,
 door:p.holes.filter(h=>h.kind==='door').length,kitchen:count(g,'day')+count(g,'kitchen'),bath:count(g,'bath'),wc:count(g,'wc'),
 drain:moved(['day','kitchen'])+moved(['bath','wc'])}
}
export function estimate(before,o,rates=defaults(),level='standard'){
 const q=quantities(before,o.g,o.p),factor=({basic:.78,standard:1,high:1.41})[level];
 const lines=Object.entries(q).map(([key,qty])=>{
  const price=rates[key]*(['remove','drain'].includes(key)?1:factor);
  return {key,qty,price,cost:Math.round(price*qty)}
 });
 const sub=lines.reduce((s,l)=>s+l.cost,0),reserve=Math.round(sub*rates.reserve/100),mid=sub+reserve;
 const range=n=>Math.round(n/100)*100;
 const phases=[
  ['Desmontajes',.48+q.remove/82],
  ['Tabiques e instalaciones',q.base/45+q.make/63+.45*q.drain],
  ['Baños y cocina',1.25*q.bath+.74*q.wc+1.48*q.kitchen],
  ['Acabados y entrega',.55+q.base/34+.08*q.door]
 ].map(([label,n])=>[label,n*(level==='high'?1.16:1)*100/rates.pace]);
 const weeks=phases.reduce((v,row)=>v+row[1],0);
 return {lines,sub,reserve,mid,lo:range(mid*.84),hi:range(mid*1.21),phases,from:Math.max(1,Math.floor(weeks*.84)),to:Math.ceil(weeks*1.26),level,q}
}

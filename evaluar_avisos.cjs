// Proceso independiente de la interfaz. No necesita Chromium, cuentas ni paquetes de npm.
const fs=require('node:fs'),z=require('node:zlib');
const {econ:m,indiceCasas,indexHB,califica,tiposHB}=require('./motor.cjs');
const {profile,feeds,today,vault}=JSON.parse(fs.readFileSync(0,'utf-8'));
const [locales,filas]=JSON.parse(z.gunzipSync(fs.readFileSync(__dirname+(vault?'/.privado':'')+'/inventario.gz')));
const units=locales.concat(indiceCasas(filas)),uMap=new Map(units.map(u=>[u.ref,u]));
const people=profile.people||{},mapping=profile.mapping||{},cfg={...m.base,...profile.config};
for(let key of Object.keys(m.base))if(!Number.isFinite(cfg[key])||cfg[key]<0)throw Error('Configuración inválida');
if(!cfg.yield||!cfg.houseYield||cfg.exit+cfg.margin>=100||cfg.houseMargin>=100)throw Error('Configuración inválida');
const hb={mapping,uMap,lookup:indexHB(units),m,config:()=>cfg,studies:()=>profile.studies||{},source:u=>people[u.ref]||{},remote:true,net:'ok',snapshot:{fresh:true}};
const manual=Object.entries(people).filter(([id,o])=>uMap.has(id)&&o.ask>0).map(([ref,o])=>({id:ref,ref,type:'venta',role:'precio',amount:o.ask,regime:o.free?'libre':'',seen:o.seen||'',address:uMap.get(ref).adr}));
const result=new Map();
for(const feed of [...feeds,{id:'mine',name:'Seguimiento personal',ok:true,at:'',rows:manual}]){
 if(!feed.ok)continue;
 for(const item of feed.rows){
  const r=califica({...item,uid:feed.id+':'+item.id,feed,today},hb);
  if(r.closed||r.stale)continue;
  const base={source:feed.name,name:r.address,price:r.amount,ref:r.u?.ref,url:r.link};
  for(let {x,k,pass} of r.result){
   if(!pass)continue;
   const token=[r.u.ref,k,r.isBid?'puja':'venta',Math.round(r.amount*100),Math.round(r.charge*100)].join('|');
   if(!result.has(token))result.set(token,{...base,token,kind:r.isBid?'puja':'precio',scenario:tiposHB[k],max:x.max,stress:x.stress,gap:x.gap,total:Math.round(x.allIn)})
  }
  if(profile.inform!==false&&(r.boe||r.mail||r.reviewable&&r.guard)&&!r.ok){
   const token='revisar|'+r.uid+'|'+(r.amount||'');
   result.set(token,{...base,token,kind:'revisión',scenario:r.boe?'Sede judicial de Vitoria · ubicación por verificar':r.status})
  }
 }
}
process.stdout.write(JSON.stringify([...result.values()]));

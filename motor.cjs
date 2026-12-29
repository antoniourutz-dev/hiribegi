function examinarLocal(k,v,{b,r,code},geo){
 let [z,c,p,h,inFrame]=geo.b[b.rc],bad=[],pending=[],warn=[];
 let check=(key,msg,contra='no')=>{if(!v[key])pending.push(msg);else if(v[key]===contra)bad.push(msg)};
 if(!k){
  for(let [key,t] of [['activity','Compatibilidad urbanística de la actividad'],['permits','Licencia o comunicación'],['smoke','Instalaciones y ventilación'],['exit','Aforo, acceso y evacuación']])check(key,t)
  return {bad,pending,warn}
 }
 if(r[6]!=='B')bad.push('La planta fiscal no es baja.');
 if(!inFrame)warn.push('Fuera del encuadre del plano general.');
 if(z>0)warn.push(z.toLocaleString('es-ES')+' % de la huella en área de exclusión. Confirmar límites.');
 if(c<=22||p<=22)warn.push('Revisar el frente por proximidad a '+[c<=22?'eje comercial':'',p<=22?'vía principal':''].filter(Boolean).join(' y ')+'.');
 if(b.flow)warn.push('Contacto URA del edificio. Obtener las cotas reales de suelo y lámina T500.');
 if(v.first){let d=new Date(v.first+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()+9);if(d>new Date('2026-12-29T00:00:00Z'))bad.push('Los nueve años de primera utilización se alcanzarían el '+d.toLocaleDateString('es-ES',{timeZone:'UTC'})+'.')}
 else pending.push('Fecha documental de primera utilización. El año de construcción no la sustituye.');
 if(!v.street)pending.push('Frente real y calle del local en el plano oficial.');
 if(v.street==='excluded')bad.push('Área de exclusión indicada en la comprobación.');
 if(v.street==='axis'&&k===1)bad.push('La fachada indicada da a un eje restringido para vivienda.');
 if(v.street==='axis'&&k===2)check('front','Frente reservado al taller y vivienda a otra fachada');
 if(v.street==='white'&&z>=90)pending.push('Resolver la discrepancia entre la fachada y la superficie señalada en el plano.');
 if(v.special==='ok')warn.push('Revisión individual del régimen de rehabilitación conjunta, art. 3.9. Las alertas corresponden a la vía ordinaria.');
 check('ground','Ausencia de muros contra terreno','ok');check('porch','Evitar fachada única a soportal más profundo que alto','ok');
 for(let [key,t] of [['soil','Suelo y edificio'],['rain','Cota T500'],['noise','Objetivos acústicos'],['level','Rasante y desnivel'],['door','Acceso y accesibilidad'],['herit','Patrimonio'],['light','Programa, luz y ventilación']])check(key,t);
 if(k===2){
  if(v.wt<25||v.wt>35)bad.push('El espacio de taller debe medir entre 25 y 35 m².');
  if(+v.wt>=+v.area)bad.push('El taller no deja espacio para la vivienda.');
  check('circle','Círculo de 3 m en taller');check('outside','Entrada pública al taller')
 }
 return {bad,pending,warn}
}

// Funciones compartidas por el radar y el vigilante independiente.
const ajustesCasa={houseBudget:260000,rehab:300,houseMargin:7,houseYield:5};
const tiposHB=['Negocio','Conversión a vivienda','Vivienda-taller','Para vivir','Para alquilar'];
const planesHB=u=>u.home?[3,4]:u.floor==='B'?[1,2,0]:[0];
function indiceCasas(homes){
 return homes.map(([ref,adr,fiscal,district,floor,unit,area,sqm,rent,ite,cee])=>({home:true,ref,rc:ref.slice(0,14),adr,fiscal,district,floor,unit,area,sqm,rent,ite,cee}))
}
function casaHB(u,k,p,own){
 const {houseBudget,rehab,houseMargin,houseYield}={...ajustesCasa,...p};
 const a=own.size||u.area,price=own.ask,work=(own.works??(a*rehab)),works=(work*(1+(p.unexpected+p.fee)/100)+p.extra)*(1+p.obraTax/100);
 const rent=own.monthlyRent||u.rent,base=own.value||u.sqm*a;
 const income=rent*12*(1-p.vac/100)*(1-p.opex/100);
 const asset=k===3?base:income/(houseYield/100);
 const limit=asset>0?Math.min(houseBudget,asset*(1-houseMargin/100)):null;
 const nonPrice=works+p.fixed+p.months*p.hold+(own.common||0),factor=1+p.deal/100+p.loan*p.rate*p.months/120000;
 const maxOf=(sum,f)=>limit>sum&&f>0?Math.floor((limit-sum)/f+1e-8)||null:null;
 const max=maxOf(nonPrice,factor),stress=maxOf(nonPrice+works*.1+3*p.hold,factor+3*p.rate*p.loan/120000);
 return {limit,max,stress,works,nonPrice,base,rent,asset,income,factor,allIn:price*factor+nonPrice,block:false,
  gap:max==null?null:Math.round((max-price)*100)/100,warnN:Number(u.ite==='Sí')+Number(['F','G'].includes(u.cee)),pendingN:2,badN:0}
}
function economicHB(m,u,k,p,own,studio,price,charge){
 let v={...own,ask:price,common:(own.common||0)+(charge||0)};
 return u.home?casaHB(u,k,p,v):m.calc(u,k,p,v,studio,true)
}
function indexHB(data){
 let places=new Map();
 for(let u of data)for(let a of new Set([u.adr,u.fiscal])){
  let id=canonHB(a);if(!id)continue;
  if(!places.has(id))places.set(id,new Set());places.get(id).add(u)
 }
 return (a,kind='')=>[...(places.get(canonHB(a))||[])].filter(u=>!kind||kind===(u.home?'vivienda':'local'))
}
function canonHB(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}

// Modelo determinista y sin red. Redondeo hacia abajo a euros enteros para los topes.
function motorCompra(verificar){
 const base={...ajustesCasa,include:0,budget:210000,ratio:86,wt:30,biz:480,res:1150,mix:720,fee:12,unexpected:15,extra:0,
 obraTax:10,deal:8,fixed:2500,months:8,hold:250,loan:60,rate:4,
 margin:10,exit:3,realize:100,monthly:8,vac:8,opex:16,yield:6.5};
 const cases=['Negocio','Vivienda','Vivienda-taller'],status=['Primera revisión','Con alertas','Apartado','Sin encaje económico','Sin cálculo'];
 const cents=x=>Math.round(x*100)/100;
 function vpo(area){
  if(!(area>0)||area>90)return null;
  let tramos=[[0,45,1.20],[45,60,1.14],[60,75,1],[75,90,.8]].map(([lo,hi,k])=>[cents(Math.max(0,Math.min(area,hi)-lo)),k]).filter(x=>x[0]>0);
  return {tramos,total:cents(tramos.reduce((s,[x,k])=>s+x*k*2025.55,0))}
 }
 function params(u,p,studio){
  let def={area:cents(u.area*p.ratio/100)};
  for(let k of ['wt','res','biz','mix','fee','unexpected','extra'])def[k]=p[k];
  if(studio)for(let [k,v] of Object.entries(studio))if(v!==''&&Number.isFinite(+v)&&Object.hasOwn(def,k))def[k]=+v;
  return {...studio,...def}
 }
 function calc(u,k,p=base,own={},studio=null,detail=false){
  let v=params(u,p,studio);if(own.inside>0)v.area=+own.inside;
  let A=v.area,T=k===2?v.wt:0,U=cents(A-T),ask=own.ask>0?+own.ask:null;
  let health=verificar(k,v,{b:{rc:u.rc,flow:u.flood},r:{6:u.floor},code:u.code},{b:{[u.rc]:u.zone}});
  let bad=health.bad,warn=health.warn,pending=health.pending,z=u.zone;
  if(u.ite==='Sí')warn.push('ITE con asuntos pendientes de revisión. Pide actas y derramas del edificio.');
  if(u.cee==='F'||u.cee==='G')warn.push('CEE del edificio '+u.cee+'. Revisar envolvente y gastos comunes.');
  if(k&&u.year>2017&&!v.first)warn.push('Edificio posterior a 2017. Comprobar la primera utilización.');
  if(k&&z[3]>0)warn.push('Coincidencia parcial con vivienda en baja. Verificar la puerta.');
  if(k&&v.first&&(!Number.isFinite(Date.parse(v.first))||v.first>'2026-12-29'))bad.push('Revisa la fecha de primera utilización.');
  if(k===2)pending.push('Confirmar el cómputo del taller en la calificación.');
  if(k)pending.push('Vigencia, precio autorizado, protección y adjudicatario admisible.');
  let reasons=[],block=!!bad.length||!!(k&&z[0]>=90);
  if(k&&z[0]>=90)reasons.push('El solape del edificio alcanza el 90 %. Se aparta por prudencia, pendiente de comprobar el local.');
  if(!(A>0&&U>0))reasons.push('No queda superficie para este programa.');
  let bill=k===2&&p.include===1?A:U;
  if(k===2&&p.include===1)warn.push('Simulación que incluye todo el taller. No consta su cómputo oficial.');
  if(k&&bill>90)reasons.push('Más de 90 m² computados. Revisar superficie admitida o división antes de valorar.');
  if(k&&U>0&&U<35)warn.push('Menos de 35 m² de estudio residencial. Revisar el programa mínimo.');
  if(k===2&&A>90&&U<=90)warn.push('El total con taller supera 90 m². Requiere confirmación de las superficies computables.');
  if(k&&u.floor!=='B')reasons.push('La planta fiscal no es baja.');
  let result={u,k,A,U,T,ask,block,cat:block?2:4,max:null,stress:null,gap:null,limit:null,allIn:null,pendingN:pending.length,warnN:warn.length,badN:bad.length};
  if(detail)Object.assign(result,{v,bad,warn,pending,reasons});
  if(!(A>0&&U>0)||k&&u.floor!=='B')return result;
  let build=k===0?A*v.biz:U*v.res+T*v.mix;
  let services=build*v.fee/100,risk=build*v.unexpected/100,adapt=build+services+risk+v.extra,worktax=adapt*p.obraTax/100;
  let works=adapt+worktax,carrying=p.months*p.hold,derrama=Number(own.common||0),nonPrice=works+p.fixed+carrying+derrama;
  Object.assign(result,{works,nonPrice});
  if(detail)Object.assign(result,{build,services,risk,worktax,carrying,derrama,adapt});
  let interest=p.loan*p.rate*p.months/120000;
  let factor=1+p.deal/100+interest;
  if(detail)Object.assign(result,{interest,factor,bill,afford:Math.max(0,Math.floor((p.budget-nonPrice)/factor)),allIn:ask==null?null:nonPrice+ask*factor});
  let cap=k?vpo(bill):null;if(k&&!cap)return result;
  let annual=k?0:12*(own.rent||p.monthly*A)*(1-p.vac/100)*(1-p.opex/100);
  let reference=k?Math.min(cap.total*p.realize/100,(k===1?own.ceiling:own.ceilingMix)||Infinity):annual/(p.yield/100);
  let net=reference*(1-(k?p.margin+p.exit:0)/100),limit=Math.min(net,p.budget);
  function invert(n,rate){let left=(limit-n)/rate;return left>=1?Math.floor(left+1e-8):null}
  let max=invert(nonPrice,factor),stress=invert(nonPrice+works*.10+3*p.hold,factor+3*p.loan*p.rate/120000);
  let allIn=ask!=null?nonPrice+ask*factor:null,delta=ask!=null&&max!=null?cents(max-ask):null;
  let cat=block?2:max==null||delta<0?3:warn.length?1:0;
  if(!max&&!block){
   let missing=nonPrice-limit;
   reasons.push(missing>0?'Incluso sin pagar por el local, los gastos superan el límite en '+Math.ceil(missing).toLocaleString('es-ES',{useGrouping:'always'})+' €.':'Queda menos de un euro para adquirir el local.');
  }
  if(delta<0&&!block)reasons.push('El precio introducido supera el límite calculado.');
  let unit=max==null?null:max/u.area;
  Object.assign(result,{cat,max,stress,gap:delta,limit,allIn,unit,atMax:max==null?null:max*factor+nonPrice});
  if(detail)Object.assign(result,{cap,reference,annual,net,interest,factor,focus:ask??(block?null:max),limiter:net<p.budget?(k?'Referencia protegida':'Rentabilidad neta'):'Presupuesto'});
  return result
 }
 function compare(x,y){
  let known=t=>t.ask!=null?0:1,secured=t=>t.stress!=null&&(!t.ask||t.ask<=t.stress)?0:1;
  return x.cat-y.cat||known(x)-known(y)||secured(x)-secured(y)||x.warnN-y.warnN||x.pendingN-y.pendingN||
    (x.ask&&y.ask?(y.gap??-1e9)-(x.gap??-1e9):0)||(y.unit??-1)-(x.unit??-1)||x.u.ref.localeCompare(y.u.ref)
 }
 function readCSV(text,byref){
  let lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(s=>s.trim());
  if(!lines.length)throw Error('El archivo está vacío.');
  let sep=lines[0].includes(';')?';':',';
  const cells=s=>s.split(sep).map(v=>v.trim().replace(/^"(.*)"$/,'$1').trim());
  let names=cells(lines.shift()).map(n=>n.toLowerCase()),index=names.indexOf('referencia'),price=names.indexOf('precio');
  if(index<0||price<0||!lines.length)throw Error('Se esperan las columnas referencia y precio y al menos una fila.');
  let pairs=new Map(),ignored=0,broken=0,dupes=new Set();
  for(let line of lines){
   let row=cells(line),ref=row[index]?.toUpperCase(),num=row[price]?.replace(',','.');
   if(row.length!==names.length||!/^\d+(\.\d{1,2})?$/.test(num)||!(+num>0&&+num<=1e9)){broken++;continue}
   if(!byref.has(ref)){ignored++;continue}
   if(pairs.has(ref)){dupes.add(ref);continue}pairs.set(ref,+num)
  }
  for(let id of dupes)pairs.delete(id);
  return {pairs,ignored,broken,dupes:dupes.size}
 }
 return {calc,vpo,compare,readCSV,cases,status,base,params}
}

 const fresh=(s,d,maxDays)=>s&&s<=d&&(Date.parse(d)-Date.parse(s))/86400000<=maxDays;
 function califica(item,{mapping,uMap,lookup,m,config,source,studies,remote,net,snapshot}){
  const txt=canonHB;
  let r=item,doc=r.uid+':'+txt(r.address)+':'+(r.ref||'')+':'+r.type+':'+r.role;
  r.doc=doc;
  let proof=mapping[doc],user=proof&&(!r.ref||proof.ref===r.ref)&&uMap.has(proof.ref)?proof:null;
  r.user=user;r.u=uMap.get(r.ref)||uMap.get(user?.ref);
  r.possible=r.ref?[]:lookup(r.address,r.usage).sort((a,b)=>Math.abs(a.area-r.m2)-Math.abs(b.area-r.m2));
  r.closed=!!(r.until&&r.until<=r.today);
  r.stale=!r.feed.ok||(!['mine','consulta'].includes(r.feed.id)&&(!remote||net!=='ok'||!snapshot.fresh||!fresh(r.feed.at.slice(0,10),r.today,1)));
  r.sourceDate=r.seen??r.feed.at?.slice(0,10);
  let bought=r.role==='precio'&&['venta','activo'].includes(r.type);
  r.isBid=r.type==='subasta'&&r.role==='salida';
  r.charge=user?.charges??r.charges??0;
  let evidence=user&&user.price===r.amount&&user.native===(r.charges??null)&&fresh(user.at,r.today,7);
  let validDate=fresh(r.sourceDate,r.today,r.isBid?1:7)||evidence;
  let addrMatches=r.ref&&r.u?lookup(r.address,r.usage):[];
  let mismatch=addrMatches.length&&!addrMatches.some(u=>u.ref===r.ref);
  if(r.sourceDate>r.today)validDate=false;
  const dwelling=r.u?.home;
  const wrongKind=r.u&&r.usage&&r.usage!==(dwelling?'vivienda':'local');
  const restricted=dwelling&&r.regime==='protegida';
  const needRegime=dwelling&&r.regime!=='libre'&&!(user?.free&&evidence);
  let status=wrongKind?'Comprobar el tipo de inmueble':restricted?'Vivienda protegida':mismatch?'Portal y referencia distintos':r.closed?'Plazo vencido o en cierre':r.locked?'Fuera del cálculo':!bought&&!r.isBid||!(r.amount>0)?'Revisar el documento':r.isBid&&!r.until?'Falta fecha de subasta':r.stale?'Sin lectura reciente':!validDate?'Revalidar precio':!r.u?'Identificar unidad':needRegime?'Confirmar vivienda libre':r.review&&!evidence?'Verificar datos':'';
  r.guard=status;r.result=[];r.hits=[];
  if(r.u&&r.amount>0&&!r.locked&&(bought||r.isBid)){
   for(let k of planesHB(r.u)){
    
    let v=source(r.u),x=economicHB(m,r.u,k,config(),v,studies()[r.u.ref],r.amount,r.charge);
    let pass=!r.guard&&!x.block&&x.max!=null&&r.amount<x.max;
    r.result.push({x,k,pass});if(pass)r.hits.push(k)
   }
  }
  r.status=status||(r.hits.length?(r.isBid?'Vigilar puja':'Bajo el máximo'):r.result.every(t=>t.x.block||!t.x.max)?'Sin tope aplicable':'Sin holgura');
  r.ok=!!r.hits.length;r.reviewable=!wrongKind&&!restricted&&!mismatch&&!r.closed&&!r.locked&&!!r.amount&&(bought||r.isBid)&&!r.stale;
  return r
 }

module.exports={econ:motorCompra(examinarLocal),indiceCasas,indexHB,califica,tiposHB};
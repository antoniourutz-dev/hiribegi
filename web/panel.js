// Todos los precios se calculan y permanecen en el dispositivo.
const $=id=>document.getElementById(id);
const motor=motorCompra(examinarLocal);
const fmt=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',useGrouping:'always',maximumFractionDigits:0});
const money=n=>Number.isFinite(n)?fmt.format(n):'Sin tope';
const hoy=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date());
let home=true,unit=null,units=[],visible=[],last=null;
const cover=[['unexpected','Imprevistos (%)',0,100],['fee','Honorarios (%)',0,100],['obraTax','Impuesto obra (%)',0,100],['deal','Gastos compra (%)',0,100],['extra','Otros de obra (€)'],['fixed','Fijos de compra (€)'],['loan','Financiación (%)',0,100],['rate','Interés anual (%)',0,100],['months','Plazo (meses)',0,240],['hold','Coste mensual (€)']];
const rate=[['vac','Desocupación (%)',0,100],['opex','Gastos de alquiler (%)',0,100]];
function fields(id,rows,values){
 $(id).replaceChildren();
 for(const [name,title,min=0,max=1e8] of rows){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=title;
  Object.assign(input,{name,type:'number',inputMode:'decimal',min,max,step:'any',required:true,value:values[name]??''});
  label.append(input);$(id).append(label)
 }
}
function init(u=null){
 unit=u;last=null;$('verify').checked=false;
 const a=u?.area||(home?78:85),val=u?.sqm?Math.round(u.sqm*a):null;
 const data={...motor.base,ask:u?null:home?168000:45000,size:a,common:0,value:u?val:235000,monthlyRent:u?u.rent:970};
 const basic=[['ask','Precio solicitado (€)',1],['size',home?'Superficie (m²)':'Superficie fiscal (m²)',1,10000],[home?'houseBudget':'budget','Presupuesto total (€)',1],['common','Cargas y derramas (€)']];
 const dwelling=[['value','Valor tras reforma (€)',1],['monthlyRent','Alquiler mensual (€)',1],['rehab','Reforma (€/m²)']];
 const shop=[['monthly','Alquiler (€/m² al mes)',0.01],['ratio','Interior aprovechable (%)',1,100],['biz','Obra negocio (€/m²)'],['res','Obra vivienda (€/m²)'],['wt','Taller (m²)',1,10000],['mix','Obra taller (€/m²)']];
 const goals=home?[['houseMargin','Margen (%)',0,99],['houseYield','Rentabilidad neta (%)',.1,100]]:[['margin','Margen (%)',0,99],['yield','Rentabilidad neta (%)',.1,100],['exit','Coste de salida (%)',0,99],['realize','Valor de salida sobre tope (%)',1,100]];
 fields('primary',basic.concat(home?dwelling:shop),data);fields('costs',cover,data);fields('terms',goals.concat(rate),data);
 $('hint').textContent=u?(u.adr+' · '+u.ref+' · '+u.district+(u.ite==='Sí'?'\nRevisar ITE y derramas.':'')+(['F','G'].includes(u.cee)?'\nRevisar eficiencia energética.':'')+(home?'\nLas medias de zona son orientativas. Confirma los datos que faltan.':'')):'Ajusta los gastos y el plazo a tu caso. Los precios de obra están expresados antes de imprevistos, honorarios e impuestos.';
 document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.v==='home')===home)));
 calc()
}
function calc(){
 last=null;$('verify').checked=false;$('download').disabled=true;
 const inputs=Array.from($('fields').elements);
 const out=$('result');out.replaceChildren();$('notes').textContent='';
 if(inputs.some(el=>!el.validity.valid)){
  out.textContent='Completa los importes y revisa los campos para ver la comparación.';return
 }
 const raw=Object.fromEntries(inputs.map(i=>[i.name,i.valueAsNumber]));
 const {ask,size,common,value,monthlyRent,...config}=raw;
 const opts={...motor.base,...config};
 if(!home&&opts.margin+opts.exit>=100){out.textContent='El margen y el coste de salida deben sumar menos del 100 %.';return}
 const current={...(unit||{home,ref:'',rc:'',floor:'B',zone:[0,999,999,0,0]}),area:size};
 const own=home?{ask,size,common,value,monthlyRent}:{ask,common,inside:Math.round(size*opts.ratio)/100};
 last={config:opts,own};
 for(const k of planesHB(current)){
  const x=economicHB(motor,current,k,opts,own,null,ask,0);
  const card=document.createElement('article');card.className='card';
  const ok=!x.block&&x.max>ask;
  const badge=x.block?'Revisar uso':!x.max?'Sin encaje':ok?'Bajo el máximo':x.max===ask?'En el límite':'Sobre el máximo';
  const gap=x.block||!x.max?'—':Math.abs(x.gap)<1&&x.gap!==0?x.gap.toFixed(2).replace('.',',')+' €':money(x.gap);
  card.innerHTML=`<div class="line"><h3>${tiposHB[k]}</h3><span class="tag ${ok?'':'amber'}">${badge}</span></div>
  <div class="metric">Precio máximo de compra<strong class="amount">${x.block?'Apartado':money(x.max)}</strong></div>
  <div class="more"><div>Margen<b>${gap}</b></div><div>Inversión total<b>${money(x.allIn)}</b></div><div>Con retraso y sobrecoste<b>${x.block?'—':money(x.stress)}</b></div></div>`;
  out.append(card)
 }
 $('notes').textContent='El último importe es el máximo si la obra cuesta un 10 % más y se retrasa tres meses.'+(home?' El alquiler se valora por su rendimiento neto.':' La conversión parte del supuesto de planta baja y precios protegidos de 2026. Requiere verificar normativa, fachada, régimen y licencia. El taller reduce la superficie de vivienda.')
}
$('fields').oninput=calc;$('fields').onsubmit=e=>e.preventDefault();
$('reset').onclick=()=>init(unit);
function search(){
 const words=$('search').value.split(/\s+/).map(canonHB).filter(Boolean);
 visible=[];
 for(let u of units){
  if(!!u.home!==home)continue;
  if(!words.every(w=>/^\d{1,4}$/.test(w)?u.adr.split(/[^\d]+/).includes(w):canonHB(u.ref+u.adr+u.district+u.fiscal).includes(w)))continue;
  visible.push(u);if(visible.length===100)break
 }
 $('pick').replaceChildren(new Option(visible.length?'Elige una unidad · hasta 100 resultados':'Sin coincidencias',''));
 visible.forEach((u,i)=>$('pick').add(new Option(u.adr+' · '+u.floor+' '+u.unit+' · '+u.area+' m² · '+u.ref,i)));
 if(unit)init()
}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{home=b.dataset.v==='home';init();if(units.length)search()});
$('pick').onchange=()=>init(visible[$('pick').value]||null);
let timer;$('search').oninput=()=>{clearTimeout(timer);timer=setTimeout(search,180)};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];if(!file)return;
 $('mode').textContent='Abriendo el inventario en este dispositivo…';
 try{
  if(file.size>6000000)throw Error();
  const stream=file.stream().pipeThrough(new DecompressionStream('gzip'));
  const chunks=[];let total=0;const reader=stream.getReader();
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>70000000){await reader.cancel();throw Error()}chunks.push(value)}
  const [shops,rows]=JSON.parse(await new Blob(chunks).text());
  if(!Array.isArray(shops)||!Array.isArray(rows)||shops.length+rows.length>300000)throw Error();
  const data=shops.concat(indiceCasas(rows));
  if(!data.length||!data.every(u=>/^59[A-Z0-9]{18}$/.test(u.ref)&&typeof u.adr==='string'&&typeof u.district==='string'&&u.area>0&&(u.home||Array.isArray(u.zone))))throw Error();
  units=data;init();$('lookup').hidden=false;search();
  $('mode').textContent=rows.length.toLocaleString('es-ES')+' viviendas y '+shops.length.toLocaleString('es-ES')+' locales. Selecciona una unidad para sustituir los datos de ejemplo.';
 }catch{$('mode').textContent='No se ha podido abrir el fichero. Selecciona inventario.gz del paquete de HiriBegi.'}
 $('file').value=''
};
$('options').onclick=()=>{
 $('alertState').textContent=!unit?'Para crear un perfil, abre inventario.gz y selecciona una unidad.':!last?'Faltan datos de cálculo.':'Se exportarán los criterios de '+unit.adr+' · '+unit.ref+'.';
 $('verify').disabled=!unit||!last;$('watch').showModal()
};
$('close').onclick=()=>$('watch').close();
$('verify').onchange=()=>$('download').disabled=!$('verify').checked||!last||!unit;
$('download').onclick=()=>{
 if(!last||!unit||!$('verify').checked)return;
 const data={version:1,config:last.config,people:{[unit.ref]:{...last.own,free:home,seen:hoy()}},inform:true};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='criterios.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
};
async function boe(){
 try{
  const res=await fetch('/api/anuncios');if(!res.ok)throw Error();
  const {cases,note,day}=await res.json();
  if(!Array.isArray(cases)||!day)throw Error();
  $('cases').replaceChildren();
  for(const item of cases){
   if(!/^SUB-[A-Z]{2}-\d{4}-\d+$/.test(item.id)||!/^BOE-B-\d{4}-\d+$/.test(item.boe))continue;
   const node=document.createElement('div');node.className='case';
   node.innerHTML=`<b>${item.id}</b><span></span><a target="_blank" rel="noopener" href="https://www.boe.es/diario_boe/txt.php?id=${item.boe}">Anuncio ↗</a><a target="_blank" rel="noopener" href="https://subastas.boe.es/ds.php?id=${item.id}">Revisar lote ↗</a>`;
   node.querySelector('span').textContent=item.seen.split('-').reverse().join('/');$('cases').append(node)
  }
  if(!$('cases').childElementCount)$('cases').textContent='Sin coincidencias en los sumarios consultados.';
  $('state').textContent='Consulta del '+day.split('-').reverse().join('/')+' · '+note;
 }catch{$('cases').textContent='La consulta automática no está disponible. Puedes abrir el portal de subastas para comprobar las convocatorias.'}
}
init();boe();

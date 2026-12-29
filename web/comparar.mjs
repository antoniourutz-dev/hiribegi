import {brief,understand,levels,euros,dictation} from './encargo.mjs';
import {tariffs,defaults} from './mediciones.mjs';
import {law,pgou,rehab,dim} from './habitabilidad.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';');
const costRef='https://bilbaoreforma.es/blog/precio-reforma-integral-vitoria';
const timeRef='https://reformeria.com/reformas/vitoria/integral';
const link=(url,word)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${word} ↗</a>`;
const list=arr=>'<ul>'+arr.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
export const costLine=c=>euros(c.lo)+' – '+euros(c.hi);
export const timeLine=c=>c.from+'–'+c.to+' semanas';
export function badge(v){
 const a=v.audit;
 return a.issues.length?'Revisar · '+a.issues.length:v.match.length?'Alternativa parcial':v.risk?'Revisar límites':a.pending.some(s=>s.startsWith('No consta'))?'Falta la entrada':'Sin alertas de cálculo'
}
export function details(o){
 const c=o.cost,a=o.audit;
 const aspect=o.match.length?`<div class="flag">Encargo parcial. ${esc(o.match.join(' · '))}</div>`:'';
 const links=[link(law,'Decreto 80/2022'),link(rehab,'Rehabilitación'),link(pgou,'PGOU 2026')].join(' · ');
 return `<section class="study">
 ${o.program?'<p class="programme">'+esc(o.program)+'</p>':''}${aspect}
 <div class="expense"><b>${costLine(c)}</b><span>${timeLine(c)} de obra</span></div>
 <small>Reforma integral · Sin IVA · Gama ${levels[c.level].toLowerCase()}</small>
 ${o.limit?`<div class="${o.risk?'flag':'okNote'}">${esc(o.limit)}</div>`:''}
 <details class="expenseDetail"><summary>Coste y plazo por partidas</summary>
 ${c.lines.filter(r=>r.qty>.001).map(r=>`<div class="money"><span>${tariffs[r.key][0]}<small>${dim(r.qty)} × ${dim(r.price)} ${tariffs[r.key][1]}</small></span><b>${euros(r.cost)}</b></div>`).join('')}
 <div class="money"><span>Imprevistos</span><b>${euros(c.reserve)}</b></div>
 <div class="money"><strong>Estimación central</strong><b>${euros(c.mid)}</b></div>
 <button data-g="rates" class="wide">Editar precios y ritmo</button>
 <p>Referencia para Vitoria, 2026. Se mide toda la planta entre ejes. Se suponen instalaciones y acabados nuevos, equipamiento de cocina y baños, y renovación de las puertas interiores. Las zonas húmedas se comparan por proximidad.</p>
 <p>El intervalo aplica −16 % y +21 % al escenario central. No incluye IVA, muebles sueltos, ventanas, refuerzos estructurales, honorarios ni tasas.</p>
 <h3>Obra efectiva</h3>
 ${c.phases.map(([n,v])=>`<div class="money"><span>${n}</span><b>${dim(v)} sem.</b></div>`).join('')}
 <p>Fases consecutivas orientativas, con un margen de −16 % a +26 % y redondeo a semanas completas. Aparte quedan proyecto, permisos, suministros y esperas.</p>
 <p>Modelo propio contrastado con referencias comerciales de ${link(costRef,'costes')} y ${link(timeRef,'plazos')}. Solicita presupuestos antes de contratar.</p>
 </details>
 <details class="auditDetail"><summary class="${a.issues.length?'attention':''}">Habitabilidad · ${a.issues.length?a.issues.length+' por revisar':'sin alertas de cálculo'}</summary>
 <p>Vivienda existente en Euskadi · ${dim(a.total)} m² útiles estimados. Se contrastan objetivos del anexo I, apartados I-B.2 a I-B.4. No es una certificación. La aplicación en rehabilitación depende de lo preexistente y del alcance de la intervención.</p>
 ${a.issues.length?'<b>Incidencias en el plano</b>'+list(a.issues):''}
 <b>Superficie útil / objetivo</b>
 ${a.sizes.map((r,i)=>`<div class="money"><span>${i+1}. ${esc(r.name)}</span><b>${dim(r.size)} / ${r.required?dim(r.required):'—'} m²</b></div>`).join('')}
 <p>Se descuenta medio espesor de muro por lado y los pilares. Dormitorios con almacenaje interior previsto. Las figuras de encaje se prueban alineadas con los ejes. Una estancia oblicua puede admitir otros giros.</p>
 <b>Pendiente de comprobación</b>${list(a.pending)}
 <p>${links}</p>
 </details>
 <small>Preestudio orientativo. Falta la comprobación técnica.</small>
 </section>`
}
export function promptPanel(d,{run,update,read,exit}){
 const panel=d.querySelector('.briefPanel'),$=s=>panel.querySelector(s);
 let memo='',stop,locked=false;
 const close=()=>{
  stop?.();stop=null;panel.hidden=true;
  for(const node of d.querySelectorAll('.gContent,.gOptions,.gTop'))node.inert=false;
  d.querySelector('[data-g=brief]')?.focus()
 };
 function shell(title,html){
  for(const node of d.querySelectorAll('.gContent,.gOptions,.gTop'))node.inert=true;
  panel.innerHTML=`<form class="briefCard"><div class="briefHead"><h2>${title}</h2><button type="button" class="briefClose" aria-label="Cerrar panel">×</button></div>${html}</form>`;
  panel.hidden=false;$('.briefClose').onclick=close
 }
 function show(){
  shell('¿Cómo quieres tu casa?',`<p>Describe tu reforma. Se respetan la fachada, los huecos exteriores y los pilares del dibujo.</p>
  <div class="speak"><label for="order">Tu encargo</label><button type="button" id="listen" aria-pressed="false">Dictar</button></div>
  <textarea id="order" maxlength="500" rows="4" placeholder="Dos dormitorios, un baño y cocina abierta al salón. Hasta 75.000 euros en 12 semanas."></textarea>
  <small id="dictate" role="status">El dictado puede procesarse en el servicio de voz del navegador. HiriBegi no graba el audio.</small>
  <h3>Probar un ejemplo</h3><div class="quickRequests">
  <button type="button" data-preset="Dos dormitorios, un baño y cocina abierta al salón, hasta 75.000 euros en doce semanas.">Dos dormitorios y cocina abierta</button>
  <button type="button" data-preset="Un dormitorio, un despacho y un baño con cocina separada, estilo natural.">Trabajar desde casa</button>
  <button type="button" data-preset="Tres dormitorios, dos baños, cocina abierta y acabados de gama media.">Tres dormitorios y dos baños</button></div>
  <h3>Lo que se aplicará</h3><div class="understood" aria-live="polite"></div><p class="explain"></p>
  <small>Se interpretan cantidades, tipo de cocina, despacho, puertas amplias, tabiques, estilo, gama, tope sin IVA y semanas. Revisa lo entendido.</small>
  <div class="formActions"><button type="button" id="resetRequest">Restablecer</button><button type="submit" class="hot" id="generate">Generar en 3D →</button></div>
  <div role="status" id="generating"></div>`);
  const input=$('#order');
  input.value=memo;
  const refresh=()=>{
   memo=input.value;
   const {target,warnings}=understand(memo),entries=brief(target);
   $('.understood').innerHTML=entries.map(t=>'<span>'+esc(t)+'</span>').join('');
   $('.explain').textContent=warnings.join(' ')||(!entries.length?'Escribe una petición concreta o elige un ejemplo.':'');
   $('#generate').disabled=!entries.length
  };
  stop=dictation(input,$('#listen'),$('#dictate'),refresh);
  input.oninput=refresh;
  for(const b of panel.querySelectorAll('[data-preset]'))b.onclick=()=>{stop();input.value=b.dataset.preset;refresh()};
  $('#resetRequest').onclick=()=>{stop();memo='';exit();close()};
  $('form').onsubmit=async e=>{
   e.preventDefault();if(locked||$('#generate').disabled)return;
   stop();locked=true;const buttons=[...panel.querySelectorAll('button,textarea')];buttons.forEach(b=>b.disabled=true);
   $('#generating').textContent='Midiendo espacios y comparando alternativas…';
   try{await run(understand(input.value).target);close()}
   catch(err){buttons.forEach(b=>b.disabled=false);refresh();$('#generating').textContent=err.message}
   finally{locked=false}
  };
  refresh();input.focus()
 }
 function rates(){
  const data=read();
  shell('Ajustar estimaciones',`<p>Precios base de gama media sin IVA. Se aplican a las tres alternativas de esta comparación. El 100 % corresponde al ritmo de obra de referencia.</p>
  <div class="ratesGrid">${Object.entries(tariffs).map(([k,[name,unit,def,min,max]])=>`<label>${name} · ${unit}<input type="number" step="any" name="${k}" required min="${min}" max="${max}" value="${data[k]}"></label>`).join('')}</div>
  <small>En gama básica se aplica un factor 0,78 y en alta 1,41, salvo en demolición y traslados. La gama alta añade un 16 % al tiempo central.</small>
  <div class="formActions"><button type="button" id="revert">Por defecto</button><button class="hot">Recalcular</button></div>`);
  $('#revert').onclick=()=>{for(const [k,v] of Object.entries(defaults()))$('form').elements[k].value=v};
  $('form').onsubmit=e=>{e.preventDefault();const obj=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]));update(obj);close()};
  $('input').focus()
 }
 return {show,rates,close,get open(){return !panel.hidden},get locked(){return locked}}
}

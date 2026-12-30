import {directions as keys} from './movimiento.mjs';
import {makeView} from './maqueta.mjs';
import {design,original,inspect} from './diseno.mjs';
import {compute} from './trazo.mjs';
import {uses} from './interior.mjs';
import {defaults} from './mediciones.mjs';
import {brief} from './encargo.mjs';
import {promptPanel,details,costLine,timeLine,badge} from './comparar.mjs';
import {palettes} from './muebles.mjs';

const esc=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';');
const fmt=n=>n.toLocaleString('es-ES',{maximumFractionDigits:1});
function map(g){
 const b=g.box,t=.025*Math.max(b.w,b.d);
 return `<svg viewBox="${b.x-t} ${b.y-t} ${b.w+t*2} ${b.d+t*2}" aria-hidden="true">
 ${g.rooms.map((r,i)=>`<path data-zone="${i}" d="M${r.poly.join('L')}Z" fill="#ffffff"/>`).join('')}
 ${g.walls.map(e=>`<path d="M${e.a}L${e.b}" stroke="#34584c" stroke-width="${t*.5}"/>`).join('')}
 <g id="eye"><path d="M0 0L1 -.6L1 .6Z" fill="#247a69" opacity=".3"/><circle r=".24" fill="#f2ae54" stroke="#15433a" stroke-width=".08"/></g></svg>`
}
export function gallery(root,plan,accept,ask=false,visit=false,onClose=null,book=null){
 const d=document.createElement('dialog');d.className='gallery';d.setAttribute('aria-label','Reformas en 3D');
 root.append(d);
 d.innerHTML='<div class="preparing">Preparando las distribuciones y el mobiliario…</div>';
 d.showModal();
 let view,all,ix=0,walk=false,shown=true,person=-1;
 const before=compute(plan),measured=compute(uses(plan).p);
 let panel,rates=defaults(),target={},showBase=false;
 const pause=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 const $=s=>d.querySelector(s),btn=(k,label,cls='')=>`<button data-g="${k}" class="${cls}">${label}</button>`;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let animate=!reduced;
 try{if(!reduced)animate=localStorage.getItem('hiribegi:efecto')!=='off'}catch{}
 const clear=()=>view?.stop();
 const close=()=>{panel?.close();clear();window.removeEventListener('blur',clear);view?.destroy();if(d.open)d.close();d.remove();if(onClose)queueMicrotask(onClose)};
 d.oncancel=e=>{e.preventDefault();if(panel?.open){if(!panel.locked)panel.close();return}close()};
 window.addEventListener('blur',clear);
 function render(){
  const o=all[ix],g=o.g;
  $('.gOptions').innerHTML=all.map((v,i)=>btn('pick'+i,`<em>0${i+1}</em><span>${esc(v.title)}<small>${costLine(v.cost)}</small><small>${timeLine(v.cost)}</small><small class="grade ${v.audit.issues.length||v.match.length||v.risk?'caution':''}">${badge(v)}</small></span>`,ix===i?'chosen':'')).join('');
  $('.gBrief').textContent=brief(target).join(' · ');
  $('.gBrief').hidden=!brief(target).length;
  $('.gSide').scrollTop=0;
  $('.gConfirm p').textContent=(o.audit.issues.length?'Hay incidencias de habitabilidad. ':o.match.length?'La propuesta es parcial. ':'')+'Se actualizarán el plano y el ambiente. Si estás editando un proyecto de Supabase, se sincronizará el cambio. Puedes deshacerlo. La propuesta requiere comprobación técnica.';
  $('[data-g=base]').textContent='Ver original';
  for(const k of ['hide','visit','choose'])$('[data-g='+k+']').disabled=false;
  showBase=false;
  $('.gTitle').textContent=o.title;
  $('.gMeta').textContent=fmt(g.area)+' m²  ·  '+g.rooms.length+' estancias  ·  '+o.items.length+' piezas';
  $('.gDetails').innerHTML=`<h2>${esc(o.title)}</h2>${details(o)}<p>${esc(o.text)}</p>
   <div class="palette">${palettes[o.style].map(k=>`<i style="background:${k}"></i>`).join('')}<span>${o.style}</span></div>
   ${o.notes.map(note=>'<p class="notice">'+esc(note)+'</p>').join('')}
   <h3>Visitar estancias</h3><div class="jumpList">${g.rooms.map((r,i)=>btn('jump'+i,esc(r.n.name)+'<span>'+fmt(r.size)+' m² ↗</span>')).join('')}</div>
   <p class="localNote">Simulación orientativa. Antes de hacer obra, verifica medidas, estructura, instalaciones y normativa.</p>`;
  $('.tinyMap').innerHTML=map(g);
  $('[data-g=hide]').textContent=shown?'Ocultar muebles':'Mostrar muebles';
  $('[data-g=replay]').disabled=!shown||reduced||!o.items.length;
  $('.magicLine input').checked=animate;
  $('.magicLine input').disabled=reduced;
  $('.gHint').textContent=walk?'Arrastra para mirar · Usa las flechas o WASD':'Arrastra para girar · Rueda para acercar';
  $('.gConfirm').hidden=true
 }
 function play(){
  clear();
  if(walk)leave();
  render();const o=all[ix];
  view.build(o.p,o.g,o.items);
  if(animate){view.rise();if(shown)view.magic()}
 }
 function update(i,cam){
  const g=all[ix].g,scale=Math.max(g.box.w,g.box.d)/9;
  if(i>=0&&i!==person){
   person=i;$('.gTitle').textContent=g.rooms[i].n.name;
   $('.gMeta').textContent=fmt(g.rooms[i].size)+' m²  ·  '+all[ix].title;
   d.querySelectorAll('[data-zone]').forEach((el,k)=>el.setAttribute('fill',k===i?'#afe6cf':'#f9f8ef'));
   d.querySelectorAll('.jumpList button').forEach((el,k)=>el.classList.toggle('chosen',k===i))
  }
  $('#eye').setAttribute('transform',`translate(${cam.x} ${cam.z}) rotate(${cam.yaw*180/Math.PI}) scale(${scale})`)
 }
 function enter(i,full=false){
  if(i==null){const r=all[ix].g.rooms.findIndex(r=>['live','day'].includes(r.n.kind));i=Math.max(0,r)}
  if(showBase)play();
  if(!walk){
   d.classList.toggle('immersive',full);
   $('[data-g=expand]').textContent=full?'Ver panel':'Ampliar';$('[data-g=expand]').setAttribute('aria-pressed',String(full));
   walk=true;person=-1;d.classList.add('walking');view.walk(true,update,i);
   $('.gHint').textContent='Arrastra para mirar · Mueve con las flechas o WASD'
  }else view.jump(i);
  $('.gView').focus({preventScroll:true})
 }
 function leave(){
  clear();walk=false;d.classList.remove('walking','immersive');view.walk(false);render()
 }
 d.onkeydown=e=>{
  if(panel?.open)return;
  const k=keys[e.key.toLowerCase()];
  if($('.gConfirm')&&!$('.gConfirm').hidden){if(e.key==='Escape'){e.preventDefault();$('.gConfirm').hidden=true}return}
  if(walk&&e.key==='Escape'){e.preventDefault();leave();return}
  if(!walk||!k||e.metaKey||e.altKey||e.ctrlKey)return;
  e.preventDefault();view.press(k)
 };
 d.onkeyup=e=>view?.release(keys[e.key.toLowerCase()]);
 d.onpointerdown=e=>{
  const b=e.target.closest('[data-move]');if(!b)return;
  e.preventDefault();b.setPointerCapture(e.pointerId);view.press(b.dataset.move)
 };
 d.addEventListener('lostpointercapture',e=>view?.release(e.target.dataset.move));
 d.addEventListener('click',e=>{
  const a=e.target.closest('button[data-g]')?.dataset.g;
  if(!a)return;
  if(a==='close')return close();
  if(a==='brief'||a==='rates'){
   clear();if(showBase)play();
   return a==='brief'?panel.show():panel.rates()
  }
  if(a==='base'){
   if(showBase)return play();
   showBase=true;view.build(plan,before,[]);
   if(animate)view.rise();
   $('.gTitle').textContent='Plano original';
   $('.gMeta').textContent='Antes de la reforma · Sin muebles';
   $('[data-g=base]').textContent='Volver a la propuesta';
   for(const k of ['hide','visit','choose','replay'])$('[data-g='+k+']').disabled=true;
   return
  }
  if(a.startsWith('pick')){ix=+a.slice(4);play()}
  if(a.startsWith('jump'))enter(+a.slice(4));
  if(a==='visit')enter();
  if(a==='expand'){
   const on=d.classList.toggle('immersive');
   const b=$('[data-g=expand]');b.textContent=on?'Ver panel':'Ampliar';
   b.setAttribute('aria-pressed',String(on))
  }
  if(a==='leave')leave();
  if(a==='near'||a==='far')view.scale(a==='near'?1.16:.86);
  if(a==='fit')view.reset();
  if(a==='hide'){
   shown=!shown;view.display(shown);render();if(shown&&animate)view.magic()
  }
  if(a==='replay')view.magic();
  if(a==='choose'){clear();$('.gConfirm').hidden=false;$('[data-g=cancel]').focus()}
  if(a==='cancel')$('.gConfirm').hidden=true;
  if(a==='accept'){const chosen=all[ix].p;close();accept(chosen)}
 });
 d.onchange=e=>{if(!e.target.matches('.magicLine input'))return;
  animate=e.target.checked;try{localStorage.setItem('hiribegi:efecto',animate?'on':'off')}catch{}
  if(showBase)return;
  if(animate&&shown)view.magic();else view.display(shown)
 };
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!d.open)return;
  try{
   all=original(plan,rates);
   d.innerHTML=`<div class="gTop">${btn('close','← Plano')}<b>Reformas en 3D</b><span>${fmt(all[0].g.area)} m²</span>${btn('brief','<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0014 0v-2m-7 9v3"/></svg>Pide tu reforma','requestBtn')}${btn('choose','Usar propuesta','mint')}</div>
   <div class="gOptions"></div>
   <div class="gContent">
    <div class="gView" tabindex="0">
     <canvas class="gCanvas" aria-label="Vivienda amueblada en 3D"></canvas><canvas class="spark" aria-hidden="true"></canvas>
     <div class="gBadge"><strong class="gTitle"></strong><small class="gMeta"></small></div>
     <div class="tinyMap"></div>${btn('expand','Ampliar')}
     <div class="gZoom">${btn('base','Ver original')+btn('near','+')+btn('far','−')+btn('fit','Centrar')}</div>
     <div class="gDock">${btn('visit','Entrar en la vivienda →','hot')+btn('replay','✦ Repetir magia')+btn('leave','← Maqueta','hot')}</div>
     <div class="pad">${[['turnL','↶','Girar a la izquierda'],['up','↑','Avanzar'],['turnR','↷','Girar a la derecha'],['left','←','Izquierda'],['down','↓','Retroceder'],['right','→','Derecha']].map(([k,t,label])=>`<button data-move="${k}" aria-label="${label}">${t}</button>`).join('')}</div>
     <div class="gHint"></div>
    </div>
    <div class="gSide"><div class="gBrief"></div><div class="gMagic"><label class="magicLine"><input type="checkbox">Aparición mágica${reduced?' · movimiento reducido':''}</label>${btn('hide','Ocultar muebles')}</div><div class="gDetails"></div></div>
   </div>
   <div class="briefPanel" hidden></div><div class="gConfirm" hidden><div><h2>¿Usar esta distribución?</h2><p>Se actualizarán el plano y el ambiente. Si estás editando un proyecto de Supabase, se sincronizará el cambio. Puedes deshacerlo.</p><div class="row">${btn('cancel','Cancelar')+btn('accept','Usar en mi plano','hot')}</div></div></div>`;
   panel=promptPanel(d,{
    async run(request){
     await pause();
     const answers=await design(plan,request,rates,pause);
     target=request;all=answers;ix=0;play()
    },
    read:()=>rates,
    update(next){
     rates=next;for(const o of all)inspect(measured,o,target,rates);
     render();$('.expenseDetail').open=true
    },
    exit(){target={};all=original(plan,rates);ix=0;play()}
   });
   view=makeView($('.gCanvas'),$('.spark'),book);
   if(visit){
    render();const o=all[ix];view.build(o.p,o.g,o.items,true);
    enter(null,true)
   }else{play();$('.gView').focus();if(ask)panel.show()}
  }catch(error){d.innerHTML='<div class="preparing">'+esc(error.message||'Revisa la geometría del plano.')+btn('close','Volver al plano')+'</div>'}
 }));
 return close
}

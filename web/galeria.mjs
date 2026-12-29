import {makeView} from './maqueta.mjs';
import {variants} from './reforma.mjs';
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
export function gallery(root,plan,accept){
 const d=document.createElement('dialog');d.className='gallery';d.setAttribute('aria-label','Reformas en 3D');
 root.append(d);
 d.innerHTML='<div class="preparing">Preparando las distribuciones y el mobiliario…</div>';
 d.showModal();
 let view,all,ix=0,walk=false,shown=true,frame,at,person=-1;
 const held=new Set();
 const $=s=>d.querySelector(s),btn=(k,label,cls='')=>`<button data-g="${k}" class="${cls}">${label}</button>`;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let animate=!reduced;
 try{if(!reduced)animate=localStorage.getItem('hiribegi:efecto')!=='off'}catch{}
 const clear=()=>{held.clear();cancelAnimationFrame(frame);frame=0};
 const close=()=>{clear();window.removeEventListener('blur',clear);view?.destroy();if(d.open)d.close();d.remove()};
 d.oncancel=e=>{e.preventDefault();close()};
 window.addEventListener('blur',clear);
 function render(){
  const o=all[ix],g=o.g;
  $('.gOptions').innerHTML=all.map((v,i)=>btn('pick'+i,`<em>0${i+1}</em><span>${v.title}<small>${v.g.rooms.length} est. · ${v.items.length} muebles</small></span>`,ix===i?'chosen':'')).join('');
  $('.gTitle').textContent=o.title;
  $('.gMeta').textContent=fmt(g.area)+' m²  ·  '+g.rooms.length+' estancias  ·  '+o.items.length+' piezas';
  $('.gDetails').innerHTML=`<h2>${o.title}</h2><p>${o.text}</p>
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
  if(animate&&shown)view.magic()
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
 function enter(i=0){
  if(!walk){
   walk=true;person=-1;d.classList.add('walking');view.walk(true,update);
   $('.gHint').textContent='Arrastra para mirar · Mueve con las flechas o WASD'
  }
  view.jump(i);
  $('.gView').focus({preventScroll:true})
 }
 function leave(){
  clear();walk=false;d.classList.remove('walking');view.walk(false);render()
 }
 function tick(t){
  if(!walk||!held.size){frame=0;return}
  const dt=Math.min(.09,(t-at)/1000);at=t;
  const dir=(a,b)=>Number(held.has(a))-Number(held.has(b));
  view.move(dir('up','down')*dt*1.72,dir('right','left')*dt*1.55,dir('turnR','turnL')*dt*1.9);
  frame=requestAnimationFrame(tick)
 }
 function press(k){held.add(k);if(!frame){at=performance.now()-30;frame=requestAnimationFrame(tick)}}
 function release(k){if(held.delete(k)&&!held.size&&frame){tickOnce(k);clear()}}
 function tickOnce(k){view.move(k==='up'?.048:k==='down'?-.048:0,k==='right'?.048:k==='left'?-.048:0,k==='turnR'?.06:k==='turnL'?-.06:0)}
 const keys={w:'up',s:'down',a:'left',d:'right',arrowup:'up',arrowdown:'down',arrowleft:'turnL',arrowright:'turnR'};
 d.onkeydown=e=>{
  const k=keys[e.key.toLowerCase()];
  if($('.gConfirm')&&!$('.gConfirm').hidden){if(e.key==='Escape'){e.preventDefault();$('.gConfirm').hidden=true}return}
  if(walk&&e.key==='Escape'){e.preventDefault();leave();return}
  if(!walk||!k)return;
  e.preventDefault();press(k)
 };
 d.onkeyup=e=>release(keys[e.key.toLowerCase()]);
 d.onpointerdown=e=>{
  const b=e.target.closest('[data-move]');if(!b)return;
  e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.move)
 };
 d.addEventListener('lostpointercapture',e=>release(e.target.dataset.move));
 d.addEventListener('click',e=>{
  const a=e.target.closest('button[data-g]')?.dataset.g;
  if(!a)return;
  if(a==='close')return close();
  if(a.startsWith('pick')){ix=+a.slice(4);play()}
  if(a.startsWith('jump'))enter(+a.slice(4));
  if(a==='visit')enter();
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
  if(animate&&shown)view.magic();else view.display(shown)
 };
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!d.open)return;
  try{
   all=variants(plan);
   d.innerHTML=`<div class="gTop">${btn('close','← Plano')}<b>Reformas en 3D</b><span>${fmt(all[0].g.area)} m²</span>${btn('choose','Usar propuesta','mint')}</div>
   <div class="gOptions"></div>
   <div class="gContent">
    <div class="gView" tabindex="0">
     <canvas class="gCanvas" aria-label="Vivienda amueblada en 3D"></canvas><canvas class="spark" aria-hidden="true"></canvas>
     <div class="gBadge"><strong class="gTitle"></strong><small class="gMeta"></small></div>
     <div class="tinyMap"></div>
     <div class="gZoom">${btn('near','+')+btn('far','−')+btn('fit','Centrar')}</div>
     <div class="gDock">${btn('visit','Entrar en la vivienda →','hot')+btn('replay','✦ Repetir magia')+btn('leave','← Maqueta','hot')}</div>
     <div class="pad">${[['turnL','↶','Girar a la izquierda'],['up','↑','Avanzar'],['turnR','↷','Girar a la derecha'],['left','←','Izquierda'],['down','↓','Retroceder'],['right','→','Derecha']].map(([k,t,label])=>`<button data-move="${k}" aria-label="${label}">${t}</button>`).join('')}</div>
     <div class="gHint"></div>
    </div>
    <div class="gSide"><div class="gMagic"><label class="magicLine"><input type="checkbox">Aparición mágica${reduced?' · movimiento reducido':''}</label>${btn('hide','Ocultar muebles')}</div><div class="gDetails"></div></div>
   </div>
   <div class="gConfirm" hidden><div><h2>¿Usar esta distribución?</h2><p>Se actualizarán el plano y el ambiente. Si estás editando un proyecto de Supabase, se sincronizará el cambio. Puedes deshacerlo.</p><div class="row">${btn('cancel','Cancelar')+btn('accept','Usar en mi plano','hot')}</div></div></div>`;
   view=makeView($('.gCanvas'),$('.spark'));play();$('.gView').focus()
  }catch(error){d.innerHTML='<div class="preparing">'+esc(error.message||'Revisa la geometría del plano.')+btn('close','Volver al plano')+'</div>'}
 }));
 return close
}

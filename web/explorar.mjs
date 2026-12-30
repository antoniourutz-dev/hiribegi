import {cameras,moments,finishes} from './espacio.mjs';
const ink=`
 :host{position:absolute;inset:0;pointer-events:none;z-index:6;container-type:size;color:#153333;font:600 13px/1.35 system-ui,sans-serif}
 *{box-sizing:border-box}
 .toolbar{position:absolute;top:15px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:3px;padding:4px;background:#102e2be8;box-shadow:0 3px 14px #0002;border-radius:16px;pointer-events:auto}
 button{appearance:none;display:flex;gap:7px;align-items:center;justify-content:center;min-height:37px;padding:7px 12px;color:#fffcf6;border:0;border-radius:12px;cursor:pointer;font:inherit;white-space:nowrap;background:transparent;touch-action:manipulation}
 button:hover{background:#ffffff21}button:focus-visible{outline:2px solid #e8ab57;outline-offset:1px}
 button[aria-expanded=true]{background:#faf4db;color:#183f36}
 svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
 .menu{position:absolute;pointer-events:auto;top:68px;left:50%;transform:translateX(-50%);width:min(310px,95%);background:#fffef9fa;border-radius:18px;box-shadow:0 9px 45px #102f3438;padding:14px;max-height:calc(100% - 79px);overflow:auto;overscroll-behavior:contain}
 .menu h3{display:flex;align-items:center;justify-content:space-between;font-size:15px;margin:0 0 6px;padding:0 5px}
 .menu button{color:#193f38;justify-content:space-between;width:100%;margin-top:3px;background:#f0f3ed}
 .menu button[aria-pressed=true]{color:white;background:#165e50}
 .menu button:hover{box-shadow:inset 0 0 0 1px #297665}
 .menu h3 button{background:transparent;justify-content:center;margin:0;padding:1px;width:32px;min-height:32px;font-size:20px}
 .menu small{display:block;color:#567169;line-height:1.48;font-weight:450;font-size:12px;margin:9px 6px 0}
 .menu button b{font-size:11px;font-weight:600;opacity:.81;overflow:hidden;text-overflow:ellipsis}
 .menu[hidden],output:empty{display:none}
 output{position:absolute;left:50%;bottom:113px;transform:translateX(-50%);max-width:90%;text-align:center;padding:9px 13px;border-radius:11px;background:#102e2be5;color:white;box-shadow:0 3px 12px #0002}
 @container (max-width:680px){
  .toolbar{top:105px}button{padding:7px 10px}.menu{top:155px;max-height:calc(100% - 163px)}
  .menu:not([hidden]){z-index:4}
 }
 @container (max-width:680px) and (max-height:500px){
  .toolbar{top:98px}.menu{top:4px;max-height:calc(100% - 8px);width:min(336px,98%)}.menu button{min-height:32px}
 }
 @container (max-height:310px){.toolbar{top:10px}.menu{top:2px;max-height:calc(100% - 4px)}}
`;
const icons=[
 '<rect x="2" y="6" width="20" height="15" rx="4"/><circle cx="12" cy="13" r="4"/><path d="M7 6l2-3h6l2 3"/>',
 '<path d="M9 18c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9ZM9 21h6M10 11l2 2 2-2"/>',
 '<path d="M3 11l9-8 9 8v10H3zM10 21v-7h4v7"/>'
];
const labels=['Vista','Luz','Casa'];
export function controls(canvas,g,state,options){
 const host=document.createElement('div');host.className='hbExplorer';
 canvas.parentElement.append(host);
 const dom=host.attachShadow({mode:'open'});
 dom.innerHTML=`<style>${ink}</style><nav class="toolbar" aria-label="Controles de la visita">${labels.map((v,i)=>`<button data-tab="${i}" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[i]}</svg>${v}</button>`).join('')}</nav><section class="menu" hidden></section><output role="status"></output>`;
 const menu=dom.querySelector('.menu'),status=dom.querySelector('output');
 let tab=-1,delay,last=-1,was=null;
 const notices=message=>{status.textContent=message;clearTimeout(delay);delay=setTimeout(()=>{status.textContent=''},1950)};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const btn=(act,text,sub='',yes=null)=>`<button data-act="${act}"${yes==null?'':' aria-pressed="'+yes+'"'}>${esc(text)}<b>${esc(sub)}</b></button>`;
 function draw(){
  [...dom.querySelectorAll('[data-tab]')].forEach((b,i)=>b.setAttribute('aria-expanded',tab===i));
  menu.hidden=tab<0;
  if(tab<0)return;
  clearTimeout(delay);status.textContent='';
  const i=state.room,r=state.rooms[i],name=g.rooms[i]?.n.name||'Interior';
  last=i;
  let html=`<h3>${esc(tab===0?'Cámara':name)}<button data-act="close" aria-label="Cerrar">×</button></h3>`;
  if(tab===0){
   html+=cameras.map((s,k)=>btn('cam'+k,s,state.camera===k?'Activa':'',state.camera===k)).join('');
   if(options.gl)html+=btn('hd','Detalle al parar',state.hd?'Alto':'Ligero',state.hd);
   html+='<small>Arrastra para mirar. Usa las flechas para girar y avanzar.'+(options.gl?' Desde arriba puedes seleccionar una estancia.':'')+'</small>'
  }else if(tab===1){
   html+=moments.map((s,k)=>btn('time'+k,s,'',state.time===k)).join('');
   html+=btn('light','Luz de la estancia',r.light?'Encendida':'Apagada',r.light);
   if(state.windows(i))html+=btn('blind','Persianas',r.blind?'Bajadas':'Subidas',r.blind);
   html+='<small>La escena de luz es una simulación.'+(options.gl?' También puedes tocar una ventana o una lámpara.':'')+'</small>'
  }else{
   if(options.gl){
    html+=btn('floor','Cambiar suelo',finishes[r.floor]);
    if(options.textiles(i))html+=btn('fabric','Cambiar tapicería',['Original','Lino','Arcilla','Azul'][r.fabric])
   }
   for(const d of state.nearby(i)){
    const to=d.a===i?d.b:d.a;
    html+=btn('door'+state.doors.indexOf(d),state.closed.has(d.h)?'Abrir puerta':'Cerrar puerta',g.rooms[to]?.n.name||'Interior')
   }
   html+=btn('reset','Restaurar visita');
   html+='<small>Prueba los cambios en esta visita. El plano guardado se conserva.</small>'
  }
  if(!options.gl)html+='<small>Vista simplificada sin WebGL 2.</small>';
  menu.innerHTML=html;menu.scrollTop=0
 }
 function close(){tab=-1;draw();(canvas.closest('[tabindex]')||canvas).focus({preventScroll:true})}
 function change(action,index=state.room,world=false){
  const r=state.rooms[index];
  if(!r)return;
  if(action==='close'){close();return}
  let note='';
  if(action.startsWith('cam')){state.camera=Number(action.slice(3));note=cameras[state.camera];close()}
  else if(action.startsWith('time')){
   state.time=Number(action.slice(4));for(const q of state.rooms)q.light=state.time===2;
   note=moments[state.time]
  }else if(action==='light'){r.light=!r.light;note=r.light?'Luz encendida':'Luz apagada'}
  else if(action==='blind'){r.blind=!r.blind;note=r.blind?'Persianas bajadas':'Persianas subidas'}
  else if(action==='floor'){r.floor=(r.floor+1)%4;note='Suelo · '+finishes[r.floor]}
  else if(action==='fabric'){r.fabric=(r.fabric+1)%4;note='Tapicería · '+['Original','Lino','Arcilla','Azul'][r.fabric]}
  else if(action==='hd'){state.hd=!state.hd;note=state.hd?'Detalle alto':'Detalle ligero'}
  else if(action==='reset'){state.reset();note='Visita restaurada'}
  else if(action.startsWith('door')){
   const d=state.doors[Number(action.slice(4))];
   if(!d)return;
   if(!state.toggle(d,options.eye())){notices('Aléjate del marco para cerrar');close();return}
   note=state.closed.has(d.h)?'Puerta cerrada':'Puerta abierta'
  }else return;
  if(world||action==='reset')close();
  state.rev++;options.update();
  if(tab<0)notices(note);else{const y=menu.scrollTop;draw();menu.scrollTop=y;menu.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true})}
 }
 dom.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();options.stop();
  if(b.dataset.tab!=null){const t=+b.dataset.tab;tab=tab===t?-1:t;draw()}
  else if(b.dataset.act)change(b.dataset.act)
 });
 dom.addEventListener('keydown',e=>{if(e.key==='Escape'&&tab!==-1){close();e.stopPropagation();e.preventDefault()}});
 function start(e){was=[e.clientX,e.clientY];if(tab!==-1){close();was=null}}
 function end(e){
  if(!options.gl||!was||Math.hypot(was[0]-e.clientX,was[1]-e.clientY)>5)return;
  was=null;
  const b=canvas.getBoundingClientRect();
  const hit=options.hit((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);
  if(hit?.jump!=null){options.jump(hit.jump);return}
  if(hit?.action)change(hit.action,hit.index,true);
  else notices('Usa Casa para probar cambios')
 }
 canvas.addEventListener('pointerdown',start);canvas.addEventListener('pointerup',end);
 return {update(i){if(i>=0){state.room=i;if(last!==i&&tab!==-1)draw()}},close,destroy(){clearTimeout(delay);canvas.removeEventListener('pointerdown',start);canvas.removeEventListener('pointerup',end);host.remove()}}
}

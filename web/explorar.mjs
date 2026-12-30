import {applyLook,takeLook,fabrics,paints,schemes} from './ambientes.mjs';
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
 .menu .caption{display:block;color:#567169;margin:13px 3px 6px;font-size:12px}
 .menu input{font:500 16px system-ui;width:100%;padding:9px 10px;border:1px solid #bac9c0;border-radius:10px;box-sizing:border-box}
 .menu .primary{background:#166250;color:white;justify-content:center;margin-top:8px}
 .saved,.styles,.chips{display:flex;gap:4px;align-items:center}
 .saved button:first-child{min-width:0;white-space:normal;overflow-wrap:anywhere;flex:1;text-align:left}
 .saved button b{flex:none}
 .saved.other{justify-content:space-between;margin:0 6px;overflow-wrap:anywhere}
 .saved.other button,.saved button+button{width:36px;font-size:18px;justify-content:center}
 .menu [data-act^="confirm"]{color:#8f3925;background:#f8dfce}
 .menu [data-act^="pin"]{background:transparent;font-size:12px;color:#29685c}
 .styles button{padding:7px;justify-content:center;font-size:12px}
 .chips{margin:4px 1px 9px}
 .chips button{margin:0;padding:4px 3px;border-radius:9px;min-height:33px;justify-content:center}
 .chips i{display:block;width:100%;height:25px;border-radius:6px;box-shadow:inset 0 0 0 1px #0001}
 .compare{position:absolute;bottom:115px;right:18px;pointer-events:auto;background:#fffef9eb;color:#173b35;box-shadow:0 3px 15px #091a2429}
 .compare:hover,.compare[aria-pressed=true]{color:white;background:#165e50}
 .compare[hidden]{display:none}
 @container (min-width:810px) and (min-height:520px){.menu{left:auto;right:14px;top:147px;transform:none;max-height:calc(100% - 161px)}}
 @container (max-width:760px){.toolbar button{font-size:12px;gap:5px;padding:7px 8px}}
 @container (max-width:400px){.toolbar button{padding:6px;gap:4px}.toolbar{gap:0}.toolbar svg{width:16px}}
 @container (max-width:339px){.toolbar svg{display:none}.toolbar button{padding-inline:7px}}
 @container (max-height:440px){.compare{bottom:8px;right:50%;transform:translateX(50%);padding:4px 9px;font-size:11px}}
 .menu:not([hidden]){z-index:5}
 @container (max-width:680px) and (min-height:501px){
  .menu{width:min(410px,98%);top:auto;bottom:5px;max-height:min(48%,355px);padding:10px 14px}
  .menu h3{margin:0;padding:0;position:sticky;top:-10px;background:#fffef9;z-index:1}
  .menu button{min-height:34px}
  output{bottom:165px;width:max-content}
 }
 @container (max-width:680px) and (max-height:500px){
  output{bottom:54px}
 }
 @container (min-width:681px) and (max-width:805px){
  .toolbar{top:102px}.menu{top:153px;max-height:calc(100% - 163px)}
 }
 .menu button[data-act="photo"]{background:#e2ecdf;justify-content:center;margin-top:8px}
 .menu button[data-act="floor"],.menu button[data-act="paint"],.menu button[data-act="fabric"]{margin-top:7px;background:transparent;padding:3px 6px;min-height:26px}
 .menu button[data-act="floor"] b,.menu button[data-act="fabric"] b,.menu button[data-act="paint"] b{font-weight:500}

 .stick{position:absolute;left:20px;bottom:73px;width:98px;height:98px;border-radius:50%;display:grid;place-items:center;touch-action:none;pointer-events:auto;background:#102e2b54;border:1.5px solid #ffffffac;box-shadow:0 2px 14px #0001;user-select:none;-webkit-user-select:none}
 .stick svg{position:absolute;width:100%;height:100%;stroke:white;stroke-width:1.5;pointer-events:none}
 .stick i{width:42%;height:42%;border-radius:50%;background:#fffaf0ea;box-shadow:0 3px 8px #081e2838;pointer-events:none}
 .stick[hidden],.menu:not([hidden])~.stick,.back[hidden]{display:none}
 .stick.on{background:#123d38a8}
 .stick.on i{background:#b3efd6;will-change:transform}
 .speed button{flex:1}
 .back{pointer-events:auto;position:absolute;right:14px;top:14px;color:#fff;background:#12343196;border:1px solid #fff5}
 :host(.clean) .toolbar,:host(.clean) .compare,:host(.clean) output{display:none}
 :host(.clean) .stick{bottom:20px;opacity:.5}
 :host(.clean) .stick.on{opacity:1}
 @container (max-height:510px){.stick{bottom:61px;left:12px;width:82px;height:82px}}
 @container (max-height:315px){.stick{bottom:51px;left:9px;width:66px;height:66px}}

`;
const icons=[
 '<rect x="2" y="6" width="20" height="15" rx="4"/><circle cx="12" cy="13" r="4"/><path d="M7 6l2-3h6l2 3"/>',
 '<path d="M9 18c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9ZM9 21h6M10 11l2 2 2-2"/>',
 '<path d="M3 11l9-8 9 8v10H3zM10 21v-7h4v7"/>',
 '<path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17l-7-4-7 4Z"/>'
];
const labels=['Vista','Luz','Casa','Estilos'];
export function controls(canvas,g,state,options){
 const host=document.createElement('div');host.className='hbExplorer';
 canvas.parentElement.append(host);
 const dom=host.attachShadow({mode:'open'});
 dom.innerHTML=`<style>${ink}</style><nav class="toolbar" aria-label="Controles de la visita">${labels.map((v,i)=>`<button data-tab="${i}" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[i]}</svg>${v}</button>`).join('')}</nav><section class="menu" hidden></section><button class="compare" data-act="compare" hidden>Ver original</button><output role="status"></output>
 <div class="stick" role="group" aria-label="Mando de movimiento. Arrastra para caminar" hidden>
 <svg viewBox="0 0 96 96" aria-hidden="true"><path d="M43 14l5-5 5 5M43 82l5 5 5-5M14 43l-5 5 5 5M82 43l5 5-5 5"/></svg><i></i></div>
 <button class="back" data-act="clean" hidden>Mostrar controles</button>`;
 const menu=dom.querySelector('.menu'),status=dom.querySelector('output');
 const looks=options.looks,compare=dom.querySelector('.compare');
 let tab=-1,delay,last=-1,was=null,draft='',deletion=-1,previous=null;
 const stick=dom.querySelector('.stick'),knob=stick.querySelector('i'),back=dom.querySelector('.back');
 const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const parent=canvas.parentElement;
 const speeds=[.54,1,1.42];
 let pointer=null,center=null,clean=false;
 state.analog??=coarse;
 function refreshPad(){
  stick.hidden=!state.analog||state.camera===3;
  parent.classList.toggle('hbAnalog',state.analog);
  parent.classList.toggle('hbQuiet',clean);
  back.hidden=!clean;host.classList.toggle('clean',clean)
 }
 function release(){
  if(pointer==null)return;
  pointer=null;knob.style.transform='';stick.classList.remove('on');options.stick(0,0)
 }
 function steer(e){
  if(e.pointerId!==pointer)return;
  const x=e.clientX-center.x,y=e.clientY-center.y,d=Math.max(center.r,Math.hypot(x,y));
  knob.style.transform='translate('+x*center.r/d+'px,'+y*center.r/d+'px)';
  options.stick(x/d,y/d)
 }
 stick.onpointerdown=e=>{
  if(pointer!==null)return;
  e.preventDefault();endCompare();stick.setPointerCapture(e.pointerId);pointer=e.pointerId;
  stick.classList.add('on');
  const box=stick.getBoundingClientRect();
  center={x:box.x+box.width/2,y:box.y+box.height/2,r:box.width*.34};
  steer(e)
 };
 stick.onpointermove=steer;
 stick.onpointercancel=stick.onlostpointercapture=stick.onpointerup=e=>{if(pointer===e.pointerId)release()};
 window.addEventListener('blur',release);
 refreshPad();
 function syncCompare(){
  compare.hidden=tab>=0||(!previous&&!state.time&&!state.rooms.some(r=>r.light||r.floor||r.blind||r.fabric||r.paint));
  compare.textContent=previous?'Volver a mi diseño':'Ver original';
  compare.setAttribute('aria-pressed',!!previous)
 }
 function endCompare(){if(previous){applyLook(state,previous);previous=null;options.update();syncCompare()}}
 syncCompare();
 const notices=message=>{status.textContent=message;clearTimeout(delay);delay=setTimeout(()=>{status.textContent=''},1950)};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const btn=(act,text,sub='',yes=null)=>`<button data-act="${act}"${yes==null?'':' aria-pressed="'+yes+'"'}>${esc(text)}<b>${esc(sub)}</b></button>`;
 function palette(key,label,names,colors,selected){
  return btn(key,label,names[selected])+'<div role="group" class="chips" aria-label="'+label+'">'+colors.map((c,i)=>'<button data-act="'+key+i+'" title="'+names[i]+'" aria-label="'+names[i]+'" aria-pressed="'+(i===selected)+'"><i style="background:'+c+'"></i></button>').join('')+'</div>'
 }
 function draw(){
  syncCompare();
  [...dom.querySelectorAll('[data-tab]')].forEach((b,i)=>b.setAttribute('aria-expanded',tab===i));
  menu.hidden=tab<0;
  if(tab<0)return;
  clearTimeout(delay);status.textContent='';
  const i=state.room,r=state.rooms[i],name=g.rooms[i]?.n.name||'Interior';
  last=i;
  let html=`<h3>${esc(tab===0?'Cámara':tab===3?'Mis ambientes':name)}<button data-act="close" aria-label="Cerrar">×</button></h3>`;
  if(tab===0){
   html+=cameras.map((s,k)=>btn('cam'+k,s,state.camera===k?'Activa':'',state.camera===k)).join('');
   if(options.gl){
    html+='<span class="caption">Calidad al caminar</span><div class="styles speed" role="group" aria-label="Calidad al caminar">'+
     ['Auto','Fluida','Máxima'].map((name,k)=>btn('motion'+k,name,'',state.motion===k)).join('')+'</div>';
    html+='<small>'+['El detalle se adapta al ritmo del dispositivo.','Reduce el trabajo gráfico durante el paseo.','Mantiene materiales y modelos completos. Puede ir más lenta.'][state.motion]+'</small>'
    const report=options.report?.();
    if(report)html+='<small>Ritmo reciente · '+report.fps+' fps estimados<br>El 95 % de los intervalos entre imágenes fue de '+report.p95+' ms o menos.</small>'
   }
   if(options.gl)html+=btn('hd','Detalle al parar',state.hd?'Alto':'Ligero',state.hd)+btn('photo','Descargar foto sin controles');
   html+='<span class="caption">Velocidad al caminar</span><div class="styles speed">'+['Paseo','Normal','Rápido'].map((name,k)=>btn('pace'+k,name,'',state.pace===speeds[k])).join('')+'</div>';
   if(options.gl)html+=btn('straight','Verticales rectas',state.straight?'Sí':'No',state.straight);
   html+=btn('stick','Mando táctil',state.analog?'Circular':'Flechas',state.analog)+btn('level','Centrar la mirada')+btn('clean','Ocultar controles');
   html+='<small>Arrastra para mirar. '+(state.analog?'Camina con el pulgar izquierdo y mira con el derecho.':'Usa las flechas para girar y avanzar.')+(options.gl?' Desde arriba puedes seleccionar una estancia.':'')+'</small>'
  }else if(tab===1){
   html+=moments.map((s,k)=>btn('time'+k,s,'',state.time===k)).join('');
   html+=btn('light','Luz de la estancia',r.light?'Encendida':'Apagada',r.light);
   if(state.windows(i))html+=btn('blind','Persianas',r.blind?'Bajadas':'Subidas',r.blind);
   html+='<small>La escena de luz es una simulación.'+(options.gl?' También puedes tocar una ventana o una lámpara.':'')+'</small>'
  }else if(tab===2){
   if(options.gl){
    html+=palette('floor','Suelo',finishes,['#cfa978','#ba874b','#989187','#6d4631'],r.floor);
    html+=palette('paint','Paredes',paints,['#fff9ee','#e1ceb5','#a7b49b','#becbd5','#cd9583'],r.paint);
    if(options.textiles(i))html+=palette('fabric','Tapicería',fabrics,['#416f68','#e2c7a2','#aa5938','#4b739d'],r.fabric);
    html+=btn('spread','Aplicar acabados a toda la casa')
   }
   for(const d of state.nearby(i)){
    const to=d.a===i?d.b:d.a;
    html+=btn('door'+state.doors.indexOf(d),state.closed.has(d.h)?'Abrir puerta':'Cerrar puerta',g.rooms[to]?.n.name||'Interior')
   }
   html+=btn('reset','Restaurar visita');
   html+='<small>Toca una pared para cambiar su color. Guarda la combinación en Estilos sin alterar el presupuesto.</small>'
  }else{
   if(options.gl){
    html+='<p class="caption">Aplicar en toda la vivienda</p><div class="styles">'+schemes.map((v,k)=>btn('scheme'+k,v.name)).join('')+'</div>'
   }
   const list=looks?.list()||[];
   if(looks){
    let n=1;while(list.some(o=>o.title==='Ambiente '+n))n++;
    html+=`<label class="caption" for="lookTitle">Nombre de la combinación</label>
     <input id="lookTitle" maxlength="32" autocomplete="off" placeholder="Ambiente ${n}" value="${esc(draft)}">
     <button class="primary" data-act="store">Guardar ambiente</button>
     <small>${esc(looks.label)}. Guarda luz, persianas y acabados de todas las estancias.</small>`;
    if(list.length)html+='<p class="caption">Guardados para esta distribución</p>';
    for(const [k,s] of list.entries()){
     html+=`<div class="saved">${btn('load'+k,s.title,k?'Ver':'Al entrar')}<button data-act="delete${k}" aria-label="Eliminar ${esc(s.title)}">×</button></div>`;
     if(deletion===k)html+=btn('confirm'+k,'Confirmar eliminación')+btn('cancel','Cancelar');
     else if(k)html+=btn('pin'+k,'Usar al entrar',s.title)
    }
    const others=looks.others();
    if(others.length){
     html+='<p class="caption">Otras distribuciones o acabados base</p><small>Para abrirlos, vuelve a su propuesta.</small>';
     for(const [j,s] of others.entries()){
      const k=list.length+j;
      html+=`<div class="saved other"><span>${esc(s.title)} · ${s.rooms.length} est.</span><button data-act="delete${k}" aria-label="Eliminar ${esc(s.title)}">×</button></div>`;
      if(deletion===k)html+=btn('confirm'+k,'Confirmar eliminación')+btn('cancel','Cancelar')
     }
    }
   }
   if(!list.length)html+='<small>Cada distribución recupera su ambiente al entrar. La cámara y las puertas son temporales.</small>';
  }
  if(!options.gl)html+='<small>Vista simplificada sin WebGL 2.</small>';
  menu.innerHTML=html;menu.scrollTop=0
 }
 function close(){tab=-1;deletion=-1;draw();(canvas.closest('[tabindex]')||canvas).focus({preventScroll:true})}
 function change(action,index=state.room,world=false){
  const r=state.rooms[index];
  if(!r)return;
  if(action==='close'){close();return}
  let note='';
  if(action==='clean'){
   clean=!clean;close();refreshPad();return
  }
  if(action==='stick'){state.analog=!state.analog;refreshPad();draw();return}
  if(action.startsWith('pace')){state.pace=speeds[Number(action.slice(-1))];draw();return}
  if(action==='level'){options.eye().pitch=0;if(state.camera===3)state.camera=0;close();refreshPad();options.update();return}
  if(action==='straight'){state.straight=!state.straight;options.update();draw();return}
  if(action==='photo'){
   close();notices('Preparando la foto…');
   options.photo().then(ok=>{if(host.isConnected)notices(ok?'Foto lista':'Vuelve a intentar la captura')},()=>{if(host.isConnected)notices('No se pudo crear la foto')});
   return
  }
  if(action==='compare'){
   if(previous){applyLook(state,previous);previous=null;note='Tu combinación'}
   else{
    previous=takeLook(state);
    applyLook(state,{time:0,rooms:state.rooms.map(()=>[0,0,0,0,0])});
    note='Acabados originales'
   }
  }else if(action==='store'||/^(load|pin|delete|confirm|cancel)/.test(action)){
   const input=menu.querySelector('#lookTitle');
   const k=Number(action.match(/\d+$/)?.[0]),pick=[...looks.list(),...looks.others()][k];
   try{
    if(action==='store'){
     note=looks.save(state,input.value.trim()||input.placeholder);
     draft='';deletion=-1;close();notices(note);return
    }
    if(action.startsWith('load')&&pick){
     applyLook(state,pick);note=pick.title;deletion=-1;close()
    }else{
     if(action.startsWith('pin')&&pick)looks.pin(pick.title);
     if(action.startsWith('confirm')&&pick&&deletion===k)looks.remove(pick.title,pick.layout);
     deletion=action.startsWith('delete')?k:-1;
     const scroll=menu.scrollTop;draw();menu.scrollTop=scroll;
     if(deletion>=0)menu.querySelector('[data-act^="confirm"]')?.focus({preventScroll:false});
     return
    }
   }catch(error){
    const warning=menu.querySelector('small');
    warning.setAttribute('role','alert');warning.style.color='#9e4024';
    warning.textContent=error.name==='Error'?error.message:'No se pudo guardar en este navegador.';
    warning.scrollIntoView({block:'nearest'});return
   }
  }else if(action.startsWith('scheme')){
   const pick=schemes[Number(action.slice(6))];
   for(const room of state.rooms)Object.assign(room,{paint:pick.paint,fabric:pick.fabric,floor:pick.floor});
   note=pick.name;close()
  }else if(action==='spread'){
   for(const room of state.rooms)Object.assign(room,{paint:r.paint,fabric:r.fabric,floor:r.floor});
   note='Acabados aplicados en todas las estancias';close()
  }else if(/^(paint|floor|fabric)\d?$/.test(action)){
   const [,key,choice]=action.match(/^(paint|floor|fabric)(\d?)$/);
   const names=key==='paint'?paints:key==='fabric'?fabrics:finishes;
   r[key]=choice?Number(choice):(r[key]+1)%names.length;
   note=({paint:'Paredes',floor:'Suelo',fabric:'Tapicería'})[key]+' · '+names[r[key]]
  }else if(action.startsWith('cam')){state.camera=Number(action.slice(3));note=state.camera===1?'Arrastra para mirar alrededor. Al caminar, el personaje se orienta hacia donde vas.':cameras[state.camera];close()}
  else if(action.startsWith('time')){
   state.time=Number(action.slice(4));for(const q of state.rooms)q.light=state.time===2;
   note=moments[state.time]
  }else if(action==='light'){r.light=!r.light;note=r.light?'Luz encendida':'Luz apagada'}
  else if(action==='blind'){r.blind=!r.blind;note=r.blind?'Persianas bajadas':'Persianas subidas'}
  else if(/^motion[012]$/.test(action)){
   state.motion=Number(action.at(-1));if(state.motion===2)state.hd=true
  }
  else if(action==='hd'){state.hd=!state.hd;if(!state.hd&&state.motion===2)state.motion=0;note=state.hd?'Detalle alto':'Detalle ligero'}
  else if(action==='reset'){state.reset();note='Visita restaurada'}
  else if(action.startsWith('door')){
   const d=state.doors[Number(action.slice(4))];
   if(!d)return;
   if(!state.toggle(d,options.eye())){notices('Aléjate del marco para cerrar');close();return}
   note=state.closed.has(d.h)?'Puerta cerrada':'Puerta abierta'
  }else return;
  if(world||action==='reset')close();
  state.rev++;options.update();refreshPad();syncCompare();
  if(tab<0)notices(note);else{const y=menu.scrollTop;draw();menu.scrollTop=y;menu.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true})}
 }
 dom.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();release();options.stop();
  if(b.dataset.tab!=null){endCompare();deletion=-1;const t=+b.dataset.tab;tab=tab===t?-1:t;draw()}
  else if(b.dataset.act)change(b.dataset.act)
 });
 dom.addEventListener('input',e=>{if(e.target.id==='lookTitle')draft=e.target.value});
 dom.addEventListener('keydown',e=>{
  if(e.target.id==='lookTitle'){
   e.stopPropagation();
   if(e.key==='Enter'){e.preventDefault();change('store');return}
  }
  if(e.key==='Escape'&&tab!==-1){close();e.stopPropagation();e.preventDefault()}});
 function start(e){if(clean){was=null;return}if(previous){endCompare();was=null;return}was=[e.clientX,e.clientY,e.pointerId];if(tab!==-1){close();was=null}}
 function end(e){
  if(!options.gl||!was||was[2]!==e.pointerId||Math.hypot(was[0]-e.clientX,was[1]-e.clientY)>5)return;
  was=null;
  const b=canvas.getBoundingClientRect();
  const hit=options.hit((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);
  if(hit?.jump!=null){options.jump(hit.jump);return}
  if(hit?.action)change(hit.action,hit.index,true);
  else notices('Usa Casa para probar cambios')
 }
 canvas.addEventListener('pointerdown',start);canvas.addEventListener('pointerup',end);
 return {update(i){if(stick.hidden!==(state.camera===3||!state.analog))refreshPad();if(i>=0){state.room=i;if(last!==i&&tab!==-1)draw()}},close,destroy(){window.removeEventListener('blur',release);parent.classList.remove('hbAnalog','hbQuiet');if(previous)applyLook(state,previous);clearTimeout(delay);canvas.removeEventListener('pointerdown',start);canvas.removeEventListener('pointerup',end);host.remove()}}
}

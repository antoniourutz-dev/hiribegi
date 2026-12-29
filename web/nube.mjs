import {compute,cleanSketch} from './trazo.mjs';

const esc=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';');
async function request(path,data){
 const r=await fetch(path,{method:data?'POST':'GET',headers:{'X-Vitoria':'radar','Content-Type':'application/json'},cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(35000):undefined,credentials:'same-origin',body:data?JSON.stringify(data):undefined});
 const body=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(body.error||(r.status===401?'Abre tu espacio privado.':'No se pudo completar la operación.')), {status:r.status});
 return body
}
export function projects({root,read,openProject,title,alert,standalone}){
 const $=id=>root.getElementById(id), modal=$('cloudPanel'),badge=$('cloudName');
 let current=null,offset=0,stopped=false,serial=0;
 const status=(msg,flag='')=>{badge.textContent=msg;badge.parentElement.dataset.status=flag;badge.parentElement.title=msg};
 const display=html=>{
  modal.innerHTML='<div class="row"><h2>Mis proyectos</h2><button class="dismiss" data-c="close" aria-label="Cerrar">×</button></div>'+html+'<p role="status" id="cloudError"></p>';
  if(!modal.open)modal.showModal()
 };
 function failure(error){
  if(error.status===401&&modal.open)return login();
  if(error.name==='TimeoutError'||error instanceof TypeError)error=Error('No hay respuesta de la nube. El borrador sigue en este navegador. Comprueba la lista antes de volver a guardar.');
  if(modal.open)$('cloudError').textContent=error.message||'Inténtalo de nuevo.';
  else alert(error.message)
 }
 function login(){
  display('<p>Abre el espacio privado de HiriBegi. Puedes seguir dibujando en este navegador sin identificarte.</p><form id="cloudForm"><label>Archivo de acceso<input id="ticket" type="file" accept=".txt"></label><label>O escribe tu clave privada<input id="pass" type="password" autocomplete="current-password"></label><button class="hot wide">Entrar en mi espacio</button></form>');
  async function enter(code){
   if(!code)throw Error('Selecciona tu fichero de acceso o escribe la clave.');
   try{await request('/api/acceso',{code})}catch(e){throw Error(e.status===401?'Clave incorrecta.':'No se pudo iniciar la sesión.')}
   await list()
  }
  $('ticket').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   const code=f.size<3000&&(await f.text()).match(/^([a-zA-Z0-9_-]{43})$/m)?.[1];
   enter(code).catch(failure)
  };
  $('cloudForm').onsubmit=e=>{e.preventDefault();enter($('pass').value.trim()).catch(failure)}
 }
 async function list(page=0){
  const n=++serial;
  display('<p>Consultando tu espacio privado…</p>');
  const data=await request('/api/proyectos?offset='+page);
  if(n!==serial||!modal.open)return;
  offset=page;
  const closed=read().closed,ready=!!current&&!current.conflict;
  display(`<p>Espacio privado · Supabase</p>
   ${closed?`<label>Nombre del proyecto<input id="projectName" maxlength="90" value="${esc(current?.nombre||title||'Mi vivienda')}"></label>
   <div class="row">${ready?'<button data-c="sync" class="hot">Guardar cambios</button>':''}<button data-c="create" class="${ready?'':'hot'}">${current?'Guardar una copia':'Guardar en Supabase'}</button></div>
   <p class="cloudNote">${current?.conflict?'Hay otra versión. Guarda una copia o vuelve a abrir el proyecto.':'El plano se sincroniza mientras lo editas. Si recargas o cambias de dispositivo, vuelve a abrirlo aquí. La sincronización incluye las estancias, los pilares y los huecos.'}</p>`:'<p>Cierra el contorno para guardar un proyecto.</p>'}
   <h3>Planos guardados</h3>
   ${data.items.map(o=>`<button data-c="load" data-id="${esc(o.id)}" class="project"><strong>${esc(o.nombre)}</strong><small>${new Date(o.actualizado).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})} · v${o.revision}</small></button>`).join('')||'<p>Aún no hay planos guardados.</p>'}
   <div class="row">${page?'<button data-c="prev">Anterior</button>':''}${data.more?'<button data-c="next">Siguiente</button>':''}</div>
   ${current?'<button class="wide" data-c="detach">Seguir solo en este dispositivo</button>':''}
   ${standalone?'<button class="wide" data-c="exit">Cerrar sesión de HiriBegi</button><small>El borrador local seguirá en este navegador.</small>':''}`)
 }
 async function sync(target){
  if(target.sending)return target.sending;
  if(!target.pending||target.conflict)return;
  clearTimeout(target.timer);
  target.sending=(async()=>{
   while(target.pending&&!target.conflict){
    const plano=target.pending;target.pending=null;
    if(current===target)status('Guardando…','busy');
    try{
     const meta=await request('/api/proyectos',{id:target.id,revision:target.revision,nombre:target.nombre,plano});
     Object.assign(target,meta);
     if(current===target)status('Guardado · v'+meta.revision,'ok')
    }catch(error){
     target.conflict=error.status===409;target.pending??=plano;
     if(current===target){status(target.conflict?'Conflicto':'Sin sincronizar','error');failure(error)}
     throw error
    }
   }
  })();
  try{await target.sending}finally{target.sending=null}
 }
 function detach(){
  const target=current;current=null;status('Proyectos');
  if(target){clearTimeout(target.timer);sync(target).catch(()=>{})}
 }
 function change(){
  if(!current||current.conflict||!read().closed)return;
  current.pending=cleanSketch(read());clearTimeout(current.timer);
  status('Pendiente','busy');const target=current;
  target.timer=setTimeout(()=>sync(target).catch(()=>{}),950)
 }
 async function action(b){
  const a=b.dataset.c;
  if(a==='close')return modal.close();
  if(a==='prev'||a==='next')return list(Math.max(0,offset+(a==='next'?15:-15)));
  if(a==='exit'&&standalone){
   if(current&&!current.conflict)await sync(current);
   await request('/api/acceso',{exit:true});detach();modal.close();return
  }
  if(a==='detach'){if(current&&!current.conflict)await sync(current);detach();return modal.close()}
  if(a==='load'){
   if(current&&!current.conflict)await sync(current);
   const item=await request('/api/proyectos?id='+b.dataset.id);
   compute(item.plano);modal.close();
   openProject(item.plano,()=>{current={...item,plano:undefined};status('Guardado · v'+item.revision,'ok')});return
  }
  if(a==='create'||a==='sync'){
   const nombre=$('projectName').value.trim();
   if(!nombre)throw Error('Escribe un nombre.');
   if(a==='create'){
    const plano=cleanSketch(read());
    const item=await request('/api/proyectos',{revision:0,nombre,plano});
    detach();current=item;status('Guardado · v1','ok')
   }else{
    current.nombre=nombre;current.pending=cleanSketch(read());await sync(current)
   }
   modal.close()
  }
 }
 modal.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-c]');if(!b)return;
  const buttons=[...modal.querySelectorAll('button,input')];buttons.forEach(o=>o.disabled=true);
  const state=$('cloudError');
  const message={create:'Guardando el plano…',sync:'Guardando los cambios…',load:'Abriendo el plano…',exit:'Cerrando sesión…'}[b.dataset.c];
  if(message){
   modal.setAttribute('aria-busy','true');state.textContent=message;
  }
  try{await action(b)}catch(e){failure(e)}finally{
   modal.removeAttribute('aria-busy');
   if(message&&state.textContent===message)state.textContent='';
   buttons.forEach(o=>o.disabled=false)
  }
 });
 modal.addEventListener('cancel',e=>{if(modal.hasAttribute('aria-busy'))e.preventDefault()});
 const flush=()=>{if(current)sync(current).catch(()=>{})};
 const leave=e=>{if(current&&(current.pending||current.sending)){flush();e.preventDefault();e.returnValue=true}};
 document.addEventListener('visibilitychange',flush);window.addEventListener('beforeunload',leave);
 return {list:()=>list().catch(failure),change,detach,get linked(){return !!current},destroy(){if(stopped)return;stopped=true;flush();window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',flush)}}
}

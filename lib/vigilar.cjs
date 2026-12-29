const {asset,states,save}=require('./almacen.cjs');
const {env,hash}=require('./seguridad.cjs');
const z=require('node:zlib');
const {evaluar}=require('./calcular.cjs');
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date());
const iso=()=>new Date().toISOString();
let pack;
async function catalog(){
 if(!pack)pack=JSON.parse(z.gunzipSync(await asset('inventario.gz')));
 return pack
}
async function origin(op){
 // Dominio fijo de producción. Nunca se reenvía la autorización a otro destino.
 const r=await fetch('https://hiribegi.vercel.app/api/origen?op='+encodeURIComponent(op),{
  headers:{Authorization:'Bearer '+env('CRON_SECRET')},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(105000)});
 if(!r.ok)throw Error('Fuente '+r.status);return r
}
function subOK(s){
 try{
  const u=new URL(s.endpoint);
  const known=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com','push.apple.com','wns.windows.com'];
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&s.endpoint.length<2048&&
   known.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))&&/^[\w-]{87}$/.test(s.keys.p256dh)&&/^[\w-]{22}$/.test(s.keys.auth)
 }catch{return false}
}
async function device(sub,enabled){
 if(!subOK(sub))throw Error('Suscripción no admitida');
 const {dispositivos:d}=await states('dispositivos');
 const list=(d.data||[]).filter(a=>a.endpoint!==sub.endpoint);
 if(enabled)list.push({endpoint:sub.endpoint,keys:{auth:sub.keys.auth,p256dh:sub.keys.p256dh}});
 await save(d,list.slice(-8));return list.length
}
async function deliver(channel,pending){
 if(!pending.length)return {failed:0};
 let failed=0;const obsolete=[];
 const payload=JSON.stringify({count:pending.length,offers:pending.filter(a=>a.kind==='precio').length});
 await Promise.all((channel.data||[]).filter(subOK).map(async s=>{
  try{
   const push=await import('web-push');
   await push.sendNotification(s,payload,{TTL:10800,timeout:8500,vapidDetails:{
    subject:'https://hiribegi.vercel.app/',publicKey:env('HIRI_PUSH_PUBLIC'),privateKey:env('HIRI_PUSH_PRIVATE')}})
  }catch(e){if([404,410].includes(e.statusCode))obsolete.push(s.endpoint);else failed++}
 }));
 if(obsolete.length)await save(channel,channel.data.filter(s=>!obsolete.includes(s.endpoint)));
 return {failed}
}
function valid(p){
 if(!p||p.version!==1||JSON.stringify(p).length>1150000)return false;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(![p.config||{},p.people||{},p.studies||{},p.mapping||{}].every(obj))return false;
 if(!Object.values(p.config||{}).every(n=>Number.isFinite(n)&&n>=0&&n<=1e10))return false;
 if(!Object.entries(p.people||{}).every(([k,v])=>/^59[A-Z0-9]{18}$/.test(k)&&obj(v)))return false;
 return true
}
function fresh(data){return !!data&&Number.isFinite(Date.parse(data.stamp))&&Date.now()-Date.parse(data.stamp)<7*3600000}
async function status(){
 const {fuentes:f,perfil:p,alertas:a,dispositivos:d,reloj:r}=await states('fuentes','perfil','alertas','dispositivos','reloj');
 const enabled=p.data?.enabled!==false,clock=r.data||{},state=a.data||{};
 const data=f.data||{stamp:iso(),feeds:[]};
 const inbox=data.feeds.some(l=>l.id==='mail'&&l.ok);
 const detail=enabled?'Revisión programada cada tres horas. ':'La vigilancia está en pausa. ';
 const devices=(d.data||[]).length;
 return {...data,checked:iso(),wait:Math.max(0,Math.ceil(((clock.started||0)+900000-Date.now())/1000)),busy:clock.until>Date.now(),fresh:fresh(f.data),
  agent:{enabled,ready:true,mail:false,inbox,last:state.last||'',new:state.count||0,items:(state.items||[]).slice(0,60),
  message:detail+(devices?devices+' dispositivos suscritos. ':'Activa los avisos en tu dispositivo. ')+(clock.error?'La última revisión tuvo errores. ':'')+(state.failed?'Revisa el permiso de notificaciones. ':'')}}
}
async function evaluateSaved(){
 const {fuentes:f,perfil:p,alertas:a,dispositivos:d}=await states('fuentes','perfil','alertas','dispositivos');
 if(p.data?.enabled===false)return {paused:true};
 const profile=p.data?.profile||{version:1,inform:true};
 const [shops,homes]=await catalog();
 const events=evaluar(profile,fresh(f.data)?f.data.feeds:[],day(),shops,homes);
 const prev=a.data||{},known=Object.fromEntries(Object.entries(prev.known||{}).filter(([,t])=>Date.now()-t<90*86400000));
 const next=events.filter(e=>!known[hash(e.token)]);
 const stamp=iso();
 for(const x of next)known[hash(x.token)]=Date.now();
 const items=[...next.map(x=>({...x,time:stamp})),...(prev.items||[])].slice(0,500);
 const state={last:stamp,count:next.length,items,known:Object.fromEntries(Object.entries(known).slice(-6000))};
 await save(a,state);
 const result=await deliver(d,next);
 if(result.failed)await save(a,{...state,failed:result.failed});
 return {events:next.length,failed:result.failed}
}
async function review(force=false){
 const {reloj:r,perfil:p}=await states('reloj','perfil');
 if(!force&&p.data?.enabled===false)return {paused:true};
 const now=Date.now();
 if(r.data?.until>now||force&&now-(r.data?.started||0)<900000)return {skipped:true};
 await save(r,{started:now,until:now+150000});
 try{
  const {fuentes:f}=await states('fuentes');
  const data=await (await origin('lectura')).json();
  if(!Array.isArray(data.feeds)||!data.feeds.some(x=>x.ok))throw Error('Sin lectura');
  for(const item of data.feeds)if(!item.ok){
   const old=f.data?.feeds.find(q=>q.id===item.id);
   if(old){item.rows=old.rows;item.at=old.at}
  }
  await save(f,data);
  const result=await evaluateSaved();
  const ok=data.feeds.filter(x=>x.ok).length;
  await save(r,{started:now,until:0,error:ok<data.feeds.length});
  return {ok,total:data.feeds.length,...result}
 }catch(e){
  await save(r,{started:now,until:0,error:true});throw e
 }
}
module.exports={catalog,origin,device,valid,subOK,review,status,evaluateSaved};

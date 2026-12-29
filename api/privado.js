const {env,access,same,protect,send}=require('../lib/seguridad.cjs');
const {asset,states,save,tile}=require('../lib/almacen.cjs');
const {catalog,origin,device,valid,review,status,evaluateSaved}=require('../lib/vigilar.cjs');
module.exports=async(req,res)=>{
 protect(res);
 try{
  if(!access(req))return send(res,401,{});
  const op=req.query.op||'';
  if(typeof op!=='string')return send(res,400,{});
  const binary=(buf,type='application/octet-stream')=>{res.setHeader('Content-Type',type);res.end(buf)};
  if(req.method==='POST'){
   if(!same(req))return send(res,403,{});
   if(op==='suscripcion')return send(res,200,{devices:await device(req.body.subscription,req.body.enabled===true)});
   if(op==='vigilar'){
    const {enabled,profile}=req.body;
    if(typeof enabled!=='boolean'||enabled&&!valid(profile))return send(res,400,{});
    const {perfil:p}=await states('perfil');
    await save(p,{enabled,profile:enabled?profile:p.data?.profile||null});
    if(enabled)await evaluateSaved();
    return send(res,200,{message:enabled?'Criterios guardados y comprobados. Revisión automática cada tres horas.':'La vigilancia está en pausa.'})
   }
   return send(res,404,{})
  }
  if(req.method!=='GET')return send(res,405,{});
  if(op==='vapid')return send(res,200,{key:env('HIRI_PUSH_PUBLIC')});
  if(op==='actualizar'||op==='estado'){
   if(req.headers['x-vitoria']!=='radar')return send(res,403,{});
   if(op==='actualizar')await review(true);
   return send(res,200,await status())
  }
  if(op==='version')return binary(await asset('version.json'),'application/json');
  if(op==='inventario')return binary(await asset('inventario.gz'));
  if(/^(radar|guia|comparador|diagnostico|formas|comparacion|ejemplos)\.bin$/.test(op)||/^atlas-\d\d\.bin$/.test(op))return binary(await asset(op));
  if(op==='tileset.json'||/^vg-\d{4}\.glb$/.test(op))return binary(await tile(op),op.endsWith('.json')?'application/json':'model/gltf-binary');
  if(/^unidad-59[0-9A-Z]{12}$/.test(op)){
   const rc=op.slice(7);const [,rows]=await catalog();
   if(!rows.some(r=>r[0].startsWith(rc)))return send(res,404,{})
  }else if(op!=='bancos'&&!/^plano-\d{5,6}$/.test(op))return send(res,404,{});
  const result=await origin(op);
  return binary(Buffer.from(await result.arrayBuffer()),op.startsWith('plano-')?'application/pdf':'application/json')
 }catch(e){return send(res,503,{error:'Consulta no disponible. Inténtalo más tarde.'})}
};

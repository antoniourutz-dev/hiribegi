const {access,protect,same,send}=require('../lib/seguridad.cjs');
const {seal,open,query}=require('../lib/almacen.cjs');
const {randomUUID}=require('node:crypto');
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const aad=(id,rev)=>'plano:'+id+':'+rev;
function decode(row){
 const {id,revision,actualizado}=row;
 const {nombre,plano}=JSON.parse(open(aad(id,revision),row.bloque).toString());
 return {id,revision,actualizado,nombre,plano}
}
module.exports=async(req,res)=>{
 protect(res);
 if(!access(req))return send(res,401,{error:'Se requiere acceso privado.'});
 if(req.headers['x-vitoria']!=='radar')return send(res,403,{});
 try{
  if(req.method==='GET'){
   const id=req.query.id;
   if(id!==undefined){
    if(typeof id!=='string'||!uuid.test(id))return send(res,400,{});
    const [row]=await query('planos','id=eq.'+id);
    return row?send(res,200,decode(row)):send(res,404,{error:'No se encontró el proyecto.'})
   }
   const offset=Number(req.query.offset||0);
   if(!Number.isSafeInteger(offset)||offset<0)return send(res,400,{});
   const rows=await query('planos','order=actualizado.desc,id.asc&limit=16&offset='+offset);
   const items=rows.slice(0,15).map(row=>{
    const {plano,...meta}=decode(row);return meta
   });
   return send(res,200,{items,more:rows.length>15})
  }
  if(req.method!=='POST')return send(res,405,{});
  if(!same(req))return send(res,403,{});
  const {id,revision,nombre,plano}=req.body||{};
  const fresh=id===undefined;
  if((!fresh&&(typeof id!=='string'||!uuid.test(id)))||!Number.isSafeInteger(revision)||revision<0||revision>2147483644||fresh!==(revision===0)||
    typeof nombre!=='string'||!nombre.trim()||nombre.length>90||!plano||!plano.closed||Buffer.byteLength(JSON.stringify(plano))>120000)
   return send(res,400,{error:'Revisa el nombre y cierra el contorno del plano.'});
  const {compute,cleanSketch}=await import('../web/trazo.mjs');
  try{compute(plano)}catch{return send(res,422,{error:'Revisa la geometría del plano antes de guardarlo.'})}
  const key=fresh?randomUUID():id,rev=revision+1;
  const bloque=seal(aad(key,rev),Buffer.from(JSON.stringify({nombre:nombre.trim(),plano:cleanSketch(plano)})));
  const data={revision:rev,actualizado:new Date().toISOString(),bloque};
  if(fresh)data.id=key;
  const [item]=await query('planos','select=id,revision,actualizado'+(fresh?'':'&id=eq.'+id+'&revision=eq.'+revision),data,fresh?'POST':'PATCH');
  if(!item)return send(res,409,{error:'Hay otra versión guardada. Abre esa versión o guarda una copia para conservar los dos cambios.'});
  return send(res,200,{...item,nombre:nombre.trim()})
 }catch{return send(res,503,{error:'Supabase no está disponible. Conserva el borrador local y vuelve a intentarlo.'})}
};

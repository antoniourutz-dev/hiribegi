const {access,cookie,token,env,protect,hash,eq,same,send}=require('../lib/seguridad.cjs');
module.exports=async(req,res)=>{
 protect(res);
 try{
  if(req.method==='GET')return send(res,200,{active:access(req)});
  if(!same(req))return send(res,403,{});
  const exit=req.body?.exit===true;
  if(!exit){
   const code=req.body?.code;
   if(typeof code!=='string'||code.length>120||!eq(hash(code),env('HIRI_SIGNIN_HASH')))return send(res,401,{});
  }
  res.setHeader('Set-Cookie',cookie+'='+(exit?'':token())+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(exit?0:2592000));
  return send(res,200,{active:!exit})
 }catch{return send(res,503,{})}
};

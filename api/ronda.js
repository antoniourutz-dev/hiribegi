const {env,eq,protect,send}=require('../lib/seguridad.cjs');
const {review}=require('../lib/vigilar.cjs');
module.exports=async(req,res)=>{
 protect(res);
 if(req.method!=='GET'||!eq(req.headers.authorization,'Bearer '+env('CRON_SECRET')))return send(res,401,{});
 try{return send(res,200,await review())}
 catch(e){return send(res,503,{error:'No se completó la revisión'})}
};

const crypto=require('node:crypto');
const env=k=>{const x=process.env[k];if(!x)throw Error('Falta configuración');return x};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function eq(a,b){return !!a&&!!b&&crypto.timingSafeEqual(Buffer.from(hash(a)),Buffer.from(hash(b)))}
const cookie='__Host-hiri';
const sign=v=>crypto.createHmac('sha256',env('HIRI_SESSION')).update(v).digest('base64url');
function token(){
 const v=String(Date.now()+30*86400000)+'.'+crypto.randomBytes(16).toString('hex');
 return v+'.'+sign(v)
}
function access(req){
 const piece=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(s=>s.startsWith(cookie+'='));
 if(!piece)return false;
 const a=piece.slice(cookie.length+1).split('.');
 return a.length===3&&Number(a[0])>Date.now()&&eq(a[2],sign(a[0]+'.'+a[1]))
}
function same(req){
 return req.method==='POST'&&req.headers.origin==='https://'+req.headers.host&&req.headers['x-vitoria']==='radar'&&/^application\/json\b/i.test(req.headers['content-type']||'')
}
function protect(res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Vercel-CDN-Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Vary','Cookie');
}
function send(res,status,value){
 res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value))
}
module.exports={access,cookie,token,sign,env,protect,hash,eq,same,send};

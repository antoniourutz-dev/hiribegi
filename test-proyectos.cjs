const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {cookie,token}=require('./lib/seguridad.cjs');
const api=require('./api/proyectos.js');
for(const k of ['HIRI_AES','HIRI_SESSION','HIRI_DB_PUBLIC','HIRI_WRITER'])process.env[k]=crypto.randomBytes(32).toString('base64url');
process.env.HIRI_DB_URL='https://example.test';
const headers={host:'example.test',origin:'https://example.test','x-vitoria':'radar','content-type':'application/json',cookie:cookie+'='+token()};
let row;
global.fetch=async (url,{method,body,headers})=>{
 assert.equal(headers['x-hiri-access'],process.env.HIRI_WRITER);
 const q=new URL(url).searchParams;
 if(method==='POST')row=JSON.parse(body);
 else if(method==='PATCH'){
  if(q.get('id')!=='eq.'+row.id||q.get('revision')!=='eq.'+row.revision)return Response.json([]);
  Object.assign(row,JSON.parse(body))
 }
 const {bloque,...meta}=row;
 return Response.json([method==='GET'?row:meta])
};
async function request(code,body,query={},overrides={}){
 const res={setHeader(){},end(s){this.data=JSON.parse(s)}};
 await api({method:body?'POST':'GET',headers:{...headers,...overrides},body,query},res);
 assert.equal(res.statusCode,code);
 return res.data
}
(async()=>{
 const {rectangle}=await import('./web/trazo.mjs');
 const plano=rectangle(8,6);
 const data={nombre:'Vivienda de prueba',plano,revision:0};
 await request(401,null,{},{cookie:''});
 await request(403,data,{},{origin:'https://example.org'});
 await request(422,{...data,plano:{...plano,ring:[]}});
 const first=await request(200,data);
 assert.equal(first.revision,1);
 assert.ok(row.bloque&&!JSON.stringify(row).includes(data.nombre));
 const {items}=await request(200);
 assert.deepEqual(items,[first]);
 const key={id:first.id};
 assert.deepEqual((await request(200,null,key)).plano,plano);
 plano.h=2.8;plano.ambiente='oliva';
 const {layoutKey}=await import('./web/ambientes.mjs');
 const {compute}=await import('./web/trazo.mjs');
 plano.looks=[{layout:layoutKey(compute(plano),plano.ambiente),title:'Atardecer',time:1,rooms:[[3,2,1,1,0]]}];
 const update={...data,...key,revision:1};
 assert.equal((await request(200,update)).revision,2);
 await request(409,update);
 assert.ok(!JSON.stringify(row).includes('Atardecer'));
 assert.deepEqual((await request(200,null,key)).plano,plano);
 console.log('Proyectos privados, control de origen, guardado y conflictos correctos.');
})().catch(err=>{console.error(err);process.exitCode=1});

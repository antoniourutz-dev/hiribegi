const crypto=require('node:crypto'),z=require('node:zlib');
const {env}=require('./seguridad.cjs');
const key=()=>Buffer.from(env('HIRI_AES'),'base64url');
function seal(id,raw){
 const iv=crypto.randomBytes(12),a=crypto.createCipheriv('aes-256-gcm',key(),iv);
 a.setAAD(Buffer.from(id));
 return Buffer.concat([iv,a.update(raw),a.final(),a.getAuthTag()]).toString('base64')
}
function open(id,s){
 const b=Buffer.from(s,'base64'),a=crypto.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));
 a.setAAD(Buffer.from(id));a.setAuthTag(b.subarray(-16));
 return Buffer.concat([a.update(b.subarray(12,-16)),a.final()])
}
async function query(table,filter,data,method=data?'PATCH':'GET'){
 const url=env('HIRI_DB_URL')+'/rest/v1/hiribegi_'+table+'?'+filter;
 const headers={apikey:env('HIRI_DB_PUBLIC'),'x-hiri-access':env('recursos'!==table?'HIRI_WRITER':'HIRI_READER'),'Content-Type':'application/json',Prefer:'return=representation'};
 const r=await fetch(url,{headers,method,body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(24000),cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('Almacén '+r.status);return r.json()
}
const cache=new Map();
async function asset(id){
 if(!/^(atlas-\d\d\.bin|mapa-\d\d\.bin|inventario\.gz|(radar|guia|comparador|diagnostico|formas|comparacion|ejemplos)\.bin|version\.json|teselas\.json|indice\.json)$/.test(id))throw Error('Recurso');
 if(cache.has(id))return cache.get(id);
 const [row]=await query('recursos','nombre=eq.'+id+'&select=bloque');
 if(!row)throw Error('Falta el recurso');
 const data=open(id,row.bloque);
 if(cache.size>=20)cache.delete(cache.keys().next().value);
 cache.set(id,data);return data
}
async function states(...ids){
 if(!ids.every(n=>/^[a-z]+$/.test(n)))throw Error('Estado');
 const rows=await query('estado','nombre=in.('+ids.join(',')+')&select=nombre,bloque,revision');
 if(rows.length!==ids.length)throw Error('Falta estado');
 return Object.fromEntries(rows.map(({nombre,bloque,revision})=>[nombre,{id:nombre,rev:revision,data:bloque?JSON.parse(open(nombre,bloque).toString()):null}]))
}
async function save(item,data){
 const bloque=seal(item.id,Buffer.from(JSON.stringify(data)));
 if(bloque.length>3150000)throw Error('Tamaño');
 const result=await query('estado','nombre=eq.'+item.id+'&revision=eq.'+item.rev+'&select=revision',{bloque,revision:item.rev+1});
 if(!result.length)throw Error('Conflicto');
 item.rev++;item.data=data
}
async function tile(id){
 if(id==='tileset.json')return asset('teselas.json');
 if(!/^vg-\d{4}\.glb$/.test(id))throw Error('Tesela');
 const [file,pos,n]=JSON.parse((await asset('indice.json')).toString())[id];
 return z.gunzipSync((await asset(file)).subarray(pos,pos+n))
}
module.exports={asset,states,save,tile,open,seal,query};

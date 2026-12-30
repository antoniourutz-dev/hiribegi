const assert=require('node:assert/strict');
const fs=require('node:fs');
const reduce=require('./reducir.cjs');
function parts(b){
 assert.equal(b.readUInt32LE(8),b.length);
 const start=20+b.readUInt32LE(12);
 return [JSON.parse(b.subarray(20,start)),b.subarray(start)]
}
for(const name of fs.readdirSync('web/materiales').filter(x=>x.endsWith('.glb'))){
 const source=fs.readFileSync('web/materiales/'+name),output=reduce(Buffer.from(source),name);
 const [doc,bin]=parts(output),[old,body]=parts(source);
 assert.deepEqual(bin,body);
 let count=0,size=0;
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
  const n=doc.accessors[p.attributes.POSITION].count;
  const bytes=Buffer.from(p.extras.walkIndex,'base64');
  assert.ok(bytes.length>=6&&bytes.length%6===0);
  for(let i=0;i<bytes.length;i+=6){
   const face=[0,2,4].map(o=>bytes.readUInt16LE(i+o));
   assert.ok(face.every(j=>j<n)&&new Set(face).size===3)
  }
  count+=bytes.length/6;size+=doc.accessors[p.indices].count/3;
  delete p.extras.walkIndex;
  if(!Object.keys(p.extras).length)delete p.extras
 }
 assert.deepEqual(doc,old);
 assert.ok(count<size*.2);
 console.log(name,size,'→',count,'triángulos en movimiento')
}

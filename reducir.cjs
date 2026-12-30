// Índices de paseo para los GLB estáticos del catálogo. Se ejecuta al construir la
// web. Las coordenadas, mapas, normales e índices de detalle se conservan intactos.
function compact(pos,uv,norm,tri,goal){
 const groups=new Map(),vertices=[],map=[];
 const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(let i=0;i<pos.length;i+=3){
  const p=[pos[i],pos[i+1],pos[i+2]],key=p.map(x=>Math.round(x*1e6)).join('|');
  if(!groups.has(key)){
   groups.set(key,vertices.length);
   vertices.push({p,q:new Float64Array(10),ids:[],faces:[]})
  }
  const id=groups.get(key);vertices[id].ids.push(i/3);map.push(id)
 }
 const normal=(a,b,c)=>cross(delta(vertices[b].p,vertices[a].p),delta(vertices[c].p,vertices[a].p));
 let faces=[];
 for(let i=0;i<tri.length;i+=3){
  const old=[tri[i],tri[i+1],tri[i+2]],ids=old.map(j=>map[j]);
  const u=normal(...ids),area=Math.hypot(...u);
  if(area<1e-12)continue;
  const [a,b,c]=u.map(v=>v/area),d=-dot([a,b,c],vertices[ids[0]].p);
  const plane=[a*a,a*b,a*c,a*d,b*b,b*c,b*d,c*c,c*d,d*d];
  for(const id of ids)for(let k=0;k<10;k++)vertices[id].q[k]+=plane[k];
  faces.push({ids,old})
 }
 function cost(i,j){
  const {p,q}=vertices[i],r=vertices[j].p,[x,y,z]=r;
  const v=delta(p,r);
  return x*(q[0]*x+2*(q[1]*y+q[2]*z+q[3]))+y*(q[4]*y+2*(q[5]*z+q[6]))+
   z*(q[7]*z+2*q[8])+q[9]+.032*dot(v,v)
 }
 // Colapsar aristas cortas de regiones planas. Cada tanda elige zonas
 // disjuntas y descarta los cambios que vuelven una cara del revés.
 for(let pass=0;faces.length>goal&&pass<60;pass++){
  const edges=[],seen=new Set(),merged=new Map(),busy=new Set();
  for(const v of vertices)v.faces.length=0;
  for(const f of faces){
   const t=f.ids;
   f.n=normal(...t);
   for(let k=0;k<3;k++){
    const a=t[k],b=t[(k+1)%3];vertices[a].faces.push(f);
    const key=Math.min(a,b)*65536+Math.max(a,b);
    if(seen.has(key))continue;
    seen.add(key);
    const x=cost(a,b),y=cost(b,a);edges.push(x<y?[x,a,b]:[y,b,a])
   }
  }
  edges.sort((a,b)=>a[0]-b[0]);
  for(const [,a,b] of edges){
   if(busy.has(a)||busy.has(b))continue;
   const source=vertices[a],dest=vertices[b];
   if(source.faces.some(f=>{
    if(f.ids.includes(b))return false;
    const n=normal(...f.ids.map(i=>i===a?b:i));
    return dot(n,f.n)<=.18*Math.sqrt(dot(n,n)*dot(f.n,f.n))
   }))continue;
   for(let j=0;j<10;j++)dest.q[j]+=source.q[j];
   merged.set(a,b);busy.add(b);
   for(const f of source.faces)for(const id of f.ids)busy.add(id);
   if(merged.size*2>=faces.length-goal)break
  }
  if(!merged.size)break;
  const next=[];
  for(const face of faces){
   const t=face.ids;
   for(let i=0;i<3;i++)t[i]=merged.get(t[i])??t[i];
   if(t[0]!==t[1]&&t[0]!==t[2]&&t[1]!==t[2])next.push(face)
  }
  faces=next
 }
 const result=[];
 for(const {ids,old} of faces)for(let k=0;k<3;k++){
  const a=old[k],v=vertices[ids[k]];
  // A cada lado de una costura seleccionar la coordenada del mismo trozo de textura.
  let score=Infinity,id=-1;
  for(const b of v.ids){
   const error=(uv[2*a]-uv[2*b])**2+(uv[2*a+1]-uv[2*b+1])**2+
    .015*((norm[3*a]-norm[3*b])**2+(norm[3*a+1]-norm[3*b+1])**2+(norm[3*a+2]-norm[3*b+2])**2);
   if(error<score){score=error;id=b}
  }
  result.push(id)
 }
 if(!result.length||result.some(i=>i<0||i>=pos.length/3))throw Error('Índices de paseo no válidos');
 return Buffer.from(Uint16Array.from(result).buffer).toString('base64')
}
module.exports=function build(glb,name){
 const size=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+size).toString());
 const bin=glb.subarray(20+size);
 const read=(id,dim)=>{
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],type=dim===1?Uint16Array:Float32Array;
  if(v.byteStride||(dim!==1&&a.count>65535)||a.componentType!==(dim===1?5123:5126))throw Error('Formato de mueble inesperado');
  return new type(bin.buffer,bin.byteOffset+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*dim)
 };
 for(const m of doc.meshes)for(const p of m.primitives){
  const a=p.attributes,tri=read(p.indices,1),n=tri.length/3;
  const goal=name.startsWith('potted')?Math.max(92,Math.floor(n*.148)):name.startsWith('dining')?590:name.startsWith('modern')?460:242;
  p.extras={...p.extras,walkIndex:compact(read(a.POSITION,3),read(a.TEXCOORD_0,2),read(a.NORMAL,3),tri,goal)}
 }
 const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
 const out=Buffer.concat([glb.subarray(0,20),json,pad,bin]);
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length+pad.length,12);
 return out
}

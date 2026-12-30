import {contains} from './espacio.mjs';

// Proyectar una caja con margen. Al cruzar el ojo conservamos todo el campo visual.
function interval(box,m){
 let lo=Infinity,hi=-Infinity;
 for(let k=0;k<8;k++){
  const x=k&1?box.min.x:box.max.x,y=k&2?box.min.y:box.max.y,z=k&4?box.min.z:box.max.z;
  const w=x*m[3]+y*m[7]+z*m[11]+m[15];
  if(w<.04)return [-1,1];
  const u=(x*m[0]+y*m[4]+z*m[8]+m[12])/w;
  lo=Math.min(lo,u);hi=Math.max(hi,u)
 }
 return [lo-.015,hi+.015]
}
export function portals(T,g,H){
 const edges=g.rooms.map(()=>[]),seen=new Map(),todo=[];
 const matrix=new T.Matrix4(),frustum=new T.Frustum();
 for(const e of g.walls){
  if(!e.s)continue;
  const a=g.rooms.indexOf(e.r),b=g.rooms.indexOf(e.s);
  if(a<0||b<0)continue;
  for(const h of e.holes){
   if(!['door','open','window'].includes(h.kind))continue;
   const [x,z]=h.p,dx=Math.abs(e.u)*h.width*.5+.09,dz=Math.abs(e.v)*h.width*.5+.09;
   const box=new T.Box3(new T.Vector3(x-dx,0,z-dz),new T.Vector3(x+dx,H,z+dz));
   edges[a].push({to:b,h,box});edges[b].push({to:a,h,box})
  }
 }
 function update(cam,closed){
  cam.updateMatrixWorld();
  matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  const point=[cam.position.x,cam.position.z],from=g.rooms.findIndex(r=>contains(r,point));
  seen.clear();todo.length=0;
  if(from<0){for(let i=0;i<edges.length;i++)seen.set(i,[-1,1]);return}
  seen.set(from,[-1,1]);todo.push(from);
  // Solo puede verse otra estancia a través de una cadena de huecos alineados.
  while(todo.length){
   const i=todo.pop(),span=seen.get(i);
   for(const {to,h,box} of edges[i]){
    if(to===from||closed.has(h)||!frustum.intersectsBox(box))continue;
    const u=interval(box,matrix.elements),a=Math.max(u[0],span[0]),b=Math.min(u[1],span[1]);
    if(a>b)continue;
    const prev=seen.get(to);
    if(prev&&a>=prev[0]&&b<=prev[1])continue;
    seen.set(to,prev?[Math.min(a,prev[0]),Math.max(b,prev[1])]:[a,b]);todo.push(to)
   }
  }
 }
 function test(box,room=-1){
  if(!frustum.intersectsBox(box))return false;
  if(room<0)return true;
  const span=seen.get(room);
  if(!span)return false;
  if(span[0]===-1&&span[1]===1)return true;
  const u=interval(box,matrix.elements);
  return u[0]<=span[1]&&u[1]>=span[0]
 }
 return {update,test,seen}
}

// Un único dibujo indexado. Solo cambia el índice cuando un objeto entra o sale del campo.
export function visibility(T,g,H,geo,ranges,split){
 const view=portals(T,g,H),motion=new T.BufferGeometry();
 for(const [key,a] of Object.entries(geo.attributes))motion.setAttribute(key,a);
 const src=geo.index.array;
 const buffer=new T.BufferAttribute(new src.constructor(src.length),1).setUsage(T.DynamicDrawUsage);
 motion.setIndex(buffer);
 geo.computeBoundingSphere();motion.boundingSphere=geo.boundingSphere;
 const point=new T.Vector3(),position=geo.attributes.position;
 for(const r of ranges){
  const box=new T.Box3(),start=r.start+(r.proxy?split:0);
  r.tri=src.subarray(start,start+r.count);
  for(const i of r.tri)box.expandByPoint(point.fromBufferAttribute(position,i));
  r.bounds=box.expandByScalar(.032)
 }
 let short=false;
 function select(models,low){
  let change=low!==short;short=low;
  for(const r of ranges){
   const active=!(models&&r.proxy)&&!(low&&r.fine)&&
    (view.test(r.bounds,r.room)||(r.other>=0&&view.test(r.bounds,r.other)));
   if(active!==r.visible){r.visible=active;change=true}
  }
  if(change){
   let count=0;
   for(const r of ranges)if(r.visible){
    const src=short&&r.light?r.light:r.tri;
    buffer.array.set(src,count);count+=src.length
   }
   buffer.clearUpdateRanges();
   if(count)buffer.addUpdateRange(0,count);
   buffer.needsUpdate=true;
   motion.setDrawRange(0,count)
  }
  return motion
 }
 return {...view,select,dispose(){motion.dispose()}}
}

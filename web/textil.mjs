import * as T from './three.module.min.js';
import {point} from './trazo.mjs';
import {contains} from './espacio.mjs';

// Superficies en metros. Las arrugas, las costuras y los pliegues comparten el mismo
// atlas de tejido. No hay simulaciones ni creación de objetos durante el paseo.
const pi=Math.PI;
function cloth(emit,x,z,y,a,color,n,m,sample,gloss=.45){
 const position=[],uv=[],tri=[],shade=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const [u,v,h,f,t,ao]=sample(i/n,j/m);
  position.push(u,v,h);uv.push(f,t);shade.push(ao);
  if(i&&j){
   const k=i+(n+1)*j;
   tri.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(tri);geo.computeVertexNormals();geo.userData.threads=shade;
 const light=[];
 for(let j=0;j<m;j+=2)for(let i=0;i<n;i+=2){
  const b=j*(n+1)+i,u=Math.min(2,n-i),v=Math.min(2,m-j)*(n+1);
  light.push(b,b+u,b+u+v,b,b+u+v,b+v)
 }
 geo.userData.light=light;
 emit(geo,x,z,1,1,y-.5,1,color,a,3,0,gloss);
 geo.dispose()
}
export function cushions(f,emit){
 const c=Math.cos(f.a),s=Math.sin(f.a);
 const cushion=(u,v,y,col,k,scale)=>{
  const w=.43*scale,h=.41*scale,lean=k*.22;
  cloth(emit,f.x+c*u-s*v,f.z+s*u+c*v,y,f.a,col,24,14,(a,b)=>{
   const d=a*2*pi,e=(b-.5)*pi;
   const soft=n=>Math.sign(n)*Math.pow(Math.abs(n),.56);
   const p=soft(Math.cos(d)*Math.cos(e)),q=soft(Math.sin(e));
   const rise=1-.075*p*p;
   const border=Math.exp(-Math.abs(Math.cos(d))*23);
   const t=Math.sin(9*p+3*q)*Math.sin(17*p-q);
   const r=.125*scale*soft(-Math.sin(d)*Math.cos(e))*(1-.15*p*p-.09*q*q+.055*t);
   return [(p*w+q*h*lean)*.5,(q*rise*h-p*w*lean)*.5,r-.069*q+.007*t,
    a*1.72,b*.87,(.91+.1*q+.038*t)*(1-.19*border)]
  })
 };
 for(const k of [-1,1]){
  const u=k*(f.w/2-.394);
  cushion(u,-f.d*.058,.611,k===1?'#e7d7b6':'#b96238',k,1.08);
  if(f.w>1.92&&k<0)cushion(u+.277,.062,.56,'#e3c7a1',-.43,.78)
 }
}
export function blanket(f,emit){
 const w=f.w+.054,d=f.d*.257;
 const c=Math.cos(f.a),s=Math.sin(f.a),v=f.d*.304;
 cloth(emit,f.x-s*v,f.z+c*v,.682,f.a,f.color||'#828875',36,15,(a,b)=>{
  const side=a*2-1,delta=Math.max(0,Math.abs(side)-.79)/.21;
  const u=Math.sign(side)*(Math.min(.79,Math.abs(side))*w/.79*.5+.026*Math.sin(delta*1.5));
  const ripple=Math.sin(37*a+1.6*b)+.52*Math.cos(21*a-2*b)+.27*Math.sin(91*a+3*b);
  return [u,.012*ripple+.009*Math.sin(9*b+6*a)-.252*delta*delta,
   d*(.5-b)+.02*Math.sin(8*a)+.014*ripple,a*f.w*1.58,b,
   .90+.04*ripple-.18*delta-(b<.1||b>.93?.16:0)]
 },.13)
}
// Los visillos se comprueban contra el contorno, los muebles y las columnas.
export function curtains(edge,h,H,t,items,posts,emit,box){
 const r=edge.r;
 if(!r||!['bed','live','study','day'].includes(r.n.kind)||h.width<.96)return;
 const {u,v}=edge,side=contains(r,[h.p[0]-.21*v,h.p[1]+.21*u])?1:-1;
 const a=Math.atan2(v,u)+(side<0?pi:0),offset=t/2+.116;
 const center=at=>{
  const [x,z]=point(edge,at);return [x-v*side*offset,z+u*side*offset]
 };
 const w=Math.min(.39,h.width*.185);
 const spans=[];
 for(const sign of [-1,1]){
  const at=h.t+sign*(h.width*.5-.045);
  if(at<w*.52||at>edge.len-w*.52)continue;
  const points=[at-.53*w,at,at+.53*w].map(center);
  if(points.some(([x,z])=>!contains(r,[x,z])||
    items.some(f=>f.type!=='rug'&&Math.abs(f.x-x)<f.W/2+.048&&Math.abs(f.z-z)<f.D/2+.048)||
    posts.some(([X,Z,W,D])=>Math.abs(X-x)<W/2+.06&&Math.abs(Z-z)<(D||W)/2+.06)))continue;
  spans.push(at);
  const [x,z]=points[1];
  cloth(emit,x,z,0,a,'#e9dfca',34,7,(i,j)=>{
   const phase=2*pi*(i*4.29+.058*Math.sin(4*j+i*5));
   const fold=Math.sin(phase)+.17*Math.sin(2*phase+.3);
   return [(i-.5)*w*(1.12-.2*j)+.01*Math.sin(7*j),
    .022+j*(H-.146)+.009*(1-j)*fold,.046*fold+.012*(1-j),i*1.19,j*4.1,
    .82+.16*fold+.035*j-.09*j**8]
  })
 }
 if(!spans.length)return;
 const [x,z]=center(h.t);
 box(x,z,Math.min(edge.len,h.width+w+.04),.048,H-.135,.042,'#8a6e4a',a,0,.012,.62)
}
export function carpet(f,r,box){
 const c=Math.cos(f.a),s=Math.sin(f.a);
 for(const size of [1,.83,.68]){
  const w=(f.w+.36)*size,d=1.72*size,front=f.d*.5+d*.5-.087;
  const x=f.x-s*front,z=f.z+c*front;
  if(![-1,0,1].every(i=>[-1,0,1].every(j=>contains(r,[x+c*i*(w*.5+.09)-s*j*(d*.5+.09),z+s*i*(w*.5+.09)+c*j*(d*.5+.09)]))))continue;
  box(x,z,w,d,.001,.009,'#d7c5a5',f.a,8);return
 }
}

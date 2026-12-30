import * as T from './three.module.min.js';
import {finishes,lightmap} from './acabados.mjs';
import {decorate} from './detalle.mjs';
import {palettes} from './muebles.mjs';
import {sofa} from './sofa.mjs';
import {point,inside} from './trazo.mjs';

// Una malla indexada para toda la vivienda. No hay un paso de sombras por fotograma.
const vertex=`
 attribute vec4 tone;
 attribute vec2 finish;
 varying vec3 vTint,vPos,vN;
 varying vec2 vUV;
 varying float vKind,vGloss;
 void main(){
  vPos=position;vN=normal;vTint=tone.rgb;vUV=uv;vKind=finish.x;vGloss=finish.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment=`
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 uniform vec4 lot;
 uniform float height;

 varying vec3 vTint,vPos,vN;
 varying vec2 vUV;
 varying float vKind,vGloss;
 void main(){
  vec3 n=normalize(vN);
  vec3 viewDir=normalize(cameraPosition-vPos);
  float tile=floor(vKind+.5);
  vec2 offset=vec2(mod(tile,3.),floor(tile/3.));
  vec2 uv=fract(vUV);
  if(tile==6.)uv=clamp(vUV*.8+.1+vec2(-viewDir.x-viewDir.z,viewDir.y)*.061,.01,.99);
  vec2 t=(offset+.007+uv*.986)/3.;
  vec3 tex=textureGrad(tiles,t,dFdx(vUV)*.327,dFdy(vUV)*.327).rgb;
  vec3 film=tex*vTint;
  vec3 light=texture2D(lighting,(vPos.xz-lot.xy)/lot.zw).rgb;
  float floorMask=1.-smoothstep(.007,.145,vPos.y);
  float up=max(0.,n.y);
  float normLight=dot(n,normalize(vec3(-.53,.81,.39)));
  float ambient=.839+normLight*.216+up*.06;
  float edge=smoothstep(.0,.44,min(height-vPos.y,vPos.y));
  ambient*=mix(.68,1.,max(edge,abs(n.y)));
  float daylight=smoothstep(.44,1.,light.r);
  vec3 bounce=mix(vec3(.885,.887,.92),vec3(1.17,1.12,1.038),daylight);
  float head=smoothstep(height-.58,height-.03,vPos.y);
  bounce=mix(bounce,vec3(1.04,1.024,.99),head);
  ambient=mix(ambient,.932,head*max(0.,-n.y));
  bounce=mix(bounce,light*1.24,floorMask*.96);
  if(tile==3.)ambient*=.92+up*.11;
  vec3 col=film*bounce*ambient;
  {
   vec3 halfV=normalize(viewDir+vec3(-.44,.81,.39));
   float shine=pow(max(0.,dot(n,halfV)),21.)*.28+pow(1.-abs(clamp(dot(n,viewDir),-1.,1.)),3.)*.25;
   col+=vec3(shine*vGloss);
  }
  col+=.062*vec3(1.,.945,.84)*max(0.,n.y)*daylight;
  if(tile==6.)col=tex*1.08+vec3(.045,.055,.062);
  if(vGloss>1.5)col=film*1.12;
  float vignette=dot(viewDir,normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])));
  col*=.83+.17*vignette;
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
 }`;
// El sombreado reducido comparte la malla, las coordenadas y los mapas. No altera el proyecto.
const motionVertex=`
 attribute vec4 tone;
 attribute vec2 finish;
 uniform vec4 lot;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  float k=finish.x;
  vUV=uv;vOffset=vec2(mod(k,3.),floor(k/3.));
  if(k==6.){
   vec3 dir=normalize(cameraPosition-position);
   vUV=clamp(uv*.80+.1+vec2(-dir.x-dir.z,dir.y)*.061,.012,.988);
  }
  float lit=.85+dot(normal,vec3(-.106,.16,.08))+.051*max(normal.y,0.);
  if(normal.y<-.95)lit=.92;
  vPaint=tone.rgb*lit;
  if(k==6.||finish.y>1.5)vPaint=tone.rgb*1.14;
  vFloor=(position.xz-lot.xy)/lot.zw;
  vSun=position.y<.03&&normal.y>.95?1.:0.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const motionFragment=`
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  vec3 albedo=textureLod(tiles,(vOffset+.007+fract(vUV)*.986)/3.,1.).rgb;
  vec3 sun=textureLod(lighting,vFloor,1.).rgb;
  vec3 light=mix(vec3(.854,.858,.889)+.224*sun,sun*1.25,vSun);
  gl_FragColor=vec4(albedo*vPaint*light,1.);
 }`;
const plain=new T.BoxGeometry(),soft=new T.BoxGeometry(1,1,1,3,3,3);
const cone=new T.CylinderGeometry(.5,.4,1,16),round=new T.CylinderGeometry(.5,.5,1,18);
const pillow=new T.SphereGeometry(.5,12,8),leaf=new T.SphereGeometry(.5,6,4);
const colors=new Map();
const decode=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
function decodeModel(source){
 const [,v,i,c]=source;
 return [Float32Array.from(new Uint16Array(decode(v).buffer),n=>n/65535),new Uint16Array(decode(i).buffer),decode(c)]
}
let sofaMesh;
function shade(hex){
 if(!colors.has(hex)){
  const value=new T.Color(hex).convertLinearToSRGB();colors.set(hex,value.toArray())
 }
 return colors.get(hex)
}
export function residence(p,g,items){
 const H=p.h,b=g.box;
 const pos=[],nrm=[],tone=[],uv=[],finish=[],index=[];
 const lights=g.walls.flatMap(e=>e.holes.filter(h=>h.kind==='window').map(h=>h.p)).slice(0,40);
 function emit(geo,x,z,w,d,y,h,color,a=0,kind=0,radius=0,gloss=.1,tilt=0,roll=0){
  if(w<=0||d<=0||h<=0)return;
  const start=pos.length/3,cos=Math.cos(a),sin=Math.sin(a),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
  const [red,green,blue]=shade(color);
  const A=geo.attributes,verts=A.position.array,norm=A.normal.array,box=geo===plain||geo===soft,flat=!box&&geo!==round&&geo!==cone&&geo!==pillow&&geo!==leaf;
  const r=Math.min(w*.49,d*.49,h*.49,radius);
  let fill=0;
  if(!flat)for(const [lx,lz] of lights)fill=Math.max(fill,1/(1+.24*((lx-x)**2+(lz-z)**2)));
  for(let i=0;i<verts.length;i+=3){
   let X=verts[i]*w,Y=verts[i+1]*h,Z=verts[i+2]*d,N=norm[i],M=norm[i+1],L=norm[i+2];
   if(geo===soft){
    const shift=(u,size)=>Math.sign(u)*((Math.abs(u)<size*.3?0:1)*r);
    const k=shift(X,w),m=shift(Y,h),q=shift(Z,d);
    const len=Math.sqrt(k*k+m*m+q*q)||1;
    N=k/len;M=m/len;L=q/len;
    X=Math.sign(X)*(w*.5-r)+N*r;Y=Math.sign(Y)*(h*.5-r)+M*r;Z=Math.sign(Z)*(d*.5-r)+L*r
   }else if(!box&&!flat){
    const norm=Math.hypot(N/w,M/h,L/d)||1;N/=norm*w;M/=norm*h;L/=norm*d
   }
   const dx=cr*X-sr*Y,dy=sr*X+cr*Y,dz=ct*Z+st*dy;
   const wx=x+dx*cos-dz*sin,wy=y+h/2+ct*dy-st*Z,wz=z+dx*sin+dz*cos;
   const nx=cr*N-sr*M,ny=sr*N+cr*M,nz=ct*L+st*ny;
   const aY=ct*ny-st*L;
   pos.push(wx,wy,wz);nrm.push(nx*cos-nz*sin,aY,nx*sin+nz*cos);
   let light=.995+fill*.115;
   if(geo===soft||geo===pillow)light*=.965+.035*M;
   if(kind===1||kind===3)light*=.97;
   if(kind===6||kind===7||kind===8)uv.push(X/w+.5,kind===8?Z/d+.5:.5-Y/h);
   else if(flat)uv.push(wx*.34,wz*.34);
   else{
    const front=Math.abs(L)>.54;
    const u=front?X:Math.abs(N)>.54?Z:X,v=front||Math.abs(N)>.54?Y:Z;
    const turn=kind===1&&h>1.3,scale=kind===3?1.64:kind===1?.71:.55;
    uv.push((turn?v:u)*scale+.54,(turn?u:v)*scale+.38)
   }
   tone.push(red*light,green*light,blue*light,1);finish.push(kind,gloss)
  }
  if(geo.index){for(const i of geo.index.array)index.push(i+start)}
  else for(let j=start;j<pos.length/3;j++)index.push(j)
 }
 function box(x,z,w,d,y,h,color,a=0,kind=0,r=0,gloss=.1,tilt=0,roll=0,shape=''){
  emit(shape==='sphere'?pillow:shape==='leaf'?leaf:shape==='pot'?cone:shape==='round'?round:r?soft:plain,x,z,w,d,y,h,color,a,kind,r,gloss,tilt,roll)
 }
 function model(f,[v,tri,rgb],height,offset,soft){
  const c=Math.cos(f.a),s=Math.sin(f.a),vert=[];
  const tint=shade(f.color||palettes[f.style]?.[1]||'#7a8275');
  for(let i=0;i<v.length;i+=3){
   const x=(v[i]-.5)*f.w,z=(v[i+1]-.5)*f.d;
   vert.push(new T.Vector3(f.x+c*x-s*z,offset+v[i+2]*height,f.z+s*x+c*z))
  }
  const normals=Array.from(vert,()=>new T.Vector3()),n=new T.Vector3(),e=new T.Vector3();
  for(let j=0;j<tri.length;j+=3){
   const a=tri[j],b=tri[j+1],c=tri[j+2];
   n.subVectors(vert[b],vert[a]).cross(e.subVectors(vert[c],vert[a]));
   normals[a].add(n);normals[b].add(n);normals[c].add(n)
  }
  for(const a of normals)a.normalize();
  for(let j=0;j<tri.length;j+=3){
   const weight=soft?.76+.46*Math.min(1,(rgb[j]+rgb[j+1]+rgb[j+2])/136):1;
   for(let k=0;k<3;k++){
    const id=tri[j+k],q=vert[id],a=normals[id];
    index.push(pos.length/3);pos.push(q.x,q.y,q.z);nrm.push(a.x,a.y,a.z);
    if(soft||f.painted)tone.push(tint[0]*weight,tint[1]*weight,tint[2]*weight,1);
    else tone.push(rgb[j]/255,rgb[j+1]/255,rgb[j+2]/255,1);
    uv.push(q.x+q.z,q.y);finish.push(soft?3:0,.14)
   }
  }
 }
 for(const room of g.rooms){
  const wet=['bath','kitchen','wc','laundry'].includes(room.n.kind);
  for(const [outline,...voids] of room.shapes||[[room.poly]]){
   const path=ring=>ring.map(([x,z])=>new T.Vector2(x,-z));
   const shape=new T.Shape(path(outline));
   for(const v of voids)shape.holes.push(new T.Path(path(v)));
   const plane=new T.ShapeGeometry(shape);
   plane.rotateX(-Math.PI/2);
   emit(plane,0,0,1,1,-.5,1,wet?'#ece7dc':'#e4be93',0,wet?4:2,0,.29);
   plane.dispose()
  }
  const [x,z]=room.at;
  if(inside(room.poly,[x,z])){
   box(x,z,.37,.37,H-.073,.072,'#8e7451',0,0,0,.45,0,0,'round');
   box(x,z,.34,.34,H-.083,.024,'#fff6d8',0,0,0,2,0,0,'round')
  }
 }
 box(b.x+b.w/2,b.y+b.d/2,b.w+.6,b.d+.6,H,.024,'#fffdf7');
 for(const e of g.walls){
  const a=Math.atan2(e.v,e.u),t=e.s?p.th:p.th+.048;
  const part=(from,to,y,h,color,th=t,kind=0,offset=0,gloss=.05)=>{
   const [x,z]=point(e,(from+to)/2);
   box(x-e.v*offset,z+e.u*offset,to-from,th,y,h,color,a,kind,0,gloss)
  };
  const wall=(l,r,b=0,h=H)=>{
   if(r<=l||h<.002)return;
   part(l,r,b,h,'#fffaf3');
   if(!b){part(l,r,0,.094,'#d6cbbd',t+.028);part(l,r,.094,.012,'#fdfbf4',t+.032)}
   if(b+h>=H-.001){part(l,r,H-.06,.06,'#efe5d6',t+.018);part(l,r,H-.033,.033,'#fffaf1',t+.043)}
  };
  let start=-t*.39;
  for(const o of e.holes.slice().sort((a,b)=>a.a-b.a)){
   wall(start,o.a);start=o.b;
   if(o.kind==='open')continue;
   const win=o.kind==='window',bot=win?o.sill??.85:0,top=Math.min(H,bot+(o.height||(win?1.35:2.08)));
   const trim=win?'#374449':'#b58962',kind=win?0:1;
   wall(o.a,o.b,0,bot);wall(o.a,o.b,top,H-top);
   for(const x of [o.a,o.b]){
    part(x-.043,x+.043,bot,top-bot,trim,t+.04,kind);
    part(x-.024,x+.024,bot,top-bot,win?'#59615f':'#e0c49d',t+.047,kind)
   }
   part(o.a-.041,o.b+.041,top-.035,.076,trim,t+.04,kind);
   if(win){
    part(o.a,o.b,bot,top-bot,'#ffffff',.016,6);
    part(o.a-.07,o.b+.07,bot-.05,.075,'#fff9e6',t+.175,5);
    part(o.t-.025,o.t+.025,bot,top-bot,trim,.066);
    part(o.a,o.b,bot+.023,.04,trim,.068);
    part(o.a,o.b,top-.115,.076,'#e1d8bd',t+.053,3);
    for(let i=0;i<4;i++)part(o.a,o.b,top-.158-i*.028,.012,'#dbceae',t+.022,1)
   }else{
    part(o.a,o.b,.001,.012,'#c7ab82',t+.055,1);
    if(o.kind==='entry'){
     part(o.a,o.b,.01,top,'#b68460',.055,1);
     for(const j of [.27,.69,1.11,1.53])part(o.a,o.b,j,.008,'#704f39',.059);
     part(o.a+.07,o.a+.23,.99,.04,'#50473d',.162)
    }
   }
  }
  wall(start,e.len+t*.39)
 }
 for(const [x,z,w,d,circle] of p.posts)box(x,z,w,d||w,0,H,'#e7e1d4',0,5,0,.1,0,0,circle?'round':'');
 for(const obj of items){
  if(obj.model){model(obj,obj.model,obj.height,.017+(obj.lift||0),false);continue}
  if(obj.type==='sofa'&&obj.w>1.3){
   sofaMesh??=decodeModel(sofa);
   model(obj,sofaMesh,.83,.008,true);
   for(const i of [-1,1]){
    const u=i*(obj.w*.5-.323),v=-obj.d*.095,c=Math.cos(obj.a),s=Math.sin(obj.a);
    box(obj.x+c*u-s*v,obj.z+s*u+c*v,.38,.175,.42,.353,i<0?'#dca46a':'#efe6cb',obj.a,3,.086,.14,.42,-i*.25)
   }
   continue
  }
  decorate(obj,box,H)
 }
 // Obras en pared solo sobre paños despejados.
 for(const room of g.rooms){
  if(!items.length||!['bed','study','hall','live','day'].includes(room.n.kind))continue;
  const walls=g.walls.filter(e=>e.r===room||e.s===room).sort((a,b)=>b.len-a.len);
  for(const e of walls){
   if(e.len<1.38||e.holes.some(h=>Math.abs(h.t-e.len/2)<h.width/2+.63))continue;
   const [x,z]=point(e,e.len/2);
   if(items.some(f=>['wardrobe','shelf','fridge','kitchen','media'].includes(f.type)&&Math.abs(f.x-x)<f.W/2+.62&&Math.abs(f.z-z)<f.D/2+.62))continue;
   const a=Math.atan2(e.v,e.u),s=inside(room.poly,[x-e.v*.15,z+e.u*.15])?1:-1;
   const d=(e.s?p.th:p.th+.048)/2+.023;
   box(x-s*e.v*d,z+s*e.u*d,.94,.045,1.21,.8,'#513829',a,1);
   box(x-s*e.v*(d+.023),z+s*e.u*(d+.023),.897,.008,1.23,.76,'#ffffff',a,7);break
  }
 }
 const geo=new T.BufferGeometry();
 for(const [key,arr,n] of [['position',pos,3],['normal',nrm,3],['tone',tone,4],['uv',uv,2],['finish',finish,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
 geo.setIndex(index);
 const tiles=finishes(),lighting=lightmap(g,p,items);
 const uniforms={tiles:{value:tiles},lighting:{value:lighting},height:{value:H},lot:{value:new T.Vector4(b.x,b.y,b.w,b.d)}};
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
 const quick=new T.ShaderMaterial({vertexShader:motionVertex,fragmentShader:motionFragment,uniforms});
 const scene=new T.Scene();scene.background=new T.Color('#c7e4ee');
 const mesh=new T.Mesh(geo,mat);mesh.matrixAutoUpdate=false;scene.add(mesh);
 return {scene,
  quality(low){mesh.material=low?quick:mat},
  dispose(){geo.dispose();lighting.dispose();tiles.dispose();mat.dispose();quick.dispose()}
 }
}

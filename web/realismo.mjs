import {joinWalk} from './lote.mjs';
import {continuity} from './continuidad.mjs';
import {contacts} from './oclusion.mjs';
import {blanket,cushions,curtains,carpet} from './textil.mjs';
import {visibility} from './visibilidad.mjs';
import * as T from './three.module.min.js';
import {finishes,lightmap} from './acabados.mjs';
import {decorate} from './detalle.mjs';
import {palettes} from './muebles.mjs';
import {sofa} from './sofa.mjs';
import {point,inside} from './trazo.mjs';

import {sunlight} from './sol.mjs';
import {lightingKit,pbrVertex,pbrFragment,lightVertex,lightFragment,dayVertex,dayFragment,economyFragment} from './luz.mjs';
import {equipment} from './equipamiento.mjs';
import {occupant,panels} from './persona.mjs';
import {lineOfSight,contains} from './espacio.mjs';

const plain=new T.BoxGeometry(),soft=new T.BoxGeometry(1,1,1,3,3,3);
const shadeForm=new T.CylinderGeometry(.36,.5,1,24);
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
// Remate horizontal de los muros seccionados al retirar el techo.
function section(g,p){
 const y=Math.min(p.h-.14,2.24),positions=[];
 for(const e of g.walls){
  const half=(p.th+(e.s?0:.048))*.5;
  function cap(a,b){
   if(b<=a)return;
   for(const [u,v] of [[a,1],[b,1],[b,-1],[a,1],[b,-1],[a,-1]]){
    const [x,z]=point(e,u);
    positions.push(x-e.v*half*v,y+.001,z+e.u*half*v)
   }
  }
  let from=-half*.8;
  for(const h of e.holes.slice().sort((a,b)=>a.a-b.a)){
   const top=h.kind==='window'?(h.sill??.85)+(h.height||1.35):h.height||2.08;
   if(h.kind!=='open'&&top<y)continue;
   cap(from,h.a);from=h.b
  }
  cap(from,e.len+half*.8)
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 return new T.Mesh(geometry,new T.MeshBasicMaterial({color:'#53605c',side:T.DoubleSide}))
}
export function residence(p,g,items,refresh){
 const H=p.h,b=g.box;
 const pos=[],nrm=[],tone=[],uv=[],finish=[],index=[],mobile=[];
 let zone=0;
 const ranges=[];
 let cluster=-1,other=-1;
 const zoneOf=id=>g.rooms.findIndex(r=>r.n.id===id)+1;
 const lights=g.walls.flatMap(e=>e.holes.filter(h=>h.kind==='window').map(h=>h.p)).slice(0,40);
 function emit(geo,x,z,w,d,y,h,color,a=0,kind=0,radius=0,gloss=.1,tilt=0,roll=0,proxy=false){
  if(w<=0||d<=0||h<=0)return;
  const start=pos.length/3,cos=Math.cos(a),sin=Math.sin(a),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
  const [red,green,blue]=shade(color);
  const A=geo.attributes,verts=A.position.array,norm=A.normal.array,box=geo===plain||geo===soft,flat=!box&&geo!==round&&geo!==shadeForm&&geo!==cone&&geo!==pillow&&geo!==leaf;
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
   if(geo.userData.threads){
    light*=geo.userData.threads[i/3];uv.push(A.uv.getX(i/3),A.uv.getY(i/3))
   }
   else if(kind===6||kind===7||kind===8)uv.push(X/w+.5,kind===8?Z/d+.5:.5-Y/h);
   else if(flat)uv.push(wx*.34,wz*.34);
   else{
    const front=Math.abs(L)>.54;
    const u=front?X:Math.abs(N)>.54?Z:X,v=front||Math.abs(N)>.54?Y:Z;
    const turn=kind===1&&h>1.3,scale=kind===3?1.64:kind===1?.71:.55;
    uv.push((turn?v:u)*scale+.54,(turn?u:v)*scale+.38)
   }
   tone.push(red*light,green*light,blue*light,zone);finish.push(kind,gloss)
  }
  const dest=proxy?mobile:index;
  const first=dest.length;
  if(geo.index){for(const i of geo.index.array)dest.push(i+start)}
  else for(let j=start;j<pos.length/3;j++)dest.push(j);
  let light=geo.userData.light?.map(i=>start+i);
  if(geo===soft){
   // La caja de navegación reutiliza los vértices exteriores de cada cara biselada.
   light=[];
   for(let f=0;f<6;f++){
    const a=start+16*f;
    light.push(a,a+12,a+3,a+12,a+15,a+3)
   }
  }else if(geo===leaf||geo===pillow){
   // Hojas y globos de las luminarias ocupan pocos píxeles al caminar.
   const cols=geo===leaf?6:12,rows=geo===leaf?4:8;
   light=[];
   for(let j=0;j<rows;j+=2)for(let i=0;i<cols;i+=2){
    const b=start+j*(cols+1)+i,c=b+2*(cols+1);
    if(j)light.push(b+2,b,c+2);
    if(j+2<rows)light.push(b,c,c+2)
   }
  }else if(geo===round||geo===cone||geo===shadeForm){
   const n=geo===round?18:geo===cone?16:24;
   light=[];
   const stride=geo===round?(w<.026?6:3):geo===shadeForm?3:2;
   for(let i=0;i<n;i+=stride){
    const j=i+stride,b=start+n+1;
    light.push(start+i,b+i,start+j,b+i,b+j,start+j);
    if(i>0&&j<n)light.push(start,start+i,start+j,b,b+j,b+i)
   }
  }
  ranges.push({room:cluster,other,start:first,count:dest.length-first,proxy,light,box,
   fine:!flat&&kind!==6&&((Math.min(w,h,d)<.014&&Math.max(w,h,d)<.35)||Math.max(w,h,d)<.048)})
 }
 function box(x,z,w,d,y,h,color,a=0,kind=0,r=0,gloss=.1,tilt=0,roll=0,shape='',proxy=false){
  emit(shape==='shade'?shadeForm:shape==='sphere'?pillow:shape==='leaf'?leaf:shape==='pot'?cone:shape==='round'?round:r?soft:plain,x,z,w,d,y,h,color,a,kind,r,gloss,tilt,roll,proxy)
 }
 function model(f,[v,tri,rgb],height,offset,soft){
  const range={room:cluster,start:index.length,count:tri.length,proxy:false};
  ranges.push(range);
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
  // El tapizado comparte normales. Agrupar vértices cercanos minimiza los
  // triángulos del sofá en movimiento sin reemplazarlo por un bloque.
  if(soft){
   const colors=new Float32Array(vert.length),counts=new Uint16Array(vert.length);
   for(let j=0;j<tri.length;j+=3){
    const w=.76+.46*Math.min(1,(rgb[j]+rgb[j+1]+rgb[j+2])/136);
    for(let k=0;k<3;k++){colors[tri[j+k]]+=w;counts[tri[j+k]]++}
   }
   const first=pos.length/3,cell=new Map(),remap=[];
   for(let j=0;j<vert.length;j++){
    const q=vert[j],a=normals[j],weight=colors[j]/(counts[j]||1);
    pos.push(q.x,q.y,q.z);nrm.push(a.x,a.y,a.z);
    tone.push(tint[0]*weight,tint[1]*weight,tint[2]*weight,zone);
    uv.push(q.x+q.z,q.y);finish.push(3,.14);
    const key=Math.round(q.x*12)+','+Math.round(q.y*13)+','+Math.round(q.z*12);
    if(!cell.has(key))cell.set(key,j+first);
    remap.push(cell.get(key))
   }
   const light=[],seen=new Set();
   for(let j=0;j<tri.length;j+=3){
    index.push(tri[j]+first,tri[j+1]+first,tri[j+2]+first);
    const a=remap[tri[j]],b=remap[tri[j+1]],c=remap[tri[j+2]];
    if(a===b||a===c||b===c)continue;
    const key=a<b&&a<c?[a,b,c]:b<c?[b,c,a]:[c,a,b];
    const id=key.join(':');
    if(!seen.has(id)){light.push(a,b,c);seen.add(id)}
   }
   range.light=light;return
  }
  for(let j=0;j<tri.length;j+=3){
   for(let k=0;k<3;k++){
    const id=tri[j+k],q=vert[id],a=normals[id];
    index.push(pos.length/3);pos.push(q.x,q.y,q.z);nrm.push(a.x,a.y,a.z);
    if(f.painted)tone.push(...tint,zone);
    else tone.push(rgb[j]/255,rgb[j+1]/255,rgb[j+2]/255,zone);
    uv.push(q.x+q.z,q.y);finish.push(['bed','dining','sofa'].includes(f.type)?3:0,.14)
   }
  }
 }
 for(const room of g.rooms){
  zone=zoneOf(room.n.id);cluster=zone-1;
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
 zone=0;cluster=-1;
 box(b.x+b.w/2,b.y+b.d/2,b.w+.6,b.d+.6,H,.024,'#fffdf7');
 for(const e of g.walls){
  const a=Math.atan2(e.v,e.u),t=e.s?p.th:p.th+.048;
  cluster=g.rooms.indexOf(e.r);other=g.rooms.indexOf(e.s);
  const part=(from,to,y,h,color,th=t,kind=0,offset=0,gloss=.05)=>{
   const [x,z]=point(e,(from+to)/2);
   box(x-e.v*offset,z+e.u*offset,to-from,th,y,h,color,a,kind,0,gloss)
  };
  const wall=(l,r,b=0,h=H)=>{
   if(r<=l||h<.002)return;
   part(l,r,b,h,'#fffaf3',t,0,0,-.31);
   if(!b){part(l,r,0,.094,'#d6cbbd',t+.028);part(l,r,.094,.012,'#fdfbf4',t+.032)}
   if(b+h>=H-.001){part(l,r,H-.06,.06,'#efe5d6',t+.018);part(l,r,H-.03,.029,'#fffaf1',t+.041)}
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
    zone=e.r?zoneOf(e.r.n.id):0;
    part(o.a,o.b,bot,top-bot,'#ffffff',.016,6);
    cluster=zone-1;
    if(items.length)curtains(e,o,H,t,items,p.posts,emit,box);
    cluster=g.rooms.indexOf(e.r);
    zone=0;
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
 cluster=other=-1;
 for(const [x,z,w,d,circle] of p.posts)box(x,z,w,d||w,0,H,'#e7e1d4',0,5,0,.1,0,0,circle?'round':'');
 for(const obj of items){
  const next=zoneOf(obj.room);
  cluster=next-1;
  zone=next;
  if(obj.model){model(obj,obj.model,obj.height,.017+(obj.lift||0),false);continue}
  if(obj.type==='sofa'&&obj.w>1.3){
   sofaMesh??=decodeModel(sofa);
   model(obj,sofaMesh,.83,.008,true);
   cushions(obj,emit);
   if(cluster>=0&&!items.some(o=>o.room===obj.room&&o.type==='rug'))carpet(obj,g.rooms[cluster],box);
   continue
  }
  decorate(obj,box,H);
  if(obj.type==='bed')blanket({...obj,color:obj.color||palettes[obj.style]?.[1]},emit)
 }
 cluster=-1;
 zone=0;
 // Obras en pared solo sobre paños despejados.
 for(const room of g.rooms){
  if(!items.length||!['bed','study','hall','live','day'].includes(room.n.kind))continue;
  cluster=zoneOf(room.n.id)-1;
  const walls=g.walls.filter(e=>e.r===room||e.s===room).sort((a,b)=>b.len-a.len);
  for(const e of walls){
   const couch=items.find(f=>f.room===room.n.id&&f.type==='sofa'&&f.w>1.3);
   const behind=couch&&(couch.x-e.a[0])*e.u+(couch.z-e.a[1])*e.v;
   const center=behind>.84&&behind<e.len-.84&&
    Math.abs((couch.x-e.a[0])*e.v-(couch.z-e.a[1])*e.u)<.86;
   const u=center?behind:e.len/2,W=center?1.26:.94;
   if(e.len<W+.44||e.holes.some(h=>Math.abs(h.t-u)<h.width/2+W*.5+.14))continue;
   const [x,z]=point(e,u);
   if(items.some(f=>f.room===room.n.id&&['wardrobe','shelf','fridge','kitchen','media'].includes(f.type)&&Math.abs(f.x-x)<f.W/2+.62&&Math.abs(f.z-z)<f.D/2+.62))continue;
   const a=Math.atan2(e.v,e.u),s=inside(room.poly,[x-e.v*.15,z+e.u*.15])?1:-1;
   const d=(e.s?p.th:p.th+.048)/2+.023;
   box(x-s*e.v*d,z+s*e.u*d,W,.045,1.21,.8,'#513829',a,1);
   box(x-s*e.v*(d+.023),z+s*e.u*(d+.023),W-.034,.006,1.227,.766,'#f7f0e2',a);
   box(x-s*e.v*(d+.027),z+s*e.u*(d+.027),W-.155,.004,1.28,.66,'#ffffff',a,7);break
  }
 }
 const geo=new T.BufferGeometry();
 for(const [key,arr,n] of [['position',pos,3],['normal',nrm,3],['tone',tone,4],['uv',uv,2],['finish',finish,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
 const all=index.concat(mobile);
 geo.setIndex(all);
 const view=visibility(T,g,H,geo,ranges,index.length);
 const tiles=finishes(),lighting=lightmap(g,p,items);
 const kit=lightingKit(g,H,lighting,tiles,items),uniforms=kit.uniforms;
 const sun=sunlight(g,H,geo,uniforms),depth=contacts(uniforms),history=continuity(uniforms);
 const mat=new T.ShaderMaterial({vertexShader:pbrVertex,fragmentShader:pbrFragment,uniforms});
 const quick=new T.ShaderMaterial({vertexShader:lightVertex,fragmentShader:lightFragment,uniforms});
 const economy=new T.ShaderMaterial({defines:{ECONOMY:1},vertexShader:lightVertex,fragmentShader:economyFragment,uniforms});
 const daylight=new T.ShaderMaterial({vertexShader:dayVertex,fragmentShader:dayFragment,uniforms});
 const scene=new T.Scene();scene.background=new T.Color('#c7e4ee');
 const mesh=new T.Mesh(geo,mat);mesh.matrixAutoUpdate=false;scene.add(mesh);
 let cap=null;
 let combined=null;
 uniforms.furnitureMap={value:null};
 const gear=equipment(scene,items,uniforms,refresh,g,batch=>{
  const small=joinWalk(geo,ranges,batch,uniforms);
  const cull=visibility(T,g,H,small.joined,small.blocks,0);
  combined={cull,dispose(){cull.dispose();small.dispose()}}
 });
 const body=occupant(scene),doors=panels(scene);
 const ray=new T.Raycaster();

 function hit(u,v,camera,state){
  ray.setFromCamera(new T.Vector2(u*2-1,1-v*2),camera);
  const a=ray.ray.origin,d=ray.ray.direction;
  if(state.camera===3){
   const q=[a.x-d.x*a.y/d.y,a.z-d.z*a.y/d.y];
   const i=g.rooms.findIndex(r=>contains(r,q));
   return i>=0?{jump:i}:null
  }
  const face=ray.intersectObject(mesh,false)[0];
  const gap=lineOfSight(g,a,d);
  const object=gear.pick(ray);
  if(object&&object.distance<(face?.distance??Infinity)&&object.distance<(gap?.d??Infinity)){
   if(object.textile)return {action:'fabric',index:object.room};
   return null
  }
  if(gap&&(!face||gap.d<face.distance+.08)){
   if(gap.h.kind==='window')return {action:'blind',index:g.rooms.indexOf(gap.e.r)};
   return {action:'door'+state.doors.findIndex(o=>o.h===gap.h)}
  }
  if(!face)return;
  const j=face.face.a,attrs=mesh.geometry.attributes,k=attrs.finish.getX(j),index=attrs.tone.getW(j)-1;
  if(k===9)return index>=0?{action:'fabric',index}:null;
  if(attrs.finish.getY(j)<0){
   const q=face.point.clone().addScaledVector(face.face.normal,.06);
   const id=g.rooms.findIndex(r=>contains(r,[q.x,q.z]));
   if(id>=0)return {action:'paint',index:id}
  }
  if(index<0)return;
  if(face.point.y<.025)return {action:'floor',index};
  if(k===6)return {action:'blind',index};
  if(face.point.y>H-.16||attrs.finish.getY(j)>1.1)return {action:'light',index};
  if(k===3)return {action:'fabric',index}
 }
 return {scene,hit,load:gear.load,
  quality(level){mesh.material=level===0?economy:level<3?quick:mat},
  draw(renderer,cam,pose,eye,state,moving,tier,job){
   if(pose.cut&&!cap){cap=section(g,p);scene.add(cap)}
   if(cap)cap.visible=!!pose.cut;
   scene.background.set(pose.cut?'#f1f0eb':'#c7e4ee');
   const hd=state.hd&&!moving;
   const single=combined&&state.hd&&moving&&tier===0&&!pose.cut;
   const active=single?combined.cull:view;
   if(!pose.cut)active.update(cam,state.closed);
   const ready=gear.show(state.hd,state,pose.cut?null:active,moving,tier,renderer,cam);
   if(state.hd)gear.load();
   // Preparar el índice, el mapa y el programa de paseo en el primer
   // reposo. Así el próximo gesto no paga la carga inicial de los búferes.
   if(hd&&!pose.cut&&combined&&!combined.warmed){
    const pixel=new T.WebGLRenderTarget(1,1),old=renderer.getRenderTarget();
    combined.cull.update(cam,state.closed);
    mesh.geometry=combined.cull.select(true,true);mesh.material=daylight;
    try{
     renderer.setRenderTarget(pixel);renderer.render(mesh,cam);
     combined.cull.prime(geo=>{mesh.geometry=geo;renderer.render(mesh,cam)});
     combined.warmed=true
    }finally{
     renderer.setRenderTarget(old);pixel.dispose()
    }
   }
   geo.setDrawRange(0,index.length+(ready?0:mobile.length));
   if(single&&ready)mesh.geometry=active.select(true,true);
   else{
    if(single)view.update(cam,state.closed);
    mesh.geometry=pose.cut?geo:view.select(ready,!hd&&tier<2)
   }
   kit.refresh(state,!!pose.cut);doors.sync(state);
   body.place(eye,pose.step,moving&&tier<3,state);
   if(single&&ready&&!uniforms.customized.value)mesh.material=daylight;
   else this.quality(hd||pose.cut?3:state.hd?tier:0);
   if(hd)sun.prepare(renderer,state);else sun.reuse(state);
   history.use(cam,state,moving&&tier>0,tier);
   const saveLight=()=>{
    if(hd&&!pose.cut&&(tier>0||state.motion===2))history.capture(renderer,cam,state,eye);
    else history.invalidate()
   };
   // En reposo cada pase deja que la GPU se vacíe antes de aceptar el
   // siguiente. Un solo gesto descarta todo lo que aún no se ha enviado.
   if(job)return [
    ()=>kit.reflect(renderer,scene,cam,mesh,quick,hd&&!pose.cut,job),
    ()=>{history.invalidate();depth.bake(renderer,scene,cam,hd&&!pose.cut,job)},
    ()=>{job.resize();renderer.render(scene,cam);saveLight()}
   ];
   kit.reflect(renderer,scene,cam,mesh,quick,hd&&!pose.cut);
   depth.bake(renderer,scene,cam,hd&&!pose.cut);
   renderer.render(scene,cam);
   if(hd)saveLight()
  },
  dispose(){
   if(cap){cap.geometry.dispose();cap.material.dispose()}
   gear.dispose();body.dispose();doors.dispose();sun.dispose();depth.dispose();history.dispose();kit.dispose();
   combined?.dispose();view.dispose();geo.dispose();lighting.dispose();tiles.dispose();mat.dispose();quick.dispose();economy.dispose();daylight.dispose()
  }
 }
}

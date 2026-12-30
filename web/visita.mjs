import {clamp,inside,dist,near,point} from './trazo.mjs';

export function visitor(p,g,items,start=0,closed=new Set(),follow=()=>false){
 const radius=.17+p.th*.5;
 const blockers=p.posts.map(([x,z,w,d])=>[x,z,w/2+.17,(d||w)/2+.17]);
 for(const f of items){
  if(f.type==='kitchen'){
   blockers.push([f.x+Math.sin(f.a)*(f.d*.5-.16),f.z-Math.cos(f.a)*(f.d*.5-.16),Math.abs(Math.cos(f.a))*f.w*.5+Math.abs(Math.sin(f.a))*.16+.12,Math.abs(Math.sin(f.a))*f.w*.5+Math.abs(Math.cos(f.a))*.16+.12])
  }else if(['wardrobe','fridge','shelf'].includes(f.type)||f.height>=1.55)
   blockers.push([f.x,f.z,f.W*.5+.12,f.D*.5+.12])
 }
 const obstacle=q=>blockers.some(t=>Math.abs(t[0]-q[0])<t[2]&&Math.abs(t[1]-q[1])<t[3]);
 const inRoom=(r,q)=>r.shapes?r.shapes.some(([outer,...holes])=>inside(outer,q)&&!holes.some(h=>inside(h,q))):inside(r.poly,q);
 function blocked(q){
  if(!inside(p.ring,q)||p.voids?.some(h=>inside(h,q))||obstacle(q))return true;
  for(const e of g.walls){
   const hit=near(e,q);
   if(hit.dist<radius&&!(e.s&&e.holes.some(h=>!closed.has(h)&&['door','open'].includes(h.kind)&&hit.t>h.a+.14&&hit.t<h.b-.14)))return e
  }
 }
 const clear=q=>!blocked(q);
 const low=items.filter(o=>o.type!=='rug'&&!(o.lift>1.76)).map(o=>[o.x,o.z,o.W/2+.13,o.D/2+.13]);
 const clearance=(q,f)=>Math.max(Math.abs(q[0]-f[0])-f[2],Math.abs(q[1]-f[1])-f[3]);
 const open=q=>low.every(f=>clearance(q,f)>=0);
 // Si se cambia de vista encima de un mueble bajo, permitir salir sin quedarse atrapado.
 const free=q=>!follow()||low.every(f=>{
  const d=clearance(q,f);return d>=0||d>=clearance([camera.x,camera.z],f)
 });
 const step=q=>clear(q)&&free(q);
 const camera={x:0,z:0,yaw:0,pitch:-.11,y:Math.min(1.54,p.h-.24)};
 function go(index){
  const r=g.rooms[index],q=r.at;
  let best=-Infinity,at=q,angle=0;
  const walls=g.walls.filter(e=>e.r===r||e.s===r);
  const furniture=items.filter(o=>o.room===r.n.id&&!['night','reading','plant','coffee','rug'].includes(o.type));
  const hero=furniture[0];
  const target=hero?[hero.x,hero.z]:walls.find(w=>w.holes.length)?.holes[0]?.p||r.at;
  const sight=([x,z])=>{
   for(let j=1;j<10;j++){
    const u=j/10;
    if(!inside(r.poly,[x*(1-u)+target[0]*u,z*(1-u)+target[1]*u]))return false
   }
   return true
  };
  for(let i=0;i<17;i++)for(let j=0;j<17;j++){
   const a=[r.x+r.w*(i+.5)/17,r.y+r.d*(j+.5)/17];
   if(!inRoom(r,a)||!clear(a))continue;
   const clearance=Math.min(...walls.map(e=>near(e,a).dist));
   const range=dist(a,target),lateral=hero?Math.abs((a[0]-target[0])*Math.cos(hero.a)+(a[1]-target[1])*Math.sin(hero.a)):0;
   const score=1.6*Math.min(clearance,.62)+Math.min(range,3.55)-.25*Math.abs(range-3.1)
     +(open(a)?12:0)+(sight(a)?6:0)-lateral*.24;
   if(score>best){best=score;at=a}
  }
  camera.x=at[0];camera.z=at[1];camera.pitch=-.158;
  const focus=[target[0]*.78+r.at[0]*.22,target[1]*.78+r.at[1]*.22];
  angle=Math.atan2(focus[1]-at[1],focus[0]-at[0]);
  camera.yaw=angle
 }
 function move(forward,side){
  const c=Math.cos(camera.yaw),s=Math.sin(camera.yaw);
  const steps=Math.ceil(Math.hypot(forward,side)/.065);
  for(let i=0;i<steps;i++){
   const x=camera.x+(forward*c-side*s)/steps,z=camera.z+(forward*s+side*c)/steps;
   const hit=blocked([x,z])||!free([x,z]);
   if(!hit){camera.x=x;camera.z=z}
   else if(hit.u!=null&&Math.abs(hit.u*hit.v)>.00001){
    const along=(x-camera.x)*hit.u+(z-camera.z)*hit.v;
    const X=camera.x+along*hit.u,Z=camera.z+along*hit.v;
    if(step([X,Z])){camera.x=X;camera.z=Z}
   }
   else if(step([x,camera.z]))camera.x=x;
   else if(step([camera.x,z]))camera.z=z
  }
 }
 function look(yaw,pitch){camera.yaw+=yaw;camera.pitch=clamp(camera.pitch+pitch,-1.15,.85)}
 // Recortar el brazo de la cámara contra prismas orientados en planta.
 // Las jambas tienen grosor incluso al girar justo en un umbral.
 const panels=[];
 for(const e of g.walls){
  const cut=(a,b,h)=>{
   if(b>a)panels.push({e,a:a-.098,b:b+.098,h,half:p.th*.5+(e.s?.08:.105)})
  };
  let at=0;
  if(e.s)for(const h of e.holes.slice().sort((a,b)=>a.a-b.a)){
   if(h.kind!=='door'&&h.kind!=='open')continue;
   cut(at,h.a);cut(h.a,h.b,h);at=h.b
  }
  cut(at,e.len)
 }
 function boom(yaw,max,x=camera.x,z=camera.z){
  const u=-Math.cos(yaw),v=-Math.sin(yaw);
  let nearest=max;
  function clip(x,z,dx,dz,a,b,h){
   if(Math.abs(dx)<1e-8){if(x<a||x>b)return;dx=1e-9}
   if(Math.abs(dz)<1e-8){if(Math.abs(z)>h)return;dz=1e-9}
   const x0=(a-x)/dx,x1=(b-x)/dx,z0=(-h-z)/dz,z1=(h-z)/dz;
   const enter=Math.max(0,Math.min(x0,x1),Math.min(z0,z1));
   if(enter<nearest&&enter<=Math.min(Math.max(x0,x1),Math.max(z0,z1)))nearest=enter
  }
  for(const {e,a,b,h,half} of panels){
   if(h&&!closed.has(h))continue;
   const dx=x-e.a[0],dz=z-e.a[1];
   clip(e.u*dx+e.v*dz,e.u*dz-e.v*dx,u*e.u+v*e.v,v*e.u-u*e.v,a,b,half)
  }
  for(const [bx,bz,w,d] of blockers)clip(x-bx,z-bz,u,v,-w+.036,w-.036,d-.036);
  return nearest
 }
 go(start);
 return {camera,go,move,look,clear,boom,follow,room:()=>g.rooms.findIndex(r=>inRoom(r,[camera.x,camera.z]))}
}

// Proyección con recorte del plano cercano para los navegadores sin WebGL 2.
export function softwareWalk(ctx,w,h,eye,boxes,floors,mode,person){
 const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw),cp=Math.cos(eye.pitch),sp=Math.sin(eye.pitch),near=.044;
 const F=h/(2*Math.tan(eye.fov*Math.PI/360));
 ctx.setTransform(1,0,0,1,0,0);
 const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#e1e9e9');grad.addColorStop(.52,'#fff8e6');grad.addColorStop(1,'#b29a7a');
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const transform=([x,z,y=0])=>{
  x-=eye.x;z-=eye.z;y-=eye.y;
  const t=x*c+z*s;
  return [-x*s+z*c,t*sp-y*cp,t*cp+y*sp]
 };
 function render(poly,color,shade=0){
  const points=poly.map(transform),out=[];
  if(points.every(q=>q[2]<near)||points.every(q=>q[0]*F>w*.5*q[2])||points.every(q=>q[0]*F< -w*.5*q[2])||points.every(q=>q[1]*F>h*.5*q[2])||points.every(q=>q[1]*F< -h*.5*q[2]))return;
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   if(a[2]>=near)out.push(a);
   if((a[2]>=near)!==(b[2]>=near)){
    const t=(near-a[2])/(b[2]-a[2]);
    out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near])
   }
  }
  if(out.length<3)return;
  ctx.beginPath();
  for(const [x,y,z] of out)ctx.lineTo(w/2+x*F/z,h/2+y*F/z);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
  if(shade){ctx.fillStyle='rgba(28,38,38,'+shade+')';ctx.fill()}
 }
 for(const floor of floors)render(floor.points,floor.color,.12);
 let cache=baked.get(boxes);
 if(!cache){cache=surfaces(boxes);baked.set(boxes,cache)}
 const faces=[],extra=[];
 for(const {e,h} of mode.doors)if(mode.closed.has(h))extra.push({x:h.p[0],z:h.p[1],angle:Math.atan2(e.v,e.u),w:h.width,d:.056,y:0,h:2.06,color:'#b68757'});
 for(const face of extra.length?[...cache,...surfaces(extra)]:cache){
  if(eye.cut&&face.y>2.2)continue;
  const x=eye.x-face.x,z=eye.z-face.z,y=eye.y-face.y;
  if(x*face.nx+z*face.nz+y*face.ny<=0)continue;
  const depth=-(x*c+z*s)*cp-y*sp;
  if(depth+face.radius<near||Math.abs(x*s-z*c)>(depth+face.radius)*w/(2*F)+face.radius)continue;
  face.key=x*x+z*z+y*y*.1225;faces.push(face)
 }
 faces.sort((a,b)=>b.key-a.key);
 const r=mode.rooms[mode.room];
 for(const face of faces)render(face.q,r.blind&&face.color==='#acdae3'?'#9c8a77':face.color,face.shade)
 if(eye.body&&eye.step){
  // Mismo ciclo articulado al recorrer el plano con el proyector de Canvas.
  const {heading,legs,rise,sway}=eye.step,S=Math.sin(heading),C=Math.cos(heading);
  const local=(x,y,z=0)=>[person.x+C*x+S*z,person.z-S*x+C*z,y];
  function stroke(A,B,r,t,color){
   const a=transform(A),b=transform(B);
   if(a[2]<near||b[2]<near)return;
   const x=w/2+F*a[0]/a[2],y=h/2+F*a[1]/a[2];
   const u=w/2+F*b[0]/b[2],v=h/2+F*b[1]/b[2];
   const angle=Math.atan2(v-y,u-x)+Math.PI/2;
   ctx.fillStyle=color;ctx.beginPath();
   ctx.arc(x,y,r*F/a[2],angle,angle+Math.PI);
   ctx.arc(u,v,t*F/b[2],angle+Math.PI,angle+Math.PI*2);ctx.fill()
  }
  for(const l of legs){
   const x=l.side*.091,leg=local(x+sway,rise);
   const knee=local(x+sway*.5,rise-.415*Math.cos(l.thigh),-.415*Math.sin(l.thigh));
   const foot=local(l.ax,l.y,l.z);
   stroke(leg,knee,.085,.062,'#293744');
   stroke(knee,foot,.062,.047,'#35424c');
   stroke(foot,local(l.ax+.11*Math.sin(l.toe),l.y-.019,l.z+.11*Math.cos(l.toe)),.053,.052,'#efebe4')
  }
  stroke(local(sway,rise+.155),local(0,rise+.403),.143,.161,'#698594');
  for(const l of legs){
   const x=l.side*.215,shoulder=local(x,rise+.455),z=-.29*Math.sin(l.arm);
   const elbow=local(x*1.1,rise+.455-.29*Math.cos(l.arm),z);
   const wrist=local(x*1.16,rise+.155-.29*Math.cos(l.arm+l.elbow),z-.29*Math.sin(l.arm+l.elbow));
   stroke(shoulder,elbow,.064,.053,'#758f9c');stroke(elbow,wrist,.042,.026,'#bf815c');
   stroke(wrist,[wrist[0],wrist[1]-.08,wrist[2]],.025,.032,'#c68660')
  }
  stroke(local(0,rise+.502),local(0,rise+.69),.056,.065,'#bc8461');
  stroke(local(0,rise+.682),local(0,rise+.738),.081,.093,'#392b22')
 }
 if(mode.time||r.light||r.blind){
  ctx.fillStyle=mode.time===2?(r.light?'#76422135':'#0a1a46b4'):mode.time===1?'#e98f4138':r.light?'#ffbf561e':'#26253938';ctx.fillRect(0,0,w,h)
 }
}

const baked=new WeakMap();
function surfaces(boxes){
 const faces=[];
 for(const b of boxes){
  const cos=Math.cos(b.angle),sin=Math.sin(b.angle);
  const at=(u,v,y)=>[b.x+u*cos-v*sin,b.z+u*sin+v*cos,y+b.y];
  const face=(q,shade)=>{
   const center=q.reduce((r,[x,z,y])=>[r[0]+x/4,r[1]+z/4,r[2]+y/4],[0,0,0]);
   const [x,z,y]=center;
   const [u,v,w]=q[0],t=q[1],r=q[2],cx=t[0]-u,cz=t[1]-v,cy=t[2]-w;
   const nx=cz*(r[2]-w)-cy*(r[1]-v),nz=cy*(r[0]-u)-cx*(r[2]-w),ny=cx*(r[1]-v)-cz*(r[0]-u);
   faces.push({q,shade,color:b.color,x,z,y,nx,nz,ny,key:0,radius:Math.hypot(x-u,z-v,y-w)})
  };
  const n=Math.max(1,Math.ceil(b.w/.65));
  for(let j=0;j<n;j++){
   const l=(j/n-.5)*b.w,r=l+b.w/n,d=b.d/2;
   const a=[[l,-d],[r,-d],[r,d],[l,d]];
   const bot=a.map(([x,z])=>at(x,z,0)),top=a.map(([x,z])=>at(x,z,b.h));
   face(top,0);face([...bot].reverse(),.16);
   for(let k=0;k<4;k++){
    if((k===1&&j<n-1)||(k===3&&j>0))continue;
    const t=(k+1)%4;
    face([bot[k],bot[t],top[t],top[k]],k%2?.17:.06)
   }
  }
 }
 return faces
}

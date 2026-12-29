import {clamp,inside,dist,near,point} from './trazo.mjs';

export function visitor(p,g,items){
 const radius=.17+p.th*.5;
 const obstacle=q=>p.posts.some(t=>Math.abs(t[0]-q[0])<t[2]/2+.17&&Math.abs(t[1]-q[1])<t[2]/2+.17);
 const clear=q=>inside(p.ring,q)&&!obstacle(q)&&g.walls.every(e=>{
  const hit=near(e,q);
  return hit.dist>=radius||e.s&&e.holes.some(h=>hit.t>h.a+.14&&hit.t<h.b-.14)
 });
 const open=q=>!items.some(i=>Math.abs(q[0]-i.x)<i.W/2+.1&&Math.abs(q[1]-i.z)<i.D/2+.1);
 const camera={x:0,z:0,yaw:0,pitch:-.11,y:Math.min(1.54,p.h-.24)};
 function go(index){
  const r=g.rooms[index],q=r.at;
  let best=-Infinity,at=q,angle=0;
  const walls=g.walls.filter(e=>e.r===r||e.s===r);
  const furniture=items.filter(o=>o.room===r.n.id&&!['night','plant','coffee'].includes(o.type));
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
   if(!inside(r.poly,a)||!clear(a))continue;
   const clearance=Math.min(...walls.map(e=>near(e,a).dist));
   const range=dist(a,target),lateral=hero?Math.abs((a[0]-target[0])*Math.cos(hero.a)+(a[1]-target[1])*Math.sin(hero.a)):0;
   const score=1.6*Math.min(clearance,.62)+Math.min(range,3.55)-.25*Math.abs(range-3.1)
     +(open(a)?12:0)+(sight(a)?6:0)-lateral*.24;
   if(score>best){best=score;at=a}
  }
  camera.x=at[0];camera.z=at[1];camera.pitch=-.22;
  const focus=[target[0]*.78+r.at[0]*.22,target[1]*.78+r.at[1]*.22];
  angle=Math.atan2(focus[1]-at[1],focus[0]-at[0]);
  camera.yaw=angle
 }
 function move(forward,side){
  const c=Math.cos(camera.yaw),s=Math.sin(camera.yaw);
  const steps=Math.ceil(Math.hypot(forward,side)/.065);
  for(let i=0;i<steps;i++){
   const x=camera.x+(forward*c-side*s)/steps,z=camera.z+(forward*s+side*c)/steps;
   if(clear([x,z])){camera.x=x;camera.z=z}
   else if(clear([x,camera.z]))camera.x=x;
   else if(clear([camera.x,z]))camera.z=z
  }
 }
 function look(yaw,pitch){camera.yaw+=yaw;camera.pitch=clamp(camera.pitch+pitch,-1.15,.85)}
 go(0);
 return {camera,go,move,look,room:()=>g.rooms.findIndex(r=>inside(r.poly,[camera.x,camera.z]))}
}

// Proyección con recorte del plano cercano para los navegadores sin WebGL 2.
export function softwareWalk(ctx,w,h,eye,boxes,floors){
 const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw),cp=Math.cos(eye.pitch),sp=Math.sin(eye.pitch),near=.044;
 const F=h*.68;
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
 const faces=[];
 for(const b of boxes){
  const cos=Math.cos(b.angle),sin=Math.sin(b.angle);
  const at=(u,v,y)=>[b.x+u*cos-v*sin,b.z+u*sin+v*cos,y+b.y];
  const face=(q,shade)=>{
   const center=q.reduce((r,[x,z,y])=>[r[0]+x/4,r[1]+z/4,r[2]+y/4],[0,0,0]);
   faces.push({q,shade,color:b.color,key:Math.hypot(eye.x-center[0],eye.z-center[1],(eye.y-center[2])*.35)})
  };
  const n=Math.max(1,Math.ceil(b.w/.65));
  for(let j=0;j<n;j++){
   const l=(j/n-.5)*b.w,r=l+b.w/n,d=b.d/2;
   const a=[[l,-d],[r,-d],[r,d],[l,d]];
   const bot=a.map(([x,z])=>at(x,z,0)),top=a.map(([x,z])=>at(x,z,b.h));
   if(eye.y>b.y+b.h)face(top,0);else if(eye.y<b.y)face(bot,.16);
   for(let k=0;k<4;k++){
    if((k===1&&j<n-1)||(k===3&&j>0))continue;
    const t=(k+1)%4,[x,z]=bot[k],[u,v]=bot[t];
    if((u-x)*(eye.z-z)-(v-z)*(eye.x-x)<=0)face([bot[k],bot[t],top[t],top[k]],k%2?.17:.06)
   }
  }
 }
 faces.sort((a,b)=>b.key-a.key);
 for(const face of faces)render(face.q,face.color,face.shade)
}

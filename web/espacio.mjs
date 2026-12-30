import {near,inside,clamp} from './trazo.mjs';

export const cameras=['Primera persona','Tercera persona','Gran angular','Desde arriba'];
export const moments=['Día','Atardecer','Noche'];
export const finishes=['Original','Roble','Piedra','Nogal'];
export function layoutState(g){
 const rooms=g.rooms.map(()=>({light:false,blind:false,floor:0,fabric:0,paint:0}));
 const doors=[];
 for(const e of g.walls)if(e.s)for(const h of e.holes)if(h.kind==='door')
  doors.push({e,h,a:g.rooms.indexOf(e.r),b:g.rooms.indexOf(e.s)});
 const closed=new Set();
 const state={rev:0,camera:0,time:0,rooms,doors,closed,room:0,hd:true,motion:0,pace:1,straight:true,
  nearby(i){return doors.filter(d=>d.a===i||d.b===i)},
  windows(i){return g.walls.some(e=>e.r===g.rooms[i]&&e.holes.some(h=>h.kind==='window'))},
  toggle(d,eye){
   if(closed.has(d.h)){closed.delete(d.h);return true}
   const hit=near(d.e,[eye.x,eye.z]);
   if(hit.dist<.38&&hit.t>d.h.a-.18&&hit.t<d.h.b+.18)return false;
   closed.add(d.h);return true
  },
  reset(){
   state.camera=0;state.follow=null;state.time=0;closed.clear();state.hd=true;state.motion=0;state.pace=1;state.straight=true;
   for(const r of rooms)Object.assign(r,{light:false,blind:false,floor:0,fabric:0,paint:0})
  }
 };
 return state
}
export const contains=(r,q)=>r.shapes?r.shapes.some(([outline,...voids])=>inside(outline,q)&&!voids.some(v=>inside(v,q))):inside(r.poly,q);

// Se resuelve una rejilla de irradiancia difusa en planta. Las paredes cortan la propagación.
// Cada celda almacena la luz recibida, estancia, atenuación de la lámpara y oclusión lateral.
export function bakeField(g){
 const b=g.box,S=Math.min(9,148/Math.max(b.w,b.d)),w=Math.max(2,Math.ceil(b.w*S)),h=Math.max(2,Math.ceil(b.d*S));
 const N=w*h,aerial=new Uint8Array(N*4),raw=new Uint8Array(N*4),direct=new Float32Array(N),rooms=new Int16Array(N).fill(-1);
 const windows=g.rooms.map(r=>g.walls.filter(e=>e.r===r).flatMap(e=>e.holes.filter(o=>o.kind==='window')));
 const gaps=[];
 for(const e of g.walls)if(e.s)for(const o of e.holes)if(o.kind==='door'||o.kind==='open')gaps.push([g.rooms.indexOf(e.r),g.rooms.indexOf(e.s),o]);
 const X=i=>b.x+(i%w+.5)*b.w/w,Z=i=>b.y+(Math.floor(i/w)+.5)*b.d/h;
 for(let r=0;r<g.rooms.length;r++){
  const room=g.rooms[r],shapes=room.shapes||[[room.poly]];
  for(const [outline] of shapes){
   const xs=outline.map(q=>q[0]),zs=outline.map(q=>q[1]);
   const startX=Math.max(0,Math.floor((Math.min(...xs)-b.x)*w/b.w)),endX=Math.min(w,Math.ceil((Math.max(...xs)-b.x)*w/b.w));
   const startZ=Math.max(0,Math.floor((Math.min(...zs)-b.y)*h/b.d)),endZ=Math.min(h,Math.ceil((Math.max(...zs)-b.y)*h/b.d));
   for(let z=startZ;z<endZ;z++)for(let x=startX;x<endX;x++){
    const i=x+z*w,P=[X(i),Z(i)];
    if(!contains(room,P))continue;
    rooms[i]=r;
    let d=0,wx=0,wz=0;
    for(const o of windows[r]){
     const dx=P[0]-o.p[0],dz=P[1]-o.p[1];
     if(!contains(room,[o.p[0]+dx*.5,o.p[1]+dz*.5]))continue;
     const v=Math.min(1.3,o.width*.7)/(1+.44*(dx*dx+dz*dz));
     d+=v;const unit=v/Math.max(.15,Math.hypot(dx,dz));wx-=dx*unit;wz-=dz*unit
    }
    direct[i]=Math.min(1,d);
    aerial[i*4]=Math.round(128+126*wx/Math.max(.13,d));
    aerial[i*4+1]=Math.round(128+126*wz/Math.max(.13,d));
    raw[i*4+1]=Math.min(255,r+1);
    raw[i*4+2]=Math.round(255/(1+.43*((P[0]-room.at[0])**2+(P[1]-room.at[1])**2)));
    raw[i*4+3]=255
   }
  }
 }
 const adjacent=new Int32Array(N*4).fill(-1);
 for(let i=0;i<N;i++){
  const r=rooms[i];if(r<0)continue;
  const n=[i-w,i+w,i%w?i-1:-1,i%w<w-1?i+1:-1];
  for(let k=0;k<4;k++){
   const j=n[k];
   if(j<0||j>=N||rooms[j]<0)continue;
   if(rooms[j]===r||gaps.some(([a,b,o])=>((a===r&&b===rooms[j])||(b===r&&a===rooms[j]))&&Math.hypot(X(i)-o.p[0],Z(i)-o.p[1])<o.width/2))adjacent[i*4+k]=j
  }
  for(const v of [1,2,3]){
   const edge=n.some(j=>j<0||rooms[i+(j-i)*v]!==r);
   if(edge){raw[i*4+3]=112+v*35;break}
  }
 }
 let a=direct.slice(),next=new Float32Array(N);
 for(let pass=0;pass<20;pass++){
  for(let i=0;i<N;i++){
   if(rooms[i]<0)continue;
   let energy=0;
   for(let k=0;k<4;k++){
    const j=adjacent[i*4+k];
    energy+=j<0?a[i]*.66:a[j]
   }
   next[i]=direct[i]*.17+energy*.2075
  }
  const old=a;a=next;next=old
 }
 for(let i=0;i<N;i++)raw[4*i]=Math.round(255*Math.sqrt(a[i]));
 return {w,h,raw,aerial}
}
export function cameraPose(tour,state,p,g,items,aspect,now=performance.now()){
 const eye=tour.camera,{x,z,y,yaw,pitch}=eye,c=Math.cos(yaw),s=Math.sin(yaw);
 const fov=clamp(2*Math.atan(.94/aspect)*180/Math.PI,60,88);
 if(state.camera!==1)state.follow=null;
 if(state.camera===3){
  const b=g.box,cy=Math.max(b.d,b.w/aspect)*1.045+.25;
  return {x:b.x+b.w/2,z:b.y+b.d/2+.001,y:cy+2,aim:[b.x+b.w/2,0,b.y+b.d/2],fov:56,cut:true}
 }
 if(state.camera!==1){
  const lens=state.camera===2?Math.min(105,fov+23):fov;
  // Mantener la vertical cerca del horizonte y recuperar inclinación al mirar al suelo.
  const bias=state.straight?clamp(pitch,-.21,.21):0;
  const shift=bias?-.5*Math.tan(bias)/Math.tan(lens*Math.PI/360):0;
  return {x,y,z,aim:[x+c,y+Math.tan(pitch-bias),z+s],fov:lens,shift}
 }
 // Cámara de seguimiento con una sonda entre la espalda y el objetivo.
 const wish=clamp(2.36-pitch*.6,1.53,2.64);
 const available=tour.boom(yaw,wish);
 let reach=available;
 if(state.follow){
  const dt=clamp(now-state.follow.at,1,80);
  const yawStep=yaw-state.follow.yaw;
  const ahead=clamp(Math.atan2(Math.sin(yawStep),Math.cos(yawStep))*125/dt,-.36,.36);
  // Mirar también hacia la próxima posición al cruzar el hueco de lado.
  // El límite de la posición actual prevalece incluso al retroceder.
  const dx=x-state.follow.x,dz=z-state.follow.z;
  const horizon=Math.min(155/dt,.22/Math.max(.0001,Math.hypot(dx,dz)));
  if(Math.abs(ahead)>.005||Math.hypot(dx,dz)>.0005){
   for(const t of [.25,.5,.75,1]){
    const distance=tour.boom(yaw+t*ahead,wish,x+dx*t*horizon,z+dz*t*horizon);
    reach=Math.min(reach,distance+(available-distance)*t*.88)
   }
  }
  if(reach>state.follow.reach)
   reach=state.follow.reach+Math.min(dt*.0048,(reach-state.follow.reach)*(1-Math.exp(-dt/96)))
 }
 const restoring=available-reach>.006;
 if(!restoring)reach=available;
 // En un pasillo el objetivo se eleva sobre el hombro y sigue mirando al frente.
 const near=clamp((1.66-reach)/1.44,0,1),target=near*near*(3-2*near);
 // La sonda evita atravesar el tabique de inmediato. Altura y focal pueden
 // cambiar más despacio, sin cabeceo brusco al pasar el marco de una puerta.
 let blend=target,extending=restoring;
 if(state.follow){
  const dt=clamp(now-state.follow.at,1,100);
  const lag=(state.follow.blend-target)*Math.exp(-dt/75);
  if(Math.abs(lag)>.002){blend+=lag;extending=true}
 }
 state.follow={at:now,reach,yaw,x,z,blend};
 const lift=clamp(1.735+.32*blend-pitch*.4,1.42+.5*blend,p.h-.12);
 const look=clamp((1.028-lift)/2.37+.73*pitch,-1.34,.48);
 const aim=look*(1-blend)+(-.26+.89*pitch)*blend;
 return {x:x-c*reach,y:lift,z:z-s*reach,aim:[x+c,lift+aim*(1+reach),z+s],
  fov:clamp(fov+1+blend*12,61,95),shoulder:clamp(.10*aspect,.04,.16),body:true,reach,extending}
}
export function lineOfSight(g,eye,dir){
 let best=Infinity,hit=null;
 for(const e of g.walls){
  const cross=dir.x*e.v-dir.z*e.u;
  if(Math.abs(cross)<.00001)continue;
  const dx=e.a[0]-eye.x,dz=e.a[1]-eye.z;
  const d=(dx*e.v-dz*e.u)/cross,t=(dx*dir.z-dz*dir.x)/cross;
  if(d<=.03||d>=best||t<0||t>e.len)continue;
  const h=e.holes.find(h=>t>=h.a&&t<=h.b);
  if(h?.kind==='open')continue;
  const y=eye.y+d*dir.y;
  const sill=h?.sill??.85;
  if((h?.kind==='window'&&y>sill&&y<sill+(h.height||1.35))||(h?.kind==='door'&&y<(h.height||2.08)&&y>.04)){
   hit={h,e,d};best=d
  }else if(y>0&&y<4){best=d;hit=null}
 }
 return hit
}

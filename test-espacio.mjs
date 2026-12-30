import assert from 'node:assert/strict';
import {compute,rectangle,sample} from './web/trazo.mjs';
import {bakeField,cameraPose,lineOfSight,layoutState} from './web/espacio.mjs';
import {visitor} from './web/visita.mjs';

const p=sample(),saved=JSON.stringify(p),g=compute(p);
const state=layoutState(g);
assert.equal(state.doors.length,4);
assert.ok(state.windows(1));
assert.equal(state.nearby(1).length,2);
const {raw,w,h}=bakeField(g);
const read=(x,z,c)=>raw[(Math.floor(z*h/8)*w+Math.floor(x*w/10))*4+c];
assert.ok(read(2.4,.5,0)>read(2.4,2.7,0));
assert.ok(read(2.5,1.5,2)>read(.5,.4,2));
assert.equal(read(9.2,7.2,1),0);
assert.deepEqual(raw,bakeField(g).raw);
const dark=bakeField(compute(rectangle(20,12)));
assert.ok(dark.w<=148&&dark.h<=148);
assert.ok(dark.raw.every((n,i)=>i%4!==0||n===0));

const tour=visitor(p,g,[],0,state.closed);
const d=state.doors[0];
Object.assign(tour.camera,{x:3.8,z:2,yaw:Math.PI/2,pitch:0});
assert.equal(lineOfSight(g,tour.camera,{x:0,y:0,z:1}).h,d.h);
assert.equal(lineOfSight(g,{...tour.camera,x:3},{x:0,y:0,z:1}),null);
assert.equal(lineOfSight(g,{...tour.camera,x:2.4},{x:0,y:0,z:-1}).h.kind,'window');
assert.ok(state.toggle(d,tour.camera));
tour.move(2,0);
assert.equal(tour.room(),0);
assert.ok(tour.camera.z<3);
assert.ok(state.toggle(d,tour.camera));
tour.move(.26,0);
assert.equal(state.toggle(d,tour.camera),false);
tour.move(.9,0);
assert.equal(tour.room(),1);
assert.ok(state.toggle(d,tour.camera));
const pose=(camera,aspect=1.4)=>{state.camera=camera;return cameraPose(tour,state,p,g,[],aspect)};
assert.ok(pose(2).fov>pose(0).fov);
const follow=pose(1);
assert.ok(follow.body&&follow.z>3&&follow.y<p.h);
assert.ok(pose(3,.5).cut&&pose(3,.5).y>pose(3,1.4).y);
state.time=2;state.rooms[0].blind=true;state.rooms[0].floor=2;state.hd=false;
state.reset();
assert.equal(state.closed.size,0);
assert.equal(state.camera,0);
assert.equal(state.time,0);
assert.ok(state.hd);
assert.deepEqual(state.rooms[0],{light:false,blind:false,floor:0,fabric:0,paint:0});
assert.equal(saved,JSON.stringify(p));

const flat=rectangle(10,8);
const walker=visitor(flat,compute(flat),[{type:'coffee',x:6,z:4,W:.6,D:1.55}],0,new Set(),()=>true);
Object.assign(walker.camera,{x:2,z:4,yaw:0});
walker.move(6,0);
assert.ok(walker.camera.x<5.7&&walker.camera.x>5.4);
console.log('Luz por estancia, puertas, paso entre muebles, cámaras y restauración comprobados.');

import * as T from 'three';
import {portals,visibility} from './web/visibilidad.mjs';
state.camera=0;
tour.camera.pitch=-.16;
const lens=pose(0);assert.ok(lens.shift>0);assert.equal(lens.aim[1],lens.y);
state.straight=false;assert.equal(pose(0).shift,0);assert.ok(pose(0).aim[1]<lens.y);
const view=portals(T,g,p.h),cam=new T.PerspectiveCamera(60,1.3,.035,140);
cam.position.set(3.8,1.54,1.5);cam.lookAt(3.8,1.54,5);
view.update(cam,state.closed);assert.ok(view.seen.has(1));
assert.ok(view.test(new T.Box3(new T.Vector3(3.7,0,4.7),new T.Vector3(3.9,1,5)),1));
assert.ok(!view.test(new T.Box3(new T.Vector3(.2,0,4.7),new T.Vector3(.4,1,5)),1));
view.update(cam,new Set([d.h]));assert.ok(!view.seen.has(1));
cam.lookAt(3.8,1.54,0);view.update(cam,state.closed);assert.ok(!view.seen.has(1));
console.log('Cámara descentrada, campo de visión y oclusión por puertas correctos.');

import {furnish,staging} from './web/muebles.mjs';
const roomItems=furnish(p,g);
const furnished=staging(p,g,roomItems);
const lamp=furnished.find(f=>f.type==='reading');
assert.ok(lamp&&!roomItems.includes(lamp));
assert.ok(!staging({...p,posts:[[lamp.x,lamp.z,.23,.23]]},g,roomItems).some(f=>f.type==='reading'));
const behindDoor=visitor(p,g,[],1,state.closed,()=>true);
Object.assign(behindDoor.camera,{x:3.8,z:3.64,yaw:Math.PI/2});
assert.equal(behindDoor.boom(Math.PI/2,2),2);
state.closed.add(d.h);
assert.ok(behindDoor.boom(Math.PI/2,2)<.6);
state.closed.delete(d.h);
const wallLens=visitor({...p,posts:[[3.8,2.52,.25,.3]]},g,[],1,state.closed,()=>true);
Object.assign(wallLens.camera,behindDoor.camera);
assert.ok(wallLens.boom(Math.PI/2,2)<1);
for(let i=0;i<360;i++){
 const yaw=i*Math.PI/180;
 behindDoor.camera.yaw=yaw;
 state.camera=1;
 const frame=cameraPose(behindDoor,state,p,g,[],.49);
 assert.ok(frame.reach<=behindDoor.boom(yaw,3)+.001);
 assert.ok(frame.y>0&&frame.y<p.h&&frame.shoulder>0);
}
assert.equal(JSON.stringify(p),saved);
console.log('Seguimiento en 360°, puerta abierta y cerrada, columnas y colocación de la lámpara verificados.');

// El recorrido móvil conserva cada triángulo orientado al usuario, también en
// un muro oblicuo y después de varios cambios entre reposo y movimiento.
{
 const wall=new T.BoxGeometry(1.7,2.4,.15).rotateY(.42).translate(3,1.2,3);
 const visible=visibility(T,g,p.h,wall,[{room:-1,box:true,start:0,count:36}],36);
 const vertex=i=>new T.Vector3().fromBufferAttribute(wall.attributes.position,i);
 for(let i=0;i<80;i++){
  const a=i*Math.PI/40;
  cam.position.set(3+2*Math.cos(a),1.4,3+2*Math.sin(a));cam.lookAt(3,1.2,3);
  visible.update(cam,new Set());
  const low=visible.select(true,true);
  assert.ok(low.drawRange.count===6||low.drawRange.count===12);
  const kept=new Set(low.index.array.slice(0,low.drawRange.count));
  for(let k=0;k<36;k+=3){
   const ids=wall.index.array.slice(k,k+3);
   const plane=new T.Plane().setFromCoplanarPoints(...Array.from(ids,vertex));
   if(plane.distanceToPoint(cam.position)>0)for(const id of ids)assert.ok(kept.has(id))
  }
  if(i%5===0)assert.equal(visible.select(true,false).drawRange.count,36)
 }
 visible.dispose();wall.dispose()
}
console.log('Caras visibles del muro oblicuo comprobadas desde 80 ángulos.');

// El brazo se acorta de inmediato ante una pared. El encuadre cambia
// progresivamente y termina de asentarse sin dejar un bucle activo.
{
 const state=layoutState(g);
 state.camera=1;
 let wall=3;
 const follow={camera:{x:1,z:2,y:1.55,yaw:0,pitch:-.11},boom:(_,r)=>Math.min(wall,r)};
 const frame=t=>cameraPose(follow,state,p,g,[],.49,t);
 const before=frame(0);
 wall=.4;
 const next=frame(16);
 assert.equal(next.reach,.4);
 assert.ok(next.extending&&next.y>before.y&&next.y-before.y<.075);
 let pose;
 for(let t=32;t<920;t+=16)pose=frame(t);
 assert.ok(!pose.extending&&pose.y>next.y);
 wall=3;
 pose=frame(928);
 assert.ok(pose.extending&&pose.reach<.6);
 for(let t=944;t<2600;t+=16)pose=frame(t);
 assert.ok(!pose.extending&&Math.abs(pose.reach-before.reach)<.001);
 assert.ok(Math.abs(pose.y-before.y)<.001);
 console.log('La cámara respeta la distancia a la pared y recupera altura y encuadre sin saltos.');
}

// Validar las transformaciones del esqueleto, además del objetivo de pisada.
// La rotación de la cadera y el giro del tobillo se acumulan en la cadena.
import {gait} from './web/paso.mjs';
import {tailor} from './web/humano.mjs';
{
 const {mesh,animate,dispose}=tailor(T);
 const e={x:2,z:5,pitch:-.13,yaw:-Math.PI/2},cycle=gait();
 let err=0;const state={room:0,time:0,rooms:[{}]};
 for(let i=0;i<580;i++){
  if(i>10&&i<500){e.yaw+=.012;e.x+=.019*Math.cos(e.yaw);e.z+=.019*Math.sin(e.yaw)}
  const p=cycle.step(e,i*1000/60);
  animate(e,p,i%2===0,state);mesh.updateMatrixWorld(true);
  for(let k=0;k<2;k++){
   const l=p.legs[k],f=mesh.skeleton.getBoneByName(k?'pieB':'pieA');
   const v=new T.Vector3(0,-.087,l.pitch>=0?.161:-.057).applyMatrix4(f.matrixWorld);
   const pivot=l.pitch>=0?.161:-.057;
   if(l.contact){
    err=Math.max(err,Math.abs(v.y),Math.abs(v.x-l.worldX-pivot*Math.sin(l.soleYaw)),Math.abs(v.z-l.worldZ-pivot*Math.cos(l.soleYaw)))
   }
  }
 }
 console.log('Pivotes de talón y puntera verificados en la malla articulada durante 580 fotogramas.');
 assert.ok(err<1e-6);
 dispose();
}

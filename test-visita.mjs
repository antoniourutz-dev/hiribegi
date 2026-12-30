import assert from 'node:assert/strict';
import {compute,rectangle} from './web/trazo.mjs';
import {visitor} from './web/visita.mjs';
import {steering} from './web/movimiento.mjs';

function run(rate,diagonal=false){
 const steps=[],tour={
  look(y,p){assert.ok(Number.isFinite(y+p))},
  move(f,s){steps.push(Math.hypot(f,s))}
 };
 const state=steering(tour);
 state.press('up');if(diagonal)state.press('right');
 for(let i=0;i<rate;i++)state.advance(1/rate);
 const travelled=steps.reduce((a,b)=>a+b,0);
 assert.ok(travelled>1.3&&travelled<1.5);
 assert.ok(steps.at(-1)>steps[0]);
 state.release('up');state.release('right');
 for(let i=0;i<rate;i++){
  const prior=steps.at(-1);
  if(!state.advance(1/rate))break;
  assert.ok(steps.at(-1)<prior)
 }
 assert.ok(steps.at(-1)<.001);
 return travelled
}
const at60=run(60);
for(const hz of [24,30,60,90,120,144]){
 assert.ok(Math.abs(run(hz)-at60)<.022);
 assert.ok(Math.abs(run(hz,true)-at60)<.022)
}
const plan=rectangle(10,8),g=compute(plan);
const v=visitor(plan,g,[{type:'wardrobe',x:6,z:4,W:.6,D:1.55}]);
Object.assign(v.camera,{x:2,z:4,yaw:0,pitch:0});
v.move(6,0);
assert.ok(v.camera.x<5.7&&v.camera.x>5.4);
const c=steering(v),x=v.camera.x;
c.drag(1,-.38);
for(let i=0;i<35;i++)c.advance(1/60);
assert.ok(Math.abs(v.camera.yaw-1)<.001&&Math.abs(v.camera.pitch+.38)<.001);
c.stop();assert.equal(v.camera.x,x);
c.press('up');c.advance(5);
assert.ok(Math.hypot(v.camera.x-x,v.camera.z-4)<.10);
c.stop();const stopped={...v.camera};c.advance(.016);
assert.deepEqual(v.camera,stopped);
const reduced=steering(v,true);
reduced.press('up');reduced.advance(.016);reduced.release('up');
const target={...v.camera};reduced.advance(.016);assert.deepEqual(target,v.camera);
console.log('Movimiento de cámara, frenado, diagonales y obstáculos comprobados entre 24 y 144 Hz simulados.');

import {pacing,queue} from './web/ritmo.mjs';
function thumb(rate,x,y,pace=1){
 let X=0,Z=0;
 const ctrl=steering({look(){},move(f,s){X+=s;Z+=f}},false,()=>pace);
 ctrl.stick(x,y);
 for(let i=0;i<rate;i++)ctrl.advance(1/rate);
 return [X,Z]
}
const length=point=>Math.hypot(...point);
for(const rate of [24,30,60,90,120,144]){
 const full=thumb(rate,0,-1);
 assert.ok(full[1]>1.35&&full[1]<1.4);
 assert.ok(length(thumb(rate,.05,.01))===0);
 assert.ok(length(thumb(rate,0,-.4))<.32);
 assert.ok(Math.abs(length(thumb(rate,1,-1))-length(full))<1e-8);
 assert.ok(Math.abs(length(thumb(rate,0,-1,.54))-.54*length(full))<1e-8);
 assert.ok(Math.abs(length(full)-length(thumb(60,0,-1)))<1e-8)
}
const pace=pacing();
assert.equal(pace.tier,2);
pace.sample(108);assert.equal(pace.tier,0);
for(let i=0;i<35;i++)pace.sample(16);
assert.equal(pace.tier,0);
pace.sample(16);assert.equal(pace.tier,1);
for(let i=0;i<400;i++)pace.sample(13);
assert.equal(pace.tier,4);
assert.ok(3840*2160*pace.scale(3840,2160,3)**2<1780001);
pace.sample(33);pace.pause();pace.sample(33);assert.equal(pace.tier,4);
let ready=false,deletes=0;
const gl={isContextLost:()=>false,flush(){},deleteSync(){deletes++},TIMEOUT_EXPIRED:1,
 fenceSync:()=>({}),clientWaitSync(sync,flags,timeout){assert.equal(timeout,0);return ready?2:1}};
const q=queue(gl);q.submitted();
assert.equal(q.ready(),false);assert.equal(deletes,0);
ready=true;assert.ok(q.ready());assert.equal(deletes,1);q.clear();assert.equal(deletes,1);
console.log('Mando proporcional, niveles de detalle y espera gráfica sin bloqueo correctos.');

const initial=pacing();initial.probe(65,true);assert.equal(initial.tier,2);
initial.probe(65,false);assert.equal(initial.tier,0);
const blocked=pacing();blocked.probe(145,true);assert.equal(blocked.tier,0);
ready=false;q.submitted();assert.ok(q.ready(true));q.submitted();
assert.equal(q.ready(true),false);ready=true;assert.ok(q.ready());assert.equal(deletes,3);

// Se suelta el mando antes de que termine de dibujarse el primer fotograma.
import {navigator3D} from './web/movimiento.mjs';
let next,ok=false,travel=0,frames=0;
globalThis.matchMedia=()=>({matches:false});
globalThis.requestAnimationFrame=fn=>{next=fn;return 1};
globalThis.cancelAnimationFrame=()=>{};
const nav=navigator3D({move(d){travel+=d},look(){}},()=>frames++,()=>{},()=>1,()=>ok);
nav.stick(0,-1);
const time=performance.now();
for(let i=1;i<=27;i++)next(time+i*16);
nav.stick(0,0);
assert.equal(frames,0);assert.ok(travel>0&&travel<.10);
ok=true;next(time+500);assert.equal(frames,1);
assert.ok(travel<.10);nav.stop();
console.log('Gesto breve conservado con 500 ms de demora sin atravesar la habitación.');

import {gait} from './web/paso.mjs';
let planted=0,steps=0;
for(const hz of [24,30,60,90,120,144])for(const direction of ['up','left','right','down','reverse']){
 const cycle=gait(),eye={x:0,z:0,pitch:-.13,yaw:0};
 const tour={camera:eye,follow:()=>true,move(f,s){eye.x+=f;eye.z+=s},look(){}};
 const ctrl=steering(tour,false,()=>.79);
 let prev=cycle.step(eye,0);
 assert.ok(!prev.active);eye.facing=prev.heading;
 ctrl.press(direction==='reverse'?'up':direction);
 const landed=[];
 for(let i=1;i<=hz*4;i++){
  if(direction==='reverse'&&i===hz){ctrl.release('up');ctrl.press('down')}
  if(i===hz*2.5)ctrl.release(direction==='reverse'?'down':direction);
  ctrl.advance(1/hz);
  const p=cycle.step(eye,i*1000/hz);eye.facing=p.heading;
  assert.ok(p.legs.some(l=>l.contact));
  const [a,b]=p.legs;
  assert.ok(Math.hypot(a.worldX-b.worldX,a.worldZ-b.worldZ)>=.132-1e-6);
  assert.ok(p.rise>.85&&p.rise<.92);
  assert.ok(Math.abs(prev.heading-p.heading)<=5.86/hz);
  for(const [j,l] of p.legs.entries()){
   const down=.415*(Math.cos(l.thigh)+Math.cos(l.thigh+l.knee));
   assert.ok(Math.abs(p.rise-down*Math.cos(l.bank)-l.y)<1e-6);
   assert.ok(Math.abs(down*Math.sin(l.bank)-l.dx)<1e-6);
   assert.ok(Math.abs(-.415*(Math.sin(l.thigh)+Math.sin(l.thigh+l.knee))-l.z)<1e-6);
   assert.ok(l.y>=.087-1e-7&&l.y<.227&&l.knee>0&&l.knee<1.6);
   const last=prev.legs[j];
   if(l.contact&&last.contact){
    assert.ok(Math.hypot(last.worldX-l.worldX,last.worldZ-l.worldZ)<1e-8);
    assert.equal(l.soleYaw,last.soleYaw);planted++
   }else if(l.contact){steps++;landed.push(j)}
  }
  prev=p
 }
 assert.ok(landed.length>=4&&landed.includes(0)&&landed.includes(1));
 assert.ok(!prev.active);
 for(let i=1;i<=hz*2;i++){
  eye.yaw=i*Math.PI/hz;
  const p=cycle.step(eye,4000+i*1000/hz);
  assert.equal(p.heading,prev.heading);
  for(const [j,l] of p.legs.entries()){
   assert.ok(l.contact);assert.equal(l.worldX,prev.legs[j].worldX);assert.equal(l.worldZ,prev.legs[j].worldZ)
  }
 }
 eye.x+=3;assert.ok(!cycle.step(eye,6100).active);
 eye.yaw=.125;assert.ok(!cycle.step(eye,6200,true).active)
}
const isolated=pacing();
isolated.resume(1000);isolated.sample(67);
assert.equal(isolated.tier,2);
for(let i=0;i<5;i++)isolated.sample(16);
assert.equal(isolated.tier,2);
isolated.sample(53);isolated.sample(54);assert.equal(isolated.tier,1);
const lock=pacing();
lock.probe(140,false);lock.resume(1000);
for(let i=0;i<100;i++)lock.sample(16);
lock.idle();assert.equal(lock.tier,0);
lock.settle(2800);lock.idle();assert.equal(lock.tier,1);
const pressure=pacing();pressure.probe(170,false);
for(let i=0;i<5;i++)pressure.sample(63);
assert.ok(pressure.slow&&pressure.stillPixels<500000);
for(let i=0;i<46;i++)pressure.sample(16);
assert.ok(!pressure.slow&&pressure.tier===1);
console.log(`Marcha y órbita en seis frecuencias, ${steps} pasos y ${planted} apoyos consecutivos sin deslizamiento.`);

import {stepClock} from './web/movimiento.mjs';
const reloj=stepClock();
const spike=reloj.sample(51);
assert.ok(spike<29&&spike>16);
let total=spike;
for(let i=0;i<12;i++){
 const ms=reloj.sample(17);assert.ok(ms>=17&&ms<24);total+=ms
}
assert.ok(Math.abs(total-255)<.01);
assert.ok(reloj.sample(807)<30);
assert.equal(reloj.sample(17),17);
reloj.reset();
let angle=0;
const controlGiro=steering({move(){},look(x){angle+=x}});
controlGiro.drag(.6,0);controlGiro.drag(.7,0);
for(let i=0;i<90;i++){
 const start=angle;controlGiro.advance(1/60);
 assert.ok(angle>=start&&angle-start<.11)
}
assert.ok(Math.abs(angle-1.3)<.00025);
const adaptive=pacing();
adaptive.probe(210,false);
assert.equal(adaptive.quality(0),0);assert.equal(adaptive.quality(2),4);
const phone=[390,844,3];
assert.ok(adaptive.scale(...phone,2)>adaptive.scale(...phone));
for(let i=0;i<52;i++)adaptive.sample(i%11===6?26:16);
assert.equal(adaptive.quality(0),1);
assert.equal(adaptive.quality(1),0);
console.log('Picos aislados, giro táctil acumulado y recuperación del detalle verificados.');

const local=pacing();
for(let i=0;i<120;i++)local.sample(i<12?40:16,6);
assert.deepEqual(local.report(6),{fps:54,p95:40,n:120});
assert.equal(local.report(0),null);
for(let i=0;i<12;i++)local.sample(16,6);
assert.equal(local.report(6).p95,16);
local.sample(16,7);assert.equal(local.report(7),null);

// Al faltar cuatro cuadros, repartir el pico antes de enviar el siguiente.
let yaw=0,itemsDrawn=0,freeGpu=true;
const waitGpu=navigator3D({move(){},look(x){yaw+=x}},()=>{itemsDrawn++;return false},()=>{},()=>1,()=>freeGpu);
waitGpu.drag(.52,0);
const started=performance.now();
next(started+8);
freeGpu=false;
const previous=yaw;
for(let i=1;i<=4;i++)next(started+8+16*i);
assert.equal(yaw,previous);assert.equal(itemsDrawn,1);
freeGpu=true;next(started+88);
assert.ok(yaw-previous<=.1661);
for(let i=0;i<36;i++)next(started+104+i*16);
assert.ok(Math.abs(yaw-.52)<.0003);
waitGpu.stop();

const bursts=pacing();bursts.probe(140,false);
const calm=bursts.wait;
bursts.settle(1000);bursts.resume(1710);
assert.ok(bursts.wait>calm);
bursts.settle(2010);bursts.resume(2670);
assert.ok(bursts.wait>1000);
bursts.settle(2800);bursts.resume(5700);
assert.equal(bursts.wait,calm);
bursts.settle(6100);bursts.resume(6600);bursts.resetBurst();
assert.equal(bursts.wait,calm);

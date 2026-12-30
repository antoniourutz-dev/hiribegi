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

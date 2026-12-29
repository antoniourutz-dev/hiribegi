import assert from 'node:assert/strict';
import {compute,rectangle,sample,cleanSketch,studioProject,inside} from './web/trazo.mjs';
import {readStroke,uses} from './web/interior.mjs';
import {variants} from './web/reforma.mjs';
import {parts,furnish} from './web/muebles.mjs';
import {visitor} from './web/visita.mjs';
import {infer} from './web/pulso.mjs';
let p=infer([[0,0],[4,.01],[10,0],[10,3],[10.01,8],[6,8],[0,8],[.01,3],[0,0]]);
assert.equal(compute(p).area,80);
let last;
function stroke(pts,kind,mode='auto'){
 const out=readStroke(p,pts,mode,.1,last);
 assert.equal(out.type,kind);
 p=out.p;last=out.last
}
stroke([[5,.12],[5.02,1],[4.95,2],[5,4.2],[5.04,7.88]],'wall');
stroke([[0,4],[1.9,4.07],[5,4]],'wall');
stroke([[5.1,5.5],[7,5.48],[9.95,5.5]],'wall');
stroke([[5,2.6],[5.5,2.6],[5.92,2.61],[5.79,2.21],[5.46,1.9],[5,1.72]],'door');
stroke([[1.1,.12],[2,.08],[2.65,.11]],'window');
stroke([[6.1,.06],[7.54,.12]],'window');
stroke([[0,4.72],[.09,6.31]],'window');
stroke([[10,6.33],[9.9,7.4]],'window');
stroke([[1,8],[1,7.12],[1.35,7.18],[1.73,7.54],[1.85,8]],'entry');
assert.equal(compute(p).rooms.length,4);
assert.equal(p.holes.length,6);
assert.throws(()=>readStroke(p,[[1.1,0],[2.65,.01]]));
assert.throws(()=>readStroke(p,[[4,4],[4,4]]));
const labeled=uses(p);
assert.equal(labeled.suggested.length,4);
assert.equal(p.tree.left.left.kind,'neutral');
assert.ok(compute(labeled.p).rooms.every(r=>r.n.kind!=='neutral'));
const diagonal=readStroke(rectangle(10,8),[[1,2],[4,3.55],[7,5],[9,6]]).p;
assert.equal(diagonal.tree.axis,'a');
assert.equal(compute(diagonal).rooms.length,2);
const first=readStroke(rectangle(10,8),[[4,0],[4,2.95]]);
const next=readStroke(first.p,[[4,3.85],[4,7.9]],'auto',.1,first.last);
assert.equal(next.type,'door');assert.equal(next.p.holes[0].width,.9);
const visitor1=visitor(next.p,compute(next.p),[]);
Object.assign(visitor1.camera,{x:2,z:5,yaw:0});
visitor1.move(5,0);assert.ok(visitor1.camera.x<4);
Object.assign(visitor1.camera,{x:2,z:3.4,yaw:0});visitor1.move(5,0);assert.ok(visitor1.camera.x>6.9);
const layouts=[sample(),rectangle(10,8),p,diagonal];
for(const [i,plan] of layouts.entries()){
 const before=JSON.stringify(plan),all=variants(plan);
 assert.equal(JSON.stringify(plan),before);
 assert.equal(all.length,3);
 if(i===0)assert.deepEqual(all.map(v=>v.g.rooms.length),[5,4,6]);
 if(i===1)assert.deepEqual(all.map(v=>v.g.rooms.filter(r=>r.n.kind==='bed').length),[0,1,2]);
 for(const v of all){
  assert.deepEqual(v.p.ring,plan.ring);
  assert.deepEqual(v.p.posts,plan.posts);
  assert.deepEqual(v.p.holes.filter(o=>o.kind!=='door'),plan.holes.filter(o=>o.kind!=='door'));
  assert.ok(v.items.length);
  const positions=visitor(v.p,v.g,v.items);
  for(const [j,r] of v.g.rooms.entries()){
   positions.go(j);
   assert.equal(positions.room(),j);
   const nums=v.items.filter(t=>t.room===r.n.id);
   for(const [k,t] of nums.entries()){
    assert.ok(inside(r.poly,[t.x,t.z]));
    assert.ok(nums.slice(0,k).every(u=>Math.abs(u.x-t.x)>=(u.W+t.W)/2||Math.abs(u.z-t.z)>=(u.D+t.D)/2));
    parts(t,(...b)=>assert.ok(b.slice(0,6).every(Number.isFinite)))
   }
  }
  assert.ok(studioProject(v.p));
  const saved=cleanSketch(v.p);
  assert.equal(saved.ambiente,v.style);
  assert.deepEqual(furnish(saved,compute(saved)),v.items)
 }
}
console.log('Trazo interior, clasificación, huecos, propuestas, mobiliario, visita y reapertura correctos.');

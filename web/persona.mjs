import * as T from './three.module.min.js';
import {point} from './trazo.mjs';
import {tailor} from './humano.mjs';

export function occupant(scene){
 let figure,shadow,texture;
 function init(){
  figure=tailor(T);scene.add(figure.mesh);
  const a=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
   const r=((i%64-31.5)**2+((i>>6)-31.5)**2)/1024;
   a[4*i+3]=Math.round(109*Math.max(0,1-r)**3)
  }
  texture=new T.DataTexture(a,64,64);texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  shadow=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),3);
  shadow.frustumCulled=false;scene.add(shadow)
 }
 const mat=new T.Object3D();
 function place(eye,p,fast,state){
  if(!figure){if(!p)return;init()}
  figure.mesh.visible=shadow.visible=!!p;
  if(!p)return;
  figure.animate(eye,p,fast,state);
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  mat.rotation.set(-Math.PI/2,p.heading,0,'YXZ');
  function contact(i,x,z,w,d){
   mat.position.set(eye.x+c*x+s*z,.014,eye.z+c*z-s*x);
   mat.scale.set(w,d,1);mat.updateMatrix();shadow.setMatrixAt(i,mat.matrix)
  }
  contact(0,0,0,.92,1.05);
  p.legs.forEach(({ax,y,z,toe},i)=>{
   mat.rotation.y=p.heading+toe;
   contact(i+1,ax+.052*Math.sin(toe),z+.052*Math.cos(toe),Math.max(.07,.31-(y-.087)*1.7),.58-(y-.087)*2)
  });
  shadow.instanceMatrix.needsUpdate=true
 }
 return {place,dispose(){
  if(!figure)return;
  scene.remove(figure.mesh,shadow);figure.dispose();shadow.dispose();
  shadow.material.dispose();shadow.geometry.dispose();texture.dispose()
 }}
}

export function panels(scene){
 let mesh=null,last=null;
 function sync(state){
  if(last===state.rev)return;
  last=state.rev;
  if(!state.doors.length)return;
  if(!mesh){
   mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.52}),state.doors.length*6);
   mesh.frustumCulled=false;scene.add(mesh)
  }
  const m=new T.Object3D(),c=new T.Color();
  let n=0;
  for(const {e,h} of state.doors)if(state.closed.has(h)){
   function draw(u,y,w,d,H,color){
    const [x,z]=point(e,u);m.position.set(x,y,z);m.rotation.y=-Math.atan2(e.v,e.u);
    m.scale.set(w,H,d);m.updateMatrix();mesh.setMatrixAt(n,m.matrix);mesh.setColorAt(n++,c.set(color))
   }
   draw(h.t,1.026,h.width-.04,.055,2.035,'#c79869');
   for(const y of [.48,.93,1.38,1.83])draw(h.t,y,h.width-.05,.057,.006,'#886348');
   draw(h.b-.143,1,.158,.17,.027,'#48403a')
  }
  mesh.count=n;mesh.visible=!!n;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 return {sync,dispose(){if(mesh){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();scene.remove(mesh)}}}
}

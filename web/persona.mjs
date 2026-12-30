import * as T from './three.module.min.js';
import {point} from './trazo.mjs';

// Figura de referencia de 1,73 m. Los pies y las manos siguen la distancia recorrida.
export function occupant(scene){
 const body=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({roughness:.7}),62);
 body.frustumCulled=false;body.visible=false;
 const shadow=new T.Mesh(new T.CircleGeometry(.37,28),new T.MeshBasicMaterial({color:0x301f12,transparent:true,opacity:.18,depthWrite:false}));
 shadow.rotation.x=-Math.PI*.5;shadow.visible=false;scene.add(body,shadow);
 const mat=new T.Object3D(),col=new T.Color(),up=new T.Vector3(0,1,0),v=new T.Vector3();
 let phase=0,previous=null,n=0,amount=0;
 function set(color){
  mat.updateMatrix();body.setMatrixAt(n,mat.matrix);body.setColorAt(n++,col.set(color))
 }
 function shape(x,y,z,w,h,d,color,angle=0){
  mat.position.set(x,y,z);mat.scale.set(w,h,d);mat.rotation.set(angle,0,0);set(color)
 }
 function segment(a,b,r,color){
  v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);mat.position.set(...a).addScaledVector(v,.5);
  mat.scale.set(r,v.length()*.55+r*.53,r);mat.quaternion.setFromUnitVectors(up,v.normalize());set(color)
 }
 function place(eye,on,rest,reduced){
  body.visible=shadow.visible=on;
  if(!on){previous=null;return}
  const dx=previous?eye.x-previous.x:0,dz=previous?eye.z-previous.z:0;
  const stride=Math.hypot(dx,dz),sign=dx*Math.cos(eye.yaw)+dz*Math.sin(eye.yaw)<0?-1:1;
  previous={x:eye.x,z:eye.z};
  phase+=Math.min(.11,stride)*5.35*sign;
  amount=rest||reduced?0:amount*.63+.37*Math.min(1,stride*64);
  const Y=Math.sin(phase*2)*.012*amount,skin='#af7353',jacket='#ba5b30',hair='#34261f',pants='#24374a';
  body.position.set(eye.x,0,eye.z);body.rotation.y=Math.PI/2-eye.yaw;shadow.position.set(eye.x,.014,eye.z);
  n=0;
  shape(0,.92+Y,0,.175,.133,.119,pants);
  shape(0,1.175+Y,0,.197,.31,.139,jacket);
  shape(0,1.339+Y,0,.22,.115,.127,jacket);
  shape(0,1.01+Y,0,.182,.128,.139,jacket);
  shape(0,1.431+Y,0,.082,.102,.069,skin);
  shape(0,1.566+Y,.023,.099,.141,.11,skin);
  shape(0,1.58+Y,-.018,.117,.15,.123,hair);
  shape(0,1.631+Y,.022,.111,.101,.117,hair);
  shape(0,1.626+Y,-.136,.069,.073,.064,hair);
  shape(0,1.362+Y,-.065,.164,.081,.114,'#904023');
  // Mochila, bolsillo exterior y tirantes.
  shape(0,1.16+Y,-.148,.153,.211,.085,'#254541');
  shape(0,1.08+Y,-.214,.126,.092,.032,'#39605a');
  shape(0,1.23+Y,-.227,.038,.029,.006,'#ca965f');
  for(const s of [-1,1]){
   const f=Math.sin(phase)*s*amount,lift=Math.max(0,sign*s*Math.cos(phase))*amount;
   const hip=[s*.088,.892+Y,0],knee=[s*.092,.515+.064*lift,.046+.137*f],ankle=[s*.10,.11+.114*lift,.256*f];
   segment(hip,knee,.092,pants);segment(knee,ankle,.067,pants);
   shape(ankle[0],ankle[1]-.041,ankle[2]+.057,.068,.064,.125,'#ede5d7',-.17*lift);
   shape(ankle[0],ankle[1]-.083,ankle[2]+.063,.073,.021,.129,'#a58c73',-.15*lift);
   const shoulder=[s*.184,1.347+Y,0],elbow=[s*.239,1.08+Y,-.038-.105*f],hand=[s*.243,.878+Y,.063-.197*f];
   segment(shoulder,elbow,.072,jacket);segment(elbow,hand,.055,jacket);
   shape(hand[0],hand[1]-.064,hand[2]+.01,.04,.074,.042,skin);
   segment([s*.127,1.413+Y,.086],[s*.159,1.175+Y,.082],.018,'#254541');
   shape(.105*s,1.56+Y,.028,.016,.028,.016,skin)
  }
  body.count=n;body.instanceColor.needsUpdate=body.instanceMatrix.needsUpdate=true
 }
 return {place,dispose(){body.dispose();for(const obj of [body,shadow]){obj.geometry.dispose();obj.material.dispose();scene.remove(obj)}}}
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

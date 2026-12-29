import * as T from './three.module.min.js';
import {point,clamp,colors} from './trazo.mjs';

// All geometry uses metres. The orthographic camera looks down on the XZ floor.
export function makeView(canvas){
 const opts={antialias:true,alpha:true,preserveDrawingBuffer:true};
 const gl=canvas.getContext('webgl2',opts);
 const renderer=gl?new T.WebGLRenderer({...opts,canvas,context:gl}):null;
 const c=renderer?null:canvas.getContext('2d');
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
 const scene=new T.Scene(),group=new T.Group(),sun=new T.DirectionalLight('#fff1da',2.15);
 const unit=new T.BoxGeometry(),mats=new Map(),woods=new Map();
 let boxes=[],floors=[],g,p,ax=-.54,tilt=.84,zoom=1,low=true,frame,down,last=1;
 scene.add(group,new T.HemisphereLight('#fffef6','#d7d1bc',1.85),sun);
 if(renderer){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap}
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;sun.shadow.normalBias=.015;sun.shadow.radius=3;
 function surface(color,floor){
  const key=color+(floor||'');
  if(mats.has(key))return mats.get(key);
  const m=new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide});
  if(floor){
   if(!woods.has(floor)){
    const tex=document.createElement('canvas');tex.width=tex.height=512;
    const k=tex.getContext('2d');k.fillStyle='#f9f8f5';k.fillRect(0,0,512,512);
    for(let i=0;i<512;i+=floor==='tile'?128:32){
     k.fillStyle='rgba(134,97,51,'+(.03+.1*(1+Math.sin(i*42))*.5)+')';k.fillRect(0,i,512,32);
     k.fillStyle='#40332640';k.fillRect(0,i,512,2);k.fillRect(floor==='tile'?i:(i*5)%512,floor==='tile'?0:i,2,floor==='tile'?512:32)
    }
    const map=new T.CanvasTexture(tex);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(.4,.4);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;woods.set(floor,map)
   }m.map=woods.get(floor)
  }
  mats.set(key,m);return m
 }
 function box(x,z,w,d,y,h,color,angle=0){
  if(h<.001||w<.001)return;
  if(!renderer){boxes.push({x,z,w,d,y,h,color,angle});return}
  const mesh=new T.Mesh(unit,surface(color));mesh.position.set(x,y+h/2,z);mesh.scale.set(w,h,d);mesh.rotation.y=-angle;mesh.receiveShadow=mesh.castShadow=true;group.add(mesh)
 }
 function clear(){
  for(const a of group.children)if(a.geometry!==unit)a.geometry.dispose();
  group.clear();boxes=[];floors=[]
 }
 function build(project,geometry){
  p=project;g=geometry;clear();if(!p.closed){draw();return}
  const H=low?Math.min(1.16,p.h):p.h;
  for(const r of g.rooms){
   const color=colors[r.n.kind];
   if(!renderer){floors.push({points:r.poly,color});continue}
   const shape=new T.Shape(r.poly.map(([x,z])=>new T.Vector2(x,-z)));
   const geom=new T.ExtrudeGeometry(shape,{depth:.15,bevelEnabled:false});
   geom.rotateX(-Math.PI/2);geom.translate(0,-.15,0);
   const mesh=new T.Mesh(geom,[surface(color,['bath','kitchen','wc','laundry'].includes(r.n.kind)?'tile':'oak'),surface('#48635b')]);
   mesh.receiveShadow=true;group.add(mesh)
  }
  for(const e of g.walls){
   const a=Math.atan2(e.v,e.u),t=e.s?p.th:p.th+.055;
   const part=(start,end,y,h,m,d=t)=>{const [x,z]=point(e,(start+end)/2);box(x,z,end-start,d,y,h,m,a)};
   const wall=(l,r,b=0,h=H)=>{
    if(r<=l||h<.002)return;
    part(l,r,b,h,'#f8f4eb');
    if(!b)part(l,r,0,.082,'#b7aa92',t+.024);
    if(b+h>=H-.001)part(l,r,H,.024,'#354f4c',t+.008)
   };
   let start=-t*.39;
   for(const o of e.holes.slice().sort((a,b)=>a.a-b.a)){
    const win=o.kind==='window',bot=win?.85:0,top=Math.min(H,win?2.2:2.08),trim=win?'#577572':'#aa7951';
    wall(start,o.a);wall(o.a,o.b,0,bot);wall(o.a,o.b,top,H-top);
    for(const k of [o.a,o.b])part(k-.032,k+.032,bot,top-bot,trim,t+.04);
    if(top<H)part(o.a,o.b,top-.045,.06,trim,t+.04);
    if(win){
     part(o.a,o.b,bot,top-bot,'#acdae3',.03);part(o.a,o.b,bot,.048,'#fff7e2',t+.1);part(o.t-.02,o.t+.02,bot,top-bot,trim,.08)
    }else{
     part(o.a,o.b,0,.023,o.kind==='entry'?'#ad7735':'#c7af86',t+.1)
    }
    start=o.b
   }
   wall(start,e.len+t*.39)
  }
  for(const [x,z,w] of p.posts){box(x,z,w,w,0,H+.12,'#b1aa9f');box(x,z,w,w,H+.12,.02,'#8e623f')}
  const b=g.box,l=Math.hypot(b.w,b.d)+4;
  group.position.set(-b.x-b.w/2,0,-b.y-b.d/2);sun.position.set(-l*.6,1.3*l,.55*l);
  Object.assign(sun.shadow.camera,{left:-l*.6,right:l*.6,bottom:-l*.6,top:l*.6,far:l*4});sun.shadow.camera.updateProjectionMatrix();draw()
 }
 // Project the same solids on devices without WebGL2.
 function soft(w,h,s,k){
  canvas.width=w;canvas.height=h;
  c.setTransform(s,0,0,s,w/2,h/2+s*(low?.52:p.h*.38)*Math.cos(tilt));
  const sin=Math.sin(ax),cos=Math.cos(ax);
  const pr=([x,z,y=0])=>{
   x+=group.position.x;z+=group.position.z;
   return [cos*x-sin*z,(sin*x+cos*z)*Math.sin(tilt)-y*k*Math.cos(tilt)]
  };
  const path=(pts,color,alpha=1)=>{
   c.beginPath();for(const a of pts)c.lineTo(...pr(a));c.closePath();c.fillStyle=color;c.fill();if(alpha!==1){c.fillStyle='rgba(0,18,14,'+(1-alpha)+')';c.fill()}
  };
  for(const f of floors)path(f.points,f.color);
  const depth=a=>a.x*sin+a.z*cos;
  for(const b of boxes.slice().sort((a,b)=>depth(a)-depth(b)||a.y-b.y)){
   const {x,z,w,d,y,h,angle:t,color}=b,u=Math.cos(t),v=Math.sin(t);
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w*u/2-j*d*v/2,z+i*w*v/2+j*d*u/2,y]);
   let top=corners.map(([a,b])=>[a,b,y+h]);
   corners.forEach((a,i)=>{const j=(i+1)%4,B=corners[j];if((B[0]-a[0])*cos<(B[1]-a[1])*sin)path([a,B,top[j],top[i]],color,i%2?.74:.93)});
   path(top,color)
  }
 }
 function draw(k=last){
  last=k;const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
  const ratio=Math.min(2,window.devicePixelRatio||1),w=Math.floor(W*ratio),h=Math.floor(H*ratio);
  if(!p?.closed){if(renderer)renderer.clear();else c.clearRect(-1e4,-1e4,2e4,2e4);return}
  const a=Math.abs(Math.sin(ax)),b=Math.abs(Math.cos(ax)),spanX=g.box.w*b+g.box.d*a,spanY=(g.box.d*b+g.box.w*a)*Math.sin(tilt)+(low?1.38:p.h+.3)*Math.cos(tilt);
  const size=Math.max(spanX*H/W,spanY)*1.18/zoom;
  if(!renderer)return soft(w,h,h/size,k);
  renderer.setSize(w,h,false);group.scale.y=k;
  Object.assign(camera,{left:-size*W/H/2,right:size*W/H/2,bottom:-size/2,top:size/2});
  const center=low?.53:p.h*.4;
  camera.position.set(70*Math.sin(ax)*Math.cos(tilt),70*Math.sin(tilt)+center,70*Math.cos(ax)*Math.cos(tilt));
  camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 function rise(){
  cancelAnimationFrame(frame);const start=performance.now();
  function tick(t){let f=clamp((t-start)/640,0,1);draw(.05+.95*(1-(1-f)**3));if(f<1)frame=requestAnimationFrame(tick)}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw(1);else frame=requestAnimationFrame(tick)
 }
 function scale(n){zoom=clamp(zoom*n,.45,4);draw()}
 canvas.onpointerdown=e=>{down=e;canvas.setPointerCapture(e.pointerId)};
 canvas.onlostpointercapture=()=>down=null;
 canvas.onpointermove=e=>{if(!down)return;ax-=(e.clientX-down.clientX)*.009;tilt=clamp(tilt+(e.clientY-down.clientY)*.008,.12,1.55);down=e;draw()};
 canvas.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.88:1/.88)};
 const observer=new ResizeObserver(()=>draw());observer.observe(canvas);
 return {build,rise,scale,draw:()=>draw(),reset(){zoom=1;ax=-.54;tilt=.84;draw()},toggle(){low=!low;build(p,g);rise();return low},
 destroy(){observer.disconnect();cancelAnimationFrame(frame);clear();unit.dispose();for(const m of [...mats.values(),...woods.values()])m.dispose();sun.shadow.dispose();renderer?.dispose();renderer?.forceContextLoss()}}
}

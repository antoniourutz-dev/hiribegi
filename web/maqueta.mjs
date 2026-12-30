import {gait} from './paso.mjs';
import {pacing,queue} from './ritmo.mjs';
import {parts,furnish,staging} from './muebles.mjs';
import {visitor,softwareWalk} from './visita.mjs';
import {navigator3D} from './movimiento.mjs';
import {cameraPose,layoutState} from './espacio.mjs';
import {collection,applyLook} from './ambientes.mjs';
import {controls} from './explorar.mjs';
import {residence} from './realismo.mjs';
import * as T from './three.module.min.js';
import {point,clamp,colors} from './trazo.mjs';

// All geometry uses metres. The orthographic camera looks down on the XZ floor.
export function makeView(canvas,effects=null,book=null){
 const opts={antialias:false,powerPreference:'high-performance',alpha:true,preserveDrawingBuffer:false};
 const gl=canvas.getContext('webgl2',opts);
 const renderer=gl?new T.WebGLRenderer({...opts,canvas,context:gl}):null;
 const c=renderer?null:canvas.getContext('2d');
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
 const scene=new T.Scene(),group=new T.Group(),sun=new T.DirectionalLight('#fff1da',2.15);
 const fp=new T.PerspectiveCamera(66,1,.035,150);
 const cycle=gait(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let animating=false;
 const budget=pacing(),gpu=queue(gl);
 // Las medidas no cambian con el movimiento del dedo. El observador las
 // invalida al girar el dispositivo o redimensionar el panel.
 let screenW=0,screenH=0,radians=.005;
 let lastPresent=0,lastX,lastZ,lastYaw,lastPitch,lastSize='',presented=false;
 let interior,driver,delay=0,idle=0,dirty=0,destroyed=false;
 let passes=null,capture=false,moving=false,mode=null,hud=null,preview=false,refine=0,probe=0;
 let tour=null,fitted=[],items=[],item=null,segments=[],show=true,magicFrame=0,magicStart=0,onMove=null;
 const ctx=effects?.getContext('2d');
 const unit=new T.BoxGeometry(),mats=new Map(),woods=new Map();
 let boxes=[],floors=[],g,p,ax=-.54,tilt=.84,zoom=1,low=true,frame,down,last=1;
 scene.add(group,new T.HemisphereLight('#fffef6','#d7d1bc',1.85),sun);
 if(renderer){renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap}
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0002;sun.shadow.normalBias=.015;sun.shadow.radius=3;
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
  const b={x,z,w,d,y,h,color,angle};
  if(!renderer){boxes.push(b);if(item)segments.push({item,box:b,orig:{...b}});return}
  const mesh=new T.Mesh(unit,surface(color));mesh.position.set(x,y+h/2,z);mesh.scale.set(w,h,d);mesh.rotation.y=-angle;mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);if(item)segments.push({item,mesh,orig:b})
 }
 function clear(){
  cancelRefine();gpu.clear();
  interior?.dispose();interior=null;clearTimeout(delay);if(idle)window.cancelIdleCallback?.(idle);
  cancelAnimationFrame(frame);frame=0;last=1;
  for(const a of group.children)if(a.geometry!==unit)a.geometry.dispose();
  group.clear();boxes=[];floors=[];segments=[];cancelAnimationFrame(magicFrame);magicStart=0;ctx?.clearRect(0,0,effects.width,effects.height)
 }
 function build(project,geometry,furniture=null,walkOnly=false){
  if(p!==project)mode=null;
  p=project;g=geometry;clear();if(!p.closed){draw();return}
  items=furniture??(p.ambiente?furnish(p,g):[]);
  fitted=staging(p,g,items);
  if(renderer){
   renderer.shadowMap.needsUpdate=true;
   if(walkOnly)return
  }
  const H=!tour&&low?Math.min(1.16,p.h):p.h;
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
  if(show)for(const [i,f] of items.entries()){item={...f,index:i};parts(f,box);item=null}
  const b=g.box,l=Math.hypot(b.w,b.d)+4;
  if(tour){
   box(b.x+b.w/2,b.y+b.d/2,b.w+.3,b.d+.3,p.h,.02,'#fffaf1');
   if(renderer){const ceiling=group.children.at(-1);ceiling.castShadow=false;ceiling.receiveShadow=false}
  }
  group.position.set(-b.x-b.w/2,0,-b.y-b.d/2);sun.position.set(-l*.6,1.3*l,.55*l);
  Object.assign(sun.shadow.camera,{left:-l*.6,right:l*.6,bottom:-l*.6,top:l*.6,far:l*4});sun.shadow.camera.updateProjectionMatrix();
  if(!walkOnly)draw();
  if(renderer&&effects&&furniture?.length&&window.requestIdleCallback)delay=setTimeout(warmup,240)
 }
 function prepareInterior(){
  interior=residence(p,g,show?fitted:[],()=>{
   if(!tour||moving||destroyed||!mode.hd)return;
   if(preview&&!passes)return;
   cancelRefine();preview=true;refine=setTimeout(refineWhenReady,90)
  });
  // El navegador inicia la compilación antes del primer giro.
  for(const tier of [0,2,3]){
   interior.quality(tier);renderer.compile(interior.scene,fp)
  }
 }
 function warmup(){
  if(tour||interior||destroyed)return;
  if(frame||magicStart||down){delay=setTimeout(warmup,330);return}
  idle=window.requestIdleCallback(()=>{
   idle=0;
   if(tour||interior||destroyed||down||frame||magicStart)return;
   prepareInterior();interior.load()
  })
 }
 // Project the same solids on devices without WebGL2.
 function soft(w,h,s,k){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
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
 function animatePieces(time,w,h,scale){
  if(ctx){
   if(effects.width!==w||effects.height!==h){effects.width=w;effects.height=h}
   ctx.clearRect(0,0,w,h)
  }
  let previous=-1,sz=1,dy=0;
  for(const {item:f,mesh,box,orig:o} of segments){
   if(previous!==f.index){
    previous=f.index;
    const t=clamp((time-f.index*Math.min(180,2450/Math.max(1,items.length-1)))/780,0,1);
    sz=t===1?1:t===0?.00001:1+2.25*(t-1)**3+1.25*(t-1)**2;
    dy=.55*(1-t)**3;
    if(ctx&&t>0&&t<1){
     const u=f.x+group.position.x,v=f.z+group.position.z;
     const X=w/2+scale*(u*Math.cos(ax)-v*Math.sin(ax));
     const Y=h/2+scale*((u*Math.sin(ax)+v*Math.cos(ax))*Math.sin(tilt)+((low?.53:p.h*.4)-.46)*Math.cos(tilt));
     const R=scale*(.48+Math.max(f.w,f.d)*.45);
     ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI);
     const glow=ctx.createRadialGradient(X,Y,0,X,Y,R);
     glow.addColorStop(0,'#fff2a58a');glow.addColorStop(1,'#ffec8600');
     ctx.fillStyle=glow;ctx.fillRect(X-R,Y-R,R*2,R*2);
     for(let j=0;j<15;j++){
      const a=j*2.4+f.index+t*.5,r=R*(.24+.74*t)*(.68+.33*Math.sin(j*51));
      const x=X+r*Math.cos(a),y=Y+.62*r*Math.sin(a)-t*R*.46;
      const s=(.7+.3*Math.sin(j*17+t*7))*Math.max(3,Math.min(11,scale*.09));
      ctx.beginPath();for(let i=0;i<8;i++){const m=i%2?s*.23:s;ctx.lineTo(x+m*Math.cos(i*Math.PI/4),y+1.28*m*Math.sin(i*Math.PI/4))}
      ctx.closePath();ctx.fillStyle=j%3?'#fffbe6':'#ffce54';ctx.fill()
     }
     ctx.restore()
    }
   }
   const x=f.x+(o.x-f.x)*sz,z=f.z+(o.z-f.z)*sz,y=o.y*sz+dy;
   if(mesh){
    mesh.visible=sz>.001;mesh.position.set(x,y+o.h*sz/2,z);mesh.scale.set(o.w*sz,o.h*sz,o.d*sz)
   }else Object.assign(box,{x,z,y,w:o.w*sz,h:o.h*sz,d:o.d*sz})
  }
 }
 function magic(){
  if(!show||tour||!items.length)return;
  cancelAnimationFrame(magicFrame);magicStart=performance.now();
  function tick(t){
   if(t-magicStart>=3250||matchMedia('(prefers-reduced-motion: reduce)').matches){
    magicStart=0;animatePieces(Infinity,1,1,1);if(renderer)renderer.shadowMap.needsUpdate=true;draw();return
   }
   if(!frame)draw();magicFrame=requestAnimationFrame(tick)
  }
  tick(magicStart)
 }
 function draw(k=last,defer=false){
  last=k;
  if(!moving||!screenW||!screenH){
   screenW=canvas.clientWidth;screenH=canvas.clientHeight;
   radians=clamp(2.42/Math.min(screenW,screenH),.0042,.0072)
  }
  const W=screenW,H=screenH;if(!W||!H)return;
  lastSize=W+'x'+H;
  // Los pases diferidos mantienen la última imagen visible, pero se preparan
  // a la resolución final de reposo.
  const navigating=moving||(preview&&!defer);
  const ratio=capture?Math.min(2048/Math.max(W,H),Math.sqrt(2359296/(W*H))):
   renderer&&tour&&navigating?budget.scale(W,H,devicePixelRatio||1,preview?0:mode.motion):
   Math.min(2,(devicePixelRatio||1)*(renderer&&tour?1.24:1),Math.sqrt((tour&&renderer?mode.hd?budget.stillPixels:budget.tier<2?295000:610000:1550000)/(W*H)));
  const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
  function resize(){
   if(canvas.width===w&&canvas.height===h)return;
   if(renderer)renderer.setSize(w,h,false);else{canvas.width=w;canvas.height=h}
  }
  if(!defer)resize();
  if(!p?.closed){if(renderer)renderer.clear();else c.clearRect(-1e4,-1e4,2e4,2e4);return}
  const a=Math.abs(Math.sin(ax)),b=Math.abs(Math.cos(ax)),spanX=g.box.w*b+g.box.d*a,spanY=(g.box.d*b+g.box.w*a)*Math.sin(tilt)+(low?1.38:p.h+.3)*Math.cos(tilt);
  const size=Math.max(spanX*H/W,spanY)*1.18/zoom;
  if(tour){
   const eye=tour.camera;
   const room=tour.room();hud?.update(room);onMove?.(room,eye);
   const pose=cameraPose(tour,mode,p,g,items,W/H);
   if(pose.body){
    pose.step=cycle.step(eye,performance.now(),reduced);
    eye.facing=pose.step.heading
   }else{cycle.reset();eye.facing=null}
   animating=!!pose.step?.active||!!pose.extending;
   if(!renderer){
    const dx=pose.aim[0]-pose.x,dz=pose.aim[2]-pose.z;
    const cam={...pose,yaw:Math.atan2(dz,dx),pitch:pose.shift?eye.pitch:Math.atan2(pose.aim[1]-pose.y,Math.hypot(dx,dz))};
    return softwareWalk(c,w,h,cam,boxes,floors,mode,eye)
   }
   const shift=pose.shift||0,shoulder=pose.shoulder||0;
   if(fp.aspect!==W/H||fp.fov!==pose.fov||fp.userData.shift!==shift||fp.userData.shoulder!==shoulder){
    fp.aspect=W/H;fp.fov=pose.fov;fp.userData.shift=shift;fp.userData.shoulder=shoulder;
    // Desplazamiento óptico vertical sin inclinar las líneas de fuga.
    if(shift||shoulder)fp.setViewOffset(W,H,shoulder*W,shift*H,W,H);
    else fp.clearViewOffset()
   }
   fp.position.set(pose.x,pose.y,pose.z);
   fp.lookAt(...pose.aim);
   const result=interior.draw(renderer,fp,pose,eye,mode,navigating,preview&&!defer?0:budget.quality(mode.motion),
    defer?{width:w,height:h,resize}:null);
   gpu.submitted();return result
  }
  if(magicStart)animatePieces(performance.now()-magicStart,w,h,h/size);
  if(!renderer)return soft(w,h,h/size,k);
  group.scale.y=k;
  Object.assign(camera,{left:-size*W/H/2,right:size*W/H/2,bottom:-size/2,top:size/2});
  const center=low?.53:p.h*.4;
  camera.position.set(70*Math.sin(ax)*Math.cos(tilt),70*Math.sin(tilt)+center,70*Math.cos(ax)*Math.cos(tilt));
  camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 function rise(){
  cancelAnimationFrame(frame);const start=performance.now();
  function tick(t){let f=clamp((t-start)/640,0,1);draw(.05+.95*(1-(1-f)**3));frame=f<1?requestAnimationFrame(tick):0}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw(1);else frame=requestAnimationFrame(tick)
 }
 function schedule(){if(!dirty)dirty=requestAnimationFrame(()=>{dirty=0;if(!destroyed)draw()})}
 function scale(n){zoom=clamp(zoom*n,.45,4);schedule()}
 function cancelRefine(){
  clearTimeout(probe);clearTimeout(refine);passes=null;preview=false;
 }
 function refineWhenReady(){
  if(!tour||destroyed||moving||!renderer)return cancelRefine();
  // No empezar un pase costoso mientras el dedo aún esté sobre la vista.
  if(down||document.hidden){refine=setTimeout(refineWhenReady,100);return}
  if(!gpu.ready()){refine=setTimeout(refineWhenReady,16);return}
  if(!passes)budget.idle();
  if(mode.camera===3||budget.tier>=3){cancelRefine();draw();return}
  if(!passes)passes=draw(last,true);
  else{passes.shift()();gpu.submitted()}
  if(passes?.length)refine=setTimeout(refineWhenReady,12);
  else cancelRefine()
 }
 function firstLook(){
  cycle.reset();
  cancelRefine();lastPresent=0;budget.pause();budget.resetBurst();
  preview=!!renderer&&mode.hd;
  if(preview){
   const start=performance.now();
   probe=setTimeout(()=>budget.probe(performance.now()-start,gpu.ready()),60);
   refine=setTimeout(refineWhenReady,360)
  }
 }
 function settle(){
  if(!moving)return;
  moving=false;lastPresent=0;budget.pause();budget.settle(performance.now());
  if(renderer&&mode.hd){
   cancelRefine();preview=true;refine=setTimeout(refineWhenReady,budget.wait)
  }else if(!renderer)draw()
 }
 function stop(){driver?.stop();down=null;settle()}
 function jump(i){
  hud?.close();if(mode)mode.follow=null;if(mode?.camera===3)mode.camera=0;
  driver?.stop();moving=false;tour?.go(i);if(tour)firstLook();draw()
 }
 async function photo(){
  const target=tour,room=interior;
  if(!renderer||!room||!target)return false;
  await room.load();
  if(destroyed||target!==tour||room!==interior||gl.isContextLost())return false;
  driver?.stop();cancelRefine();moving=false;
  const previous=mode.hd;
  mode.hd=true;capture=true;
  let result;
  try{
   draw();
   result=new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.965))
  }finally{capture=false;mode.hd=previous;if(!previous)schedule()}
  const data=await result;
  if(!data||destroyed||target!==tour)return false;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(data);link.download='HiriBegi-'+Date.now()+'.jpg';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);return true
 }
 function walk(enabled,notify,i=0){
  hud?.destroy();hud=null;moving=false;cancelRefine();
  const looks=enabled&&book?collection(g,p.ambiente,book):null;
  if(enabled&&!mode){
   mode=layoutState(g);
   const saved=looks?.list()[0];if(saved)applyLook(mode,saved)
  }
  driver?.stop();driver=null;onMove=notify;down=null;
  cancelAnimationFrame(frame);frame=0;last=1;
  if(magicStart){
   cancelAnimationFrame(magicFrame);magicStart=0;animatePieces(Infinity,1,1,1);
   if(renderer)renderer.shadowMap.needsUpdate=true
  }
  if(renderer&&enabled&&!interior)prepareInterior();
  tour=enabled?visitor(p,g,show&&renderer?fitted:show?items:[],i,mode.closed,()=>mode?.camera===1):null;
  if(tour)firstLook();
  const profile=()=>mode.camera*6+mode.motion*2+Number(mode.hd);
  if(tour)hud=controls(canvas,g,mode,{
   looks,photo,report:()=>budget.report(profile()),stick:(x,y)=>driver?.stick(x,y),gl:!!renderer,eye:()=>tour.camera,
   textiles:i=>items.some(o=>o.room===g.rooms[i]?.n.id&&['bed','dining','sofa','rug'].includes(o.type)),
   hit:(x,y)=>interior?.hit(x,y,fp,mode),
   jump:i=>{mode.camera=0;jump(i)},
   stop,update(){
    driver?.stop();cancelRefine();moving=false;
    // Un cambio de luz o de cámara puede ir seguido de otro gesto inmediatamente.
    if(renderer&&mode.hd&&mode.camera!==3){
     preview=true;refine=setTimeout(refineWhenReady,Math.max(260,budget.wait))
    }
    draw()
   }
  });
  if(tour)driver=navigator3D(tour,now=>{
   if(mode.camera===3)mode.camera=0;
   if(!moving){lastPresent=0;presented=false}
   moving=true;
   const {x,z,yaw,pitch}=tour.camera;
   // En una pared no hay fotogramas nuevos que presentar.
   if(presented&&x===lastX&&z===lastZ&&yaw===lastYaw&&pitch===lastPitch&&!animating){
    lastPresent=0;return false
   }

   if(lastPresent)budget.sample(now-lastPresent,profile());
   lastX=x;lastZ=z;lastYaw=yaw;lastPitch=pitch;lastPresent=now;presented=true;
   draw();return animating
  },settle,()=>mode.pace*(mode.camera===1?.79:1),()=>{
   if(preview)cancelRefine();
   const ready=gpu.ready(moving&&presented);
   if(!ready&&!moving)budget.probe(0,false);
   return ready
  },()=>{
   // Los 240 ms de cortesía tras soltar el mando no son tiempo de GPU.
   // Cada gesto empieza su propia muestra aunque todavía no se haya refinado.
   lastPresent=0;budget.resume(performance.now());cancelRefine()
  });
  if(renderer&&(enabled||group.children.length))draw();else build(p,g,items)
 }
 canvas.onpointerdown=e=>{if(down)return;down=e;canvas.setPointerCapture(e.pointerId)};
 canvas.onlostpointercapture=e=>{if(down?.pointerId===e.pointerId)down=null};
 canvas.onpointermove=e=>{if(!down||down.pointerId!==e.pointerId)return;
  if(tour){if(mode.camera===3)return;const k=e.pointerType==='touch'?radians:.0038;driver.drag((e.clientX-down.clientX)*k,(down.clientY-e.clientY)*k*.84);down=e;return}
  ax-=(e.clientX-down.clientX)*.009;tilt=clamp(tilt+(e.clientY-down.clientY)*.008,.12,1.55);down=e;schedule()};
 canvas.onwheel=e=>{e.preventDefault();if(tour){driver.scroll(clamp(-e.deltaY*(e.deltaMode?.04:.002),-.26,.26));return}scale(e.deltaY>0?.88:1/.88)};
 const visibility=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',visibility);
 const observer=new ResizeObserver(()=>{
  if(!destroyed&&lastSize!==canvas.clientWidth+'x'+canvas.clientHeight){
   screenW=screenH=0;
   if(passes)passes=null;
   draw()
  }
 });observer.observe(canvas);
 return {build,rise,scale,magic,walk,stop,
  press:k=>driver?.press(k),release:k=>driver?.release(k),scroll:n=>driver?.scroll(n),
  display(value){show=value;build(p,g,items)},
  jump,
  draw:()=>draw(),reset(){zoom=1;ax=-.54;tilt=.84;draw()},toggle(){low=!low;build(p,g,items);rise();return low},
 destroy(){destroyed=true;document.removeEventListener('visibilitychange',visibility);hud?.destroy();driver?.stop();observer.disconnect();cancelAnimationFrame(dirty);clear();unit.dispose();for(const m of [...mats.values(),...woods.values()])m.dispose();sun.shadow.dispose();renderer?.dispose();renderer?.forceContextLoss()}}
}

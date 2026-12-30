// Metros, radianes y segundos. La integral exacta evita que el paso dependa de los Hz.
export function steering(tour,reduced=false,pace=()=>1){
 let vx=0,vz=0,w=0,dx=0,dy=0,wheel=0,jx=0,jy=0;
 const keys=new Set();
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 function advance(dt){
  dt=Math.max(.001,Math.min(dt,.064));
  const f=axis('up','down')-jy,s=axis('right','left')+jx,turn=axis('turnR','turnL');
  const speed=1.48*pace()/Math.max(1,Math.hypot(f,s));
  const smooth=time=>reduced?1:1-Math.exp(-dt/time);
  const a=(f||s)?.078:.045,b=turn?.073:.049;
  const linear=smooth(a),angular=smooth(b),d=smooth(.024),z=smooth(.084);
  const u=f*speed,v=s*speed,t=turn*1.46;
  const uf=(u-vx)*linear,vf=(v-vz)*linear,tf=(t-w)*angular;
  const yaw=t*dt-(reduced?0:b*tf)+dx*d;
  const half=yaw*.5;
  tour.look(half,dy*d);
  tour.move(u*dt-(reduced?0:a*uf)+wheel*z,v*dt-(reduced?0:a*vf));
  if(half)tour.look(half,0);
  vx+=uf;vz+=vf;w+=tf;
  dx*=1-d;dy*=1-d;wheel*=1-z;
  return !!keys.size||!!jx||!!jy||Math.abs(dx)+Math.abs(dy)+Math.abs(wheel)>.00025||Math.abs(vx)+Math.abs(vz)+Math.abs(w)>.007
 }
 return {advance,
  press:k=>keys.add(k),release:k=>keys.delete(k),
  stick(x,y){
   const r=Math.hypot(x,y),q=r<=.09?0:Math.pow(Math.min(1,(r-.09)/.91),1.42)/r;
   jx=x*q;jy=y*q
  },
  drag(x,y){dx+=x;dy+=y},
  scroll(n){wheel=Math.max(-.55,Math.min(.55,wheel+n))},
  stop(){keys.clear();vx=vz=w=dx=dy=wheel=jx=jy=0}
 }
}
export const directions={w:'up',s:'down',a:'left',d:'right',arrowup:'up',arrowdown:'down',arrowleft:'turnL',arrowright:'turnR'};
export function navigator3D(tour,redraw,settled,pace,canDraw=()=>true){
 const control=steering(tour,matchMedia('(prefers-reduced-motion: reduce)').matches,pace);
 const pressed=new Map(),taps=new Map();
 let frame=0,at=0,quiet=0,used=0;
 // Conservar los toques breves incluso si se suelta el mando antes del próximo dibujo.
 // Un atasco no puede acumular más de 64 ms de paso entre dos imágenes.
 function integrate(now){
  const ms=Math.min(64-used,Math.max(0,now-at));
  at=Math.max(at,now);
  if(ms<=0)return true;
  const more=control.advance(ms/1000);
  if(more)used+=ms;
  return more
 }
 function step(now){
  const more=integrate(now);
  if(!canDraw()){frame=requestAnimationFrame(step);return}
  used=0;const following=redraw(now);
  frame=more||following?requestAnimationFrame(step):0;
  if(!frame){control.stop();quiet=setTimeout(settled,240)}
 }
 function lift(k){if(frame)integrate(performance.now());control.release(k)}
 function wake(){
  clearTimeout(quiet);
  if(!frame){used=0;at=performance.now()-12;frame=requestAnimationFrame(step)}
 }
 return {
  press(k){
   if(taps.has(k)){clearTimeout(taps.get(k));taps.delete(k)}
   if(!pressed.has(k))pressed.set(k,performance.now());
   control.press(k);wake()
  },
  release(k){
   if(!pressed.has(k))return;
   const remaining=76-(performance.now()-pressed.get(k));pressed.delete(k);
   if(remaining>0)taps.set(k,setTimeout(()=>{taps.delete(k);lift(k)},remaining));
   else lift(k)
  },
  stick(x,y){if(frame&&!x&&!y)integrate(performance.now());control.stick(x,y);wake()},
  drag(x,y){control.drag(x,y);wake()},
  scroll(n){control.scroll(n);wake()},
  stop(){
   for(const t of taps.values())clearTimeout(t);
   taps.clear();pressed.clear();control.stop();cancelAnimationFrame(frame);frame=0;clearTimeout(quiet)
  }
 }
}

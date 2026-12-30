// Todos los dispositivos alimentan el mismo integrador. Las distancias se expresan en metros.
export function steering(tour,reduced=false){
 let vx=0,vz=0,w=0,dx=0,dy=0,wheel=0;
 const keys=new Set();
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 function advance(dt){
  const elapsed=Math.max(.001,dt);
  dt=Math.min(elapsed,.065);
  const f=axis('up','down'),s=axis('right','left'),turn=axis('turnR','turnL');
  const speed=1.48/Math.max(1,Math.hypot(f,s));
  const smooth=ms=>reduced?1:1-Math.exp(-elapsed*1000/ms);
  const a=smooth(f||s?78:45),b=smooth(turn?65:38),d=smooth(27),z=smooth(72);
  vx+=(f*speed-vx)*a;vz+=(s*speed-vz)*a;w+=(turn*1.55-w)*b;
  tour.look(w*dt+dx*d,dy*d);tour.move(vx*dt+wheel*z,vz*dt);
  dx*=1-d;dy*=1-d;wheel*=1-z;
  return !!keys.size||Math.abs(dx)+Math.abs(dy)+Math.abs(wheel)>.00025||Math.abs(vx)+Math.abs(vz)+Math.abs(w)>.007
 }
 return {advance,
  press:k=>keys.add(k),release:k=>keys.delete(k),
  drag(x,y){dx+=x;dy+=y},
  scroll(n){wheel=Math.max(-.55,Math.min(.55,wheel+n))},
  stop(){keys.clear();vx=vz=w=dx=dy=wheel=0}
 }
}
export const directions={w:'up',s:'down',a:'left',d:'right',arrowup:'up',arrowdown:'down',arrowleft:'turnL',arrowright:'turnR'};
export function navigator3D(tour,redraw,settled){
 const control=steering(tour,matchMedia('(prefers-reduced-motion: reduce)').matches);
 const pressed=new Map(),taps=new Map();
 let frame=0,at=0,quiet=0;
 function step(now){
  const current=performance.now(),dt=current-at;at=current;
  const more=control.advance(dt/1000);
  redraw(dt);
  frame=more?requestAnimationFrame(step):0;
  if(!more){control.stop();quiet=setTimeout(settled,170)}
 }
 function wake(){
  clearTimeout(quiet);
  if(!frame){at=performance.now()-9;frame=requestAnimationFrame(step)}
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
   if(remaining>0)taps.set(k,setTimeout(()=>{taps.delete(k);control.release(k)},remaining));
   else control.release(k)
  },
  drag(x,y){control.drag(x,y);wake()},
  scroll(n){control.scroll(n);wake()},
  stop(){
   for(const t of taps.values())clearTimeout(t);
   taps.clear();pressed.clear();control.stop();cancelAnimationFrame(frame);frame=0;clearTimeout(quiet)
  }
 }
}

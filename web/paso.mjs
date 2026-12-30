// Planificador de pisadas en coordenadas de la vivienda. +Z es el frente local.
// El mando posiciona el cuerpo. Cada apoyo permanece en el suelo hasta el despegue.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const smooth=t=>t*t*(3-2*t);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,t)=>a+(b-a)*t;
const width=.097,sole=.087,leg=.415;
function footprint(x,z,heading,side,along=0,spread=width){
 const s=Math.sin(heading),c=Math.cos(heading);
 return {x:x+side*spread*c+s*along,z:z-side*spread*s+c*along,yaw:heading+side*.087}
}
export function gait(){
 let prev=null,heading=0,vx=0,vz=0,timer=0,feet=[],swing=null,lead=0;
 let drive=0,weight=0,amount=0,turn=0,gaze=0,idle=0;
 function reset(){prev=null}
 function place(eye,now){
  const {x,z,yaw}=eye;
  heading=Math.PI/2-yaw;prev={x,z,now};
  vx=vz=timer=lead=drive=weight=amount=turn=gaze=idle=0;swing=null;
  feet=[-1,1].map(side=>({...footprint(x,z,heading,side,side*.038),side,lift:0,roll:0}))
 }
 function step(eye,now,reduced=false,resetPose=false){
  const {x,z,yaw,pitch}=eye;
  if(!prev||resetPose||reduced||Math.hypot(x-prev.x,z-prev.z)>.52)place(eye,now);
  const frame=clamp((now-prev.now)/1000,.001,.1);
  const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz);
  // Tras mirar un rato sin moverse, el primer paso empieza en ese instante.
  const span=now-prev.now>170&&d>0?clamp(d/1.1,.012,.064):frame;
  const n=Math.max(1,Math.ceil(span*120)),dt=span/n;
  let active=false;
  for(let j=1;j<=n;j++){
   const X=prev.x+dx*j/n,Z=prev.z+dz*j/n;
   const follow=t=>-Math.expm1(-dt/t);
   const moving=d/span>.032;
   const v=Math.min(1.87,d/span);
   const ux=d?dx/d:0,uz=d?dz/d:0;
   vx=mix(vx,ux*v,follow(.048));vz=mix(vz,uz*v,follow(.048));
   const speed=Math.hypot(vx,vz);
   const walking=moving||speed>.095;
   const strength=clamp(speed/1.12,0,1.22);
   amount=mix(amount,strength,follow(walking?.075:.125));
   const desired=Number.isFinite(eye.intent)&&!reduced&&speed<.42?eye.intent:moving?Math.atan2(ux,uz):heading;
   const error=wrap(desired-heading);
   // Los giros de cámara en parado dejan los zapatos y las caderas quietos.
   const delta=clamp(error*follow(.08),-dt*5.85,dt*5.85);
   heading+=delta;
   turn=mix(turn,delta/dt,follow(.085));
   const viewAngle=wrap(Math.PI/2-yaw-heading);
   const look=walking?clamp(.42*error+turn*.051,-.55,.55):
    .47*Math.sin(viewAngle)*(.5+.5*Math.cos(viewAngle));
   gaze=mix(gaze,look,follow(.124));
   const s=Math.sin(heading),c=Math.cos(heading);
   const localZ=f=>(f.x-X)*s+(f.z-Z)*c;
   const stance=i=>footprint(X,Z,heading,feet[i].side,feet[i].side*.034);
   const offset=i=>{
    const goal=stance(i),f=feet[i];
    return Math.hypot(goal.x-f.x,goal.z-f.z)+.058*Math.abs(wrap(goal.yaw-f.yaw))
   };
   timer-=dt;
   // Una pierna soporta el peso mientras la otra busca su próxima huella.
   // Al frenar se permite un paso corto para juntar los pies, sin arrastrarlos.
   if(!swing&&timer<=0&&!reduced){
    const a=offset(0),b=offset(1);
    let id=lead;
    if(!walking)id=a>b?0:1;
    else if(Math.abs(error)>.53||Math.max(a,b)>.36)id=a>b?0:1;
    const support=feet[1-id],trail=feet[id];
    const limit=clamp(.112+speed*.138,.12,.274);
    const start=walking&&(localZ(trail)<-limit||Math.abs(error)>.24||
     (speed>.1&&Math.max(a,b)<.15)||Math.max(a,b)>.235);
    if(start||(!walking&&Math.max(a,b)>.082)){
     const available=clamp((support.x-X)*ux+(support.z-Z)*uz,-.15,.28);
     // La primera zancada es más corta. Si se acelera, anticipar el
     // aterrizaje antes de llevar la rodilla de apoyo a la extensión total.
     const duration=walking?clamp((available+limit)/Math.max(.5,speed),.17,Math.abs(error)>.42?.218:.51):.255;
     swing={id,age:0,duration,from:{...trail},goal:null,settling:!walking};
     lead=1-id
    }
   }
   for(const f of feet){f.lift=0;f.roll=0}
   if(swing){
    const a=swing,f=feet[a.id],support=feet[1-a.id];
    const back=-localZ(support);
    const urgency=clamp((back-.125)/.16,0,1);
    a.age+=dt;
    if(walking&&speed>.35&&urgency>0){
     const gap=clamp((.305-back)/speed,.02,.46);
     const ahead=clamp(1-gap/a.duration,0,1)*a.duration;
     a.age+=Math.max(0,ahead-a.age)*urgency*follow(.021)
    }
    const t=Math.min(1,a.age/a.duration),k=smooth(t);
    const remaining=Math.max(0,a.duration-a.age);
    const len=clamp(.226*speed,.064,.257);
    const future=heading+clamp(turn*remaining*.55,-.56,.56);
    const target=walking?footprint(X+vx*remaining,Z+vz*remaining,future,f.side,len,.076+.014*Math.abs(turn)):stance(a.id);
    // El destino se puede corregir al frenar o cambiar de rumbo, nunca una
    // vez apoyado. Se acota la separación lateral en un giro de 180 grados.
    if(!a.goal)a.goal=target;
    const response=follow(.038);
    a.goal.x=mix(a.goal.x,target.x,response);a.goal.z=mix(a.goal.z,target.z,response);
    a.goal.yaw+=wrap(target.yaw-a.goal.yaw)*response;
    // Limitar la extensión al adelantar la pierna, incluso si se acelera el paso.
    const extra=Math.max(0,localZ(a.goal)-.264-remaining*speed*.27-(1-t)**3*1.35);
    a.goal.x-=s*extra;a.goal.z-=c*extra;
    const arc=Math.sin(t*Math.PI),stride=Math.hypot(a.goal.x-a.from.x,a.goal.z-a.from.z);
    const side=f.side*arc*arc*(.024+.044*Math.min(1,Math.abs(turn)*.48));
    f.x=mix(a.from.x,a.goal.x,k)+side*c;f.z=mix(a.from.z,a.goal.z,k)-side*s;
    // Contornear el zapato de apoyo en vez de atravesarlo al pivotar.
    const fx=f.x-support.x,fz=f.z-support.z,separation=Math.hypot(fx,fz);
    if(separation<.132){
     const angle=separation>.001?Math.atan2(fx,fz):heading+f.side*Math.PI*.5;
     f.x=support.x+.132*Math.sin(angle);f.z=support.z+.132*Math.cos(angle)
    }
    f.yaw=a.from.yaw+wrap(a.goal.yaw-a.from.yaw)*k;
    const scale=clamp(stride/.82,.21,1);
    const travel=arc*arc;
    f.roll=scale*(.48*Math.sin(2*Math.PI*t)*arc+.093*arc);
    f.lift=scale*(.034+.009*(1-t))*travel;
    weight=mix(weight,support.side*arc,follow(.063));
    if(t>=1){
     f.lift=f.roll=0;
     timer=a.settling?.035:clamp(.073-.027*speed,.018,.068)*(1-urgency);
     swing=null
    }
   }else weight=mix(weight,0,follow(.095));
   const swingDrive=clamp((localZ(feet[0])-localZ(feet[1]))/.5,-1,1);
   drive=mix(drive,swingDrive,follow(.058));
   idle=walking||swing?0:idle+dt;
   active=walking||Math.abs(error)>.008||!!swing||idle<.24&&(amount>.014||Math.abs(weight)>.02)||
    (!walking&&Math.max(offset(0),offset(1))>.083)||Math.abs(look-gaze)>.005;
   if(!active){amount=weight=turn=0;drive=swingDrive;gaze=look}
  }
  prev={x,z,now};
  const c=Math.cos(heading),s=Math.sin(heading);
  const sway=weight*.032+.006*(1-Math.min(amount,1))-.0037*turn;
  const motion=clamp(amount,0,1);
  const legs=feet.map((f,i)=>{
   const side=f.side,rx=f.x-x,rz=f.z-z;
   const az=s*rx+c*rz,ax=c*rx-s*rz;
   const trailing=clamp((-az-.157)/.164,0,1);
   const heel=clamp((az-.14)/.155,0,1);
   const pitch=f.roll+motion*(.35*smooth(trailing)-.168*smooth(heel));
   const pivot=pitch>=0?.161:-.057;
   const y=f.lift+sole*Math.cos(pitch)+pivot*Math.sin(pitch);
   const toe=wrap(f.yaw-heading),dz=pivot*(1-Math.cos(pitch))+sole*Math.sin(pitch);
   return {side,ax:ax+Math.sin(toe)*dz,z:az+Math.cos(toe)*dz,y,pitch,toe,
    contact:swing?.id!==i,worldX:f.x,worldZ:f.z,soleYaw:f.yaw,
    arm:.173+side*.042*(1-motion)-side*.372*drive-.021*turn,
    elbow:-.361-.092*motion+side*(.04-.114*drive),
    wrist:.052-side*.086*drive}
  });
  // Cinemática inversa de dos segmentos. Limitar la altura de la pelvis
  // a la longitud disponible mantiene la suela apoyada al alargar la zancada.
  let rise=.91-.012*motion+.007*Math.abs(weight);
  for(const l of legs){
   l.dx=l.ax-l.side*.091-sway;
   const ceiling=l.y+Math.sqrt(Math.max(.28,.827**2-l.dx**2-l.z**2));
   // Mínimo suavizado para que la pelvis no dé un salto al cambiar de apoyo.
   const overlap=Math.max(0,.026-Math.abs(rise-ceiling));
   rise=Math.min(rise,ceiling)-overlap*overlap/.104
  }
  for(const l of legs){
   const h=rise-l.y,r=Math.hypot(h,l.dx);
   l.bank=Math.atan2(l.dx,h);
   l.knee=2*Math.acos(clamp(Math.hypot(r,l.z)/(2*leg),0,1));
   l.thigh=-Math.atan2(l.z,r)-l.knee*.5;
   l.ankle=l.pitch-l.thigh-l.knee
  }
  return {legs,active,heading,sway,rise,gaze,hip:.115*drive,twist:-.095*drive+.032*turn,
   roll:-.025*weight+.007*turn,lean:.025+.049*motion,pitch:-clamp(pitch+.13,-.42,.42)*.65,
   nod:.12*(.91-rise)-.013*motion}
 }
 return {step,reset}
}

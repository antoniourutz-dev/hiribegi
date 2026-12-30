// Un ciclo por cada dos pasos. Coordenadas del cuerpo en metros, +Z hacia delante.
// El tobillo de apoyo retrocede exactamente lo que avanza la pelvis en planta.
const tau=2*Math.PI,limit=(x,a,b)=>Math.max(a,Math.min(x,b));
const smooth=t=>t*t*(3-2*t);
export function stride(phase,amount,turn=0){
 const u=phase-Math.floor(phase),wave=Math.cos(tau*u);
 const sway=amount*.023*Math.sin(tau*(u-.025))+.007*(1-amount),rise=.914-amount*(.031+.022*Math.cos(2*tau*(u-.025)));
 const legs=[-1,1].map((side,i)=>{
  const t=(u+.5*i)%1,flight=limit((t-.54)/.46,0,1);
  // Hermite iguala la velocidad de salida y de apoyo. El pie no se frena
  // bruscamente al llegar al suelo.
  const reach=flight===0?.27-t:-.27+.54*smooth(flight)-.46*flight*(1-flight)*(1-2*flight);
  const lift=Math.sin(flight*Math.PI);
  const roll=amount*(.376*Math.sin(tau*flight)*lift-.09*Math.cos(tau*t));
  const swing=Math.cos(tau*(t-.073));
  const z=amount*(1.12*reach*(1-Math.abs(turn)*.78)+side*turn*.055)+side*.039*(1-amount);
  const y=.087+amount*lift*(.089-.034*flight)+Math.max(.18*Math.sin(roll),-.07*Math.sin(roll));
  const x=-sway+side*(.014-.007*amount);
  // Dos segmentos de 41,5 cm. El giro del tobillo se compensa para apoyar la suela.
  const down=Math.hypot(rise-y,x);
  const knee=2*Math.acos(limit(Math.hypot(down,z)/.830,0,1));
  const thigh=-Math.atan2(z,down)-knee*.5;
  return {side,z,y,thigh,knee,ankle:roll-thigh-knee,bank:Math.atan2(x,rise-y),
   arm:.14+side*.096*(1-amount)+amount*(.31*swing-.052*Math.sin(2*tau*t)),
   elbow:-.327-side*.064*(1-amount)-amount*(.075-.12*swing),
   wrist:.065+amount*.085*Math.sin(tau*(t-.085)),toe:side*(.118-.055*amount)}
 });
 return {legs,sway,rise,twist:-.119*wave*amount+.031*(1-amount),
  lean:.016+.024*amount+.012*amount*Math.sin(2*tau*u),hip:.095*amount*wave,
  roll:amount*.026*Math.sin(tau*(u-.06)),nod:.012*amount*Math.sin(2*tau*(u-.052))}
}
export function gait(){
 let prev=null,phase=0,amount=0,offset=0,pivot=0,direction=1,glance=0;
 function step(eye,now,reduced=false,reset=false){
  const {x,z,yaw,pitch}=eye;
  if(reset||!prev||reduced||Math.hypot(x-prev.x,z-prev.z)>.55){
   phase=amount=offset=pivot=glance=0;direction=1;prev={x,z,yaw,now}
  }
  const dt=limit((now-prev.now)/1000,.001,.1);
  const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz),turn=yaw-prev.yaw;
  const forward=dx*Math.cos(yaw)+dz*Math.sin(yaw);
  const side=dx*Math.sin(yaw)-dz*Math.cos(yaw);
  // Histéresis lateral. Un pequeño cambio de signo en el mando no puede
  // hacer que los hombros giren de golpe mientras se camina de lado.
  if(forward<-.36*d)direction=-1;
  else if(forward>.19*d)direction=1;
  const sign=direction;
  const angle=d>.0001?limit(Math.atan2(side*sign,forward*sign),-1.29,1.29):0;
  const approach=(a,b,t)=>a+(b-a)*(-Math.expm1(-dt/t));
  const walk=limit(d/(dt*.78),0,1);
  pivot=approach(pivot,limit(turn/dt*.65,-1,1)*(1-walk),.067);
  amount=approach(amount,Math.max(walk,Math.abs(pivot)*.56),walk>amount?.06:.072);
  // La mirada anticipa el giro del torso incluso en plena zancada.
  glance=approach(glance,limit(-turn/dt*.093,-.24,.24),.076);
  const target=angle+limit(turn*.115/dt,-.36,.36);
  offset+=limit(approach(offset,target,.115)-offset,-dt*5.8,dt*5.8);
  const length=limit(.46+.54*walk,.46,1);
  phase+=d*sign/(1.12*length)+Math.min(.14,Math.abs(turn))*.56*(1-walk);
  // Al soltar, terminar el apoyo antes de relajar las piernas.
  if(d<.0002&&Math.abs(turn)<.0008&&amount>.009){
   const landing=(sign>0?Math.ceil(phase*2):Math.floor(phase*2))*.5;
   phase+=limit(landing-phase,-1.34*dt,1.34*dt)
  }
  prev={x,z,yaw,now};
  const active=amount>.009||Math.abs(offset)>.008||Math.abs(glance)>.008;
  if(!active)amount=offset=glance=0;
  return {...stride(phase,amount,pivot),heading:Math.PI/2-yaw+offset,
   gaze:-offset*.68+glance,pitch:-limit(pitch+.13,-.42,.42)*.65,active}
 }
 return {step}
}

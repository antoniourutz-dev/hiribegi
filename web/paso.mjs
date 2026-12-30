// Un ciclo por cada dos pasos. Coordenadas del cuerpo en metros, +Z hacia delante.
// El tobillo de apoyo retrocede exactamente lo que avanza la pelvis en planta.
const tau=2*Math.PI,limit=(x,a,b)=>Math.max(a,Math.min(x,b));
const smooth=t=>t*t*(3-2*t);
export function stride(phase,amount,turn=0){
 const u=phase-Math.floor(phase),wave=Math.cos(tau*u);
 const sway=amount*.023*Math.sin(tau*u),rise=.914-amount*(.031+.022*Math.cos(2*tau*(u-.025)));
 const legs=[-1,1].map((side,i)=>{
  const t=(u+.5*i)%1,flight=limit((t-.54)/.46,0,1);
  const reach=flight===0?.27-t:-.27+.54*smooth(flight);
  const lift=Math.sin(flight*Math.PI),roll=amount*(.32*Math.sin(tau*flight)*lift-.09*Math.cos(tau*t));
  const z=amount*(1.12*reach*(1-Math.abs(turn)*.78)+side*turn*.055)+side*.039*(1-amount);
  const y=.087+amount*lift*(.088-.026*flight)+Math.max(.18*Math.sin(roll),-.07*Math.sin(roll));
  const x=-sway+side*(.014-.007*amount);
  // Dos segmentos de 41,5 cm. El giro del tobillo se compensa para apoyar la suela.
  const down=Math.hypot(rise-y,x);
  const knee=2*Math.acos(limit(Math.hypot(down,z)/.830,0,1));
  const thigh=-Math.atan2(z,down)-knee*.5;
  return {side,z,y,thigh,knee,ankle:roll-thigh-knee,bank:Math.atan2(x,rise-y),
   arm:.086+side*.055*(1-amount)+amount*.306*Math.cos(tau*(t-.055)),elbow:-.27-amount*(.12-.10*Math.cos(tau*t))}
 });
 return {legs,sway,rise,twist:-.105*wave*amount,lean:.024*amount}
}
export function gait(){
 let prev=null,phase=0,amount=0,offset=0,pivot=0;
 function step(eye,now,reduced=false,reset=false){
  const {x,z,yaw,pitch}=eye;
  if(reset||!prev||reduced||Math.hypot(x-prev.x,z-prev.z)>.55){
   phase=amount=offset=pivot=0;prev={x,z,yaw,now}
  }
  const dt=limit((now-prev.now)/1000,.001,.1);
  const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz),turn=yaw-prev.yaw;
  const forward=dx*Math.cos(yaw)+dz*Math.sin(yaw);
  const side=dx*Math.sin(yaw)-dz*Math.cos(yaw);
  const sign=forward<-.12*d?-1:1;
  const angle=d>.0001?limit(Math.atan2(side*sign,forward*sign),-1.29,1.29):0;
  const approach=(a,b,t)=>a+(b-a)*(-Math.expm1(-dt/t));
  const walk=limit(d/(dt*.78),0,1);
  pivot=approach(pivot,limit(turn/dt*.65,-1,1)*(1-walk),.067);
  amount=approach(amount,Math.max(walk,Math.abs(pivot)*.56),walk>amount?.06:.072);
  offset=approach(offset,angle+Math.sign(turn)*Math.min(.22,Math.abs(turn)*.11/dt),.102);
  phase+=d*sign/1.12+Math.min(.1,Math.abs(turn))*.56*(1-walk);
  prev={x,z,yaw,now};
  const active=amount>.009||Math.abs(offset)>.008;
  if(!active)amount=offset=0;
  return {...stride(phase,amount,pivot),heading:Math.PI/2-yaw+offset,
   gaze:-offset*.63,pitch:-limit(pitch+.13,-.42,.42)*.65,active}
 }
 return {step}
}

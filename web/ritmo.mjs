// Cada nivel conserva su resolución mientras la cola gráfica responde.
// Los ascensos requieren más tiempo que las bajadas para evitar oscilaciones.
const levels=[
 {scale:.41,pixels:122000},
 {scale:.57,pixels:295000},
 {scale:.74,pixels:610000},
 {scale:.9,pixels:1050000},
 {scale:1,pixels:1780000}
];
export function pacing(){
 let level=2,cost=0,good=0,load=0,slow=false;
 const frames=new Float32Array(120);
 let pos=0,n=0,profile=-1,rest=0,bursts=0,lock=false,promotion=false,relax=false;
 return {
  get tier(){return level},
  get slow(){return slow},
  // No cambiar continuamente el tamaño de los buffers. Solo al superar un umbral sostenido.
  // Tras varios gestos seguidos, dar prioridad a la siguiente entrada.
  // El siguiente reposo prolongado vuelve a utilizar el tiempo normal.
  get wait(){
   const base=slow?840:level===0?620:level===1?340:110;
   return base+Math.min(460,bursts*(level<2?230:110))
  },
  // No mezclar una subida de resolución con un giro o un cruce de puerta.
  // Los descensos de emergencia sí están permitidos si se satura la GPU.
  settle(now){rest=now;lock=false},
  idle(){
   if(!lock){
    if(promotion){level=Math.min(4,level+1);good=cost=load=0}
    if(relax||promotion)slow=false;
    promotion=relax=false
   }
  },
  resume(now){
   if(rest)bursts=now-rest<1550?Math.min(2,bursts+1):0;
   rest=0;lock=true
  },
  resetBurst(){rest=bursts=0;lock=promotion=relax=false},
  get stillPixels(){return slow?420000:[680000,1024000,1510000,1970000,1970000][level]},
  // El modo manual fija el sombreado. Los píxeles se siguen adaptando si hay presión.
  quality(mode=0){return mode===2?4:mode===1?0:level},
  scale(w,h,dpr,mode=0){
   const target=mode===2?Math.max(2,level):mode===1?Math.min(1,level):level;
   const {scale,pixels}=slow&&mode!==2?{scale:.41,pixels:76000}:levels[target];
   return Math.min(scale*Math.min(dpr,1.45),Math.sqrt(pixels/(w*h)))
  },
  probe(elapsed,ready){
   // La primera perspectiva se dibuja antes de recibir gestos.
   if(!ready||elapsed>92){level=0;good=cost=0;promotion=relax=false}
  },
  // Solo intervalos con desplazamiento, en memoria y sin telemetría.
  report(id){
   if(profile!==id||n<16)return null;
   const samples=frames.slice(0,n).sort();
   const total=samples.reduce((a,b)=>a+b,0);
   return {fps:Math.round(n*1000/total),p95:Math.round(samples[Math.ceil(.95*n)-1]),n}
  },
  sample(dt,id=0){
   if(dt<=0||dt>900)return;
   if(profile!==id){profile=id;pos=n=0}
   frames[pos]=dt;pos=(pos+1)%frames.length;n=Math.min(frames.length,n+1);
   if(level===0){
    load=Math.min(8,Math.max(0,load+(dt>42?2:dt<24?-1:0)));
    if(load>=6){slow=true;relax=false}
    if(!load&&good>=20){if(lock)relax=true;else slow=false}
   }
   // Un único cuadro tardío (teclado, compositor o recolector) no desencadena
   // una segunda pausa por reasignación. Se actúa ante saturación o bloqueo.
   cost=Math.max(0,cost+(dt>=96?4:dt>55?3:dt>29?2:-1));
   good=dt<21?good+1:Math.max(0,good-(dt>35?6:2));
   if(cost>=4){
    level=Math.max(0,level-(dt>62?2:1));good=cost=0;promotion=relax=false
   }else if(good>=(level<2?36:90)){
    if(lock){promotion=true;return}
    level=Math.min(level+1,levels.length-1);cost=good=load=0;slow=false
   }
  },
  // Varios gestos breves también aportan información sobre el dispositivo.
  pause(){cost=0;good=Math.floor(good*.85)}
 }
}
// No bloquear el hilo ni acumular fotogramas de una posición ya superada.
export function queue(gl){
 const pending=[];
 function clear(){for(const sync of pending)gl.deleteSync(sync);pending.length=0}
 return {
  clear,
  ready(pipeline=false){
   while(pending.length){
    if(gl.clientWaitSync(pending[0],0,0)===gl.TIMEOUT_EXPIRED)break;
    gl.deleteSync(pending.shift())
   }
   return pending.length===0||pipeline&&pending.length===1
  },
  submitted(){
   if(!gl||gl.isContextLost())return;
   if(pending.length>=2)gl.deleteSync(pending.shift());
   const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(sync){pending.push(sync);gl.flush()}
  }
 }
}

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
 return {
  get tier(){return level},
  get slow(){return slow},
  // No cambiar continuamente el tamaño de los buffers. Solo al superar un umbral sostenido.
  get wait(){return slow?690:level===0?460:level===1?260:110},
  get stillPixels(){return slow?420000:[680000,1024000,1510000,1970000,1970000][level]},
  scale(w,h,dpr){
   const {scale,pixels}=slow?{scale:.41,pixels:76000}:levels[level];
   return Math.min(scale*Math.min(dpr,1.45),Math.sqrt(pixels/(w*h)))
  },
  probe(elapsed,ready){
   // La primera perspectiva se dibuja antes de recibir gestos.
   if(!ready||elapsed>92){level=0;good=cost=0}
  },
  sample(dt){
   if(dt<=0||dt>900)return;
   if(level===0){
    load=Math.min(8,Math.max(0,load+(dt>42?2:dt<24?-1:0)));
    if(load>=6)slow=true;
    if(!load&&good>=20)slow=false
   }
   cost=Math.max(0,cost+(dt>55?4:dt>29?2:-1));
   good=dt<21?good+1:0;
   if(cost>=4){
    level=Math.max(0,level-(dt>62?2:1));good=cost=0
   }else if(good>=(level<2?36:90)){
    level=Math.min(level+1,levels.length-1);cost=good=load=0;slow=false
   }
  },
  pause(){good=cost=0}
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

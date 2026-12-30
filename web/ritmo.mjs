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
 let level=2,cost=0,good=0;
 return {
  get tier(){return level},
  scale(w,h,dpr){
   const {scale,pixels}=levels[level];
   return Math.min(scale*Math.min(dpr,1.45),Math.sqrt(pixels/(w*h)))
  },
  probe(elapsed,ready){
   // La primera perspectiva se dibuja antes de recibir gestos.
   if(!ready||elapsed>92){level=0;good=cost=0}
  },
  sample(dt){
   if(dt<=0||dt>900)return;
   cost=Math.max(0,cost+(dt>55?4:dt>29?2:-1));
   good=dt<21?good+1:0;
   if(cost>=4){
    level=Math.max(0,level-(dt>62?2:1));good=cost=0
   }else if(good>=(level<2?36:90)){
    level=Math.min(level+1,levels.length-1);cost=good=0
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

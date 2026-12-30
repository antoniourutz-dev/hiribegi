// El hilo de la visita no calcula el ruido, las juntas y las vetas por píxel.
export function patterns(){
 let seed=93;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const tile=512,layers=[];
 for(const id of [0,1,2,3,4,5,8]){
  const bytes=new Uint8ClampedArray(tile*tile*4);
  const wood=id===1||id===2;
  for(let y=0;y<tile;y++){
   let grade=1,grain=0;
   for(let x=0;x<tile;x++){
    let v=241+(rand()-.5)*8;
    if(wood){
     const plank=id===2?y>>5:0,dx=id===2?(x+plank*127)%256:x;
     if(!x||!dx){grade=id===2?1+.075*Math.sin(plank*411+Math.floor((x+plank*127)/256)*23):1}
     const z=y+2.6*Math.sin(x*.021+plank*3)+1.2*Math.sin(x*.044+y*.037);
     grain=.92*grain+(rand()-.5)*7;
     const vein=Math.sin(z*1.52+1.6*Math.sin(z*.29)+.5*Math.sin(x*.062));
     v=(218+grain+5*Math.sin(z*.36)+8*vein-10*Math.pow(Math.max(0,vein),8)+(rand()-.5)*12)*grade;
     if(id===2&&(dx===0||!(y%32)))v*=.72;
     if(id===2&&(dx===1||y%32===1))v*=1.08
    }else if(id===3||id===8){
     v=226+((x+y)%2?10:-10)+Math.sin(x*1.64)*5+Math.cos(y*1.75)*8+(rand()-.5)*32;
     if(id===8){
      const edge=Math.min(x,y,511-x,511-y);
      if(edge<14||edge>23&&edge<27||Math.abs((Math.abs(x-256)+Math.abs(y-256))%104-52)<2)v*=.8
     }
    }else if(id===4||id===5){
     const t=Math.sin(x*.014+y*.028+Math.sin(y*.037))*.55+Math.sin(x*.064-y*.04)*.17;
     v=234+t*11+(rand()-.5)*15;
     if(id===4&&(x%128<2||y%128<2))v=165;
     if(id===5&&Math.abs(t)<.02)v-=23
    }
    const i=(y*tile+x)*4;
    bytes[i]=v;bytes[i+1]=v;bytes[i+2]=v;bytes[i+3]=255
   }
  }
  layers.push({id,bytes})
 }
 return layers
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 const layers=patterns();
 self.postMessage(layers,layers.map(t=>t.bytes.buffer))
}

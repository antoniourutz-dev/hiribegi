import {check,dist,line,near,segments,bounds,compute,blank,round,area} from './trazo.mjs';

// A closed path has no natural first corner. Split it at the endpoints of a long chord.
function reduce(points,tol){
 if(points.length<3)return points;
 let edge=line(points[0],points.at(-1)),max=tol,at=0;
 for(let i=1;i<points.length-1;i++){
  const d=near(edge,points[i]).dist;
  if(d>max){max=d;at=i}
 }
 if(!at)return [points[0],points.at(-1)];
 return [...reduce(points.slice(0,at+1),tol).slice(0,-1),...reduce(points.slice(at),tol)]
}
export function infer(points,strength=5,increment=.1,live=false){
 check(points.length>=6,'Traza el contorno completo de una sola vez.');
 const box=bounds(points),span=Math.hypot(box.w,box.d);
 check(span>1.5,'Dibuja un contorno más grande.');
 if(!live)check(dist(points[0],points.at(-1))<.32*span,'Termina el trazo más cerca del punto de partida.');
 const tol=Math.max(.045,span*(.004+strength*.0026));
 const filtered=[];
 for(const a of points)if(!filtered.length||dist(filtered.at(-1),a)>tol*.13)filtered.push(a);
 if(dist(filtered[0],filtered.at(-1))<tol*.8)filtered.pop();
 check(filtered.length>=4,'Marca las esquinas con un trazo más amplio.');
 const far=i=>filtered.reduce((best,p,j)=>dist(filtered[i],p)>dist(filtered[i],filtered[best])?j:best,0);
 const start=far(0),end=far(start),order=[...filtered.slice(start),...filtered.slice(0,start),filtered[start]],mid=order.indexOf(filtered[end]);
 const raw=[...reduce(order.slice(0,mid+1),tol).slice(0,-1),...reduce(order.slice(mid),tol).slice(0,-1)];
 check(raw.length>=3&&raw.length<=80,'Ajusta el suavizado o vuelve a dibujar el contorno.');
 const outline=raw.map(([x,y])=>[x,y]);
 // Only align nearly axis-parallel edges. Diagonal façades remain diagonal.
 for(const [a,b] of segments(outline)){
  const axis=Math.abs(a[0]-b[0])<Math.abs(a[1]-b[1])?0:1;
  if(Math.abs(a[axis]-b[axis])<dist(a,b)*Math.sin((2+strength*1.25)*Math.PI/180))
    a[axis]=b[axis]=(a[axis]+b[axis])/2
 }
 const snap=Math.min(.1,increment);
 const ring=outline.map(a=>a.map(v=>round(Math.round(v/snap)*snap)));
 for(let pass=0;pass<80&&ring.length>3;pass++){
  const j=ring.findIndex((a,i)=>{
   const prev=ring.at(i-1),next=ring[(i+1)%ring.length];
   return dist(a,prev)<.16||dist(prev,next)>.01&&near(line(prev,next),a).dist<Math.max(.02,tol*.38)
  });
  if(j<0)break;ring.splice(j,1)
 }
 const plan={...blank(),ring,closed:true};
 compute(plan);
 check(Math.abs(area(points)-area(ring))<Math.max(1,area(points)*.25),'La forma corregida se aleja del trazo. Baja el suavizado.');
 return plan
}

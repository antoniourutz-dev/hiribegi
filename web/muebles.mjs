import {inside,dist,near,point,line,segments} from './trazo.mjs';

export const palettes={
 natural:['#ad784d','#42736e','#f2d89e','#ecede2','#b75f41'],
 oliva:['#916442','#788156','#d8bc84','#f2eee0','#c57b43'],
 arcilla:['#724839','#b66049','#edc396','#f6e8d9','#3a686d']
};
const schedule={
 day:['kitchen','sofa','dining','coffee','plant'],live:['sofa','coffee','console','plant'],
 neutral:['sofa','coffee','plant'],kitchen:['kitchen','dining','plant'],
 bed:['bed','wardrobe','night','plant'],bath:['shower','basin','wc'],wc:['wc','basin'],
 hall:['console','plant'],store:['wardrobe'],study:['desk','shelf','plant'],laundry:['basin','shelf']
};
const sizes={
 kitchen:[[2.7,.64],[1.84,.6],[1.18,.56]],sofa:[[2.25,.94],[1.7,.84],[1,.78]],
 dining:[[2.05,1.56],[1.36,1.22]],coffee:[[1.02,.58],[.62,.45]],bed:[[1.64,2.1],[1.36,2.05],[.92,1.96]],
 console:[[1.34,.4],[.74,.35]],plant:[[.46,.46]],wardrobe:[[1.5,.57],[.9,.52]],night:[[.46,.44]],
 shower:[[.94,.94],[.78,.78]],basin:[[.82,.54],[.52,.4]],wc:[[.45,.68]],desk:[[1.46,1.21],[1.03,1.05]],shelf:[[1.04,.34],[.65,.32]]
};
const overlap=(a,b,gap)=>Math.abs(a.x-b.x)<(a.W+b.W)/2+gap&&Math.abs(a.z-b.z)<(a.D+b.D)/2+gap;
function arrangement(p,g,r,style){
 const edges=g.walls.filter(e=>e.r===r||e.s===r),boundary=segments(r.poly).map(([a,b])=>line(a,b));
 const doors=edges.flatMap(e=>e.holes.filter(h=>h.kind!=='window').map(h=>({x:h.p[0],z:h.p[1],W:Math.abs(e.u)*h.width+.12,D:Math.abs(e.v)*h.width+.12,route:line(h.p,r.at)})));
 const windows=edges.filter(e=>e.holes.some(h=>h.kind==='window'));
 const posts=p.posts.map(([x,z,d])=>({x,z,W:d,D:d}));
 const items=[],side=Object.keys(palettes).indexOf(style),back=p.th/2+.065;
 const minX=Math.min(...r.poly.map(a=>a[0])),maxX=Math.max(...r.poly.map(a=>a[0]));
 const minZ=Math.min(...r.poly.map(a=>a[1])),maxZ=Math.max(...r.poly.map(a=>a[1]));
 function place(type,w,d){
  let best=-Infinity,chosen;
  const byWall=!['dining','coffee'].includes(type);
  for(let turn=0;turn<4;turn++){
   const a=turn*Math.PI/2,W=turn%2?d:w,D=turn%2?w:d;
   const cols=Math.floor((maxX-minX-W-back*2)/.26)+1,rows=Math.floor((maxZ-minZ-D-back*2)/.26)+1;
   if(cols<=0||rows<=0)continue;
   const dx=maxX-minX-W-back*2,dz=maxZ-minZ-D-back*2;
   const nx=Math.min(cols,19),nz=Math.min(rows,19);
   for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=minX+W/2+back+dx*i/nx,z=minZ+D/2+back+dz*j/nz;
    const rect={x,z,W,D};
    if(items.some(t=>overlap(rect,t,.12))||posts.some(t=>overlap(rect,t,.12))||doors.some(t=>overlap(rect,t,.78)))continue;
    const h=W/2+p.th/2+.012,k=D/2+p.th/2+.012;
    const corners=[[x-h,z-k],[x+h,z-k],[x+h,z+k],[x-h,z+k],[x,z]];
    if(!corners.every(q=>inside(r.poly,q))||r.poly.some(([u,v])=>Math.abs(u-x)<=h&&Math.abs(v-z)<=k))continue;
    const b=[x+Math.sin(a)*d/2,z-Math.cos(a)*d/2],front=[x-Math.sin(a)*(d/2+.33),z+Math.cos(a)*(d/2+.33)];
    const wall=Math.min(...boundary.map(e=>near(e,b).dist));
    if(['wardrobe','shelf','kitchen','shower'].includes(type)&&windows.some(e=>e.holes.some(o=>near(e,b).dist<.46&&Math.abs(o.t-near(e,b).t)<(w+o.width)/2)))continue;
    if(byWall&&type!=='plant'&&type!=='night'&&!inside(r.poly,front))continue;
    let score=byWall?-wall*6:-dist([x,z],r.at);
    const sofa=items.find(t=>t.type==='sofa'),bed=items.find(t=>t.type==='bed');
    if(type==='coffee'&&sofa)score-=1.75*Math.abs(Math.sin(a-sofa.a))+6*dist([sofa.x-1.18*Math.sin(sofa.a),sofa.z+1.18*Math.cos(sofa.a)],[x,z]);
    if(type==='night'&&bed)score-=4*dist([bed.x+bed.d*.42*Math.sin(bed.a),bed.z-bed.d*.42*Math.cos(bed.a)],[x,z]);
    if(type==='plant')score-=Math.min(...r.poly.map(t=>dist(t,[x,z])));
    if(['bed','sofa','desk','kitchen'].includes(type)){
     score-=dist(r.at,front)*.43;
     if(turn===side)score+=1.55
    }
    for(const door of doors){
     const u=near(door.route,[x,z]),t=point(door.route,u.t);
     if(Math.abs(x-t[0])<W/2+.24&&Math.abs(z-t[1])<D/2+.24)score-=2.6
    }
    if(score>best){best=score;chosen={...rect,type,a,w,d,room:r.n.id,style}}
   }
  }
  if(chosen)items.push(chosen);
  return !!chosen
 }
 for(const type of schedule[r.n.kind]||schedule.neutral)for(const [w,d] of sizes[type])if(place(type,w,d))break;
 return items
}
export function furnish(p,g,style=p.ambiente||'natural'){
 return g.rooms.flatMap(r=>arrangement(p,g,r,style))
}
export function parts(f,add){
 const {w,d,type,a,x,z}=f,[wood,fabric,gold,linen,accent]=palettes[f.style],charcoal='#344646',white='#fffaf1';
 const c=Math.cos(a),s=Math.sin(a);
 const b=(u,v,y,W,D,H,color)=>add(x+u*c-v*s,z+v*c+u*s,W,D,y,H,color,a);
 const legs=(W,D,h,u=0,v=0)=>{for(const i of [-1,1])for(const j of [-1,1])b(u+i*(W/2-.05),v+j*(D/2-.05),0,.05,.05,h,wood)};
 const slab=(y,h,col)=>b(0,0,y,w,d,h,col);
 const leaves=(u,v,y,r)=>{
  b(u,v,y,r*.58,r*.58,r*.62,'#ce9270');b(u,v,y+r*.6,.023,.023,r*1.1,'#36684a');
  for(let i=0;i<7;i++)b(u+Math.cos(i*1.8)*r*.29,v+Math.sin(i*1.8)*r*.29,y+r*(.92+i*.12),r*.39,r*.42,r*.51,i%2?'#4e7955':'#729968')
 };
 if(type==='plant'){leaves(0,0,0,w);return}
 if(type==='bed'){
  slab(.09,.19,wood);slab(.28,.22,linen);b(0,d*.12,.5,w-.02,d*.73,.1,white);
  b(0,-d/2+.06,.25,w,.1,.76,fabric);
  for(const i of w>1.3?[-1,1]:[0])b(w*i*.235,-d*.35,.51,w>1.3?w*.415:.68,.35,.15,'#fffcf7');
  b(0,d*.3,.605,w+.02,.44,.06,fabric);b(0,d*.21,.67,w+.02,.035,.01,gold)
 }else if(type==='sofa'){
  legs(w,d,.15);slab(.14,.25,fabric);b(0,-d*.39,.36,w,d*.22,.49,fabric);
  const n=w>1.6?3:1;
  for(let i=0;i<n;i++)b((i-(n-1)/2)*(w-.25)/n,.035,.38,(w-.27)/n-.017,d*.75,.13,fabric);
  for(let i of [-1,1]){b(i*(w/2-.07),.01,.36,.14,d-.09,.29,fabric);b(i*(w/2-.31),-.15,.51,.28,.18,.3,i<0?gold:linen)}
 }else if(type==='kitchen'||type==='basin'){
  slab(.02,.84,wood);slab(.86,.06,white);
  for(let i=0;i<Math.round(w/.55);i++)b(-w*.5+.27+i*.54,d*.5,.76,.22,.025,.023,charcoal);
  const u=type==='basin'?0:-w*.245;
  b(u,0,.92,Math.min(w*.8,.5),d*.68,.024,'#a7c7c4');b(u,-d*.39,.94,.045,.045,.18,charcoal);b(u,-d*.24,1.1,.044,.18,.03,charcoal);
  if(type==='kitchen'){b(w*.25,0,.92,.51,.43,.03,charcoal);for(let i of [-1,1])for(let j of [-1,1])b(w*.25+.12*i,j*.1,.95,.16,.13,.01,'#637575')}
 }else if(type==='dining'||type==='desk'){
  const W=w-.09,D=d*(type==='desk'?.52:.47),v=type==='desk'?-d*.21:0;
  legs(W,D,.72,0,v);b(0,v,.72,W,D,.07,wood);
  if(type==='desk'){b(0,v,.79,.07,.07,.18,charcoal);b(0,v,.92,.64,.06,.37,charcoal);b(0,v+.035,.94,.6,.015,.33,'#689c9f')}
  else leaves(0,0,.79,.14);
  for(let i of type==='desk'?[1]:[-1,1])for(let j of w>1.7&&type==='dining'?[-1,1]:[0]){
   const u=j*w*.24,q=i*(d/2-.225);legs(.39,.39,.42,u,q);b(u,q,.42,.41,.4,.08,fabric);b(u,q+i*.18,.49,.41,.045,.39,fabric)
  }
 }else if(type==='shower'){
  slab(0,.1,white);b(0,0,.1,.12,.12,.01,charcoal);b(0,-d/2+.02,.1,w,.035,1.86,'#aacdcc');b(0,-d/2+.06,.87,.03,.035,1.01,charcoal);b(0,-.2,1.85,.22,.29,.03,charcoal)
 }else if(type==='wc'){
  b(0,0,0,.32,.49,.38,white);slab(.38,.09,white);b(0,-.24,.44,w,.18,.38,white);b(0,.055,.47,.25,.3,.012,'#b1cecc')
 }else if(type==='shelf'||type==='wardrobe'){
  const h=type==='shelf'?1.5:1.88;
  slab(.05,h,wood);
  if(type==='shelf')for(let j=0;j<4;j++)for(let i=0;i<6;i++)b((i-2.5)*w/6,d*.46,.12+j*.35,w*.14,.06,.22+i%3*.03,[linen,gold,accent,fabric][(i+j)%4]);
  else for(let i of [-1,1]){b(i*w/4,d/2,.08,w*.49,.025,h-.05,linen);b(i*.06,d/2+.03,.8,.02,.03,.31,wood)}
 }else{
  legs(w,d,.4);slab(.4,.075,wood);
  if(type==='console'){b(0,0,.47,w*.94,d*.95,.22,linen);leaves(-w*.28,0,.69,.19)}
  else{b(.04,0,.48,.23,.165,.04,accent);b(0,.01,.52,.245,.15,.025,linen)}
 }
}

// Accesorios de la visita. No se escriben en el plano ni cambian el presupuesto.
export function staging(p,g,items){
 const placed=items.slice();
 for(const sofa of items){
  if(sofa.type!=='sofa'||sofa.w<1.38)continue;
  const r=g.rooms.find(r=>r.n.id===sofa.room);
  if(!r)continue;
  const c=Math.cos(sofa.a),s=Math.sin(sofa.a);
  for(const side of [1,-1]){
   const u=side*(sofa.w/2+.34),v=-.068;
   const x=sofa.x+c*u-s*v,z=sofa.z+s*u+c*v,center=[x,z];
   if(!inside(r.poly,center)||p.voids?.some(h=>inside(h,center)))continue;
   if(g.walls.some(e=>{
    const q=near(e,center);
    return q.dist<.28+(p.th+.048)/2||e.holes.some(h=>h.kind!=='window'&&q.dist<1.14&&q.t>h.a-.56&&q.t<h.b+.56)
   }))continue;
   if(p.posts.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.3&&Math.abs(z-b)<(d||w)/2+.3))continue;
   const prop={x,z,a:sofa.a,type:'reading',room:sofa.room,style:sofa.style,w:.51,d:.51,W:.51,D:.51};
   if(placed.some(f=>f.type!=='rug'&&overlap(prop,f,.05)))continue;
   placed.push(prop);break
  }
 }
 return placed
}

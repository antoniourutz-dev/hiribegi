import clip from './clip.mjs';
export const names={neutral:'Estancia',live:'Salón',day:'Salón y cocina',bed:'Dormitorio',kitchen:'Cocina',bath:'Baño',wc:'Aseo',hall:'Entrada',study:'Estudio',laundry:'Lavadero',store:'Almacén'};
export const colors={neutral:'#f4ecdf',live:'#f8e6c6',day:'#f8e6c6',bed:'#ecdfce',kitchen:'#e4ebdf',bath:'#d4e8eb',wc:'#d4e8eb',hall:'#f2f1e8',study:'#dbe9df',laundry:'#e2eaed',store:'#edeae2'};
export const round=n=>Math.round(n*10000)/10000;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const id=()=> 'es'+Math.random().toString(36).slice(2,11);
const leaf=(kind='neutral',name=names[kind])=>({id:id(),kind,name});
const cut=(axis,t,left,right)=>({id:id(),axis,t,left,right});
export const blank=()=>({version:1,ring:[],closed:false,tree:leaf(),h:2.6,th:.12,holes:[],posts:[]});
export const rectangle=(w,d)=>({...blank(),closed:true,ring:[[0,0],[w,0],[w,d],[0,d]]});
export function sample(){
 const p=rectangle(10,8);
 p.ring=[[0,0],[10,0],[10,6],[8,6],[8,8],[0,8]];
 p.tree=cut('x',.52,cut('y',.375,leaf('kitchen'),leaf('live')),cut('y',.425,leaf('bed'),cut('x',.5,leaf('hall'),leaf('bath'))));
 p.holes=[['window',2.4,0,2.1],['window',7.4,0,2],['window',0,5.6,2.5],['window',2,8,2],['window',10,4.7,1.15],['door',3.8,3,.9],['door',5.2,5.1,.9],['door',6.3,3.4,.85],['door',7.6,4.8,.82],['entry',6.2,8,.95]].map(([kind,x,y,width])=>({kind,p:[x,y],width}));
 p.posts=[[5.2,3.4,.34]];return p
}
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const cross=([x,y],[u,v],[s,t])=>(u-x)*(t-y)-(v-y)*(s-x);
export const segments=r=>r.map((a,i)=>[a,r[(i+1)%r.length]]);
export const area=r=>Math.abs(segments(r).reduce((s,[[x,y],[u,v]])=>s+x*v-y*u,0))/2;
export const point=(e,t)=>[e.a[0]+t*e.u,e.a[1]+t*e.v];
export function near(e,p){
 const t=clamp((p[0]-e.a[0])*e.u+(p[1]-e.a[1])*e.v,0,e.len);
 return {e,t,dist:dist(p,point(e,t))}
}
export function line(a,b,props={}){
 const len=dist(a,b);return {a,b,len,u:(b[0]-a[0])/len,v:(b[1]-a[1])/len,...props}
}
export const nearest=(edges,p)=>edges.map(e=>near(e,p)).sort((a,b)=>a.dist-b.dist)[0];
export function inside(r,p){
 let hit=false;for(const [[x,y],[u,v]] of segments(r))if((y>p[1])!==(v>p[1])&&p[0]<x+(p[1]-y)*(u-x)/(v-y))hit=!hit;return hit
}
export function bounds(r){
 const x=Math.min(...r.map(p=>p[0])),y=Math.min(...r.map(p=>p[1]));
 return {x,y,w:Math.max(...r.map(p=>p[0]))-x,d:Math.max(...r.map(p=>p[1]))-y}
}
export function check(ok,msg='El archivo no contiene un boceto válido de HiriBegi.'){if(!ok)throw Error(msg)}
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(n=>finite(n,-100,100));
function ringTest(r,closed){
 check(r.length<=80&&r.every(coord),'Revisa las esquinas. Se admiten hasta 80 puntos.');
 let lines=segments(r);if(!closed)lines.pop();
 for(let [i,[a,b]] of lines.entries()){
  check(dist(a,b)>=.14999,'Deja al menos 15 cm entre esquinas.');
  for(let j=0;j<i;j++){
   let [c,d]=lines[j],adj=j===i-1||closed&&j===0&&i===lines.length-1;
   if(adj){
    const back=j===i-1?[b,a,c]:[a,b,d];
    check(Math.abs(cross(...back))>1e-7||dist(back[0],back[2])>=dist(back[0],back[1])+dist(back[1],back[2])-1e-8,'Ese lado retrocede sobre otro.');continue
   }
   const touch=(a,b,c)=>near(line(a,b),c).dist<.001;
   check(!(touch(a,b,c)||touch(a,b,d)||touch(c,d,a)||touch(c,d,b)||cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),'El contorno se cruza. Deshaz la última esquina o cámbiala de sitio.')
  }
 }
}
function labelPoint(poly){
 const b=bounds(poly),mid=[b.x+b.w/2,b.y+b.d/2];if(inside(poly,mid))return mid;
 let best=-1,res=mid;const edges=segments(poly).map(([a,b])=>line(a,b));
 for(let i=1;i<12;i++)for(let j=1;j<12;j++){
  const p=[b.x+b.w*i/12,b.y+b.d*j/12];if(!inside(poly,p))continue;
  const d=nearest(edges,p).dist;if(d>best){best=d;res=p}
 }return res
}
export function compute(p){
 check(p?.version===1&&typeof p.closed==='boolean'&&Array.isArray(p.ring)&&Array.isArray(p.holes)&&p.holes.length<=80&&Array.isArray(p.posts)&&p.posts.length<=24&&finite(p.h,1.9,5)&&finite(p.th,.06,.36));
 ringTest(p.ring,p.closed);
 const box=p.ring.length?bounds(p.ring):null,rooms=[],walls=[],cuts=[],ids=new Set(),a=area(p.ring);
 const g={box,rooms,walls,cuts,area:p.closed?a:0};
 if(!p.closed){check(!p.holes.length&&!p.posts.length&&!p.tree?.axis);return g}
 check(p.ring.length>=3&&a>=1&&box.w<=35&&box.d<=35,'Cierra un contorno de al menos 1 m² y como máximo 35 × 35 m.');
 function walk(n,b,depth=0){
  check(n&&typeof n.id==='string'&&/^e[a-z0-9]{2,36}$/i.test(n.id)&&!ids.has(n.id)&&depth<=23&&ids.size<49,'Esta división es demasiado compleja o no es válida.');ids.add(n.id);
  let {x,y,w,d}=b;
  if(n.axis){
   check(['x','y'].includes(n.axis)&&finite(n.t,.01,.99),'Acerca el tabique al centro de la estancia.');
   const v=n.axis==='x',s=(v?w:d)*n.t;
   cuts.push({n,...b,c:v?x+s:y+s});
   walk(n.left,{x,y,w:v?s:w,d:v?d:s},depth+1);
   walk(n.right,{x:v?x+s:x,y:v?y:y+s,w:v?w-s:w,d:v?d:d-s},depth+1);return
  }
  check(typeof n.kind==='string'&&Object.hasOwn(names,n.kind)&&typeof n.name==='string'&&n.name.length<=40);
  const clipped=clip.intersection([p.ring],[[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]]);
  check(clipped.length===1&&clipped[0].length===1,'El tabique deja una zona aislada o vacía. Prueba otra posición.');
  let poly=clipped[0][0].slice(0,-1),size=area(poly);
  check(size>=.49&&Math.min(bounds(poly).w,bounds(poly).d)>.38,'El tabique deja un espacio demasiado estrecho.');
  rooms.push({n,...b,poly,size,at:labelPoint(poly)})
 }
 walk(p.tree,box);
 const eps=.00001,eq=(x,y)=>Math.abs(x-y)<eps;
 // A shared wall is the overlap of two clipped room edges, even at T junctions.
 for(const r of rooms){
  for(const [a,b] of segments(r.poly)){
   if(dist(a,b)<eps)continue;
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
   if(segments(p.ring).some(([u,v])=>near(line(u,v),mid).dist<eps&&Math.abs(cross(u,v,a))<eps)){
    const vertical=eq(a[0],b[0]),horizontal=eq(a[1],b[1]);
    const side=vertical?(eq(a[0],box.x)?'left':eq(a[0],box.x+box.w)?'right':''):horizontal?(eq(a[1],box.y)?'top':eq(a[1],box.y+box.d)?'bottom':''):'';
    const flip=vertical?a[1]>b[1]:a[0]>b[0];
    walls.push(line(flip?b:a,flip?a:b,{r,side,key:side?'wall'+r.n.id+'_'+side:'',holes:[]}));continue
   }
   const v=eq(a[0],b[0]),k=v?0:1,l=1-k,c=a[k];
   if(!eq(c,(v?r.x+r.w:r.y+r.d)))continue;
   for(const s of rooms){
    if(s===r||!eq(c,v?s.x:s.y))continue;
    for(const [u,z] of segments(s.poly)){
     if(!eq(c,u[k])||!eq(c,z[k]))continue;
     const m=Math.max(Math.min(a[l],b[l]),Math.min(u[l],z[l])),M=Math.min(Math.max(a[l],b[l]),Math.max(u[l],z[l]));
     if(M-m<eps)continue;
     const split=cuts.find(t=>t.n.axis===(v?'x':'y')&&eq(c,t.c)&&m>=(v?t.y:t.x)-eps&&M<=(v?t.y+t.d:t.x+t.w)+eps);
     walls.push(line(v?[c,m]:[m,c],v?[c,M]:[M,c],{r,s,split,key:'wall'+r.n.id+'_'+s.n.id,holes:[]}))
    }
   }
  }
 }
 const border=walls.filter(w=>!w.s);
 for(const [i,t] of p.posts.entries()){
  check(Array.isArray(t)&&t.length===3&&finite(t[2],.1,1.5)&&coord(t.slice(0,2)));
  check(inside(p.ring,t)&&nearest(border,t).dist>=t[2]*.708&&p.posts.slice(0,i).every(q=>dist(q,t)>(q[2]+t[2])*.5),'Coloca el pilar dentro de la vivienda y separado del resto.')
 }
 for(const [i,h] of p.holes.entries()){
  check(h&&coord(h.p)&&finite(h.width,.4,5)&&['door','entry','window'].includes(h.kind));
  const {e,t,dist:d}=nearest(walls,h.p),a=t-h.width/2,b=t+h.width/2;
  check(d<.002&&(h.kind==='door')===!!e.s,'El cambio dejaría una puerta o ventana sin pared. Muévela o elimínala antes.');
  check(a>=p.th/2+.0249&&b<=e.len-p.th/2-.0249,'El hueco no cabe en este tramo. Reduce el ancho o muévelo.');
  check(e.holes.every(o=>o.b+.06<=a||o.a-.06>=b)&&p.posts.every(q=>{const f=near(e,q);return f.dist>q[2]*.71+p.th/2||f.t<a-q[2]*.71||f.t>b+q[2]*.71}),'El hueco coincide con un pilar u otro hueco.');
  e.holes.push({...h,a,b,i,t})
 }
 return g
}
export function divide(p,r,v,at){
 let t=v?(at-r.x)/r.w:(at-r.y)/r.d;
 Object.assign(r.n,cut(v?'x':'y',t,{...r.n},leaf()))
}
export function resize(p,w,d){
 const b=bounds(p.ring);check(finite(w,1,35)&&finite(d,1,35),'Usa medidas de 1 a 35 m.');
 const move=([x,y])=>[round((x-b.x)*w/b.w),round((y-b.y)*d/b.d)];
 p.ring=p.ring.map(move);p.holes.forEach(h=>h.p=move(h.p));p.posts=p.posts.map(t=>[...move(t),t[2]])
}
export function studioProject(p){
 const g=compute(p);check(p.closed,'Cierra el contorno primero.');
 const {x,y,w,d}=g.box;
 check(w>=2.4&&d>=2.4&&g.area>w*d*.25,'El estudio necesita un ancho y fondo de 2,40 m y una ocupación superior al 25 %.');
 const relative=([u,v])=>[clamp((u-x)/w,0,1),clamp((v-y)/d,0,1)];
 function finish(n){
  if(n.axis)return {id:n.id,axis:n.axis,t:n.t,left:finish(n.left),right:finish(n.right)};
  return {id:n.id,kind:n.kind,name:n.name,mat:['bath','wc','laundry'].includes(n.kind)?'stone':n.kind==='kitchen'?'sand':n.kind==='bed'?'ash':'oak'}
 }
 const tree=finish(p.tree);
 const mods={};let entry='bottom';
 for(const e of g.walls)if(e.key)mods[e.key]={kind:'solid'};
 for(const e of g.walls)if(e.holes.length){
  check(e.key&&e.holes.length===1&&!g.walls.some(f=>e!==f&&e.key===f.key&&f.len>=e.len),'El estudio admite un hueco por tramo principal horizontal o vertical. Puedes conservar este diseño en el visor 3D del boceto.');
  const o=e.holes[0],margin=p.th/2+.025;
  if(o.kind==='entry')entry=e.side;
  mods[e.key]={kind:o.kind,width:o.width,pos:clamp((o.a-margin)/Math.max(.000001,e.len-2*margin-o.width),0,1),sill:o.kind==='window'?.85:0,h:o.kind==='window'?1.35:2.08}
 }
 return {version:1,w,d,h:p.h,th:p.th,tree,mods,items:[],entry,source:'boceto',regime:'reform',note:'Boceto manual sin verificar',unitName:'',shell:{kind:'custom',rings:[p.ring.map(relative)],columns:p.posts.map(q=>[...relative(q),q[2],q[2],0])}}
}

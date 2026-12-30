import {patterns} from './tramas.mjs';
// Texturas propias, en un solo atlas. Generación determinista fuera del bucle de cámara.
import * as T from './three.module.min.js';
const tile=512;
function canvas(w,h=w){
 const el=document.createElement('canvas');
 el.width=w;el.height=h;return el.getContext('2d')
}
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function map(ctx){
 const t=new T.CanvasTexture(ctx.canvas);
 t.flipY=false;t.minFilter=T.LinearMipmapNearestFilter;
 return t
}
function paper(k,x,y,w,h,color){k.fillStyle=color;k.fillRect(x,y,w,h)}
function oval(k,x,y,w,h,color,angle=0){
 k.fillStyle=color;k.beginPath();k.ellipse(x,y,w,h,angle,0,Math.PI*2);k.fill()
}
let master,ready;
function prepare(k){
 const apply=layers=>{
  for(const {id,bytes} of layers)k.putImageData(new ImageData(bytes,tile,tile),id%3*tile,Math.floor(id/3)*tile)
 };
 return new Promise(resolve=>{
  let worker,timeout;
  const finish=layers=>{
   clearTimeout(timeout);worker?.terminate();apply(layers);resolve()
  };
  const fallback=()=>finish(patterns());
  try{
   worker=new Worker(new URL('./tramas.mjs',import.meta.url),{type:'module'});
   worker.onmessage=e=>finish(e.data);
   worker.onerror=fallback;
   timeout=setTimeout(fallback,9000)
  }catch{fallback()}
 })
}
function surface(){
 const tex=map(master);
 tex.userData.patterns=ready;
 return tex
}
export function finishes(){
 if(master)return surface();
 const k=canvas(3*tile),rand=random(93);
 const start=i=>{k.setTransform(1,0,0,1,(i%3)*tile,Math.floor(i/3)*tile);k.save();k.beginPath();k.rect(0,0,tile,tile);k.clip()};
 paper(k,0,0,tile*3,tile*3,'#eeeeed');
 const grain=random(27);
 for(let i=0;i<320;i++)paper(k,tile+grain()*tile,grain()*tile,tile*grain(),1,'#88602b19');
 // Fondo panorámico ilustrativo. No representa las vistas reales de la dirección.
 start(6);
 const sky=k.createLinearGradient(0,0,0,460);
 sky.addColorStop(0,'#92c4e7');sky.addColorStop(.64,'#fffae8');sky.addColorStop(1,'#e1e9ce');
 paper(k,0,0,512,512,sky);
 for(let i=0;i<60;i++)oval(k,260+rand()*270,118+rand()*44,rand()*97,rand()*11,'#ffffff14',-.05);
 for(let j=0;j<2;j++)for(let x=-30;x<520;){
  const w=30+rand()*79,y=256+rand()*85+j*27;
  paper(k,x,y,w,200,['#cad7d6','#eadbc8','#c0caca','#dfd8cc','#e2c6af'][Math.floor(rand()*5)]);
  paper(k,x,y,w,4,'#aaa9a1');paper(k,x,y+4,11,190,'#53657528');
  for(let m=x+16;m<x+w-6;m+=16)for(let n=y+14;n<470;n+=22)paper(k,m,n,8,13,rand()<.3?'#eceee4':'#92a7ad');
  x+=w
 }
 for(let i=0;i<54;i++){
  const x=rand()*545-12,y=335+rand()*186-(x<90?97:0),r=15+rand()*43;
  oval(k,x,y,r,r,'#6e905f');
  for(let j=0;j<110;j++){
   let a=rand()*6.28,d=Math.sqrt(rand())*r;
   oval(k,x+d*Math.cos(a),y+d*Math.sin(a),1+rand()*7,2+rand()*5,['#87ab6e','#759565','#adc377','#647e57'][Math.floor(rand()*4)])
  }
 }
 paper(k,0,0,512,512,'#fffffc47');k.restore();
 start(7);paper(k,0,0,512,512,'#f8f2e3');oval(k,322,148,65,66,'#c87342');
 oval(k,150,445,241,213,'#d7ad74');oval(k,413,398,220,172,'#617c75',-.53);
 oval(k,335,526,318,172,'#314e4c',.41);
 for(let i=0;i<10;i++){k.beginPath();k.arc(130,192,50+i*7,3.2,6.29);k.strokeStyle='#967252';k.lineWidth=2;k.stroke()}
 k.restore();master=k;ready=prepare(k);return surface()
}

// Se hornean una vez las sombras de contacto y la luz que entra por cada ventana.
export function lightmap(g,p,objects){
 const b=g.box,S=Math.min(90,1024/Math.max(b.w,b.d)),c=canvas(Math.ceil(b.w*S),Math.ceil(b.d*S));
 c.scale(S,S);c.translate(-b.x,-b.y);
 paper(c,b.x,b.y,b.w,b.d,'#b7b7b7');
 for(const e of g.walls){
  c.save();c.translate(...e.a);c.rotate(Math.atan2(e.v,e.u));
  for(const h of e.holes){
   if(h.kind!=='window')continue;
   const across=(dx,dz)=>g.rooms.some(r=>r===e.r&&((r.at[0]-h.p[0])*dx+(r.at[1]-h.p[1])*dz>0));
   const sign=across(-e.v,e.u)?1:-1;
   c.save();c.scale(1,sign);
   const light=c.createRadialGradient(h.t,0,.2,h.t,0,3.65);
   light.addColorStop(0,'#fff5d5ba');light.addColorStop(1,'#ffffdf00');
   paper(c,h.t-4,0,8,4,light);
   c.transform(1,0,.42,1,0,0);
   for(const a of [.04,.08,.14,.23]){
    c.fillStyle='rgba(255,253,235,'+a+')';
    for(let i=0;i<2;i++)c.fillRect(h.a+i*h.width/2+.03-a*.1,.83-a*.14,h.width/2-.06+.2*a,1.52+.28*a)
   }
   c.restore()
  }
  for(const d of [1,-1]){
   c.save();c.scale(1,d);
   const shadow=c.createLinearGradient(0,p.th*.5,0,.52);
   shadow.addColorStop(0,'#1d0e02a6');shadow.addColorStop(.16,'#25150444');shadow.addColorStop(1,'#432a0900');
   let last=0;
   for(const h of e.holes.filter(h=>['door','open'].includes(h.kind)).sort((a,b)=>a.a-b.a)){
    paper(c,last,0,h.a-last,.53,shadow);last=h.b
   }
   paper(c,last,0,e.len-last,.53,shadow);c.restore()
  }
  c.restore()
 }
 function contact(x,z,w,d,a,power){
  c.save();c.translate(x,z);c.rotate(a);
  for(let i=0;i<12;i++){
   const k=i*.023;
   c.fillStyle='rgba(34,22,12,'+power*(.144-.012*i)+')';
   c.beginPath();c.roundRect(-w/2-k,-d/2-k,w+2*k,d+2*k,.025+k);c.fill()
  }
  c.restore()
 }
 for(const f of objects){
  if(f.type==='rug')continue;
  const airy=['coffee','dining','desk','console'].includes(f.type);
  contact(f.x,f.z,f.w*.97,f.d*.96,f.a,airy?.87:1.32);
  if(airy)for(const i of [-1,1])for(const j of [-1,1]){
   const x=(f.w*.43)*i,z=f.d*(f.type==='coffee'?.36:.18)*j;
   contact(f.x+x*Math.cos(f.a)-z*Math.sin(f.a),f.z+x*Math.sin(f.a)+z*Math.cos(f.a),.085,.085,0,.89)
  }
 }
 for(const [x,z,w,d] of p.posts)contact(x,z,w,d||w,0,1);
 return map(c)
}

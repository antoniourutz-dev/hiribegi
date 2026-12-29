(()=>{
const canvas=document.getElementById('city'),ctx=canvas.getContext('2d');
const project=(x,y,z=0)=>[.89*x-.75*y,.412*x+.5*y-z];
function poly(points,fill,line,width=.7){
 ctx.beginPath();for(let i=0;i<points.length;i++){let p=project(...points[i]);ctx[i?'lineTo':'moveTo'](...p)}
 ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke()}
}
const sq=(x,y,w,d,h,fill,line)=>poly([[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]],fill,line);
const snow=['#cadacf','#a2bfb2','#fbfdf6','#c1d5c9','#8ba89b'],mint=['#589985','#266c5e','#b9ead1','#0d5f51','#11483f'];
function box(x,y,w,d,z,h,p){
 const top=z+h;
 poly([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,top],[x,y+d,top]],p[0],p[3]);
 poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,top],[x+w,y,top]],p[1],p[3]);
 sq(x,y,w,d,top,p[2],p[3]);
}
function building(x,y,w,d,f,main=false){
 const p=main?mint:snow,h=f*12;
 poly([[x,y],[x+w,y],[x+w,y+d],[x+w-h*.23,y+d+.48*h],[x-.23*h,y+d+.48*h],[x-.23*h,y+.48*h]],'#486e5c25');
 box(x,y,w,d,0,h,p);
 for(let i=0;i<f;i++){
  const z=3+i*12,q=main&&i===f-2?'#ffda88':p[4];
  for(let j=x+5;j<x+w-6;j+=12)poly([[j,y+d,z],[j+6,y+d,z],[j+6,y+d,z+6],[j,y+d,z+6]],q);
  for(let j=y+5;j<y+d-5;j+=11)poly([[x+w,j,z],[x+w,j+5,z],[x+w,j+5,z+6],[x+w,j,z+6]],q);
  if(main&&i>0)box(x-1,y-1,w+2,d+2,z-3,1.3,i===f-2?['#ecaa46','#eca243','#ffcc7b','#f2a646']:mint)
 }
 sq(x+3,y+3,w-6,d-6,h,main?'#e1f3de':'#e2ebe2',p[3]);
 if(main){
  const wall=(a,b,c,e)=>box(x+a,y+b,c,e,h,10,mint);
  wall(0,0,w,2);wall(0,2,2,d-2);wall(31,2,2,15);wall(31,24,2,24);wall(0,21,21,2);wall(55,0,2,19);wall(55,26,2,21);wall(61,23,19,2);
  box(x+6,y+5,16,11,h,3,snow);box(x+8,y+28,12,16,h,3,snow);
  box(x+59,y+4,18,8,h,3,snow);box(x+62,y+32,11,8,h,3,snow)
 }else if(w>26&&d>21){box(x+6,y+5,11,9,h,3,snow);sq(x+w-15,y+d-10,8,4,h,'#cad9cf')}
}
function tree(x,y,t){
 const [a,b]=project(x,y);ctx.fillStyle='#386d552d';ctx.beginPath();ctx.ellipse(a-4,b+1,t*1.35,t*.52,-.1,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#78a78c';ctx.fillRect(a-1,b-12,2,12);
 const g=ctx.createRadialGradient(a-3,b-t*1.8,1,a,b-t,t*1.5);g.addColorStop(0,'#a8cd91');g.addColorStop(1,'#579575');
 ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(a,b-t*1.4,t,t*1.25,0,0,Math.PI*2);ctx.fill()
}
function render(){
 let width=canvas.clientWidth,height=canvas.clientHeight,r=Math.min(devicePixelRatio,2);
 canvas.width=width*r;canvas.height=height*r;ctx.scale(r,r);ctx.translate(width*(width>460?.59:.5),height*.62);
 const scale=Math.min(width/510,height/311);ctx.scale(scale,scale);
 const list=[];const add=(x,y,fn)=>list.push({z:.412*x+.5*y,fn});
 for(let a=-4;a<=4;a++)for(let b=-3;b<=3;b++){
  const x=a*126-42,y=b*111-38;
  sq(x-10,y-9,114,97,0,'#f8faf2','#c0d3c7');
  if((a===-1&&b===0)||(a===1&&b===-1)){
   sq(x-6,y-5,106,88,0,'#bddaac','#b2d1ab');
   for(let j=0;j<20;j++){const c=x+j*41%90,d=y+j*19%72;add(c,d,()=>tree(c,d,5+j%5))}continue
  }
  if(a===0&&b===0){
   add(41,10,()=>building(x,y+3,81,48,7,true));
   sq(x,y+60,85,13,0,'#c7dfb0');
   for(let i=0;i<6;i++)add(x+i*15,y+69,()=>tree(x+i*15,y+69,6));continue
  }
  const f=(Math.abs(a*3+b*7)%4)+2;
  for(let [i,j,w,d,h] of [[0,0,78,19,f+1],[0,20,20,50,f],[58,20,20,31,f+1],[28,54,51,17,f]]){
   const a=x+i,b=y+j;add(a+w,b+d,()=>building(a,b,w,d,h))
  }
  for(let i=0;i<4;i++){const c=x+91,d=y+6+20*i;add(c,d,()=>tree(c,d,5.5))}
 }
 list.sort((a,b)=>a.z-b.z).forEach(n=>n.fn());
 ctx.save();ctx.translate(...project(-2,-6,133));ctx.fillStyle='#0c5449';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,10);ctx.bezierCurveTo(-3,6,-13,-4,-13,-11);ctx.arc(0,-11,13,Math.PI,0);ctx.bezierCurveTo(13,-4,3,6,0,10);ctx.fill();ctx.stroke();ctx.fillStyle='#ffcf79';ctx.beginPath();ctx.arc(0,-11,5,0,Math.PI*2);ctx.fill();ctx.restore()
}
render();new ResizeObserver(render).observe(canvas);
fetch('/api/acceso',{cache:'no-store'}).then(r=>r.json()).then(data=>{
 if(!data.active)return;
 const b=document.getElementById('login');b.textContent='Cerrar sesión';b.href='#';
 b.onclick=async e=>{e.preventDefault();const r=await fetch('/api/acceso',{method:'POST',headers:{'X-Vitoria':'radar','Content-Type':'application/json'},body:JSON.stringify({exit:true})});if(r.ok)location.replace('/')};
 document.getElementById('status').textContent='Sesión privada activa · Selecciona una herramienta.'
}).catch(()=>{});
})();

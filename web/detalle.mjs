import {palettes,parts} from './muebles.mjs';
export function decorate(f,emit,H){
 const {w,d,x,z,a,type}=f;
 let [wood,color,honey,linen,accent]=palettes[f.style]||palettes.natural;
 wood=f.style==='natural'?'#dca976':f.style==='arcilla'?'#ac7556':'#bb9268';
 if(f.color)color=f.color;
 const white='#fffcf6',ink='#303536',brass='#cf9d5a',stone='#efe9dd',c=Math.cos(a),s=Math.sin(a);
 let proxy=type==='coffee'||type==='plant';
 function add(u,v,y,W,D,h,col,mat=0,r=0,gloss=.1,tilt=0,roll=0,shape='',yaw=0){
  emit(x+c*u-s*v,z+c*v+s*u,W,D,y,h,col,a+yaw,mat,r,gloss,tilt,roll,shape,proxy)
 }
 const drum=(u,v,y,w,h,t)=>add(u,v,y,w,w,h,t,0,0,.53,0,0,'round');
 function vase(u,v,y,r){
  add(u,v,y,r*.54,r*.54,r*.63,'#ca825c',5,0,.25,0,0,'pot');
  drum(u,v,y+r*.625,r*.49,.01,'#392c21');
  for(let i=0;i<17;i++){
   const t=i*2.39,m=r*(.14+.15*Math.sin(i*.15)),h=r*(.46+i*.037);
   const p=m*Math.cos(t),q=m*Math.sin(t);
   add(u+p*.42,v+q*.42,y+r*.61,.011,.011,h,'#4e6743',0,0,.08,q/h,-p/h);
   add(u+p,v+q,y+r*.47+h,r*.31,r*.12,r*.49,['#45623c','#759254','#425936','#94a962'][i%4],0,0,.23,.7+i%4*.21,.19,'leaf',Math.PI*.5-t)
  }
 }
 if(type==='plant')return vase(0,0,0,Math.min(w,d));
 if(type==='rug')return add(0,0,.002,w,d,.009,color,8);
 if(type==='kitchen'||type==='basin'){
  const sink=type==='basin',n=Math.max(1,Math.round(w/.58));
  const size=w/n,b=d/2;
  add(0,0,.018,w-.08,d-.08,.12,ink);add(0,-.013,.115,w,d-.048,.734,'#846848',1);
  if(type==='kitchen'&&w>2){
   const at=(n-1.5)*size-w/2;
   add(at,b+.009,.135,size-.011,.035,.689,'#292929',0,.01,.58);
   add(at,b+.031,.201,size-.089,.011,.416,'#384041',0,0,.8);
   add(at,b+.041,.657,size-.075,.047,.021,'#a6a6a2',0,.006,.78);
   for(const j of [-1,1])add(at+.175*j,b+.04,.745,.045,.032,.045,ink,0,.016,.68);
  }
  add(0,0,.85,w+.024,d+.033,.055,white,5,.008,.68);
  for(let i=0;i<n;i++){
   const t=(i+.5)*size-w/2;
   for(let j=0;j<(i===n-1&&!sink?3:1);j++){
    const h=i===n-1&&!sink?.243:.729;
    add(t,b-.018,.12+j*h,size-.008,.04,h-.009,i===n-1&&!sink?wood:'#e7dcc9',i===n-1?1:0,.005);
    add(t,b+.009,.05+(j+1)*h,.18,.024,.013,ink)
   }
  }
  const u=sink?0:-w*.237,W=Math.min(w*.42,.55);
  add(u,0,.905,W+.032,d*.64,.012,'#b3babb',0,.006,.74);
  add(u,0,.918,W,d*.57,.006,'#758585',0,.003,.6);
  drum(u,0,.924,.061,.003,ink);
  drum(u,-b*.73,.905,.036,.26,ink);
  add(u,-b*.49,1.14,.033,b*.55,.034,ink,0,.012);drum(u,-b*.23,1.096,.034,.064,ink);
  if(sink){
   add(0,-b+.045,1.22,w*.91,.04,.79,brass,0,.019);
   add(0,-b+.07,1.24,w*.88,.018,.75,'#bdcfcd',0,0,.87);return
  }
  const hob=Math.min(w*.44,.6);
  add(w*.245,.02,.909,hob,d*.75,.017,'#191e21',0,.007,.77);
  for(let i of [-1,1])for(let j of [-1,1]){
   const X=w*.245+i*hob*.245,Z=.02+j*d*.17;
   drum(X,Z,.926,.174,.003,'#8e928e');drum(X,Z,.929,.164,.002,'#22272a')
  }
  if(H>2.14){
   add(0,-b+.025,.906,w,.04,.624,stone,4);
   for(let i=0;i<n;i++){
    const t=(i+.5)*size-w/2;
    add(t,-b+.167,1.53,size-.009,.324,Math.min(.72,H-1.6),wood,1,.005,.14);
    add(t,-b+.235,1.511,size-.018,.073,.018,'#ffecbd',0,0,2)
   }
   add(0,-b+.347,1.53,w,.023,.02,'#573d2c',1)
  }
  if(w>1.5){
   add(.01,-b+.073,.911,.224,.036,.32,'#b98557',1,.018,.16,-.19);
   drum(-.12,-.05,.906,.098,.159,'#6a8278');drum(.025,-.03,.906,.095,.102,'#c7ab7b')
  }
  return
 }
 if(type==='sofa'){
  const n=w>1.55?3:1;
  for(let i of [-1,1])for(let j of [-1,1])drum(i*(w/2-.117),j*(d/2-.12),.007,.056,.17,wood);
  add(0,0,.145,w,d,.21,color,3,.064);
  add(0,-d*.412,.31,w-.07,d*.16,.47,color,3,.076);
  for(let i=0;i<n;i++){
   const X=(i-(n-1)*.5)*(w-.26)/n,W=(w-.28)/n;
   add(X,d*.096,.33,W-.008,d*.8,.171,color,3,.058);
   add(X,-d*.247,.487,W-.008,d*.24,.398,color,3,.083,.15)
  }
  for(const i of [-1,1]){
   add(i*(w*.5-.073),.008,.245,.146,d-.025,.39,color,3,.061);
   add(i*(w*.5-.34),-.03,.495,.39,.18,.366,i<0?honey:white,3,.088,.36,i*.21)
  }
  return
 }
 if(type==='bed'){
  add(0,0,.048,w-.16,d-.13,.14,'#5e4232',1);
  add(0,0,.141,w,d,.19,wood,1,.048);
  add(0,0,.328,w-.02,d-.05,.214,linen,3,.073);
  const panels=w>1.25?6:4;
  for(let i=0;i<panels;i++)add((i+.5)*w/panels-w/2,-d*.47,.255,w/panels-.004,.12,.87,color,3,.037);
  add(0,d*.139,.478,w+.03,d*.742,.161,'#fbf8ef',3,.078);
  add(0,-d*.184,.62,w+.021,.213,.053,linen,3,.025);
  for(const i of w>1.28?[-1,1]:[0]){
   add(w*i*.235,-d*.335,.542,w>1.28?w*.43:.713,.428,.21,white,3,.105,.23,i*.05);
   add(w*i*.147,-d*.235,.638,.388,.162,.254,i===-1?accent:honey,3,.079,.48,-i*.1)
  }
  return
 }
 if(type==='dining'||type==='coffee'){
  const coffee=type==='coffee',W=w-.078,D=coffee?d:d*.47,y=coffee?.385:.73;
  if(coffee){
   const oak='#885b35';
   for(const i of [-1,1]){
    for(const j of [-1,1])add(i*W*.47,j*D*.45,.006,.048,.045,y,oak,1);
    add(i*W*.47,0,.005,.052,D,.049,oak,1)
   }
   add(0,0,y,W,D,.048,'#74543d',1,.012,.31);
   if(w>.82){
    const u=-.21*w;
    add(u,-.028,.429,.149,.149,.162,'#c7ab8e',5,0,.39,0,0,'pot');
    drum(u,-.028,.591,.093,.066,'#dbbb9d');
    proxy=false;
    // Dos libros y una ramita. Las hojas se recortan por encima de la boca del jarrón.
    for(const i of [0,1]){
     const px=w*.169+.009*i,z=.04-.028*i,py=.428+i*.035;
     const cover=i?'#3e5b54':'#a5693a',a=i?.153:-.027;
     for(const j of [0,.03])add(px,z,py+j,.232-i*.031,.298-i*.042,.005,cover,0,0,.21,0,0,'',a);
     add(px,z,py+.005,.227-i*.031,.291-i*.042,.025,'#e1d4b8',0,0,.12,0,0,'',a)
    }
    for(const side of [-1,1]){
     const h=side<0?.195:.245,lean=side*.37;
     add(u+lean*h*.51,-.028,.624,.004,.004,h,'#536044',0,0,.1,0,-lean);
     for(let i=0;i<6;i++){
      const r=h*(.28+i*.132),dir=i%2?1:-1;
      add(u+lean*r+dir*.016,-.026,.627+r,.051,.018,.062,i%3?'#5c7757':'#859875',0,0,.12,dir*.4,-dir*.65,'leaf',i*.43)
     }
    }
   }
   return
  }
  for(const i of [-1,1])for(const j of [-1,1])drum(i*W*.399,j*D*.36,.006,.059,y,wood);
  add(0,0,y,W,D,.063,wood,1,.029,.31);
  vase(0,0,y+.064,.196);
  for(const i of [-1,1])for(const j of w>1.7?[-1,1]:[0]){
   proxy=true;
   const cover='#513c32';
   const u=j*w*.24,q=i*(d/2-.215);
   for(const a of [-1,1])for(const b of [-1,1])drum(u+.158*a,q+.15*b,.01,.032,.428,wood);
   add(u,q,.415,.406,.39,.079,cover,3,.038);
   for(const a of [-1,1])add(u+a*.155,q+i*.165,.458,.032,.043,.363,wood,1,.014,.1,.079*i);
   add(u,q+i*.18,.482,.407,.082,.452,cover,3,.032,.1,.079*i);
   proxy=false;
   const y=.795,z=i*D*.263;
   add(u,z,y,.398,.304,.004,'#bc9774',3,0,.55);
   drum(u,z,y+.005,.221,.012,white);drum(u,z,y+.017,.179,.005,stone);
   for(const k of [-1,1]){
    const x=u+k*.151;
    add(x,z,y+.005,.012,.178,.006,'#aea8a0',0,0,.84);
    if(k*i<0)for(let l=-1;l<=1;l++)add(x+l*.006,z-i*.081,y+.011,.003,.041,.002,'#adaca4',0,0,.8);
    else add(x-.004,z-i*.056,y+.011,.018,.078,.003,'#c1bdb5',0,0,.84)
   }
   drum(u+.134,z-i*.133,y+.005,.067,.077,'#748e87');
   drum(u+.134,z-i*.133,y+.082,.054,.001,'#463528')
  }
  if(H>2.24){
   drum(0,0,H-.063,.13,.06,ink);drum(0,0,1.764,.014,H-1.79,ink);
   add(0,0,1.626,.447,.446,.238,brass,0,0,1.25,0,0,'sphere');
   add(0,0,1.632,.26,.26,.048,'#fff6d8',0,0,2,0,0,'round')
  }
  return
 }
 // Pantalla de lino, gres esmaltado y casquillo de latón.
 function lamp(y,r){
  drum(0,0,y,.142,.017,'#634931');
  add(0,0,y+.016,.174,.174,.204,'#668178',5,0,.53,0,0,'sphere');
  drum(0,0,y+.197,.063,.029,brass);
  drum(0,0,y+.221,.022,.097,'#a87840');
  add(0,0,y+.26,r,r,r*.655,'#f7e6c6',3,0,2.4,0,0,'shade');
  for(const [dy,w] of [[.26,r+.003],[.256+r*.655,r*.734]])drum(0,0,y+dy,w,.006,'#b59266');
  drum(0,0,y+.257+r*.655,r*.722,.006,'#fbeac8');
  drum(0,0,y+.26+r*.655,.027,.014,brass)
 }
 if(type==='reading'){
  add(0,0,.008,.342,.342,.036,wood,1,0,.25,0,0,'round');
  add(0,0,.043,.19,.19,.395,'#a06d44',1,0,.19,0,0,'pot');
  for(let i=0;i<24;i++){
   const k=i*Math.PI/12;
   drum(Math.cos(k)*.088,Math.sin(k)*.088,.053,.013,.377,'#935e39')
  }
  drum(0,0,.432,.42,.019,brass);
  add(0,0,.449,.51,.51,.041,wood,1,0,.32,0,0,'round');
  add(0,0,.488,.495,.495,.013,stone,5,0,.44,0,0,'round');
  lamp(.502,.352);return
 }
 if(type==='night'||type==='side'){
  add(0,0,.05,w,d,.456,wood,1,.021);
  for(const j of [.066,.283]){add(0,d*.485,j,w-.019,.027,.207,linen);drum(0,d*.52,j+.07,.04,.044,brass)}
  lamp(.507,.305);
  return
 }
 if(type==='media'){
  add(0,0,.071,w,d,.39,wood,1,.02);add(0,0,.459,.418,.15,.058,ink);
  add(0,0,.517,w*.9,.062,w*.5,ink,0,.023,.8);return
 }
 if(type==='wash'||type==='fridge'){
  const h=type==='wash'?.848:Math.min(1.924,H-.08);
  add(0,0,.016,w,d,h,'#c7cfcd',0,.023,.7);add(0,d*.5,.02,w,.023,h*.65,white);return
 }
 if(type==='wc'){
  add(0,-.053,0,w*.71,d*.675,.372,white,0,.124,.5);
  add(0,-.256,.309,w,.173,.475,white,0,.038,.49);
  add(0,.055,.326,w,d*.75,.145,white,0,0,.3,0,0,'sphere');return
 }
 if(type==='shower'){
  add(0,0,.01,w,d,.067,white,0,.013);
  add(0,-d*.5+.024,.078,w,.044,Math.min(2.07,H-.17),'#cec7bb',4);
  drum(0,-d*.5+.074,.166,.024,Math.min(H-.27,1.813),ink);
  drum(0,-d*.5+.068,.96,.092,.057,ink);
  add(0,-d*.34,Math.min(H-.121,1.938),.022,d*.312,.029,ink);
  drum(0,-d*.21,Math.min(H-.158,1.904),.236,.034,ink);return
 }
 parts({...f,style:f.style||'natural'},(X,Z,W,D,Y,h,col,ang)=>emit(X,Z,W,D,Y,h,col,ang,col===palettes[f.style||'natural'][0]?1:0,Math.min(.018,h*.26)))
}

// Patrón propio. Secciones en mm, en la postura de enlace. Cada anillo admite
// pliegues y mezcla de dos articulaciones. Toda la ropa comparte una malla.
export function tailor(T){
 const positions=[],uv=[],indices=[],light=[],colors=[],joints=[],weights=[],bones=[],c=new T.Color();
 function bone(parent,x,y,z=0){
  const b=new T.Bone();b.position.set(x,y,z);b.slot=bones.length;bones.push(b);parent?.add(b);return b
 }
 const root=bone(null,0,.917),chest=bone(root,0,.112),head=bone(chest,0,.456);
 const stubble=new T.Color('#503a2e');
 const denim='#303f51',welt='#39485a',thread='#956f52',skin='#c68663',hand='#d0916a';
 const linen='#567784',cuff='#aabec3',edge='#344f5c',hair='#523628',leather='#eee9dd';
 function cut(b,color,rows,n=12,x=0,z=0,style,other){
  const base=positions.length/3;
  for(let j=0;j<rows.length;j++){
   const [height,w,d,front=0,shift=0,mix=0,k=1]=rows[j];
   for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,s=Math.sin(a),l=Math.cos(a);
    const v={x:x+shift+s*w,y:height,z:z+front+l*d,k};
    style?.(v,s,l,a,j);
    if(b===head){
     // Sienes estrechas, nuca redondeada y flequillo inclinado.
     const t=Math.max(0,Math.min(1,(v.y-1580)/164));
     if(color===hair&&v.y>1619){
      v.y-=13*t+14*t*Math.abs(s)+4*t*s;
      v.x*=1-.055*t
     }
     v.y-=21;v.x*=1.057
    }
    positions.push(v.x*.001,v.y*.001,v.z*.001);
    const cloth=color===linen||color===cuff||color===denim;
    // Atlas de tejido y cabello con coordenadas ligadas a la piel.
    if(color===hair)uv.push(.5+.21*s+.047*Math.sin(2*a+.017*v.y),.754+(v.y-1532)*.00099);
    else if(cloth)uv.push((v.x+.37*v.z)/404,.02+v.y*.000451);
    else uv.push(.5,.71);
    c.set(color).multiplyScalar(v.k);
    if(b===head&&color===skin&&n>=24){
     // Degradado de barba y sombra bajo la ceja según la forma de la cara.
     const beard=Math.min(1,Math.max(0,(1534+40*Math.abs(s)**2-height)/26));
     const orbit=Math.exp(-((height-1605)**2/115+(Math.abs(v.x)-32)**2/370));
     c.lerp(stubble,.89*beard).multiplyScalar(1-.38*orbit)
    }
    colors.push(c.r,c.g,c.b);
    joints.push(b.slot,other?.slot||0,0,0);weights.push(1-mix,mix,0,0);
    if(j){
     const u=base+(j-1)*n+i,r=base+(j-1)*n+(i+1)%n;
     indices.push(u,r,u+n,r,r+n,u+n)
    }
   }
  }
  const top=base+n*(rows.length-1);
  // Segundo índice sobre la misma piel. Conserva todas las articulaciones.
  const step=n>=64?8:n>=24?4:n>=12?3:n>=8?2:1;
  // Los botones y los dedos individuales se funden a distancia de paseo.
  const tiny=rows.length<=3&&rows[1][1]<=11;
  const skip=tiny&&b!==head||n===7||n===6;
  const rings=rows.map((row,j)=>j).filter(j=>!j||j===rows.length-1||n<12||j%2===1||rows[j][6]!==undefined);
  // El casquete de piel queda bajo la coronilla. En el índice de paseo,
  // su última sección podría atravesar el pelo al simplificar los mechones.
  if(b===head&&color===skin&&n===32)while(rows[rings.at(-1)][0]>1660)rings.pop();
  const cap=base+n*rings.at(-1);
  if(!skip)for(let i=0;i<n;i+=step){
   const next=i+step<n?i+step:0;
   for(let h=1;h<rings.length;h++){
    const j=rings[h-1],gap=(rings[h]-j)*n;
    const a=base+j*n+i,r=base+j*n+next;
    light.push(a,r,a+gap,r,r+gap,a+gap)
   }
   if(i&&next)light.push(base,base+next,base+i,cap,cap+i,cap+next)
  }
  for(let j=1;j<n-1;j++)indices.push(base,base+j+1,base+j,top,top+j,top+j+1)
 }
 function detail(b,color,x,y,z,w,h,d){
  cut(b,color,[[y-h,w*.43,d*.43],[y,w,d],[y+h,w*.45,d*.45]],8,x,z)
 }
 const ripple=(v,s,l,a)=>{
  const crease=Math.sin(8*a+.025*v.y)*Math.exp(-((v.y-1075)**2)/10500);
  const wave=Math.sin(7*a+.007*v.y)+.65*Math.sin(13*a+.013*v.y)+crease;
  v.y+=crease*10+4*Math.sin(3*a)*Math.exp(-((v.y-1230)**2)/18000);
  if(l<-.6&&v.y<1339)v.k*=1-.14*Math.exp(-((v.x-9)**2)/75)-.08*Math.exp(-((v.x+9)**2)/75);
  const k=1+wave*.018;
  v.x*=k;v.z*=k;v.k*=(1+.087*wave)*(.96+.04*Math.cos(a*2))
 };
 cut(root,denim,[[849,117,91,-8],[882,155,105,-9],[915,161,111,-9],[975,161,104],[1032,151,98]],24);
 cut(root,'#513728',[[984,161,107],[1016,158,105]],24);
 cut(chest,linen,[[998,166,118,0,0,.45,.65],[1005,171,122,0,0,.4],[1012,170,121,0,0,.37],
  [1022,166,119,1,0,.3,.85],[1036,172,123,3,0,.21],[1056,159,115,6,0,.12,.87],
  [1074,164,119,6],[1104,155,110,7],[1152,158,111,5],[1220,170,119,1],
  [1290,184,127,0],[1339,195,119,-6],[1342,195,119,-6,0,0,.43],
  [1345,196,120,-6,0,0,1.14],[1349,196,120,-6],[1388,205,105,-7],[1410,192,98,-6],
  [1435,136,82,-3],[1458,72,65]],32,0,0,ripple,root);
 // Canesú, tapeta, costuras y cuello de una camisa de trabajo.
 cut(chest,linen,[[1179,10,3,-108],[1263,15,7,-126],[1337,16,6,-125]],12);
 for(const side of [-1,1]){
  const X=side*98;
  cut(chest,linen,[[1211,16,3,106],[1230,46,5,106],[1311,48,5,105]],16,X,0,
   (v,s)=>{v.z-=s*side*20});
  detail(chest,'#75503a',X,1294,113,5,5,3);
  detail(chest,thread,side*132,1016,-73,9,10,3)
 }
 cut(chest,edge,[[1024,14,4,123],[1080,14,4,125],[1150,14,4,116],[1290,14,5,129],[1382,14,6,106],[1446,14,5,75]],8);
 for(const [y,z] of [[1090,128],[1160,121],[1230,126],[1300,131],[1370,114]])detail(chest,'#e1d7c3',1,y,z,5,5,3);
 cut(chest,skin,[[1424,66,59],[1466,57,59,5],[1503,53,56,10],[1560,60,55,17]],20,0,0,null,head);
 cut(chest,edge,[[1439,88,84],[1450,85,79],[1484,72,72]],24,0,0,(v,s,l)=>{v.y-=Math.max(0,l)*38});
 cut(chest,linen,[[1430,101,93],[1433,103,94],[1440,101,91],[1481,77,76]],24,0,0,(v,s,l)=>{v.y-=Math.max(0,l)*38});
 // Mentón, arco de la mandíbula, pómulos y frente.
 cut(head,skin,[[1501,23,21,80],[1509,40,47,59],[1526,58,68,41],[1538,64,76,34],[1558,70,83,27],
  [1584,77,91,23],[1602,76,92,18],[1615,77,95,20],[1632,75,97,16],[1660,75,98,12],
  [1702,62,81,8],[1723,30,44]],32,0,0,(v,s,l,a,j)=>{
   if(j<5)v.y+=22*(1-l);
   if(j===5)v.z+=4*Math.sin(2*a)**2*Math.max(l,0);
   v.k*=(.87+.13*l)*(j===4?.94:1)
  });
 cut(head,'#c5845e',[[1569,13,9,112],[1576,12,16,115],[1582,11,16,115],[1611,7,9,110]],10);
 detail(head,'#995b4e',0,1546,111,19,3,3);
 detail(head,'#bb755d',0,1542,111,16,2,3);
 detail(head,'#654638',0,1554,109,24,5,4);
 // La nuca se acorta progresivamente hacia las sienes.
 const roots=(s,l)=>1552+51*(1+l)+8*s*s+3*Math.sin(9*s)+3*Math.cos(21*s)-8*s*l;
 const locks=(v,s,l,a,j)=>{
  const t=[0,.07,.29,.58,.77,.914,.984,1][j];
  v.y=roots(s,l)*(1-t)+(1753-8*s)*t;
  const r=1+Math.sin(29*a+5*t)*.012+Math.cos(13*a+7*t)*.014;
  const curl=Math.sin(a*7+t*4)+.6*Math.cos(a*11+t*5);
  v.x=v.x*r*(.987+.067*t)-8*t*t+2*curl;v.z=v.z*r+t*curl*4;v.y+=t*curl*3.1;
  if(j<3)v.k*=1.33-.124*j;
  v.k*=(.73+.22*curl);
  v.k*=(.73+.43*t)*(.95+.22*Math.sin(29*a+5*t)+.18*Math.cos(13*a+7*t))
 };
 cut(head,hair,[[0,75,97,15],[0,78,100,14],[0,83,104,10],[0,85,106,9],[0,80,103,13],[0,69,87,16],[0,42,55,17],[0,12,21,18]],96,0,0,locks);
 // Mechones peinados hacia un lado, nacidos sobre la curva de la coronilla.
 for(let i=0;i<33;i++){
  const a=i*2.39996,l=Math.cos(a),r=Math.sin(a);
  const rows=[.38,.55,.72,.86,.956].map((t,j)=>{
   const s=[.6,1,.96,.78,.08][j],spread=[.925,1,1,.84,.475][j];
   const phi=a+.48*t+.014*Math.sin(31*i);
   return [roots(r,l)*(1-t)+(1758-8*r)*t+(j>2?2*Math.sin(i):0),9*s,9*s,
    12+Math.cos(phi)*100*spread,Math.sin(phi)*79*spread-9*t*t,0,.81+.32*Math.sin(i*19)]
  });
  cut(head,hair,rows,6)
 }
 const limbs=[];
 for(const side of [-1,1]){
  const X=side*91,A=side*207;
  const hip=bone(root,.091*side,0),knee=bone(hip,0,-.415),ankle=bone(knee,0,-.415);
  ankle.name=side<0?'pieA':'pieB';
  const arm=bone(chest,side*.194,.345),elbow=bone(arm,side*.03,-.294),wrist=bone(elbow,side*.027,-.267);
  limbs.push({hip,knee,ankle,arm,elbow,wrist});
  detail(head,skin,side*76,1580,16,13,32,18);
  detail(head,'#985f48',side*82,1581,18,8,21,11);
  detail(head,'#764735',side*8,1571,124,4,2,4);
  detail(head,'#ebc8aa',side*31,1601,103,14,4,5);
  detail(head,'#382b25',side*30,1601,108,5,5,2);
  detail(head,'#eee0d5',side*30-1.6,1603,110,1.3,1.4,1);
  // Párpado y ceja se arquean sobre el pómulo.
  for(const [color,y,z,w] of [[hair,1616,106,20],['#724034',1605,104,14]]){
   const h=w===20?3.5:1.4;
   cut(head,color,[[y-h,w*.87,3],[y,w,4],[y+h,w*.81,3]],12,side*32,z,
    (v,s)=>{v.z-=s*side*w*.49;v.y+=2-s*s*4})
  }
  cut(head,hair,[[1562,4,5,46],[1593,8,16,39],[1622,9,23,37]],10,side*70);

  cut(hip,denim,[[113,56,58,0,side*6,1],[138,60,60,-4,side*5,1],
   [160,56,59,0,side*5,1,.75],[179,60,62,0,side*5,1],[211,53,59,-3,side*5,1],
   [310,57,71,-12,side*4,1],[389,58,65,-4,side*2,1],[427,60,66,0,0,.95,.8],
   [453,63,69,4,0,.69],[477,64,70,4,0,.35],[516,64,74,0,0,.04],
   [581,69,76],[706,78,91],[800,84,102,-2,-side*5],[873,87,109,-6,-side*11],[940,74,97,-4,-side*16]],
   18,X,0,(v,s,l,a,j)=>{v.k*=.94+.08*Math.sin(6*a+j*.6);if(j===2||j===7)v.y+=s*11},knee);
  cut(knee,welt,[[111,57,59],[117,59,61],[136,59,61]],16,X+side*6);
  cut(root,welt,[[856,6,4,-117],[877,49,9,-108],[958,52,10,-105]],10,X-side*23,0,(v,s,l)=>{v.z+=side*s*16});
  detail(root,thread,X-side*23,949,-116,45,1.5,2);
  cut(ankle,'#434346',[[62,44,55],[131,43,48]],12,X);
  const shoe=(v,s,l)=>{v.x+=l*side*6;v.y+=Math.max(0,l-.58)*19};
  cut(ankle,'#ad9d85',[[.5,46,109,52],[4,50,123,55],[12,53,131,57]],18,X,0,
   (v,s,l,a,j)=>{if(j)shoe(v,s,l)});
  cut(ankle,leather,[[10,54,132,57],[32,54,132,57],[37,52,130,57,0,0,.7],[42,52,131,57],
   [60,51,124,53],[70,48,105,38],[91,47,78,12],[110,48,61,-4]],18,X,0,shoe);
  detail(ankle,'#906449',X,83,-61,32,23,7);
  for(let j=0;j<4;j++)detail(ankle,'#faf6e9',X,74+j*7,128-j*16,31,3,6);
  cut(arm,linen,[[1002,49,48,1,side*35,1],[1043,53,55,2,side*35,1],[1079,54,55,0,side*32,.56],
   [1103,55,60,1,side*31,.2,.77],[1120,57,62,0,side*29,.08],[1160,56,63,1,side*26],
   [1256,60,68,1,side*17],[1338,62,73,0,0],[1371,63,69,0,-side*9],[1398,49,53,0,-side*21],[1413,25,31,0,-side*30]],
   16,A,0,(v,s,l,a,j)=>{v.k*=.96+.065*Math.sin(5*a+.6*j);if(j===3)v.y+=l*10},elbow);
  cut(elbow,cuff,[[988,46,49],[992,51,54],[1016,52,55],[1022,49,52,0,0,0,.74],[1029,54,57],[1049,54,57]],16,side*242);
  cut(elbow,skin,[[805,25,32,0,side*9],[845,29,34,0,side*8],[944,40,44,0,side*2],[1004,44,46]],14,side*242);
  if(side===1){
   cut(elbow,'#382a23',[[828,30,36],[851,30,36]],16,249);
   detail(elbow,'#d3ad79',278,840,1,6,19,19);
   detail(elbow,'#142d31',282,840,1,5,16,16)
  }
  cut(wrist,hand,[[705,16,30],[726,21,39],[754,24,44],[789,24,38],[821,24,31]],12,side*251);
  for(let j=0;j<4;j++){
   const end=[668,653,650,661][j];
   cut(wrist,hand,[[end+6,5,6,9,-side*34],[end+10,8,9,6,-side*24],[end+22,9,10,3,-side*14],[707,10,10,0,-side*3],[743,11,11]],7,side*251,j*20-30)
  }
  detail(wrist,hand,side*236,745,40,15,39,17)
 }
 const geometry=new T.BufferGeometry();
 for(const [key,array,size] of [['position',positions,3],['color',colors,3],['skinWeight',weights,4]])geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 // Trama de algodón y cuadros finos. La textura se filtra al alejar la cámara.
 const data=new Uint8Array(128*128*4);
 for(let i=0;i<16384;i++){
  const x=i%128,y=i>>7;
  const cotton=238-13*((x+y)%3)-12*Math.sin(87*i)-9*Math.sin(x*92+y*.71);
  const strand=186+42*Math.sin(2*x+Math.sin(y*.19+x*.12)*3)+27*Math.cos(5*x+y*.66);
  const a=Math.min(255,Math.round(y>=96?strand:y>88?255:cotton));
  if(y>=59&&y<=88){
   const check=((x>>4)+(y>>3))%2,warp=x%16<2||y%8===0;
   const shade=(warp?.79:1)*(check?.925:1);
   const accent=x%32===6?16:0;
   data.set([Math.min(255,a*shade+accent),a*shade,a*shade,255],i*4)
  }else data.set([a,a,a,255],i*4)
 }
 const fabric=new T.DataTexture(data,128,128);
 fabric.wrapS=fabric.wrapT=T.RepeatWrapping;
 fabric.generateMipmaps=true;fabric.minFilter=T.LinearMipmapLinearFilter;fabric.magFilter=T.LinearFilter;
 fabric.needsUpdate=true;
 const material=new T.MeshStandardMaterial({map:fabric,vertexColors:true,roughness:.84});
 const simple=new T.BufferGeometry();
 for(const [k,a] of Object.entries(geometry.attributes))simple.setAttribute(k,a);
 simple.setIndex(light);
 const mesh=new T.SkinnedMesh(geometry,material);
 mesh.frustumCulled=false;mesh.renderOrder=-2;mesh.add(root);mesh.bind(new T.Skeleton(bones));
 // Dos influencias por vértice. La paleta de matrices cabe en las constantes
 // del sombreador. Se evita muestrear una textura de huesos durante el paseo.
 mesh.skeleton.computeBoneTexture();
 const quick=new T.ShaderMaterial({
  vertexColors:true,
  uniforms:{joints:{value:mesh.skeleton.boneMatrices.subarray(0,bones.length*16)},pattern:{value:fabric},light:{value:new T.Color()}},
  vertexShader:`
   uniform mat4 joints[${bones.length}];
   uniform vec3 light;
   varying vec3 vPaint;
   varying vec2 vUV;
   void main(){
    mat4 skin=joints[int(skinIndex.x)]*skinWeight.x+joints[int(skinIndex.y)]*skinWeight.y;
    vec3 n=normalize(mat3(skin)*normal);
    vec3 key=vec3(-.46,.82,.345);
    vec3 fill=vec3(.39,.425,.475)+vec3(.185,.15,.117)*(1.-n.y);
    vec3 paint=light*color*(fill+.35*n.y+.53*max(0.,dot(n,key)));
    vec3 eye=normalize(cameraPosition-(skin*vec4(position,1.)).xyz);
    float rim=1.-abs(dot(eye,n));
    paint+=.045*light*rim*rim*max(.0,n.y+.21);
    vPaint=sqrt(max(paint,vec3(.0)));vUV=uv;
    gl_Position=projectionMatrix*viewMatrix*skin*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D pattern;
   varying vec3 vPaint;
   varying vec2 vUV;
   void main(){gl_FragColor=vec4(vPaint*sqrt(texture2D(pattern,vUV).rgb),1.);}`
 });
 const ankleFrame=new T.Quaternion(),footFrame=new T.Euler();
 function animate(eye,p,fast,state){
  mesh.geometry=fast?simple:geometry;
  mesh.material=fast?quick:material;
  if(fast){
   quick.uniforms.light.value.set([0xfffaf3,0xffc494,0x829dd8][state.time]);
   if(state.rooms[state.room]?.light)quick.uniforms.light.value.addScalar(.31)
  }
  mesh.position.set(eye.x,0,eye.z);mesh.rotation.y=p.heading;
  root.position.set(p.sway,p.rise,0);
  root.rotation.y=p.hip;
  const C=Math.cos(p.hip),S=Math.sin(p.hip);
  chest.rotation.set(p.lean,p.twist+p.gaze*.41-p.hip,-p.sway*.8+p.roll);
  head.rotation.set(p.pitch-p.lean+p.nod,p.gaze*.59-p.twist*.84,p.sway*.77-p.roll*.88);
  limbs.forEach(({hip,knee,ankle,arm,elbow,wrist},i)=>{
   const l=p.legs[i];
   // Contrarrotación de la cadera para no desplazar el pie de apoyo.
   hip.position.set(l.side*.091*C,0,l.side*.091*S);
   hip.rotation.set(l.thigh,-p.hip,l.bank,'YZX');knee.rotation.x=l.knee;
   // Orientar la suela en el mundo, compensando la rodilla y la inclinación lateral.
   ankleFrame.copy(root.quaternion).multiply(hip.quaternion).multiply(knee.quaternion).invert();
   ankle.quaternion.setFromEuler(footFrame.set(l.pitch,l.toe,0,'YXZ')).premultiply(ankleFrame);
   arm.rotation.set(l.arm,-l.side*.105,l.side*(.008+.08*Math.abs(l.arm))-.54*p.roll);
   elbow.rotation.set(l.elbow,l.side*.067,-l.side*.076);
   wrist.rotation.set(l.wrist,l.side*.19,-l.side*.068);
   wrist.scale.y=fast?1.26:1
  })
 }
 return {mesh,animate,dispose(){mesh.skeleton.dispose();simple.dispose();geometry.dispose();material.dispose();quick.dispose();fabric.dispose()}}
}

import * as T from './three.module.min.js';

// Un dibujo para los cuatro tipos de mueble. Las texturas ya están en memoria
// para el detalle en reposo. El índice solo cambia si cambia la visibilidad.
export function walkingProps(scene,group,u,indices){
 const xyz=[],normal=[],uv=[],kind=[],all=[],maps=[],ranges=[];
 const pt=new T.Vector3(),mat=new T.Matrix3();
 group.updateMatrixWorld(true);
 for(const wrap of group.children){
  const first=all.length;
  wrap.traverse(n=>{
   if(!n.isMesh)return;
   const source=n.geometry,tri=indices.get(source),a=source.attributes,tex=n.material.map;
   if(!tri||!tex)return;
   if(!maps.includes(tex))maps.push(tex);
   const id=maps.indexOf(tex),compact=new Map();
   mat.getNormalMatrix(n.matrixWorld);
   for(const i of tri){
    if(!compact.has(i)){
     compact.set(i,xyz.length/3);
     pt.fromBufferAttribute(a.position,i).applyMatrix4(n.matrixWorld);
     xyz.push(pt.x,pt.y,pt.z);
     pt.fromBufferAttribute(a.normal,i).applyNormalMatrix(mat);
     normal.push(pt.x,pt.y,pt.z);
     uv.push(a.uv.getX(i),a.uv.getY(i));
     kind.push(id,wrap.userData.textile?wrap.userData.room+1:0)
    }
    all.push(compact.get(i))
   }
  });
  if(first===all.length)return null;
  ranges.push({wrap,first,end:all.length})
 }
 if(!maps.length||maps.length>4)return null;
 const geometry=new T.BufferGeometry();
 for(const [name,array,size] of [['position',xyz,3],['normal',normal,3],['uv',uv,2],['kind',kind,2]])
  geometry.setAttribute(name,new T.Float32BufferAttribute(array,size));
 geometry.setIndex(all);
 const index=geometry.index,src=index.array.slice();
 index.setUsage(T.DynamicDrawUsage);
 const material=new T.ShaderMaterial({
  uniforms:{maps:{value:[0,1,2,3].map(i=>maps[i]||maps[0])},sky:{value:new T.Color()},sun:{value:0},options:u.options},
  side:T.DoubleSide,
  vertexShader:`
   attribute vec2 kind;
   uniform vec3 sky;
   uniform float sun;
   uniform sampler2D options;
   varying vec2 vUV;
   varying vec3 vPaint;
   flat varying int vMap;
   void main(){
    vec3 n=normal;
    vec3 direct=vec3(1.,.85,.68)*(sun*max(0.,dot(n,vec3(-.465,.814,.349))));
    vec3 c=sky*mix(vec3(.39,.33,.26),vec3(1.),.5+.5*n.y)+direct;
    if(kind.y>.5){
     float f=texelFetch(options,ivec2(int(kind.y),0),0).a;
     if(f>.15)c*=f>.83?vec3(.11,.29,.72):f>.5?vec3(.74,.19,.055):vec3(1.,.78,.53);
    }
    vPaint=c*.31831;vUV=uv;vMap=int(kind.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D maps[4];
   varying vec2 vUV;
   varying vec3 vPaint;
   flat varying int vMap;
   void main(){
    vec3 base=vMap==0?texture2D(maps[0],vUV).rgb:vMap==1?texture2D(maps[1],vUV).rgb:
      vMap==2?texture2D(maps[2],vUV).rgb:texture2D(maps[3],vUV).rgb;
    gl_FragColor=vec4(sqrt(vPaint*base),1.);
   }`
 });
 const mesh=new T.Mesh(geometry,material);
 mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=-1;scene.add(mesh);
 return {geometry,parts:ranges,maps,
  // Forzar el primer uso real de las texturas y el programa fuera del primer paso.
  warm(renderer,cam){
   const pixel=new T.WebGLRenderTarget(1,1),old=renderer.getRenderTarget();
   mesh.visible=true;
   try{
    renderer.setRenderTarget(pixel);renderer.render(mesh,cam)
   }finally{
    mesh.visible=false;renderer.setRenderTarget(old);pixel.dispose()
   }
  },
  show(enabled,sky,sun){
   mesh.visible=enabled;
   if(!enabled)return;
   material.uniforms.sky.value.copy(sky.color).multiplyScalar(sky.intensity);
   material.uniforms.sun.value=sun.intensity;
   let changed=false;
   for(const r of ranges)if(r.visible!==r.wrap.visible){r.visible=r.wrap.visible;changed=true}
   if(!changed)return;
   let count=0;
   for(const r of ranges)if(r.visible){
    index.array.set(src.subarray(r.first,r.end),count);count+=r.end-r.first
   }
   index.clearUpdateRanges();
   if(count){index.addUpdateRange(0,count);index.needsUpdate=true}
   geometry.setDrawRange(0,count)
  },
  dispose(){scene.remove(mesh);geometry.dispose();material.dispose()}
 }
}

// El nivel de entrada comparte el dibujo de la arquitectura. Solo se copian
// los vértices realmente usados por los índices de navegación.
export function joinWalk(building,ranges,props,u){
 const {geometry,parts,maps}=props;
 const sheet=document.createElement('canvas');
 // El paseo ya usaba el mip de 256 px para cada superficie. Compartirlo
 // con los muebles a 512 px elimina la selección de textura por fragmento.
 sheet.width=2048;sheet.height=1024;
 const ctx=sheet.getContext('2d');
 for(let i=0;i<maps.length;i++)ctx.drawImage(maps[i].image,512*(i%2),512*(i>>1),512,512);
 ctx.drawImage(u.tiles.value.image,1024,0,768,768);
 // La primera celda guarda el oscurecimiento en las uniones con suelo y techo.
 // El centro también sirve de muestra constante para acabados sin patrón.
 for(let y=0;y<256;y++){
  const t=Math.min(1,Math.min(y,255-y)/33);
  const a=Math.round(255*(.764+.186*t*t*(3-2*t)));
  ctx.fillStyle='rgb('+a+','+a+','+a+')';ctx.fillRect(1024,y,256,1)
 }
 const map=new T.CanvasTexture(sheet);
 map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 u.furnitureMap.value=map;
 const used=new Map(),index=[],blocks=[];
 for(const r of ranges){
  if(r.fine||r.proxy)continue;
  const start=index.length;
  for(const id of r.light||r.tri){
   if(!used.has(id))used.set(id,used.size);
   index.push(used.get(id))
  }
  blocks.push({room:r.room,other:r.other,box:r.box,start,count:index.length-start})
 }
 const first=used.size,joined=new T.BufferGeometry();
 for(const [name,a] of Object.entries(building.attributes)){
  const s=a.itemSize,attr=new T.BufferAttribute(new Float32Array((first+geometry.attributes.position.count)*s),s);
  for(const [from,to] of used)attr.copyAt(to,a,from);
  joined.setAttribute(name,attr)
 }
 const dst=joined.attributes,src=geometry.attributes;
 for(let i=0;i<src.position.count;i++){
  const id=src.kind.getX(i),k=i+first;
  dst.position.copyAt(k,src.position,i);dst.normal.copyAt(k,src.normal,i);
  dst.uv.setXY(k,(id%2+src.uv.getX(i))*.25,((id>>1)+src.uv.getY(i))*.5);
  dst.tone.setXYZW(k,1,1,1,src.kind.getY(i));dst.finish.setXY(k,9,.5)
 }
 for(const p of parts){
  const start=index.length;
  for(let i=p.first;i<p.end;i++)index.push(first+geometry.index.array[i]);
  blocks.push({room:p.wrap.userData.room,start,count:index.length-start})
 }
 joined.setIndex(index);
 bakeDaylight(joined,u);
 return {joined,blocks,dispose(){joined.dispose();map.dispose()}}
}

// La distribución, las ventanas y los muebles son fijos durante la visita.
// Empaquetar la luz de día y las UV al preparar el lote, una vez por vivienda.
// Las paredes reciben un muestreo continuo para evitar franjas entre tabiques.
function bakeDaylight(joined,u){
 const a=joined.attributes,p=a.position.array,n=a.normal.array,k=a.finish.array;
 const base=a.tone.array,uv=a.uv.array,count=a.position.count;
 const coat=new Float32Array(count*4),atlas=new Float32Array(count*4);
 const {x,z:W,y:Z,w:D}=u.lot.value,H=u.height.value;
 const {data:field,width:w,height:h}=u.irradiance.value.image;
 const sources=u.sources.value.image.data;
 const floorReady=u.surfaceReady.value;
 for(let i=0;i<count;i++){
  const m=3*i,o=4*i,j=i*2;
  const nx=n[m],ny=n[m+1],nz=n[m+2],y=p[m+1],kind=k[j];
  const floor=y<.006&&ny>.95;
  const scale=floor&&floorReady?kind===4?1.52:1.18:1;
  atlas[o]=uv[j]*scale;atlas[o+1]=uv[j+1]*scale;
  if(kind===9){
   atlas[o+2]=atlas[o];atlas[o+3]=atlas[o+1];atlas[o]=atlas[o+1]=0
  }else{
   atlas[o+2]=.5+(kind%3+.007)/8;atlas[o+3]=(Math.floor(kind/3)+.007)/4;
   if(kind===0){
    atlas[o]=.5;atlas[o+1]=k[j+1]<0?Math.max(.001,Math.min(.999,y/H)):.5
   }
  }
  if(kind===6){
   coat[o+3]=-1;coat[o]=1.17;coat[o+1]=1.16;coat[o+2]=1.147;
   continue
  }
  let light=.874-.095*nx+.13*ny+.06*nz+.02*Math.max(ny,0);
  let red=base[o],green=base[o+1],blue=base[o+2],warm=0;
  if(floor){
   if(floorReady){
    if(kind===4)red=green=blue=1.1;
    else{red=1.06;green=1.08;blue=1.12}
   }
   coat[o+3]=1
  }else if(k[j+1]<0){
   const col=Math.max(0,Math.min(w-1,Math.floor(w*(p[m]+nx*.16-x)/W)));
   const row=Math.max(0,Math.min(h-1,Math.floor(h*(p[m+2]+nz*.16-Z)/D)));
   const at=4*(row*w+col);
   const energy=field[at+1]?field[at]/255:.35;
   light=(.944-nx*.043+nz*.028)*(.892+.213*energy);
   warm=.018+.02*(1-y/H)
  }else{
   const a=Math.max(0,Math.min(w-1,Math.floor(w*(p[m]+nx*.068-x)/W)));
   const b=Math.max(0,Math.min(h-1,Math.floor(h*(p[m+2]+nz*.068-Z)/D)));
   const at=4*(b*w+a),day=field[at]/255;
   const lateral=nx*(sources[at]/127.5-1)+nz*(sources[at+1]/127.5-1);
   const key=Math.max(0,.35*ny+lateral);
   light*=.861+.247*day+.143*key*day;
   if(kind===3)light*=.92+.135*Math.max(ny,0)+.06*Math.abs(nx);
   if(ny<-.95)light=.86+.105*day;
   if(y<.19)light*=.81+Math.max(0,y);
   warm=.036*Math.max(0,-ny)
  }
  coat[o]=red*light*(1+warm);coat[o+1]=green*light;coat[o+2]=blue*light*(1-warm)
 }
 joined.setAttribute('daylight',new T.BufferAttribute(coat,4));
 joined.setAttribute('layoutUV',new T.BufferAttribute(atlas,4))
}

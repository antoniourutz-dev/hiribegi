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
 return {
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

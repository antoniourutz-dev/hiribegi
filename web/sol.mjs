import * as T from './three.module.min.js';

// Proyección direccional ficticia. El mapa se reutiliza al andar y al girar.
// No se emplean coordenadas solares ni la orientación real del inmueble.
export function sunlight(g,H,geo,uniforms){
 const b=g.box,L=Math.hypot(b.w,b.d,H)+1;
 const extent=L*.5;
 const near=.1,far=2*L;
 const cam=new T.OrthographicCamera(-extent,extent,extent,-extent,near,far);
 const center=new T.Vector3(b.x+b.w/2,H/2,b.y+b.d/2);
 const source=new T.Vector3(),matrix=new T.Matrix4();
 const world=new T.Scene();
 const material=new T.ShaderMaterial({
  uniforms:{options:uniforms.options},colorWrite:false,side:T.DoubleSide,
  vertexShader:`
   attribute vec4 tone;
   attribute vec2 finish;
   varying float pane;
   void main(){
    pane=finish.x==6.?tone.w:0.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D options;
   varying float pane;
   void main(){
    if(pane>.5&&texture2D(options,vec2((pane+.5)/256.,.5)).g<.5)discard;
    gl_FragColor=vec4(1.);
   }`
 });
 const architecture=new T.Mesh(geo,material);
 world.add(architecture);
 const panel=new T.BoxGeometry(),opaque=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
 const doors=[];
 let target=null,stamp='',revision=-1;
 Object.assign(uniforms,{
  sunDir:{value:source},sunMatrix:{value:matrix},sunDepth:{value:null},
  sunStep:{value:0},sunReady:{value:0}
 });
 function prepare(renderer,state){
  uniforms.sunReady.value=0;
  if(state.time===2)return;
  const key=[state.time,...state.rooms.map(r=>+r.blind),...state.doors.map(d=>+state.closed.has(d.h))].join('');
  if(key!==stamp){
   if(!target){
    const size=Math.min(renderer.capabilities.maxTextureSize,matchMedia('(max-width:680px)').matches?768:1024);
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
    depth.minFilter=depth.magFilter=T.NearestFilter;
    target=new T.WebGLRenderTarget(size,size,{depthTexture:depth,generateMipmaps:false});
    uniforms.sunDepth.value=depth;uniforms.sunStep.value=1/size
   }
   for(const [i,d] of state.doors.entries()){
    if(!doors[i]){
     const m=new T.Mesh(panel,opaque);
     m.position.set(d.h.p[0],1.03,d.h.p[1]);m.rotation.y=-Math.atan2(d.e.v,d.e.u);
     m.scale.set(d.h.width,2.06,.06);doors.push(m);world.add(m)
    }
    doors[i].visible=state.closed.has(d.h)
   }
   if(state.time===0)source.set(-1,.72,.44).normalize();
   else source.set(-1,.32,-.29).normalize();
   cam.position.copy(center).addScaledVector(source,L);
   cam.lookAt(center);cam.updateMatrixWorld();
   matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   const previous=renderer.getRenderTarget(),count=geo.drawRange.count;
   try{
    // Proyecta también las versiones ligeras de las piezas GLB.
    geo.setDrawRange(0,geo.index.count);renderer.setRenderTarget(target);renderer.render(world,cam);stamp=key
   }finally{renderer.setRenderTarget(previous);geo.setDrawRange(0,count)}
  }
  revision=state.rev;uniforms.sunReady.value=1
 }
 return {prepare,reuse(state){uniforms.sunReady.value=target&&revision===state.rev&&state.time!==2?1:0},dispose(){material.dispose();panel.dispose();opaque.dispose();target?.dispose();world.clear()}}
}
export const sunlightGLSL=`
 uniform vec3 sunDir;
 uniform mat4 sunMatrix;
 uniform sampler2D sunDepth;
 uniform float sunStep,sunReady;
 float beam(vec3 p,vec3 n){
  if(sunReady<.5||dot(n,sunDir)<.01)return 0.;
  vec3 v=(sunMatrix*vec4(p+n*.013,1.)).xyz*.5+.5;
  if(any(lessThan(v,vec3(0.)))||any(greaterThan(v,vec3(1.))))return 0.;
  float z=v.z-.00035;
  vec2 stepUV=vec2(sunStep*1.35,0.);
  float value=step(z,texture2D(sunDepth,v.xy).r)*.32;
  value+=.17*step(z,texture2D(sunDepth,v.xy+stepUV.xy).r);
  value+=.17*step(z,texture2D(sunDepth,v.xy-stepUV.xy).r);
  value+=.17*step(z,texture2D(sunDepth,v.xy+stepUV.yx).r);
  return value+.17*step(z,texture2D(sunDepth,v.xy-stepUV.yx).r);
 }`;

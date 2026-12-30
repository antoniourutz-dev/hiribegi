import * as T from './three.module.min.js';

// Solo en reposo. El búfer de profundidad incluye los GLB y los sólidos del plano.
// Las muestras se reconstruyen en metros para respetar el campo de visión y la focal.
export const ambientGLSL=`
 uniform sampler2D cameraDepth;
 uniform vec4 projection;
 uniform vec2 zRange;
 uniform float detail;
 float obstruction(vec3 P,vec3 N,vec2 uv,vec2 delta){
  vec2 u=uv+delta;
  float d=texture2D(cameraDepth,u).x;
  float z=zRange.x/(zRange.y-d);
  vec3 D=vec3((u*2.-1.+projection.zw)*projection.xy*z,-z)-P;
  float r2=dot(D,D);
  return max(0.,dot(N,D)-.006)*inversesqrt(r2+.00008)*(1.-smoothstep(.004,.086,r2));
 }
 float ambientContact(vec2 uv,vec3 p,vec3 n){
  if(detail<.5)return 1.;
  vec3 P=(viewMatrix*vec4(p,1.)).xyz;
  vec3 N=mat3(viewMatrix)*n;
  vec2 r=min(vec2(.115),.5/(max(.26,-P.z)*projection.xy));
  float dark=0.;
  for(int i=0;i<4;i++){
   vec2 axis=i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(.707,.707):vec2(-.707,.707);
   vec2 delta=r*axis;
   float t=i<2?.041:.083;
   dark+=obstruction(P,N,uv,t*delta)+obstruction(P,N,uv,-t*delta);
   dark+=obstruction(P,N,uv,.162*delta)+obstruction(P,N,uv,-.162*delta);
  }
  return max(.45,1.-dark*.096);
 }`;
export function contacts(u){
 const depth=new T.MeshBasicMaterial({colorWrite:false});
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
 Object.assign(u,{cameraDepth:{value:target.depthTexture},detail:{value:0},
  projection:{value:new T.Vector4()},zRange:{value:new T.Vector2()}});
 return {
  bake(renderer,scene,camera,enabled){
   u.detail.value=0;if(!enabled)return;
   const W=renderer.domElement.width,H=renderer.domElement.height;
   const k=Math.min(1,930/Math.max(W,H));
   target.setSize(Math.max(1,Math.round(W*k)),Math.max(1,Math.round(H*k)));
   const old=renderer.getRenderTarget(),prior=scene.overrideMaterial;
   try{
    scene.overrideMaterial=depth;renderer.setRenderTarget(target);renderer.render(scene,camera)
   }finally{scene.overrideMaterial=prior;renderer.setRenderTarget(old)}
   const {near,far}=camera,e=camera.projectionMatrix.elements;
   u.projection.value.set(1/e[0],1/e[5],e[8],e[9]);
   u.zRange.value.set(near*far/(far-near),far/(far-near));u.detail.value=1
  },
  dispose(){target.dispose();depth.dispose()}
 }
}

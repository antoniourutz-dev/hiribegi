import * as T from './three.module.min.js';

// Recuperar el sombreado de superficies estáticas del último encuadre detallado.
// La proyección usa la geometría actual. No se estira la imagen en pantalla ni se
// arrastra el color a una pared recién descubierta detrás de una puerta.
export const reproject=`
 uniform sampler2D previousColor;
 #ifndef HAS_CONTACTS
 uniform sampler2D cameraDepth;
 uniform vec2 zRange;
 #endif
 uniform float reuseLight;
 uniform vec4 actor;
 varying vec4 vPrevious;
 vec3 recover(vec3 fresh){
  if(reuseLight<=.001||vPrevious.w<.04)return fresh;
  vec3 q=vPrevious.xyz/vPrevious.w*.5+.5;
  float edge=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
  if(edge<=.003||q.z>1.||q.z<0.)return fresh;
  float depth=textureLod(cameraDepth,q.xy,0.).x;
  float world=zRange.x/(zRange.y-depth);
  float limit=.008+vPrevious.w*.006;
  float match=1.-smoothstep(.3*limit,limit,abs(world-vPrevious.w));
  // El filtro bilineal mezcla el fondo con el borde de la ropa. Excluir
  // todo el volumen de la postura anterior, incluidas las sombras de apoyo.
  vec2 outside=max(actor.xy-q.xy,q.xy-actor.zw);
  match*=smoothstep(.0,.072,max(outside.x,outside.y));
  vec3 old=textureLod(previousColor,q.xy,0.).rgb;
  return mix(fresh,old,reuseLight*match*smoothstep(.003,.060,edge));
 }`;
export function continuity(u){
 const origin=new T.Vector3(),vp=new T.Matrix4(),bounds=new T.Box3();
 let color=null,stamp=null,mode=null;
 Object.assign(u,{actor:{value:new T.Vector4()},previousColor:{value:null},previousMatrix:{value:vp},reuseLight:{value:0}});
 function invalidate(){stamp=null;u.reuseLight.value=0}
 function capture(renderer,camera,state,eye){
  const {width:w,height:h}=renderer.domElement;
  if(w*h>2000000||!u.detail.value){invalidate();return}
  if(!color||color.image.width!==w||color.image.height!==h){
   color?.dispose();color=new T.FramebufferTexture(w,h);
   color.magFilter=color.minFilter=T.LinearFilter;
   u.previousColor.value=color
  }
  renderer.copyFramebufferToTexture(color);
  origin.copy(camera.position);vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const mask=u.actor.value;
  mask.set(2,2,3,3);
  if(state.camera===1){
   // La cámara muy próxima puede cortar el volumen. En ese caso prevalece
   // el cálculo de luz del encuadre nuevo en toda la pantalla.
   if(Math.hypot(origin.x-eye.x,origin.z-eye.z)<.72){invalidate();return}
   bounds.min.set(eye.x-.44,-.06,eye.z-.44);
   bounds.max.set(eye.x+.44,1.81,eye.z+.44);
   bounds.applyMatrix4(vp);
   mask.set(bounds.min.x,bounds.min.y,bounds.max.x,bounds.max.y).multiplyScalar(.5).addScalar(.5)
  }
  stamp=state.rev;mode=state.camera
 }
 function use(camera,state,moving,tier){
  const d=origin.distanceTo(camera.position);
  const valid=moving&&state.hd&&stamp===state.rev&&mode===state.camera&&d<2.8;
  u.reuseLight.value=valid?(tier>=3?.48:.96)*(1-d/2.8)**1.35:0
 }
 return {capture,invalidate,use,dispose(){color?.dispose()}}
}

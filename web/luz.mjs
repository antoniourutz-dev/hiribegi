import * as T from './three.module.min.js';
import {bakeField} from './espacio.mjs';

// La estimación de luz indirecta se comparte entre la navegación, el suelo y los objetos.
const common=`
 uniform sampler2D irradiance;
 uniform sampler2D options;
 uniform vec4 lot;
 uniform float moment;
 uniform float height;
 uniform float cut;
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 vec2 coords(vec3 p){return clamp((p.xz-lot.xy)/lot.zw,vec2(.0001),vec2(.9999));}
 vec4 roomData(vec2 q,float id){
  vec2 size=vec2(textureSize(irradiance,0));
  float room=id>.5?id:floor(texelFetch(irradiance,ivec2(q*size),0).g*255.+.5);
  return texture2D(options,vec2((room+.5)/256.,.5));
 }
 vec3 sky(){
  if(moment<.5)return vec3(1.,.992,.98);
  if(moment<1.5)return vec3(1.,.682,.44);
  return vec3(.14,.205,.34);
 }
 vec3 baseLight(vec4 field,vec4 opts){
  float seal=1.-opts.g*.91;
  vec3 day=sky()*(.31+(.49+field.r*.77)*seal);
  float lamp=opts.r*(.22+field.b*.91);
  return day+lamp*vec3(1.,.752,.455);
 }
 vec3 outdoor(vec3 original,float blind,vec2 uv){
  if(blind>.5)return vec3(.7,.61,.52)*(.74+.17*smoothstep(.04,.34,fract(uv.y*34.)));
  if(moment>1.5){
   vec2 win=fract(uv*vec2(34.,24.));
   float lights=step(.73,fract(sin(dot(floor(uv*vec2(34.,24.)),vec2(17.,92.)))*125.));
   return original*sky()+vec3(.85,.55,.24)*lights*step(.48,uv.y)*step(.2,win.x)*step(win.x,.61)*step(.25,win.y)*step(win.y,.67);
  }
  return original*sky()*1.14+vec3(.07,.056,.043);
 }
 vec3 dye(float v){
  if(v>.81)return vec3(.29,.48,.67);
  if(v>.46)return vec3(.68,.35,.23);
  return vec3(.82,.71,.55);
 }
`;
export const pbrVertex=`
 attribute vec4 tone;
 attribute vec2 finish;
 varying vec3 vTint,vPos,vN;
 varying vec2 vUV;
 varying float vKind,vGloss,vZone;
 void main(){
  vPos=position;vN=normal;vTint=tone.rgb;vUV=uv;vKind=finish.x;vGloss=finish.y;vZone=tone.a;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
export const pbrFragment=common+`
 uniform sampler2D reflection;
 uniform sampler2D hardwood;
 uniform sampler2D terrazzo;
 uniform vec2 screen;
 uniform float surfaceReady,mirrorOn;
 varying vec3 vTint,vPos,vN;
 varying vec2 vUV;
 varying float vKind,vGloss,vZone;
 const float PI=3.14159265;
 float sat(float x){return clamp(x,0.,1.);}
 vec3 fresnel(vec3 f,float c){return f+(1.-f)*pow(1.-sat(c),5.);}
 // Modelo Cook-Torrance con distribución GGX y enmascaramiento de Smith.
 vec3 directBRDF(vec3 n,vec3 v,vec3 l,vec3 base,float rough,float metal){
  vec3 h=normalize(v+l);
  float NV=max(.016,dot(n,v)),NL=max(.0,dot(n,l)),NH=max(0.,dot(n,h));
  float a=rough*rough,d=NH*NH*(a*a-1.)+1.,D=a*a/(PI*d*d+.0001);
  float k=(rough+1.)*(rough+1.)*.125;
  float G=NV/(NV*(1.-k)+k)*NL/(NL*(1.-k)+k);
  vec3 F=fresnel(mix(vec3(.04),base,metal),dot(h,v));
  return NL*((1.-F)*(1.-metal)*base/PI+F*D*G/(4.*NV*NL+.001));
 }
 void main(){
  if(cut>.5&&vPos.y>min(height-.14,2.24))discard;
  vec3 n=normalize(vN),v=normalize(cameraPosition-vPos);
  vec2 q=coords(vPos+n*.044);
  vec4 field=texture2D(irradiance,q),opts=roomData(q,vZone);
  float kind=floor(vKind+.5);
  bool ground=vPos.y<.006&&n.y>.95;
  if(ground&&opts.b>.15)kind=opts.b>.5&&opts.b<.83?4.:2.;
  vec2 offset=vec2(mod(kind,3.),floor(kind/3.));
  vec2 uv=fract(vUV);
  if(kind==6.)uv=clamp(vUV*.8+.1+vec2(-v.x-v.z,v.y)*.061,.012,.988);
  vec3 t=textureGrad(tiles,(offset+.007+uv*.986)/3.,dFdx(vUV)*.327,dFdy(vUV)*.327).rgb;
  vec3 albedo=t*vTint;
  if(kind==3.&&opts.a>.12&&vGloss<.4)albedo=t*dye(opts.a)*(.82+.34*max(vTint.g,vTint.r));
  if(ground){
   if(surfaceReady>.5){
    if(kind==4.)albedo=texture2D(terrazzo,vUV*1.52).rgb*1.1;
    else albedo=texture2D(hardwood,vUV*1.18).rgb*(opts.b>.15?vec3(1.03,.96,.89):vec3(1.06,1.08,1.12));
   }else if(opts.b>.15)albedo=t*(kind==4.?vec3(.9,.89,.86):vec3(.91,.73,.52));
   if(opts.b>.83)albedo*=vec3(.61,.46,.39);
  }
  if(kind==6.){
   vec3 c=outdoor(t,opts.g,vUV);
   if(opts.g>.5)c*=.35+.65*baseLight(field,opts);
   gl_FragColor=vec4(c,1.);return;
  }
  if(vGloss>1.5&&opts.r>.5){gl_FragColor=vec4(1.,.975,.85,1.);return;}
  float noise=dot(albedo,vec3(.3,.55,.15));
  float metal=kind==0.&&vGloss>.42?.7:0.;
  float rough=kind==3.||kind==8.?.91:kind==4.?.275:kind==2.?.41:kind==1.?.52:kind==5.?.29:clamp(.89-vGloss,.21,.92);
  rough=clamp(rough+(noise-.5)*.11,.22,.97);
  // Microrrelieve calculado a partir del mapa de color y las derivadas del espacio de mundo.
  vec3 px=dFdx(vPos),py=dFdy(vPos),A=cross(py,n),B=cross(n,px);
  float det=dot(px,A),strength=ground?.00165:.00062;
  vec3 slope=sign(det)*(dFdx(noise)*A+dFdy(noise)*B);
  n=normalize(n-strength*slope/max(.00001,abs(det)));
  vec3 base=pow(clamp(albedo,.001,1.),vec3(2.2));
  float edges=smoothstep(.0,.54,min(height-vPos.y,vPos.y));
  float ao=mix(.63,1.,field.a)*mix(.58,1.,max(edges,abs(n.y)));
  vec3 contact=texture2D(lighting,coords(vPos)).rgb;
  float low=1.-smoothstep(.007,.23,vPos.y);
  float sun=clamp((contact.r-.72)*4.,0.,1.)*(1.-opts.g)*step(moment,1.5);
  ao*=mix(1.,min(1.,contact.r*1.36),low);
  vec3 light=baseLight(field,opts);
  vec3 bounce=vec3(1.0,.90,.76)*(.105+.17*max(0.,-n.y))*(.4+field.r+opts.r*.4);
  vec3 ambient=base*ao*(light*(.60+.13*n.y)+bounce);
  vec3 l=normalize(vec3(-.58,.85,.39));
  vec3 diffuse=directBRDF(n,v,l,base,rough,metal)*sky()*(.50+field.r*.76+sun*low*2.07)*(1.-opts.g*.75);
  vec3 lamp=opts.r*field.b*directBRDF(n,v,vec3(.03,.999,.02),base,rough,metal)*vec3(1.4,1.02,.58);
  vec3 f=fresnel(mix(vec3(.04),base,metal),dot(n,v));
  vec3 env=light*(.36+.56*max(0.,reflect(-v,n).y));
  if(ground&&mirrorOn>.5){
   vec2 st=gl_FragCoord.xy/screen;
   vec2 refl=vec2(st.x,1.-st.y)+.062*n.xz;
   vec3 image=textureLod(reflection,clamp(refl,.002,.998),rough*4.4).rgb;
   env=pow(image,vec3(2.2))*1.6;
   f=mix(f,vec3(.20),.39);
  }
  vec3 radiance=ambient+ao*(diffuse+lamp)+env*f*(1.-rough*.62);
  vec3 c=pow(radiance*1.23/(vec3(1.)+radiance*.24),vec3(.4545));
  gl_FragColor=vec4(clamp(c,.0,1.),1.);
 }`;
// Durante el paseo se evalúan las luces por vértice, con dos lecturas de textura por píxel.
export const lightVertex=common+`
 attribute vec4 tone;
 attribute vec2 finish;
 uniform float customized,surfaceReady;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  float k=finish.x;
  vec3 base=tone.rgb;
  vec4 opts=vec4(0.);
  vFloor=coords(position+normal*.044);
  if(customized>.5)opts=roomData(vFloor,tone.a);
  vSun=position.y<.006&&normal.y>.95?1.:0.;
  if(vSun>.5&&opts.b>.15){
   k=opts.b>.5&&opts.b<.83?4.:2.;
   base=k==4.?vec3(.85,.84,.83):vec3(.84,.68,.5);
   if(opts.b>.83)base*=vec3(.61,.46,.39);
  }
  if(vSun>.5&&surfaceReady>.5){
   base=k==4.?vec3(1.10):opts.b>.15?vec3(1.03,.96,.89):vec3(1.06,1.08,1.12);
   if(opts.b>.83)base*=vec3(.61,.46,.39);
  }
  if(k==3.&&opts.a>.12&&finish.y<.4)base=dye(opts.a);
  vUV=uv;
  if(vSun>.5&&surfaceReady>.5)vUV*=k==4.?1.52:1.18;
  float lit=.85+dot(normal,vec3(-.106,.16,.08))+.05*max(normal.y,0.);
  if(normal.y<-.95)lit=.92;
  vPaint=base*lit;
  if(customized>.5){
   vec3 light=baseLight(textureLod(irradiance,vFloor,0.),opts);
   vPaint*=.20+.8*sqrt(light);
  }
  if(k==6.){
   vec3 dir=normalize(cameraPosition-position);
   vUV=clamp(uv*.80+.1+vec2(-dir.x-dir.z,dir.y)*.061,.012,.988);
   vPaint=sky()*1.14;
   if(opts.g>.5){k=1.;vPaint=vec3(.69,.61,.52)*(.4+.6*sky());}
  }
  if(finish.y>1.5&&opts.r>.5)vPaint=vec3(1.14,1.10,1.);
  vOffset=vec2(mod(k,3.),floor(k/3.));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
export const lightFragment=`
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  vec3 albedo=textureLod(tiles,(vOffset+.007+fract(vUV)*.986)/3.,1.).rgb;
  vec3 sun=textureLod(lighting,vFloor,1.).rgb;
  vec3 light=mix(vec3(.854,.858,.889)+.224*sun,sun*1.25,vSun);
  gl_FragColor=vec4(albedo*vPaint*light,1.);
 }`;

export function lightingKit(g,H,lighting,tiles){
 const b=g.box,{raw,w,h}=bakeField(g);
 const data=new Uint8Array(256*4);
 const irradiance=new T.DataTexture(raw,w,h),options=new T.DataTexture(data,256,1);
 irradiance.magFilter=irradiance.minFilter=T.LinearFilter;
 irradiance.needsUpdate=options.needsUpdate=true;
 const target=new T.WebGLRenderTarget(384,256,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,depthBuffer:true});
 const mirror=new T.PerspectiveCamera();
 const params={tiles,lighting,options,irradiance,height:H,lot:new T.Vector4(b.x,b.y,b.w,b.d),screen:new T.Vector2(),moment:0,cut:0,customized:0,
  reflection:null,hardwood:null,terrazzo:null,mirrorOn:0,surfaceReady:0};
 const uniforms=Object.fromEntries(Object.entries(params).map(([k,value])=>[k,{value}]));
 let stamp='';
 function refresh(state,top){
  uniforms.cut.value=top?1:0;uniforms.moment.value=state.time;
  if(stamp===state.rev)return;
  stamp=state.rev;
  uniforms.customized.value=state.time||state.rooms.some(r=>r.light||r.blind||r.floor||r.fabric)?1:0;
  state.rooms.forEach((r,i)=>data.set([r.light?255:0,r.blind?255:0,r.floor*85,r.fabric*85],4*(i+1)));
  options.needsUpdate=true
 }
 function reflect(renderer,scene,camera,mesh,quick,enabled){
  uniforms.mirrorOn.value=0;
  if(!enabled)return;
  const old=mesh.material;
  const x=renderer.domElement.width,y=renderer.domElement.height;
  uniforms.screen.value.set(x,y);
  mirror.copy(camera);
  mirror.position.y*=-1;
  const d=camera.getWorldDirection(new T.Vector3());d.y*=-1;
  mirror.lookAt(mirror.position.clone().add(d));mirror.updateMatrixWorld();
  const prior=renderer.getRenderTarget();
  mesh.material=quick;
  try{
   renderer.setRenderTarget(target);renderer.render(scene,mirror)
  }finally{renderer.setRenderTarget(prior);mesh.material=old}
  uniforms.reflection.value=target.texture;
  uniforms.mirrorOn.value=1
 }
 return {uniforms,refresh,reflect,dispose(){options.dispose();irradiance.dispose();target.dispose()}}
}

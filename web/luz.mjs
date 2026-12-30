import {reproject} from './continuidad.mjs';
import {ambientGLSL} from './oclusion.mjs';
import {sunlightGLSL} from './sol.mjs';
import * as T from './three.module.min.js';
import {bakeField} from './espacio.mjs';

// La estimación de luz indirecta se comparte entre la navegación, el suelo y los objetos.
const common=`
 uniform sampler2D irradiance;
 uniform sampler2D sources;
 uniform sampler2D options;
 uniform vec4 lot;
 uniform float moment;
 uniform float height;
 uniform float cut;
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 vec2 coords(vec3 p){return clamp((p.xz-lot.xy)/lot.zw,vec2(.0001),vec2(.9999));}
 vec3 pigment(float code){
  if(code<.5)return vec3(1.);
  if(code<1.5)return vec3(.91,.845,.76);
  if(code<2.5)return vec3(.70,.79,.69);
  if(code<3.5)return vec3(.76,.83,.915);
  return vec3(.843,.636,.565);
 }
 vec4 roomData(vec2 q,float id,out float paint){
  vec2 size=vec2(textureSize(irradiance,0));
  float room=id>.5?id:floor(texelFetch(irradiance,ivec2(q*size),0).g*255.+.5);
  vec4 info=texture2D(options,vec2((room+.5)/256.,.5));
  float bits=floor(info.r*255.+.5);paint=mod(bits,8.);
  info.r=step(8.,bits);
  return info;
 }
 vec3 sky(){
  if(moment<.5)return vec3(1.,.992,.98);
  if(moment<1.5)return vec3(1.,.682,.44);
  return vec3(.14,.205,.34);
 }
 vec3 baseLight(vec4 field,vec4 opts){
  float seal=1.-opts.g*.91;
  vec3 day=sky()*(.26+(.33+field.r*1.04)*seal);
  float lamp=opts.r*(.24+field.b*1.09);
  return day+lamp*vec3(1.,.693,.396);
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
const historyVertex=`
 uniform mat4 previousMatrix;
 varying vec4 vPrevious;
`;
export const pbrVertex=historyVertex+`
 attribute vec4 tone;
 attribute vec2 finish;
 varying vec3 vTint,vPos,vN;
 varying vec2 vUV;
 varying float vKind,vGloss,vZone;
 void main(){
  vPrevious=previousMatrix*vec4(position,1.);
  vPos=position;vN=normal;vTint=tone.rgb;vUV=uv;vKind=finish.x;vGloss=finish.y;vZone=tone.a;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
export const pbrFragment=common+sunlightGLSL+ambientGLSL+'\n#define HAS_CONTACTS\n'+reproject+`
 uniform sampler2D street;
 uniform sampler2D contactField;
 uniform float streetReady;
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
  float paint;
  vec4 field=texture2D(irradiance,q),opts=roomData(q,vZone,paint);
  float kind=floor(vKind+.5);
  bool ground=vPos.y<.006&&n.y>.95;
  if(ground&&opts.b>.15)kind=opts.b>.5&&opts.b<.83?4.:2.;
  vec2 offset=vec2(mod(kind,3.),floor(kind/3.));
  vec2 uv=fract(vUV);
  if(kind==6.)uv=clamp(vUV*.8+.1+vec2(-v.x-v.z,v.y)*.061,.012,.988);
  vec3 t=textureGrad(tiles,(offset+.007+uv*.986)/3.,dFdx(vUV)*.327,dFdy(vUV)*.327).rgb;
  vec3 albedo=t*vTint;
  if(vGloss<0.)albedo*=pigment(paint);
  if(kind==3.&&opts.a>.12&&vGloss<.4)albedo=t*dye(opts.a)*(.82+.34*max(vTint.g,vTint.r));
  if(ground){
   if(surfaceReady>.5){
    if(kind==4.)albedo=texture2D(terrazzo,vUV*1.52).rgb*1.1;
    else albedo=texture2D(hardwood,vUV*1.18).rgb*(opts.b>.15?vec3(1.03,.96,.89):vec3(1.06,1.08,1.12));
   }else if(opts.b>.15)albedo=t*(kind==4.?vec3(.9,.89,.86):vec3(.91,.73,.52));
   if(opts.b>.83)albedo*=vec3(.61,.46,.39);
  }
  if(kind==6.){
   if(streetReady>.5&&opts.g<.5&&cut<.5){
    float angle=dot(v.xz,vec2(n.z,-n.x));
    vec2 backdrop=vec2(.5+angle*.43,.48+v.y*.43)+.08*(vUV-.5);
    t=texture2D(street,clamp(backdrop,.002,.998),.45).rgb;
   }
   vec3 c=outdoor(t,opts.g,vUV);
   if(opts.g<.5){
    float edge=min(min(vUV.x,1.-vUV.x),min(vUV.y,1.-vUV.y));
    c*=.81+.19*smoothstep(.0,.052,edge);
    c=mix(c,baseLight(field,opts)*vec3(.82,.86,.87),.045+.145*pow(1.-abs(dot(v,n)),3.));
   }
   if(opts.g>.5)c*=.35+.65*baseLight(field,opts);
   else if(cut>.5)c=mix(vec3(.58,.68,.71),vec3(.85,.91,.92),vUV.y)*sky();
   gl_FragColor=vec4(c,1.);return;
  }
  if(vGloss>2.2&&opts.r>.5){
   float glow=1.-smoothstep(.0,.148,abs(vPos.y-.873));
   vec3 cloth=vec3(1.11,.876,.62)*(.81+.24*glow+.15*t.r);
   gl_FragColor=vec4(cloth,1.);return;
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
  if(vGloss<0.){
   vec4 layer=texture2D(contactField,coords(vPos+n*.087));
   float top=layer.g*height;
   ao*=1.-.49*layer.r*(1.-smoothstep(top-.18,top+.32,vPos.y));
  }
  vec4 emitter=texture2D(sources,q);
  float low=1.-smoothstep(.021,.24,vPos.y);
  vec3 key=normalize(vec3(emitter.r*2.-1.,.37,emitter.g*2.-1.));
  float sun=beam(vPos,n);
  ao*=mix(1.,min(1.,contact.r*1.18),low);
  ao*=ambientContact(gl_FragCoord.xy/max(screen,vec2(1.)),vPos,normalize(vN));
  vec3 light=baseLight(field,opts);
  float windowPower=field.r*(1.-opts.g)*max(0.,dot(key,n));
  light*=.95+.21*windowPower;
  float dz=vPos.y-height*emitter.a;
  float pool=emitter.b*opts.r/(1.+dz*dz*3.);
  // Luz filtrada por la pantalla y apertura superior sobre la pared.
  float wash=smoothstep(.15,.55,dz)*(1.-smoothstep(.62,1.3,dz));
  light+=vec3(1.,.60,.28)*pool*(1.55+wash*1.6);
  vec3 bounce=vec3(1.0,.90,.76)*(.105+.17*max(0.,-n.y))*(.28+field.r*.88+opts.r*.44)*(.35+.65*max(opts.r,sky().r))*(1.-.55*opts.g);
  // El roble devuelve luz cálida a la base del muro. La piedra la devuelve neutra.
  if(vGloss<0.){
   float edgeLight=1.-smoothstep(.0,1.27,vPos.y);
   vec3 floorTint=opts.b>.5&&opts.b<.83?vec3(.96,.97,1.):vec3(1.,.695,.39);
   bounce+=floorTint*contact*light*(.155+.12*field.r)*edgeLight;
   bounce+=vec3(.055,.067,.088)*light*field.r*(1.-opts.g)*smoothstep(.5,2.1,vPos.y);
  }
  vec3 ambient=base*ao*(light*(.52+.11*n.y)+bounce);
  if(kind==3.||kind==8.){
   float nap=pow(1.-sat(dot(n,v)),3.);
   ambient+=light*ao*(vec3(.048,.038,.029)+base*.08)*nap;
  }
  vec3 l=sunReady>.5?sunDir:normalize(vec3(-.58,.85,.39));
  vec3 diffuse=directBRDF(n,v,l,base,rough,metal)*sky()*
    ((.23+field.r*.59)*(1.-opts.g*.75)+sun*(moment<.5?4.8:5.7));
  diffuse+=sky()*directBRDF(n,v,key,base,max(.43,rough),metal)*field.r*.79*(1.-opts.g);
  vec3 lamp=opts.r*field.b*directBRDF(n,v,vec3(.03,.999,.02),base,rough,metal)*vec3(1.4,1.02,.58);
  vec3 f=fresnel(mix(vec3(.04),base,metal),dot(n,v));
  vec3 env=light*(.36+.56*max(0.,reflect(-v,n).y));
  if(ground&&mirrorOn>.5){
   vec2 st=gl_FragCoord.xy/screen;
   vec2 refl=vec2(st.x,1.-st.y)+.062*n.xz;
   vec3 image=textureLod(reflection,clamp(refl,.002,.998),rough*4.4).rgb;
   env=pow(image,vec3(2.2))*1.6;
   f=mix(f,vec3(.21),.34);
  }
  vec3 radiance=ambient+ao*(diffuse+lamp+env*f*(1.-rough*.62));
  if(kind==3.||kind==8.)radiance*=.96+.04*sat(noise*2.);
  vec3 c=pow(radiance*1.32/(vec3(1.)+radiance*.44),vec3(.462));
  // Hombro suave, sin recortar la veta cuando el sol entra por la ventana.
  float peak=max(max(c.r,c.g),c.b);
  float excess=max(0.,peak-.795);
  c*=((peak-excess)+excess/(1.+excess*4.9))/max(.0001,peak);
  c=c*(1.049-.049*c);
  gl_FragColor=vec4(recover(clamp(c,.0,1.)),1.);
 }`;
// La navegación ligera conserva la posición del sol, el exterior y los acabados.
 // El mapa solar se lee una vez por fragmento y solo se recalcula al parar.
export const lightVertex=common+historyVertex+`
 attribute vec4 tone;
 attribute vec2 finish;
 uniform float customized,surfaceReady;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 #ifndef ECONOMY
 uniform mat4 sunMatrix;
 uniform vec3 sunDir;
 uniform float sunReady;
 varying vec4 vRay;
 varying vec3 vWindow;
 #endif
 varying float vSun;
 void main(){
  float k=finish.x;
  vec3 base=tone.rgb;
  vec4 opts=vec4(0.);
  vPrevious=previousMatrix*vec4(position,1.);
  vFloor=coords(position+normal*.044);
  float paint=0.;
  if(customized>.5)opts=roomData(vFloor,tone.a,paint);
  if(finish.y<0.)base*=pigment(paint);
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
  if(k==9.&&opts.a>.12&&tone.a>.5)base=dye(opts.a)*1.24;
  vUV=uv;
  if(vSun>.5&&surfaceReady>.5)vUV*=k==4.?1.52:1.18;
  float lit=.874+dot(normal,vec3(-.095,.13,.06))+.02*max(normal.y,0.);
  if(k==3.)lit*=.91+.135*max(normal.y,0.)+.06*abs(normal.x);
  if(finish.y<0.)lit*=.88+.12*smoothstep(.0,.32,min(position.y,height-position.y));
  if(normal.y<-.95)lit=.92;
  vPaint=base*lit;
  if(customized>.5){
   vec3 light=baseLight(textureLod(irradiance,vFloor,0.),opts);
   if(opts.r>.5){
    vec4 spark=textureLod(sources,vFloor,0.);
    float dz=position.y-height*spark.a;
    light+=vec3(1.,.58,.26)*spark.b/(1.+dz*dz*3.);
   }
   vPaint*=.20+.8*sqrt(light);
  }
  #ifndef ECONOMY
  vRay=vec4((sunMatrix*vec4(position+normal*.013,1.)).xyz*.5+.5,sunReady*max(0.,dot(normal,sunDir)));
  vWindow=vec3(0.);
  #endif
  if(k==6.){
   vPrevious.w=-1.;
   vec3 dir=cameraPosition-position;
   vec3 through=vec3(dot(dir.xz,vec2(normal.z,-normal.x)),dir.y,dot(dir,normal));
   #ifdef ECONOMY
    vUV=clamp(vec2(.5,.48)+normalize(through).xy*.43+.08*(uv-.5),.002,.998);
   #else
    vWindow=opts.g>.5?vec3(0.):through;vRay.w=0.;
   #endif
   vPaint=sky()*1.17;
   if(opts.g>.5){k=1.;vPaint=vec3(.69,.61,.52)*(.4+.6*sky());}
  }
  if(finish.y>1.5&&opts.r>.5)vPaint=vec3(1.14,1.10,1.);
  vOffset=vec2(mod(k,3.),floor(k/3.));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
// Camino de un solo lote en luz diurna. Las ventanas son las únicas UV
// dependientes de la posición del observador.
export const dayVertex=`
 attribute vec4 daylight,layoutUV;
 uniform vec4 lot;
 varying vec2 vUV,vFloor;
 flat varying vec2 vOffset;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  vSun=daylight.w;
  vPaint=daylight.rgb;
  vUV=layoutUV.xy;vOffset=layoutUV.zw;
  vFloor=(position.xz-lot.xy)/lot.zw;
  if(vOffset.x==0.&&vOffset.y==2.){
   vec3 dir=cameraPosition-position;
   vec3 through=vec3(dot(dir.xz,vec2(normal.z,-normal.x)),dir.y,dot(dir,normal));
   vUV=clamp(vec2(.5,.48)+normalize(through).xy*.43+.08*(vUV-.5),.002,.998);
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
// Dos lecturas en el perfil más ligero. Las luces se interpolan desde los vértices.

export const dayFragment=`
 uniform sampler2D tiles,furnitureMap,lighting;
 varying vec2 vUV,vFloor;
 flat varying vec2 vOffset;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  vec3 c=vPaint;
  if(vOffset.y>2.5)c*=textureLod(furnitureMap,vUV,0.).rgb;
  else if(vOffset.x+vOffset.y>.5){
   c*=textureLod(tiles,(vOffset+.007+fract(vUV)*.986)/3.,1.).rgb;
   if(vSun>.5)c*=textureLod(lighting,vFloor,1.).rgb*1.17;
  }else{
   float edge=min(-1.-vSun,2.+vSun);
   c*=vSun<-.5?.764+.186*smoothstep(.0,.13,edge):.94;
  }
  gl_FragColor=vec4(c,1.);
 }`;
export const economyFragment=`
 uniform sampler2D tiles,furnitureMap;
 uniform sampler2D lighting;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint;
 varying float vSun;
 void main(){
  vec3 albedo=vec3(.946);
  if(vOffset.y>2.5)albedo=textureLod(furnitureMap,vUV,0.).rgb;
  else if(vOffset.x+vOffset.y>.5)albedo=textureLod(tiles,(vOffset+.007+fract(vUV)*.986)/3.,1.).rgb;
  vec3 light=vec3(.996,.995,.99);
  if(vSun>.5)light=textureLod(lighting,vFloor,1.).rgb*1.17;
  gl_FragColor=vec4(albedo*vPaint*light,1.);
 }`;
export const lightFragment=reproject+`
 uniform sampler2D tiles;
 uniform sampler2D lighting;
 uniform sampler2D sunDepth;
 varying vec2 vUV,vOffset,vFloor;
 varying vec3 vPaint,vWindow;
 varying vec4 vRay;
 varying float vSun;
 void main(){
  vec2 tex=fract(vUV);
  if(dot(vWindow,vWindow)>.00001)tex=clamp(vec2(.5,.48)+normalize(vWindow).xy*.43+.08*(vUV-.5),.002,.998);
  vec3 albedo=textureLod(tiles,(vOffset+.007+tex*.986)/3.,1.).rgb;
  vec3 sun=textureLod(lighting,vFloor,1.).rgb;
  vec3 light=mix(vec3(.862,.863,.87)+.185*sun,sun*1.17,vSun);
  if(vRay.w>.01){
   float d=textureLod(sunDepth,vRay.xy,0.).r;
   light*=1.+vRay.w*.72*step(vRay.z-.00035,d);
  }
  gl_FragColor=vec4(recover(albedo*vPaint*light),1.);
 }`;

// La distancia a la huella y la altura del mobiliario determinan la oclusión de la pared.
function furnitureShade(items,b,w,h,H){
 const heights={sofa:.79,kitchen:2.1,bed:.92,wardrobe:2.2,shelf:1.75,desk:.75,console:.68,fridge:1.94,night:.49,reading:.50};
 const data=new Uint8Array(4*w*h);
 for(const obj of items){
  const high=obj.height||heights[obj.type];
  if(!high||obj.lift>.12)continue;
  const c=Math.cos(obj.a),s=Math.sin(obj.a),radius=Math.hypot(obj.w,obj.d)*.5+.62;
  const a=Math.max(0,Math.floor((obj.x-radius-b.x)*w/b.w)),e=Math.min(w,Math.ceil((obj.x+radius-b.x)*w/b.w));
  const l=Math.max(0,Math.floor((obj.z-radius-b.y)*h/b.d)),t=Math.min(h,Math.ceil((obj.z+radius-b.y)*h/b.d));
  for(let i=l;i<t;i++)for(let j=a;j<e;j++){
   const x=(j+.5)*b.w/w+b.x-obj.x,z=(i+.5)*b.d/h+b.y-obj.z;
   const d=Math.hypot(Math.max(0,Math.abs(c*x+s*z)-obj.w*.5),Math.max(0,Math.abs(c*z-s*x)-obj.d*.5));
   const u=4*(i*w+j),shade=Math.round(255*Math.exp(-d*d*13));
   if(shade>data[u]){data[u]=shade;data[u+1]=Math.min(255,Math.round(255*high/H))}
  }
 }
 const field=new T.DataTexture(data,w,h);
 field.magFilter=field.minFilter=T.LinearFilter;field.needsUpdate=true;
 return field
}
// Dirección dominante de las ventanas y focos de sobremesa y bajo los armarios.
function emitters(aerial,raw,g,H,w,h,items){
 const b=g.box;
 for(const f of items){
  if(!['kitchen','night','reading','dining'].includes(f.type)||f.model)continue;
  const room=g.rooms.findIndex(r=>r.n.id===f.room)+1,c=Math.cos(f.a),s=Math.sin(f.a);
  const strip=f.type==='kitchen',height=strip?1.49:f.type==='dining'?1.61:.866;
  if(H<height+.1)continue;
  for(let i=0;i<w*h;i++){
   const j=i*4;
   if(raw[j+1]!==room)continue;
   const dx=b.x+(i%w+.5)*b.w/w-f.x,dz=b.y+(Math.floor(i/w)+.5)*b.d/h-f.z;
   const u=Math.max(0,Math.abs(dx*c+dz*s)-(strip?f.w*.43:0));
   const v=dz*c-dx*s+(strip?f.d*.16:0);
   const p=Math.round(255*Math.exp(-(u*u+v*v)*(strip?8:f.type==='dining'?1.6:2.55)));
   if(p>aerial[j+2]){aerial[j+2]=p;aerial[j+3]=Math.round(255*height/H)}
  }
 }
 const tex=new T.DataTexture(aerial,w,h);tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex
}
export function lightingKit(g,H,lighting,tiles,items){
 const b=g.box,{raw,w,h,aerial}=bakeField(g);
 const sources=emitters(aerial,raw,g,H,w,h,items);
 const data=new Uint8Array(256*4);
 const irradiance=new T.DataTexture(raw,w,h),options=new T.DataTexture(data,256,1);
 irradiance.magFilter=irradiance.minFilter=T.LinearFilter;
 irradiance.needsUpdate=options.needsUpdate=true;
 const target=new T.WebGLRenderTarget(384,256,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,depthBuffer:true});
 const mirror=new T.PerspectiveCamera();
 const contactField=furnitureShade(items,b,w,h,H);
 const params={tiles,lighting,options,irradiance,sources,contactField,height:H,lot:new T.Vector4(b.x,b.y,b.w,b.d),screen:new T.Vector2(),moment:0,cut:0,customized:0,
  street:null,streetReady:0,reflection:null,hardwood:null,terrazzo:null,mirrorOn:0,surfaceReady:0};
 const uniforms=Object.fromEntries(Object.entries(params).map(([k,value])=>[k,{value}]));
 let stamp='';
 function refresh(state,top){
  uniforms.cut.value=top?1:0;uniforms.moment.value=state.time;
  if(stamp===state.rev)return;
  stamp=state.rev;
  uniforms.customized.value=state.time||state.rooms.some(r=>r.light||r.blind||r.floor||r.fabric||r.paint)?1:0;
  state.rooms.forEach((r,i)=>data.set([(r.light?8:0)+(r.paint||0),r.blind?255:0,r.floor*85,r.fabric*85],4*(i+1)));
  options.needsUpdate=true
 }
 function reflect(renderer,scene,camera,mesh,quick,enabled,size=renderer.domElement){
  uniforms.mirrorOn.value=0;
  if(!enabled)return;
  const old=mesh.material;
  const x=size.width,y=size.height;
  uniforms.screen.value.set(x,y);
  mirror.copy(camera);
  if(mirror.view?.enabled){
   mirror.view.offsetY*=-1;mirror.updateProjectionMatrix()
  }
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
 return {uniforms,refresh,reflect,dispose(){sources.dispose();options.dispose();irradiance.dispose();contactField.dispose();target.dispose()}}
}

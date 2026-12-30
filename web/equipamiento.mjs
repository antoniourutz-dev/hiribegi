import {walkingProps} from './lote.mjs';
import * as T from './three.module.min.js';
const source=name=>new URL('./materiales/'+name,import.meta.url).href;
export function equipment(scene,items,uniforms,refresh,g,prepare){
 let dead=false,ready=false,loading=null,pending=false,published=false;
 const group=new T.Group(),sky=new T.HemisphereLight(0xfffaf4,0xab9d8c,2.1),sun=new T.DirectionalLight(0xffedd7,1.88);
 sun.position.set(-4,7,3);group.visible=false;scene.add(group,sky,sun);
 const variants=new Map();
 let batch=null,compactActive=false;
 const resources=new Set(),chairs=new Map(),swatches=[0xffffff,0xecd6b6,0xc66636,0x406d91];
 const texture=t=>{resources.add(t);return t};
 function prop(obj,f,W,D,H,u=0,v=0,base=.005,yaw=0){
  const copy=obj.clone(),box=new T.Box3().setFromObject(copy),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  copy.position.set(-center.x,-box.min.y,-center.z);
  const wrap=new T.Group();wrap.add(copy);wrap.scale.set(W/size.x,H/size.y,D/size.z);
  const c=Math.cos(f.a),s=Math.sin(f.a);
  wrap.position.set(f.x+c*u-s*v,base,f.z+s*u+c*v);
  wrap.rotation.y=-f.a+yaw;
  wrap.userData.room=g.rooms.findIndex(r=>r.n.id===f.room);
  wrap.userData.textile=f.type==='dining';
  if(f.type==='dining')copy.traverse(n=>{
   if(!n.isMesh)return;
   const i=wrap.userData.room;
   if(!chairs.has(i)){
    const m=n.material.clone();resources.add(m);
    chairs.set(i,m)
   }
   n.material=chairs.get(i)
  });
  group.add(wrap);wrap.userData.bounds=new T.Box3().setFromObject(wrap).expandByScalar(.04)
 }
 function release(){for(const r of resources)r.dispose();resources.clear()}
 async function fetchModels(){
  const {GLTFLoader}=await import('./GLTFLoader.mjs');
  if(dead)return;
  const model=new GLTFLoader(),surface=new T.TextureLoader();
  const names={vase:'ceramic_vase_02',dining:'dining_chair_02',plant:'potted_plant_04',coffee:'modern_coffee_table_01'};
  const matches=(o,k)=>!o.model&&(k==='vase'?o.type==='coffee'&&o.w>.82:o.type===k);
  const needed=Object.keys(names).filter(k=>items.some(o=>matches(o,k)));
  const jobs=needed.map(async k=>{
   const {scene:obj}=await model.loadAsync(source(names[k]+'.glb'));
   obj.traverse(n=>{if(n.isMesh){
    resources.add(n.material);resources.add(n.geometry);
    const src=n.geometry,encoded=src.userData.walkIndex;
    if(encoded&&!variants.has(src))
     variants.set(src,new Uint16Array(Uint8Array.from(atob(encoded),s=>s.charCodeAt(0)).buffer));
    if(n.material.map)texture(n.material.map);
    n.material.roughness=k==='coffee'?.35:.65
   }});
   if(dead){release();return}
   for(const f of items.filter(f=>matches(f,k))){
    if(k==='vase')prop(obj,f,.156,.156,.228,-.21*f.w,-.028,.427);
    if(k==='plant')prop(obj,f,f.w,f.d,Math.min(f.w*1.95,1.1));
    if(k==='coffee')prop(obj,f,f.d-.022,f.w-.032,.423,0,0,.005,Math.PI*.5);
    if(k==='dining')for(const i of [-1,1])for(const j of f.w>1.7?[-1,1]:[0])
     prop(obj,f,.407,Math.min(.51,f.d*.34),.933,j*f.w*.24,i*(f.d/2-.23),.004,i===1?Math.PI:0)
   }
  });
  const pics=['oak_wood_planks','large_grey_tiles'].map(async name=>{
   const tex=texture(await surface.loadAsync(source(name+'.jpg')));
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   if(dead)release();
   return tex
  });
  const view=surface.loadAsync(source('patio.webp')).then(tex=>{
   tex.flipY=false;texture(tex);if(dead)release();return tex
  });
  const [outside,...settled]=await Promise.allSettled([view,...pics,...jobs]);
  await uniforms.tiles.value.userData.patterns;
  if(dead)return;
  if(outside.status==='fulfilled'){
   const t=outside.value,tiles=uniforms.tiles.value,canvas=tiles.image,ctx=canvas.getContext('2d'),d=canvas.width/3;
   ctx.save();ctx.resetTransform();ctx.drawImage(t.image,0,d*2,d,d);ctx.restore();
   uniforms.street.value=t
  }
  if(settled.slice(0,2).every(t=>t.status==='fulfilled')){
   const oak=settled[0].value,stone=settled[1].value;
   // Las mismas vetas y juntas a menor escala en el atlas de movimiento.
   const tiles=uniforms.tiles.value,canvas=tiles.image,ctx=canvas.getContext('2d'),d=canvas.width/3;
   ctx.save();ctx.setTransform(1,0,0,-1,0,d);
   ctx.drawImage(oak.image,2*d,0,d,d);ctx.drawImage(stone.image,d,-d,d,d);
   ctx.restore();
   uniforms.hardwood.value=oak;uniforms.terrazzo.value=stone
  }
  ready=settled.slice(2).every(t=>t.status==='fulfilled');
  pending=true;refresh()
 }
 return {load(){
  if(dead)return;
  loading??=fetchModels().catch(()=>{ready=false});
  return loading
 },pick(ray){
  if(!group.visible&&!compactActive)return;
  const hit=ray.intersectObjects(group.children.filter(o=>o.visible),true)[0];
  if(!hit)return;
  let root=hit.object;
  while(root.parent&&root.parent!==group)root=root.parent;
  return {distance:hit.distance,...root.userData}
 },show(enabled,state,visibleRooms,moving,tier,renderer,cam){
  // No subir mapas ni sustituir sillas en mitad de un giro.
  if(pending&&!moving){
   uniforms.surfaceReady.value=uniforms.hardwood.value?1:0;
   uniforms.streetReady.value=uniforms.street.value?1:0;
   if(ready){
    batch=walkingProps(scene,group,uniforms,variants);
    if(batch){
     prepare(batch);
     batch.warm(renderer,cam)
    }
   }
   pending=false;published=true;uniforms.tiles.value.needsUpdate=true
  }
  const visible=enabled&&ready&&published;const compact=!!batch&&visible&&moving&&tier<4;
  group.visible=visible&&!compact;compactActive=compact;
  if(visible){
   for(const wrap of group.children)wrap.visible=!visibleRooms||visibleRooms.test(wrap.userData.bounds,wrap.userData.room);
   for(const [i,m] of chairs){
    const r=state.rooms[i],v=r?.fabric||0;
    m.color.set(swatches[v]);
    m.emissive.copy(m.color).multiplyScalar(v?.105:0);
   }
  }
  const lamp=state.rooms[state.room]?.light;
  sky.color.set([0xfffaf4,0xffd0ad,0x829cdb][state.time]);
  sky.intensity=[2.09,1.5,.63][state.time]+(lamp?1:0);
  sun.intensity=[1.49,1.3,.27][state.time]+(lamp?1.12:0)
  batch?.show(compact&&tier>0,sky,sun);
  return visible
 },dispose(){dead=true;batch?.dispose();release();group.clear();scene.remove(group,sky,sun)}}
}

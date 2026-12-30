// Traducción en memoria de la geometría del atlas. Conserva los muebles editados.
import {localBook} from './ambientes.mjs';
import {makeView} from './maqueta.mjs';
import {directions} from './movimiento.mjs';
import {line,point,bounds} from './trazo.mjs';

export function fromStudio({project,roomSet,edges,outlineM,posts,extrasM,library,loadGeo,bodyHeight}){
 const p={closed:true,ring:outlineM[0],voids:outlineM.slice(1),h:project.h,th:project.th,
   posts:posts.map(t=>[t.x,t.y,t.w,t.d,t.round])};
 const rooms=roomSet.filter(r=>r.flat?.[0]?.[0]?.length).map(r=>({
  ...bounds(r.flat[0][0]),shapes:r.flat,poly:r.flat[0][0],at:r.mark,n:r.node,size:r.area
 }));
 const find=r=>rooms.find(s=>s.n.id===r?.node?.id);
 const walls=[];
 for(const raw of edges){
  const pos=u=>raw.hb?raw.hb.pos(u):raw.axis==='h'?[u,raw.c]:[raw.c,u];
  if(raw.b-raw.a<.0001)continue;
  const r=find(raw.A),s=find(raw.B);if(!s&&!r)continue;
  const e=line(pos(raw.a),pos(raw.b),{r:r||s,s:r?s:null,holes:[]});
  if(raw.it!=='solid'&&raw.size>.005){
   const a=raw.start-raw.a,b=raw.end-raw.a,t=(a+b)/2;
   e.holes.push({kind:raw.it,a,b,t,p:point(e,t),width:b-a,sill:raw.sill,height:raw.height})
  }
  walls.push(e)
 }
 for(const [a,b] of extrasM)if(Math.hypot(a[0]-b[0],a[1]-b[1])>.001)walls.push(line(a,b,{holes:[]}));
 const g={box:bounds(p.ring),walls,rooms};
 const types={single:'bed',table:'dining',cab:'wardrobe',counter:'kitchen',sink:'basin',tub:'shower'};
 const items=[];
 for(const f of project.items){
  const r=roomSet.find(r=>r.node.id===f.room);
  if(!r||f.clash)continue;
  const model=Object.hasOwn(library,f.kind)?loadGeo(f.kind):null;
  const a=f.rot*Math.PI/180,w=f.w,d=f.d,W=Math.abs(w*Math.cos(a))+Math.abs(d*Math.sin(a)),D=Math.abs(d*Math.cos(a))+Math.abs(w*Math.sin(a));
  items.push({model,painted:f.painted,height:bodyHeight(f),lift:f.lift,room:f.room,x:r.x+f.x,z:r.y+f.y,w,d,W,D,a,type:types[f.kind]||f.kind,style:'natural',color:f.color})
 }
 return {g,p,items}
}

const buttons={wleft:'turnL',wright:'turnR',wback:'down',wfwd:'up'};
export function mountTour(data,roomId){
 const {g,p,items}=fromStudio(data);
 if(!g.rooms.length)throw Error('Planta vacía');
 const host=document.getElementById('vViewport'),studio=document.getElementById('vStudio');
 const el=document.createElement('div'),c=document.createElement('canvas'),badge=document.createElement('div'),map=document.createElement('canvas');
 el.className='hbVisit';c.className='hbCam';c.tabIndex=0;
 c.setAttribute('aria-label','Visita en 3D. Arrastra para mirar y usa las flechas o WASD para caminar.');
 el.style.cssText='position:absolute;inset:0;overflow:hidden;background:#e6ece9;z-index:2';
 el.append(Object.assign(document.createElement('style'),{textContent:'.hbVisit.hbQuiet>div:not(.hbExplorer),.hbVisit.hbQuiet>canvas:not(.hbCam){display:none}'}));
 c.style.cssText='width:100%;height:100%;display:block;cursor:grab;outline:none;touch-action:none';
 badge.style.cssText='background:#fffef9eb;position:absolute;top:14px;left:13px;border-radius:10px;padding:10px 14px;box-shadow:0 2px 9px #132f3017;color:#123931;max-width:51%;pointer-events:none;font:650 15px system-ui';
 map.style.cssText='background:#fffef9e8;position:absolute;top:14px;right:13px;border-radius:10px;padding:5px;width:min(22%,118px);height:auto;max-height:24%;object-fit:contain;cursor:pointer';
 el.append(c,badge,map);host.append(el);
 const cleanups=[],listen=(node,ev,cb,options)=>{node.addEventListener(ev,cb,options);cleanups.push(()=>node.removeEventListener(ev,cb,options))};
 let view,dead=false;
 const close=()=>{if(dead)return;dead=true;for(const f of cleanups)f();view?.destroy();el.remove()};
 const index=id=>Math.max(0,id?g.rooms.findIndex(r=>r.n.id===id):g.rooms.findIndex(r=>['live','day'].includes(r.n.kind)));
 try{
  view=makeView(c,null,localBook([data.project.unitName,data.project.tree?.id,data.project.source,data.outlineM]));
  const a=map.getContext('2d'),b=g.box,scale=216/Math.max(b.w,b.d);
  map.width=Math.round(b.w*scale)+14;map.height=Math.round(b.d*scale)+14;
  const layout=document.createElement('canvas'),floor=layout.getContext('2d');
  layout.width=map.width;layout.height=map.height;
  const transform=ctx=>ctx.setTransform(scale,0,0,scale,7-scale*b.x,7-scale*b.y);
  let current=-2;
  function paint(i,eye){
   if(current!==i){
    current=i;
    floor.resetTransform();floor.clearRect(0,0,layout.width,layout.height);transform(floor);
    for(const [j,r] of g.rooms.entries()){
     if(i===j)badge.textContent=r.n.name;
     for(const shape of r.shapes){
      floor.beginPath();for(const poly of shape){floor.moveTo(...poly[0]);for(const pt of poly)floor.lineTo(...pt);floor.closePath()}
      floor.fillStyle=i===j?'#b4e2ce':'#f9f8f2';floor.fill('evenodd');floor.strokeStyle='#40534c';floor.lineWidth=2/scale;floor.stroke()
     }
    }
   }
   a.resetTransform();a.clearRect(0,0,map.width,map.height);
   a.drawImage(layout,0,0);transform(a);
   a.translate(eye.x,eye.z);a.rotate(eye.yaw);
   a.beginPath();a.moveTo(15/scale,0);a.lineTo(-7/scale,-8/scale);a.lineTo(-7/scale,8/scale);a.closePath();a.fillStyle='#175744';a.fill()
  }
  view.build(p,g,items,true);view.walk(true,paint,index(roomId));
  const blocked=()=>studio.hidden||!!document.querySelector('dialog[open]')||studio.contains(document.activeElement)&&document.activeElement?.matches('input,select,textarea,[contenteditable=true]');
  const stop=()=>view.stop();
  listen(window,'blur',stop);
  listen(document,'visibilitychange',stop);
  listen(window,'keydown',e=>{
   const k=directions[e.key.toLowerCase()];if(e.composedPath()[0]?.matches?.('input,textarea')||!k||blocked()||e.ctrlKey||e.altKey||e.metaKey)return;
   e.preventDefault();e.stopPropagation();view.press(k)
  },true);
  listen(window,'keyup',e=>view.release(directions[e.key.toLowerCase()]),true);
  listen(map,'click',e=>{
   const r=map.getBoundingClientRect();
   const ratio=Math.min((r.width-10)/map.width,(r.height-10)/map.height);
   const x=b.x+b.w/2+(e.clientX-r.left-r.width/2)/ratio/scale,z=b.y+b.d/2+(e.clientY-r.top-r.height/2)/ratio/scale;
   const i=g.rooms.findIndex(r=>r.shapes.some(([outer,...holes])=>window.hbGeo.inside(outer,[x,z])&&!holes.some(h=>window.hbGeo.inside(h,[x,z]))));
   if(i>=0)view.jump(i)
  });
  const held=new Map(),timers=new Set();
  const tap=k=>{view.press(k);const id=setTimeout(()=>{if(!dead&&![...held.values()].some(t=>t.k===k))view.release(k);timers.delete(id)},120);timers.add(id)};
  const direction=e=>buttons[e.target.closest('[data-go]')?.dataset.go];
  listen(studio,'pointerdown',e=>{
   const k=direction(e);if(e.composedPath()[0]?.matches?.('input,textarea')||!k||blocked())return;
   const target=e.target.closest('button');
   e.preventDefault();target.setPointerCapture(e.pointerId);
   held.set(e.pointerId,{k,start:performance.now()});view.press(k)
  },true);
  listen(studio,'lostpointercapture',e=>{
   const info=held.get(e.pointerId);if(!info)return;
   held.delete(e.pointerId);
   if(performance.now()-info.start<75)tap(info.k);else view.release(info.k)
  },true);
  listen(studio,'click',e=>{
   const k=direction(e);if(!k)return;
   e.stopImmediatePropagation();e.preventDefault();if(e.detail===0)tap(k)
  },true);
  const observer=new MutationObserver(()=>{if(studio.hidden)close()});
  observer.observe(studio,{attributes:true,attributeFilter:['hidden']});
  cleanups.push(()=>{observer.disconnect();for(const t of timers)clearTimeout(t)});
  return {close,jump:id=>view.jump(index(id)),rooms:data.roomSet,get active(){return !dead}}
 }catch(e){close();throw e}
}

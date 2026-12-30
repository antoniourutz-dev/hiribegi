// Los ambientes guardan decisiones de acabado. Nunca contienen la geometría ni los identificadores del inmueble.
export const fabrics=['Original','Lino','Arcilla','Azul'];
export const paints=['Marfil','Arena','Salvia','Bruma','Teja'];
export const schemes=[
 {name:'Nórdico',floor:1,paint:0,fabric:1},
 {name:'Mediterráneo',floor:2,paint:1,fabric:3},
 {name:'Bosque',floor:3,paint:2,fabric:1}
];
const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
export function cleanLooks(data){
 if(!Array.isArray(data)||data.length>16)return [];
 const valid=[];
 for(const a of data){
  if(typeof a?.layout!=='string'||!/^v1-[a-z0-9]{2,18}$/.test(a.layout)||
    typeof a.title!=='string'||!a.title.trim()||a.title.length>32||!index(a.time,3)||
    !Array.isArray(a.rooms)||!a.rooms.length||a.rooms.length>64)continue;
  if(!a.rooms.every(r=>Array.isArray(r)&&r.length===5&&index(r[0],4)&&index(r[1],4)&&index(r[2],5)&&index(r[3],2)&&index(r[4],2)))continue;
  valid.push({layout:a.layout,title:a.title.trim(),time:a.time,rooms:a.rooms.map(r=>r.slice())})
 }
 return valid
}
export function lookupKey(data){
 let a=2166136261,b=5381;
 for(const ch of JSON.stringify(data)){
  const c=ch.codePointAt(0);a=Math.imul(a^c,16777619);b=(Math.imul(b,33)^c)>>>0
 }
 return 'v1-'+(a>>>0).toString(36)+b.toString(36)
}
export function layoutKey(g,style){
 // Las alternativas regeneradas pueden tener identificadores aleatorios.
 return lookupKey([style||'natural',g.rooms.map(r=>[r.n.kind,r.poly.map(([x,z])=>[Math.round(x*1000),Math.round(z*1000)])])])
}
export function takeLook(state){
 return {time:state.time,rooms:state.rooms.map(r=>[r.floor,r.fabric,r.paint||0,+r.light,+r.blind])}
}
export function applyLook(state,look){
 if(look.rooms.length!==state.rooms.length)return false;
 state.time=look.time;
 look.rooms.forEach(([floor,fabric,paint,light,blind],i)=>{
  Object.assign(state.rooms[i],{floor,fabric,paint,light:!!light,blind:!!blind})
 });
 state.rev++;
 return true
}
export function localBook(scope){
 const key='hiribegi:ambientes:'+lookupKey(scope);
 return {
  read(){try{return cleanLooks(JSON.parse(localStorage.getItem(key)))}catch{return []}},
  write(next){localStorage.setItem(key,JSON.stringify(next));return 'Guardado en este navegador'},
  label:'Solo en este navegador'
 }
}
export function collection(g,style,book){
 const layout=layoutKey(g,style);
 const all=()=>cleanLooks(book.read());
 const matches=a=>a.layout===layout&&a.rooms.length===g.rooms.length;
 const list=()=>all().filter(matches);
 const others=()=>all().filter(a=>!matches(a));
 function persist(next){
  const valid=cleanLooks(next);
  if(valid.length!==next.length)throw Error('No se pudo guardar. Revisa los datos del ambiente.');
  return book.write(valid)
 }
 return {list,others,label:book.label,
  save(state,name){
   const title=name.trim().slice(0,32);
   if(!title)throw Error('Escribe un nombre.');
   if(list().some(t=>t.title.toLowerCase()===title.toLowerCase()))throw Error('Elige otro nombre para conservar ambas versiones.');
   if(all().length>=16)throw Error('Hay 16 ambientes en el plano. Elimina uno antes de guardar otro.');
   return persist([{layout,title,...takeLook(state)},...all()])
  },
  remove(title,scope=layout){return persist(all().filter(a=>a.layout!==scope||a.title!==title))},
  pin(title){
   const a=list().find(s=>s.title===title);
   if(a)return persist([a,...all().filter(s=>s.layout!==layout||s.title!==title)])
  }
 }
}

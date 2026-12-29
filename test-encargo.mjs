import assert from 'node:assert/strict';
import {compute,rectangle,sample} from './web/trazo.mjs';
import {understand,dictation} from './web/encargo.mjs';
import {defaults} from './web/mediciones.mjs';
import {review,standard} from './web/habitabilidad.mjs';
import {design,inspect} from './web/diseno.mjs';

const read=s=>understand(s).target;
const sentence='Dos habitaciones, un cuarto de baño, cocina abierta y hasta setenta y cinco mil euros en doce semanas.';
const request={bed:2,bath:1,open:true,budget:75000,weeks:12};
assert.deepEqual(read(sentence),request);
assert.deepEqual(read('2 dormitorios un baño cocina abierta, 75.000 € y 12 semanas'),request);
assert.deepEqual(read('No quiero la cocina abierta. Dos baños, un aseo y teletrabajo, con puertas más anchas.'),
 {bath:2,wc:1,study:1,open:false,wide:true});
assert.deepEqual(read('Un despacho, gama alta, estilo natural, sin tirar tabiques, en tres meses, sin terraza.'),
 {study:1,level:'high',style:'natural',keep:true,weeks:13,noOutdoor:true});
assert.deepEqual(read('Sin despacho. Hasta 60000 euros.'),{study:0,budget:60000});
assert.equal(read('Dos dormitorios. Mejor tres dormitorios.').bed,3);
assert.ok(understand('Dos dormitorios. Mejor tres dormitorios.').warnings.length);
assert.ok(understand('Una piscina y una cocina con isla').warnings.length);

const input={value:''},button={setAttribute(){}},feedback={};
let rec,changes=0;
globalThis.window={isSecureContext:true,webkitSpeechRecognition:class{
 start(){rec=this;this.onstart()}
 stop(){this.onend()}
 abort(){this.aborted=true}
}};
const cancel=dictation(input,button,feedback,()=>changes++);
button.onclick();assert.equal(rec.lang,'es-ES');
rec.onresult({results:[[{transcript:'Dos'}]]});
rec.onresult({results:[[{transcript:sentence}]]});rec.onend();
assert.equal(changes,2);assert.deepEqual(read(input.value),request);
button.onclick();rec.onerror({error:'not-allowed'});
assert.match(feedback.textContent,/permiso/);assert.equal(input.readOnly,false);
button.onclick();cancel();assert.ok(rec.aborted);
rec.onresult({results:[[{transcript:'Tarde'}]]});assert.equal(input.value,sentence);
delete window.webkitSpeechRecognition;
dictation(input,button,feedback,()=>{});assert.ok(button.disabled);
delete globalThis.window;

const p=sample(),unchanged=structuredClone(p);
const answers=await design(p,request);
assert.equal(answers.length,3);assert.deepEqual(p,unchanged);
assert.equal(new Set(answers.map(o=>JSON.stringify(o.p.tree))).size,3);
for(const o of answers){
 assert.equal(o.audit.issues.length,0);
 assert.equal(o.match.length,0);
 assert.ok(o.audit.pending.length&&o.audit.connected&&o.items.length>0);
 assert.ok(o.audit.total<o.g.area&&o.audit.total>60);
 assert.deepEqual(o.p.ring,p.ring);assert.deepEqual(o.p.posts,p.posts);
 assert.deepEqual(o.p.holes.filter(h=>h.kind!=='door'),p.holes.filter(h=>h.kind!=='door'));
 const c=o.cost;
 assert.ok(c.lo<c.mid&&c.mid<c.hi&&c.from<c.to&&c.phases.length===4);
 assert.equal(c.mid,c.lines.reduce((a,l)=>a+l.cost,c.reserve));
}
assert.ok(!answers[0].risk);assert.ok(answers[1].risk);
const o=answers[0],prior=o.cost;
inspect(compute(p),o,request,{...defaults(),base:660,pace:50});
assert.ok(o.cost.mid>prior.mid&&o.cost.to>prior.to&&o.risk);
const noWindows=structuredClone(o.p);
noWindows.holes=noWindows.holes.filter(h=>h.kind!=='window');
assert.ok(review(noWindows,compute(noWindows)).issues.some(s=>s.includes('sin ventana')));
assert.equal(standard(2,true).day,30);
assert.ok(review(o.p,o.g,false,{noOutdoor:true}).issues.some(s=>s.includes('30 m²')));
const keep=await design(p,{...request,keep:true,style:'oliva'});
assert.ok(keep.every(x=>x.cost.q.make<.001&&x.cost.q.remove<.001));
assert.equal(keep[0].style,'oliva');

const family={bed:3,bath:2,open:true};
const tight=await design(p,family);
assert.equal(tight[0].audit.issues.length,0);
assert.deepEqual(tight[0].match,['dormitorios 2 de 3','baños 1 de 2']);
assert.ok(tight.some(o=>o.match.length===0&&o.audit.issues.length>0));
const big=rectangle(12,10);
big.holes=[2,6,10].map(x=>({kind:'window',width:1.55,p:[x,0]})).concat([
 {kind:'entry',width:1,p:[7.4,10]},{kind:'window',width:2.1,p:[2.8,10]},{kind:'window',width:1.6,p:[0,7]}
]);
const spacious=await design(big,family);
assert.ok(spacious.every(o=>!o.match.length&&!o.audit.penalty));
assert.deepEqual(p,unchanged);
console.log('Encargo, dictado, superficies, alternativas, límites y recálculo verificados.');

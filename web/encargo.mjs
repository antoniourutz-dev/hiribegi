const words={cero:0,un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100};
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/(\d)[. ](?=\d{3}\b)/g,'$1').replace(/\b[a-z]+\b/g,w=>Object.hasOwn(words,w)?words[w]:w).replace(/\b(\d0) y (\d)\b/g,(_,t,u)=>+t + +u).replace(/\b(\d+)\s*mil\b/g,(_,v)=>String(+v*1000));
export function understand(text){
 const s=normalize(text).replace(/\s+/g,' ').trim();
 const target={},warnings=[];
 function count(key,term,label){
  const found=[...s.matchAll(new RegExp('\\b(\\d{1,3}|sin|ningun|ninguna) (?:cuartos? de |habitaciones? de )?(?:'+term+')\\b','g'))];
  if(!found.length)return;
  const nums=found.map(m=>Number(m[1])||0);
  target[key]=nums.at(-1);
  if(new Set(nums).size>1)warnings.push('Varias cantidades de '+label+'. Se toma la última.');
 }
 count('bed','dormitorios?|habitacion(?:es)?|cuartos?(?! de bano)|alcobas?','dormitorios');
 count('bath','banos?','baños');
 count('wc','aseos?','aseos');
 count('study','despachos?|estudios?|oficinas?','despachos');
 if(/\b(?:sin|no quiero|quita(?:r)?|elimina(?:r)?) (?:el |1 )?(?:despacho|oficina|estudio)/.test(s))target.study=0;
 else if(target.study==null&&/despacho|teletrabaj|zona de trabajo|oficina/.test(s))target.study=1;
 if(/cocina|salon|comedor/.test(s)){
  if(/cocina (?:independiente|cerrada|separada)|separar.*cocina|cerrar.*cocina|\bno (?:quiero )?(?:1 |la )?cocina abierta|sin cocina abierta/.test(s))target.open=false;
  else if(/abiert[ao]|american[ao]|integr[ae]|unir|unid[ao]|conectad[ao]|abrir|juntar|diafan[ao]/.test(s))target.open=true
 }
 if(/accesibl|movilidad reducida|silla de ruedas|puertas (?:mas )?anchas/.test(s))target.wide=true;
 if(/(?:sin|no tengo|no tiene|no hay) (?:una? )?(?:terraza|balcon|espacio exterior)/.test(s))target.noOutdoor=true;
 if(/(?:sin|no quiero) (?:tirar|mover|derribar|modificar|cambiar|tocar) (?:los |las |la )?(?:muros|paredes|tabiques|distribucion)|(?:conservar?|mantener|manten) (?:la |los |las )?(?:distribucion|tabiques|paredes)/.test(s))target.keep=true;
 if(/econ[oó]mic|b[aá]sic|barat|sencill/.test(s))target.level='basic';
 else if(/alta gama|premium|lujo|calidad alta|gama alta|de alta calidad/.test(s))target.level='high';
 else if(/estandar|gama media|calidad media/.test(s))target.level='standard';
 if(/oliva|verde/.test(s))target.style='oliva';
 else if(/terracota|arcilla|calid[oa]/.test(s))target.style='arcilla';
 else if(/natural|nordic|madera clara/.test(s))target.style='natural';
 const euro=s.match(/(\d{3,7})\s*(?:€|euros?\b|eur\b)/)||s.match(/(?:presupuesto|tope|hasta|maximo|menos de|superar|pasar de)(?: de)?\s*(\d{4,7})\b/);
 if(euro)target.budget=+euro[1];
 const t=s.match(/(\d{1,3})\s*(semanas?|mes(?:es)?|dias?)\b/);
 if(t)target.weeks=Math.max(1,Math.floor(+t[1]*(t[2][0]==='m'?4.345:t[2][0]==='d'?1/7:1)));
 if(/piscina|ampliar.*fachada|garaje|escalera|chimenea|isla\b|vestidor|jacuzzi|suelo radiante|segunda planta|suite|local comercial|cambio de uso/.test(s)||!target.keep&&/derrib/.test(s)||!target.noOutdoor&&/terraza|balcon/.test(s))warnings.push('Hay peticiones fuera del modelo. Solo se aplican los criterios que ves aquí.');
 if(target.bed===0||target.bath===0||target.bed>5||target.bath>3||target.study>2||target.wc>2)warnings.push('Ese programa supera los límites del generador. Verás solo aproximaciones.');
 return {target,warnings}
}
export const euros=n=>Math.round(n).toLocaleString('es-ES')+' €';
export const levels={basic:'Básica',standard:'Media',high:'Alta'};
export function brief(t){
 const list=[];
 for(const [key,name] of Object.entries({bed:'dormitorio',bath:'baño',wc:'aseo',study:'despacho'}))
  if(t[key]!=null)list.push(t[key]+' '+name+(t[key]===1?'':'s'));
 if(t.open!=null)list.push(t.open?'Cocina abierta':'Cocina cerrada');
 if(t.keep)list.push('Conservar tabiques');
 if(t.wide)list.push('Puertas amplias');
 if(t.noOutdoor)list.push('Sin exterior · objetivo de estar +8 m²');
 if(t.style)list.push('Estilo '+t.style);
 if(t.budget)list.push('Hasta '+euros(t.budget));
 if(t.weeks)list.push('Hasta '+t.weeks+' semanas');
 if(t.level)list.push('Calidad '+levels[t.level].toLowerCase());
 return list
}
export function dictation(input,button,feedback,changed){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 let active=null,timeout;
 const end=()=>{clearTimeout(timeout);active=null;button.textContent='Dictar';button.setAttribute('aria-pressed','false');input.readOnly=false};
 const abort=()=>{const r=active;end();try{r?.abort()}catch{}};
 if(!Speech||!window.isSecureContext){
  button.disabled=true;
  feedback.textContent='Sin dictado en este navegador. Escribe o usa el micrófono del teclado.';
  return abort
 }
 button.onclick=()=>{
  if(active){try{active.stop()}catch{abort()}return}
  const before=input.value.trim();
  try{
   const r=active=new Speech();r.lang='es-ES';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   button.textContent='Detener';button.setAttribute('aria-pressed','true');input.readOnly=true;
   feedback.textContent='Esperando permiso del micrófono…';
   r.onstart=()=>{if(active===r)feedback.textContent='Escuchando… Puedes corregir el texto antes de generar.'};
   r.onresult=e=>{
    if(active!==r)return;
    const phrase=Array.from(e.results,v=>v[0].transcript.trim()).join(' ');
    input.value=[before,phrase].filter(Boolean).join(' ').slice(0,500);changed()
   };
   r.onend=()=>{if(active!==r)return;end();feedback.textContent=input.value!==before?'Dictado terminado. Revisa lo entendido.':'No se ha detectado voz. Vuelve a dictar o escribe.'};
   r.onerror=e=>{
    if(active!==r)return;
    end();feedback.textContent=({'not-allowed':'Sin permiso de micrófono.','no-speech':'No se ha detectado voz.','audio-capture':'No se ha encontrado micrófono.',network:'El servicio de dictado no está disponible.'})[e.error]||'No se pudo completar el dictado.';
    feedback.textContent+=' Puedes escribir el encargo.'
   };
   r.start();timeout=setTimeout(()=>{if(active===r){abort();feedback.textContent='Fin del dictado. Revisa el texto.'}},45000)
  }catch{abort();feedback.textContent='No se pudo activar el micrófono. Puedes escribir el encargo.'}
 };
 return abort
}

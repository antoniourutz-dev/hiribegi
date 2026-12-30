const fs=require('node:fs');
const js=fs.readFileSync('motor.cjs','utf8');
if (!js.includes('module.exports={econ:')) throw new Error('Vuelve a compilar el motor');
const source=js.slice(0,js.indexOf('module.exports='))+'\n'+fs.readFileSync('web/panel.js','utf8');
const out='dist';
fs.mkdirSync(out,{recursive:true});
const drawing=['plano.html','plano.css','plano.mjs','trazo.mjs','maqueta.mjs','nube.mjs','pulso.mjs','interior.mjs','muebles.mjs','visita.mjs','reforma.mjs','galeria.mjs','comparar.mjs','diseno.mjs','encargo.mjs','mediciones.mjs','habitabilidad.mjs','realismo.mjs','detalle.mjs','acabados.mjs','tramas.mjs','movimiento.mjs','recorrido.mjs','sofa.mjs','explorar.mjs','luz.mjs','equipamiento.mjs','persona.mjs','humano.mjs','paso.mjs','espacio.mjs','ambientes.mjs','sol.mjs','ritmo.mjs','visibilidad.mjs','textil.mjs','oclusion.mjs','continuidad.mjs','lote.mjs'];
const three=['three.module.min.js','three.core.min.js'];
if(fs.readdirSync(out).some(f=>![...drawing,...three,'GLTFLoader.mjs','BufferGeometryUtils.mjs','materiales','clip.mjs','licencias.txt','index.html','simulador.html','inicio.css','inicio.js','estilo.css','entrar.html','entrar.js','avisos.js','app.webmanifest','HiriBegi.svg','simbolo.svg','icono-192.png','icono-512.png','panel.js'].includes(f)))throw Error('Utiliza un directorio dist limpio.');
for(const name of drawing)fs.copyFileSync('web/'+name,out+'/'+name);
fs.writeFileSync(out+'/trazo.mjs',fs.readFileSync('web/trazo.mjs','utf8').replace("'polygon-clipping'","'./clip.mjs'"));
for(const name of three)fs.copyFileSync('node_modules/three/build/'+name,out+'/'+name);
const clip=fs.readFileSync('node_modules/polygon-clipping/dist/polygon-clipping.umd.min.js','utf8');
fs.writeFileSync(out+'/clip.mjs','const exports={},module={exports};\n'+clip+'\nexport default module.exports;');
fs.writeFileSync(out+'/licencias.txt',['three','polygon-clipping','splaytree','robust-predicates'].map(pkg=>{
 const dir='node_modules/'+pkg+'/';
 if(pkg==='splaytree')return pkg+'\n'+fs.readFileSync(dir+'Readme.md','utf8').split('## License').at(-1);
 return pkg+'\n'+fs.readFileSync(dir+fs.readdirSync(dir).find(x=>/^license/i.test(x)),'utf8');
}).join('\n\n'));
for (const name of ['index.html','simulador.html','inicio.css','inicio.js','estilo.css','entrar.html','entrar.js','avisos.js','app.webmanifest'])fs.copyFileSync('web/'+(name==='index.html'?'inicio.html':name==='simulador.html'?'index.html':name),out+'/'+name);
fs.copyFileSync('HiriBegi.svg',out+'/HiriBegi.svg');
const symbol=fs.readFileSync('HiriBegi.svg','utf8').replace(/<rect[^>]+\/>/,'').replace('0 0 96 96','6 6 84 84');
fs.writeFileSync(out+'/simbolo.svg',symbol);
for(const size of [192,512])fs.copyFileSync('web/icono-'+size+'.png',out+'/icono-'+size+'.png');
fs.writeFileSync(out+'/panel.js',source);
console.log('Cliente preparado. El inventario queda fuera de los archivos públicos.');

for(const [dir,load] of [['loaders','GLTFLoader'],['utils','BufferGeometryUtils']]){
 const file=fs.readFileSync('node_modules/three/examples/jsm/'+dir+'/'+load+'.js','utf8');
 fs.writeFileSync(out+'/'+load+'.mjs',file.replaceAll("from 'three'","from './three.module.min.js'").replace('../utils/BufferGeometryUtils.js','./BufferGeometryUtils.mjs'))
}
fs.mkdirSync(out+'/materiales',{recursive:true});
for(const f of ['dining_chair_02.glb','modern_coffee_table_01.glb','potted_plant_04.glb','large_grey_tiles.jpg','oak_wood_planks.jpg','patio.webp','ceramic_vase_02.glb'])
 if(f.endsWith('.glb'))fs.writeFileSync(out+'/materiales/'+f,require('./reducir.cjs')(fs.readFileSync('web/materiales/'+f),f));
 else fs.copyFileSync('web/materiales/'+f,out+'/materiales/'+f);

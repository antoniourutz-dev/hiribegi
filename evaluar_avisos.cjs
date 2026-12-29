// Proceso independiente de la interfaz. No necesita Chromium, cuentas ni paquetes de npm.
const fs=require('node:fs'),z=require('node:zlib');
const {evaluar}=require('./lib/calcular.cjs');
const {profile,feeds,today,vault}=JSON.parse(fs.readFileSync(0,'utf-8'));
const [locales,filas]=JSON.parse(z.gunzipSync(fs.readFileSync(__dirname+(vault?'/.privado':'')+'/inventario.gz')));
process.stdout.write(JSON.stringify(evaluar(profile,feeds,today,locales,filas)));

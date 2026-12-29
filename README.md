# HiriBegi · Vitoria-Gasteiz

[Entrar en HiriBegi](https://hiribegi.vercel.app/) · [Mapa y estudio 3D](https://hiribegi.vercel.app/atlas) · [Radar](https://hiribegi.vercel.app/radar) · [Simulador](https://hiribegi.vercel.app/simulador)

## Plataforma

La portada organiza los accesos por ciudad y barrios, vivienda y reforma, locales y negocio, compra y financiación. El área privada incluye el mapa, el visor por planta y puerta, edición de interiores, biblioteca e interpretación de planos, estudios de reforma, costes, ayudas, diagnósticos de compra y seguimiento de oportunidades.

El atlas y sus anexos se sirven desde el almacén privado de Supabase a través de funciones de Vercel. El repositorio público contiene el código de acceso, la interfaz de entrada y el motor de vigilancia. La edición completa y sus datos permanecen fuera del repositorio. Los interiores deducidos del inventario son hipótesis. Las fichas separan datos de la unidad y estadísticas de zona.

## Dibujar una vivienda

[Dibujar plano](https://hiribegi.vercel.app/plano) funciona sin iniciar sesión. Pulsa **Nuevo** y marca las esquinas en la cuadrícula. Vuelve al primer punto para cerrar la planta o empieza con un rectángulo de medidas conocidas. Usa **Tabique** para dividir una estancia de pared a pared, en horizontal o vertical. En **Editar** puedes asignar nombres y usos, cambiar las medidas y revisar los huecos. **Ver 3D** permite girar la maqueta y levantar las paredes. Las áreas del dibujo se miden entre ejes y pueden diferir de las superficies útiles del estudio.

El boceto se guarda en el navegador. Descarga el archivo JSON para hacer una copia. En el atlas, selecciona una vivienda, abre **Dibujar plano** y carga el boceto de la portada o abre el archivo. **Aplicar al estudio 3D** requiere confirmación. Permite generar muebles según el uso de cada habitación y sustituye la distribución de trabajo. Se puede deshacer dentro de esa sesión. Cada vivienda tiene su propio borrador. El visor del boceto admite fachadas oblicuas y varios huecos. El estudio admite un hueco por tramo principal horizontal o vertical y avisa si el modelo no se puede trasladar.

Ejecuta `npm run build` y `node test-plano.mjs` para comprobar los cálculos de geometría. La CSP incluye la firma del script del atlas con el adaptador de dibujo. Cuando se actualice el atlas o el adaptador, hay que recalcular la firma del script resultante de `hbPrepare` en la versión privada antes de desplegar.

## Simulador y alertas

- Simulador en el navegador para vivir, alquilar, abrir un negocio, transformar un local o plantear una vivienda con taller. Calcula la inversión, el margen de compra y el efecto de un 10 % más de obra y tres meses de retraso.
- Consulta de los últimos cinco días de [sumarios del BOE](https://www.boe.es/datosabiertos/api/api.php) y enlaces a los expedientes. La búsqueda se centra en el órgano anunciante de Vitoria. Puede omitir bienes ubicados aquí que tramita otro juzgado. El sumario no identifica de forma fiable el bien, el precio ni la puja.
- Lector local del fichero privado de HiriBegi. El inventario se procesa en memoria y no se envía al servidor. Los precios iniciales son un supuesto de cálculo.
- Proceso de vigilancia independiente para carteras autorizadas, avisos privados y fuentes oficiales. El correo saliente se activa de forma expresa. No puja ni compra.

## Ejecutar y desplegar

Con Node.js 20 o posterior, ejecuta `node preparar_web.cjs`. Para probar el simulador estático, usa `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`. En este modo la consulta de sumarios se sustituye por un enlace de consulta manual. Para habilitar la función Python en desarrollo utiliza Vercel CLI con `vercel dev`. Puedes comprobar sus datos por separado con `python3 -c "from api.anuncios import summary; print(summary())"`.

Vercel compila la interfaz en `dist` y ejecuta las funciones de `api/`. La compilación estática permite revisar la portada y simulador.html. El área privada requiere configuración en producción. No publiques los ficheros privados del atlas, los mensajes, los filtros ni las claves. La versión web funciona sin acceder a ninguna cuenta.

## Configurar la vigilancia

Consulta [la guía de fuentes, seguridad y alertas](Vigilancia.md). El proceso alternativo en GitHub Actions se entrega desactivado. La producción utiliza Vercel Cron. Requiere Python 3.10+, Node.js 20+ e inventario autorizado. Para revisar el motor y los conectores con mensajes ficticios ejecuta `npm ci`, `npm test` y `python3 verificar_publico.py`.

## Alcance

Los máximos son orientativos. Contrasta los impuestos, el coste de obra, el valor de salida, la renta y los plazos. Para los locales, el cálculo de conversión es un supuesto económico fechado el 29 de diciembre de 2026. Revisa la norma aplicable, la fachada, el uso, la habitabilidad y el régimen de protección antes de tomar decisiones. [Expediente municipal de referencia](https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u31039bda_1a19baaac1a__68ba).

Basado en datos de la [Agencia Estatal Boletín Oficial del Estado](https://www.boe.es/). La elaboración es propia. Prevalecen las publicaciones oficiales, sus correcciones y los documentos del lote.

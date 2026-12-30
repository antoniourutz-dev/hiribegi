# HiriBegi · Vitoria-Gasteiz

[Entrar en HiriBegi](https://hiribegi.vercel.app/) · [Mapa y estudio 3D](https://hiribegi.vercel.app/atlas) · [Radar](https://hiribegi.vercel.app/radar) · [Simulador](https://hiribegi.vercel.app/simulador)

## Plataforma

La portada organiza los accesos por ciudad y barrios, vivienda y reforma, locales y negocio, compra y financiación. El área privada incluye el mapa, el visor por planta y puerta, edición de interiores, biblioteca e interpretación de planos, estudios de reforma, costes, ayudas, diagnósticos de compra y seguimiento de oportunidades.

El atlas y sus anexos se sirven desde el almacén privado de Supabase a través de funciones de Vercel. El repositorio público contiene el código de acceso, la interfaz de entrada y el motor de vigilancia. La edición completa y sus datos permanecen fuera del repositorio. Los interiores deducidos del inventario son hipótesis. Las fichas separan datos de la unidad y estadísticas de zona.

## Dibujar una vivienda

[Dibujar plano](https://hiribegi.vercel.app/plano) funciona sin iniciar sesión. Pulsa **Nuevo** y marca las esquinas o usa **A mano** y traza el perímetro de una vez. Termina cerca del inicio. Ajusta el suavizado y revisa la propuesta antes de pulsar **Usar contorno**. Corrige las cotas con una medida conocida. Al aceptar el contorno se activa el dibujo interior. En un plano comenzado, pulsa **Interior a mano**.

Dibuja los tabiques de uno en uno. El reconocimiento geométrico prolonga las líneas hasta las paredes de cada estancia. Una raya corta sobre una fachada indica una ventana. Para las puertas, dibuja el arco sobre una pared o deja un espacio entre dos trazos consecutivos alineados. Usa los modos manuales para marcar el tipo antes del trazo. Cada trazo válido se puede deshacer. El uso de cada habitación se propone por tamaño, ventanas y conexiones. Corrígelo en la lista antes de aceptar. No se interpretan textos manuscritos ni muros curvos.

## Reformas amuebladas

[Reformas 3D](https://hiribegi.vercel.app/plano#reformas) genera tres vistas sobre el mismo perímetro. Prueba a retirar un tabique, separar un despacho, ajustar las divisiones o ampliar puertas. Si la planta no permite otras divisiones, las opciones restantes son de interiorismo y se identifican como tales. Se indican los pasos propuestos para comunicar estancias y las limitaciones detectadas. Las sugerencias requieren comprobar la estructura, instalaciones, recorridos y normativa.

**Aparición mágica** anima las piezas por turnos. Puedes ocultarlas, repetir el efecto o desactivarlo. La preferencia de movimiento reducido del dispositivo tiene prioridad.

### Visita interior

[Entra en la vivienda](https://hiribegi.vercel.app/plano#visita) para recorrer el borrador local o la planta de ejemplo a pantalla completa. En una reforma, pulsa **Entrar en la vivienda** y **Ampliar**. Usa **Ver panel** para saltar a otra estancia y **Maqueta** para salir. Arrastra para mirar, usa la rueda para avanzar, las flechas para caminar y girar o las teclas WASD para caminar y desplazarte lateralmente. En una pantalla táctil, arrastra el mando circular con el pulgar izquierdo y mueve la vista con el derecho. El recorrido del mando regula la velocidad. En **Vista** puedes recuperar las flechas. La cámara evita tabiques, pilares y armarios altos. En primera persona puedes atravesar muebles bajos para facilitar la inspección.

- **Vista** permite elegir primera persona, tercera persona con un personaje articulado, gran angular o vista desde arriba. Puedes elegir la velocidad de paseo, normal o rápida, centrar la mirada y ocultar los controles. **Mostrar controles** recupera los menús. En WebGL, **Verticales rectas** corrige la perspectiva cerca del horizonte en primera persona y gran angular. Toca una estancia desde arriba para entrar. En tercera persona la cámara se acerca a la espalda ante obstáculos y se limita el paso por los muebles bajos. **Descargar foto sin controles** crea un JPEG del encuadre actual, con detalle alto y hasta 2048 píxeles en el lado largo.
- **Luz** ofrece día, atardecer y noche. Puedes encender la luz de cada habitación y bajar las persianas. La noche empieza con las luces encendidas.
- **Casa** permite abrir y cerrar puertas, elegir suelo, pintura y tapicería por estancia o extender los acabados a la vivienda. En WebGL, toca una puerta, un plafón, una ventana, un sofá, una pared o el suelo. **Ver original** compara la combinación con los acabados iniciales desde la misma cámara.
- **Estilos** permite probar tres combinaciones y guardar hasta 16 ambientes por plano. Elige un nombre y pulsa **Guardar ambiente**. Guarda acabados, momento del día, luces y persianas. Las puertas y la cámara son temporales. Selecciona **Usar al entrar** para recuperar una combinación al abrir esa misma distribución con su acabado base. Los cambios de geometría pueden impedir la coincidencia.

En **Vista → Tercera persona**, arrastra para girar la cámara alrededor del personaje. Al caminar se orienta hacia el desplazamiento. Si inviertes la marcha, primero pivota y luego acelera. El sistema calcula las pisadas en el plano, la flexión de cada rodilla y la compensación de cadera y hombros. La animación es procedural. En pasos estrechos la cámara se acerca y suaviza el cambio de altura. La opción de movimiento reducido del dispositivo desactiva el ciclo de marcha.

En el editor se incluye la combinación en el borrador local y en el JSON del plano. Si tienes un proyecto vinculado, también se sincroniza con Supabase. Comprueba el estado en **Proyectos**. Para recuperar un proyecto en otro equipo, ábrelo desde ese menú. La visita directa del atlas usa solo el almacenamiento de ese navegador. Los ambientes no alteran las mediciones ni los presupuestos.

La visita del editor y la del atlas comparten el visor. Al preparar el plano se estima la luz indirecta en una cuadrícula con difusión entre estancias a través de los huecos. Las persianas y las luces modulan cada estancia. No se recalculan los rebotes al cerrar puertas. La escena usa sombras de contacto, rugosidad, metalicidad, microrrelieve y sombreado GGX. En reposo se obtiene un reflejo aproximado del suelo con una segunda cámara de menor resolución. Una cámara ortográfica genera sombras de los huecos y volúmenes del mobiliario al cambiar la hora, las puertas o las persianas. Al detenerte, otra pasada calcula las sombras de contacto de las superficies próximas según su profundidad. Las ventanas iluminan de forma direccional y hay focos locales en cocina, mesa y mesilla. La posición del sol es ilustrativa. El paisaje exterior se generó para la simulación y no corresponde a una dirección real.

En WebGL 2, el visor sigue la carga gráfica y limita los fotogramas pendientes sin bloquear los controles. Calcula qué piezas se ven a través de puertas y huecos. Durante el paseo regula la resolución, la geometría de los tejidos y el sombreado en cinco niveles. Los equipos con suficiente margen mantienen los modelos detallados al andar. Los textiles son elementos visuales y no modifican las mediciones del plano. En **Vista → Detalle al parar** elige *Ligero* para mantener esa representación o *Alto* para recuperar el detalle tras cada movimiento. Si falla la descarga del mobiliario, permanecen las piezas ligeras. Sin WebGL 2 se utiliza una proyección básica con cámaras, iluminación simplificada y puertas desde el menú.

En **Vista → Calidad al caminar**, *Auto* se adapta al dispositivo. *Fluida* limita el sombreado y la resolución al caminar. *Máxima* conserva la geometría completa y los materiales físicos, con mayor consumo gráfico. Si hay margen se aprovecha el color de la última vista detallada en las superficies cuya profundidad coincide. Los reflejos y las sombras de contacto se vuelven a calcular al parar. En el móvil, la mesa de centro, el jarrón, la planta y las sillas pueden compartir un dibujo con sus texturas y menos triángulos. Los originales permanecen en la vista de detalle.

En automático, las subidas de resolución se aplican tras una pausa. Los descensos siguen disponibles ante una sobrecarga. Al caminar con el perfil más ligero y los modelos cargados se reutiliza el cálculo diurno de la vivienda. El cambio de hora, las persianas y los acabados personalizados activan el sombreado dinámico.

Tras al menos 16 intervalos en movimiento, **Vista** muestra la frecuencia estimada de dibujo y el percentil 95 de los últimos 120 intervalos como máximo. Una cifra menor en milisegundos indica menos esperas. Se calcula en el dispositivo para la misma cámara y ajuste. No mide la presentación física del panel. No se guarda ni se envía al servidor.

Recursos locales de Poly Haven bajo [CC0](https://polyhaven.com/license) en esta visita

- [Sofa 02](https://polyhaven.com/a/sofa_02) de Kirill Sannikov, optimizado.
- [Dining Chair 02](https://polyhaven.com/a/dining_chair_02), [Modern Coffee Table 01](https://polyhaven.com/a/modern_coffee_table_01), [Ceramic Vase 02](https://polyhaven.com/a/ceramic_vase_02) y [Potted Plant 04](https://polyhaven.com/a/potted_plant_04).
- [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks) y [Large Grey Tiles](https://polyhaven.com/a/large_grey_tiles).

El resto de las texturas se genera localmente. Los modelos privados del atlas solo se cargan dentro de la sesión correspondiente.

**Usar propuesta** sustituye el borrador tras confirmar. La distribución y la paleta se guardan con el plano y el mobiliario se genera de nuevo al abrirlo. Si el proyecto ya está vinculado a Supabase, el cambio se sincroniza. Mientras comparas alternativas, el plano original queda intacto.

Con **Tabique**, arrastra en cualquier dirección dentro de una estancia o introduce los grados desde la horizontal y toca un punto. El tabique llega de pared a pared. **Puerta** permite marcar entradas o pasos interiores y **Ventana** abre huecos en la fachada. Puedes repetir sobre un mismo tramo. En **Editar** puedes mover las esquinas y los huecos, girar tabiques, cambiar anchos, usos y nombres. La maqueta se actualiza al dibujar. **Ver 3D** permite ampliarla y cambiar la altura de corte.

El borrador se guarda en el navegador. Descarga una copia JSON o entra en **Proyectos** con el acceso privado de HiriBegi. El primer guardado en Supabase es manual. Al guardar o abrir un proyecto, los cambios se sincronizan durante la edición. Al recargar o cambiar de dispositivo, abre el proyecto desde la lista para reanudar la sincronización. En caso de conflicto, conserva una copia o vuelve a abrir la versión de la nube. El espacio es común para quienes tengan la clave privada. Cerrar sesión conserva el borrador local.

La función `api/proyectos.js` cifra el nombre y la geometría del plano antes de enviarlos a Supabase. Se requieren las políticas privadas de HiriBegi y la migración `infraestructura/planos.sql`. El guardado incluye estancias, huecos y pilares. Los datos del atlas y los muebles del estudio quedan fuera del plano.

En el atlas, selecciona una vivienda, abre **Dibujar plano** y carga el proyecto, el archivo o el boceto de la portada. **Aplicar al estudio 3D** requiere confirmación. Permite generar muebles según el uso de cada habitación y sustituye la distribución de trabajo. Se puede deshacer dentro de esa sesión. Las áreas del dibujo se miden entre ejes y pueden diferir de las superficies útiles del estudio. Los modelos con tabiques oblicuos o huecos múltiples se editan en **Dibujar plano** y requieren comprobación técnica independiente.

Ejecuta `npm run build` y `node test-plano.mjs` para comprobar los cálculos de geometría. La CSP incluye la firma del script del atlas con el adaptador de dibujo. Cuando se actualice el atlas o el adaptador, hay que recalcular la firma del script resultante de `hbPrepare` en la versión privada antes de desplegar.

## Pedir una reforma por voz o texto

[Pide tu reforma](https://hiribegi.vercel.app/plano#disenar) abre el diseñador sobre el borrador local o la planta de ejemplo. Prueba «Quiero dos dormitorios, un baño y cocina abierta al salón. Hasta 75.000 euros en doce semanas». Revisa los criterios detectados antes de generar. También puedes indicar «sin tocar tabiques», «sin terraza», «un despacho», «puertas amplias», una gama de acabados y un ambiente natural, oliva o arcilla.

El intérprete utiliza reglas en castellano y solo aplica los criterios mostrados. El dictado depende del navegador y puede enviar el audio a su proveedor de reconocimiento. HiriBegi no graba la voz ni guarda el texto del encargo. Si el dictado falla, escribe o utiliza el micrófono del teclado.

Las alternativas respetan el contorno, los pilares y los huecos exteriores dibujados. Se prueban cambios de uso, ajustes locales y repartos por bandas en varias orientaciones. Los resultados parciales indican qué se ha sacrificado. Si faltan variantes, se distingue el cambio de acabado sobre la misma distribución. **Ver original** permite comparar sin sustituir el plano.

**Habitabilidad** muestra incidencias y comprobaciones pendientes para vivienda existente en Euskadi. Toma como referencia el [anexo I del Decreto 80/2022](https://www.euskadi.eus/bopv2/datos/2022/09/2203803a.pdf#page=29) y las [aclaraciones de rehabilitación](https://www.euskadi.eus/web01-ejeduki/es/contenidos/informacion/aplica_dec_habit_faq2/es_def/index.shtml). Estima superficies útiles descontando medio muro y pilares, ensaya figuras alineadas con los ejes, comprueba los huecos dibujados y recorre las conexiones entre estancias. El régimen de aplicación, la estructura, la ventilación, los pasos libres reales y las licencias necesitan revisión técnica. No certifica cumplimiento ni evalúa cambios de uso.

**Coste y plazo por partidas** estima una reforma integral en Vitoria con precios de referencia de 2026. La gama media es la inicial. El modelo mide tabiques y equipamiento y estima traslados por proximidad. Los márgenes son hipótesis, no intervalos estadísticos. Quedan fuera IVA, honorarios, tasas, refuerzos, ventanas y muebles sueltos. El plazo expresa obra efectiva sin proyecto, permisos ni esperas de suministro. Al editar precios y ritmo se recalculan las tres propuestas de la sesión. Al aceptar se guarda solo la distribución y su ambiente. El encargo y las tarifas se descartan al cerrar el comparador.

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

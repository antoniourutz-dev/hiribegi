# HiriBegi en producción

La web está configurada para revisar las fuentes cada tres horas mediante Vercel Cron. El horario usa UTC. Entra en **Mi radar → Vigilancia** para guardar tus criterios, pausar el proceso y activar avisos en cada dispositivo. El permiso de notificaciones es individual. Los avisos envían un recuento. Los detalles quedan en el área privada. La entrega depende del navegador y del sistema operativo. Si la entrega a un dispositivo falla, revisa el historial en el radar.

El vigilante lee la última selección que se haya guardado en la nube. El presupuesto, los precios y las confirmaciones de una sesión del navegador se envían al pulsar **Guardar criterios y activar**. Los planos y otros proyectos personales continúan en el navegador. La edición es de un solo espacio privado compartido por los dispositivos autorizados. No compartas la clave con terceros.

El almacén de producción utiliza dos tablas de Supabase con acceso limitado por políticas RLS y datos cifrados. No se usa la clave de servicio del proyecto. Las sesiones de Vercel usan una cookie segura y caducan en 30 días. Las variables privadas del servidor figuran en las llamadas a env del código. No las subas al repositorio, ni incluyas el atlas o el inventario en dist. El flujo de GitHub Actions y la plantilla SQL de Storage son alternativas para una instalación independiente. No ejecutes ambas programaciones a la vez.

Solo se consultan ofertas de portales o carteras privadas cuando se conecta un origen autorizado. En Vercel puedes configurar las variables de entrada IMAP y HIRI_PROVEEDORES de la guía. El correo saliente se ofrece en el proceso local y en el flujo alternativo, no en la configuración de Vercel.

## Alternativas de instalación

# Vigilancia de HiriBegi

## Cómo recibir avisos al cerrar la aplicación

Hay dos formas de ejecutar el vigilante. Utiliza una sola por buzón y perfil para evitar duplicados. Cerrar el HTML o desplegar el simulador en Vercel no inicia ningún proceso. La activación es explícita.

**En un equipo encendido**. Utiliza el paquete privado. Abre el radar con el servidor local y pulsa **Vigilancia → Guardar criterios y activar**. Puedes cerrar la pestaña. La terminal debe permanecer abierta. Las fuentes oficiales y el catálogo HTTPS se consultan al arrancar y cada seis horas. El correo se revisa cada 15 minutos. El proceso comprueba los cambios en los CSV cada 30 segundos. Vuelve a guardar tras cambiar tus criterios. El registro privado guarda hasta 1.000 eventos. Si el sistema operativo lo permite, aparece un aviso de escritorio con el recuento. El envío por correo es opcional.

**Con el ordenador apagado**. El proceso programado en GitHub Actions ejecuta `python3 vigilante.py --nube` cada tres horas, al minuto 17, cuando esté activado. El inventario, los criterios y el registro de entregas residen en un depósito privado de Supabase Storage. Los secretos del entorno se utilizan únicamente durante la ejecución. El horario depende de [la programación de GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) y puede retrasarse. Revisa los límites y costes del plan antes de activarlo. No hay garantía de detección inmediata.

## Canales y permisos

| Canal | Entrada automatizada | Qué requiere comprobación |
| --- | --- | --- |
| [Idealista](https://www.idealista.com/ayuda/articulos/como-recibir-alertas-de-busquedas-en-tu-email/) | Avisos privados de búsquedas propias. Se puede [solicitar Search API](https://developers.idealista.com/access-request). | Faltan la aprobación, las condiciones comerciales y el adaptador específico de la cuenta. No se recorre el catálogo. Consulta las [condiciones](https://www.idealista.com/ayuda/articulos/terminos-y-condiciones-generales-de-idealista/). |
| [Fotocasa](https://ayuda.fotocasa.es/hc/es/articles/31569883716637-Crear-mis-alertas) | Alertas de búsqueda por correo. | No se ha acreditado una API abierta de lectura de todos los anuncios. Una integración de publicación no autoriza a reutilizar el inventario. |
| Bancos y gestores | Búsquedas guardadas donde existan, como [Servihabitat](https://www.servihabitat.com/es/faqs) y [Aliseda](https://www.alisedainmobiliaria.com/). Importación de CSV autorizado, local o por HTTPS. | Cada entidad debe autorizar el uso previsto. La presencia de un gestor no demuestra la titularidad bancaria. No se garantiza cobertura de todos los bancos. |
| [BOE](https://www.boe.es/datosabiertos/api/api.php) | Sumarios diarios y documentos XML. Filtro por Vitoria o Gasteiz en el título. Recoge identificadores SUB y permite abrir cada anuncio. | Revisa bien, lote, derechos, ocupación, puja vigente, cargas, depósito, suspensión y cierre en el [portal](https://subastas.boe.es/). La sede judicial no identifica el municipio del inmueble. No se extrae el contenido de las sesiones del portal. |
| [Álava](https://web.araba.eus/es/diputacion-foral/boletin-oficial-anuncios/subastas), [Ensanche 21](https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u_63bbbc03_1648793fbea__7f50) y [Hacienda](https://www.hacienda.gob.es/es-ES/Paginas/Sindicacion.aspx) | Lectura de convocatorias públicas, procedimientos abiertos y dos canales RSS. | No se convierten tasaciones, participaciones de parcelas u opciones de compra en ventas de pleno dominio. La estructura de las páginas puede cambiar. |

El uso privado de avisos y la redistribución comercial tienen condiciones distintas. Verifica los permisos del proveedor antes de importar o reutilizar datos. No hay acuerdos comerciales ni claves de portales incluidas. No se descarga ninguna fotografía, descripción ni página de anuncio de estos portales.

## Entrada de ofertas

1. Crea una búsqueda de compraventa de viviendas y otra de locales en Vitoria-Gasteiz por cada fuente. Selecciona recibir correos. Usa un buzón dedicado y una regla que mueva solo esas notificaciones a la carpeta **HiriBegi**. Filtra el correo no autenticado desde el proveedor. El remitente visible por sí solo no acredita autenticidad.
2. Configura `HIRI_IMAP_HOST`, `HIRI_IMAP_USER` y `HIRI_IMAP_PASSWORD`. Se abre la carpeta en modo de lectura por TLS en el puerto 993. Se examinan los últimos 80 mensajes, con límite de 2 MB por mensaje. No se admite INBOX ni se descargan imágenes remotas. Se requiere un proveedor que permita acceso IMAP con contraseña de aplicación. Si solo ofrece OAuth, utiliza la importación de ficheros EML hasta incorporar su autorización. En local puedes guardar hasta 250 ficheros EML en `entradas/`.
3. Los filtros reconocen dominios de Idealista, Fotocasa, Servihabitat, Aliseda, Solvia, Diglo y BOE. Los formatos reales pueden variar. El lector conserva una pista para revisión si detecta un resumen, un enlace de seguimiento o varios importes. La vinculación exige identificar la unidad completa y comprobar la oferta. Para un correo de BOE se revisa la ficha oficial. Las pruebas utilizan mensajes sintéticos.
4. Si existe un acuerdo de datos, usa [la plantilla](entradas/plantilla.csv). Guarda CSV de otro nombre en `entradas/` o define localmente `proveedores.json` como lista JSON de objetos con `nombre` y `url` HTTPS de confianza. En la nube usa el secreto `HIRI_PROVEEDORES` con esa misma lista. No uses URL de páginas de anuncios. El conector requiere un fichero CSV completo autorizado, UTF-8, hasta 4 MiB y 15.000 filas activas. No sigue redirecciones.

Usa separador de punto y coma, fechas AAAA-MM-DD, precios en euros sin separador de miles, y los siguientes valores.

| Campo | Valores |
| --- | --- |
| id, tipo, referencia | Identificador estable y único del proveedor, venta / activo / subasta, referencia de unidad de 20 caracteres. Sin referencia debe confirmarse en el radar privado. |
| direccion, precio, fecha, fin, url | Dirección, precio solicitado o salida, fecha comprobada, fin obligatorio para subastas y enlace HTTPS. |
| cargas, pleno, estado | Euros conocidos de cargas adicionales, si / no / pendiente para pleno dominio y activa / vendida / retirada / adjudicada para estado. Deja las cargas vacías si se desconocen. |
| inmueble, regimen | vivienda / local y libre / protegida / pendiente. Los locales admiten régimen vacío. |

## Criterios de alerta

Se aplica un límite por escenario. Se descuentan obra, contingencias, honorarios, impuestos de obra, gastos fijos, cargas y coste del plazo. El remanente se divide entre uno más el porcentaje de gastos de compra y el coste proporcional de la financiación. Se redondea el máximo a la baja a euros enteros. El precio debe ser estrictamente inferior. Una simulación económica favorable no acredita viabilidad urbanística, adjudicación o valor de tasación.

Para viviendas se comparan presupuesto y valor final con margen, o presupuesto y renta anual neta capitalizada con margen. Una vivienda protegida queda excluida. El régimen desconocido exige confirmación. Para locales se separan negocio, cambio de uso y vivienda con taller. Las cargas del anuncio se suman a las derramas personales. Evita contabilizarlas dos veces.

Se bloquean importes antiguos, vencidos o de fuente fallida. Una venta se contrasta en siete días y la salida de una subasta se comprueba hoy o ayer con fecha de acto futura. La confirmación manual dura hasta siete días si el precio y las cargas se mantienen. El interruptor de novedades en revisión decide si se incluyen los anuncios sin identificar. Los avisos ya enviados se recuerdan 90 días por inmueble, uso, precio y cargas. Cambiar el precio puede generar otro aviso. Cada envío agrupa hasta 40 novedades. Los envíos fallidos se reintentan. Si la entrega se acepta y después falla el guardado del registro, el siguiente intento puede repetir el correo.

## Entrega SMTP y vigilancia en la nube

Configura las variables en el sistema local o en los secretos del entorno protegido **vigilancia** de GitHub. Nunca introduzcas contraseñas en el navegador, en un commit ni en una incidencia. Solo se admite un destinatario.

- `HIRI_SMTP_HOST`, `HIRI_SMTP_USER`, `HIRI_SMTP_PASSWORD`, `HIRI_DESTINO`. SMTP con TLS implícito, puerto 465. Son opcionales `HIRI_SMTP_DESDE` y `HIRI_SMTP_PORT`. En el equipo activa expresamente `HIRI_ENVIAR=SI` si quieres correo. El trabajo programado requiere SMTP.
- En Supabase reserva el bucket privado **hiribegi** y una cuenta de proceso con permisos mínimos. Revisa antes las políticas aplicables a toda cuenta autenticada del proyecto. Usa la [plantilla de políticas](infraestructura/permisos.sql) tras sustituir el identificador de cuenta. Verifica denegación para usuarios ajenos y lectura limitada para la cuenta del proceso. [Documentación de acceso](https://supabase.com/docs/guides/storage/security/access-control).
- Carga en el bucket `inventario.gz` del paquete privado, `perfil.json` con los criterios exportados, y `avisados.json` con el contenido inicial `{}`. Solo este último admite escritura por el proceso. La cuenta no debe tener permisos sobre otras aplicaciones. No uses una clave de servicio ni una clave secreta de proyecto. Si ya hay datos, conserva el registro de avisos.
- Configura `HIRI_SB_URL`, `HIRI_SB_PUBLICA` (clave publicable), `HIRI_SB_USUARIO`, `HIRI_SB_PASSWORD`, `HIRI_SB_UID` y `HIRI_INVENTARIO_SHA256` con la huella SHA-256 del fichero comprimido. Puedes calcularla en PowerShell mediante `(Get-FileHash -Algorithm SHA256 inventario.gz).Hash`. El vigilante comprueba la huella antes de leer el inventario.
- Protege la rama principal y limita el entorno de GitHub Actions a esa rama. Revisa cualquier cambio de código antes de habilitar los secretos. Define la variable de repositorio `HIRI_ACTIVO` con valor `SI` únicamente cuando hayas completado las comprobaciones. Ejecuta una primera revisión manual en Actions. Para detener revisiones futuras cambia la variable a `NO`. No se guarda el inventario como artefacto ni en caché pública.

La web pública solo sirve la simulación y los avisos judiciales. No muestra la bandeja privada. Para cambiar el perfil en la nube sustituye el fichero privado de criterios. La configuración de un único usuario necesita aislamiento adicional antes de ofrecer cuentas multiusuario.

Basado en datos de la [Agencia Estatal Boletín Oficial del Estado](https://www.boe.es/).

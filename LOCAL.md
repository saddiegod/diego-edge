# Diego local

Abre https://diego-edge.vercel.app en Safari. Pulsa Compartir → Añadir a pantalla de inicio. Abre el icono con internet una vez para que la PWA guarde sus recursos. Registra y restaura datos desde ese mismo icono. Safari, otros navegadores, el Preview y cada teléfono pueden tener almacenamientos independientes.

## Copia y traslado

En Más → Respaldos → Exportar respaldo, guarda el JSON en Archivos y conserva una segunda copia privada. Incluye registros, correcciones, historial importado y preferencias guardadas. El archivo contiene información privada sin cifrar. No contiene formularios sin guardar. El almacenamiento local puede perderse por limpieza, desinstalación, pérdida del dispositivo o falta de espacio.

En el destino, abre Más → Respaldos → Importar respaldo, elige el archivo y confirma. Se comprueba la integridad de las copias locales, se omiten registros idénticos y se rechazan conflictos antes de escribir. Verifica el saldo, las últimas entradas y las notas antes de descartar cualquier copia. Haz un respaldo antes de cada traslado. Evita editar dos copias en paralelo.

## Datos anteriores

Si tienes el JSON de Configuración de la rama anterior, impórtalo directamente. Los registros que ya no tienen pantalla propia se conservan en la exportación. Si solo usabas la versión antigua de producción, entra como propietario en el proyecto original de Supabase, abre SQL Editor → New query y pega el contenido de supabase/export-local.sql. Cambia TU_CORREO por el correo anterior dentro de las comillas, pulsa Run y verifica que devuelve una sola fila. Exporta los resultados como JSON o guarda el contenido íntegro de la celda diego como archivo .json. Impórtalo en un espacio vacío antes de definir el capital inicial. La consulta lee sesiones, hábitos y capital del usuario elegido. No modifica tablas. Si no tienes acceso al proyecto original, recupera ese acceso antes de intentar exportarlo.

La aplicación no consulta la nube. Una instalación vacía no indica que se haya borrado el historial anterior. No hay bloqueo interno ni sincronización. Cualquier persona con acceso al navegador abierto puede leer los datos.

## Comprobación

Ejecuta npm ci, npm test, npm run lint y npm run test:browser con Chromium de Playwright disponible. PLAYWRIGHT_CHROMIUM_EXECUTABLE permite indicar otro binario. La prueba de navegador verifica la PWA compilada, escritura offline, restauración en contexto separado y ausencia de solicitudes HTTP externas. Las instrucciones de staging y SQL previas solo corresponden al cliente histórico.

## 3.0 · Memoria y captura

Abre Más → Memoria → Importar perfil, revisa y guarda. El archivo privado tiene formato diego-profile-1 y un objeto memory de textos. Instituciones y proyectos se separan por saltos de línea. El perfil propone nombres, moneda, meta académica y vínculos. No abre cuentas ni asigna saldos. Al borrar el perfil se conservan los registros independientes y los respaldos anteriores. Nunca subas tus archivos personales al repositorio.

Hoy acepta una frase por registro. Prueba «Gasté 35 pesos en transporte», «Transferí 50 pesos de Norte a Sur», «Tengo examen el viernes» o «Saqué 9 en Álgebra». Si usas [Dictado del teclado de iPhone](https://support.apple.com/es-lamr/guide/iphone/iph2c0651d2/ios), el sistema gestiona la voz. Diego recibe texto. Sin servicios de IA, lectura de bancos, calendario externo ni alertas del sistema. Un recordatorio es un pendiente en la agenda. Revisa fecha, cuenta y moneda antes de confirmar. Usa AAAA-MM-DD para fechas precisas. Las frases no reconocidas se ofrecen como notas. Las calificaciones rápidas sin ponderación se conservan aparte del promedio.

Dinero → Importar CSV requiere una cuenta previa, la moneda correspondiente y el encabezado fecha,cuenta,importe,concepto,categoria. Hasta 500 filas en UTF-8, fechas ISO, punto decimal, gastos negativos, ingresos positivos, sin comillas ni comas internas. Excluye transferencias y movimientos ya incluidos en el saldo inicial. Revisa el lote antes de confirmar. Omite coincidencias de fecha, cuenta, signo, importe y concepto. Si cambia el concepto, un importe coincidente queda desmarcado para revisión. Registra por separado operaciones legítimas idénticas.

La repetición de concepto, importe y cuenta en dos meses distintos sugiere un posible pago mensual. Confirma su próximo vencimiento. Avanzar el vencimiento no crea cargos. El flujo agrupa ingresos menos gastos por moneda sin transferencias ni capital de juego. Más → Cronología agrupa registros fechados, sin usar la fecha de edición para rellenar huecos. No reconstruye ocurrencias de rutinas sin registrar.

El respaldo local v2 incluye la memoria. Para restaurar en otro dispositivo, utiliza un espacio vacío si hay perfiles o revisiones incompatibles. Comprueba los saldos, entradas y proyectos antes de retirar el dispositivo de origen. El perfil por sí solo no restaura el historial.

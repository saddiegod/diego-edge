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

# Auditoría del repositorio

Base auditada: `bc6fcee` en `saddiegod/diego-edge`.

- React 19 y Vite 8. El archivo `App.jsx` reúne 1,684 líneas de vistas, autenticación, cronómetro, notificaciones, persistencia y métricas. Los rangos preflop son listas manuales. Hay archivos vacíos accidentales, activos del iniciador y ninguna suite automatizada.
- Supabase Auth guarda capital inicial y preferencias en metadatos. `sessions` guarda el resultado neto histórico, una fecha abreviada y, en altas del cliente conocido, un ID numérico generado con `Date.now()`. `daily_habits` usa claves fijas para hábitos, tilt y diario.
- Al cambiar de día, el cliente intenta eliminar filas de hábitos y diario. Archivar también ejecuta ese borrado. La interfaz puede aparentar éxito tras errores de escritura. Se retiran las operaciones masivas y se conserva el acceso de lectura y exportación al historial.
- El ROI histórico emplea pérdidas como sustituto del coste de todas las entradas. El BB/100 presupone 80 manos por hora y una ciega específica. Las fechas abreviadas mezclan meses de distintos años. Las métricas nuevas usarán campos explícitos y evitarán inferencias sin base.
- La PWA referencia un icono ausente. La instalación limpia falla por incompatibilidad declarada entre Vite y el plugin PWA. El build pasa con resolución heredada y el lint falla con ocho errores.
- La clave existente es publicable. No hay conexión administrativa ni esquema versionado que permita certificar las políticas de producción. `supabase/audit.sql` obtiene metadatos sin leer contenido privado. Ninguna consulta de auditoría requiere claves privadas en el navegador.

## Migración

1. Obtener respaldo de producción y verificar la restauración en un proyecto de prueba.
2. Inspeccionar las tablas y políticas con `supabase/audit.sql`. Auditar el aislamiento real del usuario. Los filtros del cliente carecen de valor como control de acceso.
3. Aplicar las migraciones aditivas en pruebas. Mantener las tablas históricas disponibles y comprobar sus conteos con una cuenta autorizada antes de publicar.
4. Verificar acceso de cuenta existente y deshabilitar altas públicas en Supabase Auth. Validar dos dispositivos y luego publicar la rama mediante la infraestructura existente.
5. Ante una regresión, restaurar el despliegue anterior y conservar las tablas nuevas. Se requiere un respaldo verificado para cualquier restauración de producción.

## Decisiones de implementación

- Se dividió el componente principal en vistas, cálculos de dominio y persistencia dentro del mismo repositorio. Se conserva la conexión al proyecto y la lectura de las dos tablas heredadas, incluidas notas técnicas, diario previo, configuraciones y sesiones activas o archivadas. Los datos deportivos y de casino, si existen, se conservan en el respaldo.
- Los registros nuevos usan UUID y una revisión por fila. La API guarda de forma optimista mediante comparación de revisión. Un conflicto deja el cambio local disponible para exportar o descartar explícitamente antes de abrir la versión de la nube. Los cambios financieros dejan revisiones de lectura privada. Los vínculos entre registros y sus payloads los administra por ahora la aplicación. El modelo relacional específico queda para el crecimiento de estos módulos.
- La cola sin conexión depende de IndexedDB y funciona en primer plano o al volver a la app. El caché es por cuenta y tiene la protección del perfil del navegador del dispositivo. El cronómetro activo reside en un dispositivo. La sesión cerrada se sincroniza con sus intervalos.
- Zona de trabajo America/Mexico_City. Cantidades nuevas en centavos USD. La conversión MXN es orientativa y conserva la última cotización disponible.
- Capital inicial sin configurar se muestra vacío. Si existía capital inicial guardado por el usuario, se usa esa preferencia. Los $50 que el cliente anterior presentaba por defecto se dejan fuera hasta que el usuario registre su propio saldo inicial.
- Se retiraron los objetivos monetarios por volumen, las sugerencias de subir de nivel y las inferencias de BB/100. Las matrices antiguas eran heurísticas sin procedencia de solver, por lo que se preservan en Git y quedan fuera del laboratorio actual.
- Un torneo abierto reserva su coste para mostrar el capital disponible. Su resultado participa de las ganancias y del ROI cuando se registra el cierre. Para evitar contabilizar dos veces, el resultado libre en una sesión corresponde solo a cash.
- La fecha de registro histórica se reconstruye desde el ID únicamente cuando parece un timestamp y no hay fecha completa. Los meses antiguos no se mezclan. La duración histórica sin intervalos queda visible en el CSV y fuera del total moderno de tiempo real.
- La auditoría administrativa, el cierre de altas, la migración remota y la validación en el despliegue permanecen pendientes de acceso autorizado.

## Decisiones de 0.2

- Ampliaciones compatibles mediante campos opcionales de los JSON ya existentes. Se preservan las referencias de Replay, los registros anteriores y las preferencias de tarjetas. Sin migración adicional ni actualización de variables.
- Ganancia por hora usa las sesiones cerradas con tiempo medible y sus torneos vinculados. No atribuye registros sin sesión ni decanta mesas finales a partir de un número supuesto de asientos.
- Las grabaciones, marcas independientes y posición de reproducción se conservan en el navegador. No se transmite el archivo. Guardar una mano vincula nombre, referencia y segundo con el registro sincronizado.
- Las acciones NLHE estándar siguen el turno de mesa. Los formatos con reglas excepcionales de sala, antes distintos al individual, straddles, cash-out y fichas impares quedan fuera. El resultado se oculta en el constructor y en las fichas durante el repaso.
- Las evaluaciones y pausas son herramientas personales. La pausa detiene el inicio o la reanudación del cronómetro en Diego y permite registrar retrospectivamente. La aplicación no controla servicios de terceros.
- Verificación de Supabase mediante PostgreSQL local y transporte de prueba. El usuario confirmó acceso al Preview ya conectado. La sesión autenticada del usuario y sus datos reales quedaron fuera de la prueba automatizada.

## Decisiones de 0.3

- Se contaron acciones desde Inicio, considerando cada toque o campo completado como una interacción y excluyendo el texto tecleado dentro del campo. El alta de torneo pasó de cinco interacciones a tres, un depósito de cuatro a tres, una mano mediante nota de cuatro a tres y el inicio del cronómetro de dos a una. Las acciones opcionales no entran en el conteo.
- Los detalles de importe, plataforma y modalidad predeterminada, plantillas, progreso de Academia y preferencias se guardan como campos opcionales en registros existentes. No hay migración ni cambio de claves o autenticación.
- Archivar cambia la visibilidad y el estado. Conserva tanto los resultados cerrados en las estadísticas como el dinero comprometido por torneos aún abiertos. Quitar una plantilla la oculta sin invalidar los torneos creados anteriormente.
- La X y Escape minimizan el formulario con su estado en memoria. La recarga o el descarte explícito terminan ese borrador. Los registros enviados conservan la cola y la idempotencia existentes.
- Replay inmersivo ocupa el espacio de la ventana de la aplicación y funciona dentro de la PWA. El video y las marcas locales continúan en el dispositivo.
- La agenda organiza mañana, tarde, noche y actividades sin horario. Duplicar abre una copia editable sin copiar el tiempo realizado. Los valores financieros, la metodología de equity y los algoritmos de Hold’em se conservan.

## Decisiones de 0.4

- En 0.3, `balanceHistory` devolvía `null` cuando encontraba un solo evento con fecha sin resolver. Un caso con una sesión heredada cuyo ID y fecha no identifican un día reproduce el problema. La gráfica de ahora usa los eventos fechados y declara la exclusión. El total de cuenta conserva los importes históricos activos aunque su fecha impida ubicarlos en la serie.
- Las series se agrupan por día de CDMX y muestran escalones para los cambios registrados. Se mantienen los costes de torneos archivados de la versión actual. No hay cambios en el tratamiento del archivo histórico. Los resúmenes de periodo muestran el saldo de apertura y el cierre con los datos fechados.
- Caso medido desde formulario abierto. En 0.3, importe, formato y Guardar ya sumaban tres interacciones. En 0.4 siguen siendo tres para un formato frecuente y dos si sirve el formato recordado. Los controles principales pasan de aparición simultánea de buy-in, modalidad y formato a buy-in y formato. La plantilla visible conserva dos toques.
- Un premio ordinario sin confirmar queda vacío. «Guardar como pendiente» conserva incluso bounties parciales y mantiene la exposición del torneo. Confirmar exige premio ordinario explícito o «Sin cobro». Al confirmar, dejar premios adicionales vacíos indica que no se registraron premios de esos tipos. Posición y participantes permanecen opcionales.
- Replay guarda un borrador por cuenta en el navegador. Las fichas enteras son la representación persistida del constructor. La vista BB divide por la ciega grande y admite importes que equivalen a fichas enteras. La vista de análisis de una mano guardada permite experimentar sin guardar esas ediciones.
- Equity y EV se aplican a una decisión heads-up. Los rangos son supuestos de la persona que estudia. ICM sigue como calculadora independiente. Hace falta la distribución de premios y stacks del torneo. Los archivos, supuestos temporales y borradores de Replay permanecen en el dispositivo.
- El bankroll y las estadísticas contabilizan cambios cuando la escritura se confirma. Si estás sin conexión, la cola conserva los cambios hasta el siguiente intento.

## Decisiones de 0.5

- `financialHistory` de 0.4 reducía todas las operaciones del día a un cierre. El SVG unía esos cierres con instrucciones horizontales y verticales. Por eso seis operaciones de un mismo día podían verse como un único salto.
- Los campos opcionales `effectiveTime`, `resultDay`, `resultTime` y `registeredAt` se guardan en el JSON de la fila. El esquema y las políticas existentes los admiten. No se requiere migración ni aplicación de SQL.
- La fecha de alta capturada por el cliente, o la fecha de primera revisión del servidor como respaldo, se muestra separada de la fecha efectiva. Una edición no se convierte en fecha de alta. El timestamp del ID histórico identifica un registro, pero no asigna una fecha efectiva. Un movimiento sin fecha efectiva conserva su efecto en el saldo y se lista sin posición en la serie. Las operaciones posteriores al periodo también se indican.
- El saldo, las métricas y el historial moderno comparten el mismo libro de operaciones. Los torneos modernos archivados permanecen en el saldo. Se conserva la exclusión anterior de los registros heredados archivados. Se excluyen anulaciones. Las filas heredadas pueden consultarse en el historial sin edición directa.
- La vista por torneo conserva el contexto del saldo completo y muestra únicamente los puntos que contienen resultados de torneos confirmados. En un empate de hora o un cierre sin orden conocido, el detalle conserva todas las operaciones del grupo.
- Se mantienen el flujo rápido de importe, formato y guardar, el motor retrospectivo y la protección del Preview. El acceso y la sincronización con datos reales de la cuenta se validan desde una sesión autorizada.

## Decisiones de 0.6

- El defecto visible en la captura de Inicio era usar el cierre financiero como curva de resultados. Se conservaron los cierres agrupados del Bankroll cuando el saldo intermedio era incierto. Rendimiento ahora usa una serie propia y conserva cada registro de torneo confirmado.
- Los datos nuevos de secuencia, field y preferencias se guardan en campos opcionales del JSON existente. La fecha de edición no interviene en el orden. Se utiliza la primera revisión financiera como respaldo de alta.
- Un torneo archivado con resultado financiero confirmado sigue contabilizado. Una anulación se excluye. Registros heredados sin desglose suficiente siguen consultables en el historial anterior.
- La referencia de PokerCraft orientó la densidad y el eje por torneo. Los importes y el historial de las capturas del usuario no se importaron.

## Decisiones de 0.7

- La [política de seguridad de la red GGPoker](https://ggpoker.com/network/security-ecology-policy/), apartados 7.2 y 7.3, restringe la importación de historiales mediante terceros y el acceso de terceros a resultados de PokerCraft. La vista de prueba rechaza los archivos sin la marca sintética. El TXT real sirvió para reconocer nombres y estructura de campos.
- El navegador procesa los archivos con un máximo por selección de 100 archivos, 4 MB de contenido y 64 KB por TXT. Se almacenan filas normalizadas, no los archivos. El saldo, los registros y la curva del sandbox no se vinculan al historial personal.
- Una fecha de inicio del archivo se conserva como fecha local declarada. La hora se guarda sin inferir zona horaria ni fin del torneo. La clasificación ausente permanece vacía.
- Cada lote se aplica en una transacción local y se identifica por plataforma e ID original. Una coincidencia con un registro manual requiere confirmación. Las reversiones anulan altas nuevas o restauran las versiones anteriores y se rechazan si una revisión posterior afectó el lote.
- Sin cambios en las tablas, la configuración de Supabase o producción.

## Auditoría y decisiones de 0.8

Se partió de 4042d20. Agenda, hábitos, estados previos, informes y diario estaban juntos en Mental. Inicio mezclaba calendario y bankroll, y varias vistas filtraban por recurrencia sin distinguir la fecha original de una excepción. Se extrajo una agenda común por ocurrencia para Hoy, calendario y cómputo de tiempos. La navegación del laboratorio, el libro y los motores de torneo y matemáticas se conservaron.

Las actividades siguen en registros privados activity. La fecha de origen identifica la repetición. La excepción puede cambiar título, estado y fecha de destino sin sobrescribir el resto de la serie. Se admiten dos repeticiones en un mismo destino. El lote de una rutina entra completo en una transacción IndexedDB. Cada paso usa un ID derivado de plantilla, fecha y paso. La confirmación remota sucede por fila mediante la RPC anterior. Un conflicto se mantiene en la cola. Reaplicar conserva las actividades que ya existen, incluso si se editaron por separado.

El perfil, el orden de tarjetas y cada plantilla tienen revisiones independientes bajo el tipo de documento privado existente. No se mezclan con los settings que generan revisiones financieras. Los valores de perfil se introducen manualmente. Solo se consulta el tipo de cambio desde las pantallas que lo muestran. En una reversión a 0.7 pueden aparecer las etiquetas de las fichas entre las notas. La validación adicional de 0.8 impide que ese cliente sobrescriba el contenido estructurado.

Se mantienen los archivos históricos del repositorio, incluidos los vacíos accidentales, para evitar cambios ajenos al bloque. La expresión de duraciones y excepciones en un JSON por serie queda sujeta al límite de tamaño de fila del esquema. Una serie que se mantenga varios años puede requerir separar sus ocurrencias en registros independientes. La zona de la agenda sigue siendo CDMX. La zona de notificaciones por viaje se diseñó para el bloque C.

## Auditoría de 0.9

La rama partía de aff6849. Antes de implementar se aplicaron en PostgreSQL local las migraciones previas y pasó el ensayo de aislamiento y restauración. El comprobador de documentos de 0.8 reserva cinco identificadores y el campo personalDocument. Los nuevos registros de salud usan otro identificador y healthType; la tabla y la RPC existentes los admiten. El historial de entrenamiento se incorpora a la actividad, que ya soporta excepciones por ocurrencia. Todo el historial de póker sigue en sus dominios anteriores.

Los temporizadores en curso son locales para que el bloqueo o la recarga del mismo dispositivo conserven el estado; el entrenamiento confirmado se sincroniza entre dispositivos. Las fases se avanzan voluntariamente para permitir descanso adicional. No se infieren repeticiones. El motor de copia y las revisiones gestionan también los registros nuevos. Los avisos de segundo plano dependen de una suscripción y un remitente de servidor.

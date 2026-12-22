# Diego

| Fase | Entrega | Criterio de aceptación |
| --- | --- | --- |
| 0 | Auditoría y preparación | Inventario reproducible y respaldo antes de aplicar migraciones |
| 1 | Identidad, PWA, acceso privado, navegación y sincronización | Instalación, acceso con cuenta existente y pruebas de aislamiento y reconexión |
| 2 | Bankroll, torneos, sesiones | Conciliación en centavos, tiempo sin solapamientos y fórmulas probadas |
| 3 | Mental y semana | Registros fechados, límites personales y comparación con el tiempo real |
| 4 | Replay y manos | Video local, marcas temporales, biblioteca y validación de cartas y acciones |
| 5 | Matemáticas | Hold’em primero, cálculos verificables y supuestos visibles |
| 6 | Academia | Lecciones independientes, ejercicios originales y repaso de manos propias |
| 7 | Investigación | Informes y varianza con incertidumbre y datos faltantes explícitos |
| 8 | Póker virtual | Fichas virtuales cuando las fases anteriores sean estables |

## Estado de la rama

| Fase | Estado comprobado | Trabajo restante |
| --- | --- | --- |
| 0 | Repositorio, PWA original y esquema inferido del cliente auditados. | Políticas, respaldo y restauración de producción con acceso administrativo. |
| 1 | Vistas, PWA, cuenta existente, cola y RLS verificados en desarrollo. | Ajuste de Auth, migración y aceptación en dos dispositivos reales. |
| 2 | Movimientos, bankroll, exposición, sesiones, torneos, plantillas y calendario verificados. | Conciliar datos históricos con la cuenta real y ampliar estadísticas de rendimiento por hora, rachas y mesas finales. |
| 3 | Calendario semanal, límite, diario, estado previo y pausa breve. | Hábitos configurables, evaluación posterior completa y recursos de juego responsable. |
| 4 | Video local, marcas, biblioteca y registro rápido de Hold’em. | Constructor completo por calle, apuestas, botes laterales y validación de reglas. |
| 5 | Pot odds y EV con equity aportada por el usuario. | Evaluador, equity, rangos ponderados, simulación e ICM. |
| 6 | Ejercicio original independiente de pot odds. | Catálogo de lecciones, repaso y ejercicios con manos propias. |
| 7–8 | Pendientes. Exportación inicial de datos disponible. | Restauración desde la interfaz, informes, investigación, simulación de varianza y póker virtual. |

## 0.2

| Área | Entregado | Pendiente |
| --- | --- | --- |
| Inicio y bankroll | Periodos, saldo histórico, métricas, capital inicial, tarjetas, comparación hipotética y límite por combinación | Conciliación con respaldo real antes del corte de producción |
| Sesiones | Alta manual y cronómetro, acceso a torneos, edición de pendientes, mesas finales explícitas y rendimiento por hora con cobertura declarada | Importación histórica, métricas por hora filtrables y posiciones históricas |
| Replay y biblioteca | Reanudación local, marcas, referencias, reconstrucción y ejercicios con manos guardadas | Sincronización de marcas independientes, varios formatos y persistencia de borradores entre dispositivos |
| NLHE y motor | Acciones habituales, botes secundarios, evaluador, equity heads-up con combinaciones ponderadas, outs inmediatos, combinatoria, EV, SPR e ICM | Reglas de sala excepcionales, reparto de fichas impares, equity multiway y análisis configurable de rake/bounties |
| Academia | Diez lecciones, entrenador inicial de pot odds y repaso opcional local | Ejercicios aleatorios adicionales y progreso entre dispositivos |
| Mental | Evaluaciones, rutinas, pausa voluntaria y recursos | Histórico ampliado de tendencias y validación en dispositivo real |
| Agenda e informes | Vista diaria/semanal, recurrencia, horarios, categorías propias, hábitos y resumen semanal/mensual | Exportación de informes, tendencias y agenda externa |

Producción continúa en espera de verificación de respaldo y aprobación. Esta versión no incluye el juego virtual, un solver, captura automática, asistencia en vivo, multijugador ni monetización.

## 0.3

| Área | Entregado | Sigue pendiente |
| --- | --- | --- |
| Inicio y bankroll | Registro directo, gráfica navegable por fecha, capital guiado, movimientos, exposición, contadores y referencias | Conciliación con el respaldo real y verificación bancaria si se solicita |
| Sesiones y torneos | Vistas internas, importes frecuentes, plantillas, cola de cierre, archivado y estadísticas agrupadas | Importación masiva de torneos y comparaciones avanzadas |
| Laboratorio | Herramientas aisladas, espacio de Replay inmersivo, selectores de cartas y lecciones con progreso sincronizado | Equity multiway, reglas excepcionales de sala y sincronización de marcas independientes |
| Bienestar y agenda | Escalas de un toque, historial, bloques diarios, duplicación y preferencias | Calendario semanal con arrastre, exportación, recordatorios remotos y verificación en iPhone físico |

Producción sigue sujeta a la verificación y aprobación del corte.

## 0.4

| Área | Entregado | Pendiente |
| --- | --- | --- |
| Bankroll | Corrección del historial parcialmente fechado, saldo y beneficio separados, periodos y conciliación informativa | Conciliación con datos reales del usuario y recuperación verificable de fechas históricas |
| Torneos y sesiones | Alta compacta, preferencias editables, resultados parciales, cola y estadísticas con cobertura indicada | Importación de historiales de salas |
| Replay | Paneles, borrador local, unidades BB, historial de cambios y biblioteca con estados | Prueba en iPhone físico, borradores entre dispositivos y marcas independientes sincronizadas |
| Análisis | Datos de la decisión, pot odds, SPR, equity, EV, outs y selector 13×13 | Equity multiway, ICM enlazado a datos completos del torneo y reglas excepcionales de sala |

Academia, bienestar y agenda conservan sus funciones. Se pospone el póker virtual.

## 0.5

- Entregado el historial financiero por movimiento, por torneo cerrado y por día. El periodo Hoy permite consultar operaciones fechadas con hora de CDMX.
- Registro y fecha efectiva separados. Para registros anteriores, se consulta la primera revisión financiera cuando existe. No se actualizan ni se rellenan fechas antiguas.
- Replay abre el análisis en la primera decisión registrada del héroe y permite abrir el editor de la mano guardada. Continúan los borradores locales y las referencias del video sincronizadas con la mano.
- Pendientes la comprobación en un iPhone físico y la reconstrucción manual de horas históricas cuando el usuario pueda verificarlas.

## 0.6

- Inicio y Estadísticas incorporan una curva independiente por torneo y una vista diaria. Comparación por modalidad, filtros y posiciones con cobertura explícita.
- El cierre y el alta conservan los registros anteriores. El orden del día y el origen del field son campos opcionales del mismo JSON.
- Importación manual de CSV evaluada y aplazada. Un futuro importador requerirá mapeo de columnas, vista previa, validación, detección de duplicados, confirmación y reporte por fila. Las capturas agregadas no contienen los registros para reconstruir el historial.

## 0.7

- Importación de prueba de múltiples TXT y ZIP, vista editable, conciliación por identificador más plataforma, revisión de coincidencias manuales e historial reversible.
- Se reutilizan el libro financiero, las estadísticas y la gráfica en un espacio aislado con datos sintéticos.
- Pendiente la autorización de GGPoker para el alcance específico de importación personal desde PokerCraft. Cualquier futura activación requiere revisar también el alcance del almacenamiento y la sincronización. El importador de prueba funciona localmente.

## Evolución personal desde 0.8

| Bloque | Versión | Entrega y puerta para avanzar |
| --- | --- | --- |
| A | 0.8 | Hoy, perfil opcional privado, rutinas, hábitos, agenda y acceso al módulo de póker. Verificar desde dos sesiones y con PostgreSQL aislado. |
| B | 0.9 | Coach en casa, evaluación voluntaria, técnica revisada, progresión, peso y alimentación sencilla. Verificar seguridad y audio antes de publicar. |
| C | 0.10 | Focus, Recovery, temporizadores persistentes y Web Push con prueba de entrega, cancelación y horario silencioso. |
| D | 0.11 | Sueño, registro emocional independiente, diario estructurado, alcohol y evidencia accesible. |
| E | 0.12 | Proyectos, tareas, objetivos y tiempo vinculado. |
| F | 0.13 | Informes y tendencias descriptivas con cobertura de datos y exportación privada. |
| G | 1.0 | Restauración ensayada, seguridad, rendimiento, accesibilidad y pruebas en dispositivos reales antes de un corte autorizado. |

Estas fases sustituyen las prioridades del primer roadmap. El importador sigue en su entorno sintético y la academia conserva su alcance.

## Estado tras el bloque B

0.9 incorpora Coach, seguimiento físico, alimentación y selección de actividad vinculada en Agenda. Focus y Recovery tienen una primera sesión temporizada, pausa, reanudación y guardado del tiempo confirmado. Web Push cuenta con receptor, suscripción, cola y remitente preparados para staging. El siguiente hito del bloque C es aceptar la entrega en dispositivos reales, añadir reglas recurrentes, horarios silenciosos, zona de viaje y revisión de entregas antes de habilitar notificaciones habituales.

## Avance 1.0
Hoy muestra la hora de CDMX y el descanso horario de la sesión iniciada con el cronómetro. La ventana se recalcula desde el reloj al volver a la pantalla. Mis rutinas permite preparar siete bases editables y revisar antes de aplicar. Sigue pendiente el planificador por dependencias, el selector global de zona y los avisos automáticos en segundo plano. El tiempo programado no demuestra que se haya realizado la actividad.

## Mi espacio · diciembre de 2026

Hoy muestra el próximo vencimiento abierto. Dinero reúne las cuentas personales, Universidad, Proyectos y Compras en una vista de carga diferida. La contabilidad de juego mantiene su propio libro. Las cuentas se valoran por moneda en centavos. El efectivo y las cuentas bancarias forman la liquidez. Los saldos iniciales de deuda se restan. Para pagar una tarjeta se usa una transferencia. El conversor solo presenta una estimación según la tasa introducida.

Los pagos y compras son recordatorios independientes. Cerrarlos no modifica saldos. El presupuesto es un límite mensual por moneda y las metas muestran el saldo completo de una cuenta vinculada. La media de cada materia solo pondera evaluaciones registradas. Quedan pendientes CSV bancario, automatización de renovaciones, historial de patrimonio y archivos adjuntos.

Los datos se guardan como documentos privados journal con lifeV1 dentro de diego_records mediante la misma RPC, RLS, revisión y cola. Una transferencia completa ocupa una fila. El resumen usa filas confirmadas. El JSON de Configuración incluye documentos y cola. Este formato requiere el esquema de la rama. Antes de promover, seguir STAGING.md, revisar permisos en la base de destino, comprobar el respaldo restaurado y verificar el acceso de dos usuarios aislados. Evitar clientes antiguos de esta rama que traten documentos como notas simples.

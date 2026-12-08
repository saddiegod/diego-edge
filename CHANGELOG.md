# Cambios

## Entrega en rama de desarrollo

- Auditoría del repositorio original, consultas de metadatos y migración aditiva.
- Identidad Diego, cuatro áreas, acciones rápidas, Inicio configurable y PWA con iconos.
- Acceso con cuenta existente, RLS en tablas nuevas, cola IndexedDB, confirmación de revisiones y respaldo de historial.
- Bankroll USD y referencia MXN, movimientos, planificador, cronómetro, torneos, plantillas, filtros y estadísticas descriptivas.
- Calendario semanal, tiempo planificado y realizado, límite de juego, diario y registro antes de jugar.
- Replay de archivo local, biblioteca de manos rápida y ejercicio independiente de pot odds.
- Retiro de pantallas deportivas, casino, registros públicos en la interfaz y borrados masivos. Las tablas históricas quedan intactas.

## Consolidación para Preview

- Conexión Supabase explícita y proyecto de producción rechazado en compilaciones ajenas a Production de main.
- Escritura exclusivamente por RPC, aislamiento por cuenta y reintentos que reconocen un cambio confirmado aunque exista una revisión posterior.
- Fallos individuales de sincronización conservados y visibles sin inutilizar la cola. Aclaración de saldos pendientes y validación del selector de mes.
- Pruebas en dos perfiles con SQL real local, revisión visual, instalación en Chromium y ensayo de restauración automatizado.

## Diego 0.2

- Inicio financiero filtrable, tarjetas editables, exposición con referencias y límite propio, y sesiones con edición directa de torneos.
- Replay con marcas y reanudación local. Reconstrucción NLHE, botes por contribución, revisión paso a paso y resultado oculto por defecto.
- Motor de estudio con ranking, equity heads-up, outs, combinaciones, SPR e ICM. Diez lecciones y práctica de pot odds.
- Agenda diaria y semanal, hábitos, evaluaciones posteriores, pausa voluntaria y primeros informes.
- Compatibilidad con los registros, migraciones y entorno existentes.

## diego. 0.3

- Identidad en minúsculas, iconos, navegación refinada, accesos directos y paneles inferiores en móvil.
- Buy-ins de un toque y personalizables, plantillas, registro automático de nombres, cola de resultados, control de reentradas y acción Sin cobro.
- Capital guiado, gráfica interactiva, exposición mediante contadores y estadísticas de torneos separadas.
- Laboratorio por tareas, Replay inmersivo, paleta de cartas y Academia con favoritos y progreso sincronizados.
- Escalas rápidas, historial de bienestar, agenda por bloques, duplicación y búsqueda global.

## diego. 0.4

- Corregida la desaparición del historial de bankroll ante registros sin fecha. Nuevas series separadas de saldo y resultado de juego con conciliación informativa.
- Formulario rápido de torneos reducido a importe y formato visible. Cierre de resultados parciales y pendientes sin perder bounties.
- Replay incorpora borradores locales, paneles, unidades BB y reversión de cambios. Biblioteca con favoritos, revisiones y aprendizajes.
- Análisis retrospectivo de decisiones con rangos ponderados, bloqueadores y motor de equity en un worker. Sin cambios de esquema en Supabase.

## diego. 0.5

- Serie financiera por movimiento, torneo cerrado o día, con líneas rectas, ejes, periodos y detalle accesible.
- Historial filtrable y horas efectivas opcionales. Fecha de alta separada de la edición y tratamiento explícito de los datos históricos incompletos.
- Totales de bankroll unificados, resultado financiero separado del beneficio de juego, conciliación y diseño más compacto.
- Acceso directo a la primera decisión en Replay y al editor de la mano guardada. Sin cambios de esquema ni de producción.

## diego. 0.6

- Curva de beneficio independiente con un punto por torneo cerrado, selector visible y resumen diario.
- Modalidad como clasificación principal y preferencias de formato, velocidad y plataforma por juego.
- Comparación por modalidad, posición relativa, rivales superados, distribución, metas top y cobertura de cada métrica.
- Orden manual por día y edición directa desde los puntos. Sin migraciones.

## diego. 0.7

- Importación masiva en modo de prueba desde TXT o ZIP con vista editable y comprobación de duplicados.
- Cálculos de coste, comisiones, resultados de efectivo y posiciones con separación de T$ y tickets.
- Confirmación y reversión de lotes locales. Importación de archivos oficiales deshabilitada.

## Diego 0.8 · fundamentos personales

- Hoy, Agenda, Bienestar y Póker con navegación móvil y de escritorio.
- Perfil privado opcional, orden y visibilidad de tarjetas por cuenta. Bankroll optativo en Hoy.
- Tres rutinas editables aplicables a una fecha, hábitos de un toque, prioridades y excepciones por ocurrencia.
- Agenda diaria, semanal y mensual con comparación de minutos, aviso de solapamiento, reprogramación y sustitución.
- Conservación de las herramientas de póker, la exportación y la cola offline. Validación adicional de los documentos privados preparada para staging.

## Diego 0.9

- Coach doméstico con evaluación opcional, equipo, instrucciones españolas, secuencias ilustradas, pausas, sustituciones, esfuerzo y cierre anticipado.
- Historial ligado a Agenda, confirmación de minutos, peso independiente, evolución y recetas con plan de compras.
- Temporizadores persistentes para entrenamiento, concentración y descanso.
- Recepción Web Push en la PWA, cola privada en Supabase y Edge Function para procesamiento programado. Activación remota independiente del entrenador.

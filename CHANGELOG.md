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

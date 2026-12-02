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

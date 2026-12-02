# Diego

App personal de póker y organización semanal. El proyecto conserva React, Vite y el proyecto Supabase anterior. La navegación tiene cuatro áreas: Inicio, Sesiones, Laboratorio y Mental.

## Desarrollo

Node 22.12+ y npm.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

La app usa el proyecto Supabase existente por defecto. Para comprobar cambios con una base separada, indica `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` juntos en `.env.local`. Usa una clave publicable. Los scripts automatizados de navegador interceptan las solicitudes a Supabase y usan datos de prueba.

## Antes de publicar

1. Con acceso administrativo, ejecuta [la auditoría de metadatos](supabase/audit.sql). Respalda la base de producción y verifica la restauración en un proyecto separado.
2. En el proyecto de prueba aplica [la migración de registros](supabase/migrations/202612020001_diego_records.sql). Confirma el acceso a las tablas históricas y el funcionamiento con dos cuentas aisladas.
3. Verifica en Auth que la cuenta existente tenga acceso y deshabilita las altas públicas y el acceso anónimo. La interfaz permite iniciar sesión con una cuenta existente.
4. Tras validar y sustituir la app anterior, ejecuta [la protección de tablas heredadas](supabase/protect_legacy_after_cutover.sql) según los permisos identificados. El script presupone columnas `user_id` UUID y limita a lectura los permisos del cliente sobre tablas heredadas. Comprueba los permisos efectivos, incluidos los permisos de columna y roles personalizados si existen.
5. Publica en la infraestructura vinculada al repositorio y valida el flujo real en escritorio y en la PWA instalada. Durante el despliegue coordina el retiro del cliente anterior, que intentaba borrar hábitos y notas al cambiar de día.

La app ofrece un respaldo JSON y un CSV de historial, con registros archivados. Para restauración completa utiliza el respaldo de la base en un proyecto de prueba y compara conteos y revisiones. La interfaz de importación queda pendiente. El reemplazo de un despliegue conserva las tablas nuevas y el historial original.

## Instalación y offline

En Safari para iPhone selecciona Compartir → Agregar a pantalla de inicio. En Edge o Chrome de escritorio, usa la opción de instalar la app. El service worker guarda los recursos de la interfaz. IndexedDB mantiene una copia vinculada a la cuenta, la cola de registros y el borrador del cronómetro. Se sincroniza al volver a conectar, volver a la pestaña o pulsar Sincronizar ahora.

Los registros pendientes aparecen en Configuración. Los balances usan datos confirmados. Al cerrar sesión se solicita confirmación si quedan cambios locales y se limpia la copia de lectura de la cuenta. Los pendientes se conservan para el siguiente inicio de esa misma cuenta.

Diego Replay utiliza un archivo que se elige localmente. Al volver a abrir el módulo hay que vincularlo de nuevo para recuperar las marcas. Solo se guardan metadatos de vinculación y tiempos. La reproducción depende de los códecs del navegador.

Un widget de pantalla de inicio en iOS requeriría una extensión de una app con [WidgetKit](https://developer.apple.com/documentation/WidgetKit/Creating-a-Widget-Extension). En Windows, Edge documenta [widgets para PWA](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/widgets) con Adaptive Cards y un service worker compatible. Diego ofrece tarjetas configurables dentro de Inicio.

## Documentación

[Fases](ROADMAP.md) · [Decisiones y auditoría](NOTAS.md) · [Evidencia](SCIENCE.md) · [Fórmulas](MATH.md) · [Pruebas](TESTING.md) · [Cambios](CHANGELOG.md)

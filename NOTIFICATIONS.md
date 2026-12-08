# Notificaciones · diseño para el bloque C

**Estado en 0.8.** Arquitectura diseñada. No hay tareas programadas, suscripciones, permisos solicitados ni envíos. Las fechas y horas de Agenda expresan tiempo civil en America/Mexico_City. Las ocurrencias usan el ID del registro y la fecha original, que se conserva al reprogramar. La rutina puede guardarse y modificarse sin acceso a notificaciones.

## Programación prevista

1. Tras una acción voluntaria, comprobar capacidades, solicitar permiso y registrar una suscripción Push por usuario y dispositivo. El centro mostrará denegación, caducidad y revocación. En iOS/iPadOS compatibles se necesita la app en la pantalla de inicio. La instalación, el permiso y una entrega con pantalla bloqueada requieren comprobaciones separadas.
2. Guardar categoría, frecuencia, zona IANA, hora local y horarios silenciosos. Derivar la próxima ejecución UTC en el servidor. Conservar la zona en un viaje salvo cambio explícito. Probar límites de día y cambios estacionales. Una reprogramación invalida los envíos pendientes de la revisión anterior.
3. Supabase Cron y pg_net convocarían una Edge Function autenticada. Vault o secretos del servidor guardarán las credenciales y la clave privada VAPID. El navegador solo recibirá la clave pública. Revisar cuota y coste reales del proyecto antes de habilitar el trabajo periódico.
4. Usar una clave única por cuenta, dispositivo, ocurrencia y categoría. Reclamar trabajos vencidos con bloqueo de filas y una concesión temporal. Volver a validar revisión, preferencias y silencio antes de enviar. Registrar intentos con datos mínimos, aplicar reintentos acotados a fallos transitorios y retirar endpoints con 404/410. Un fallo después del envío puede dejar su entrega incierta. Usar etiqueta estable en el service worker para reemplazar avisos repetidos.
5. Un service worker muestra contenido discreto y abre Diego al tocarlo. El historial distinguirá intento, respuesta del servicio y apertura. Una aceptación del servicio no garantiza una hora exacta ni la visualización. La suscripción de un dispositivo será revocable sin afectar a los demás. Las políticas RLS aislarán propietarios y la cola estará reservada al servidor.

El centro tendrá prueba manual, historial, cancelación y categorías independientes. No se programarán invitaciones a jugar. Para Focus o Recovery se persistirán inicio, pausa y vencimiento. La interfaz recalculará al regresar aunque el navegador haya suspendido la página. Diego no controla el bloqueo del sistema.

[WebKit · Web Push en iOS y iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) · [Apple · envío Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) · [Supabase · programar Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)

## 0.9 · implementación optativa de pruebas

La PWA incluye el receptor de push y el manejador de apertura. Bienestar → Diego Coach → Avisos permite suscribir y revocar el dispositivo, programar por fecha CDMX, consultar el estado, cancelar y enviar una prueba. En un temporizador activo de concentración o descanso, «Avisarme al terminar» programa el vencimiento en el servidor. Pausar o finalizar intenta cancelar el aviso anterior. Si la red falla, el aviso anterior podría llegar. Al reanudar se puede solicitar el nuevo. El teléfono se bloquea manualmente.

Los avisos de agenda y entrenamiento son puntuales y se programan explícitamente. Reglas periódicas, horarios silenciosos configurables y cambio de zona al viajar quedan para el bloque C. El trabajador reclama hasta cinco envíos por invocación con *skip locked*, concesiones y tres intentos máximos. Una aceptación del servicio se registra como accepted. Una caída después del envío puede causar reintento; se usa una etiqueta estable por aviso. Un endpoint inválido 404/410 se elimina junto con sus trabajos. El contenido visible es genérico.

### Activar exclusivamente en el proyecto Supabase de Preview

El entrenador, la agenda, el historial y los temporizadores funcionan con el esquema anterior. Para habilitar envío real hacen falta el remitente, los secretos y un trabajo programado. Revisa las cuotas de Edge Functions, Cron y base de datos del proyecto antes de activarlo. Un cron por minuto realiza hasta 1 440 invocaciones al día aun con una cola vacía. La activación remota queda a cargo de quien administra staging.

1. Confirma la referencia de la base de pruebas en Vercel → proyecto diego-edge → Settings → Environment Variables → Preview. En ese proyecto **Supabase → SQL Editor → New query**, ejecuta [la migración Push](supabase/migrations/202612080001_coach_push.sql) tras comprobar el respaldo. Añade dos tablas con RLS y funciones de cola, sin editar los registros anteriores.
2. En una terminal privada genera VAPID con `npx web-push generate-vapid-keys`. Genera otro secreto aleatorio, por ejemplo con `openssl rand -hex 32`. En **Supabase → Edge Functions → Secrets** guarda `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (un contacto mailto válido) y `COACH_CRON_SECRET` (el secreto aleatorio). Solo la clave pública va al navegador. No pegues secretos en chats, commits o tickets.
3. Desde la rama, con la CLI de Supabase autenticada, ejecuta `supabase functions deploy coach-push --project-ref REF_DE_PRUEBAS --no-verify-jwt`. La función valida el bearer secreto del cron. La clave de servicio se obtiene del entorno de la función.
4. En **Supabase → Vault**, crea secretos llamados `coach_cron_bearer` (el mismo secreto del cron) y `coach_push_url` (la URL HTTPS de la función desplegada). En **Integrations** habilita Cron y pg_net únicamente en staging. En **SQL Editor** programa el trabajo con la consulta siguiente. Para detenerlo ejecuta `select cron.unschedule('diego-coach-push');`.

```sql
select cron.schedule('diego-coach-push', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='coach_push_url'),
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name='coach_cron_bearer')),
    body := '{}'::jsonb
  );
$job$);
```

5. En **Vercel → Settings → Environment Variables** añade `VITE_WEB_PUSH_PUBLIC_KEY` con la clave pública para Preview de esta rama. En **Deployments** selecciona el Preview y pulsa **Redeploy**. Sin esa variable la interfaz muestra el estado pendiente y no pide permisos.
6. Abre la PWA instalada en el iPhone compatible → **Coach → Avisos → Activar este dispositivo → Permitir**. Pulsa **Enviar prueba**, bloquea manualmente y comprueba el aviso. En **Consultar recordatorios** revisa el estado. Para validar el uso real, inicia Recovery, pide aviso al terminar y repite con la pantalla bloqueada. La entrega depende de red, permisos, servicio push y ajustes del sistema. No se ha certificado un iPhone físico.

[Programar Edge Functions con Vault y Cron](https://supabase.com/docs/guides/functions/schedule-functions) · [Web Push en iOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

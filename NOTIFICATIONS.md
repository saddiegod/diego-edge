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

# Probar Diego en Vercel

La rama `diego/fundamentos-y-registro` usa el entorno Preview del proyecto existente. La prueba usa una base Supabase vacía y una cuenta de prueba.

## Supabase de prueba

1. En [Supabase Dashboard](https://supabase.com/dashboard/projects), pulsa **New project** y elige un proyecto aparte, por ejemplo `diego-pruebas`. Guarda la contraseña de base de datos por tu cuenta.
2. Dentro de `diego-pruebas`, entra en **SQL Editor → New query**. Abre cada archivo de la lista, pulsa **Raw** en GitHub, copia todo el contenido en una consulta nueva y pulsa **Run**. Ejecuta en este orden:
   1. [staging_legacy.sql](supabase/staging_legacy.sql) crea tablas de compatibilidad vacías. Úsalo únicamente en el proyecto de pruebas vacío.
   2. [202612020001_diego_records.sql](supabase/migrations/202612020001_diego_records.sql) crea los registros nuevos.
   3. [202612020002_diego_write_guards.sql](supabase/migrations/202612020002_diego_write_guards.sql) protege las escrituras y los reintentos.
3. En **Authentication → Users → Add user → Create new user**, crea un usuario con un correo que controles y una contraseña distinta de la de producción. Marca **Auto Confirm User** si aparece.
4. En **Authentication → Configuration**, desactiva **Allow new users to sign up** y **Allow anonymous sign-ins**. Mantén el acceso por correo y contraseña activo. [Configuración oficial de Auth](https://supabase.com/docs/guides/auth/general-configuration).
5. Pulsa **Connect** en el proyecto. Copia **Project URL** y la clave **Publishable** que empieza por `sb_publishable_`. Pega estos valores directamente en Vercel. Conserva localmente la contraseña, la cadena de conexión y cualquier clave privada. [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

## Vercel

1. Abre el [proyecto diego-edge en Vercel](https://vercel.com/saddiegods-projects/diego-edge) y entra en **Settings → Environment Variables → Add New**.
2. Guarda `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores del proyecto de prueba. Para ambas elige **Preview** y restringe la rama a `diego/fundamentos-y-registro`. Deja intacto el entorno Production.
3. Abre **Deployments → … → Create Deployment**. Escribe `diego/fundamentos-y-registro`, comprueba que el entorno mostrado es **Preview** y pulsa **Create Deployment**. Si ya ves ese despliegue, puedes usar **Redeploy** sobre su entrada Preview. Los cambios de variables requieren un despliegue nuevo. [Variables de Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables).
4. Cuando aparezca **Ready**, pulsa **Visit** y entra en Diego con la cuenta de prueba. Si Vercel muestra su propia pantalla de acceso, entra primero con tu cuenta de Vercel. Mantén la protección del Preview.

## Prueba en dispositivos

- En el iPhone abre la URL del Preview en Safari. Toca **Compartir → Agregar a pantalla de inicio** y activa **Abrir como app web** si aparece. Abre Diego desde el icono e inicia sesión. [Instalación en iPhone](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).
- En Windows abre esa misma URL en Chrome o Edge. Inicia sesión con la misma cuenta de prueba. Puedes instalar Diego desde el icono de la barra de direcciones o el menú de aplicaciones del navegador.
- Registra un depósito de prueba desde el iPhone. Comprueba en Windows que aparece en **Inicio → Ver detalle → Movimientos**. Usa **Configuración → Sincronizar ahora** si la página ya estaba abierta. Edita el movimiento desde Windows, vuelve al iPhone y confirma la edición.
- Pon la app del iPhone sin conexión, registra una actividad y confirma que queda pendiente. Restaura la conexión, espera a que se sincronice y comprueba que aparece una sola vez en ambos dispositivos.

## Respaldo de producción y ensayo de restauración

Antes de cambiar producción, genera un respaldo y restaúralo en un proyecto separado del Preview usado para probar con datos ficticios. El respaldo incluye cuentas de Auth, UUID, metadatos, sesiones, registros archivados y hábitos. Trata esa copia como datos privados.

1. En el proyecto **de producción**, abre **SQL Editor → New query**. Ejecuta [audit.sql](supabase/audit.sql) y [verify_legacy_copy.sql](supabase/verify_legacy_copy.sql). Son de solo lectura. Guarda los resultados y la hora de corte.
2. En **Database → Backups**, si tu plan muestra **Restore to a new project**, selecciona el respaldo y ese destino. Si no está disponible, sigue el procedimiento oficial de CLI con origen de producción y destino separado. El bloque de restauración se ejecuta exclusivamente contra el destino de ensayo. Confirma que la copia incluye Auth y conserva sus UUID. [Restaurar a un proyecto nuevo](https://supabase.com/docs/guides/platform/clone-project) · [Respaldo y restauración con CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Migración de usuarios de Auth](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects).
3. En el proyecto restaurado, ejecuta **verify_legacy_copy.sql** y compara conteos y huellas del mismo punto de corte. Comprueba el acceso con la cuenta propietaria en esa copia. Desde una segunda cuenta verifica el aislamiento. Si las huellas difieren o falta acceso, detén el corte.
4. En la copia restaurada, aplica las dos migraciones de `supabase/migrations`. Ejecuta otra vez la verificación. Las tablas `sessions` y `daily_habits` conservan sus filas, IDs y relaciones. Revisa el script [protect_legacy_after_cutover.sql](supabase/protect_legacy_after_cutover.sql) en esa copia. Dicho script bloquea las modificaciones directas de esas tablas desde la app anterior y corresponde al corte posterior, con autorización.
5. Coordina el corte de producción después de aprobar el Preview y la restauración. La versión antigua intenta borrar hábitos y notas al cambiar de día, así que confirma que no permanece abierta durante el corte. Toma un respaldo reciente y conserva el despliegue previo como referencia. Aplicar un respaldo sobre producción puede descartar escrituras posteriores al punto de corte.

## Bloque A · validación de documentos en el Preview existente

Hoy, el perfil y la agenda funcionan con el esquema 0.7. La tercera migración añade comprobaciones SQL para el perfil y las plantillas, y protege las fichas frente a ediciones de clientes anteriores. Ya se probó en PostgreSQL desechable. No genera filas, no cambia RLS y no reescribe el histórico. No ejecutar en producción durante la evaluación del Preview.

1. En Supabase, selecciona **el proyecto de pruebas ya conectado a Preview**. Confirma la referencia con la URL configurada para Preview en Vercel. Conserva un respaldo del proyecto de prueba antes de cambiar el esquema.
2. En **SQL Editor → New query**, pega el archivo [202612070001_personal_documents.sql](supabase/migrations/202612070001_personal_documents.sql) completo y pulsa **Run** una vez.
3. Abre otra consulta y ejecuta la comprobación de solo lectura. Debe devolver una fila con el nombre indicado. La restricción se aplica a las escrituras nuevas aunque el histórico quede sin escanear.

```sql
select conname, convalidated
from pg_constraint
where conrelid = 'public.diego_records'::regclass
  and conname = 'diego_personal_document_shape';
```

4. Abre el Preview con la cuenta de pruebas. Guarda una rutina desde Hoy y comprueba que aparece en Agenda al abrir la misma cuenta en otro dispositivo. Para probar la cola, cambia una actividad sin conexión y vuelve a conectar. El estado de la barra superior y **Configuración → Sincronización** indican la confirmación.

## Preview 0.9

El esquema de 0.8 es compatible con el perfil y los documentos de Coach. Entrenar, registrar peso, planificar comidas y cerrar una sesión no requieren SQL nuevo. Para probar Push remoto exclusivamente en staging sigue la sección de [activación de avisos](NOTIFICATIONS.md#activar-exclusivamente-en-el-proyecto-supabase-de-preview). No se programa Cron por aplicar la migración.

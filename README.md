> Versión local vigente · [Uso, respaldo y recuperación de datos anteriores](LOCAL.md). La documentación de Supabase y acceso remoto que sigue corresponde a versiones anteriores.

# Diego

Aplicación privada para organizar el día, cuidar hábitos y estudiar póker. Entra en **Hoy** para elegir una rutina o añadir una actividad. **Agenda** reúne el calendario y los hábitos. **Bienestar** conserva el diario, los registros y la pausa voluntaria. **Póker** abre el bankroll, los torneos, las sesiones, el laboratorio y el importador sintético.

## Empezar con Diego 0.8

1. En **Hoy → Configurar mi perfil**, guarda solo los campos que quieras. Es opcional.
2. Abre **Mis rutinas**, elige un tipo de día, ajusta sus actividades y pulsa **Aplicar rutina**. Puedes elegir otra fecha. «Solo guardar plantilla» la conserva para más adelante.
3. El círculo junto a una actividad marca esa ocurrencia como hecha. Toca su nombre para registrar los minutos reales, omitirla, sustituirla o moverla a otra fecha.
4. En **Personalizar Hoy** puedes ocultar o reordenar tarjetas y activar el resumen de bankroll. La distribución se sincroniza con tu cuenta.

React, Vite, Supabase y Vercel continúan en el mismo proyecto. Consulta [privacidad](PRIVACY.md), [estado de bienestar](HEALTH.md), [entrenamiento](TRAINING.md), [notificaciones](NOTIFICATIONS.md) y [diseño](DESIGN.md). Las rutas citadas para versiones anteriores corresponden a su navegación histórica.

## Desarrollo

Node 22.12+ y npm.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

Configura una base aislada con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en `.env.local`. El build queda sin conexión si faltan los valores. El proyecto Supabase de producción solo se admite en un build de Vercel **Production** de `main` con sus variables configuradas explícitamente.

## Despliegue y migración

Sigue [STAGING.md](STAGING.md) para activar el despliegue Preview con una base separada y verificar el respaldo de producción. Los flujos de navegador se prueban contra PostgreSQL local con Auth y HTTP simulados. La versión anterior conserva sus tablas hasta un corte validado.

El respaldo de la interfaz JSON y el CSV son exportaciones de aplicación. La restauración completa se comprueba desde el respaldo de la base en un proyecto aparte.

## Instalación y offline

En Safari para iPhone selecciona Compartir → Agregar a pantalla de inicio. En Edge o Chrome de escritorio, usa la opción de instalar la app. El service worker guarda los recursos de la interfaz. IndexedDB mantiene una copia vinculada a la cuenta, la cola de registros y el borrador del cronómetro. Se sincroniza al volver a conectar, volver a la pestaña o pulsar Sincronizar ahora.

Los registros pendientes aparecen en Configuración. Los balances usan datos confirmados. Al cerrar sesión se solicita confirmación si quedan cambios locales y se limpia la copia de lectura de la cuenta. Los pendientes se conservan para el siguiente inicio de esa misma cuenta.

Diego Replay utiliza un archivo que se elige localmente. Al volver a abrir el módulo hay que vincularlo de nuevo para recuperar las marcas. Solo se guardan metadatos de vinculación y tiempos. La reproducción depende de los códecs del navegador.

Un widget de pantalla de inicio en iOS requeriría una extensión de una app con [WidgetKit](https://developer.apple.com/documentation/WidgetKit/Creating-a-Widget-Extension). En Windows, Edge documenta [widgets para PWA](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/widgets) con Adaptive Cards y un service worker compatible. Diego ofrece tarjetas configurables dentro de Inicio.

## Documentación

[Fases](ROADMAP.md) · [Decisiones y auditoría](NOTAS.md) · [Evidencia](SCIENCE.md) · [Fórmulas](MATH.md) · [Pruebas](TESTING.md) · [Cambios](CHANGELOG.md)

## Diego 0.2

Inicio filtra el historial por 7, 30 o 90 días, año natural y periodo completo. Configuración permite fijar capital inicial, reserva, límites y ordenar tarjetas. Sesiones incluye acceso a sus torneos y a la evaluación posterior. Mental reúne agenda diaria y semanal, hábitos, protocolos e informes.

Laboratorio es para después de jugar. Incluye Replay local, una reconstrucción NLHE de hasta nueve jugadores, biblioteca y Academia. Las cartas desconocidas permanecen vacías. El reproductor recupera su posición al volver a seleccionar el archivo en el mismo dispositivo. La base sincroniza manos y sus referencias, mientras que el video, las marcas sin mano, el último punto visto y los recordatorios de estudio se quedan en el dispositivo.

La versión 0.2 usa el mismo esquema y flujo de guardado que el Preview anterior. Conserva la URL, la clave publicable y la configuración de entorno que ya configuraste. El [procedimiento de Preview](STAGING.md) sigue siendo el punto de partida si cambias de proyecto de pruebas.

## diego. 0.3

- **Nuevo torneo** en Inicio abre el panel rápido. Elige el buy-in y pulsa **Guardar**. Si dejas el nombre vacío, se forma con el formato y el importe. Fecha, comisión, plataforma, reentradas y otros campos están en **Detalles opcionales**.
- Personaliza los importes y su orden en **Configuración → Editar preferencias → Registro y calendario**. Desde **Sesiones → Torneos → Filtros y plantillas** puedes crear, editar, ordenar y quitar plantillas.
- **Sesiones → Pendientes** abre un formulario corto de cierre. **Sin cobro** pone en cero el premio ordinario. **Guardar y abrir siguiente** avanza sin volver a la lista.
- En escritorio, **Ctrl/Cmd+K** abre el buscador. En móvil también está en la barra superior. Cerrar un formulario con la X deja un borrador que puedes retomar en la misma pestaña. **Cancelar** descarta explícitamente.
- Laboratorio separa Replay, Biblioteca, Calculadoras, Academia y Entrenamiento. Los favoritos y revisiones de lecciones usan las preferencias sincronizadas. Los recordatorios de repaso permanecen locales.

El Preview reusa las tablas, migraciones y variables de entorno de la versión anterior.

## diego. 0.4

**Inicio → Nuevo torneo** pide buy-in y formato. Puedes usar los valores recordados y abrir **Detalles adicionales** para cambiar plataforma, modalidad, velocidad, fecha o nombre. En **Sesiones → Pendientes**, «Sin cobro» registra cero de premio ordinario. «Guardar como pendiente» conserva datos parciales sin confirmar el resultado financiero.

**Bankroll** separa la evolución del saldo disponible del resultado acumulado de juego. Puedes explorar ambas gráficas por fecha y comparar el saldo calculado con el saldo real de la cuenta. La conciliación se calcula en la pantalla y no crea movimientos.

**Laboratorio → Replay** conserva en el dispositivo los borradores y el video. Una reconstrucción guardada se sincroniza con sus notas y, si la vinculaste, su referencia temporal. En **Biblioteca → Analizar esta mano**, elige un paso en tu turno. Puedes añadir un rango supuesto o dos cartas rivales para calcular equity heads-up y EV del call.

El Preview reutiliza la configuración de la 0.3. Esta versión no requiere migraciones.

## diego. 0.6

En **Inicio** o **Sesiones → Estadísticas**, elige **Por torneo** o **Por día**. Rendimiento mide el neto de torneos cerrados. El saldo, los depósitos y los retiros se consultan en **Bankroll**.

Al registrar un torneo selecciona primero la modalidad y después el buy-in. Configura los valores recordados de cada juego en **Preferencias → Registro y calendario → Preferencias por modalidad**. Para corregir la secuencia de un torneo, abre el punto y usa **Fecha y hora del resultado → Orden de este torneo en el día**.

## diego. 0.7

**Inicio → Importar torneos** o **Sesiones → Importar torneos** abre una prueba aislada. Usa **Cargar ejemplos** o descarga el ZIP sintético y selecciónalo. Selecciona los registros, edita los campos que lo necesiten y confirma el lote. La pantalla muestra el bankroll y el rendimiento correspondientes a la prueba.

La importación admite TXT UTF-8 y ZIP con resúmenes sintéticos identificados por la cabecera `DIEGO-SYNTHETIC v1`. El historial se guarda en el navegador y cada lote puede revertirse si sus registros no han cambiado después. Los archivos oficiales de PokerCraft y la escritura en el historial personal permanecen deshabilitados.

## Diego 0.9

En **Hoy → Entrenar**, confirma la evaluación privada, el equipo disponible y cómo te sientes. Elige fuerza, caminata o movilidad y la duración. Puedes pausar, cambiar un ejercicio o terminar antes. Si ya hay una única actividad de ejercicio pendiente hoy, Coach la propone como destino. Al cerrar la sesión confirma los minutos que realizaste.

**Bienestar → Evolución física** reúne peso, promedios y sesiones. **Comidas y bebidas** permite registrar texto, elegir recetas para una fecha y consultar ingredientes de los próximos siete días. **Focus y Recovery** comparte el temporizador persistente. El remitente Web Push es optativo y requiere configuración propia de staging. [Activación y comprobación en el dispositivo](NOTIFICATIONS.md#activar-exclusivamente-en-el-proyecto-supabase-de-preview).

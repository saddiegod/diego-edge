# Pruebas

## Reproducir

```sh
npm ci
npm run lint
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:browser
```

Si ya hay Chromium disponible, `PLAYWRIGHT_CHROMIUM_EXECUTABLE` permite elegir el ejecutable. El servidor de la prueba usa 127.0.0.1:4185. La prueba de navegador genera una compilación de prueba en una carpeta temporal. Ejecuta las migraciones en PostgreSQL local con PGlite y simula únicamente Auth, el transporte HTTP y el tipo de cambio. El video es un archivo mínimo generado para el ensayo. Con `DIEGO_SCREENSHOTS` se pueden guardar capturas en una carpeta temporal.

## Verificado en desarrollo

- Compilación y lint. El build genera el manifest, el service worker y los recursos de instalación. La versión original se abrió en Chromium a 390 px y la URL de su icono devolvía HTML.
- Pruebas unitarias de centavos, coste y premios, ROI, ABI, saldo, depósitos/retiros, exposición, fechas, límites temporales, calendario, drawdown, pot odds y CSV.
- PGlite con roles y esquema Auth de prueba. Aislamiento entre cuentas, rechazo de sesiones anónimas, permisos de lectura, escritura exclusiva por RPC, reintentos incluso después de revisiones posteriores, conflicto de revisión e historial financiero. Se restauró un respaldo de los datos de prueba y coincidieron los conteos y huellas de las tablas heredadas y de los UUID y preferencias de Auth.
- Chromium a 390 px y 1366 px. Capturas y comprobación de desbordamiento en las seis pantallas. Acceso inválido y válido, depósito, torneo pendiente y cierre, cronómetro, agenda, nota offline, reconexión, retiro tras un 503, cola ante un rechazo individual, video y marcador, cartas duplicadas, exportaciones y cierre de sesión. Registro persistente en dos perfiles de navegador. Chromium reportó cero errores de instalabilidad. Manifest, iconos, service worker y recarga sin conexión verificados.

## Pendiente en el Preview con Supabase alojado y en producción

- Verificar respaldo y restauración, roles y políticas de las tablas existentes, configuración de Auth y compatibilidad de la migración.
- Probar con la cuenta existente en dos dispositivos, sincronización real, Safari iOS, instalación desde pantalla de inicio y Edge/Windows. No se dispuso de un iPhone físico. Una prueba de instalabilidad en Chromium no sustituye abrir la PWA instalada desde Safari.
- Confirmar acceso a la API de tipo de cambio desde la infraestructura efectiva y revisar la cotización visible.

## Diego 0.2

Pruebas unitarias añadidas para periodos, serie de saldo, rendimiento por hora con intervalos solapados, categorías de Hold’em, desempates, equity ponderada, simulación, outs, bloqueadores, ICM, botes secundarios y hábitos. La prueba de navegador cubre también el selector de periodos, la edición rápida de resultados, la evaluación posterior, la agenda diaria, el cálculo de equity, una reconstrucción guardada y un ejercicio. Se mantienen las pruebas de RLS, respaldo, persistencia entre perfiles y PWA.

La instalación en iPhone, la configuración de Supabase alojado y el video para cada códec dependen del dispositivo real. Las pruebas de navegador usan 390 y 1366 px con el mismo esquema de prueba y el backend SQL local.

## diego. 0.3

La base 0.2 se ejecutó en Chromium antes del rediseño. La suite 0.3 comprueba el registro de torneo con importe predefinido, importe personalizado y plantilla, el título automático, recuperación de borrador, cierre sin cobro con bounties intactos, reentradas, cola de resultados, selector gráfico de cartas, acceso global, calculadoras y edición de preferencias. Las pruebas de dominio cubren orden y validación de buy-ins, estados de torneo y conservación de la exposición al archivar.

Validación completada en Chromium a 390 y 1366 px mediante `npm run test:browser`, con almacenamiento local de prueba y PostgreSQL. `DIEGO_SCREENSHOTS` guarda tomas por pantalla. El iPhone físico requiere una prueba independiente.

## diego. 0.4

- Dominio con 24 casos. Incluye serie vacía, una fecha, huecos, cientos de fechas, movimientos, archivado, exposición y cierre. La regresión reproduce un histórico sin fecha junto con movimientos válidos.
- Cálculos contrastados con casos manuales descritos en `MATH.md`. Incluye enumeración exacta, simetría de Monte Carlo con semilla fija, bloqueadores, rangos ponderados y bote disputable ante un all-in mayor que el stack.
- Navegador a 390 y 1366 px. Incluye gráficas, historial parcial, conciliación, formulario compacto, resultados parciales, Sin cobro con bounties, borrador tras recarga, cambio de unidad, análisis en worker y biblioteca. El dispositivo de prueba móvil es una emulación de Chromium.
- Se conservan las pruebas de aislamiento por RLS, conflictos de revisión, exportación y restauración en PostgreSQL local, dos perfiles de navegador, uso sin conexión y PWA. La base alojada y un iPhone físico quedan pendientes de aceptación.

## diego. 0.5

El escenario de seis movimientos se ejecuta en otra base PostgreSQL local creada por la suite. El saldo pasa por 10.00, 15.00, 14.00, 13.50, 21.50, 19.00 y 32.26 USD. El beneficio es 17.26 USD. La prueba exige siete puntos en la serie con apertura, cinco resultados en la vista de torneos y un punto en la vista diaria. También abre el depósito desde su punto y concilia el saldo.

Se usa mouse a 1366 px y toque emulado a 390 px. La suite usa las mismas políticas RLS, escritura por RPC, revisiones y restauración local. Las pruebas de dominio abarcan fechas y horas desconocidas, simultaneidad, edición retroactiva, zonas horarias, saldos negativos, periodos vacíos, cientos de puntos y registros anulados o archivados.

## diego. 0.6

La muestra de ocho torneos del mismo día y sin hora produce, en dólares, 0.00, −1.00, −1.50, +1.50, −1.00, +7.00, +6.00, +5.75 y +17.26. El saldo final con $10 de capital y $5 de depósito es $32.26. La prueba usa datos ficticios en PostgreSQL local.

Se verifican 0, 1, 8, 100 y 2,249 registros, límites de posiciones, empates de hora, orden manual, historial sin hora, filtros y separación de depósitos. El navegador comprueba la serie completa de 2,249 registros paginados y la exploración de los últimos 100. Las capturas e interacciones se prueban en Chromium a 390 y 1366 px con zonas horarias de dispositivo distintas. Safari físico queda pendiente.

## diego. 0.7

- Muestra sintética con los mismos campos del resumen de referencia. Comprueba un torneo, dos entradas, inversión de $2.00, comisión de $0.16, neto de −$2.00, ROI de −100%, posición relativa de 16.19% y rivales superados de 83.98%. La serie tiene dos puntos contando el origen.
- Casos de Hold’em, PLO, Short Deck, Bounty Hunters, T$, tickets, líneas discrepantes, campos ausentes, bolsa global, archivo sin marca y ZIP inválido o sobredimensionado.
- Duplicado por plataforma e ID canónico, actualización idéntica sin aplicar cambios, fusión manual confirmada, reversión de actualización y rechazo de reversión con revisiones posteriores.
- Navegador con varios TXT, ZIP, edición, recarga del historial local y reversión. La cantidad de torneos de PostgreSQL no cambia al ejecutar la importación sintética.

## Bloque A · Diego 0.8

La referencia 0.7 pasó las 37 pruebas de dominio, lint, build, PostgreSQL local y navegador antes del cambio. Se mantienen las aserciones de las gráficas, Replay, importador sintético, exportaciones y reintentos. Las pruebas de navegación ahora entran a esas pantallas desde Póker.

- **Dominio**. Calendarios diario/semanal/mensual, año bisiesto, series antiguas semanales, traslado de dos ocurrencias a una fecha, prioridad, estado independiente de los minutos, solapamientos, claves idempotentes y distribución inicial.
- **PostgreSQL**. RPC y revisión de propietario, aislamiento entre dos UUID, rechazo de sesión anónima, perfil ajeno invisible y perfil ausente del historial financiero. La restauración de prueba recupera el perfil y su contenido. La migración adicional rechaza documentos inválidos y el reemplazo por una nota plana.
- **Navegador**. Crear y editar una rutina, aplicarla dos veces, añadir un hábito, completarlo, sustituir y mover una actividad, omitirla, cambiar la distribución de Hoy y recuperar los cambios tras recargar. Dos contextos Chromium de la misma cuenta comparan los datos. Se prueba una escritura offline y su confirmación posterior en el otro contexto. Las tablas financieras de la prueba personal quedan vacías.
- **Capturas**. Usar `DIEGO_SCREENSHOTS=/ruta npm run test:browser` para guardar las vistas de Hoy y Agenda a 390 y 1366 px. Las pruebas usan una cuenta ficticia, PostgreSQL local y Auth/HTTP simulados. Chromium verifica instalabilidad y recursos offline. La instalación en un iPhone físico, el servicio Supabase remoto y Push con pantalla bloqueada requieren verificación independiente.

## Diego 0.9 · Coach y salud física

Ejecutar `npm test`, `npm run lint`, `npm run build`, `npm run test:db` y `npm run test:browser`. Para conservar las capturas definir DIEGO_SCREENSHOTS. El navegador usa identidades de prueba y transporte simulado. La suite SQL ejecuta las migraciones en PostgreSQL aislado y comprueba permisos y reclamación de avisos.

En Coach se comprueban la evaluación voluntaria, la pausa y recuperación tras recarga, la finalización, el registro único en agenda, peso, comidas, compras y lectura desde otra sesión de navegador. El reloj de prueba avanza sin depender de recibir un tick por segundo. Las vistas se comprueban a 390 y 1366 px. La entrega de Web Push con el iPhone bloqueado necesita una suscripción real y el emisor configurado en staging según NOTIFICATIONS.md.

### Mi espacio
Las pruebas de dominio en tests/life.test.mjs comprueban centavos, pagos de tarjeta, ahorro, flujo mensual, moneda, ponderaciones y vencimientos. La suite de navegador crea dos cuentas de prueba, transfiere entre ellas, recarga y comprueba los saldos individuales y el patrimonio. También registra una evaluación y verifica la nota requerida. DIEGO_SCREENSHOTS permite inspeccionar las vistas de 390 y 1366 px.

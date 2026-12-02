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

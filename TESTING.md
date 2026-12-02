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

Si ya hay Chromium disponible, `PLAYWRIGHT_CHROMIUM_EXECUTABLE` permite elegir el ejecutable. El servidor de la prueba usa 127.0.0.1:4185. La prueba de navegador usa un backend simulado y un video mínimo generado para el ensayo.

## Verificado en desarrollo

- Compilación y lint. El build genera el manifest, el service worker y los recursos de instalación. La versión original se abrió en Chromium a 390 px y la URL de su icono devolvía HTML.
- Pruebas unitarias de centavos, coste y premios, ROI, ABI, saldo, depósitos/retiros, exposición, fechas, límites temporales, calendario, drawdown, pot odds y CSV.
- PGlite con roles y esquema Auth de prueba. Aislamiento entre dos cuentas, protección anónima, rechazo de montos inválidos, guardado idempotente, conflicto de revisión, historial financiero y conservación del legado.
- Chromium a 390 px y 1366 px. Acceso, navegación, depósito, torneo pendiente, reapertura y cierre, cronómetro, agenda, nota offline, sincronización tras reconexión, respuesta 503 y reintento, video y marcador, cartas duplicadas, exportaciones y salida. Validación de iconos, control del service worker y recarga de la app sin conexión.

## Pendiente en producción

- Verificar respaldo y restauración, roles y políticas de las tablas existentes, configuración de Auth y compatibilidad de la migración.
- Probar con la cuenta existente en dos dispositivos, sincronización real, Safari iOS, instalación desde pantalla de inicio y Edge/Windows. No se dispuso de un iPhone físico.
- Confirmar acceso a la API de tipo de cambio desde la infraestructura efectiva y revisar la cotización visible.

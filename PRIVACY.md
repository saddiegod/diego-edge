# Privacidad en Diego 0.8

El perfil es opcional. Sus campos empiezan vacíos. Puedes editar o vaciar nombre, edad, estatura, peso, objetivo y texto del objetivo. Las notas o el perfil carecen de efecto sobre el bankroll. La aplicación no incluye analítica comercial ni envía registros de bienestar a IA. El módulo de póker consulta el tipo de cambio sin enviar registros ni referencia de navegación.

Supabase Auth identifica a la persona. La base obtiene el propietario desde la sesión y aplica RLS a registros y revisiones. La RPC comprueba revisión e identificador de mutación. Un conflicto entre dispositivos conserva la copia local pendiente para exportar o descartar desde Configuración.

Perfil, distribución y tres plantillas usan documentos estructurados dentro del tipo privado journal. Cada documento tiene su propio identificador por cuenta y se separa de las notas antes de la búsqueda, los informes y el libro financiero. La base no copia journal ni activity al historial financiero. El esquema opcional de 0.8 valida la forma y los tipos de esos documentos e impide que un cliente antiguo los reemplace con texto.

**Datos en el dispositivo.** La copia y la cola de IndexedDB están separadas por cuenta. Quien controle el dispositivo o el perfil del navegador puede acceder a los datos locales. Al cerrar sesión se elimina la copia de lectura y las escrituras pendientes quedan vinculadas a la misma cuenta. Las grabaciones de Replay siguen siendo locales. Las fotos corporales corresponden a una fase posterior.

**Respaldo.** Configuración → Exportar respaldo JSON incluye los documentos privados y la cola. Es un archivo sensible en texto legible. El ensayo automatizado restaura una copia de PostgreSQL y verifica el perfil, el aislamiento y las revisiones. El procedimiento administrativo para un respaldo real está en [STAGING.md](STAGING.md). La exportación de aplicación no equivale a una restauración administrativa de cuentas. Revocar dispositivos, gestionar suscripciones y borrar copias históricas según una política de retención pertenecen a fases posteriores.

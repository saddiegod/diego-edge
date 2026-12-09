# Privacidad en Diego 0.8

El perfil es opcional. Sus campos empiezan vacíos. Puedes editar o vaciar nombre, edad, estatura, peso, objetivo y texto del objetivo. Las notas o el perfil carecen de efecto sobre el bankroll. La aplicación no incluye analítica comercial ni envía registros de bienestar a IA. El módulo de póker consulta el tipo de cambio sin enviar registros ni referencia de navegación.

Supabase Auth identifica a la persona. La base obtiene el propietario desde la sesión y aplica RLS a registros y revisiones. La RPC comprueba revisión e identificador de mutación. Un conflicto entre dispositivos conserva la copia local pendiente para exportar o descartar desde Configuración.

Perfil, distribución y tres plantillas usan documentos estructurados dentro del tipo privado journal. Cada documento tiene su propio identificador por cuenta y se separa de las notas antes de la búsqueda, los informes y el libro financiero. La base no copia journal ni activity al historial financiero. El esquema opcional de 0.8 valida la forma y los tipos de esos documentos e impide que un cliente antiguo los reemplace con texto.

**Datos en el dispositivo.** La copia y la cola de IndexedDB están separadas por cuenta. Quien controle el dispositivo o el perfil del navegador puede acceder a los datos locales. Al cerrar sesión se elimina la copia de lectura y las escrituras pendientes quedan vinculadas a la misma cuenta. Las grabaciones de Replay siguen siendo locales. Las fotos corporales corresponden a una fase posterior.

**Respaldo.** Configuración → Exportar respaldo JSON incluye los documentos privados y la cola. Es un archivo sensible en texto legible. El ensayo automatizado restaura una copia de PostgreSQL y verifica el perfil, el aislamiento y las revisiones. El procedimiento administrativo para un respaldo real está en [STAGING.md](STAGING.md). La exportación de aplicación no equivale a una restauración administrativa de cuentas. Revocar dispositivos, gestionar suscripciones y borrar copias históricas según una política de retención pertenecen a fases posteriores.

## Coach

Peso, comidas, planes y evaluación utilizan documentos privados de la cuenta con el campo healthType, separados de las notas ordinarias en 0.9. La evaluación y el equipo tienen su propia revisión. El perfil físico anterior conserva sus campos y su identificador. No se incorporaron datos reales ni fotografías al código. La sesión en curso reside por usuario en IndexedDB del dispositivo. Al finalizar, una transacción local libera el borrador y encola una escritura con el historial dentro de la actividad. La RPC sincroniza con control de revisión. Un conflicto conserva la escritura pendiente en Configuración. El respaldo JSON contiene información de bienestar en texto legible.

Las suscripciones Web Push contienen endpoints privados y claves públicas de dispositivo. Las tablas nuevas usan RLS. La función de servidor tiene acceso de servicio y permite solo destinos de proveedores push previstos. El contenido del aviso es genérico. La página de técnica del NHS se abre únicamente al tocar su enlace. Los esquemas internos funcionan sin cargar recursos de terceros.

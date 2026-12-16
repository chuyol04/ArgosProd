# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

El usuario prioritario es el Inspector de operación. Usa Argos todos los días desde computadora o teléfono y puede tener poca experiencia con herramientas digitales. Necesita identificar qué hacer primero, capturar inspecciones sin ayuda constante y terminar su trabajo con confianza.

Admin y Manager configuran catálogos, instrucciones, usuarios y accesos. En el lenguaje operativo, Supervisor es el nombre de negocio confirmado para el rol técnico `Manager`: prepara la instrucción de trabajo antes de que el Inspector comience. El usuario Cliente consulta sus reportes desde un portal de solo lectura; estos perfiles son secundarios para el siguiente ciclo de mejora.

## Product Purpose

Argos digitaliza el trabajo de inspección y sorting: prepara el contexto mediante clientes, servicios, piezas e instrucciones de trabajo; permite crear reportes y capturar cajas, series, lotes, cantidades, defectos y evidencias; y produce información revisable y exportable.

El éxito para el Inspector significa preferir el sistema sobre el proceso anterior porque le resulta claro, rápido y fácil de usar durante su jornada.

## Positioning

Argos reúne en un solo flujo operativo la instrucción asignada, la captura por caja, la distribución de defectos, las evidencias y la exportación del reporte, manteniendo trazabilidad entre el trabajo configurado y lo realmente inspeccionado.

## Operating Context

- Uso diario en una operación industrial desde escritorio o móvil.
- Flujo productivo: instrucción de trabajo → reporte → detalle → cajas → defectos y evidencias → revisión y exportación.
- El Inspector consulta catálogos, crea o actualiza reportes, detalles e incidentes, pero no administra catálogos ni elimina información protegida.
- Admin/Manager prepara la operación y la instrucción de trabajo; el Inspector ejecuta el trabajo ya preparado y consulta la instrucción como referencia.
- La captura incluye fechas, horas, turno, inspector, series o lotes, cantidades y evidencia fotográfica opcional.
- La conexión y los errores de guardado pueden interrumpir una captura; la interfaz debe comunicar claramente qué quedó guardado y qué requiere reintento.

## Capabilities and Constraints

- El sistema usa Next.js y React en el frontend, Express en el backend, MySQL para información operativa y MongoDB GridFS para archivos.
- El backend es la frontera de autorización y validación; la interfaz solo refleja permisos reales.
- Deben conservarse contratos, rutas, persistencia, cálculos, reglas de fechas y horas, modalidades RATE/FULL TIME y compatibilidad histórica.
- El selector de cliente del personal interno filtra información autorizada y no amplía privilegios.
- La ruta productiva de captura empieza en `/reportes-inspeccion`; `/inspections/create` permanece fuera del flujo por estar incompleta.
- La interfaz actual ya cuenta con patrones responsive, estados de carga/error, navegación por teclado y vistas móviles; el siguiente ciclo debe simplificar el recorrido diario del Inspector sin reabrir administración o portal del cliente.

## Brand Commitments

- Nombre del producto: Argos.
- Interfaz y mensajes operativos en español claro.
- Identidad actual de OZCAB Sorting Inspection; el siguiente ciclo mejora interacción y comprensión sin plantear un rebranding.

## Evidence on Hand

- Reglas vigentes en `docs/BUSINESS_RULES.md`.
- Modelo de datos en `docs/DATA_MODEL.md`.
- Estado de las fases UI/UX en `docs/UI_UX_ROADMAP.md`.
- Flujos técnicos y operativos en `docs/ARCHITECTURE_FLOWS.md`.
- Implementación actual del flujo del Inspector en reportes y detalles de inspección.
- No existe todavía una medición de campo documentada sobre tiempo, clics, errores o necesidad de ayuda por tarea.

## Product Principles

- Mostrar primero la siguiente acción útil del Inspector.
- Separar visualmente “Preparar trabajo” de “Ejecutar trabajo” sin crear aplicaciones, rutas o permisos duplicados.
- Reducir decisiones y clics sin ocultar información necesaria para trabajar.
- Usar lenguaje operativo directo, no terminología técnica del sistema.
- Prevenir errores durante la captura y explicar cómo corregirlos cerca del campo correspondiente.
- Mantener visible qué se guardó, qué está pendiente y cómo continuar.
- Diseñar móvil y escritorio como contextos de trabajo equivalentes, no como una tabla reducida.

## Accessibility & Inclusion

La experiencia debe servir a personas con poca práctica en PC o móvil: áreas táctiles amplias, orden visual inequívoco, texto legible, foco visible, operación por teclado, etiquetas persistentes, mensajes que no dependan solo del color y respeto a movimiento reducido. La validación debe incluir al menos un Inspector representativo usando su dispositivo habitual.

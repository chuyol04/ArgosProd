# Argos — Hoja de ruta UI/UX

Actualizado: 17 de diciembre de 2026.

## Principios

- No alterar cálculos, permisos, contratos, migraciones o destinos de persistencia durante mejoras visuales.
- No presentar rutas incompletas como funciones terminadas.
- El backend es la frontera de seguridad; la visibilidad de botones solo refleja esos permisos.
- Mantener español consistente, navegación por teclado, foco visible y comportamiento responsive.
- Medir antes de introducir optimizaciones o dependencias nuevas.

## Estado

### UI/UX-0 — Auditoría inicial

Estado: completada.

Se inventariaron pantallas y se priorizaron contraste, accesibilidad, navegación, flujo de reportes, permisos visuales, portal del cliente y administración.

### UI/UX-1 — Base compartida

Estado: completada en el commit `bd5c115`.

- Contraste y foco compartidos.
- Banner público de Login sin ampliar acceso privado.
- Documento `es-MX`.
- Contenedores, diálogos, carga, error y movimiento reducido.
- Nombres accesibles en controles principales.

### UI/UX-2 — Inicio y navegación

Estado: completada en el commit `bd5c115`.

- Inicio administrativo organizado por operación, favoritos y grupos.
- Menú móvil con Dialog, Escape, foco contenido y retorno al disparador.
- Selector de cliente responsive.
- Visibilidad de navegación coherente por rol.
- Favoritos con estados de carga, error y recuperación.

### UI/UX-3 — Reportes y detalles

Estado: completada en el commit `bd5c115`.

- Flujo Reporte → Detalle → Revisión → Exportación visible.
- Continuación directa después de crear un reporte.
- Capturas del reporte responsive.
- Contexto del detalle y explicación de guardados.
- Guardar detalle disponible también al final del formulario.
- Corrección de paginación en 320 px.

### UI/UX-4 — Catálogos e instrucciones

Estado: completada.

Pantallas:

- Clientes.
- Servicios.
- Piezas.
- Defectos.
- Instrucciones de trabajo.

Objetivos:

- Unificar encabezados, búsqueda, paginación, estados vacíos y tarjetas móviles.
- Reflejar las restricciones reales del Inspector sin modificar el backend.
- Separar datos del servicio de los usuarios con acceso.
- Organizar el modal de instrucciones en información, modalidad, defectos, colaboradores y documentos.
- Reducir scroll anidado y conservar todos los datos actuales.

Resultado:

- Encabezados, búsqueda, paginación, vacíos y tarjetas móviles comparten el mismo patrón.
- El Inspector ve los catálogos en modo consulta sin acciones de creación, edición o eliminación.
- Servicios separa los datos contractuales de los usuarios Cliente con acceso.
- El modal de instrucciones organiza información, modalidad, defectos, colaboradores y documentos con un solo desplazamiento principal.
- Validación visual realizada en 390 px y 1440 px sin cambios de contratos, rutas o persistencia.

### UI/UX-5 — Portal del cliente

Estado: completada.

- Se diferenciaron cero real, error, acceso restringido y no encontrado sin revelar recursos fuera del alcance del cliente.
- Se mejoró la lectura móvil de tarjetas, horas, gráfica, resumen y detalle de reportes.
- Evidencias y documentos conservan las rutas autorizadas; la información de cada medio se consulta al abrir la vista previa y muestra carga o fallo explícitos.
- Presupuesto medido: la lista mantiene 2 consultas paralelas; el detalle mantiene 1 consulta de reporte y 1 por detalle para incidencias. No se añadió agrupación global porque ampliaría el volumen y el alcance de datos.

### UI/UX-6 — Administración y cierre

Estado: completada.

- Se unificaron encabezados, búsqueda, paginación, estados vacíos y acciones de usuarios y archivos, con tablas de escritorio y tarjetas móviles donde corresponde.
- Roles muestra asignaciones de forma legible y evita trabajo repetido al agrupar los usuarios una sola vez.
- Archivos y evidencias incorpora carga y fallo explícitos de miniaturas, controles táctiles visibles y vista previa adaptable sin alterar sus rutas ni permisos.
- Cambio de contraseña se reorganizó como formulario accesible con validación, estados de envío y explicación del cierre de sesión.
- Se añadieron estados coherentes para acceso denegado, página no encontrada y errores recuperables de rutas protegidas.
- Los modales administrativos mejoraron su adaptación móvil, lectura de contenido largo y copia segura de contraseñas temporales.
- Validación visual completada en 390 px y 1440 px sin desbordamiento horizontal; la validación integrada con roles y persistencia reales permanece separada al final de este documento.

### UI/UX-7 — Experiencia diaria del Inspector

Estado: Bloques 1 y 2 y correctivo UI/UX-7.1 completados. UI/UX-7.2 integrada en `main` en `a9f9631`; la validación visual detallada por ancho y los estados de error siguen pendientes. No se ha autorizado su despliegue.

- Priorizar el trabajo diario del Inspector con poca experiencia digital.
- Reducir clics y hacer evidente qué acción sigue en Inicio, Reportes y Detalle.
- Modernizar la interacción con fechas y horas sin cambiar sus contratos.
- Guiar la captura de cajas, defectos y evidencias, especialmente en móvil.
- Hacer inequívocos los estados pendiente, guardando, guardado y error recuperable.
- Medir el flujo actual y validar la mejora con Inspectores representativos.

Avance del Bloque 1:

- Inicio diferencia “Mi trabajo de hoy” para Inspector y “Preparación y seguimiento” para Admin/Manager.
- Supervisor se conserva como nombre operativo del rol técnico `Manager`.
- Inspector puede abrir desde Inicio el reporte más reciente disponible o iniciar trabajo preparado.
- Catálogos permanecen accesibles como consulta secundaria para Inspector.
- Reportes muestra fecha, textos y acciones contextualizados por rol, y permite abrir un reporte indicado desde Inicio.
- Inicio y Reportes fueron validados con sesiones autenticadas de Inspector y Manager en 390 px y 1440 px, sin desbordamiento horizontal.
- La validación con filas locales pobladas requiere aplicar la migración existente de `inspection_mode`; el esquema no se alteró durante la revisión visual.
- El contrato actual no registra `updated_at`; “más reciente” corresponde al primer reporte devuelto por la API, ordenado por ID descendente.

Avance del Bloque 2:

- Detalle quedó ordenado como contexto → jornada → horario → cajas/piezas → defectos/evidencia → revisión final.
- El orden de enfoque de validaciones coincide con el recorrido visual.
- Los tres alcances de guardado existentes se explican y conservan; no se modificaron contratos ni persistencia.
- Controles modificados usan objetivos táctiles de 44 px y el formulario no introduce scroll anidado.
- Validación autenticada aprobada en 390 px y 1440 px, sin desbordamiento horizontal.
- TypeScript, ESLint focalizado, build Docker y suites completas (frontend 9/9, backend 34/34) aprobados.

Avance correctivo UI/UX-7.1:

- La creación inicial carga la instrucción asociada al reporte y permite preparar defectos antes del primer guardado.
- Los horarios con fin anterior al inicio se interpretan como jornadas que terminan al día siguiente; horas iguales permanecen inválidas.
- La interfaz explica la jornada nocturna y conserva el cálculo de horas por inspector sin cambiar campos ni persistencia.
- Los avisos ámbar del Detalle usan contraste estable en la interfaz clara.
- TypeScript, ESLint focalizado, suites completas (frontend 11/11, backend 34/34) y build Docker aprobados.
- `/inspections/create` permanece fuera del flujo productivo y no se completará como recorrido paralelo.

Avance UI/UX-7.2 — bandeja operativa del Inspector:

- Alcance aprobado en el [Issue #2 de ArgosProd](https://github.com/chuyol04/ArgosProd/issues/2), Variante A: Inicio enfocado y Reportes como única bandeja.
- Inicio del Inspector prioriza el primer reporte de la consulta actual, identifica IT, reporte, cliente, servicio, pieza, fecha inicial y totales sólo cuando existen.
- “Iniciar trabajo preparado” permanece visible y conserva la selección de una instrucción autorizada antes de crear el reporte.
- Reportes usa tarjetas en móvil y tablet y reserva la tabla para anchos de escritorio que admiten sus columnas sin desplazamiento horizontal.
- Las acciones distinguen abrir reporte, agregar captura y abrir una captura existente sin inferir estados de cierre o trabajo en curso.
- El modal de creación muestra el contexto heredado de la IT y mantiene fecha y confirmación obligatorias; no crea reportes al seleccionar una instrucción.
- Los fallos de carga se separan de los estados vacíos y ofrecen recuperación según el error disponible.
- No se modificaron backend, esquema, permisos, aislamiento de clientes, cálculos, persistencia, exportación ni rutas.
- UI/UX-7.3 (caja activa y corrección de cajas temporales) permanece fuera de esta fase.

Avance UI/UX-7.3 en rama de trabajo: identidad automática del Inspector aplicada en interfaz y backend; Admin y Manager conservan la selección. Se añadió edición de cajas pendientes conservando su identidad, búsqueda y actualización de defectos, y ajustes de ancho móvil. Pendientes la comprobación visual en teléfono y la revisión integral de la fase antes de integrar o desplegar.

UI/UX-7.3.1 para revisión: una caja activa en creación, lista de cajas pendientes y totales adaptable, controles de cantidad y confirmaciones antes de descartar o eliminar. Una caja con defectos pendientes no se elimina hasta resolverlos. Los registros existentes conservan sus guardados individuales. Defectos en línea y revisión final corresponden a 7.3.2 y 7.3.3; la validación visual autenticada sigue pendiente.

UI/UX-7.3.1: implementación cerrada en la rama de trabajo. El aviso al navegar hacia atrás depende de las capacidades del navegador; en recorridos no cancelables puede perderse la captura y no existe recuperación en memoria entre páginas. La validación autenticada y física, incluida esta limitación, queda pendiente en 7.3.4 antes de liberar.

UI/UX-7.3.2 en rama de trabajo: captura en línea de defectos para cajas pendientes, búsqueda sin acentos, evidencia opcional y estados separados de catálogo vacío y fallo con reintento. Los defectos de capturas existentes conservan su edición y guardado individuales. Pendientes la revisión de la entrega y la validación integral autenticada de 7.3.4.

UI/UX-7.3.3 en rama de trabajo para revisión: resumen de jornada y modalidad, avisos de guardado diferenciado y recuperación manual ante guardado parcial. Las operaciones de defectos con resultado incierto deben comprobarse en el detalle antes de repetirlas. La validación visual, autenticada y física sigue pendiente en 7.3.4; el riesgo de navegación no cancelable sigue abierto antes de liberar.

UI/UX-7.3.4 en curso: corregidos el descarte de un defecto en edición, la interacción durante el envío y el tratamiento de creación con resultado incierto. La matriz autenticada 390/768/1024/1440, roles, cámara y guardado real sigue pendiente por falta de entorno y cuentas de prueba; no se considera validada. La pérdida de borrador en navegación no cancelable requiere solución o aceptación explícita antes de integrar y liberar.

Plan detallado: [`INSPECTOR_UX_PLAN.md`](INSPECTOR_UX_PLAN.md).

### Alcance funcional separado

`/inspections/create` contiene un formulario incompleto y no forma parte de las fases visuales. Requiere una decisión funcional antes de implementarlo o retirarlo.

## Protocolo compacto para las siguientes fases

Para reducir costo y tiempo sin perder control:

1. Descubrir únicamente los componentes y contratos de la fase.
2. Implementar primero patrones compartidos y después casos particulares.
3. Durante el desarrollo, ejecutar TypeScript y ESLint solo sobre archivos afectados.
4. Revisar visualmente 390 px y 1440 px.
5. Ejecutar todas las pruebas y el build de producción una vez al terminar la fase.
6. Ampliar a 320/768/1024 solo si aparece un problema o en la validación final.
7. No crear harnesses nuevos salvo que una interacción protegida no pueda comprobarse de otra forma.
8. Conservar reportes breves y un commit por fase.

## Validación integrada final

Pendiente con cuentas de prueba y datos no sensibles:

- navegación por Admin, Manager, Inspector y Cliente;
- cambio de cliente y opción Todos;
- creación de reporte y detalle;
- varias cajas y varios defectos por caja;
- recuperación de errores y guardados parciales;
- exportación Excel;
- documentos y evidencias;
- autorización real del backend;
- responsive en 320, 390, 768, 1024 y 1440 px.

Las capturas de componentes no sustituyen pruebas E2E de autenticación, autorización o persistencia.

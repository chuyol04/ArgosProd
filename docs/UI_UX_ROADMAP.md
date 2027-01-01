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

Estado: implementación hasta UI/UX-7.3.4 integrada en `main` en `4e595b7`. Falta completar la verificación autenticada y física de esta versión. El estado del despliegue en la VPS no se ha verificado.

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

Avance UI/UX-7.3 integrado:

- Identidad automática del Inspector en interfaz y backend. Admin y Manager conservan la selección.
- 7.3.1: una caja activa, edición de cajas pendientes con identidad estable, totales y confirmaciones antes de descartar o eliminar. Los registros existentes conservan sus guardados individuales.
- 7.3.2: defectos en línea, búsqueda sin acentos y evidencia opcional. El catálogo distingue vacío y fallo con reintento.
- 7.3.3 y 7.3.4: revisión de jornada y modalidad, recuperación manual de guardado parcial, bloqueo durante el envío y verificación del reporte cuando el resultado de la creación es incierto.
- El propietario aceptó para la integración la posibilidad de perder una captura al usar Atrás en un recorrido no cancelable. Falta comprobar en navegador autenticado los cuatro anchos, roles, guardado y cámara física. [Decisión e integración en el Issue #2](https://github.com/chuyol04/ArgosProd/issues/2#issuecomment-7835611007).

El propietario confirmó la revisión manual de la versión `f800947` en sus dispositivos. La [matriz de verificación](UI_UX_7_PROGRESS.md#próxima-validación-de-uiux-73) conserva los casos que todavía no cuentan con evidencia individual. El [plan del Inspector](INSPECTOR_UX_PLAN.md) conserva los objetivos y las métricas del ciclo.

### Preparación y seguimiento de Admin y Manager

- **Preparación.** Inicio enlaza a Instrucciones de trabajo. Allí se define servicio, pieza, fecha de inicio de la contención, modalidad, defectos, colaboradores y documentos. Los permisos siguen dependiendo del rol y del alcance de cliente.
- **Seguimiento.** Inicio enlaza a Reportes, que agrupa las capturas por instrucción. Los detalles siguen siendo la entrada para revisar o corregir una jornada. La bandeja no tiene un estado operativo explícito de reporte activo, cerrado o pendiente de revisión.
- **Recuperación de una IT creada.** Integrada en `main` en [`37cc48b`](https://github.com/chuyol04/ArgosProd/pull/4) con aprobación del propietario. Si se crea una IT pero falla un paso posterior, se muestra su ID y lo que no se pudo confirmar. Desde ese aviso se abre el registro existente para completar lo pendiente.
- **Seguimiento por instrucción.** Integrado en `main` en [`3042d85`](https://github.com/chuyol04/ArgosProd/pull/5). La bandeja identifica el filtro que aplica «Ver reportes». Al quitarlo se vuelve a la primera página y se conserva la búsqueda, las filas por página y el cliente seleccionado.
- **Localizar capturas.** Cuando un reporte tiene varias capturas, Admin y Manager pueden buscar por inspector, fecha, turno, número de detalle, serie o lote. La búsqueda se aplica a las capturas del reporte abierto y cada resultado lleva al detalle existente. El propietario confirmó la prueba manual de este recorrido para Admin y Manager en la [PR #6](https://github.com/chuyol04/ArgosProd/pull/6). La validación integrada sigue pendiente.

## Optimización técnica — herramientas con Bun

Integrado en `main` en [`f800947`](https://github.com/chuyol04/ArgosProd/pull/3). La instalación de dependencias y las suites usan Bun 1.5.0. Cada aplicación tiene un `bun.lock` migrado desde npm con las versiones del piloto. El lockfile anterior de pnpm del frontend fijaba Next.js 15.4.4, mientras que el de npm fijaba 15.4.10. Los Dockerfiles y Compose de desarrollo instalan con `bun install --frozen-lockfile`. Next.js y Express conservan Node.js como runtime.

Piloto sobre `4e595b7` con Bun 1.5.0: se generaron e instalaron ambos lockfiles en Windows y Alpine. En Alpine pasaron 32 pruebas de frontend con Bun y 37 de backend con Bun y Node. Node cargó SWC, Sharp, Lightning CSS y Tailwind Oxide. Bun omitió cuatro scripts de instalación en frontend y dos en backend con su política predeterminada.

El build de Next generó el artefacto `standalone` y `tsc --noEmit` pasó. Al arrancar el artefacto con Node en el contenedor de prueba, `/login` devolvió 200 y `/home` redirigió a `/login` con 307 sin sesión. Se mantuvo el aviso conocido por falta de `EXPRESS_BASE_URL` al generar `/inspections/create`. Quedan por probar la sesión real y el flujo con datos.

Verificación de la migración: instalación congelada y 69 pruebas en Windows, ESLint y TypeScript del frontend, y compilación de ambas imágenes en Alpine. Las imágenes finales arrancaron con Node. El frontend sirvió `/login` y un recurso estático y redirigió `/home` sin sesión. El backend devolvió 401 en `/reports` sin sesión. La prueba HTTP está aislada y no usa credenciales reales.

Como referencia preliminar, en el mismo contenedor Alpine las 37 pruebas del backend tardaron 191 ms con Bun y 1033 ms con Node 20.20.2, medianas de tres ejecuciones tras calentamiento. La instalación de producción del backend, con el mismo manifiesto y los locks equivalentes, tardó 8,4 s con Bun y 27,3 s con npm en una corrida con cachés vacías. Con caché caliente y sin reutilizar `node_modules`, las medianas de tres corridas alternadas fueron 4,9 s y 50,0 s, respectivamente. Los tiempos variaron entre corridas y reflejan el contenedor local, no la VPS ni el tiempo de respuesta de Argos.

- **Instalación y pruebas.** El piloto verificó instalación congelada en Windows y Alpine y la carga de paquetes nativos. Las suites usan `bun run test` desde cada aplicación.
- **Formato.** Empezar con `bun fmt --check` en archivos nuevos o modificados. Los valores por defecto marcaron 169 archivos en `src` y `tests` del frontend. Separar cualquier normalización masiva.
- **Lint y tipos.** Conservar los controles actuales hasta comprobar paridad. `bun lint --no-script src` terminó con 11 advertencias y aún usa dependencias de ESLint para cargar la configuración y ejecutar reglas de Next.js y accesibilidad. `bun check` reportó dos imports CSS sin declaración que `tsc` acepta. Las pruebas todavía usan la API `typescript.transpileModule`.
- **Validación manual.** El propietario realizará las pruebas visuales y de interacción en los dispositivos de trabajo. Registrar sus resultados en la matriz de UI/UX-7.3 antes de atribuir cobertura al flujo autenticado.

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

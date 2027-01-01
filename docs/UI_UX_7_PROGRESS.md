# Argos — Seguimiento UI/UX-7

Última actualización: 31 de diciembre de 2026. Los Bloques 1 y 2 y sus pruebas de esta página son antecedentes de la versión actual.

## Objetivo de la fase

Simplificar el trabajo diario del Inspector para que una persona con poca experiencia digital pueda encontrar, iniciar, continuar y guardar una inspección con menos clics, especialmente desde móvil.

Plan de trabajo: [`INSPECTOR_UX_PLAN.md`](INSPECTOR_UX_PLAN.md).

## Estado actual

**UI/UX-7.3.4 integrada en `main` en `4e595b7`.** Las revisiones visuales descritas para los Bloques 1 y 2 corresponden a versiones anteriores. Falta la validación de la versión integrada con cuentas de prueba y dispositivo físico.

### Completado

- Inspector confirmado como usuario prioritario.
- Contexto confirmado: uso diario, poca experiencia con PC/móvil y necesidad de superar el proceso anterior.
- Problemas declarados: jerarquía de botones, orden de pasos, accesos, controles anticuados de fecha/hora y experiencia móvil.
- Resultado esperado confirmado: menos clics y uso sin ayuda frecuente.
- Creado `PRODUCT.md` como contexto durable del producto.
- Creado `docs/INSPECTOR_UX_PLAN.md` con prioridades P0–P2, métricas y criterios de salida.
- Añadida UI/UX-7 al roadmap como fase planificada.
- Validado el alcance técnico mediante Graphify y codebase-memory-mcp.
- Superficies prioritarias identificadas: Inicio, Reportes de inspección y Detalle de inspección.
- Flujo crítico delimitado: seleccionar cliente → localizar/crear reporte → capturar detalle → cajas → defectos/evidencias → guardar.
- Reglas de negocio y permisos marcados como invariantes.
- Crítica UX dual completada sobre Inicio, Reportes y Detalle: evaluación de diseño independiente más detector determinista.
- Puntaje inicial Nielsen: **23/40**; la base es usable, pero mantiene fricción importante para el Inspector prioritario.
- Confirmado el principio “Admin/Supervisor prepara; Inspector ejecuta”. La UI debe separar intención laboral, no inventar permisos.
- Confirmado que Supervisor corresponde al rol técnico `Manager`; no se añade un rol ni permiso nuevo.

### Hallazgos iniciales

- `InspectionDetailForm.tsx` concentra secuencia, validación, fechas, horas, cajas, defectos, evidencias y guardado; es el principal punto de riesgo y oportunidad.
- `ReportModal.tsx` y la lista de reportes determinan si el Inspector comprende qué abrir, crear o continuar.
- `Home.tsx` ya tiene accesos rápidos, pero UI/UX-7 debe evaluar si prioriza claramente el trabajo pendiente del Inspector.
- Existen helpers de fechas, horas, cajas y resumen que deben reutilizarse; la mejora no debe duplicar cálculos.
- Los catálogos ya reflejan el modo de consulta del Inspector y no son el foco principal de esta fase.
- La ruta `/inspections/create` está incompleta y queda expresamente fuera de UI/UX-7.
- La UI actual modela permisos, pero no intención: Inicio todavía da gran peso a catálogos y ofrece “Capturar detalle” fuera del contexto preparado.
- El orden actual del detalle inicia con cajas antes de jornada/fecha/hora, contrario al orden mental esperado.
- Existen tres alcances de guardado perceptibles: detalle, caja y defecto; requieren estados inequívocos.
- El detector automático devolvió 0 hallazgos, pero la revisión de fuente encontró controles compartidos de 32–40 px, por debajo del objetivo táctil de 44 px.
- Reportes ya tiene tabla/tarjetas responsive y controles accesibles, pero no muestra fecha o una prioridad operativa suficiente para reconocer qué continuar.

### Implementado en Bloque 1

- Inicio usa “Mi trabajo de hoy” y acciones operativas para Inspector.
- Inicio usa “Preparación y seguimiento” para Admin/Manager.
- Se eliminó del Inicio el acceso principal a crear un detalle sin contexto.
- “Continuar captura” abre el reporte más reciente disponible mediante `report_id` en la URL.
- Si no existen reportes, “Iniciar trabajo preparado” abre el modal de nuevo reporte mediante `new_report=1`.
- Si falla la consulta reciente, Inicio muestra un error explícito y dirige a Reportes sin fingir un estado vacío.
- Catálogos e instrucciones quedan dentro de “Consulta y referencia” para Inspector.
- Reportes muestra fecha y adapta encabezados, acciones y estados vacíos al rol.
- Acciones primarias y búsqueda modificadas usan objetivos táctiles de al menos 44 px.
- Validación autenticada completada en Inicio y Reportes para Inspector y Manager, en 390 × 844 px y 1440 × 1000 px.
- Las ocho combinaciones mostraron el encabezado esperado y no presentaron desbordamiento horizontal.
- La revisión visual detectó y corrigió una acción duplicada de “Ver reportes” en el estado de error del Inicio del Inspector.
- Los estados de error y vacío se comportan correctamente; la validación local de filas pobladas quedó limitada por una migración pendiente en la base Docker (`inspection_mode`). No se modificó el esquema.

### Implementado en Bloque 2

- Detalle sigue una secuencia única: contexto → jornada → horario → cajas/piezas → defectos/evidencia → revisión final.
- El primer error enfocado al guardar respeta ese mismo orden visual; las cajas ya no interrumpen antes de completar la jornada.
- Fechas, horas y semana automática están agrupadas según la tarea, sin modificar helpers ni valores enviados.
- La modalidad de inspección y el rate se conservaron como información de revisión; sus cálculos no cambiaron.
- Cajas existentes y defectos mantienen sus guardados independientes; en creación continúan registrándose junto con el detalle.
- La revisión final resume cajas, inspeccionadas, rechazadas y piezas distribuidas en defectos, seguida por comentarios y la acción primaria.
- Los controles modificados de jornada, horario, cajas, defectos y evidencia usan objetivos táctiles de al menos 44 px.
- Se eliminó la acción prematura “Guardar detalle” del encabezado; el guardado principal aparece al terminar la revisión.

## Línea base por recopilar

Usar datos no sensibles y el dispositivo habitual del Inspector. Registrar para cada tarea: tiempo, clics/toques, dudas, errores, ayuda solicitada y estado final.

| Tarea | Tiempo | Clics/toques | Errores | Ayuda | Observaciones |
|---|---:|---:|---:|---:|---|
| Iniciar sesión y elegir cliente | Pendiente | Pendiente | Pendiente | Pendiente | |
| Encontrar y retomar un reporte | Pendiente | Pendiente | Pendiente | Pendiente | |
| Crear un reporte | Pendiente | Pendiente | Pendiente | Pendiente | |
| Capturar fechas, turno y horas | Pendiente | Pendiente | Pendiente | Pendiente | |
| Agregar caja con serie o lote | Pendiente | Pendiente | Pendiente | Pendiente | |
| Distribuir rechazadas en defectos | Pendiente | Pendiente | Pendiente | Pendiente | |
| Adjuntar o tomar evidencia | Pendiente | Pendiente | Pendiente | Pendiente | |
| Corregir validación y guardar | Pendiente | Pendiente | Pendiente | Pendiente | |

## Próxima validación de UI/UX-7.3

El propietario hará la validación manual en sus dispositivos de trabajo. Usar cuentas autorizadas y registros ficticios en un entorno aislado. Registrar SHA, navegador, ancho, rol y resultado de cada caso. En móvil, anotar también el modelo y el sistema. Conservar la evidencia sin datos sensibles.

| Caso | Resultado esperado | Estado |
|---|---|---|
| Inspector en 390, 768, 1024 y 1440 px | Inicio y Reportes permiten encontrar el trabajo. Detalle se usa sin desbordamiento horizontal y señala dónde corregir un error. | Pendiente |
| Inspector, Manager y Admin | Se respeta la identidad del Inspector y la selección permitida para los otros roles. Cambiar de cliente conserva la captura al cancelar y aplica el alcance autorizado al confirmar. | Pendiente |
| Captura y relectura | Verificar caja sin rechazos y caja con rechazo, jornada nocturna, RATE/FULL TIME, distribución de defectos y totales tras volver a abrir el detalle. | Pendiente |
| Cámara y archivo en teléfono físico | La vista previa corresponde al archivo elegido. La evidencia confirmada aparece en el detalle, incluso tras recargar. | Pendiente |
| Errores, guardado parcial e incertidumbre | El catálogo vacío se distingue de un fallo. Tras un guardado parcial o una respuesta incierta, se puede comprobar qué se registró sin duplicar el detalle. | Pendiente |
| Atrás y salida | Verificar cuándo aparece el aviso. Registrar los recorridos no cancelables y si se pierde la captura. | Pendiente, riesgo aceptado para integrar |

La validación integrada más amplia incluye el portal Cliente, el aislamiento entre clientes y la exportación. Registrar diferencias reproducibles antes de ampliar el diseño.

Prioridades resultantes de la crítica:

1. Separar intención por rol: Preparar/Supervisar para Admin-Manager y Ejecutar para Inspector.
2. Convertir Inicio del Inspector en “Mi trabajo” y eliminar el atajo descontextualizado a crear detalle.
3. Reordenar Detalle: contexto → jornada → tiempo → cajas → defectos/evidencia → revisión.
4. Hacer inequívocos los estados pendiente/guardando/guardado/error para detalle, cajas y defectos.
5. Mejorar Reportes como cola operativa y elevar objetivos táctiles/accesibilidad móvil.

Decisiones confirmadas:

- Supervisor corresponde al rol técnico `Manager`.
- “Continuar captura” abre el reporte más reciente disponible.
- El contrato actual no tiene `created_at` ni `updated_at`; en Bloque 1 “más reciente” usa el primer reporte devuelto por la API, ordenado por ID descendente. Una última modificación exacta requiere una decisión funcional separada.
- La implementación se divide: Bloque 1 cubre Inicio + Reportes; Bloque 2 cubrirá el reordenamiento de Detalle después de caracterizar sus guardados.

Para completar UI/UX-7 todavía se necesita evaluar con datos representativos:

1. Modal de nuevo reporte con una instrucción preparada.
2. Detalle de inspección al inicio y con varias cajas/defectos.
3. Estados pendiente, guardando, guardado y error recuperable.
4. Los mismos estados en 390 px y 1440 px.

## Protocolo de continuidad

Al reanudar en otra sesión:

1. Leer `HANDOFF.md`, `PRODUCT.md`, este archivo y `docs/INSPECTOR_UX_PLAN.md`.
2. Revisar `git status --short`, `git log -2 --oneline` y la disponibilidad de Docker.
3. Consultar primero codebase-memory-mcp y después `graphify-out/graph.json` para relaciones transversales.
4. Continuar desde la [matriz de validación](#próxima-validación-de-uiux-73).
5. Actualizar este archivo al cerrar cada bloque con: fecha, archivos cambiados, validaciones, hallazgos y siguiente acción.
6. Actualizar `HANDOFF.md` si cambia el estado global, aparece un riesgo o se toma una decisión durable.

## Registro de sesiones

### 16 de diciembre de 2026 — Inicio de UI/UX-7

- Se definió el Inspector como usuario prioritario y la interfaz como superficie de modo Operate.
- Se documentaron producto, plan, métricas e invariantes.
- No se modificó código fuente.
- Docker local no estuvo disponible: no existe el pipe de Docker Desktop en esta sesión. También se detectaron variables públicas de Firebase ausentes en el entorno local.
- Git permanece en `main` sobre `1dfbc65`; los nuevos documentos están sin rastrear y `docs/UI_UX_ROADMAP.md` está modificado.
- Siguiente paso: crítica UX y línea base del recorrido actual.

### 16 de diciembre de 2026 — Crítica UX inicial

- Se ejecutaron dos evaluaciones independientes autorizadas por el usuario.
- Assessment A evaluó jerarquía, carga cognitiva, heurísticas y personas; resultado Nielsen 23/40.
- Assessment B ejecutó una vez el detector sobre `ArgosFrontEnd/src/app/(protected)`: 0 hallazgos automáticos. El resultado no cubre ergonomía, jerarquía ni flujo autenticado.
- No hubo navegador autenticado: `127.0.0.1:3000` no respondió y Docker local seguía sin engine.
- Se confirmó por fuente la separación de permisos de Instrucciones de trabajo y la falta de separación equivalente en la jerarquía de Inicio.
- Se incorporó el modelo visual Preparar → Ejecutar → Supervisar.
- No se modificó código fuente.
- Siguiente paso: confirmar equivalencia Supervisor/Manager, criterio de “continuar captura” y alcance del primer bloque.

### 16 de diciembre de 2026 — UI/UX-7 Bloque 1

- Confirmado: Supervisor corresponde al rol `Manager`.
- Confirmado: Continuar captura debe abrir el reporte más reciente.
- Implementada la separación visual de Inicio y Reportes por intención laboral.
- Archivos de interfaz modificados: `home/page.tsx`, `Home.tsx` y `ReportsTable.tsx`.
- Backend, esquema, permisos, contratos y `InspectionDetailForm` permanecen sin cambios.
- TypeScript: aprobado con `npx tsc --noEmit`.
- ESLint focalizado: aprobado para los tres archivos afectados.
- Detector Impeccable: dos advertencias únicamente en `graphify-out/graph.html`; no corresponden a los archivos UI del bloque.
- Validación visual autenticada aprobada en ocho vistas: Inicio y Reportes, Inspector y Manager, 390 y 1440 px; sin desbordamiento horizontal.
- Corregida durante la revisión la duplicación de “Ver reportes” en el estado de error del Inspector.
- TypeScript y ESLint focalizado volvieron a aprobar después de la corrección.
- Build Docker de frontend aprobado; `/home` se conserva como ruta dinámica. Persiste la advertencia conocida de `EXPRESS_BASE_URL` durante la generación estática de `/inspections/create`.
- La base MySQL local no tiene aplicada `migrations/add_inspection_mode_start_date_and_serial_lots.sql`; el backend devuelve `ER_BAD_FIELD_ERROR` al consultar reportes. No se aplicó la migración sin autorización y por ello la prueba visual cubrió error/vacío, no filas pobladas.
- Las pruebas completas permanecen reservadas para el cierre de UI/UX-7.
- Siguiente paso: Bloque 2, caracterización y reorganización del formulario de Detalle.

### 16 de diciembre de 2026 — UI/UX-7 Bloque 2

- Caracterizados los tres alcances de guardado: detalle, caja existente y defecto/evidencia.
- Reorganizado `InspectionDetailForm.tsx` en cinco pasos operativos, conservando acciones, payloads, validaciones, permisos y cálculos.
- Elevados objetivos táctiles en `SerialNumbersInput.tsx` y `DefectsSection.tsx` sin cambiar su lógica.
- TypeScript aprobado; ESLint focalizado sin errores y con dos advertencias preexistentes por `<img>` en vistas previas locales.
- Detector Impeccable ejecutado una vez: sólo señaló `graphify-out/graph.html`, fuera del alcance de la interfaz.
- Build Docker del frontend aprobado; conserva la advertencia conocida de `EXPRESS_BASE_URL` en la ruta incompleta `/inspections/create`.
- Validación visual autenticada como Inspector aprobada en 390 × 844 px y 1440 × 1000 px, con orden correcto y sin desbordamiento horizontal.
- Pruebas completas aprobadas: frontend 9/9 y backend 34/34. Frontend conserva las advertencias conocidas `MODULE_TYPELESS_PACKAGE_JSON`.
- La base local sigue sin la migración de `inspection_mode`; por ello la validación visual usó el formulario sin reporte poblado y no ejercitó el modal de defecto con datos reales.
- Siguiente paso: recorrido real en producción por el usuario y registro de hallazgos reproducibles.

### 17 de diciembre de 2026 — UI/UX-7.1, hallazgos productivos

- La primera revisión en producción confirmó tres diferencias reproducibles: bajo contraste en avisos ámbar, catálogo de defectos ausente antes del primer guardado y rechazo de jornadas que cruzan medianoche.
- Corregido el mapeo de opciones de reporte para conservar `work_instruction_id`, problema, modalidad y rate; el mecanismo existente de defectos pendientes puede operar desde la creación.
- Horarios con fin anterior al inicio se calculan hasta el día siguiente y muestran esa interpretación; inicio y fin iguales siguen siendo inválidos. Backend y frontend aceptan la misma regla sin cambios de esquema o payload.
- Añadidas pruebas focalizadas para horario normal, nocturno, igual y malformado; la prueba de creación backend verifica persistencia de 20:00 a 08:00 como 12 horas.
- TypeScript aprobado. ESLint focalizado sin errores y con las dos advertencias preexistentes por `<img>` en `DefectsSection.tsx`. Pruebas focalizadas aprobadas: frontend 2/2 y backend 8/8.
- El detector Impeccable no reportó hallazgos en los archivos modificados; sólo conserva dos advertencias en `graphify-out/graph.html`, fuera del producto.
- Decisión posterior a UI/UX-7: continuar con la experiencia Admin/Manager. No completar `/inspections/create`, porque duplicaría la ruta productiva que inicia en Reportes.
- Suites completas aprobadas: frontend 11/11 y backend 34/34. Build Docker de frontend y backend aprobado; conserva la advertencia conocida de `EXPRESS_BASE_URL` al prerenderizar `/inspections/create`.
- Los contenedores locales quedaron saludables; MySQL conserva el puerto local 3308 porque otro proyecto utiliza 3307. No se modificó `docker-compose.yml` de forma permanente.
- Pendiente antes de cerrar: comprobación autenticada en 390 px y 1440 px con un reporte que tenga defectos configurados y una jornada nocturna.

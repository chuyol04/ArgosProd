# HANDOFF — Argos

Última actualización: 18 de diciembre de 2026.

**Continuidad UI/UX-7.3:** trabajar en `feature/ui-ux-7-3-inspector`. La implementación de 7.3.1 se cerró con riesgo residual documentado de pérdida de borrador en navegación no cancelable; 7.3.2 incorpora captura en línea de defectos y evidencia para revisión; 7.3.3 añade revisión de jornada y guardado parcial con recuperación manual para revisión. La validación autenticada, visual y física queda pendiente en 7.3.4 antes de liberar. Consultar el Issue #2 y el roadmap para el estado y SHA más recientes; no integrar ni desplegar sin autorización.

**UI/UX-7.3.4 en curso:** correcciones para defecto sin confirmar, bloqueo durante envío y resultado incierto de creación. El propietario informó que no cuenta con entorno aislado accesible desde teléfono ni cuentas de prueba. Permanecen bloqueadas la matriz autenticada y física y la decisión sobre la pérdida de borrador en recorridos no cancelables; no integrar ni liberar hasta satisfacer esas condiciones. Consultar el Issue #2 para pruebas y SHA.

**Actualización de continuidad:** UI/UX-7.2 y las correcciones del modal se integraron en `main` en `a9f9631`, con autorización del propietario. El propietario informó que revisó Inspector, Manager y Admin sin problemas; sigue pendiente documentar la matriz visual por ancho y los estados de error. La integración no implica despliegue. Las secciones históricas siguientes pueden describir estados anteriores.

## 1. Estado general

Argos es un sistema de gestión de inspecciones y sorting. La rama activa es `main`; `HEAD` y `origin/main` están en `d898c94`. Las fases UI/UX 0 a 6 están terminadas. UI/UX-7 tiene implementados los Bloques 1 y 2; UI/UX-7.1 corrige tres hallazgos de la primera validación productiva y permanece sin commit.

El flujo funcional vigente es:

`Cliente → Servicio → Pieza → Instrucción de trabajo → Reporte → Detalle de inspección → Cajas/series/lotes → Defectos, incidencias y evidencia → Revisión/exportación Excel`

Producción fue actualizada a `d898c94` y el propietario comprobó Reportes, el modal de reporte y Detalle con el rol Inspector. La siguiente comprobación productiva debe cubrir las correcciones UI/UX-7.1 después de desplegarlas.

## 2. Arquitectura actual

- **Frontend:** Next.js 15 con App Router, React 19 y TypeScript. La interfaz usa Tailwind CSS, componentes compartidos y primitivas Radix.
- **Backend:** Node.js con Express; handlers por dominio, middleware de autenticación/autorización y helpers de alcance por cliente.
- **Autenticación:** Firebase Authentication. El frontend intercambia el `idToken` por una cookie de sesión `httpOnly` y segura; Express verifica esa cookie y resuelve al usuario registrado.
- **Datos relacionales:** MySQL 8 para usuarios, clientes, servicios, piezas, reportes, detalles, cajas, defectos, incidencias y relaciones de acceso.
- **Archivos/evidencia:** MongoDB 7 con GridFS para fotografías y medios asociados.
- **Infraestructura:** Docker Compose ejecuta frontend, backend, MySQL, MongoDB y respaldo. Nginx publica el sistema por 80/443; los servicios de aplicación y datos se exponen sólo en localhost.
- **Producción conocida:** `/opt/argos` en Hostinger, dominio `ozcabsorting.systems`. Los secretos viven fuera de Git en archivos `.env` del servidor.

## 3. Funcionalidades existentes

- Administración de clientes, servicios, piezas, defectos, usuarios, roles y accesos al portal.
- Instrucciones de trabajo vinculadas al flujo operativo.
- Creación y seguimiento de reportes y detalles de inspección.
- Captura de hasta 20 cajas por detalle, mediante serie, lote o ambos.
- Distribución de piezas rechazadas entre defectos e incidencias con evidencia.
- Cálculo de horas, tasa estimada y totales inspeccionados/rechazados/aceptados.
- Revisión, resumen y exportación a Excel.
- Portal de cliente de sólo lectura, limitado a clientes y servicios asignados.
- Interfaz adaptable a escritorio y móvil, con búsqueda, paginación, estados vacíos y tarjetas móviles unificados en los módulos intervenidos.
- Filtro global de cliente para Admin, Manager e Inspector. El rol Cliente no lo ve y continúa limitado por el backend.

### Roles efectivos

- **Admin:** administración completa y operación.
- **Manager:** operación y consulta según las rutas existentes; sin asumir privilegios administrativos no otorgados.
- **Inspector:** crea y actualiza reportes, detalles e incidencias; consulta catálogos, pero sus escrituras administrativas y eliminaciones restringidas permanecen bloqueadas.
- **Cliente:** portal de consulta de sólo lectura y alcance limitado por `users.client_id` y `service_client_users`.

## 4. Reglas de negocio invariantes

- `accepted_count` siempre se calcula como inspeccionadas menos rechazadas; nunca se captura manualmente.
- Cada detalle admite como máximo 20 cajas. Cada caja necesita serie, lote o ambos.
- En cajas sólo con lote, `serial_number` debe persistirse como `NULL`. Lotes repetidos representan cajas distintas y no deben fusionarse.
- La suma de cantidades asignadas a defectos por caja no puede exceder sus piezas rechazadas. Se permiten varios defectos en una caja.
- Las horas trabajadas se derivan de inicio y fin por inspector. Si la hora final es menor, la jornada termina al día siguiente; horas iguales son inválidas. La tasa estimada es un cálculo separado y no reemplaza las horas reales.
- Deben preservarse las validaciones de fechas, horas y semanas, junto con las reglas de expansión de filas en Excel.
- El aislamiento de clientes se aplica en el backend. Ocultar controles en la UI no constituye una barrera de seguridad.
- No se deben alterar contratos API, rutas, persistencia, cálculos ni precedencia de roles sin una decisión explícita y pruebas específicas.

## 5. Hallazgos del análisis de código

- El alcance por cliente está centralizado en `ArgosBackEnd/lib/helpers/clientScope.js` y es utilizado por reportes, detalles, incidencias, instrucciones, dashboard, medios, servicios y exportación. Para Cliente, el helper fuerza el cliente y usuario autenticados e ignora filtros externos; para personal interno permite `client_id` como filtro.
- `ArgosBackEnd/middleware/clientGuard.js` mantiene separadas las restricciones de escritura de catálogos para Inspector y las restricciones de eliminación.
- El selector global de cliente es un filtro de datos, no una elevación de permisos.
- `InspectionDetailForm.tsx` concentra demasiadas responsabilidades: estado, validación, foco, inspectores, fechas, horas, cajas, tasa, defectos, altas, cambios, eliminación y renderizado. Tiene aproximadamente 966 líneas y es el principal candidato a refactor controlado.
- Parte del dominio ya está separada en `SerialNumbersInput`, `DefectsSection`, `inspectionBox.ts` y `dateTimeUtils.ts`; cualquier refactor debe aprovechar estas fronteras y conservar el comportamiento exacto.
- La comunidad de componentes UI detectada por Graphify no justifica dividir el sistema de diseño: la centralidad de `Button`, `cn`, React y Next corresponde a reutilización normal.
- `src/components/ui/form.tsx` sólo tiene un consumidor directo relevante en la ruta incompleta `/inspections/create`. No conviene reorganizarlo antes de decidir el destino de esa ruta.
- `/inspections/create` no es el flujo productivo; la operación real inicia en `/reportes-inspeccion`. Se decidió no completarla como recorrido paralelo; cualquier retiro o redirección requiere confirmar primero que no tenga consumidores externos.
- En creación, `fetchReportOptions()` descartaba `work_instruction_id`, aunque el endpoint sí lo entrega. Esto impedía cargar defectos hasta guardar y volver a editar; el flujo pendiente ya existente no requería rediseño.
- Frontend y backend rechazaban `fin < inicio`, lo que impedía jornadas nocturnas. UI/UX-7.1 interpreta ese caso como día siguiente sin agregar columnas ni cambiar el payload.
- El grafo de `codebase-memory-mcp` está indexado, pero actualmente incorpora ruido de `.agents`; para arquitectura de producto se debe filtrar a `ArgosFrontEnd` y `ArgosBackEnd`.
- El grafo local de Graphify es utilizable, aunque su diagnóstico reportó 35 aristas con extremos colgantes y 104 pares colapsados por haberse construido como no dirigido. Es una ayuda de navegación, no una prueba concluyente.

## 6. Decisiones técnicas tomadas

- Mantener la autorización y el aislamiento en el backend; la UI sólo refleja permisos reales.
- Permitir que Admin, Manager e Inspector filtren por cliente, manteniendo oculto el selector para Cliente.
- Separar visualmente los datos propios del servicio de los usuarios que tienen acceso al portal.
- Unificar encabezados, búsqueda, paginación, estados vacíos y representación móvil sin cambiar endpoints ni modelos.
- Reducir scroll anidado y reorganizar instrucciones de trabajo sin modificar su contrato.
- Conservar el monolito frontend/backend actual; los hallazgos de centralidad no justifican dividir servicios o dependencias.
- Posponer el refactor de `InspectionDetailForm` hasta completar pruebas reales; antes del cambio deben existir pruebas de caracterización para cálculos y transiciones críticas.
- No agregar nuevos harnesses salvo que resulten indispensables.
- Después de cerrar UI/UX-7, priorizar la experiencia de preparación y seguimiento de Admin/Manager sobre completar `/inspections/create`.

## 7. Archivos y componentes críticos

### Documentación y operación

- `CLAUDE.md`
- `docs/BUSINESS_RULES.md`
- `docs/DATA_MODEL.md`
- `docs/UI_UX_ROADMAP.md`
- `DEPLOYMENT.md`
- `docker-compose.yml`
- `argos-backup/backup.sh`

### Frontend

- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/InspectionDetailForm.tsx`
- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/SerialNumbersInput.tsx`
- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/DefectsSection.tsx`
- `ArgosFrontEnd/src/lib/inspectionBox.ts`
- `ArgosFrontEnd/src/lib/dateTimeUtils.ts`
- `ArgosFrontEnd/src/lib/clientScope.ts`
- `ArgosFrontEnd/src/components/layout/Header.tsx`
- `ArgosFrontEnd/src/components/common/CatalogPageElements.tsx`
- `ArgosFrontEnd/src/components/ui/media-item.tsx`
- `ArgosFrontEnd/src/app/api/auth/handleLogin/route.ts`
- Páginas, acciones, tipos y carga de datos de `reportes-inspeccion` y del portal de cliente.

### Backend y datos

- `ArgosBackEnd/app.js`
- `ArgosBackEnd/middleware/middlewareHandlers.js`
- `ArgosBackEnd/middleware/clientGuard.js`
- `ArgosBackEnd/lib/helpers/clientScope.js`
- Handlers de reportes, detalles, incidencias, instrucciones, servicios, medios y Excel.
- `ArgosBackEnd/new_mysql_schema.sql` y migraciones existentes.

## 8. Riesgos y dependencias

- La mayor zona de riesgo es `InspectionDetailForm.tsx`: un refactor amplio puede alterar cálculos, asignación de cajas/defectos, fechas o persistencia.
- Las pruebas automatizadas cubren reglas importantes, pero no sustituyen la validación real con los cuatro roles, datos históricos, medios y exportaciones.
- El frontend depende de Firebase y de `EXPRESS_BASE_URL`; una configuración local incompleta puede producir advertencias durante generación estática sin representar un fallo de código.
- Las pruebas frontend emiten advertencias `MODULE_TYPELESS_PACKAGE_JSON` al importar utilidades TypeScript como módulos ES. Las pruebas pasan; corregirlo requiere evaluar el impacto de declarar `type: module` antes de cambiar `package.json`.
- MySQL y MongoDB/GridFS deben mantenerse coordinados para datos y evidencia. Antes de migraciones o cambios de persistencia debe existir respaldo verificable.
- Nunca ejecutar `new_mysql_schema.sql` sobre una base existente: es un esquema inicial, no una migración.
- El despliegue de producción en el commit actual no fue confirmado desde esta sesión.

## 9. Tareas pendientes por prioridad

1. **P0 — Cerrar UI/UX-7.1:** desplegar con autorización y comprobar en producción creación inicial con defectos, jornada nocturna y contraste en 390 px y 1440 px.
2. **P0 — Matriz productiva:** probar con datos reales Admin, Manager, Inspector y Cliente; confirmar aislamiento, selector de cliente, creación/edición de reportes, cajas, defectos, evidencia, portal y Excel.
3. **P1 — Medir el resultado:** comparar clics/toques, dudas y tiempo contra la línea base de `docs/INSPECTOR_UX_PLAN.md`.
4. **P1 — Plan Admin/Manager:** caracterizar preparación de instrucción, asignación, seguimiento y corrección, evitando duplicar el flujo del Inspector.
5. **P2 — Resolver técnicamente `/inspections/create`:** tras confirmar que no tiene consumidores, retirarla o redirigirla; no completarla como segundo flujo.
6. **P2 — Refactor controlado:** separar orquestación, estado y presentación de `InspectionDetailForm` por fronteras existentes, en cambios pequeños y verificables.
7. **P2 — Higiene de herramientas:** decidir si `.agents/`, `.claude/`, `.graphifyignore`, `graphify-out/` y `skills-lock.json` deben ignorarse, compartirse o versionarse. No incluirlos accidentalmente.

## 10. Próximos pasos recomendados

1. Al iniciar una nueva sesión, leer completos `CLAUDE.md`, `docs/BUSINESS_RULES.md`, `docs/DATA_MODEL.md` y `docs/UI_UX_ROADMAP.md`; leer `DEPLOYMENT.md` si se tocará producción.
2. Consultar primero `codebase-memory-mcp` para símbolos y relaciones. Usar el grafo existente en `graphify-out/` para preguntas transversales; no regenerarlo si no está obsoleto.
3. Confirmar Git, commit desplegado y salud de Docker en Hostinger.
4. Para UI/UX-7, continuar desde `docs/UI_UX_7_PROGRESS.md`: cerrar UI/UX-7.1 con las validaciones pendientes y desplegar sólo con autorización.
5. Ejecutar la matriz productiva P0 con datos reales y registrar cualquier diferencia reproducible.
6. Después iniciar la caracterización de Admin/Manager; mantener `/inspections/create` fuera del flujo y no ampliarla.
7. Durante cambios, usar TypeScript y ESLint focalizado; ejecutar la suite completa y el build una sola vez al cerrar la fase.

## 11. Restricciones obligatorias

- No hacer commit, push ni despliegue sin autorización explícita.
- No modificar reglas de negocio, permisos, rutas, contratos, cálculos o persistencia como parte de trabajo visual o de refactor.
- No ampliar permisos desde el frontend ni confiar en visibilidad de controles para seguridad.
- Preservar cambios ajenos y no incluir archivos locales no relacionados.
- Conservar sin modificación accidental `.agents/`, `.claude/` y `skills-lock.json`; `graphify-out/` y `.graphifyignore` también son artefactos locales no rastreados en este momento.
- En producción, respaldar antes de migraciones; no usar `docker compose down` ni eliminar volúmenes en una actualización normal.
- Mantener comentarios, cambios y reportes compactos.

## 12. Git, pruebas y build

Estado verificado el 17 de diciembre de 2026 durante UI/UX-7.1:

- Rama: `main`; antes de los cambios locales coincidía con `origin/main`.
- HEAD: `d898c94 feat(ui): streamline inspector daily workflow`.
- Commits anteriores relevantes:
  - `0602d2c feat(ui): complete report portal and administration UX`
  - `fc33d08 feat(ui): complete catalog and work instruction UX`
  - `ce431c6 docs: consolidate project rules and roadmap`
  - `bd5c115 feat(ui): complete UX audit phases 1 to 3`
- Árbol rastreado: cambios locales de UI/UX-7.1 en frontend, backend, pruebas y documentación; sin commit.
- No rastreados antes de este documento: `.agents/`, `.claude/`, `.graphifyignore`, `graphify-out/`, `skills-lock.json`.
- No incluir accidentalmente `.agents/`, `.claude/`, `.graphifyignore`, `graphify-out/` ni `skills-lock.json`.
- Backend: **34/34 pruebas aprobadas** con `node --test tests/*.test.js lib/helpers/*.test.js`.
- Frontend: **11/11 pruebas aprobadas** con `node --experimental-strip-types --test tests/*.test.mjs`; sólo aparecen las advertencias de tipo de módulo descritas arriba.
- Build Docker de frontend y backend aprobado el 17 de diciembre de 2026. Conserva la advertencia esperada por ausencia local de `EXPRESS_BASE_URL` durante generación estática de `/inspections/create`.
- Para UI/UX-7 Bloques 1 y 2 se validaron TypeScript y ESLint focalizado; el build Docker del frontend aprobó el 16 de diciembre de 2026.
- La validación autenticada cubrió Inicio y Reportes para Inspector y Manager en 390 px y 1440 px, sin desbordamiento horizontal. Se corrigió una acción duplicada en el estado de error del Inspector.
- La base MySQL Docker local carece de las columnas de `migrations/add_inspection_mode_start_date_and_serial_lots.sql`; las consultas de reportes fallan con `ER_BAD_FIELD_ERROR`. No se aplicó ninguna migración ni se modificaron datos.
- Bloque 2 reorganizó `InspectionDetailForm.tsx`, `SerialNumbersInput.tsx` y `DefectsSection.tsx` sin modificar backend, esquema, contratos ni persistencia.
- Validación autenticada del formulario aprobada en 390 px y 1440 px, sin desbordamiento horizontal. La falta de la migración local impidió probar el modal de defecto con datos poblados.
- Suites completas aprobadas el 16 de diciembre de 2026: frontend 9/9 y backend 34/34. Persisten sólo las advertencias conocidas `MODULE_TYPELESS_PACKAGE_JSON`.
- Docker local quedó operativo para la validación; frontend, backend, MySQL y MongoDB iniciaron correctamente. Las variables públicas de Firebase siguen ausentes en el entorno de Compose y no se cambió su configuración.
- UI/UX-7.1 aprobó TypeScript, ESLint focalizado sin errores, frontend 11/11, backend 34/34 y build Docker. La comprobación visual autenticada de estas correcciones sigue pendiente; no se creó un bypass ni un harness de autenticación.
- MySQL local está publicado temporalmente por el contenedor en `127.0.0.1:3308` porque `portal-facturacion` ocupa 3307; `docker-compose.yml` permanece sin cambios.

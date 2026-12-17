# Argos — Plan UI/UX-7: experiencia diaria del Inspector

## Objetivo

Convertir Argos en la herramienta preferida del Inspector para su trabajo diario: que pueda entrar, identificar la siguiente tarea, localizar o crear un reporte, capturar una inspección y confirmar el guardado con poca capacitación y menos clics.

Este ciclo es una simplificación del flujo existente. No cambia backend, permisos, contratos, rutas, cálculos ni persistencia.

## Usuario y contexto

- Usuario prioritario: Inspector con poca experiencia digital.
- Dispositivos: teléfono y computadora durante una jornada operativa.
- Modo de la interfaz: **Operate**; la velocidad, la claridad y la prevención de errores tienen prioridad sobre efectos visuales.
- Recorrido principal: Inicio → Reportes → seleccionar o crear reporte → capturar detalle → cajas → defectos/evidencias → guardar y continuar.

## Resultado esperado

El Inspector debe poder:

1. Reconocer en pocos segundos qué acción realizar.
2. Retomar una captura reciente sin volver a buscar todo el contexto.
3. Completar fechas y horas con controles comprensibles en móvil y escritorio.
4. Capturar cajas y distribuir defectos sin hacer cálculos manuales.
5. Saber siempre si la información está pendiente, guardándose, guardada o requiere corrección.
6. Terminar la tarea sin depender de otra persona para navegar el sistema.

## Modelo visual por intención

La interfaz debe distinguir responsabilidades sin duplicar aplicaciones ni cambiar permisos:

```mermaid
flowchart LR
    subgraph PREP[Preparar trabajo · Admin / Manager]
        C[Cliente] --> S[Servicio]
        S --> P[Pieza y defectos]
        P --> IT[Instrucción de trabajo]
        IT --> READY[Trabajo listo]
    end

    subgraph EXEC[Ejecutar trabajo · Inspector]
        READY --> R[Abrir o crear reporte]
        R --> D[Capturar jornada]
        D --> B[Registrar cajas]
        B --> F[Defectos y evidencia]
        F --> G[Revisar y guardar]
    end

    subgraph REVIEW[Supervisar · Admin / Manager]
        G --> V[Revisar avance]
        V --> X[Consultar o exportar]
    end
```

- **Inspector:** Inicio “Mi trabajo”, acción dominante “Continuar captura” e instrucciones/catálogos como consulta secundaria.
- **Admin/Manager:** Inicio “Preparación y seguimiento”, acciones dominantes para preparar instrucciones, configurar operación y supervisar trabajo activo.
- **Cliente:** portal de resultados de solo lectura; fuera del alcance de UI/UX-7.
- “Supervisor” es el nombre operativo confirmado para el rol técnico `Manager`; UI/UX-7 no introduce permisos nuevos.

## Decisión aprobada para UI/UX-7.2

El propietario aprobó en el [Issue #2 de ArgosProd](https://github.com/chuyol04/ArgosProd/issues/2) la Variante A: **Inicio enfocado + Reportes como bandeja única**.

- “Reporte más reciente” significa el primer reporte de la consulta actual, ordenada por ID descendente; no implica última edición, asignación, jornada abierta ni estado de cierre.
- Inicio muestra una sola prioridad operativa, mantiene “Iniciar trabajo preparado” siempre disponible y envía la consulta completa a Reportes.
- El selector global de cliente sigue siendo la única fuente de verdad y filtra reportes e instrucciones autorizadas.
- Reportes conserva búsqueda y paginación, usa tarjetas en móvil/tablet y tabla sólo cuando el ancho útil del shell admite todas sus columnas.
- El lenguaje separa “Abrir reporte”, “Agregar captura” y “Abrir captura”.
- La creación conserva la selección de IT, fecha y confirmación; muestra cliente, servicio, pieza, modalidad y condición heredados antes de crear.
- Ausencia de datos, carga y error son estados distintos. Los totales opcionales no se convierten visualmente en cero cuando no fueron entregados.
- UI/UX-7.3, hora final en revisión, borradores, estados de cierre, backend y `/inspections/create` quedan fuera.

## Decisión de identidad para UI/UX-7.3

- Al crear un detalle, un usuario con rol Inspector se identifica automáticamente con su propia cuenta; el backend debe comprobar la identidad, no solo la interfaz.
- Admin y Manager pueden elegir el inspector al capturar o corregir un detalle. Admin continúa creando las cuentas y asignando roles desde Usuarios.
- Conservar el inspector de los detalles históricos; definir y probar las reglas de edición y la precedencia para cuentas con varios roles antes de implementar.

## Métricas

Antes de implementar, medir el flujo actual con Inspectores representativos; después, repetir exactamente las mismas tareas.

| Métrica | Cómo medir | Meta del ciclo |
|---|---|---|
| Finalización sin ayuda | Inspector completa el recorrido principal sin instrucciones del observador | Mejora respecto a la línea base |
| Tiempo por captura | Desde abrir Argos hasta confirmar el detalle | Reducción respecto a la línea base |
| Clics/toques | Acciones para crear o retomar un reporte y guardar un detalle | Eliminar acciones sin valor operativo |
| Errores de captura | Validaciones, retrocesos y reintentos por tarea | Reducción respecto a la línea base |
| Claridad de estado | Inspector identifica qué quedó guardado | Sin ambigüedad en pruebas de uso |
| Preferencia | Comparación con el método anterior al terminar la prueba | El Inspector prefiere Argos y explica por qué |

No se fijan porcentajes hasta contar con la línea base.

## Principios de diseño

- Una acción primaria visible por pantalla o etapa.
- Orden de lectura igual al orden real del trabajo.
- Texto concreto: “Continuar captura”, “Agregar caja”, “Guardar detalle”; evitar etiquetas internas o ambiguas.
- Valores frecuentes prellenados solo cuando sean seguros y editables.
- Validación cercana al campo, antes de llegar al final del formulario cuando sea posible.
- Acciones destructivas fuera del recorrido principal; el Inspector no debe ver controles que el backend no le permite usar.
- Controles táctiles de al menos 44 × 44 px y sin depender de hover.
- En móvil, tarjetas y acciones persistentes; evitar tablas comprimidas y scroll anidado.
- No esconder información operativa importante detrás de iconos sin etiqueta.

## Plan por bloques

### P0 — Descubrimiento y línea base

Objetivo: conocer dónde pierde tiempo el Inspector antes de mover componentes.

Tareas:

- Observar a Inspectores representativos realizando: iniciar sesión, seleccionar cliente, encontrar un reporte, crear uno, capturar una caja con defecto y evidencia, y guardar.
- Registrar tiempo, clics/toques, errores, dudas, campos que requieren explicación y dispositivo usado.
- Probar un caso típico y uno exigente: varias cajas, varios defectos y evidencia.
- Distinguir problemas de interfaz, capacitación, datos incompletos y conexión.
- Convertir hallazgos en criterios de aceptación por pantalla.

Entregable: línea base breve con los cinco obstáculos más costosos y grabación/capturas sin datos sensibles cuando exista autorización.

### P0 — Inicio del Inspector y accesos

Objetivo: que el inicio responda “¿qué hago ahora?”.

Tareas propuestas:

- Dar prioridad a “Abrir reporte” y mantener “Iniciar trabajo preparado” visible.
- Mostrar el reporte más reciente de la consulta con cliente, servicio, pieza, IT, fecha inicial y totales disponibles, sin inventar estado.
- Mantener el selector de cliente como filtro explícito, separado de la acción principal.
- Reducir para el Inspector la prominencia de catálogos de solo consulta; conservar su acceso en una sección secundaria.
- Usar navegación móvil con destinos operativos cortos: Inicio, Reportes y Capturas/Detalles.
- Indicar claramente el cliente activo y el efecto del filtro “Todos”.
- Renderizar jerarquía y textos por intención: “Mi trabajo” para Inspector y “Preparación y seguimiento” para Admin/Manager.
- Mantener Instrucciones de trabajo disponibles al Inspector como referencia, pero mover Catálogos a una zona secundaria de consulta.

Criterio de salida: desde Inicio, el Inspector puede retomar o iniciar trabajo sin recorrer catálogos.

### P0 — Reportes: encontrar, crear y continuar

Objetivo: convertir la lista de reportes en una bandeja de trabajo.

Tareas propuestas:

- Conservar el orden real de la API y no inferir prioridad o estado a partir de cantidades.
- Mantener búsqueda por cliente, servicio o pieza y el selector global de cliente dentro del alcance autorizado.
- Usar “Abrir reporte” en la bandeja; dentro del reporte, distinguir “Agregar captura” y “Abrir captura”.
- Simplificar “Nuevo reporte” a la selección de instrucción y fecha requerida, mostrando cliente, servicio, pieza, modalidad y condición como contexto derivado.
- Después de crear, continuar directamente al primer detalle, como exige el flujo vigente.
- En móvil, usar tarjetas con resumen y acción primaria visible; enviar acciones secundarias a un menú etiquetado.

Criterio de salida: el Inspector distingue qué reporte abrir y qué ocurrirá al pulsar la acción principal.

### P0 — Detalle: secuencia guiada de captura

Objetivo: reemplazar la sensación de formulario largo por una secuencia de trabajo clara.

Orden recomendado:

1. Contexto del reporte: cliente, servicio, pieza e instrucción; solo lectura.
2. Jornada: inspector, turno y fecha de inspección.
3. Tiempo: inicio y fin, con duración calculada visible.
4. Producción: fecha de manufactura y cajas.
5. Rechazos: defectos y evidencias por caja.
6. Revisión: totales, pendientes y guardado.

Tareas propuestas:

- Usar secciones visibles y numeradas, no pestañas que oculten errores.
- Mostrar progreso como orientación, sin bloquear el acceso a secciones ya completadas.
- Mantener una barra inferior móvil con “Guardar detalle” y estado de cambios.
- Llevar el primer campo inválido a la vista y explicar cómo corregirlo.
- Distinguir “datos pendientes en este dispositivo” de “datos guardados en el servidor”.
- Conservar un resumen compacto y persistente de inspeccionadas, aceptadas, rechazadas y retrabajadas.

Criterio de salida: el Inspector puede explicar qué etapa está completando y cuál sigue.

### P0 — Fechas y horas modernas

Objetivo: reducir errores y esfuerzo en controles usados todos los días.

Tareas propuestas:

- Evaluar primero los selectores nativos del dispositivo; ofrecen teclado, calendario y accesibilidad conocidos sin una dependencia nueva.
- Presentar fecha en formato local legible, conservando internamente los valores contractuales existentes.
- Añadir accesos seguros como “Hoy” para inspección y “Ahora” para hora de inicio, sin sobrescribir elecciones previas.
- Mostrar hora de inicio, hora de fin y duración juntas.
- Prevenir visualmente una manufactura posterior a la inspección y una hora final no posterior al inicio.
- Usar etiquetas permanentes; no depender del placeholder para explicar el campo.
- Validar en Android, iPhone y escritorio antes de considerar un date/time picker personalizado.

Criterio de salida: el Inspector completa fechas y horas sin escribir formatos manualmente ni interpretar códigos.

### P1 — Cajas, defectos y evidencia en móvil

Objetivo: hacer la captura repetitiva rápida, segura y visible.

Tareas propuestas:

- Representar cada caja como tarjeta numerada y colapsable, con serie/lote y totales visibles.
- Mantener “Agregar caja” cerca de la última caja y respetar el máximo de 20.
- Calcular aceptadas en tiempo real y mostrar la fórmula en lenguaje sencillo.
- Mostrar cuánto rechazo falta por asignar a defectos en cada caja.
- Ofrecer únicamente los defectos de la instrucción, con búsqueda si la lista es larga.
- UI/UX-7.3: permitir escribir para buscar defectos y volver a la captura con la selección y los datos ya introducidos. Si falta un defecto, ofrecer una vía para agregarlo y retomar la captura sin perderla. El propietario solicitó esta mejora tras probar el flujo.
- Decisión del propietario: Admin o Manager incorporan el defecto faltante a la instrucción; el Inspector no recibe permisos de catálogo. La captura permite volver a consultar los defectos sin descartar los datos pendientes.
- Priorizar “Tomar foto” en móvil y conservar “Elegir archivo”.
- Mostrar miniatura, progreso de carga, éxito, fallo y reintento sin perder la captura.
- Confirmar antes de abandonar la pantalla si existen cambios locales sin guardar.

Criterio de salida: varias cajas pueden capturarse con una mano, sin scroll horizontal ni cálculos externos.

### P1 — Lenguaje, feedback y recuperación

Objetivo: que el sistema explique el estado sin tecnicismos.

Tareas propuestas:

- Unificar verbos de acciones: Crear, Continuar, Guardar, Reintentar y Cancelar.
- Cambiar errores genéricos por mensajes con causa, ubicación y solución.
- Mostrar confirmación persistente después de guardar, incluyendo hora o contexto suficiente para generar confianza.
- Mantener los datos introducidos tras un error recuperable.
- Diseñar estados sin conexión, sesión vencida, carga lenta y guardado parcial.
- Evitar que un toast sea la única evidencia de una operación importante.

Criterio de salida: ante un error, el Inspector sabe qué ocurrió, qué se conservó y cuál es la siguiente acción.

### P2 — Ayuda integrada y adopción

Objetivo: reducir capacitación externa sin saturar la interfaz.

Tareas propuestas:

- Añadir explicaciones breves solo en el primer uso de una tarea compleja.
- Incluir ejemplos junto a serie/lote, distribución de defectos y evidencia.
- Crear una guía operativa de una página con el mismo orden que la interfaz.
- Permitir ocultar ayudas iniciales cuando el Inspector ya domina el flujo.
- Recoger feedback al final de la primera semana de uso real.

## Arquitectura de implementación

El cambio debe mantenerse dentro de los contratos actuales:

- `Home.tsx`: priorización de accesos y trabajo reciente por rol.
- Reportes: lista, filtros, tarjetas móviles y `ReportModal.tsx`.
- Detalles: `InspectionDetailForm.tsx`, `SerialNumbersInput.tsx` y `DefectsSection.tsx`.
- Componentes compartidos: botones, campos, estados, diálogos y navegación.
- Helpers existentes de fecha/hora, cajas y resumen: reutilizar; no duplicar cálculos.
- Backend: solo lectura para comprobar contratos y permisos; cualquier cambio funcional requiere una fase separada.

`InspectionDetailForm.tsx` concentra gran parte del riesgo. Antes de reorganizarlo visualmente, agregar pruebas de caracterización alrededor de validación, guardado, datos pendientes y navegación al primer error. La división en subcomponentes debe ser gradual y conservar el mismo estado y payload.

## Validación

### Prueba de uso

Realizar con Inspectores representativos y datos no sensibles:

1. Entrar y seleccionar cliente.
2. Retomar un reporte existente.
3. Crear un reporte desde una instrucción.
4. Capturar fechas, turno y horas.
5. Agregar una caja solo con lote y otra con serie.
6. Distribuir rechazadas entre varios defectos.
7. Tomar o adjuntar evidencia.
8. Corregir un error deliberado y guardar.

El observador no debe enseñar la interfaz durante la tarea; registra dudas y ayuda solicitada.

### Validación técnica y visual

- Desarrollo focalizado: TypeScript y ESLint solo en archivos afectados.
- Revisión visual principal: 390 px y 1440 px durante cada bloque.
- Validación final: 320, 390, 768, 1024 y 1440 px.
- Comprobar teclado, foco, lector de pantalla básico, contraste, zoom al 200 %, áreas táctiles y movimiento reducido.
- Probar sesión, permisos reales, selector de cliente, guardados parciales, evidencias y persistencia.
- Ejecutar todas las pruebas y el build una vez al finalizar la fase completa.

## Secuencia recomendada

```mermaid
flowchart LR
    A[Línea base] --> B[Inicio y accesos]
    B --> C[Reportes]
    C --> D[Detalle guiado]
    D --> E[Fechas y horas]
    E --> F[Cajas y defectos]
    F --> G[Feedback y errores]
    G --> H[Prueba con Inspectores]
    H --> I[Ajustes y validación final]
```

Implementar en bloques pequeños y desplegables, pero validar el recorrido completo antes de producción. No mezclar este ciclo con administración, portal del cliente, cambios de esquema ni la ruta incompleta `/inspections/create`.

## Decisiones abiertas antes de implementar

- Número de Inspectores y dispositivos disponibles para establecer la línea base.
- Si una fase funcional futura incorporará estados explícitos y cierre del reporte; UI/UX-7.2 no los infiere.
- Qué campos pueden recibir valores iniciales seguros según la operación real.
- Qué condiciones de conectividad deben soportarse en planta.
- Si la adopción requiere material impreso, capacitación breve o ambas opciones.

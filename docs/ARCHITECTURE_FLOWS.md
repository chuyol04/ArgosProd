# Flujos de arquitectura de Argos

Este documento resume los flujos funcionales y técnicos vigentes. Los diagramas muestran responsabilidades y límites del sistema; no sustituyen las reglas detalladas de `BUSINESS_RULES.md` ni el modelo de `DATA_MODEL.md`.

## 1. Flujo operativo

```mermaid
flowchart LR
    C[Cliente] --> S[Servicio]
    S --> P[Pieza]
    P --> IT[Instrucción de trabajo]
    IT --> R[Reporte de inspección]
    R --> D[Detalle de inspección]
    D --> B[Cajas, series y lotes]
    B --> I[Defectos e incidencias]
    I --> E[Evidencias]
    E --> V[Revisión]
    V --> X[Exportación Excel]
```

Reglas de lectura:

- La instrucción de trabajo enlaza el servicio y la pieza que contextualizan el reporte.
- El reporte agrupa detalles de inspección; cada detalle representa la captura operativa de una caja.
- Series y lotes conservan sus propios conteos cuando están presentes.
- Los defectos se registran como incidencias con cantidad y evidencia opcional.
- El Excel se genera en el backend a partir de los datos persistidos; no recalcula ni corrige capturas en el cliente.

## 2. Autenticación y autorización

```mermaid
sequenceDiagram
    actor U as Usuario
    participant UI as Navegador / Next.js
    participant BFF as Rutas BFF de Next.js
    participant FB as Firebase Auth
    participant API as API Express
    participant SQL as MySQL

    U->>UI: Inicia sesión
    UI->>BFF: Envía credenciales o token
    BFF->>FB: Verifica identidad
    FB-->>BFF: Identidad válida
    BFF-->>UI: Cookie session HttpOnly
    UI->>BFF: Solicita ruta protegida
    BFF->>BFF: Middleware valida sesión y visibilidad de ruta
    BFF->>API: Reenvía petición con cookie session
    API->>FB: verifySessionCookie(session, true)
    FB-->>API: firebase_uid
    API->>SQL: Resuelve usuario, roles y alcance de cliente
    SQL-->>API: Contexto autorizado
    API-->>UI: Datos permitidos o 401/403/404
```

Límites de seguridad:

- El middleware de Next.js mejora navegación y visibilidad, pero no es la frontera final de seguridad.
- Express verifica la cookie de Firebase y aplica permisos, bloqueos de escritura/eliminación y alcance por cliente.
- El selector de cliente del Inspector solo filtra datos que ya puede consultar; no amplía permisos.
- Un usuario con rol `Cliente` permanece confinado a su portal y a datos de su propio cliente.
- Las rutas administrativas se bloquean si no puede confirmarse el rol Admin.

Archivos principales:

- `ArgosFrontEnd/src/middleware.ts`
- `ArgosFrontEnd/src/lib/constants/roles.ts`
- `ArgosBackEnd/middleware/middlewareHandlers.js`
- `ArgosBackEnd/middleware/clientGuard.js`
- `ArgosBackEnd/lib/constants/roles.js`

## 3. Creación de reporte y captura de inspección

```mermaid
sequenceDiagram
    actor O as Admin / Inspector
    participant RP as Reportes de inspección
    participant SA as Server Actions Next.js
    participant API as API Express
    participant SQL as MySQL
    participant DP as Detalle de inspección

    O->>RP: Selecciona instrucción de trabajo
    RP->>SA: createInspectionReport(datos)
    SA->>API: POST /reports/create + session
    API->>API: Valida sesión, rol y alcance
    API->>SQL: Inserta inspection_report
    SQL-->>API: id del reporte
    API-->>SA: success + id
    SA-->>RP: Revalida lista de reportes
    O->>DP: Abre o crea detalle
    DP->>SA: Crea o actualiza captura
    SA->>API: Petición con cajas, tiempos y conteos
    API->>API: Normaliza y valida invariantes
    API->>SQL: Persiste detalle, series/lotes e incidencias
    SQL-->>API: Captura guardada
    API-->>DP: Estado actualizado
```

Invariantes que no deben trasladarse únicamente al frontend:

- `inspeccionadas = aceptadas + rechazadas`.
- `retrabajadas <= rechazadas`.
- Los conteos no pueden ser negativos.
- Las fechas y horas se conservan según los contratos actuales, sin conversiones UTC implícitas.
- En modalidad RATE, las horas exportadas se derivan de piezas inspeccionadas y rate.
- En modalidad FULL TIME, se usan las horas trabajadas registradas.

Archivos principales:

- `ArgosFrontEnd/src/app/(protected)/reportes-inspeccion/_components/ReportModal.tsx`
- `ArgosFrontEnd/src/app/(protected)/reportes-inspeccion/actions/reportes-inspeccion.actions.ts`
- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/InspectionDetailForm.tsx`
- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/SerialNumbersInput.tsx`
- `ArgosFrontEnd/src/app/(protected)/detalles-inspeccion/_components/DefectsSection.tsx`
- `ArgosBackEnd/handlers/reporteHandler.js`
- `ArgosBackEnd/lib/helpers/inspectionBoxHelpers.js`

## 4. Evidencias y archivos

```mermaid
sequenceDiagram
    actor U as Usuario autorizado
    participant F as Formulario / FileUploader
    participant M as API de medios Next.js
    participant G as MongoDB GridFS
    participant A as Acción de dominio
    participant E as API Express
    participant SQL as MySQL

    U->>F: Selecciona archivo
    F->>M: POST /api/media/upload
    M->>G: Guarda stream y metadata
    G-->>M: media_id
    M-->>F: media_id
    F->>A: Asocia evidencia al registro
    A->>E: Guarda referencia con session
    E->>SQL: Persiste media_id / URL y relación
    SQL-->>E: Asociación guardada
    E-->>F: Confirmación

    U->>F: Consulta o elimina evidencia
    F->>M: Solicita medio por id
    M->>M: Comprueba que el id esté autorizado
    M->>G: Lee o elimina el archivo
    G-->>M: Stream o resultado
    M-->>F: Archivo o estado
```

Separación de responsabilidades:

- MongoDB/GridFS contiene el binario y su metadata técnica.
- MySQL conserva la relación del medio con instrucciones, incidencias u otras entidades de negocio.
- La autorización de lectura no debe depender de conocer un `media_id`; se valida que el medio esté asociado a información accesible para el usuario.
- Al reemplazar o eliminar archivos debe mantenerse la coordinación entre la referencia relacional y el binario.

Archivos principales:

- `ArgosFrontEnd/src/app/api/media/upload/route.ts`
- `ArgosFrontEnd/src/app/api/media/[id]/route.ts`
- `ArgosFrontEnd/src/lib/db/mongoClient.ts`
- `ArgosFrontEnd/src/lib/storage/fileUpload.ts`
- `ArgosFrontEnd/src/lib/storage/mediaAuthorization.ts`
- `ArgosFrontEnd/src/components/ui/file-uploader.tsx`
- `ArgosBackEnd/handlers/instruccionTrabajoHandler.js`

## 5. Recorrido frontend, BFF, API y persistencia

```mermaid
flowchart LR
    subgraph Browser[Navegador]
        UI[React UI]
    end

    subgraph Next[Next.js 15]
        MW[Middleware]
        SC[Server Components]
        SA[Server Actions]
        MR[API de medios]
    end

    subgraph Express[Express]
        VS[Verificación de sesión]
        CG[Roles y client scope]
        H[Handlers de dominio]
    end

    subgraph Data[Persistencia]
        SQL[(MySQL 8\nDatos operativos)]
        MDB[(MongoDB / GridFS\nArchivos)]
    end

    UI --> MW
    MW --> SC
    SC --> UI
    UI --> SA
    SA -->|Cookie session + JSON| VS
    VS --> CG
    CG --> H
    H --> SQL
    SQL --> H
    H --> SA
    SA --> UI
    UI -->|multipart/form-data| MR
    MR --> MDB
    MDB --> MR
    MR --> UI
```

Notas:

- Next.js funciona como interfaz y BFF; las operaciones de dominio se delegan principalmente a Express.
- Las Server Actions reenvían la cookie `session` a Express y revalidan las rutas afectadas.
- Express mantiene las reglas de autorización y consistencia aunque la interfaz o el middleware oculten acciones.
- El acceso a medios es una excepción deliberada: las rutas de medios de Next.js se conectan directamente a MongoDB/GridFS y aplican su propia autorización.

## 6. Exportación Excel

```mermaid
sequenceDiagram
    actor U as Usuario autorizado
    participant UI as Modal de reporte
    participant NX as Ruta de exportación Next.js
    participant API as Express
    participant SQL as MySQL
    participant XL as ExcelJS

    U->>UI: Solicita exportar reporte
    UI->>NX: GET /api/reports/{id}/export
    NX->>API: GET /reports/{id}/export + session
    API->>API: Resuelve client scope
    API->>SQL: Consulta reporte, instrucción, pieza, servicio y cliente
    SQL-->>API: Encabezado del reporte
    API->>SQL: Consulta detalles e inspectores
    API->>SQL: Consulta series/lotes e incidencias
    SQL-->>API: Capturas relacionadas
    API->>XL: Construye resumen y detalle
    XL-->>API: Buffer XLSX
    API-->>NX: Archivo con headers de descarga
    NX-->>UI: Descarga Reporte_{id}_{cliente}_{fecha}.xlsx
```

Reglas de exportación relevantes:

- Se aplica el mismo alcance de cliente usado al consultar reportes.
- Una caja sin defectos conserva una fila; una caja con varios defectos puede producir varias filas.
- Los datos de la caja no se suman repetidamente por cada fila de defecto.
- Cada par serie/lote ocupa su propia celda y fila cuando corresponde.
- Los defectos históricos de texto libre siguen siendo compatibles.
- Los totales de piezas y horas se calculan una vez por captura; la cantidad de defectos se suma por separado.

Archivos principales:

- `ArgosFrontEnd/src/app/(protected)/reportes-inspeccion/_components/ReportModal.tsx`
- `ArgosFrontEnd/src/app/api/reports/[id]/export/route.ts`
- `ArgosBackEnd/handlers/reporteHandler.js`
- `ArgosBackEnd/lib/helpers/reportExcelHelpers.js`

## Cómo visualizar los diagramas

- GitHub renderiza Mermaid directamente al abrir este archivo.
- En VS Code puede usarse la vista previa de Markdown (`Ctrl+Shift+V`) con soporte Mermaid habilitado.
- Los diagramas son intencionalmente pequeños y temáticos. El grafo completo de símbolos y relaciones permanece en `graphify-out/graph.html`.

## Alcance y mantenimiento

Actualiza este documento cuando cambie una frontera arquitectónica, una regla de autorización, la propiedad de los datos o el flujo de persistencia. Los cambios puramente visuales o de texto en la interfaz no requieren modificar estos diagramas.

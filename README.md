# Panel de Incidencias QA

Aplicación interna del área de QA para registrar y dar seguimiento a **bugs, mejoras y sugerencias** encontrados durante las pruebas, con control de estados, comentarios, evidencias, informes para el cliente y KPI.

**Stack:** React + Vite (frontend) · NestJS (backend) · Supabase (Auth, Postgres, Storage).

> Documentación completa de uso y técnica: [MANUAL.md](MANUAL.md). Este README y el manual se actualizan con cada cambio del proyecto (ver [Historial de cambios](#historial-de-cambios)).

## Estructura

```
PanelIncidencia/
├─ database/     schema.sql (esquema actual) · migracion_v3.sql (desde v2) · migracion_v4.sql (casos de prueba) · migracion_v5.sql (roles, reemplazada por v6) · migracion_v6.sql (cargos) · reset_v1.sql (solo si se usó la v1)
├─ backend/      API NestJS  (puerto 3000, prefijo /api)
├─ frontend/     React + Vite (puerto 5173, proxy /api → backend)
├─ README.md
└─ MANUAL.md
```

## Puesta en marcha

1. **Base de datos** — Supabase > SQL Editor.
   Instalación nueva: ejecuta `database/schema.sql`.
   Si ya tenías la v2 instalada: ejecuta, en orden, `migracion_v3.sql`, `migracion_v4.sql` y `migracion_v6.sql`.
   Si ya tenías la v3: ejecuta `migracion_v4.sql` (casos de prueba) y `migracion_v6.sql` (cargos).
   Si ya tenías la v4 o la v5: ejecuta solo `database/migracion_v6.sql` (cargos; si venías de la v5, también quita los roles).
   Si solo tenías la v1: ejecuta `database/reset_v1.sql` y luego `database/schema.sql`.
2. **Variables del backend** — copia `backend/.env.example` a `backend/.env` y completa:
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret key), `SUPABASE_PUBLISHABLE_KEY`.
3. **Instalar dependencias** (una vez): `npm install` en `backend` y en `frontend`.
4. **Primer administrador** (desde `backend`):
   ```powershell
   npm run build
   npm run crear-admin -- correo@empresa.cl "ClaveSegura#1" "Nombre" "Apellido"
   ```
5. **Arrancar** (dos terminales):
   ```powershell
   cd D:\PanelIncidencia\backend;  npm run start:dev
   cd D:\PanelIncidencia\frontend; npm run dev
   ```
6. Abrir http://localhost:5173 e ingresar con el administrador creado.

## Módulos

| Módulo | Descripción |
|---|---|
| Inicio | Centro de decisiones: filtros por cliente/prioridad/severidad, orden, indicadores clicables. |
| Incidencias | Lista completa y tablero; registrar, editar, comentar, cambiar estado, evidencias. |
| KPI y dashboard | Indicadores y gráficos de calidad y avance de resolución. |
| Informes | Word/PDF estándar para el cliente y otros informes de seguimiento. |
| Clientes | (Administrador) alta, edición de nombre, activación/desactivación y eliminación (solo sin incidencias; sus casos de prueba se eliminan con él) con botones de ícono; columnas de incidencias y casos de prueba. |
| Equipo | (Administrador) integrantes (alta, edición, perfil de acceso, contraseña, desbloqueo, desactivación y eliminación) y catálogo de **cargos del equipo** (crear, editar, eliminar). |
| Casos de prueba | **Deshabilitado por ahora** («pronto»). Diseño de casos (pasos, prioridad, tipo), registro de ejecuciones (pasó/falló/bloqueado/omitido) e incidencias creadas o vinculadas desde una ejecución fallida. |
| Releases/regresión | Pendiente (aparece en el menú como «pronto»). |

## Datos de ejemplo

Desde `backend`: `npm run sembrar-demo` crea 30 incidencias de ejemplo (versión `DEMO`) y `npm run sembrar-demo -- --borrar` las elimina.

## Perfiles

| Perfil | Permisos |
|---|---|
| Administrador | Todo, incluido Equipo. |
| Editor | Registra incidencias; edita y elimina solo las suyas; comenta, cambia estado, reasigna, adjunta evidencias y genera informes en cualquiera. |
| Solo lectura | Ve todo; no puede realizar ninguna acción. |

Los permisos se validan en el backend, no solo en pantalla. El *cargo* (QA, Analista QA…) es otra cosa: describe la función en el equipo y no da permisos.

## Seguridad en pocas líneas

- El navegador **nunca** habla con la base de datos: todo pasa por el backend.
- Las tablas tienen RLS activo sin políticas (acceso público denegado); el backend usa la secret key.
- `backend/.env` contiene claves y **no debe subirse a git** (ya está en `.gitignore`).

## Historial de cambios

| Fecha | Cambio |
|---|---|
| 2026-12-02 | Versión inicial: incidencias con todos los campos, estados con flujo de trabajo, comentarios, historial, evidencias en Storage, tablero kanban y resumen. |
| 2026-12-02 | v2: login con Supabase Auth (traído de Dashboard QA), perfiles Administrador/Editor/Solo lectura, bloqueo por intentos, módulos Inicio, KPI y dashboard, Informes (Word/PDF), Equipo; catálogo de clientes; botón «Registrar incidencia» destacado. |
| 2026-12-02 | Documentación: README y MANUAL. |
| 2026-12-02 | `schema.sql`: permisos para `service_role` (corrige «permission denied for table perfiles»). |
| 2026-12-02 | v3: formulario a pantalla completa con validaciones, varios responsables/asignados, ID por cliente (INC001 - IPS), evidencias hasta 50 imágenes + comprimidos, modal de carga, módulo Clientes, 30 incidencias demo. |
| 2026-12-03 | KPI: tiempo medio en días si supera 48 h; ajustes de visualización; datos demo con resueltas recientes. |
| 2026-12-03 | Ajustes de interfaz: formulario con borde, validación al crear, resolución junto al cambio de estado, ventana de incidencia más amplia. |
| 2026-12-03 | v4: rediseño visual (estilo del dashboard Angular), responsive, modal de carga global, tablero arrastrable, comentarios 500 caracteres. |
| 2026-12-03 | Módulo Casos de prueba: listado con indicadores y filtros, detalle con pasos, registro de ejecuciones e incidencia sugerida desde una ejecución fallida (`migracion_v4.sql`). |
| 2026-12-03 | Ícono de pestaña (`frontend/public/favicon.svg`); elimina el 404 de favicon.ico en la consola. |
| 2026-12-03 | Equipo: apartado Roles (crear/editar/eliminar) y botones Editar y Eliminar integrante (`migracion_v5.sql`); Casos de prueba deshabilitado («pronto»); resultado esperado y actual a mitad de ancho en el formulario de incidencia. |
| 2026-12-03 | Clientes: botones de ícono con texto de ayuda (editar, desactivar/activar, eliminar); eliminar solo sin incidencias ni casos de prueba. |
| 2026-12-03 | Equipo: acciones de integrantes y roles como botones de ícono con texto de ayuda. |
| 2026-12-03 | Equipo: «Roles» reemplazado por catálogo de **Cargos del equipo** (`migracion_v6.sql`); estados con color (Activo verde, Desactivado rojo); todo el sitio alineado en un único contenedor centrado. |
| 2026-12-03 | Incidencias sin botón duplicado de registrar; selector de cliente destacado junto al título en KPI; filtros de Informes ordenados; ventanas y carga sin fondo gris. |
| 2026-12-03 | Menú lateral contraíble (solo íconos); panel **Apariencia** con modo nocturno y temas de color (`frontend/src/tema.ts`, variables `--acc`/`--acc2` en `styles.css`). |
| 2026-12-03 | Clientes: columna Casos de prueba; eliminar un cliente sin incidencias elimina también sus casos de prueba (con confirmación). |

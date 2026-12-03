# Manual del Panel de Incidencias QA

> Última actualización: 2026-12-03. Este manual se actualiza con cada cambio; el registro está al final (§ 9).

**Contenido:** 1. Acceso · 2. Perfiles · 3. Registrar una incidencia · 4. Gestionar una incidencia · 5. Módulos · 6. Informes · 7. Administración del equipo · 8. Guía técnica · 9. Registro de cambios

---

## 1. Acceso

- Ingresa con tu correo y contraseña. Tras **5 intentos fallidos** la cuenta se bloquea y debe desbloquearla un administrador (un administrador bloqueado se libera solo a los 15 minutos).
- **Crear cuenta** deja tu acceso *pendiente* hasta que un administrador lo autorice. Lo recomendado es que el administrador cree las cuentas desde el módulo **Equipo**.
- **Olvidé mi contraseña** envía un código al correo. Requiere configuración de correo en Supabase (ver § 8.6).
- Contraseña válida: mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.
- El ícono ⚙ del menú lateral abre **Mi perfil** (nombre, cargo, vertical, teléfono); ⎋ cierra la sesión.

## 2. Perfiles

| Acción | Administrador | Editor | Solo lectura |
|---|:-:|:-:|:-:|
| Ver todo el sistema | ✔ | ✔ | ✔ |
| Registrar incidencias | ✔ | ✔ | ✘ |
| Editar / eliminar incidencias | Todas | Solo las que registró | ✘ |
| Reasignar responsable | ✔ | ✔ (cualquiera) | ✘ |
| Comentar, cambiar estado, adjuntar evidencias | ✔ | ✔ (cualquiera) | ✘ |
| Generar informes | ✔ | ✔ | ✘ (puede re-descargar) |
| Módulo Equipo y catálogos | ✔ | ✘ | ✘ |

El perfil de acceso es distinto del **cargo** (QA, Analista QA, Líder QA…): el cargo solo describe la función de la persona en el equipo y no da permisos (ver § 7).

El perfil **Pendiente** no puede ingresar hasta ser autorizado.

## 3. Registrar una incidencia

Botón verde **＋ Registrar incidencia** (menú lateral). Se abre un formulario amplio con borde, que ocupa casi toda la pantalla; solo se cierra con la **✕** o con **Cancelar**. Si ya ingresaste datos, pregunta si quieres salir y perder la información.

Los errores **solo aparecen al presionar «Crear incidencia»**: cada uno sale **en rojo encima del campo** y desaparece solo en cuanto corriges el valor. El formulario te lleva al primer campo con problema. El espacio del error queda reservado para que los campos no se muevan ni se deformen.

| Campo | Obligatorio | Máx. | Notas |
|---|---|---|---|
| Tipo | Sí | — | Bug, Mejora o Sugerencia. |
| Título | Sí | 100 | |
| Cliente | Sí | — | Lista de clientes activos (los administra el administrador en el módulo Clientes). |
| Departamento · Subdepartamento · Módulo | Sí | 50 c/u | Campos de texto libre (se escriben a mano, sin listas). |
| Responsable(s) de la prueba | Sí | — | Uno o más. Por defecto, tú. |
| Asignar a | No | — | Uno o más. |
| Severidad · Prioridad | Sí | — | Hay que elegirlas (no vienen preseleccionadas). |
| Descripción | Sí | 255 | |
| Paso a paso | Sí | 500 | |
| Resultado esperado · Resultado actual | Sí | 255 c/u | |
| Entorno | Sí | 50 | Ej. QA / UAT / Prod · Chrome 130. |
| Versión / build | No | 50 | |
| Evidencias | No | — | Hasta **50 imágenes** (PNG, JPG, GIF, WEBP; también MP4 y PDF) de 10 MB, y hasta **5 archivos comprimidos** (ZIP, RAR, 7Z, GZ, TAR) de 50 MB. Arrastra, selecciona o **pega con Ctrl+V**. |

**ID de la incidencia.** Cada cliente tiene su propio correlativo: `INC001 - IPS`, `INC002 - IPS`, `INC001 - Hites`, `INC001 - Cámara de Comercio`. Se asigna solo al guardar.

**Registrada por y fecha de creación.** Se guardan automáticamente, se muestran en el formulario y en la tarjeta, y **no se pueden editar**.

**Carga.** Mientras se guarda o se suben evidencias aparece un modal con una llave y una tuerca girando; no cierres la ventana hasta que termine.

**Cómo distinguir severidad de prioridad:** una falla estética en la portada puede ser de severidad *baja* y prioridad *alta*; una falla en un proceso poco usado puede ser *crítica* y prioridad *media*.

## 4. Gestionar una incidencia

Al abrir la tarjeta (clic en cualquier incidencia):

- **Flujo de estados.** Solo se muestran los botones de las transiciones permitidas:

  ```
  Nuevo → Abierto → En progreso → En revisión → En pruebas → Resuelto → Cerrado
  ```
  Además: *Rechazado* (desde Nuevo/Abierto), *Reabierto* (desde En pruebas, Resuelto, Cerrado o Rechazado) que vuelve a Abierto o En progreso.
  Para marcar **Resuelto** es obligatorio escribir la **resolución aplicada**: el cuadro aparece **al lado de los botones de estado**.
- **Ventana de la incidencia:** tiene el título «Detalle de incidencia», es amplia y con borde. Solo se cierra con la **✕**; si escribiste un comentario o una resolución sin guardar, pregunta si quieres perder esos datos.
- **Panel derecho:** asignados (uno o varios), severidad, prioridad y responsables de la prueba (uno o varios), editables según tu perfil; además cliente, departamento, subdepartamento, módulo, entorno, versión, fecha de creación y quién la registró (no editables).
- **Evidencias:** galería con ampliación; se pueden adjuntar más en cualquier momento.
- **Comentarios:** para sugerencias o aportes (máx. **500 caracteres**, con contador; el cuadro no se puede redimensionar). **Historial:** registro automático de cada cambio (quién, qué, cuándo).
- **Eliminar:** solo el creador (o un administrador). Borra también las evidencias; no se puede deshacer.

## 5. Módulos

### 5.0 Apariencia y uso en distintos dispositivos
- Diseño basado en el dashboard Angular (fuente Geist, tarjetas redondeadas, barra lateral flotante, degradado azul → rojo).
- **Responsive:** en pantallas angostas el menú pasa a un panel que se abre con el botón ☰, los formularios y ventanas ocupan todo el ancho, las rejillas se apilan y las tablas se desplazan horizontalmente.
- **Carga:** cualquier carga o cambio muestra el modal con la llave y la tuerca girando (las lecturas rápidas no lo muestran, para evitar parpadeos).
- **Ventanas sin velo gris:** los formularios, confirmaciones y el modal de carga se muestran sobre la página sin oscurecerla; se distinguen por su sombra.
- Ningún cuadro de texto se puede redimensionar.
- **Contraer / expandir el menú:** el botón de doble flecha (« / ») junto al nombre del panel deja la barra lateral solo con íconos (al pasar el mouse se ve el nombre de cada módulo) y el mismo botón la vuelve a expandir. Se recuerda en el navegador. En celulares el menú se abre con ☰.
- **Apariencia (colores y modo nocturno):** el ícono de paleta, junto a «Mi perfil» al pie de la barra lateral, abre un panel con:
  - **Modo:** Claro, Oscuro (nocturno) o Sistema (sigue la configuración del equipo).
  - **Colores:** Azul y rojo (predeterminado), Océano, Esmeralda, Violeta, Atardecer o Grafito; cambia botones, menú, selección y degradados.
  - La elección es personal y se guarda en el navegador (no afecta a los demás usuarios).

### 5.1 Inicio (centro de decisiones)
Pensado para decidir qué atender. Filtros: cliente, prioridad, severidad, orden (mayor prioridad, mayor severidad, más recientes, más antiguas) y alcance (solo abiertas / todas). Las tarjetas de indicadores son **clicables** y filtran la tabla: Abiertas · Urgentes/alta prioridad · Críticas · Sin asignar · Abiertas hace +7 días · Reabiertas. Debajo: abiertas por cliente, por severidad y por antigüedad.

### 5.2 Incidencias
Lista completa (para registrar se usa el botón **Registrar incidencia** de la barra lateral) con búsqueda (ID, título, descripción) y filtros por cliente, estado, tipo, severidad, prioridad, departamento, módulo y asignado. El ID se muestra como `INC001 - IPS`. La vista **Tablero** muestra columnas por estado y se desplaza hacia los costados **arrastrando el fondo con el mouse**; se puede **arrastrar** una tarjeta para cambiar su estado (respeta el flujo; «Resuelto» pide abrir la tarjeta para indicar la resolución).

### 5.3 KPI y dashboard
Selector de cliente destacado junto al título («Todos los clientes» o uno en particular; el subtítulo indica cuál se está viendo). Indicadores: incidencias totales, abiertas, **encontradas** y **resueltas en los últimos 7 días** (con comparación contra la semana previa), críticas abiertas, tasa de resolución, tiempo medio de resolución, reabiertas y antigüedad media. Gráficos: encontradas vs resueltas por semana (8 semanas), estado actual, severidad, tipo, antigüedad de abiertas, módulos con más incidencias, departamento y carga abierta por responsable.

> *Resueltas* se cuenta por la fecha en que la incidencia pasó a «Resuelto».

### 5.4 Clientes (solo administrador)
Alta de clientes (nombre obligatorio, máx. 50 caracteres, sin repetir). Muestra cuántas incidencias tiene cada uno y el último ID usado.

Cada fila tiene botones de ícono; al pasar el mouse por encima aparece lo que hace cada uno:
- ✎ **Editar nombre:** se edita en la misma fila; ✓ guarda y ✕ cancela. El ID de sus incidencias muestra el nombre nuevo.
- ⏻ **Desactivar / Activar:** un cliente inactivo no aparece al registrar incidencias, pero conserva las existentes.
- 🗑 **Eliminar:** solo si el cliente no tiene incidencias (pide confirmación y no se puede deshacer). Si tiene **casos de prueba**, la confirmación avisa cuántos y se eliminan junto con el cliente (con sus pasos y ejecuciones). Si tiene incidencias, el botón aparece deshabilitado y su texto explica por qué; en ese caso desactívalo.
- La tabla muestra las columnas **Incidencias** y **Casos de prueba** de cada cliente.

### 5.5 Equipo
Ver § 7.

### 5.6 Casos de prueba
> **Deshabilitado por ahora:** aparece en el menú como «pronto» y no se puede abrir (tampoco por URL). El backend y la pantalla están construidos; lo que sigue describe cómo funcionará al habilitarlo.

Para diseñar las pruebas de cada cliente y registrar cada vez que se ejecutan.

- **Listado:** indicadores clicables (casos, pasaron, fallaron, bloqueados, omitidos, sin ejecutar; % ejecutados y % de éxito según el último resultado de cada caso), filtros por cliente, módulo, tipo, prioridad, estado y último resultado, y búsqueda por código, título u objetivo.
- **＋ Nuevo caso de prueba** (Administrador y Editor): cliente, título, módulo, tipo (funcional, regresión, smoke, integración, usabilidad, rendimiento, seguridad), prioridad, estado (borrador, listo, obsoleto), objetivo, precondiciones, resultado esperado y de 1 a 50 pasos (acción y resultado esperado del paso; se pueden reordenar). El ID se asigna por cliente: `CP001 - IPS`.
- **Detalle:** al hacer clic en un caso se ven sus pasos, el historial de ejecuciones y los datos del caso. Solo quien lo creó (o un administrador) puede **editarlo** o **eliminarlo**; al eliminarlo se borran sus pasos y ejecuciones, pero no las incidencias vinculadas.
- **Registrar ejecución** (Administrador y Editor): resultado (*Pasó, Falló, Bloqueado, Omitido*), resultado obtenido (obligatorio si falló), entorno y versión. Entorno y versión se conservan para registrar la siguiente ejecución más rápido. Un caso **obsoleto** no se puede ejecutar.
- **Falla → incidencia:** si una ejecución falla, el sistema ofrece **Registrar incidencia**: abre el formulario de incidencia con los datos del caso y de la ejecución ya completados (título, cliente, módulo, pasos, resultados, entorno, versión); solo falta revisar y completar departamento, subdepartamento, severidad y prioridad. Al guardarla queda vinculada a la ejecución. También se puede **Vincular** una incidencia existente del mismo cliente. El código de la incidencia vinculada aparece en el historial y abre su detalle.

### 5.7 Releases / regresión
Aún no desarrollado.

## 6. Informes

Módulo **Informes**: elige tipo → completa datos → selecciona incidencias → **Generar** (se descarga el archivo).

| Tipo | Contenido | Para qué |
|---|---|---|
| **Detalle para resolución** | Portada, resumen y una ficha por incidencia: datos, descripción, paso a paso, resultado esperado/obtenido, resolución y **capturas incrustadas** (PNG/JPG). | Enviar al cliente (p. ej. IPS) y a los responsables de resolver. |
| **Resumen ejecutivo** | Indicadores, distribución por severidad/estado/módulo/tipo, críticas y urgentes abiertas, listado. | Reuniones de seguimiento y gerencia. |
| **Pendientes por responsable** | Abiertas agrupadas por persona asignada, con antigüedad. | Seguimiento con los equipos. |

- Filtros de incidencias a incluir: **Cliente**, **Creadas desde** / **Hasta** (fecha de creación; «Hasta» no puede ser anterior a «Desde»), **Buscar** (código o título) y el interruptor **Solo abiertas**.
- Formatos: **PDF** o **Word (.docx)**.
- Se puede indicar *Dirigido a* y *Comentarios generales* (aparecen en la portada).
- Las capturas WEBP/GIF y los videos no se incrustan; se listan por nombre.
- Máximo 200 incidencias por informe, hasta 8 capturas por incidencia y 60 en total.
- El historial permite **volver a descargar** un informe; se regenera con la información *actual*.
- **Informes sugeridos a futuro:** cierre de release, matriz de trazabilidad, tendencia mensual, hallazgos por módulo, backlog de mejoras/sugerencias, regresión (reabiertas).

## 7. Administración del equipo (solo administrador)

Módulo **Equipo**. Tiene dos tablas del mismo ancho: **Integrantes** y **Cargos del equipo**. Las acciones son botones de ícono; al pasar el mouse por encima aparece lo que hace cada uno.

**Integrantes**
- **＋ Nuevo integrante:** nombres, apellidos, cargo (de la lista de cargos), vertical, teléfono, correo, perfil de acceso y *contraseña temporal*. La cuenta queda activa sin confirmar correo; entrega la clave por un canal seguro.
- **Perfil de acceso** se cambia desde la lista (no puedes cambiar el tuyo). Quien se registra solo aparece como *Pendiente*: asígnale un perfil para autorizarlo.
- **Estado** con color: verde *Activo*, rojo *Desactivado*, ámbar *Bloqueado*, gris *Pendiente*.
- Íconos: ✎ **Editar datos** (nombres, apellidos, cargo, vertical, teléfono y perfil; el correo no se cambia), 🔑 **Contraseña** (asigna una nueva y desbloquea), ⏻ **Desactivar/Activar** (impide o permite el ingreso, conservando todo), 🗑 **Eliminar** y, si la cuenta está bloqueada, 🔓 **Desbloquear**.
- **Eliminar** borra la cuenta de acceso de forma definitiva (pide confirmación). Las incidencias, casos, comentarios e informes que registró se conservan, pero quedan sin autor. Si solo quieres impedir el ingreso, usa *Desactivar*.
- Salvaguardas: siempre debe quedar al menos un administrador activo, y no puedes desactivarte, eliminarte ni quitarte el perfil de administrador a ti mismo (en tu fila esos íconos aparecen deshabilitados).

**Cargos del equipo**
- Lista de cargos con su descripción y cuántos integrantes lo tienen. Es la lista que aparece al elegir el cargo de un integrante (y en «Mi perfil»).
- **＋ Nuevo cargo:** nombre (máx. 80, sin repetir) y descripción opcional (máx. 255).
- ✎ **Editar cargo:** si cambias el nombre, los integrantes con ese cargo pasan a mostrar el nombre nuevo (se avisa antes de guardar).
- 🗑 **Eliminar cargo:** solo si nadie lo tiene; si no, el ícono aparece deshabilitado y explica por qué.
- Requiere `database/migracion_v6.sql`; sin ella la tabla de cargos muestra un aviso.

---

## 8. Guía técnica

### 8.1 Arquitectura
```
Navegador (React) ──/api──▶ NestJS ──secret key──▶ Supabase (Postgres + Storage + Auth)
```
El frontend guarda el token de sesión y lo envía como `Authorization: Bearer`. El backend lo valida con Supabase en cada petición (rol/estado se cachea 20 s).

### 8.2 Variables de entorno (`backend/.env`)
| Variable | Uso |
|---|---|
| `SUPABASE_URL` | URL base del proyecto (sin `/rest/v1`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_…`). Solo backend. |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key; se usa para iniciar sesión y recuperar contraseña. |
| `SUPABASE_BUCKET` | Bucket de evidencias (`evidencias`). |
| `PORT` | Puerto del API (3000). |
| `CORS_ORIGIN` | Origen(es) del frontend permitidos, separados por coma. |

`.env.example` es solo la plantilla (no la lee el programa).

### 8.3 Base de datos (`database/schema.sql`)
Tablas: `perfiles` (id = `auth.users.id`), `clientes` (con `contador` de incidencias), `incidencias` (departamento, subdepartamento y módulo son texto; `numero_cliente` lo asigna un trigger), `incidencia_responsables` e `incidencia_asignados` (varias personas por incidencia), `evidencias`, `comentarios`, `historial`, `informes`, `cargos` (catálogo de cargos del equipo; `perfiles.cargo` guarda el nombre del cargo), `casos_prueba` (ID `CP001 - Cliente` con `clientes.contador_casos`), `caso_pasos` y `ejecuciones` (resultado, entorno, versión, ejecutor e incidencia vinculada). El ID visible `INC001 - Cliente` se arma en el backend (`codigoDe` en `incidencias/constants.ts`). Bucket privado `evidencias` (las imágenes se sirven con URL firmada de 1 hora). RLS activo sin políticas.
`reset_v1.sql` solo sirve para migrar desde la primera versión. `migracion_v3.sql` actualiza una base que ya tenía la v2 (texto libre, varios responsables/asignados, ID por cliente, bucket de 50 MB); `migracion_v4.sql` agrega el módulo Casos de prueba a una base v3; `migracion_v5.sql` agregó roles configurables y `migracion_v6.sql` los reemplaza por el catálogo de cargos (quita la tabla `roles` y `perfiles.rol_id`). Una instalación nueva solo necesita `schema.sql`.

### 8.4 Estructura del backend (`backend/src`)
| Carpeta | Contenido |
|---|---|
| `auth/` | Login, refresco, registro, recuperación, guard global, decoradores `@Public`, `@MinRol`, `@CurrentUser`. |
| `incidencias/` | CRUD, estados (`constants.ts` define el flujo), comentarios, evidencias. Reglas de dueño en `incidencias.service.ts`. |
| `catalogos/` | `GET /catalogos` (clientes activos, usuarios, sugerencias, listas) y gestión de clientes (`/clientes`, admin). |
| `equipo/` | Gestión de integrantes (admin). |
| `dashboard/` | `GET /api/dashboard/kpis`. |
| `casos/` | Casos de prueba, pasos, ejecuciones y vínculo ejecución ↔ incidencia (`casos.module.ts`). |
| `informes/` | `bloques.ts` (contenido), `render-docx.ts`, `render-pdf.ts`, endpoints. |
| `cli/crear-admin.ts` | Script del primer administrador. |
| `cli/sembrar-demo.ts` | Crea o elimina 30 incidencias de ejemplo. |

### 8.5 Endpoints principales
`POST /auth/login|refresh|registro|recuperar/enviar|recuperar/verificar` · `GET/PATCH /auth/me` · `GET /catalogos` · `GET/POST /clientes`, `PATCH/DELETE /clientes/:id` (admin) · `GET/POST /incidencias`, `GET/PATCH/DELETE /incidencias/:id`, `POST /incidencias/:id/estado|comentarios|evidencias`, `DELETE /evidencias/:id` · `GET /dashboard/kpis` · `GET/POST /casos`, `GET/PATCH/DELETE /casos/:id`, `POST /casos/:id/ejecuciones`, `PATCH /ejecuciones/:id/incidencia` · `GET /informes`, `GET /informes/tipos`, `POST /informes/generar`, `POST /informes/:id/descargar` · `GET/POST /equipo`, `PATCH/DELETE /equipo/:id`, `GET/POST /equipo/cargos`, `PATCH/DELETE /equipo/cargos/:id`, `POST /equipo/:id/desbloquear|password`.

### 8.6 Correo de Supabase
El correo integrado de Supabase tiene límites muy bajos y solo envía a miembros de tu organización. Para registro y recuperación de contraseña fiables, configura un SMTP propio (Authentication > SMTP) y, en la plantilla *Reset Password*, incluye `{{ .Token }}` para que llegue el código.

### 8.7 Comandos
| Dónde | Comando | Qué hace |
|---|---|---|
| backend | `npm run start:dev` | API en modo desarrollo (recompila al guardar). |
| backend | `npm run build` | Compila a `dist/`. |
| backend | `npm run crear-admin -- correo clave nombre apellido` | Crea/actualiza un administrador. |
| backend | `npm run sembrar-demo` | Crea 30 incidencias de ejemplo (marcadas con versión `DEMO`). |
| backend | `npm run sembrar-demo -- --borrar` | Elimina las incidencias de ejemplo. |
| frontend | `npm run dev` | Frontend en http://localhost:5173. |
| frontend | `npm run build` | Build de producción. |

### 8.8 Problemas frecuentes
| Síntoma | Causa / solución |
|---|---|
| `localhost rechazó la conexión` en :5173 | Falta `npm run dev` en `frontend`. |
| `Invalid API key` | Clave incompleta o equivocada en `backend/.env`; usa la *Secret key* completa y reinicia el backend. |
| `Cannot find module …\dist\main` | Compilación incremental antigua; ya está desactivada. Ejecuta `npm run build`. |
| `relation "…" does not exist` | Falta ejecutar `database/schema.sql`. |
| `Falta SUPABASE_PUBLISHABLE_KEY` | Completa esa variable en `.env` y reinicia el backend. |
| Cuenta bloqueada | Un administrador la desbloquea en Equipo. |
| `column ... does not exist` / `relation ... does not exist` tras actualizar | Falta ejecutar `database/migracion_v3.sql` en Supabase. |
| `relation "casos_prueba" does not exist` al abrir Casos de prueba | Falta ejecutar `database/migracion_v4.sql` en Supabase. |
| «Falta ejecutar database/migracion_v6.sql» en Equipo › Cargos del equipo | Ejecuta `database/migracion_v6.sql` en Supabase. |
| `permission denied for table perfiles` | Falta dar permisos a `service_role`: ejecuta el bloque GRANT del final de `schema.sql` en el SQL Editor. |

---

## 9. Registro de cambios

| Fecha | Versión | Cambio |
|---|---|---|
| 2026-12-02 | 1.0 | Incidencias con todos los campos, flujo de estados, comentarios, historial, evidencias, tablero y resumen. |
| 2026-12-02 | 2.0 | Login con Supabase Auth y perfiles (Administrador/Editor/Solo lectura); módulos Inicio, KPI y dashboard, Informes (Word/PDF) y Equipo; clientes; botón de registro destacado; regla «el editor solo edita/elimina lo suyo». |
| 2026-12-02 | 2.0 | Se agregan README y MANUAL. |
| 2026-12-02 | 2.0 | `schema.sql` incluye GRANT a `service_role` (corrige «permission denied for table perfiles»). |
| 2026-12-02 | 3.0 | Formulario de incidencia a pantalla completa con validaciones y límites por campo, errores en rojo sobre el campo, confirmación al salir con datos; departamento/subdepartamento/módulo manuales; varios responsables y asignados; ID por cliente (INC001 - IPS); evidencias hasta 50 imágenes y archivos comprimidos; modal de carga (llave y tuerca); módulo Clientes (admin); 30 incidencias de ejemplo (`sembrar-demo`); `migracion_v3.sql`. |
| 2026-12-03 | 3.1 | KPI: tiempo medio de resolución se muestra en días cuando supera 48 h; columna ID sin saltos de línea; las incidencias demo incluyen resueltas de la última semana. |
| 2026-12-03 | 3.2 | Formulario con borde; errores de validación solo al presionar «Crear incidencia»; resolución junto a los botones de estado; ventana de incidencia con título, más amplia, con borde, que solo se cierra con ✕ y avisa si hay datos sin guardar. |
| 2026-12-03 | 4.0 | Rediseño visual tomando el estilo del dashboard Angular (Geist, tarjetas, barra lateral flotante, iconos SVG); sitio responsive (menú móvil, ventanas a pantalla completa en celular); modal de carga global en toda petición; tablero con desplazamiento arrastrando el mouse; comentarios y resolución con máx. 500 caracteres; textareas sin redimensionar; departamento/subdepartamento/módulo solo texto; errores del formulario sin deformar la rejilla; ventanas por encima de la barra lateral. |
| 2026-12-03 | 4.1 | Módulo **Casos de prueba**: listado con indicadores y filtros, alta/edición con pasos, registro de ejecuciones, incidencia sugerida (y vinculada) desde una ejecución fallida o vínculo con una existente; `migracion_v4.sql`. |
| 2026-12-03 | 4.1 | Ícono de pestaña del sitio (`favicon.svg`); ya no aparece el 404 de `favicon.ico` en la consola. |
| 2026-12-03 | 4.2 | **Equipo:** apartado **Roles** (crear, editar, eliminar; cada rol con nivel de acceso), botones **Editar** y **Eliminar** integrante; `migracion_v5.sql`. Casos de prueba vuelve a «pronto» (deshabilitado, tampoco se abre por URL). Formulario de incidencia: *Resultado esperado* y *Resultado actual* ocupan la mitad del ancho cada uno. |
| 2026-12-03 | 4.3 | **Clientes:** botones de ícono con texto de ayuda al pasar el mouse (editar nombre, desactivar/activar, eliminar); eliminar solo se permite sin incidencias ni casos de prueba. |
| 2026-12-03 | 4.4 | **Equipo:** acciones de integrantes y roles como botones de ícono con texto de ayuda (editar, contraseña, desactivar/activar, eliminar, desbloquear). |
| 2026-12-03 | 4.5 | **Equipo:** los «Roles» se reemplazan por **Cargos del equipo** (catálogo con crear, editar y eliminar; el cargo del integrante se elige de la lista, también en «Mi perfil»); vuelve el *perfil de acceso* fijo (Administrador/Editor/Solo lectura); estados con color (Activo verde, Desactivado rojo, Bloqueado ámbar, Pendiente gris), también en Clientes; `migracion_v6.sql`. **Todo el sitio:** el contenido de cada página queda en un único contenedor centrado, así títulos, avisos, paneles y tablas comparten los mismos bordes. |
| 2026-12-03 | 4.6 | **Incidencias:** se quita el botón «Registrar incidencia» de la página (queda en la barra lateral). **KPI y dashboard:** selector de cliente destacado junto al título. **Informes:** filtros ordenados (cliente, fechas desde/hasta, buscar y «Solo abiertas»). **Todo el sitio:** ventanas y modal de carga sin fondo gris. |
| 2026-12-03 | 4.7 | **Barra lateral:** botón para contraer/expandir el menú (solo íconos). **Apariencia:** modo claro, oscuro o según el sistema y seis combinaciones de color; se guarda por navegador (`frontend/src/tema.ts`). |
| 2026-12-03 | 4.8 | **Clientes:** columna *Casos de prueba*; un cliente sin incidencias se puede eliminar aunque tenga casos de prueba: la confirmación indica cuántos y se eliminan con él. |

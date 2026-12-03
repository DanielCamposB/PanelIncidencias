-- =====================================================================
-- Panel de Incidencias QA - Esquema v2 (Supabase / PostgreSQL)
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- Si ya habias ejecutado la version anterior, corre ANTES database/reset_v1.sql
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Perfiles (equipo). id = auth.users.id ----------
create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nombres text,
  apellido_paterno text,
  apellido_materno text,
  cargo text,                 -- nombre de un cargo del catalogo `cargos` (v6)
  vertical text,
  telefono text,
  rol text not null default 'pending' check (rol in ('admin','editor','viewer','pending')),  -- perfil de acceso
  activo boolean not null default true,
  fails int not null default 0,
  locked boolean not null default false,
  locked_at timestamptz,
  nombre text generated always as (
    coalesce(nullif(trim(coalesce(nombres,'') || ' ' || coalesce(apellido_paterno,'')), ''), email)
  ) stored,
  created_at timestamptz not null default now()
);

-- ---------- Catalogos ----------
create table if not exists cargos (   -- cargos del equipo (v6): QA, Analista QA, Lider QA...
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  descripcion text,
  created_at timestamptz not null default now()
);

create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  activo boolean not null default true,
  contador int not null default 0,   -- ultimo numero de incidencia usado por este cliente
  created_at timestamptz not null default now()
);

-- ---------- Incidencias ----------
create table if not exists incidencias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete restrict,
  numero_cliente int,                -- correlativo por cliente (lo asigna el trigger); codigo = INC001 - Cliente
  tipo text not null default 'bug' check (tipo in ('bug','mejora','sugerencia')),
  titulo text not null,
  descripcion text not null,
  departamento text not null,
  subdepartamento text not null,
  modulo text not null,
  creado_por uuid references perfiles(id) on delete set null,
  severidad text not null default 'media' check (severidad in ('critica','alta','media','baja')),
  prioridad text not null default 'media' check (prioridad in ('urgente','alta','media','baja')),
  pasos text,
  resultado_esperado text,
  resultado_actual text,
  entorno text,
  version text,
  estado text not null default 'nuevo' check (estado in
    ('nuevo','abierto','en_progreso','en_revision','en_pruebas','resuelto','cerrado','reabierto','rechazado')),
  resolucion text,
  resuelta_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, numero_cliente)
);

-- Uno o mas responsables de la prueba / asignados por incidencia
create table if not exists incidencia_responsables (
  incidencia_id uuid not null references incidencias(id) on delete cascade,
  perfil_id uuid not null references perfiles(id) on delete cascade,
  primary key (incidencia_id, perfil_id)
);
create table if not exists incidencia_asignados (
  incidencia_id uuid not null references incidencias(id) on delete cascade,
  perfil_id uuid not null references perfiles(id) on delete cascade,
  primary key (incidencia_id, perfil_id)
);

create index if not exists idx_inc_estado on incidencias(estado);
create index if not exists idx_inc_cliente on incidencias(cliente_id);
create index if not exists idx_inc_created on incidencias(created_at desc);

-- Correlativo por cliente: INC001 - IPS, INC002 - IPS, INC001 - Hites ...
create or replace function asignar_numero_cliente() returns trigger as $
begin
  if new.numero_cliente is null then
    update clientes set contador = contador + 1 where id = new.cliente_id returning contador into new.numero_cliente;
  end if;
  return new;
end; $ language plpgsql;

drop trigger if exists trg_inc_numero on incidencias;
create trigger trg_inc_numero before insert on incidencias
  for each row execute function asignar_numero_cliente();

create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;

drop trigger if exists trg_inc_updated on incidencias;
create trigger trg_inc_updated before update on incidencias
  for each row execute function set_updated_at();

-- ---------- Evidencias, comentarios, historial ----------
create table if not exists evidencias (
  id uuid primary key default gen_random_uuid(),
  incidencia_id uuid not null references incidencias(id) on delete cascade,
  storage_path text not null,
  nombre text not null,
  mime text,
  tamano bigint,
  created_at timestamptz not null default now()
);
create index if not exists idx_evid_inc on evidencias(incidencia_id);

create table if not exists comentarios (
  id uuid primary key default gen_random_uuid(),
  incidencia_id uuid not null references incidencias(id) on delete cascade,
  autor_id uuid references perfiles(id) on delete set null,
  texto text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_com_inc on comentarios(incidencia_id, created_at);

create table if not exists historial (
  id uuid primary key default gen_random_uuid(),
  incidencia_id uuid not null references incidencias(id) on delete cascade,
  autor_id uuid references perfiles(id) on delete set null,
  campo text not null,
  valor_anterior text,
  valor_nuevo text,
  created_at timestamptz not null default now()
);
create index if not exists idx_hist_inc on historial(incidencia_id, created_at);

-- ---------- Informes generados (historial) ----------
create table if not exists informes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  formato text not null check (formato in ('docx','pdf')),
  titulo text not null,
  cliente_id uuid references clientes(id) on delete set null,
  params jsonb not null default '{}'::jsonb,
  creado_por uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Seguridad ----------
-- El frontend NUNCA habla con la BD directo; solo el backend (secret key).
-- RLS activo sin politicas = acceso publico denegado.
alter table perfiles enable row level security;
alter table cargos enable row level security;
alter table clientes enable row level security;
alter table incidencias enable row level security;
alter table incidencia_responsables enable row level security;
alter table incidencia_asignados enable row level security;
alter table evidencias enable row level security;
alter table comentarios enable row level security;
alter table historial enable row level security;
alter table informes enable row level security;

-- ---------- Casos de prueba (v4) ----------
--  * casos_prueba (ID por cliente: CP001 - IPS), caso_pasos, ejecuciones
alter table clientes add column if not exists contador_casos int not null default 0;

create table if not exists casos_prueba (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete restrict,
  numero_cliente int,                -- correlativo por cliente (trigger); codigo = CP001 - Cliente
  titulo text not null,
  objetivo text not null,
  precondiciones text,
  modulo text not null,
  tipo text not null default 'funcional'
    check (tipo in ('funcional','regresion','smoke','integracion','usabilidad','rendimiento','seguridad')),
  prioridad text not null default 'media' check (prioridad in ('alta','media','baja')),
  estado text not null default 'borrador' check (estado in ('borrador','listo','obsoleto')),
  resultado_esperado text not null,
  creado_por uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, numero_cliente)
);

create table if not exists caso_pasos (
  id uuid primary key default gen_random_uuid(),
  caso_id uuid not null references casos_prueba(id) on delete cascade,
  orden int not null,
  accion text not null,
  esperado text
);
create index if not exists idx_pasos_caso on caso_pasos(caso_id, orden);

create table if not exists ejecuciones (
  id uuid primary key default gen_random_uuid(),
  caso_id uuid not null references casos_prueba(id) on delete cascade,
  resultado text not null check (resultado in ('pasado','fallido','bloqueado','omitido')),
  resultado_actual text,
  entorno text,
  version text,
  ejecutado_por uuid references perfiles(id) on delete set null,
  incidencia_id uuid references incidencias(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_ejec_caso on ejecuciones(caso_id, created_at desc);

create or replace function asignar_numero_caso() returns trigger as $
begin
  if new.numero_cliente is null then
    update clientes set contador_casos = contador_casos + 1 where id = new.cliente_id returning contador_casos into new.numero_cliente;
  end if;
  return new;
end; $ language plpgsql;
drop trigger if exists trg_caso_numero on casos_prueba;
create trigger trg_caso_numero before insert on casos_prueba
  for each row execute function asignar_numero_caso();

drop trigger if exists trg_caso_updated on casos_prueba;
create trigger trg_caso_updated before update on casos_prueba
  for each row execute function set_updated_at();

alter table casos_prueba enable row level security;
alter table caso_pasos enable row level security;
alter table ejecuciones enable row level security;

-- ---------- Storage (evidencias privadas) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('evidencias', 'evidencias', false, 52428800)
on conflict (id) do nothing;

-- ---------- Datos iniciales (editar a gusto) ----------
insert into clientes (nombre) values ('IPS') on conflict do nothing;

insert into clientes (nombre) values ('Hites'), ('Cámara de Comercio') on conflict do nothing;

-- ============================================================
-- Permisos para el backend (secret key = rol service_role).
-- Necesario cuando el proyecto no expone tablas nuevas automaticamente.
-- ============================================================
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

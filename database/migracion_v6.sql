-- ============================================================
-- Migracion v5 -> v6: catalogo de CARGOS del equipo (ejecutar UNA vez en Supabase > SQL Editor)
--  * cargos: nombre y descripcion (ej. QA, Analista QA, Líder QA). perfiles.cargo guarda el nombre.
--  * Se cargan los cargos que el equipo ya usa.
--  * Se quitan los "roles" de la v5 (no se usan): el acceso vuelve a ser solo el perfil
--    Administrador / Editor / Solo lectura (perfiles.rol), que no cambia.
-- Si instalaste desde cero con el schema.sql actual, NO la necesitas.
-- ============================================================
create table if not exists cargos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  descripcion text,
  created_at timestamptz not null default now()
);

-- Cargos que ya tienen los integrantes
insert into cargos (nombre)
select distinct trim(cargo) from perfiles where coalesce(trim(cargo), '') <> ''
on conflict (nombre) do nothing;

-- Quitar los roles configurables de la v5
alter table perfiles drop column if exists rol_id;
drop table if exists roles;

alter table cargos enable row level security;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

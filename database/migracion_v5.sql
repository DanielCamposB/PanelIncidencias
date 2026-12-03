-- ============================================================
-- Migracion v4 -> v5: roles configurables (ejecutar UNA vez en Supabase > SQL Editor)
--  * roles: nombre, descripcion y nivel de acceso (admin / editor / viewer)
--  * perfiles.rol_id: rol asignado. perfiles.rol se mantiene como NIVEL de acceso
--    (lo sincroniza el backend), por eso los permisos no cambian.
-- Si instalaste desde cero con el schema.sql actual, NO la necesitas.
-- ============================================================
create table if not exists roles (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  descripcion text,
  nivel text not null check (nivel in ('admin','editor','viewer')),
  sistema boolean not null default false,   -- roles base: no se eliminan ni cambian de nivel
  created_at timestamptz not null default now()
);

insert into roles (nombre, descripcion, nivel, sistema) values
  ('Administrador', 'Dueño de la aplicación: todos los permisos, gestiona el equipo.', 'admin', true),
  ('Editor', 'Registra incidencias; edita y elimina solo las suyas; comenta y cambia estados.', 'editor', true),
  ('Solo lectura', 'Puede ver todo, no puede realizar acciones.', 'viewer', true)
on conflict (nombre) do nothing;

alter table perfiles add column if not exists rol_id uuid references roles(id) on delete restrict;

-- Asigna el rol base que corresponde al nivel actual de cada integrante
update perfiles p set rol_id = r.id
  from roles r
 where p.rol_id is null and r.sistema and r.nivel = p.rol;

alter table roles enable row level security;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

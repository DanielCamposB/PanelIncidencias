-- ============================================================
-- Migracion v2 -> v3 (ejecutar UNA vez en Supabase > SQL Editor)
--  * departamento / subdepartamento / modulo pasan a texto libre
--  * varios responsables de la prueba y varios asignados
--  * correlativo de incidencia por cliente (INC001 - IPS)
--  * bucket de evidencias hasta 50 MB (para archivos comprimidos)
-- Si instalaste desde cero con el schema.sql actual, NO la necesitas.
-- ============================================================
alter table clientes add column if not exists contador int not null default 0;
alter table incidencias
  add column if not exists departamento text,
  add column if not exists subdepartamento text,
  add column if not exists modulo text,
  add column if not exists numero_cliente int;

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
alter table incidencia_responsables enable row level security;
alter table incidencia_asignados enable row level security;

do $$
begin
  if exists (select 1 from information_schema.columns where table_name='incidencias' and column_name='departamento_id') then
    update incidencias i set departamento = d.nombre from departamentos d where d.id = i.departamento_id and i.departamento is null;
    update incidencias i set subdepartamento = s.nombre from subdepartamentos s where s.id = i.subdepartamento_id and i.subdepartamento is null;
    update incidencias i set modulo = m.nombre from modulos m where m.id = i.modulo_id and i.modulo is null;
  end if;
  if exists (select 1 from information_schema.columns where table_name='incidencias' and column_name='responsable_prueba_id') then
    insert into incidencia_responsables select id, responsable_prueba_id from incidencias where responsable_prueba_id is not null on conflict do nothing;
    insert into incidencia_asignados select id, asignado_id from incidencias where asignado_id is not null on conflict do nothing;
  end if;
end $$;

-- Incidencias sin cliente (de la v1): se asignan al primer cliente
update incidencias set cliente_id = (select id from clientes order by created_at limit 1) where cliente_id is null;
update incidencias set departamento = coalesce(departamento, 'Sin definir'),
  subdepartamento = coalesce(subdepartamento, 'Sin definir'), modulo = coalesce(modulo, 'Sin definir');

-- Correlativo por cliente para las incidencias existentes
with n as (
  select id, row_number() over (partition by cliente_id order by created_at, id) rn
  from incidencias where numero_cliente is null
)
update incidencias i set numero_cliente = n.rn from n where n.id = i.id;
update clientes c set contador = coalesce((select max(numero_cliente) from incidencias where cliente_id = c.id), 0);

alter table incidencias drop column if exists codigo;
alter table incidencias drop column if exists numero;
alter table incidencias drop column if exists departamento_id;
alter table incidencias drop column if exists subdepartamento_id;
alter table incidencias drop column if exists modulo_id;
alter table incidencias drop column if exists responsable_prueba_id;
alter table incidencias drop column if exists asignado_id;
drop table if exists subdepartamentos;
drop table if exists departamentos;
drop table if exists modulos;

alter table incidencias alter column cliente_id set not null;
alter table incidencias alter column departamento set not null;
alter table incidencias alter column subdepartamento set not null;
alter table incidencias alter column modulo set not null;
alter table incidencias drop constraint if exists incidencias_cliente_id_fkey;
alter table incidencias add constraint incidencias_cliente_id_fkey
  foreign key (cliente_id) references clientes(id) on delete restrict;
alter table incidencias drop constraint if exists incidencias_cliente_numero_key;
alter table incidencias add constraint incidencias_cliente_numero_key unique (cliente_id, numero_cliente);

create or replace function asignar_numero_cliente() returns trigger as $$
begin
  if new.numero_cliente is null then
    update clientes set contador = contador + 1 where id = new.cliente_id returning contador into new.numero_cliente;
  end if;
  return new;
end; $$ language plpgsql;
drop trigger if exists trg_inc_numero on incidencias;
create trigger trg_inc_numero before insert on incidencias
  for each row execute function asignar_numero_cliente();

insert into clientes (nombre) values ('Hites'), ('Cámara de Comercio') on conflict do nothing;
update storage.buckets set file_size_limit = 52428800 where id = 'evidencias';

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

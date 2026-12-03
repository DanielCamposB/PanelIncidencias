-- ============================================================
-- Migracion v3 -> v4: modulo Casos de prueba (ejecutar UNA vez en Supabase > SQL Editor)
--  * casos_prueba (ID por cliente: CP001 - IPS), caso_pasos, ejecuciones
-- Si instalaste desde cero con el schema.sql actual, NO la necesitas.
-- ============================================================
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

create or replace function asignar_numero_caso() returns trigger as $$
begin
  if new.numero_cliente is null then
    update clientes set contador_casos = contador_casos + 1 where id = new.cliente_id returning contador_casos into new.numero_cliente;
  end if;
  return new;
end; $$ language plpgsql;
drop trigger if exists trg_caso_numero on casos_prueba;
create trigger trg_caso_numero before insert on casos_prueba
  for each row execute function asignar_numero_caso();

drop trigger if exists trg_caso_updated on casos_prueba;
create trigger trg_caso_updated before update on casos_prueba
  for each row execute function set_updated_at();

alter table casos_prueba enable row level security;
alter table caso_pasos enable row level security;
alter table ejecuciones enable row level security;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

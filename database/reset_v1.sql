-- Solo si ya ejecutaste la primera version del esquema: borra sus tablas para poder correr schema.sql (v2).
-- Esto elimina los datos de prueba cargados con la version anterior.
drop table if exists historial cascade;
drop table if exists comentarios cascade;
drop table if exists evidencias cascade;
drop table if exists incidencias cascade;
drop table if exists subdepartamentos cascade;
drop table if exists departamentos cascade;
drop table if exists modulos cascade;
drop table if exists usuarios cascade;

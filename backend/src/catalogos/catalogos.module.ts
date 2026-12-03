import {
  BadRequestException, Body, Controller, Delete, Get, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { MinRol } from '../auth/decorators';
import { SupabaseService } from '../supabase/supabase.service';
import { ESTADOS, PRIORIDADES, SEVERIDADES, TIPOS, TRANSICIONES } from '../incidencias/constants';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

class ClienteDto {
  @trim() @IsString() @IsNotEmpty({ message: 'El nombre es obligatorio' }) @MaxLength(50, { message: 'Nombre: máximo 50 caracteres' })
  nombre: string;
}
class EditarClienteDto {
  @trim() @IsOptional() @IsString() @IsNotEmpty({ message: 'El nombre es obligatorio' }) @MaxLength(50, { message: 'Nombre: máximo 50 caracteres' })
  nombre?: string;
  @IsOptional() @IsBoolean() activo?: boolean;
}

const unicos = (l: (string | null)[]) => [...new Set(l.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'es'));

@Controller('catalogos')
class CatalogosController {
  constructor(private readonly sb: SupabaseService) {}

  @Get()
  async todos() {
    const db = this.sb.client;
    const [c, u, t, g] = await Promise.all([
      db.from('clientes').select('id,nombre').eq('activo', true).order('nombre'),
      db.from('perfiles').select('id,nombre,email,rol').eq('activo', true).in('rol', ['admin', 'editor']).order('nombre'),
      db.from('incidencias').select('departamento,subdepartamento,modulo'),
      db.from('cargos').select('nombre').order('nombre'),   // sin migracion v6 se devuelve vacio
    ]);
    const err = [c, u, t].find((r) => r.error);
    if (err) throw new BadRequestException(err.error!.message);
    const filas = (t.data || []) as any[];
    return {
      clientes: c.data, usuarios: u.data,
      cargos: ((g.data || []) as any[]).map((x) => x.nombre),
      // Valores ya usados: sirven de sugerencia al escribir (el ingreso sigue siendo manual)
      sugerencias: {
        departamentos: unicos(filas.map((f) => f.departamento)),
        subdepartamentos: unicos(filas.map((f) => f.subdepartamento)),
        modulos: unicos(filas.map((f) => f.modulo)),
      },
      enums: { tipos: TIPOS, severidades: SEVERIDADES, prioridades: PRIORIDADES, estados: ESTADOS, transiciones: TRANSICIONES },
    };
  }
}

/** Gestion de clientes: solo administrador. */
@MinRol('admin')
@Controller('clientes')
class ClientesController {
  constructor(private readonly sb: SupabaseService) {}

  @Get()
  async listar() {
    const db = this.sb.client;
    const [c, i, k] = await Promise.all([
      db.from('clientes').select('id,nombre,activo,contador,created_at').order('nombre'),
      db.from('incidencias').select('cliente_id'),
      db.from('casos_prueba').select('cliente_id'),   // si la tabla no existe (sin v4) se ignora
    ]);
    if (c.error) throw new BadRequestException(c.error.message);
    const contar = (rows: any) => {
      const n: Record<string, number> = {};
      for (const r of (rows || []) as any[]) n[r.cliente_id] = (n[r.cliente_id] || 0) + 1;
      return n;
    };
    const ni = contar(i.data), nc = contar(k.data);
    return (c.data || []).map((x: any) => ({ ...x, n_incidencias: ni[x.id] || 0, n_casos: nc[x.id] || 0 }));
  }

  private async existeNombre(nombre: string, excepto?: string) {
    const { data } = await this.sb.client.from('clientes').select('id').ilike('nombre', nombre.replace(/[%_]/g, '\\$&'));
    return (data || []).some((x: any) => x.id !== excepto);
  }

  @Post()
  async crear(@Body() dto: ClienteDto) {
    if (await this.existeNombre(dto.nombre)) throw new BadRequestException('Ya existe un cliente con ese nombre');
    const { data, error } = await this.sb.client.from('clientes').insert({ nombre: dto.nombre }).select().single();
    if (error) throw new BadRequestException(error.message);
    return data;
  }

  @Patch(':id')
  async editar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EditarClienteDto) {
    if (dto.nombre && (await this.existeNombre(dto.nombre, id))) throw new BadRequestException('Ya existe un cliente con ese nombre');
    const cambios = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    if (!Object.keys(cambios).length) throw new BadRequestException('Nada que actualizar');
    const { data, error } = await this.sb.client.from('clientes').update(cambios).eq('id', id).select().maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException('Cliente no encontrado');
    return data;
  }

  /**
   * Solo se elimina un cliente sin incidencias (si tiene, se desactiva).
   * Sus casos de prueba se eliminan con él (pasos y ejecuciones caen en cascada).
   */
  @Delete(':id')
  async eliminar(@Param('id', ParseUUIDPipe) id: string) {
    const db = this.sb.client;
    const { data: c } = await db.from('clientes').select('id,nombre').eq('id', id).maybeSingle();
    if (!c) throw new NotFoundException('Cliente no encontrado');
    const { count: ni } = await db.from('incidencias').select('id', { count: 'exact', head: true }).eq('cliente_id', id);
    if (ni) throw new BadRequestException(`${c.nombre} tiene ${ni} incidencia(s): no se puede eliminar. Desactívalo para que no se use en nuevos registros.`);
    const k = await db.from('casos_prueba').delete({ count: 'exact' }).eq('cliente_id', id);
    if (k.error && !/casos_prueba/i.test(k.error.message)) throw new BadRequestException(k.error.message); // sin v4 la tabla no existe
    const { error } = await db.from('clientes').delete().eq('id', id);
    if (error) throw new BadRequestException(/foreign key/i.test(error.message) ? 'El cliente tiene registros asociados; desactívalo en lugar de eliminarlo.' : error.message);
    return { ok: true, casos_eliminados: k.count || 0 };
  }
}

@Module({ controllers: [CatalogosController, ClientesController] })
export class CatalogosModule {}

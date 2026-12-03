import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Injectable, Module, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Query,
} from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested,
} from 'class-validator';
import { AuthUser, CurrentUser, MinRol } from '../auth/decorators';
import { SupabaseService } from '../supabase/supabase.service';

const TIPOS = ['funcional', 'regresion', 'smoke', 'integracion', 'usabilidad', 'rendimiento', 'seguridad'];
const PRIORIDADES = ['alta', 'media', 'baja'];
const ESTADOS = ['borrador', 'listo', 'obsoleto'];
const RESULTADOS = ['pasado', 'fallido', 'bloqueado', 'omitido'];

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const req = (c: string) => ({ message: `${c} es obligatorio` });
const max = (c: string, n: number) => ({ message: `${c}: máximo ${n} caracteres` });

class PasoDto {
  @trim() @IsString() @IsNotEmpty({ message: 'La acción de cada paso es obligatoria' }) @MaxLength(255, max('Acción del paso', 255)) accion: string;
  @trim() @IsOptional() @IsString() @MaxLength(255, max('Resultado del paso', 255)) esperado?: string;
}

class CreateCasoDto {
  @IsUUID('all', { message: 'Selecciona un cliente' }) cliente_id: string;
  @trim() @IsString() @IsNotEmpty(req('Título')) @MaxLength(100, max('Título', 100)) titulo: string;
  @trim() @IsString() @IsNotEmpty(req('Objetivo')) @MaxLength(255, max('Objetivo', 255)) objetivo: string;
  @trim() @IsOptional() @IsString() @MaxLength(255, max('Precondiciones', 255)) precondiciones?: string;
  @trim() @IsString() @IsNotEmpty(req('Módulo')) @MaxLength(50, max('Módulo', 50)) modulo: string;
  @IsIn(TIPOS) tipo: string;
  @IsIn(PRIORIDADES) prioridad: string;
  @IsOptional() @IsIn(ESTADOS) estado?: string;
  @trim() @IsString() @IsNotEmpty(req('Resultado esperado')) @MaxLength(255, max('Resultado esperado', 255)) resultado_esperado: string;
  @IsArray() @ArrayMinSize(1, { message: 'Agrega al menos un paso' }) @ArrayMaxSize(50, { message: 'Máximo 50 pasos' })
  @ValidateNested({ each: true }) @Type(() => PasoDto) pasos: PasoDto[];
}

class UpdateCasoDto {
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Título')) @MaxLength(100, max('Título', 100)) titulo?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Objetivo')) @MaxLength(255, max('Objetivo', 255)) objetivo?: string;
  @trim() @IsOptional() @IsString() @MaxLength(255, max('Precondiciones', 255)) precondiciones?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Módulo')) @MaxLength(50, max('Módulo', 50)) modulo?: string;
  @IsOptional() @IsIn(TIPOS) tipo?: string;
  @IsOptional() @IsIn(PRIORIDADES) prioridad?: string;
  @IsOptional() @IsIn(ESTADOS) estado?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Resultado esperado')) @MaxLength(255, max('Resultado esperado', 255)) resultado_esperado?: string;
  @IsOptional() @IsArray() @ArrayMinSize(1, { message: 'Agrega al menos un paso' }) @ArrayMaxSize(50, { message: 'Máximo 50 pasos' })
  @ValidateNested({ each: true }) @Type(() => PasoDto) pasos?: PasoDto[];
}

class EjecutarDto {
  @IsIn(RESULTADOS) resultado: string;
  @trim() @IsOptional() @IsString() @MaxLength(500, max('Resultado actual', 500)) resultado_actual?: string;
  @trim() @IsOptional() @IsString() @MaxLength(50, max('Entorno', 50)) entorno?: string;
  @trim() @IsOptional() @IsString() @MaxLength(50, max('Versión', 50)) version?: string;
}

class VincularDto {
  @IsUUID('all') incidencia_id: string;
}

const SELECT_CASO = '*, cliente:clientes(id,nombre), creador:perfiles!casos_prueba_creado_por_fkey(id,nombre)';
const codigoCaso = (r: any) => 'CP' + String(r.numero_cliente ?? 0).padStart(3, '0') + ' - ' + (r.cliente?.nombre ?? '');
const codigoInc = (r: any) => 'INC' + String(r.numero_cliente ?? 0).padStart(3, '0') + ' - ' + (r.cliente?.nombre ?? '');

@Injectable()
class CasosService {
  constructor(private readonly sb: SupabaseService) {}
  private get db() { return this.sb.client; }
  private fail<T>(r: { data: T; error: any }): T {
    if (r.error) throw new BadRequestException(r.error.message);
    return r.data;
  }
  private esDuenio(u: AuthUser, c: { creado_por: string | null }) {
    return u.rol === 'admin' || (u.rol === 'editor' && c.creado_por === u.id);
  }

  async listar(f: Record<string, string>) {
    let q = this.db.from('casos_prueba').select(SELECT_CASO).order('created_at', { ascending: false });
    for (const k of ['cliente_id', 'tipo', 'prioridad', 'estado', 'modulo']) if (f[k]) q = q.eq(k, f[k]);
    let rows = (this.fail(await q) as any[]).map((r) => ({ ...r, codigo: codigoCaso(r) }));
    if (f.q) {
      const t = f.q.toLowerCase().trim();
      rows = rows.filter((r) => [r.codigo, r.titulo, r.objetivo, r.modulo].some((x: string) => (x || '').toLowerCase().includes(t)));
    }
    const ids = rows.map((r) => r.id);
    const ult: Record<string, any> = {}, n: Record<string, number> = {}, np: Record<string, number> = {};
    if (ids.length) {
      const [ej, pa] = await Promise.all([
        this.db.from('ejecuciones').select('caso_id,resultado,created_at').in('caso_id', ids).order('created_at', { ascending: false }),
        this.db.from('caso_pasos').select('caso_id').in('caso_id', ids),
      ]);
      for (const e of (ej.data || []) as any[]) { if (!ult[e.caso_id]) ult[e.caso_id] = e; n[e.caso_id] = (n[e.caso_id] || 0) + 1; }
      for (const p of (pa.data || []) as any[]) np[p.caso_id] = (np[p.caso_id] || 0) + 1;
    }
    let out = rows.map((r) => ({
      ...r, ultimo: ult[r.id]?.resultado ?? null, ultima_fecha: ult[r.id]?.created_at ?? null,
      n_ejecuciones: n[r.id] || 0, n_pasos: np[r.id] || 0,
    }));
    if (f.resultado) out = out.filter((r) => (f.resultado === 'sin_ejecutar' ? !r.ultimo : r.ultimo === f.resultado));
    return out;
  }

  async obtener(id: string, user?: AuthUser) {
    const { data, error } = await this.db.from('casos_prueba').select(SELECT_CASO).eq('id', id).maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException('Caso de prueba no encontrado');
    const [pa, ej] = await Promise.all([
      this.db.from('caso_pasos').select('orden,accion,esperado').eq('caso_id', id).order('orden'),
      this.db.from('ejecuciones')
        .select('*, ejecutor:perfiles!ejecuciones_ejecutado_por_fkey(id,nombre), incidencia:incidencias(id,numero_cliente,cliente:clientes(nombre))')
        .eq('caso_id', id).order('created_at', { ascending: false }),
    ]);
    const ejecuciones = ((ej.data || []) as any[]).map((e) => ({
      ...e, incidencia: e.incidencia ? { id: e.incidencia.id, codigo: codigoInc(e.incidencia) } : null,
    }));
    const duenio = !!user && this.esDuenio(user, data);
    const editor = !!user && (user.rol === 'admin' || user.rol === 'editor');
    return {
      ...data, codigo: codigoCaso(data), pasos: pa.data || [], ejecuciones,
      ultimo: ejecuciones[0]?.resultado ?? null,
      permisos: { editar: duenio, eliminar: duenio, ejecutar: editor && data.estado !== 'obsoleto' },
    };
  }

  private async guardarPasos(casoId: string, pasos: PasoDto[]) {
    this.fail(await this.db.from('caso_pasos').delete().eq('caso_id', casoId));
    this.fail(await this.db.from('caso_pasos').insert(
      pasos.map((p, i) => ({ caso_id: casoId, orden: i + 1, accion: p.accion, esperado: p.esperado || null })),
    ));
  }

  async crear(dto: CreateCasoDto, user: AuthUser) {
    const { pasos, ...datos } = dto;
    const { data: cli } = await this.db.from('clientes').select('id,activo').eq('id', dto.cliente_id).maybeSingle();
    if (!cli || !cli.activo) throw new BadRequestException('El cliente seleccionado no existe o está inactivo');
    const row = this.fail(await this.db.from('casos_prueba')
      .insert({ ...datos, precondiciones: datos.precondiciones || null, creado_por: user.id }).select('id').single()) as any;
    await this.guardarPasos(row.id, pasos);
    return this.obtener(row.id, user);
  }

  async actualizar(id: string, dto: UpdateCasoDto, user: AuthUser) {
    const { data: antes } = await this.db.from('casos_prueba').select('id,creado_por').eq('id', id).maybeSingle();
    if (!antes) throw new NotFoundException('Caso de prueba no encontrado');
    if (!this.esDuenio(user, antes)) throw new ForbiddenException('Solo puedes editar los casos que tú creaste');
    const { pasos, ...resto } = dto;
    const cambios: Record<string, any> = Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined));
    if ('precondiciones' in cambios) cambios.precondiciones = cambios.precondiciones || null;
    if (Object.keys(cambios).length) this.fail(await this.db.from('casos_prueba').update(cambios).eq('id', id));
    if (pasos) await this.guardarPasos(id, pasos);
    return this.obtener(id, user);
  }

  async eliminar(id: string, user: AuthUser) {
    const { data } = await this.db.from('casos_prueba').select('id,creado_por').eq('id', id).maybeSingle();
    if (!data) throw new NotFoundException('Caso de prueba no encontrado');
    if (!this.esDuenio(user, data)) throw new ForbiddenException('Solo puedes eliminar los casos que tú creaste');
    this.fail(await this.db.from('casos_prueba').delete().eq('id', id));
    return { ok: true };
  }

  async ejecutar(id: string, dto: EjecutarDto, user: AuthUser) {
    const { data: caso } = await this.db.from('casos_prueba').select('id,estado').eq('id', id).maybeSingle();
    if (!caso) throw new NotFoundException('Caso de prueba no encontrado');
    if (caso.estado === 'obsoleto') throw new BadRequestException('Un caso obsoleto no se puede ejecutar');
    if (dto.resultado === 'fallido' && !dto.resultado_actual) throw new BadRequestException('Indica el resultado actual cuando el caso falla');
    const row = this.fail(await this.db.from('ejecuciones').insert({
      caso_id: id, resultado: dto.resultado, resultado_actual: dto.resultado_actual || null,
      entorno: dto.entorno || null, version: dto.version || null, ejecutado_por: user.id,
    }).select('id').single()) as any;
    return { ejecucion_id: row.id, caso: await this.obtener(id, user) };
  }

  async vincular(ejecId: string, dto: VincularDto) {
    const { data: inc } = await this.db.from('incidencias').select('id').eq('id', dto.incidencia_id).maybeSingle();
    if (!inc) throw new NotFoundException('Incidencia no encontrada');
    const { data, error } = await this.db.from('ejecuciones').update({ incidencia_id: dto.incidencia_id }).eq('id', ejecId).select('id').maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException('Ejecución no encontrada');
    return { ok: true };
  }
}

@Controller()
class CasosController {
  constructor(private readonly svc: CasosService) {}
  @Get('casos') listar(@Query() q: Record<string, string>) { return this.svc.listar(q); }
  @Get('casos/:id') obtener(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) { return this.svc.obtener(id, u); }
  @MinRol('editor') @Post('casos') crear(@Body() dto: CreateCasoDto, @CurrentUser() u: AuthUser) { return this.svc.crear(dto, u); }
  @MinRol('editor') @Patch('casos/:id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCasoDto, @CurrentUser() u: AuthUser) { return this.svc.actualizar(id, dto, u); }
  @MinRol('editor') @Delete('casos/:id') eliminar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) { return this.svc.eliminar(id, u); }
  @MinRol('editor') @Post('casos/:id/ejecuciones')
  ejecutar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EjecutarDto, @CurrentUser() u: AuthUser) { return this.svc.ejecutar(id, dto, u); }
  @MinRol('editor') @Patch('ejecuciones/:id/incidencia')
  vincular(@Param('id', ParseUUIDPipe) id: string, @Body() dto: VincularDto) { return this.svc.vincular(id, dto); }
}

@Module({ controllers: [CasosController], providers: [CasosService] })
export class CasosModule {}

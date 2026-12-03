import {
  BadRequestException, Body, Controller, Get, Module, NotFoundException, Param, ParseUUIDPipe, Post, Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { AuthUser, CurrentUser, MinRol } from '../auth/decorators';
import { normalizar, SELECT_INCIDENCIA } from '../incidencias/constants';
import { SupabaseService } from '../supabase/supabase.service';
import { construirBloques, DatosInforme, TIPOS_INFORME } from './bloques';
import { renderDocx } from './render-docx';
import { renderPdf } from './render-pdf';

class GenerarDto {
  @IsIn(Object.keys(TIPOS_INFORME)) tipo: string;
  @IsIn(['docx', 'pdf']) formato: 'docx' | 'pdf';
  @IsString() @MaxLength(200) titulo: string;
  @IsOptional() @IsUUID() cliente_id?: string;
  @IsOptional() @IsString() @MaxLength(200) destinatario?: string;
  @IsOptional() @IsString() @MaxLength(4000) notas?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(200) @IsUUID('all', { each: true }) incidencia_ids?: string[];
  @IsOptional() @IsString() desde?: string;
  @IsOptional() @IsString() hasta?: string;
  @IsOptional() @IsBoolean() solo_abiertas?: boolean;
  @IsOptional() @IsBoolean() incluir_evidencias?: boolean;
}

const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'informe';

@Controller('informes')
class InformesController {
  constructor(private readonly sb: SupabaseService) {}
  private get db() { return this.sb.client; }

  @Get('tipos')
  tipos() {
    return Object.entries(TIPOS_INFORME).map(([id, v]) => ({ id, ...v }));
  }

  @Get()
  async historial() {
    const { data, error } = await this.db.from('informes')
      .select('*, cliente:clientes(nombre), autor:perfiles(nombre)').order('created_at', { ascending: false }).limit(100);
    if (error) throw new BadRequestException(error.message);
    return data;
  }

  private async armar(p: GenerarDto, generadoPor: string): Promise<DatosInforme> {
    let q = this.db.from('incidencias').select(SELECT_INCIDENCIA).order('created_at', { ascending: true });
    if (p.incidencia_ids?.length) q = q.in('id', p.incidencia_ids);
    else {
      if (p.cliente_id) q = q.eq('cliente_id', p.cliente_id);
      if (p.desde) q = q.gte('created_at', p.desde);
      if (p.hasta) q = q.lte('created_at', p.hasta + 'T23:59:59');
      if (p.solo_abiertas) q = q.not('estado', 'in', '(resuelto,cerrado,rechazado)');
    }
    const { data, error } = await q;
    if (error) throw new BadRequestException(error.message);
    const incidencias = ((data || []) as any[]).map(normalizar);
    if (!incidencias.length) throw new BadRequestException('La selección no contiene incidencias.');
    if (incidencias.length > 200) throw new BadRequestException('Máximo 200 incidencias por informe.');

    const { data: ev } = await this.db.from('evidencias').select('*').in('incidencia_id', incidencias.map((i) => i.id)).order('created_at');
    const porInc = new Map<string, any[]>();
    let descargadas = 0;
    for (const e of ev || []) {
      const lista = porInc.get(e.incidencia_id) || [];
      const item: any = { nombre: e.nombre, mime: e.mime };
      const esImagen = /^image\/(png|jpe?g)$/.test(e.mime || '');
      if (p.tipo === 'detalle' && p.incluir_evidencias !== false && esImagen && descargadas < 60 && lista.length < 8) {
        const { data: blob } = await this.db.storage.from(this.sb.bucket).download(e.storage_path);
        if (blob) { item.data = Buffer.from(await blob.arrayBuffer()); descargadas++; }
      }
      lista.push(item);
      porInc.set(e.incidencia_id, lista);
    }
    incidencias.forEach((i) => (i.evidencias = porInc.get(i.id) || []));

    let cliente = p.cliente_id ? (await this.db.from('clientes').select('nombre').eq('id', p.cliente_id).maybeSingle()).data?.nombre : undefined;
    if (!cliente) {
      const nombres = [...new Set(incidencias.map((i) => i.cliente?.nombre).filter(Boolean))];
      cliente = nombres.length ? nombres.join(', ') : undefined;
    }
    const f = (s?: string) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('es-CL') : '');
    const periodo = p.desde || p.hasta ? `${f(p.desde) || '…'} al ${f(p.hasta) || '…'}` : undefined;
    return { tipo: p.tipo, titulo: p.titulo, cliente, destinatario: p.destinatario, notas: p.notas, periodo, generadoPor, incidencias };
  }

  private async enviar(res: Response, p: GenerarDto, generadoPor: string) {
    const datos = await this.armar(p, generadoPor);
    const bloques = construirBloques(datos);
    const pie = `${datos.titulo} · ${datos.cliente || 'Panel de Incidencias QA'}`;
    const buf = p.formato === 'pdf' ? await renderPdf(bloques, pie) : await renderDocx(bloques, pie);
    const nombre = `${slug(p.titulo)}_${new Date().toISOString().slice(0, 10)}.${p.formato}`;
    res.set({
      'Content-Type': MIME[p.formato],
      'Content-Disposition': `attachment; filename="${nombre}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    res.send(buf);
  }

  @MinRol('editor') @Post('generar')
  async generar(@Body() p: GenerarDto, @CurrentUser() u: AuthUser, @Res() res: Response) {
    await this.db.from('informes').insert({
      tipo: p.tipo, formato: p.formato, titulo: p.titulo, cliente_id: p.cliente_id || null, creado_por: u.id, params: p,
    });
    await this.enviar(res, p, u.nombre);
  }

  /** Vuelve a generar un informe del historial con la informacion actual. */
  @Post(':id/descargar')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser, @Res() res: Response) {
    const { data } = await this.db.from('informes').select('*').eq('id', id).maybeSingle();
    if (!data) throw new NotFoundException('Informe no encontrado');
    await this.enviar(res, { ...data.params, tipo: data.tipo, formato: data.formato, titulo: data.titulo }, u.nombre);
  }
}

@Module({ controllers: [InformesController] })
export class InformesModule {}

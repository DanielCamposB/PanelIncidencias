import { BadRequestException, Controller, Get, Module, Query } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CERRADOS, ESTADOS } from '../incidencias/constants';

const DIA = 864e5;

function inicioSemana(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lunes
  return x;
}

@Controller('dashboard')
class DashboardController {
  constructor(private readonly sb: SupabaseService) {}

  @Get('kpis')
  async kpis(@Query('cliente_id') clienteId?: string) {
    let q = this.sb.client.from('incidencias').select(
      'estado,severidad,prioridad,tipo,created_at,resuelta_at,modulo,departamento,' +
      'cliente:clientes(nombre),asig:incidencia_asignados(perfil:perfiles(nombre))',
    );
    if (clienteId) q = q.eq('cliente_id', clienteId);
    const { data, error } = await q;
    if (error) throw new BadRequestException(error.message);
    const rows = ((data || []) as any[]).map((r) => ({ ...r, asignados: (r.asig || []).map((x: any) => x.perfil?.nombre).filter(Boolean) as string[] }));

    const ahora = Date.now();
    const abiertas = rows.filter((r) => !CERRADOS.includes(r.estado));
    const agrupar = (lista: any[], fn: (r: any) => string) =>
      lista.reduce((m: Record<string, number>, r) => ((m[fn(r)] = (m[fn(r)] || 0) + 1), m), {});
    const resueltas = rows.filter((r) => r.resuelta_at);
    const mttr = resueltas.length
      ? resueltas.reduce((s, r) => s + (+new Date(r.resuelta_at) - +new Date(r.created_at)), 0) / resueltas.length / 36e5
      : 0;
    const edad = (r: any) => (ahora - +new Date(r.created_at)) / DIA;
    const tramos = { '0-2 días': 0, '3-7 días': 0, '8-14 días': 0, '15-30 días': 0, 'Más de 30': 0 } as Record<string, number>;
    for (const r of abiertas) {
      const e = edad(r);
      tramos[e <= 2 ? '0-2 días' : e <= 7 ? '3-7 días' : e <= 14 ? '8-14 días' : e <= 30 ? '15-30 días' : 'Más de 30']++;
    }

    // Ultimas 8 semanas (lunes a domingo)
    const semanas: { semana: string; creadas: number; resueltas: number }[] = [];
    const lunes = inicioSemana(new Date());
    for (let i = 7; i >= 0; i--) {
      const ini = new Date(lunes); ini.setDate(ini.getDate() - 7 * i);
      const fin = new Date(ini); fin.setDate(fin.getDate() + 7);
      const en = (f: string | null) => !!f && +new Date(f) >= +ini && +new Date(f) < +fin;
      semanas.push({
        semana: ini.toLocaleDateString('es', { day: '2-digit', month: 'short' }),
        creadas: rows.filter((r) => en(r.created_at)).length,
        resueltas: rows.filter((r) => en(r.resuelta_at)).length,
      });
    }

    const hace7 = ahora - 7 * DIA;
    const hace14 = ahora - 14 * DIA;
    const cuenta = (f: (r: any) => boolean) => rows.filter(f).length;
    const enc7 = cuenta((r) => +new Date(r.created_at) >= hace7);
    const encPrev = cuenta((r) => +new Date(r.created_at) >= hace14 && +new Date(r.created_at) < hace7);
    const res7 = cuenta((r) => r.resuelta_at && +new Date(r.resuelta_at) >= hace7);
    const resPrev = cuenta((r) => r.resuelta_at && +new Date(r.resuelta_at) >= hace14 && +new Date(r.resuelta_at) < hace7);

    return {
      total: rows.length,
      abiertas: abiertas.length,
      resueltas_total: resueltas.length,
      encontradas_7d: enc7, encontradas_7d_prev: encPrev,
      resueltas_7d: res7, resueltas_7d_prev: resPrev,
      criticas_abiertas: abiertas.filter((r) => r.severidad === 'critica').length,
      sin_asignar: abiertas.filter((r) => !r.asignados.length).length,
      reabiertas: cuenta((r) => r.estado === 'reabierto'),
      tasa_resolucion: rows.length ? Math.round((cuenta((r) => ['resuelto', 'cerrado'].includes(r.estado)) / rows.length) * 100) : 0,
      mttr_horas: Math.round(mttr * 10) / 10,
      antiguedad_promedio_dias: abiertas.length ? Math.round((abiertas.reduce((s, r) => s + edad(r), 0) / abiertas.length) * 10) / 10 : 0,
      por_estado: Object.fromEntries(ESTADOS.map((e) => [e, cuenta((r) => r.estado === e)])),
      por_severidad: agrupar(rows, (r) => r.severidad),
      por_prioridad: agrupar(rows, (r) => r.prioridad),
      por_tipo: agrupar(rows, (r) => r.tipo),
      por_modulo: agrupar(rows, (r) => r.modulo || 'Sin módulo'),
      por_departamento: agrupar(rows, (r) => r.departamento || 'Sin departamento'),
      por_cliente: agrupar(rows, (r) => r.cliente?.nombre || 'Sin cliente'),
      carga_asignados: abiertas.reduce((m: Record<string, number>, r) => {
        for (const n of r.asignados.length ? r.asignados : ['Sin asignar']) m[n] = (m[n] || 0) + 1;
        return m;
      }, {}),
      antiguedad_abiertas: tramos,
      semanas,
    };
  }
}

@Module({ controllers: [DashboardController] })
export class DashboardModule {}

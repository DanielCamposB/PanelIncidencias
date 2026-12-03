import { useEffect, useState } from 'react';
import { api, Kpis } from '../api';
import { BarList, COLOR_ESTADO, COLOR_SEV, Donut, Tendencia } from '../charts';
import { Ctx, Delta, Kpi } from '../ui';
import { Icon } from '../comp';

export default function Dashboard({ cat, version }: Ctx) {
  const [cliente, setCliente] = useState('');
  const [k, setK] = useState<Kpis | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { api.kpis(cliente || undefined).then((r) => { setK(r); setError(''); }).catch((e) => setError(e.message)); }, [cliente, version]);

  return (
    <>
      <div className="page-h">
        <div>
          <div className="titulo-filtro">
            <h1>KPI y dashboard</h1>
            <label className={`sel-destacado ${cliente ? 'on' : ''}`}>
              <Icon n="building" />
              <select value={cliente} onChange={(e) => setCliente(e.target.value)} aria-label="Cliente">
                <option value="">Todos los clientes</option>
                {cat.clientes.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </label>
          </div>
          <p className="muted">Indicadores de calidad y avance de resolución{cliente ? ` de ${cat.clientes.find((x) => x.id === cliente)?.nombre}` : ' de todos los clientes'}.</p>
        </div>
      </div>
      {error && <div className="error bar">⚠ {error}</div>}
      {!k ? <p className="muted">Cargando…</p> : (
        <>
          <div className="kpis">
            <Kpi n={k.total} l="Incidencias totales" sub={`${k.resueltas_total} resueltas en total`} />
            <Kpi n={k.abiertas} l="Abiertas hoy" sub={`${k.sin_asignar} sin asignar`} />
            <Kpi n={k.encontradas_7d} l="Encontradas (últimos 7 días)" tone="warn" sub={<Delta a={k.encontradas_7d} b={k.encontradas_7d_prev} />} />
            <Kpi n={k.resueltas_7d} l="Resueltas (últimos 7 días)" tone="ok" sub={<Delta a={k.resueltas_7d} b={k.resueltas_7d_prev} />} />
          </div>
          <div className="kpis">
            <Kpi n={k.criticas_abiertas} l="Críticas abiertas" tone="danger" />
            <Kpi n={`${k.tasa_resolucion}%`} l="Tasa de resolución" tone="ok" />
            <Kpi n={k.mttr_horas > 48 ? `${Math.round((k.mttr_horas / 24) * 10) / 10} d` : `${k.mttr_horas} h`} l="Tiempo medio de resolución" sub={k.mttr_horas > 48 ? `≈ ${Math.round(k.mttr_horas)} horas` : `≈ ${Math.round((k.mttr_horas / 24) * 10) / 10} días`} />
            <Kpi n={k.reabiertas} l="Reabiertas" tone="danger" sub={`Antigüedad media abiertas: ${k.antiguedad_promedio_dias} d`} />
          </div>

          <div className="grid-2">
            <section className="panel"><h4>Encontradas vs resueltas por semana</h4><Tendencia semanas={k.semanas} /></section>
            <section className="panel"><h4>Estado actual</h4><Donut data={k.por_estado} color={(x) => COLOR_ESTADO[x]} /></section>
          </div>
          <div className="grid-3">
            <section className="panel"><h4>Por severidad</h4><BarList data={k.por_severidad} color={(x) => COLOR_SEV[x]} /></section>
            <section className="panel"><h4>Por tipo</h4><Donut data={k.por_tipo} /></section>
            <section className="panel"><h4>Antigüedad de abiertas</h4><BarList data={k.antiguedad_abiertas} tr={false} color={(_, i) => ['#22a06b', '#84cc16', '#f5a623', '#ea580c', '#dc2626'][i]} /></section>
          </div>
          <div className="grid-3">
            <section className="panel"><h4>Módulos con más incidencias</h4><BarList data={k.por_modulo} tr={false} /></section>
            <section className="panel"><h4>Por departamento</h4><BarList data={k.por_departamento} tr={false} /></section>
            <section className="panel"><h4>Carga abierta por responsable</h4><BarList data={k.carga_asignados} tr={false} /></section>
          </div>
          {Object.keys(k.por_cliente).length > 1 && (
            <section className="panel"><h4>Por cliente</h4><BarList data={k.por_cliente} tr={false} /></section>
          )}
        </>
      )}
    </>
  );
}

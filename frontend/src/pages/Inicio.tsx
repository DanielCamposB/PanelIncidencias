import { useEffect, useMemo, useState } from 'react';
import { api, et, Incidencia } from '../api';
import { BarList, COLOR_SEV } from '../charts';
import { Ctx, Kpi, Sel, TablaIncidencias } from '../ui';

type Quick = '' | 'urgentes' | 'criticas' | 'sin_asignar' | 'antiguas' | 'reabiertas';
const QUICK: Record<Exclude<Quick, ''>, (i: Incidencia) => boolean> = {
  urgentes: (i) => ['urgente', 'alta'].includes(i.prioridad),
  criticas: (i) => i.severidad === 'critica',
  sin_asignar: (i) => !i.asignados.length,
  antiguas: (i) => (i.dias_abierta ?? 0) > 7,
  reabiertas: (i) => i.estado === 'reabierto',
};

export default function Inicio({ cat, abrir, version }: Ctx) {
  const [f, setF] = useState({ cliente_id: '', prioridad: '', severidad: '', orden: 'prioridad', vista: 'abiertas' });
  const [quick, setQuick] = useState<Quick>('');
  const [items, setItems] = useState<Incidencia[]>([]);
  const [error, setError] = useState('');
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    api.listar({
      cliente_id: f.cliente_id, prioridad: f.prioridad, severidad: f.severidad, orden: f.orden,
      abiertas: f.vista === 'abiertas' ? '1' : '',
    }).then((r) => { setItems(r); setError(''); }).catch((e) => setError(e.message));
  }, [f, version]);

  const abiertas = useMemo(() => items.filter((i) => i.dias_abierta != null), [items]);
  const visibles = quick ? items.filter(QUICK[quick]) : items;
  const cuenta = (k: Exclude<Quick, ''>) => abiertas.filter(QUICK[k]).length;
  const alternar = (k: Quick) => setQuick((q) => (q === k ? '' : k));

  const porCliente = useMemo(() => {
    const m: Record<string, number> = {};
    abiertas.forEach((i) => { const k = i.cliente?.nombre || 'Sin cliente'; m[k] = (m[k] || 0) + 1; });
    return m;
  }, [abiertas]);
  const porSev = useMemo(() => {
    const m: Record<string, number> = {};
    abiertas.forEach((i) => { m[i.severidad] = (m[i.severidad] || 0) + 1; });
    return m;
  }, [abiertas]);
  const tramos = useMemo(() => {
    const m: Record<string, number> = { '0-2 días': 0, '3-7 días': 0, '8-14 días': 0, '15-30 días': 0, 'Más de 30': 0 };
    abiertas.forEach((i) => {
      const d = i.dias_abierta ?? 0;
      m[d <= 2 ? '0-2 días' : d <= 7 ? '3-7 días' : d <= 14 ? '8-14 días' : d <= 30 ? '15-30 días' : 'Más de 30']++;
    });
    return m;
  }, [abiertas]);

  return (
    <>
      <div className="page-h">
        <div><h1>Centro de decisiones</h1><p className="muted">Qué requiere atención ahora: filtra por cliente, prioridad y antigüedad.</p></div>
      </div>

      <div className="filtros">
        <Sel v={f.cliente_id} on={(v) => set('cliente_id', v)} ph="Todos los clientes" opts={cat.clientes.map((x) => [x.id, x.nombre])} />
        <Sel v={f.prioridad} on={(v) => set('prioridad', v)} ph="Toda prioridad" opts={cat.enums.prioridades.map((x) => [x, et(x)])} />
        <Sel v={f.severidad} on={(v) => set('severidad', v)} ph="Toda severidad" opts={cat.enums.severidades.map((x) => [x, et(x)])} />
        <select value={f.orden} onChange={(e) => set('orden', e.target.value)} aria-label="Orden">
          <option value="prioridad">Orden: mayor prioridad</option>
          <option value="severidad">Orden: mayor severidad</option>
          <option value="reciente">Orden: más recientes</option>
          <option value="antigua">Orden: más antiguas</option>
        </select>
        <select value={f.vista} onChange={(e) => set('vista', e.target.value)} aria-label="Estado">
          <option value="abiertas">Solo abiertas</option>
          <option value="todas">Todas (incluye resueltas)</option>
        </select>
        {(f.cliente_id || f.prioridad || f.severidad || quick) && (
          <button className="link" onClick={() => { setF((p) => ({ ...p, cliente_id: '', prioridad: '', severidad: '' })); setQuick(''); }}>Limpiar</button>
        )}
      </div>

      {error && <div className="error bar">⚠ {error}</div>}

      <div className="kpis six">
        <Kpi n={abiertas.length} l="Abiertas" on={() => setQuick('')} activo={!quick} />
        <Kpi n={cuenta('urgentes')} l="Urgentes / alta prioridad" tone="warn" on={() => alternar('urgentes')} activo={quick === 'urgentes'} />
        <Kpi n={cuenta('criticas')} l="Críticas" tone="danger" on={() => alternar('criticas')} activo={quick === 'criticas'} />
        <Kpi n={cuenta('sin_asignar')} l="Sin asignar" on={() => alternar('sin_asignar')} activo={quick === 'sin_asignar'} />
        <Kpi n={cuenta('antiguas')} l="Abiertas hace +7 días" tone="warn" on={() => alternar('antiguas')} activo={quick === 'antiguas'} />
        <Kpi n={cuenta('reabiertas')} l="Reabiertas" tone="danger" on={() => alternar('reabiertas')} activo={quick === 'reabiertas'} />
      </div>

      <div className="grid-3">
        <section className="panel"><h4>Abiertas por cliente</h4><BarList data={porCliente} tr={false} /></section>
        <section className="panel"><h4>Abiertas por severidad</h4><BarList data={porSev} color={(k) => COLOR_SEV[k]} /></section>
        <section className="panel"><h4>Antigüedad de las abiertas</h4><BarList data={tramos} tr={false} color={(_, i) => ['#22a06b', '#84cc16', '#f5a623', '#ea580c', '#dc2626'][i]} /></section>
      </div>

      <h3 className="sec">{quick ? 'Filtro rápido activo' : 'Incidencias que requieren decisión'} <span className="muted">· {visibles.length}</span></h3>
      <TablaIncidencias items={visibles.slice(0, 40)} onOpen={abrir} vacio="Nada por atender con estos filtros 🎉" />
      {visibles.length > 40 && <p className="muted">Mostrando 40 de {visibles.length}. Revisa el módulo «Incidencias» para la lista completa.</p>}
    </>
  );
}

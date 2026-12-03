import { Catalogos, et, Incidencia, Perfil } from './api';

export interface Ctx {
  cat: Catalogos;
  perfil: Perfil;
  puedeEditar: boolean;
  abrir: (id: string) => void;
  version: number;
  nueva: () => void;
}

export function Sel({ v, on, ph, opts }: { v?: string; on: (v: string) => void; ph: string; opts: string[][] }) {
  return (
    <select value={v || ''} onChange={(e) => on(e.target.value)} aria-label={ph}>
      <option value="">{ph}</option>
      {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}

export const Kpi = ({ n, l, tone, sub, on, activo }: {
  n: number | string; l: string; tone?: 'danger' | 'ok' | 'warn'; sub?: React.ReactNode; on?: () => void; activo?: boolean;
}) => (
  <button type="button" className={`kpi ${tone || ''} ${activo ? 'activo' : ''}`} onClick={on} disabled={!on}>
    <b>{n}</b><span>{l}</span>{sub && <small>{sub}</small>}
  </button>
);

export const Delta = ({ a, b }: { a: number; b: number }) => {
  const d = a - b;
  return <>{d === 0 ? 'igual que la semana previa' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} vs semana previa`}</>;
};

export function Tarjeta({ i, onOpen, draggable }: { i: Incidencia; onOpen: () => void; draggable?: boolean }) {
  return (
    <article className={`card sev-b-${i.severidad}`} draggable={draggable} onClick={onOpen}
      onDragStart={(e) => e.dataTransfer.setData('id', i.id)}>
      <div className="card-top">
        <span className="codigo">{i.codigo}</span>
        <span className={`chip tipo-${i.tipo} on sm`}>{et(i.tipo)}</span>
      </div>
      <h3>{i.titulo}</h3>
      <div className="meta">
        <span className={`sev sev-${i.severidad}`}>{et(i.severidad)}</span>
        <span className="prio">P: {et(i.prioridad)}</span>
        {i.cliente && <span className="tag">{i.cliente.nombre}</span>}
        {i.modulo && <span className="tag">{i.modulo}</span>}
      </div>
      <div className="card-f">
        <span>📷 {i.n_evidencias || 0} · 💬 {i.n_comentarios || 0}{i.dias_abierta != null ? ` · ${i.dias_abierta} d` : ''}</span>
        <span className="asig">{i.asignados.length ? <><i className="avatar xs">{i.asignados[0].nombre[0]}</i> {i.asignados[0].nombre}{i.asignados.length > 1 ? ` +${i.asignados.length - 1}` : ''}</> : 'Sin asignar'}</span>
      </div>
    </article>
  );
}

export function TablaIncidencias({ items, onOpen, vacio = 'Sin incidencias' }: { items: Incidencia[]; onOpen: (id: string) => void; vacio?: string }) {
  return (
    <div className="tabla-wrap">
      <table className="tabla">
        <thead>
          <tr><th>Código</th><th>Título</th><th>Cliente</th><th>Tipo</th><th>Estado</th><th>Sev.</th><th>Prior.</th><th>Módulo</th><th>Asignado</th><th>Días</th><th>Creada</th></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} onClick={() => onOpen(i.id)}>
              <td className="codigo">{i.codigo}</td>
              <td className="tit">{i.titulo}</td>
              <td>{i.cliente?.nombre || '—'}</td>
              <td><span className={`chip tipo-${i.tipo} on sm`}>{et(i.tipo)}</span></td>
              <td><span className={`estado e-${i.estado}`}>{et(i.estado)}</span></td>
              <td><span className={`sev sev-${i.severidad}`}>{et(i.severidad)}</span></td>
              <td>{et(i.prioridad)}</td>
              <td>{i.modulo || '—'}</td>
              <td>{i.asignados.map((a) => a.nombre).join(', ') || '—'}</td>
              <td>{i.dias_abierta ?? '—'}</td>
              <td>{new Date(i.created_at).toLocaleDateString('es')}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={11} className="muted center">{vacio}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

import { et } from './api';

export const COLORES = ['#0c66e4', '#22a06b', '#f5a623', '#e2483d', '#8f5cd6', '#1d9bb0', '#6b778c', '#d9a400', '#c9372c'];
export const COLOR_SEV: Record<string, string> = { critica: '#dc2626', alta: '#ea580c', media: '#ca8a04', baja: '#16a34a' };
export const COLOR_ESTADO: Record<string, string> = {
  nuevo: '#6b778c', abierto: '#0c66e4', en_progreso: '#f5a623', en_revision: '#8f5cd6', en_pruebas: '#1d9bb0',
  resuelto: '#22a06b', cerrado: '#3b4a60', reabierto: '#e2483d', rechazado: '#a5adba',
};

export function BarList({ data, color, tr = true }: { data: Record<string, number>; color?: (k: string, i: number) => string; tr?: boolean }) {
  const entries = Object.entries(data).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));
  if (!entries.length) return <p className="muted">Sin datos</p>;
  return (
    <div>
      {entries.map(([k, v], i) => (
        <div className="bar-row" key={k}>
          <span title={k}>{tr ? et(k) : k}</span>
          <div className="bar"><div style={{ width: `${(v / max) * 100}%`, background: color?.(k, i) || COLORES[0] }} /></div>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}

export function Donut({ data, color }: { data: Record<string, number>; color?: (k: string, i: number) => string }) {
  const entries = Object.entries(data).filter(([, v]) => v > 0);
  const total = entries.reduce((s, e) => s + e[1], 0);
  if (!total) return <p className="muted">Sin datos</p>;
  const R = 52, C = 2 * Math.PI * R;
  let acum = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label="Distribución">
        <g transform="rotate(-90 70 70)">
          {entries.map(([k, v], i) => {
            const len = (v / total) * C;
            const el = (
              <circle key={k} cx="70" cy="70" r={R} fill="none" strokeWidth="22"
                stroke={color?.(k, i) || COLORES[i % COLORES.length]} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acum} />
            );
            acum += len;
            return el;
          })}
        </g>
        <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="currentColor">{total}</text>
        <text x="70" y="86" textAnchor="middle" fontSize="10" style={{ fill: 'var(--muted)' }}>total</text>
      </svg>
      <ul className="leyenda">
        {entries.map(([k, v], i) => (
          <li key={k}><i style={{ background: color?.(k, i) || COLORES[i % COLORES.length] }} />{et(k)} <b>{v}</b></li>
        ))}
      </ul>
    </div>
  );
}

export function Tendencia({ semanas }: { semanas: { semana: string; creadas: number; resueltas: number }[] }) {
  const W = 560, H = 210, pl = 30, pb = 28, pt = 10;
  const max = Math.max(3, ...semanas.flatMap((s) => [s.creadas, s.resueltas]));
  const gw = (W - pl) / semanas.length;
  const bw = Math.min(22, gw / 2.6);
  const y = (v: number) => pt + (H - pb - pt) * (1 - v / max);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label="Incidencias encontradas y resueltas por semana">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pl} x2={W} y1={y(max * f)} y2={y(max * f)} style={{ stroke: 'var(--border)' }} />
            <text x={pl - 6} y={y(max * f) + 3} fontSize="9" textAnchor="end" style={{ fill: 'var(--muted)' }}>{Math.round(max * f)}</text>
          </g>
        ))}
        {semanas.map((s, i) => {
          const x = pl + i * gw + gw / 2;
          return (
            <g key={i}>
              <rect x={x - bw - 1} y={y(s.creadas)} width={bw} height={H - pb - y(s.creadas)} fill="#e2483d" rx="2"><title>{`${s.semana}: ${s.creadas} encontradas`}</title></rect>
              <rect x={x + 1} y={y(s.resueltas)} width={bw} height={H - pb - y(s.resueltas)} fill="#22a06b" rx="2"><title>{`${s.semana}: ${s.resueltas} resueltas`}</title></rect>
              <text x={x} y={H - 10} fontSize="9.5" textAnchor="middle" style={{ fill: 'var(--muted)' }}>{s.semana}</text>
            </g>
          );
        })}
      </svg>
      <ul className="leyenda row"><li><i style={{ background: '#e2483d' }} />Encontradas</li><li><i style={{ background: '#22a06b' }} />Resueltas</li></ul>
    </>
  );
}

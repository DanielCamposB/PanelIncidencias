import { useEffect, useMemo, useRef, useState } from 'react';
import { api, Caso, CASO_ESTADOS, CASO_PRIORIDADES, CASO_TIPOS, et, fecha, RESULTADOS } from '../api';
import { Ctx, Kpi, Sel } from '../ui';
import CasoForm from '../CasoForm';
import CasoDetalle from '../CasoDetalle';

export default function Casos(ctx: Ctx) {
  const { cat, perfil, puedeEditar, version } = ctx;
  const [filtros, setFiltros] = useState<Record<string, string>>({});
  const [todos, setTodos] = useState<Caso[]>([]);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const modulosVistos = useRef(new Set<string>());
  const f = (k: string, v: string) => setFiltros((p) => ({ ...p, [k]: v }));
  const refrescar = () => setTick((t) => t + 1);
  const aviso = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3500); };

  // El filtro por resultado se aplica aquí para que los indicadores muestren siempre el total del filtro actual
  const { resultado, ...remotos } = filtros;
  const claveRemota = JSON.stringify(remotos);
  useEffect(() => {
    const t = setTimeout(() => api.casos(JSON.parse(claveRemota)).then((r) => {
      r.forEach((c) => modulosVistos.current.add(c.modulo));
      setTodos(r); setError('');
    }).catch((e) => setError(e.message)), 200);
    return () => clearTimeout(t);
  }, [claveRemota, version, tick]);

  const items = resultado ? todos.filter((c) => (resultado === 'sin_ejecutar' ? !c.ultimo : c.ultimo === resultado)) : todos;
  const k = useMemo(() => {
    const n = (r: string) => todos.filter((c) => c.ultimo === r).length;
    const ejecutados = todos.filter((c) => c.ultimo).length;
    return {
      total: todos.length, pasado: n('pasado'), fallido: n('fallido'), bloqueado: n('bloqueado'), omitido: n('omitido'),
      sin: todos.length - ejecutados,
      cobertura: todos.length ? Math.round((ejecutados / todos.length) * 100) : 0,
      exito: ejecutados ? Math.round((n('pasado') / ejecutados) * 100) : 0,
    };
  }, [todos]);
  const porResultado = (r: string) => () => f('resultado', resultado === r ? '' : r);
  const modulos = [...modulosVistos.current].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <div className="page-h">
        <div><h1>Casos de prueba</h1><p className="muted">Diseña los casos, registra cada ejecución y enlaza las fallas con incidencias.</p></div>
        <div className="page-h-r">
          {puedeEditar && <button className="btn cta" onClick={() => setNuevo(true)}>＋ Nuevo caso de prueba</button>}
        </div>
      </div>

      <div className="kpis six">
        <Kpi n={k.total} l="Casos" sub={`${k.cobertura}% ejecutados`} on={() => f('resultado', '')} activo={!resultado} />
        <Kpi n={k.pasado} l="Pasaron" tone="ok" sub={`${k.exito}% de éxito`} on={porResultado('pasado')} activo={resultado === 'pasado'} />
        <Kpi n={k.fallido} l="Fallaron" tone="danger" on={porResultado('fallido')} activo={resultado === 'fallido'} />
        <Kpi n={k.bloqueado} l="Bloqueados" tone="warn" on={porResultado('bloqueado')} activo={resultado === 'bloqueado'} />
        <Kpi n={k.omitido} l="Omitidos" on={porResultado('omitido')} activo={resultado === 'omitido'} />
        <Kpi n={k.sin} l="Sin ejecutar" on={porResultado('sin_ejecutar')} activo={resultado === 'sin_ejecutar'} />
      </div>

      <div className="filtros">
        <input placeholder="Buscar por código, título u objetivo…" value={filtros.q || ''} onChange={(e) => f('q', e.target.value)} />
        <Sel v={filtros.cliente_id} on={(v) => f('cliente_id', v)} ph="Cliente" opts={cat.clientes.map((x) => [x.id, x.nombre])} />
        <Sel v={filtros.modulo} on={(v) => f('modulo', v)} ph="Módulo" opts={modulos.map((x) => [x, x])} />
        <Sel v={filtros.tipo} on={(v) => f('tipo', v)} ph="Tipo" opts={CASO_TIPOS.map((x) => [x, et(x)])} />
        <Sel v={filtros.prioridad} on={(v) => f('prioridad', v)} ph="Prioridad" opts={CASO_PRIORIDADES.map((x) => [x, et(x)])} />
        <Sel v={filtros.estado} on={(v) => f('estado', v)} ph="Estado del caso" opts={CASO_ESTADOS.map((x) => [x, et(x)])} />
        <Sel v={resultado} on={(v) => f('resultado', v)} ph="Último resultado" opts={[...RESULTADOS, 'sin_ejecutar'].map((x) => [x, et(x)])} />
        {Object.values(filtros).some(Boolean) && <button className="link" onClick={() => setFiltros({})}>Limpiar</button>}
      </div>

      {error && <div className="error bar">⚠ {error}</div>}

      <div className="tabla-wrap">
        <table className="tabla">
          <thead>
            <tr><th>Código</th><th>Título</th><th>Cliente</th><th>Módulo</th><th>Tipo</th><th>Prior.</th><th>Estado</th><th>Pasos</th><th>Último resultado</th><th>Ejec.</th></tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} onClick={() => setAbierto(c.id)}>
                <td className="codigo">{c.codigo}</td>
                <td className="tit">{c.titulo}</td>
                <td>{c.cliente?.nombre || '—'}</td>
                <td>{c.modulo}</td>
                <td><span className="tag">{et(c.tipo)}</span></td>
                <td>{et(c.prioridad)}</td>
                <td><span className={`cest cest-${c.estado}`}>{et(c.estado)}</span></td>
                <td>{c.n_pasos ?? 0}</td>
                <td>
                  <Resultado r={c.ultimo} />
                  {c.ultima_fecha && <div className="muted mini">{fecha(c.ultima_fecha)}</div>}
                </td>
                <td>{c.n_ejecuciones ?? 0}</td>
              </tr>
            ))}
            {!items.length && (
              <tr className="sinclick"><td colSpan={10} className="muted center">
                {todos.length || Object.values(filtros).some(Boolean) ? 'Ningún caso coincide con el filtro.' : 'Aún no hay casos de prueba.'}
                {!todos.length && !Object.values(filtros).some(Boolean) && puedeEditar && <> <button className="link" onClick={() => setNuevo(true)}>Crear el primero</button></>}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {nuevo && (
        <CasoForm cat={cat} usuarioNombre={perfil.nombre} onClose={() => setNuevo(false)}
          onSaved={(id) => { setNuevo(false); refrescar(); setAbierto(id); aviso('Caso de prueba creado'); }} />
      )}
      {abierto && <CasoDetalle id={abierto} ctx={ctx} onClose={() => setAbierto(null)} onChanged={refrescar} aviso={aviso} />}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

export const Resultado = ({ r }: { r: string | null }) => (
  <span className={`res res-${r || 'sin_ejecutar'}`}>{et(r || 'sin_ejecutar')}</span>
);

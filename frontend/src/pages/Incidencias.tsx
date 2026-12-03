import { useEffect, useRef, useState } from 'react';
import { api, et, Incidencia } from '../api';
import { Ctx, Sel, Tarjeta, TablaIncidencias } from '../ui';

const COLUMNAS = ['nuevo', 'abierto', 'en_progreso', 'en_revision', 'en_pruebas', 'resuelto', 'reabierto', 'cerrado', 'rechazado'];

export default function Incidencias({ cat, abrir, version, puedeEditar }: Ctx) {
  const [vista, setVista] = useState<'lista' | 'tablero'>('lista');
  const [filtros, setFiltros] = useState<Record<string, string>>({ orden: 'reciente' });
  const [items, setItems] = useState<Incidencia[]>([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [tick, setTick] = useState(0);
  const f = (k: string, v: string) => setFiltros((p) => ({ ...p, [k]: v }));
  const tablero = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; sx: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  // Mover el tablero hacia los costados arrastrando el fondo con el mouse (las tarjetas siguen siendo arrastrables)
  const alPresionar = (e: React.MouseEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.card')) return;
    pan.current = { x: e.clientX, sx: tablero.current!.scrollLeft };
    setArrastrando(true);
  };
  const alMover = (e: React.MouseEvent) => {
    if (pan.current) tablero.current!.scrollLeft = pan.current.sx - (e.clientX - pan.current.x);
  };
  const alSoltar = () => { pan.current = null; setArrastrando(false); };

  useEffect(() => {
    const t = setTimeout(() => api.listar(filtros).then((r) => { setItems(r); setError(''); }).catch((e) => setError(e.message)), 200);
    return () => clearTimeout(t);
  }, [filtros, version, tick]);

  const mover = async (id: string, estado: string) => {
    const inc = items.find((i) => i.id === id);
    if (!inc || inc.estado === estado) return;
    if (!puedeEditar) return setAviso('Tu perfil es de solo lectura');
    if (estado === 'resuelto') { abrir(id); return setAviso('Abre la tarjeta para indicar la resolución'); }
    try { await api.estado(id, { estado }); setTick((t) => t + 1); } catch (e: any) { setAviso(e.message); }
    setTimeout(() => setAviso(''), 3500);
  };

  return (
    <>
      <div className="page-h">
        <div><h1>Incidencias</h1><p className="muted">Lista completa de bugs, mejoras y sugerencias.</p></div>
        <div className="page-h-r">
          <div className="seg">
            <button className={vista === 'lista' ? 'on' : ''} onClick={() => setVista('lista')}>☰ Lista</button>
            <button className={vista === 'tablero' ? 'on' : ''} onClick={() => setVista('tablero')}>▦ Tablero</button>
          </div>
        </div>
      </div>

      <div className="filtros">
        <input placeholder="Buscar por código, título o descripción…" value={filtros.q || ''} onChange={(e) => f('q', e.target.value)} />
        <Sel v={filtros.cliente_id} on={(v) => f('cliente_id', v)} ph="Cliente" opts={cat.clientes.map((x) => [x.id, x.nombre])} />
        <Sel v={filtros.estado} on={(v) => f('estado', v)} ph="Estado" opts={cat.enums.estados.map((x) => [x, et(x)])} />
        <Sel v={filtros.tipo} on={(v) => f('tipo', v)} ph="Tipo" opts={cat.enums.tipos.map((x) => [x, et(x)])} />
        <Sel v={filtros.severidad} on={(v) => f('severidad', v)} ph="Severidad" opts={cat.enums.severidades.map((x) => [x, et(x)])} />
        <Sel v={filtros.prioridad} on={(v) => f('prioridad', v)} ph="Prioridad" opts={cat.enums.prioridades.map((x) => [x, et(x)])} />
        <Sel v={filtros.departamento} on={(v) => f('departamento', v)} ph="Departamento" opts={cat.sugerencias.departamentos.map((x) => [x, x])} />
        <Sel v={filtros.modulo} on={(v) => f('modulo', v)} ph="Módulo" opts={cat.sugerencias.modulos.map((x) => [x, x])} />
        <Sel v={filtros.asignado_id} on={(v) => f('asignado_id', v)} ph="Asignado" opts={cat.usuarios.map((x) => [x.id, x.nombre])} />
        <select value={filtros.orden} onChange={(e) => f('orden', e.target.value)} aria-label="Orden">
          <option value="reciente">Más recientes</option><option value="antigua">Más antiguas</option>
          <option value="prioridad">Mayor prioridad</option><option value="severidad">Mayor severidad</option>
        </select>
        {Object.entries(filtros).some(([k, v]) => v && k !== 'orden') && <button className="link" onClick={() => setFiltros({ orden: filtros.orden })}>Limpiar</button>}
      </div>

      {error && <div className="error bar">⚠ {error}</div>}
      {aviso && <div className="note warn">{aviso}</div>}

      {vista === 'lista' ? (
        <TablaIncidencias items={items} onOpen={abrir} />
      ) : (
        <div ref={tablero} className={`board ${arrastrando ? 'arrastrando' : ''}`} onMouseDown={alPresionar} onMouseMove={alMover} onMouseUp={alSoltar} onMouseLeave={alSoltar}>
          {COLUMNAS.map((col) => {
            const lista = items.filter((i) => i.estado === col);
            return (
              <div key={col} className="col" onDragOver={(e) => e.preventDefault()} onDrop={(e) => mover(e.dataTransfer.getData('id'), col)}>
                <div className={`col-h e-${col}`}>{et(col)} <span>{lista.length}</span></div>
                {lista.map((i) => <Tarjeta key={i.id} i={i} draggable={puedeEditar} onOpen={() => abrir(i.id)} />)}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { api, Cliente, fecha } from '../api';
import { Campo, Cargando, Confirmar, IconBtn } from '../comp';
import { Ctx } from '../ui';

export default function Clientes({ onCambio }: Ctx & { onCambio: () => void }) {
  const [lista, setLista] = useState<Cliente[]>([]);
  const [nombre, setNombre] = useState('');
  const [tocado, setTocado] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [nombreEd, setNombreEd] = useState('');
  const [errSrv, setErrSrv] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [conf, setConf] = useState<null | { c: Cliente; tipo: 'desactivar' | 'eliminar' }>(null);

  const cargar = () => api.clientes().then(setLista).catch((e) => setErrSrv(e.message));
  useEffect(() => { cargar(); }, []);

  const validar = (v: string) => {
    const t = v.trim();
    if (!t) return 'El nombre del cliente es obligatorio';
    if (t.length > 50) return `Máximo 50 caracteres (tienes ${t.length})`;
    return '';
  };
  const eNuevo = tocado ? validar(nombre) : '';
  const eEd = editando ? validar(nombreEd) : '';

  const accion = async (texto: string, fn: () => Promise<unknown>) => {
    setErrSrv(''); setOcupado(texto);
    try { await fn(); await cargar(); onCambio(); } catch (e: any) { setErrSrv(e.message); } finally { setOcupado(null); }
  };

  // Solo las incidencias impiden eliminar; los casos de prueba se eliminan junto con el cliente
  const puedeBorrar = (c: Cliente) => !c.n_incidencias;

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    setTocado(true);
    if (validar(nombre)) return;
    await accion('Creando cliente…', async () => { await api.crearCliente({ nombre: nombre.trim() }); setNombre(''); setTocado(false); });
  };

  return (
    <>
      <div className="page-h">
        <div><h1>Clientes</h1><p className="muted">Solo el administrador puede crear y administrar clientes. Cada cliente lleva su propio correlativo de incidencias (INC001 - IPS, INC002 - IPS, INC001 - Hites…).</p></div>
      </div>

      <form className="cli-form" onSubmit={crear} noValidate>
        <Campo label="Nuevo cliente" req error={eNuevo} max={50} valor={nombre}>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={() => setTocado(true)} placeholder="Ej. Hites" autoComplete="off" />
        </Campo>
        <button className="btn primary">＋ Crear cliente</button>
      </form>
      {errSrv && <div className="error bar">⚠ {errSrv}</div>}

      <div className="tabla-wrap">
        <table className="tabla">
          <thead><tr><th>Cliente</th><th>Incidencias</th><th>Casos de prueba</th><th>Último ID usado</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id} className={c.activo ? '' : 'inactivo'} style={{ cursor: 'default' }}>
                <td>
                  {editando === c.id ? (
                    <Campo label="" error={eEd} max={50} valor={nombreEd}>
                      <input value={nombreEd} onChange={(e) => setNombreEd(e.target.value)} autoFocus />
                    </Campo>
                  ) : <b>{c.nombre}</b>}
                </td>
                <td>{c.n_incidencias}</td>
                <td>{c.n_casos || 0}</td>
                <td className="codigo">{c.contador ? `INC${String(c.contador).padStart(3, '0')} - ${c.nombre}` : '—'}</td>
                <td>{c.activo ? <span className="estado st-on">Activo</span> : <span className="estado st-off">Inactivo</span>}</td>
                <td>{fecha(c.created_at)}</td>
                <td className="acc-col">
                  <div className="acc-iconos">
                    {editando === c.id ? (
                      <>
                        <IconBtn icono="x" tip="Cancelar" onClick={() => setEditando(null)} />
                        <IconBtn icono="check" tip="Guardar nombre" tono="primary"
                          onClick={() => { if (!validar(nombreEd)) accion('Guardando…', async () => { await api.editarCliente(c.id, { nombre: nombreEd.trim() }); setEditando(null); }); }} />
                      </>
                    ) : (
                      <>
                        <IconBtn icono="edit" tip="Editar nombre" onClick={() => { setEditando(c.id); setNombreEd(c.nombre); }} />
                        <IconBtn icono="power" tono={c.activo ? undefined : 'ok'}
                          tip={c.activo ? 'Desactivar (no se usará en nuevos registros)' : 'Activar'}
                          onClick={() => (c.activo ? setConf({ c, tipo: 'desactivar' }) : accion('Activando cliente…', () => api.editarCliente(c.id, { activo: true })))} />
                        <IconBtn icono="trash" tono="danger" disabled={!puedeBorrar(c)}
                          tip={puedeBorrar(c) ? 'Eliminar cliente' : `No se puede eliminar: tiene ${c.n_incidencias} incidencia(s). Puedes desactivarlo.`}
                          onClick={() => setConf({ c, tipo: 'eliminar' })} />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={7} className="muted center">Aún no hay clientes</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted">Un cliente inactivo deja de aparecer al registrar incidencias, pero conserva las ya creadas. Al renombrar un cliente, el ID de sus incidencias muestra el nombre nuevo. Solo se puede eliminar un cliente sin incidencias; si tiene casos de prueba, se eliminan con él. Pasa el mouse sobre cada ícono para ver qué hace.</p>

      {conf?.tipo === 'desactivar' && (
        <Confirmar titulo="Desactivar cliente" peligro si="Desactivar" no="Cancelar"
          texto={`¿Desactivar a ${conf.c.nombre}? No podrá usarse en nuevas incidencias (las existentes se conservan).`}
          onNo={() => setConf(null)} onSi={() => { const c = conf.c; setConf(null); accion('Desactivando cliente…', () => api.editarCliente(c.id, { activo: false })); }} />
      )}
      {conf?.tipo === 'eliminar' && (
        <Confirmar titulo="Eliminar cliente" peligro si="Eliminar" no="Cancelar"
          texto={conf.c.n_casos
            ? `¿Eliminar a ${conf.c.nombre}? Se eliminarán también sus ${conf.c.n_casos} caso(s) de prueba con sus pasos y ejecuciones. Se borra definitivamente y no se puede deshacer.`
            : `¿Eliminar a ${conf.c.nombre}? No tiene incidencias ni casos de prueba. Se borra definitivamente y no se puede deshacer.`}
          onNo={() => setConf(null)} onSi={() => { const c = conf.c; setConf(null); accion('Eliminando cliente…', () => api.eliminarCliente(c.id)); }} />
      )}
      {ocupado && <Cargando texto={ocupado} />}
    </>
  );
}

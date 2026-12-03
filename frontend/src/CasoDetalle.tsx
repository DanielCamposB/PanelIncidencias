import { useEffect, useMemo, useState } from 'react';
import { api, Caso, Ejecucion, et, fecha, Incidencia, RESULTADOS } from './api';
import { Campo, Cargando, Confirmar } from './comp';
import { Ctx } from './ui';
import CasoForm from './CasoForm';
import IncidenciaForm, { IncidenciaPrefill } from './IncidenciaForm';
import { Resultado } from './pages/Casos';

interface Props {
  id: string;
  ctx: Ctx;
  onClose: () => void;
  onChanged: () => void;
  aviso: (m: string) => void;
}

const corta = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const ejVacia = { resultado: '', resultado_actual: '', entorno: '', version: '' };

/** Datos sugeridos para registrar una incidencia a partir de una ejecución fallida. */
function sugerirIncidencia(c: Caso, e: Ejecucion): Partial<IncidenciaPrefill> {
  const pasos = (c.pasos || []).map((p, i) => `${i + 1}. ${p.accion}${p.esperado ? ` → ${p.esperado}` : ''}`).join('\n');
  return {
    tipo: 'bug',
    cliente_id: c.cliente.id,
    modulo: corta(c.modulo, 50),
    titulo: corta(`Falla en ${c.codigo.split(' - ')[0]}: ${c.titulo}`, 100),
    descripcion: corta(`Falla detectada al ejecutar el caso de prueba ${c.codigo}. Objetivo del caso: ${c.objetivo}`, 255),
    pasos: corta((c.precondiciones ? `Precondiciones: ${c.precondiciones}\n` : '') + pasos, 500),
    resultado_esperado: corta(c.resultado_esperado, 255),
    resultado_actual: corta(e.resultado_actual || '', 255),
    entorno: corta(e.entorno || '', 50),
    version: corta(e.version || '', 50),
  };
}

export default function CasoDetalle({ id, ctx, onClose, onChanged, aviso }: Props) {
  const { cat, perfil, puedeEditar, abrir, version } = ctx;
  const [caso, setCaso] = useState<Caso | null>(null);
  const [err, setErr] = useState('');
  const [ej, setEj] = useState(ejVacia);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [editar, setEditar] = useState(false);
  const [conf, setConf] = useState<null | { titulo: string; texto: string; si: string; accion: () => void }>(null);
  const [sugerida, setSugerida] = useState<string | null>(null);         // ejecución fallida recién registrada
  const [registrar, setRegistrar] = useState<Ejecucion | null>(null);    // abre el formulario de incidencia
  const [vinculando, setVinculando] = useState<string | null>(null);     // ejecución a vincular con una incidencia existente
  const [incidencias, setIncidencias] = useState<Incidencia[] | null>(null);
  const [elegida, setElegida] = useState('');

  const cargar = () => api.caso(id).then((c) => { setCaso(c); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(() => { cargar(); }, [id, version]);

  // Incidencias del mismo cliente, para vincular una ejecución fallida
  useEffect(() => {
    if (!vinculando || !caso || incidencias) return;
    api.listar({ cliente_id: caso.cliente.id, orden: 'reciente' }).then(setIncidencias).catch((e) => setErr(e.message));
  }, [vinculando, caso, incidencias]);

  const prefill = useMemo(() => (caso && registrar ? sugerirIncidencia(caso, registrar) : undefined), [caso, registrar]);

  if (!caso) return <div className="overlay"><div className="modal loading">{err || 'Cargando…'}</div></div>;

  const errEj: Record<string, string> = {};
  if (!ej.resultado) errEj.resultado = 'Selecciona el resultado';
  if (ej.resultado === 'fallido' && !ej.resultado_actual.trim()) errEj.resultado_actual = 'Describe qué ocurrió cuando el caso falla';
  if (ej.resultado_actual.length > 500) errEj.resultado_actual = 'Máximo 500 caracteres';
  if (ej.entorno.length > 50) errEj.entorno = 'Máximo 50 caracteres';
  if (ej.version.length > 50) errEj.version = 'Máximo 50 caracteres';
  const e = (k: string) => (intento ? errEj[k] : undefined);
  const hayBorrador = Object.values(ej).some((v) => v.trim());

  const cerrar = () => (hayBorrador
    ? setConf({ titulo: '¿Cerrar sin guardar?', texto: 'Empezaste a registrar una ejecución que aún no se ha guardado. Si cierras ahora, perderás esos datos.', si: 'Cerrar y descartar', accion: onClose })
    : onClose());

  const ejecutar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setIntento(true);
    if (Object.keys(errEj).length) return;
    setOcupado('Registrando ejecución…'); setErr('');
    try {
      const r = await api.ejecutarCaso(id, {
        resultado: ej.resultado, resultado_actual: ej.resultado_actual.trim() || undefined,
        entorno: ej.entorno.trim() || undefined, version: ej.version.trim() || undefined,
      });
      setCaso(r.caso);
      setSugerida(ej.resultado === 'fallido' ? r.ejecucion_id : null);
      // Se conservan entorno y versión para registrar el siguiente caso más rápido
      setEj({ ...ejVacia, entorno: ej.entorno, version: ej.version }); setIntento(false);
      onChanged();
      aviso(`Ejecución registrada: ${et(ej.resultado)}`);
    } catch (x: any) { setErr(x.message); } finally { setOcupado(null); }
  };

  const vincular = async (ejecId: string, incId: string, msg: string) => {
    setOcupado('Vinculando incidencia…'); setErr('');
    try {
      await api.vincularEjecucion(ejecId, incId);
      setVinculando(null); setElegida(''); setSugerida(null);
      await cargar(); onChanged(); aviso(msg);
    } catch (x: any) { setErr(x.message); } finally { setOcupado(null); }
  };

  const eliminar = () => setConf({
    titulo: 'Eliminar caso de prueba',
    texto: `¿Eliminar ${caso.codigo} junto con sus pasos y sus ${caso.ejecuciones?.length || 0} ejecuciones? Las incidencias vinculadas no se borran. No se puede deshacer.`,
    si: 'Eliminar',
    accion: async () => {
      setOcupado('Eliminando caso…');
      try { await api.eliminarCaso(id); onChanged(); aviso('Caso de prueba eliminado'); onClose(); }
      catch (x: any) { setErr(x.message); } finally { setOcupado(null); }
    },
  });

  const ejecuciones = caso.ejecuciones || [];
  const sugeridaEj = ejecuciones.find((x) => x.id === sugerida && !x.incidencia);

  return (
    <div className="overlay">
      <div className="modal wide">
        <header className="modal-h">
          <div>
            <div className="det-titulo">Detalle del caso de prueba</div>
            <span className="codigo">{caso.codigo}</span>
            <span className="tag">{et(caso.tipo)}</span> <span className={`cest cest-${caso.estado}`}>{et(caso.estado)}</span>
            <h2>{caso.titulo}</h2>
          </div>
          <div className="hdr-btns">
            {caso.permisos?.editar && <button className="btn sm" onClick={() => setEditar(true)}>✎ Editar</button>}
            {caso.permisos?.eliminar && <button className="btn sm danger" onClick={eliminar}>🗑 Eliminar</button>}
            <button className="icon" onClick={cerrar} aria-label="Cerrar">✕</button>
          </div>
        </header>

        <div className="workflow">
          <span className="muted">Último resultado:</span> <Resultado r={caso.ultimo} />
          <span className="sep">·</span>
          <span className="muted">{ejecuciones.length} ejecución(es)</span>
          {caso.estado === 'obsoleto' && <span className="muted"> · Caso obsoleto: ya no se puede ejecutar.</span>}
          {caso.estado === 'borrador' && <span className="muted"> · En borrador: márcalo como «Listo» cuando esté revisado.</span>}
        </div>

        {err && <div className="error bar">{err}</div>}

        <div className="detalle">
          <section className="main">
            <h4>Objetivo</h4>
            <p className="pre">{caso.objetivo}</p>
            {caso.precondiciones && <><h4>Precondiciones</h4><p className="pre">{caso.precondiciones}</p></>}

            <h4>Pasos ({caso.pasos?.length || 0})</h4>
            <div className="tabla-wrap">
              <table className="tabla pasos-t">
                <thead><tr><th>#</th><th>Acción</th><th>Resultado esperado del paso</th></tr></thead>
                <tbody>
                  {caso.pasos?.map((p, i) => (
                    <tr key={i} className="sinclick"><td className="paso-n">{i + 1}</td><td className="pre">{p.accion}</td><td className="pre">{p.esperado || <span className="muted">—</span>}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4>Resultado esperado del caso</h4>
            <p className="pre ok-box">{caso.resultado_esperado}</p>

            {caso.permisos?.ejecutar && (
              <form className="ejecutar" onSubmit={ejecutar} noValidate>
                <h4>Registrar ejecución</h4>
                <Campo label="Resultado" req error={e('resultado')}>
                  <div className="res-btns" role="radiogroup">
                    {RESULTADOS.map((r) => (
                      <button key={r} type="button" role="radio" aria-checked={ej.resultado === r}
                        className={`res-b res-${r} ${ej.resultado === r ? 'on' : ''}`} onClick={() => setEj((p) => ({ ...p, resultado: r }))}>
                        {et(r)}
                      </button>
                    ))}
                  </div>
                </Campo>
                <Campo label="Resultado obtenido" req={ej.resultado === 'fallido'} error={e('resultado_actual')} max={500} valor={ej.resultado_actual}>
                  <textarea rows={2} value={ej.resultado_actual} onChange={(x) => setEj((p) => ({ ...p, resultado_actual: x.target.value }))}
                    placeholder={ej.resultado === 'fallido' ? '¿Qué ocurrió en lugar del resultado esperado?' : 'Observaciones (opcional)'} />
                </Campo>
                <div className="row2">
                  <Campo label="Entorno" error={e('entorno')} max={50} valor={ej.entorno}>
                    <input value={ej.entorno} onChange={(x) => setEj((p) => ({ ...p, entorno: x.target.value }))} placeholder="Ej. QA, Staging" />
                  </Campo>
                  <Campo label="Versión / build" error={e('version')} max={50} valor={ej.version}>
                    <input value={ej.version} onChange={(x) => setEj((p) => ({ ...p, version: x.target.value }))} placeholder="Ej. 2.4.1" />
                  </Campo>
                </div>
                <div className="ejecutar-f">
                  {hayBorrador && <button type="button" className="btn" onClick={() => { setEj(ejVacia); setIntento(false); }}>Limpiar</button>}
                  <button className="btn primary">Registrar ejecución</button>
                </div>
              </form>
            )}

            {sugeridaEj && puedeEditar && (
              <div className="note bad sugerir">
                El caso falló. ¿Quieres registrar la incidencia ahora? Se completará con los datos del caso y de esta ejecución.
                <div>
                  <button className="btn sm primary" onClick={() => setRegistrar(sugeridaEj)}>Registrar incidencia</button>
                  <button className="btn sm" onClick={() => setVinculando(sugeridaEj.id)}>Vincular una existente</button>
                  <button className="link" onClick={() => setSugerida(null)}>Ahora no</button>
                </div>
              </div>
            )}

            <h4>Historial de ejecuciones ({ejecuciones.length})</h4>
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Resultado</th><th>Ejecutado por</th><th>Entorno</th><th>Versión</th><th>Resultado obtenido</th><th>Incidencia</th></tr></thead>
                <tbody>
                  {ejecuciones.map((x) => (
                    <tr key={x.id} className="sinclick">
                      <td className="nowrap">{fecha(x.created_at)}</td>
                      <td><Resultado r={x.resultado} /></td>
                      <td>{x.ejecutor?.nombre || '—'}</td>
                      <td>{x.entorno || '—'}</td>
                      <td>{x.version || '—'}</td>
                      <td className="pre">{x.resultado_actual || '—'}</td>
                      <td className="nowrap">
                        {x.incidencia
                          ? <button className="link codigo" onClick={() => abrir(x.incidencia!.id)}>{x.incidencia.codigo}</button>
                          : vinculando === x.id ? (
                            <div className="vincular">
                              <select value={elegida} onChange={(v) => setElegida(v.target.value)} aria-label="Incidencia a vincular">
                                <option value="">{incidencias ? '— Seleccionar —' : 'Cargando…'}</option>
                                {incidencias?.map((i) => <option key={i.id} value={i.id}>{i.codigo.split(' - ')[0]} · {corta(i.titulo, 50)}</option>)}
                              </select>
                              <button className="btn sm primary" disabled={!elegida} onClick={() => vincular(x.id, elegida, 'Incidencia vinculada')}>Vincular</button>
                              <button className="btn sm" onClick={() => { setVinculando(null); setElegida(''); }}>Cancelar</button>
                            </div>
                          ) : x.resultado === 'fallido' && puedeEditar ? (
                            <span className="acc-inc">
                              <button className="link" onClick={() => setRegistrar(x)}>＋ Registrar</button>
                              <button className="link" onClick={() => setVinculando(x.id)}>Vincular</button>
                            </span>
                          ) : <span className="muted">—</span>}
                      </td>
                    </tr>
                  ))}
                  {!ejecuciones.length && <tr className="sinclick"><td colSpan={7} className="muted center">Este caso aún no se ha ejecutado.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="side">
            <Info label="Cliente" v={caso.cliente?.nombre} />
            <Info label="Módulo" v={caso.modulo} />
            <Info label="Tipo de prueba" v={et(caso.tipo)} />
            <Info label="Prioridad" v={et(caso.prioridad)} />
            <Info label="Estado del caso" v={et(caso.estado)} />
            <Info label="Creado por" v={caso.creador?.nombre} />
            <Info label="Fecha de creación" v={fecha(caso.created_at)} />
            <Info label="Actualizado" v={fecha(caso.updated_at)} />
            <Info label="Incidencias vinculadas" v={String(new Set(ejecuciones.filter((x) => x.incidencia).map((x) => x.incidencia!.id)).size)} />
          </aside>
        </div>
      </div>

      {editar && (
        <CasoForm cat={cat} usuarioNombre={perfil.nombre} caso={caso} onClose={() => setEditar(false)}
          onSaved={() => { setEditar(false); cargar(); onChanged(); aviso('Caso de prueba actualizado'); }} />
      )}
      {registrar && prefill && (
        <IncidenciaForm cat={cat} usuarioId={perfil.id} usuarioNombre={perfil.nombre} prefill={prefill}
          origen={`Datos sugeridos a partir de la ejecución fallida de ${caso.codigo} (${fecha(registrar.created_at)}). Revisa y completa severidad, prioridad y departamento.`}
          onClose={() => setRegistrar(null)}
          onCreated={(incId, msg) => { const ejecId = registrar.id; setRegistrar(null); vincular(ejecId, incId, msg || 'Incidencia registrada y vinculada al caso'); }} />
      )}
      {conf && <Confirmar titulo={conf.titulo} texto={conf.texto} si={conf.si} no="Cancelar" peligro onNo={() => setConf(null)} onSi={() => { const a = conf.accion; setConf(null); a(); }} />}
      {ocupado && <Cargando texto={ocupado} />}
    </div>
  );
}

const Info = ({ label, v }: { label: string; v?: string | null }) => (
  <div className="info"><span>{label}</span><b>{v || '—'}</b></div>
);

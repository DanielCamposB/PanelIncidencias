import { useEffect, useRef, useState } from 'react';
import { api, Catalogos, et, fecha, Incidencia, subirLote } from './api';
import { Campo, Cargando, Confirmar, Personas } from './comp';

interface Props {
  id: string;
  cat: Catalogos;
  usuarioId: string;
  onClose: () => void;
  onChanged: () => void;
}

const CAMPOS: Record<string, string> = {
  estado: 'Estado', severidad: 'Severidad', prioridad: 'Prioridad', asignados: 'Asignados', responsables: 'Responsables', tipo: 'Tipo',
  titulo: 'Título', descripcion: 'Descripción', modulo: 'Módulo', departamento: 'Departamento',
  subdepartamento: 'Subdepartamento', pasos: 'Paso a paso',
  resultado_esperado: 'Resultado esperado', resultado_actual: 'Resultado actual', entorno: 'Entorno', version: 'Versión',
};

export default function IncidenciaDetalle({ id, cat, usuarioId, onClose, onChanged }: Props) {
  const [inc, setInc] = useState<Incidencia | null>(null);
  const [tab, setTab] = useState<'comentarios' | 'historial'>('comentarios');
  const [texto, setTexto] = useState('');
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState<string | null>(null);
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const [resolucion, setResolucion] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [conf, setConf] = useState<null | { titulo: string; texto: string; si: string; accion: () => void }>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cargar = () => api.obtener(id).then(setInc).catch((e) => setErr(e.message));
  useEffect(() => { cargar(); }, [id]);

  const run = async (fn: () => Promise<unknown>, cargando?: string) => {
    setErr('');
    if (cargando) setOcupado(cargando);
    try { await fn(); await cargar(); onChanged(); } catch (e: any) { setErr(e.message); } finally { setOcupado(null); }
  };

  if (!inc) return <div className="overlay"><div className="modal loading">{err || 'Cargando…'}</div></div>;

  const hayBorrador = !!texto.trim() || !!resolucion.trim() || !!resolviendo;
  const cerrar = () => (hayBorrador
    ? setConf({ titulo: '¿Cerrar sin guardar?', texto: 'Escribiste un comentario o una resolución que aún no se ha guardado. Si cierras ahora, perderás esos datos.', si: 'Cerrar y descartar', accion: onClose })
    : onClose());
  const campo = (k: string, v: unknown) => run(() => api.actualizar(id, { [k]: v }));
  const cambiarEstado = (estado: string) => {
    if (estado === 'resuelto') { setResolviendo(estado); return; }
    run(() => api.estado(id, { estado }), 'Cambiando estado…');
  };
  const nombreDe = (k: string, v: string | null) => {
    if (!v) return '—';
    return ['estado', 'severidad', 'prioridad', 'tipo'].includes(k) ? et(v) : v.length > 60 ? v.slice(0, 60) + '…' : v;
  };

  return (
    <div className="overlay">
      <div className="modal wide">
        <header className="modal-h">
          <div>
            <div className="det-titulo">Detalle de incidencia</div>
            <span className="codigo">{inc.codigo}</span>
            <span className={`chip tipo-${inc.tipo} on sm`}>{et(inc.tipo)}</span>
            <h2>{inc.titulo}</h2>
          </div>
          <div className="hdr-btns">
            {inc.permisos?.eliminar && <button className="btn sm danger" onClick={() => setConf({ titulo: 'Eliminar incidencia', texto: '¿Eliminar esta incidencia y sus evidencias? No se puede deshacer.', si: 'Eliminar', accion: async () => { setOcupado('Eliminando incidencia…'); try { await api.eliminar(id); onChanged(); onClose(); } catch (e: any) { setErr(e.message); } finally { setOcupado(null); } } })}>🗑 Eliminar</button>}
            <button className="icon" onClick={cerrar} aria-label="Cerrar">✕</button>
          </div>
        </header>

        <div className="workflow">
          <span className={`estado e-${inc.estado}`}>{et(inc.estado)}</span>
          <span className="sep">→</span>
          {inc.transiciones?.map((t) => (
            <button key={t} className={`btn sm t-${t}`} onClick={() => cambiarEstado(t)} disabled={!!resolviendo && t !== resolviendo}>{et(t)}</button>
          ))}
          {resolviendo && (
            <div className="resolver-inline">
              <textarea rows={1} maxLength={500} value={resolucion} onChange={(e) => setResolucion(e.target.value)} autoFocus
                placeholder="Escribe la resolución aplicada (obligatoria)…" />
              <button className="btn sm" onClick={() => { setResolviendo(null); setResolucion(''); }}>Cancelar</button>
              <button className="btn primary sm" disabled={!resolucion.trim()}
                onClick={() => run(async () => { await api.estado(id, { estado: 'resuelto', resolucion }); setResolviendo(null); setResolucion(''); }, 'Marcando como resuelta…')}>
                Marcar resuelto
              </button>
            </div>
          )}
        </div>

        {err && <div className="error bar">{err}</div>}

        <div className="detalle">
          <section className="main">
            <h4>Descripción</h4>
            <p className="pre">{inc.descripcion}</p>
            {inc.pasos && <><h4>Paso a paso</h4><p className="pre">{inc.pasos}</p></>}
            <div className="cols">
              <div><h4>Resultado esperado</h4><p className="pre">{inc.resultado_esperado || '—'}</p></div>
              <div><h4>Resultado actual</h4><p className="pre">{inc.resultado_actual || '—'}</p></div>
            </div>
            {inc.resolucion && <><h4>Resolución</h4><p className="pre ok-box">{inc.resolucion}</p></>}

            <h4>Evidencias ({inc.evidencias?.length || 0})
              {inc.permisos?.adjuntar && <button className="link" onClick={() => fileRef.current?.click()}>+ Adjuntar</button>}
              <input ref={fileRef} type="file" multiple hidden accept="image/*,video/mp4,application/pdf,.zip,.rar,.7z,.gz,.tgz,.tar"
                onChange={(e) => { const fs = Array.from(e.target.files || []); e.target.value = ''; if (fs.length) run(() => subirLote(id, fs, (n) => setOcupado(`Subiendo evidencias… ${n}/${fs.length}`)), 'Subiendo evidencias…'); }} />
            </h4>
            <div className="thumbs big">
              {inc.evidencias?.map((e) => (
                <div className="thumb" key={e.id}>
                  {e.mime?.startsWith('image/') && e.url
                    ? <img src={e.url} alt={e.nombre} onClick={() => setZoom(e.url)} />
                    : <a className="file" href={e.url || '#'} target="_blank" rel="noreferrer">{e.nombre}</a>}
                  {inc.permisos?.eliminar && <button onClick={() => setConf({ titulo: 'Eliminar evidencia', texto: '¿Eliminar esta evidencia?', si: 'Eliminar', accion: () => run(() => api.borrarEvidencia(e.id), 'Eliminando evidencia…') })} aria-label="Eliminar">✕</button>}
                </div>
              ))}
              {!inc.evidencias?.length && <span className="muted">Sin evidencias. Se recomienda adjuntar capturas.</span>}
            </div>

            <div className="tabs sub">
              <button className={tab === 'comentarios' ? 'on' : ''} onClick={() => setTab('comentarios')}>Comentarios ({inc.comentarios?.length || 0})</button>
              <button className={tab === 'historial' ? 'on' : ''} onClick={() => setTab('historial')}>Historial ({inc.historial?.length || 0})</button>
            </div>

            {tab === 'comentarios' ? (
              <>
                <div className="comentarios">
                  {inc.comentarios?.map((c) => (
                    <div className="comentario" key={c.id}>
                      <div className="avatar">{(c.autor?.nombre || '?')[0]}</div>
                      <div><b>{c.autor?.nombre || 'Anónimo'}</b> <span className="muted">{fecha(c.created_at)}</span>
                        <p className="pre">{c.texto}</p></div>
                    </div>
                  ))}
                  {!inc.comentarios?.length && <span className="muted">Aún no hay comentarios, sugerencias o aportes.</span>}
                </div>
                {inc.permisos?.comentar ? <form className="nuevo-com" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) run(async () => { await api.comentar(id, { texto }); setTexto(''); }, 'Publicando comentario…'); }}>
                  <Campo label="Nuevo comentario" max={500} valor={texto}>
                    <textarea rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un comentario, sugerencia o aporte…" />
                  </Campo>
                  <button className="btn primary" disabled={!texto.trim()}>Comentar</button>
                </form> : <p className="muted">Tu perfil es de solo lectura: no puedes comentar.</p>}
              </>
            ) : (
              <ul className="historial">
                {inc.historial?.map((h) => (
                  <li key={h.id}>
                    <b>{h.autor?.nombre || 'Sistema'}</b>{' '}
                    {h.campo === 'creada' ? 'creó la incidencia'
                      : <>cambió <i>{CAMPOS[h.campo] || h.campo}</i>: {nombreDe(h.campo + (h.campo.endsWith('_id') ? '' : ''), h.valor_anterior)} → <b>{nombreDe(h.campo, h.valor_nuevo)}</b></>}
                    <span className="muted"> · {fecha(h.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="side">
            <div className="field">Asignado(s) a
              {inc.permisos?.asignar
                ? <Personas valor={inc.asignados.map((a) => a.id)} onChange={(v) => campo('asignado_ids', v)} opciones={cat.usuarios} vacio="Sin asignar" />
                : <b>{inc.asignados.map((a) => a.nombre).join(', ') || 'Sin asignar'}</b>}
            </div>
            <Field label="Severidad">
              <select disabled={!inc.permisos?.editar} className={`sev-${inc.severidad}`} value={inc.severidad} onChange={(e) => campo('severidad', e.target.value)}>
                {cat.enums.severidades.map((s) => <option key={s} value={s}>{et(s)}</option>)}
              </select>
            </Field>
            <Field label="Prioridad">
              <select disabled={!inc.permisos?.editar} value={inc.prioridad} onChange={(e) => campo('prioridad', e.target.value)}>
                {cat.enums.prioridades.map((s) => <option key={s} value={s}>{et(s)}</option>)}
              </select>
            </Field>
            <div className="field">Responsable(s) de la prueba
              {inc.permisos?.editar
                ? <Personas valor={inc.responsables.map((a) => a.id)} onChange={(v) => campo('responsable_ids', v)} opciones={cat.usuarios} />
                : <b>{inc.responsables.map((a) => a.nombre).join(', ') || '—'}</b>}
            </div>
            <Info label="Cliente" v={inc.cliente?.nombre} />
            <Info label="Registrada por" v={inc.creador?.nombre} />
            <Info label="Departamento" v={inc.departamento} />
            <Info label="Subdepartamento" v={inc.subdepartamento} />
            <Info label="Módulo" v={inc.modulo} />
            <Info label="Entorno" v={inc.entorno} />
            <Info label="Versión" v={inc.version} />
            <Info label="Fecha de creación" v={fecha(inc.created_at)} />
            <Info label="Actualizada" v={fecha(inc.updated_at)} />
          </aside>
        </div>
      </div>
      {conf && <Confirmar titulo={conf.titulo} texto={conf.texto} si={conf.si} no="Cancelar" peligro onNo={() => setConf(null)} onSi={() => { const a = conf.accion; setConf(null); a(); }} />}
      {ocupado && <Cargando texto={ocupado} />}
      {zoom && <div className="lightbox" onClick={() => setZoom(null)}><img src={zoom} alt="evidencia" /></div>}
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="field">{label}{children}</label>
);
const Info = ({ label, v }: { label: string; v?: string | null }) => (
  <div className="info"><span>{label}</span><b>{v || '—'}</b></div>
);

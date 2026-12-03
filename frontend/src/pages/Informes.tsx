import { useEffect, useState } from 'react';
import { api, et, fecha, Incidencia, InformeHist, TipoInforme } from '../api';
import { Ctx, Sel } from '../ui';
import { Cargando } from '../comp';

const hoy = () => new Date().toLocaleDateString('es-CL');

export default function Informes({ cat, puedeEditar, version }: Ctx) {
  const [tipos, setTipos] = useState<TipoInforme[]>([]);
  const [hist, setHist] = useState<InformeHist[]>([]);
  const [tipo, setTipo] = useState('detalle');
  const [formato, setFormato] = useState<'docx' | 'pdf'>('pdf');
  const [titulo, setTitulo] = useState('');
  const [cliente, setCliente] = useState('');
  const [destinatario, setDestinatario] = useState('');
  const [notas, setNotas] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [soloAbiertas, setSoloAbiertas] = useState(true);
  const [evidencias, setEvidencias] = useState(true);
  const [q, setQ] = useState('');
  const [lista, setLista] = useState<Incidencia[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const cargarHist = () => api.historialInformes().then(setHist).catch(() => {});
  useEffect(() => { api.tiposInforme().then(setTipos).catch((e) => setErr(e.message)); cargarHist(); }, [version]);

  useEffect(() => {
    const t = setTimeout(() => {
      api.listar({ cliente_id: cliente, desde, hasta, q, abiertas: soloAbiertas ? '1' : '', orden: 'prioridad' })
        .then((r) => { setLista(r); setSel(new Set(r.map((x) => x.id))); }).catch((e) => setErr(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [cliente, desde, hasta, q, soloAbiertas]);

  const actual = tipos.find((t) => t.id === tipo);
  const tituloFinal = titulo.trim() || `${actual?.nombre.split(' (')[0] || 'Informe'} ${hoy()}`;

  const generar = async () => {
    setErr(''); setOk('');
    if (!sel.size) return setErr('Selecciona al menos una incidencia.');
    setBusy(true);
    try {
      await api.generarInforme({
        tipo, formato, titulo: tituloFinal, cliente_id: cliente || undefined, destinatario: destinatario || undefined,
        notas: notas || undefined, incidencia_ids: [...sel], desde: desde || undefined, hasta: hasta || undefined,
        incluir_evidencias: evidencias,
      });
      setOk('Informe generado y descargado.');
      cargarHist();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const alt = (id: string) => setSel((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <>
      <div className="page-h">
        <div><h1>Informes</h1><p className="muted">Genera documentos Word o PDF con formato estándar para el cliente y los responsables de resolver.</p></div>
      </div>
      {busy && <Cargando texto="Generando informe…" detalle="Puede tardar si incluye muchas evidencias" />}
      {!puedeEditar && <div className="note warn">Tu perfil es de solo lectura: puedes ver y volver a descargar informes, pero no generarlos.</div>}

      <div className="informes">
        <section className="panel">
          <h4>1. Tipo de informe</h4>
          <div className="tipos-inf">
            {tipos.map((t) => (
              <button key={t.id} type="button" className={`tipo-inf ${tipo === t.id ? 'on' : ''}`} onClick={() => setTipo(t.id)}>
                <b>{t.nombre}</b><span>{t.descripcion}</span>
              </button>
            ))}
          </div>

          <h4>2. Datos del documento</h4>
          <div className="grid2">
            <label className="full">Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={tituloFinal} /></label>
            <label>Dirigido a<input value={destinatario} onChange={(e) => setDestinatario(e.target.value)} placeholder="Ej. Jefatura de Proyecto IPS" /></label>
            <label>Formato
              <div className="seg">
                <button type="button" className={formato === 'pdf' ? 'on' : ''} onClick={() => setFormato('pdf')}>PDF</button>
                <button type="button" className={formato === 'docx' ? 'on' : ''} onClick={() => setFormato('docx')}>Word (.docx)</button>
              </div>
            </label>
            <label className="full">Comentarios generales (aparecen en la portada)
              <textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Contexto, plazos solicitados, observaciones…" />
            </label>
            {tipo === 'detalle' && (
              <label className="check full"><input type="checkbox" checked={evidencias} onChange={(e) => setEvidencias(e.target.checked)} />Incrustar las capturas (PNG/JPG) como evidencia en el documento</label>
            )}
          </div>

          <h4>3. Incidencias a incluir <span className="muted">· {sel.size} de {lista.length}</span></h4>
          <div className="inc-filtros">
            <label>Cliente
              <Sel v={cliente} on={setCliente} ph="Todos los clientes" opts={cat.clientes.map((x) => [x.id, x.nombre])} />
            </label>
            <label>Creadas desde<input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} /></label>
            <label>Hasta<input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} /></label>
            <label className="buscar">Buscar<input placeholder="Código o título…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <label className="switch-l">
              <input type="checkbox" checked={soloAbiertas} onChange={(e) => setSoloAbiertas(e.target.checked)} />
              <span>Solo abiertas</span>
            </label>
          </div>
          <div className="seleccion">
            <label className="check head"><input type="checkbox" checked={!!lista.length && sel.size === lista.length}
              onChange={(e) => setSel(e.target.checked ? new Set(lista.map((x) => x.id)) : new Set())} />Seleccionar todas</label>
            {lista.map((i) => (
              <label key={i.id} className="check fila">
                <input type="checkbox" checked={sel.has(i.id)} onChange={() => alt(i.id)} />
                <span className="codigo">{i.codigo}</span><span className="tit">{i.titulo}</span>
                <span className={`sev sev-${i.severidad}`}>{et(i.severidad)}</span><span className={`estado e-${i.estado}`}>{et(i.estado)}</span>
              </label>
            ))}
            {!lista.length && <p className="muted center">No hay incidencias con estos filtros.</p>}
          </div>

          {err && <p className="error">{err}</p>}
          {ok && <p className="okk-txt">✔ {ok}</p>}
          <button className="btn cta big" disabled={busy || !puedeEditar} onClick={generar}>
            {busy ? 'Generando…' : `⬇ Generar informe ${formato === 'pdf' ? 'PDF' : 'Word'}`}
          </button>
        </section>

        <section className="panel">
          <h4>Informes generados</h4>
          {!hist.length && <p className="muted">Aún no se han generado informes.</p>}
          <ul className="hist">
            {hist.map((h) => (
              <li key={h.id}>
                <div><b>{h.titulo}</b><small>{h.formato.toUpperCase()} · {h.cliente?.nombre || 'Todos'} · {h.autor?.nombre || '—'} · {fecha(h.created_at)}</small></div>
                <button className="btn sm" onClick={() => api.redescargarInforme(h.id).catch((e) => setErr(e.message))} title="Vuelve a generar con la información actual">⬇</button>
              </li>
            ))}
          </ul>
          <div className="ideas">
            <h4>Otros informes que podemos sumar</h4>
            <ul>
              <li><b>Informe de cierre de ciclo / release:</b> resueltas vs. pendientes y riesgos antes de salir a producción.</li>
              <li><b>Matriz de trazabilidad:</b> requerimiento ↔ incidencias ↔ casos de prueba.</li>
              <li><b>Tendencia mensual de calidad:</b> encontradas/resueltas, reaperturas y tiempos.</li>
              <li><b>Hallazgos por módulo:</b> módulos de mayor riesgo para focalizar pruebas.</li>
              <li><b>Mejoras y sugerencias:</b> backlog de propuestas con su prioridad para el cliente.</li>
              <li><b>Informe de regresión:</b> incidencias reabiertas y su causa.</li>
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

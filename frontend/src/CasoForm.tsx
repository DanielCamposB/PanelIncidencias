import { useMemo, useRef, useState } from 'react';
import { api, CASO_ESTADOS, CASO_PRIORIDADES, CASO_TIPOS, Caso, Catalogos, et, fecha } from './api';
import { Campo, Cargando, Confirmar } from './comp';

interface Props {
  cat: Catalogos;
  usuarioNombre: string;
  caso?: Caso;                       // si viene, se edita
  onClose: () => void;
  onSaved: (id: string) => void;
}

const LIM = { titulo: 100, modulo: 50, objetivo: 255, precondiciones: 255, resultado_esperado: 255 } as const;
const ETQ: Record<string, string> = {
  titulo: 'Título', modulo: 'Módulo', objetivo: 'Objetivo', precondiciones: 'Precondiciones', resultado_esperado: 'Resultado esperado',
};
const OBLIG = ['titulo', 'modulo', 'objetivo', 'resultado_esperado'];
type PasoF = { accion: string; esperado: string };

export default function CasoForm({ cat, usuarioNombre, caso, onClose, onSaved }: Props) {
  const inicial = useMemo(() => ({
    cliente_id: caso?.cliente.id || '', titulo: caso?.titulo || '', modulo: caso?.modulo || '',
    tipo: caso?.tipo || 'funcional', prioridad: caso?.prioridad || 'media', estado: caso?.estado || 'borrador',
    objetivo: caso?.objetivo || '', precondiciones: caso?.precondiciones || '', resultado_esperado: caso?.resultado_esperado || '',
    pasos: (caso?.pasos?.length ? caso.pasos.map((p) => ({ accion: p.accion, esperado: p.esperado || '' })) : [{ accion: '', esperado: '' }]) as PasoF[],
  }), [caso]);
  const [f, setF] = useState(inicial);
  const [intento, setIntento] = useState(false);
  const [errSrv, setErrSrv] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [salir, setSalir] = useState(false);
  const cuerpo = useRef<HTMLDivElement>(null);
  const ahora = useMemo(() => new Date().toISOString(), []);

  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const setPaso = (i: number, k: keyof PasoF, v: string) => setF((p) => ({ ...p, pasos: p.pasos.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const moverPaso = (i: number, d: number) => setF((p) => {
    const l = [...p.pasos]; const j = i + d;
    if (j < 0 || j >= l.length) return p;
    [l[i], l[j]] = [l[j], l[i]];
    return { ...p, pasos: l };
  });
  const sucio = JSON.stringify(f) !== JSON.stringify(inicial);

  const errores: Record<string, string> = {};
  if (!f.cliente_id) errores.cliente_id = 'Selecciona un cliente';
  for (const k of Object.keys(LIM) as (keyof typeof LIM)[]) {
    const v = (f[k] as string).trim();
    if (OBLIG.includes(k) && !v) errores[k] = `${ETQ[k]} es obligatorio`;
    else if (v.length > LIM[k]) errores[k] = `${ETQ[k]}: máximo ${LIM[k]} caracteres (tienes ${v.length})`;
  }
  if (!f.pasos.length) errores.pasos = 'Agrega al menos un paso';
  if (f.pasos.length > 50) errores.pasos = 'Máximo 50 pasos';
  f.pasos.forEach((p, i) => {
    if (!p.accion.trim()) errores[`a${i}`] = 'La acción es obligatoria';
    else if (p.accion.length > 255) errores[`a${i}`] = 'Máximo 255 caracteres';
    if (p.esperado.length > 255) errores[`e${i}`] = 'Máximo 255 caracteres';
  });
  const err = (k: string) => (intento ? errores[k] : undefined);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true); setErrSrv('');
    if (Object.keys(errores).length) {
      setTimeout(() => cuerpo.current?.querySelector('.campo.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    const t = (s: string) => s.trim();
    const datos = {
      titulo: t(f.titulo), modulo: t(f.modulo), tipo: f.tipo, prioridad: f.prioridad, estado: f.estado,
      objetivo: t(f.objetivo), precondiciones: t(f.precondiciones), resultado_esperado: t(f.resultado_esperado),
      pasos: f.pasos.map((p) => ({ accion: t(p.accion), esperado: t(p.esperado) || undefined })),
    };
    setOcupado(true);
    try {
      const r = caso ? await api.editarCaso(caso.id, datos) : await api.crearCaso({ ...datos, cliente_id: f.cliente_id });
      onSaved(r.id);
    } catch (x: any) { setErrSrv(x.message); } finally { setOcupado(false); }
  };

  const texto = (k: keyof typeof LIM, ph?: string, cls?: string) => (
    <Campo label={ETQ[k]} req={OBLIG.includes(k)} error={err(k)} max={LIM[k]} valor={f[k] as string} className={cls}>
      <input value={f[k] as string} onChange={(e) => set(k, e.target.value)} placeholder={ph} autoComplete="off" />
    </Campo>
  );
  const area = (k: keyof typeof LIM, ph?: string, cls?: string) => (
    <Campo label={ETQ[k]} req={OBLIG.includes(k)} error={err(k)} max={LIM[k]} valor={f[k] as string} className={cls}>
      <textarea rows={3} value={f[k] as string} onChange={(e) => set(k, e.target.value)} placeholder={ph} />
    </Campo>
  );
  const sel = (k: string, label: string, opts: string[]) => (
    <Campo label={label} req>
      <select value={(f as any)[k]} onChange={(e) => set(k, e.target.value)}>
        {opts.map((o) => <option key={o} value={o}>{et(o)}</option>)}
      </select>
    </Campo>
  );

  return (
    <div className="overlay full">
      <form className="modal pantalla" onSubmit={guardar} noValidate>
        <header className="modal-h">
          <div>
            <div className="det-titulo">Casos de prueba</div>
            <h2>{caso ? `Editar ${caso.codigo}` : 'Nuevo caso de prueba'}</h2>
          </div>
          <button type="button" className="icon" onClick={() => (sucio ? setSalir(true) : onClose())} aria-label="Cerrar">✕</button>
        </header>

        <div className="modal-b" ref={cuerpo}>
          {errSrv && <div className="error bar top-err">⚠ {errSrv}</div>}
          <div className={`grid3 ${intento ? 'con-errores' : ''}`}>
            <div className="full auto-info">
              <span><b>ID:</b> {caso ? caso.codigo : 'se genera al guardar, correlativo por cliente (ej. CP001 - IPS)'}</span>
              <span><b>Creado por:</b> {caso?.creador?.nombre || usuarioNombre}</span>
              <span><b>Fecha de creación:</b> {fecha(caso?.created_at || ahora)}</span>
              <span className="muted">(no editables)</span>
            </div>

            {texto('titulo', 'Ej. Inicio de sesión con credenciales válidas', 'full')}
            <Campo label="Cliente" req error={err('cliente_id')}>
              <select value={f.cliente_id} onChange={(e) => set('cliente_id', e.target.value)} disabled={!!caso}>
                <option value="">— Seleccionar —</option>
                {(caso && !cat.clientes.some((c) => c.id === caso.cliente.id) ? [...cat.clientes, caso.cliente] : cat.clientes)
                  .map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </Campo>
            {texto('modulo', 'Ej. Login / Accesos')}
            {sel('tipo', 'Tipo de prueba', CASO_TIPOS)}
            {sel('prioridad', 'Prioridad', CASO_PRIORIDADES)}
            {sel('estado', 'Estado del caso', CASO_ESTADOS)}
            <div />
            {area('objetivo', '¿Qué se quiere comprobar con este caso?', 'full')}
            {area('precondiciones', 'Ej. Usuario activo creado, ambiente QA disponible (opcional)', 'dos')}
            {area('resultado_esperado', 'Resultado final esperado del caso')}

            <div className="full">
              <Campo label={`Pasos (${f.pasos.length})`} req error={err('pasos')}>
                <div className="pasos-ed">
                  <div className="paso-h"><span>#</span><span>Acción *</span><span>Resultado esperado del paso</span><span /></div>
                  {f.pasos.map((p, i) => (
                    <div className="paso-r" key={i}>
                      <b className="paso-n">{i + 1}</b>
                      <Campo label="" error={err(`a${i}`)} max={255} valor={p.accion}>
                        <textarea rows={2} value={p.accion} onChange={(e) => setPaso(i, 'accion', e.target.value)} placeholder="Ej. Ingresar usuario y contraseña" />
                      </Campo>
                      <Campo label="" error={err(`e${i}`)} max={255} valor={p.esperado}>
                        <textarea rows={2} value={p.esperado} onChange={(e) => setPaso(i, 'esperado', e.target.value)} placeholder="Ej. El sistema acepta los datos (opcional)" />
                      </Campo>
                      <div className="paso-acc">
                        <button type="button" className="icon" title="Subir" onClick={() => moverPaso(i, -1)} disabled={i === 0}>↑</button>
                        <button type="button" className="icon" title="Bajar" onClick={() => moverPaso(i, 1)} disabled={i === f.pasos.length - 1}>↓</button>
                        <button type="button" className="icon" title="Quitar" onClick={() => setF((x) => ({ ...x, pasos: x.pasos.filter((_, j) => j !== i) }))} disabled={f.pasos.length === 1}>✕</button>
                      </div>
                    </div>
                  ))}
                </div>
              </Campo>
              <button type="button" className="btn sm" style={{ marginTop: 10 }} disabled={f.pasos.length >= 50}
                onClick={() => setF((x) => ({ ...x, pasos: [...x.pasos, { accion: '', esperado: '' }] }))}>＋ Agregar paso</button>
            </div>
          </div>
        </div>

        <footer className="modal-f">
          {intento && Object.keys(errores).length > 0 && <span className="error">Corrige los campos marcados en rojo</span>}
          <button type="button" className="btn" onClick={() => (sucio ? setSalir(true) : onClose())}>Cancelar</button>
          <button className="btn primary" disabled={ocupado}>{caso ? 'Guardar cambios' : 'Crear caso de prueba'}</button>
        </footer>
      </form>
      {salir && (
        <Confirmar titulo="¿Salir sin guardar?" peligro si="Salir y descartar" no="Seguir editando"
          texto="Tienes datos ingresados en el formulario. Si sales ahora, perderás toda la información."
          onNo={() => setSalir(false)} onSi={onClose} />
      )}
      {ocupado && <Cargando texto={caso ? 'Guardando cambios…' : 'Creando caso de prueba…'} />}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { api, Catalogos, et, fecha, subirLote } from './api';
import { Campo, Cargando, Confirmar, Personas } from './comp';

interface Props {
  cat: Catalogos;
  usuarioId: string;
  usuarioNombre: string;
  onClose: () => void;
  onCreated: (id: string, aviso?: string) => void;
  prefill?: Partial<IncidenciaPrefill>;  // datos sugeridos (p. ej. desde una ejecución fallida de un caso de prueba)
  origen?: string;                       // texto informativo sobre el origen de los datos sugeridos
}

const MAX_IMG = 50, MAX_ZIP = 5, MB = 1024 * 1024;
const EXT_ZIP = /\.(zip|rar|7z|gz|tgz|tar)$/i;
const esZip = (x: File) => EXT_ZIP.test(x.name);
const esImg = (x: File) => /^(image\/(png|jpe?g|gif|webp)|video\/mp4|application\/pdf)$/.test(x.type);
const tam = (n: number) => (n > MB ? (n / MB).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB');

const LIMITES = {
  titulo: 100, departamento: 50, subdepartamento: 50, modulo: 50, descripcion: 255,
  pasos: 500, resultado_esperado: 255, resultado_actual: 255, entorno: 50, version: 50,
} as const;
const ETIQ: Record<string, string> = {
  titulo: 'Título', departamento: 'Departamento', subdepartamento: 'Subdepartamento', modulo: 'Módulo',
  descripcion: 'Descripción', pasos: 'Paso a paso', resultado_esperado: 'Resultado esperado',
  resultado_actual: 'Resultado actual', entorno: 'Entorno', version: 'Versión / build',
};
const OBLIGATORIOS = ['titulo', 'departamento', 'subdepartamento', 'modulo', 'descripcion', 'pasos', 'resultado_esperado', 'resultado_actual', 'entorno'];

const vacio = {
  tipo: 'bug', titulo: '', cliente_id: '', departamento: '', subdepartamento: '', modulo: '',
  responsable_ids: [] as string[], asignado_ids: [] as string[], severidad: '', prioridad: '',
  descripcion: '', pasos: '', resultado_esperado: '', resultado_actual: '', entorno: '', version: '',
};
type Form = typeof vacio;
export type IncidenciaPrefill = Form;

function validar(f: Form, files: File[]) {
  const e: Record<string, string> = {};
  for (const k of Object.keys(LIMITES) as (keyof typeof LIMITES)[]) {
    const v = (f[k] as string).trim();
    if (OBLIGATORIOS.includes(k) && !v) e[k] = `${ETIQ[k]} es obligatorio`;
    else if (v.length > LIMITES[k]) e[k] = `${ETIQ[k]}: máximo ${LIMITES[k]} caracteres (tienes ${v.length})`;
  }
  if (!f.cliente_id) e.cliente_id = 'Selecciona un cliente';
  if (!f.responsable_ids.length) e.responsable_ids = 'Indica al menos un responsable de la prueba';
  if (!f.severidad) e.severidad = 'Selecciona la severidad';
  if (!f.prioridad) e.prioridad = 'Selecciona la prioridad';
  const zips = files.filter(esZip), imgs = files.filter((x) => !esZip(x));
  if (imgs.length > MAX_IMG) e.evidencias = `Máximo ${MAX_IMG} imágenes (seleccionaste ${imgs.length})`;
  else if (zips.length > MAX_ZIP) e.evidencias = `Máximo ${MAX_ZIP} archivos comprimidos`;
  return e;
}

export default function IncidenciaForm({ cat, usuarioId, usuarioNombre, onClose, onCreated, prefill, origen }: Props) {
  const inicial = useMemo<Form>(() => ({ ...vacio, responsable_ids: [usuarioId], ...prefill }), [usuarioId, prefill]);
  const [f, setF] = useState<Form>(inicial);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [rechazos, setRechazos] = useState('');
  const [intento, setIntento] = useState(false);
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [errSrv, setErrSrv] = useState('');
  const [progreso, setProgreso] = useState<{ texto: string; detalle?: string } | null>(null);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const ahora = useMemo(() => new Date().toISOString(), []);

  const errores = validar(f, files);
  const err = (k: string) => (intento ? errores[k] : undefined);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const tocar = (k: string) => setTocados((p) => ({ ...p, [k]: true }));
  const sucio = JSON.stringify(f) !== JSON.stringify(inicial) || files.length > 0;

  const salir = () => (sucio ? setConfirmarSalida(true) : onClose());

  // Avisar si intenta cerrar la pestaña con datos sin guardar
  useEffect(() => {
    if (!sucio) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [sucio]);

  const agregar = (nuevos: File[]) => {
    const malos: string[] = [];
    const ok = nuevos.filter((x) => {
      if (esZip(x)) { if (x.size > 50 * MB) { malos.push(`${x.name}: supera 50 MB`); return false; } return true; }
      if (!esImg(x)) { malos.push(`${x.name}: tipo no permitido`); return false; }
      if (x.size > 10 * MB) { malos.push(`${x.name}: supera 10 MB`); return false; }
      return true;
    });
    setRechazos(malos.join(' · '));
    setFiles((p) => [...p, ...ok]);
  };

  useEffect(() => {
    const urls = files.map((x) => (x.type.startsWith('image/') ? URL.createObjectURL(x) : ''));
    setPreviews(urls);
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [files]);

  // Pegar capturas desde el portapapeles (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const imgs = Array.from(e.clipboardData?.files || []);
      if (imgs.length) agregar(imgs);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    setErrSrv('');
    if (Object.keys(errores).length) {
      setTimeout(() => cuerpo.current?.querySelector('.campo.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    setProgreso({ texto: 'Guardando incidencia…' });
    let id = '';
    try {
      const { asignado_ids, ...resto } = f;
      const t = (s: string) => s.trim();
      const inc = await api.crear({
        ...resto, titulo: t(f.titulo), departamento: t(f.departamento), subdepartamento: t(f.subdepartamento),
        modulo: t(f.modulo), descripcion: t(f.descripcion), pasos: t(f.pasos),
        resultado_esperado: t(f.resultado_esperado), resultado_actual: t(f.resultado_actual), entorno: t(f.entorno),
        version: t(f.version) || undefined, asignado_ids,
      });
      id = inc.id;
      if (files.length) {
        await subirLote(id, files, (n) => setProgreso({ texto: 'Subiendo evidencias…', detalle: `${n} de ${files.length} archivos` }));
      }
      onCreated(id);
    } catch (x: any) {
      setProgreso(null);
      if (id) onCreated(id, `La incidencia se creó, pero falló la carga de evidencias: ${x.message}. Puedes adjuntarlas desde la tarjeta.`);
      else setErrSrv(x.message);
    }
  };

  const nImg = files.filter((x) => !esZip(x)).length, nZip = files.length - nImg;

  const texto = (k: keyof typeof LIMITES, extra?: { ph?: string; cls?: string; req?: boolean }) => (
    <Campo label={ETIQ[k]} req={extra?.req ?? OBLIGATORIOS.includes(k)} error={err(k)} max={LIMITES[k]} valor={f[k]} className={extra?.cls}>
      <input value={f[k]} onChange={(e) => set(k, e.target.value)} onBlur={() => tocar(k)} placeholder={extra?.ph} autoComplete="off" />
    </Campo>
  );
  const area = (k: keyof typeof LIMITES, rows: number, ph?: string, cls?: string) => (
    <Campo label={ETIQ[k]} req error={err(k)} max={LIMITES[k]} valor={f[k]} className={cls}>
      <textarea rows={rows} value={f[k]} onChange={(e) => set(k, e.target.value)} onBlur={() => tocar(k)} placeholder={ph} />
    </Campo>
  );

  return (
    <div className="overlay full">
      <form className="modal pantalla" onSubmit={enviar} noValidate>
        <header className="modal-h">
          <h2>Nueva incidencia</h2>
          <button type="button" className="icon" onClick={salir} aria-label="Cerrar">✕</button>
        </header>

        <div className="modal-b" ref={cuerpo}>
          {errSrv && <div className="error bar top-err">⚠ {errSrv}</div>}
          {origen && <div className="note okk" style={{ marginTop: 0 }}>{origen}</div>}
          <div className={`grid3 ${intento ? 'con-errores' : ''}`}>
            <div className="full auto-info">
              <span><b>ID:</b> se genera al guardar, correlativo por cliente (ej. INC001 - {cat.clientes.find((c) => c.id === f.cliente_id)?.nombre || 'IPS'})</span>
              <span><b>Registrada por:</b> {usuarioNombre}</span>
              <span><b>Fecha de creación:</b> {fecha(ahora)}</span>
              <span className="muted">(no editables)</span>
            </div>

            <div className="full tipos">
              {cat.enums.tipos.map((t) => (
                <button key={t} type="button" className={`chip tipo-${t} ${f.tipo === t ? 'on' : ''}`} onClick={() => set('tipo', t)}>{et(t)}</button>
              ))}
            </div>

            {texto('titulo', { ph: 'Resumen corto del problema o idea', cls: 'full' })}

            <Campo label="Cliente" req error={err('cliente_id')}>
              <select value={f.cliente_id} onChange={(e) => set('cliente_id', e.target.value)} onBlur={() => tocar('cliente_id')}>
                <option value="">— Seleccionar —</option>
                {cat.clientes.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </Campo>
            {texto('departamento', { ph: 'Ej. Finanzas' })}
            {texto('subdepartamento', { ph: 'Ej. Contabilidad' })}
            {texto('modulo', { ph: 'Ej. Facturación' })}
            {texto('entorno', { ph: 'QA / UAT / Prod · Chrome 130' })}
            {texto('version', { ph: 'ej. 2.4.1 (opcional)', req: false })}

            <Campo label="Responsable(s) de la prueba" req error={err('responsable_ids')}>
              <Personas valor={f.responsable_ids} onChange={(v) => { set('responsable_ids', v); tocar('responsable_ids'); }} opciones={cat.usuarios} invalido={!!err('responsable_ids')} />
            </Campo>
            <Campo label="Asignar a (opcional, uno o más)">
              <Personas valor={f.asignado_ids} onChange={(v) => set('asignado_ids', v)} opciones={cat.usuarios} vacio="Sin asignar" />
            </Campo>
            <div className="row2">
              <Campo label="Severidad" req error={err('severidad')}>
                <select value={f.severidad} onChange={(e) => set('severidad', e.target.value)} onBlur={() => tocar('severidad')}>
                  <option value="">— Seleccionar —</option>
                  {cat.enums.severidades.map((s) => <option key={s} value={s}>{et(s)}</option>)}
                </select>
              </Campo>
              <Campo label="Prioridad" req error={err('prioridad')}>
                <select value={f.prioridad} onChange={(e) => set('prioridad', e.target.value)} onBlur={() => tocar('prioridad')}>
                  <option value="">— Seleccionar —</option>
                  {cat.enums.prioridades.map((s) => <option key={s} value={s}>{et(s)}</option>)}
                </select>
              </Campo>
            </div>

            {area('descripcion', 3, '¿Qué ocurre? ¿Qué se propone?', 'full')}
            {area('pasos', 5, '1. Ingresar a …\n2. Hacer clic en …\n3. Observar …', 'full')}
            <div className="full mitades">
              {area('resultado_esperado', 3)}
              {area('resultado_actual', 3)}
            </div>

            <div className="full">
              <Campo label="Evidencias (opcional)" error={errores.evidencias}>
                <div className="hint">Se recomienda adjuntar capturas de pantalla (también puedes pegarlas con Ctrl+V). Hasta {MAX_IMG} imágenes de 10 MB y {MAX_ZIP} archivos comprimidos (ZIP, RAR, 7Z, GZ, TAR) de 50 MB.</div>
                <div
                  className="drop"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); agregar(Array.from(e.dataTransfer.files)); }}
                >
                  📷 Arrastra archivos aquí o haz clic para seleccionar (PNG, JPG, GIF, WEBP, MP4, PDF, ZIP, RAR, 7Z)
                  <input ref={inputRef} type="file" multiple hidden accept="image/*,video/mp4,application/pdf,.zip,.rar,.7z,.gz,.tgz,.tar"
                    onChange={(e) => { agregar(Array.from(e.target.files || [])); e.target.value = ''; }} />
                </div>
              </Campo>
              {rechazos && <div className="error ev-resumen">⚠ No se agregaron: {rechazos}</div>}
              {files.length > 0 && (
                <>
                  <div className="ev-resumen">{nImg} imágenes/archivos (máx. {MAX_IMG}) · {nZip} comprimidos (máx. {MAX_ZIP})</div>
                  <div className="thumbs">
                    {files.map((x, i) => (
                      <div className="thumb" key={i} title={x.name}>
                        {previews[i] ? <img src={previews[i]} alt={x.name} />
                          : <span className={`file ${esZip(x) ? 'zip' : ''}`}>{esZip(x) ? <><b>🗜</b>{x.name}</> : x.name}</span>}
                        <span className="tam">{tam(x.size)}</span>
                        <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label="Quitar">✕</button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <footer className="modal-f">
          {intento && Object.keys(errores).length > 0 && <span className="error">Corrige los {Object.keys(errores).length} campos marcados en rojo</span>}
          <button type="button" className="btn" onClick={salir}>Cancelar</button>
          <button className="btn primary" disabled={!!progreso}>Crear incidencia</button>
        </footer>
      </form>

      {confirmarSalida && (
        <Confirmar
          titulo="¿Salir sin guardar?" peligro si="Salir y descartar" no="Seguir editando"
          texto="Tienes datos ingresados en el formulario. Si sales ahora, perderás toda la información."
          onNo={() => setConfirmarSalida(false)} onSi={onClose}
        />
      )}
      {progreso && <Cargando texto={progreso.texto} detalle={progreso.detalle} />}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { avisarCarga, carga, onCarga, Ref } from './api';

/** Modal de carga: llave y tuerca girando mientras se espera que termine el proceso. */
export function Cargando({ texto = 'Procesando…', detalle, global }: { texto?: string; detalle?: string; global?: boolean }) {
  // Un modal de carga propio (con su texto) oculta el modal global para no duplicarlos
  useEffect(() => {
    if (global) return;
    carga.locales++; avisarCarga();
    return () => { carga.locales--; avisarCarga(); };
  }, [global]);
  return (
    <div className="cargando-ov" role="status" aria-live="polite">
      <div className="cargando-box">
        <div className="taller">
          <span className="engranaje">⚙️</span>
          <span className="llave">🔧</span>
        </div>
        <b>{texto}</b>
        {detalle && <small>{detalle}</small>}
      </div>
    </div>
  );
}

/** Modal de carga global: aparece en cualquier carga o cambio que haga el sitio. */
export function CargandoGlobal() {
  const [, redibujar] = useState(0);
  const [tarde, setTarde] = useState(false);
  useEffect(() => onCarga(() => redibujar((n) => n + 1)), []);
  const hayGet = carga.get > 0;
  useEffect(() => {
    if (!hayGet) { setTarde(false); return; }
    const t = setTimeout(() => setTarde(true), 350); // las lecturas rapidas no parpadean
    return () => clearTimeout(t);
  }, [hayGet]);
  if (carga.locales > 0) return null;
  if (carga.otro > 0) return <Cargando global texto={carga.texto} />;
  if (hayGet && tarde) return <Cargando global texto="Cargando…" />;
  return null;
}

const ICONOS: Record<string, string> = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  list: 'M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1zM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12h6M9 16h6',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  building: 'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3',
  users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3M7.5 15h9',
  rocket: 'M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2M12 15l-3-3a22 22 0 0 1 2-4 12 12 0 0 1 11-6c0 3-1 8-6 12a22 22 0 0 1-4 1zM9 12H4s.5-3 2-4c1.5-1 5 0 5 0M12 15v5s3-.5 4-2c1-1.5 0-5 0-5',
  plus: 'M12 5v14M5 12h14',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  bug: 'M8 9h8v7a4 4 0 0 1-8 0zM12 9V5M9 5h6M3 12h5M16 12h5M4 19l4-2M20 19l-4-2M4 6l4 3M20 6l-4 3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6',
  power: 'M12 3v9M18.4 6.6a9 9 0 1 1-12.8 0',
  check: 'M20 6L9 17l-5-5',
  key: 'M21 2l-2 2M11.4 11.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zM11.4 11.6L19 4M15.5 7.5l3 3L22 7l-3-3',
  unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.5-2',
  x: 'M18 6L6 18M6 6l12 12',
  colapsar: 'M11 17l-5-5 5-5M18 17l-5-5 5-5',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  palette: 'M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 22zM7.5 11.5h.01M10.5 7.5h.01M15.5 7.5h.01',
};

/** Icono de trazo simple (reemplaza a los emojis del menu). */
export function Icon({ n }: { n: string }) {
  return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONOS[n] || ICONOS.list} /></svg>;
}

/** Boton de icono con texto de ayuda al pasar el mouse (tambien lo leen los lectores de pantalla). */
export function IconBtn({ icono, tip, onClick, tono, disabled, type = 'button' }: {
  icono: string; tip: string; onClick?: () => void; tono?: 'danger' | 'ok' | 'primary'; disabled?: boolean; type?: 'button' | 'submit';
}) {
  return (
    <span className="ibtn-w" data-tip={tip}>
      <button type={type} className={`ibtn ${tono || ''}`} onClick={onClick} disabled={disabled} aria-label={tip}>
        <Icon n={icono} />
      </button>
    </span>
  );
}

/** Confirmacion propia (reemplaza confirm() del navegador). */
export function Confirmar({
  titulo, texto, si, no, peligro, onSi, onNo,
}: { titulo: string; texto: string; si: string; no: string; peligro?: boolean; onSi: () => void; onNo: () => void }) {
  return (
    <div className="overlay conf-ov" style={{ zIndex: 200, alignItems: 'center' }}>
      <div className="modal small" role="alertdialog" aria-modal="true">
        <header className="modal-h"><h2>{titulo}</h2></header>
        <div className="modal-b"><p>{texto}</p></div>
        <footer className="modal-f">
          <button type="button" className="btn" onClick={onNo}>{no}</button>
          <button type="button" className={`btn ${peligro ? 'danger' : 'primary'}`} onClick={onSi}>{si}</button>
        </footer>
      </div>
    </div>
  );
}

/** Campo con etiqueta, contador de caracteres y error en rojo ENCIMA del control. */
export function Campo({
  label, req, error, max, valor, className = '', children,
}: { label: string; req?: boolean; error?: string; max?: number; valor?: string; className?: string; children: React.ReactNode }) {
  const n = valor?.length ?? 0;
  return (
    <div className={`campo ${error ? 'invalid' : ''} ${className}`} data-campo>
      <div className="lab">
        <span>{label}{req && <b className="req"> *</b>}</span>
        {max != null && <span className={`cnt ${n > max ? 'over' : ''}`}>{n}/{max}</span>}
      </div>
      <div className="err-slot">{error && <div className="err" role="alert" title={error}>⚠ {error}</div>}</div>
      {children}
    </div>
  );
}

/** Seleccion de una o mas personas. */
export function Personas({
  valor, onChange, opciones, invalido, vacio = 'Seleccionar…',
}: { valor: string[]; onChange: (v: string[]) => void; opciones: Ref[]; invalido?: boolean; vacio?: string }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cerrar = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);
  const sel = opciones.filter((o) => valor.includes(o.id));
  const alternar = (id: string) => onChange(valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id]);
  return (
    <div className="personas" ref={ref}>
      <button type="button" className={`personas-b ${invalido ? 'bad' : ''}`} onClick={() => setAbierto((a) => !a)}>
        {sel.length
          ? sel.map((p) => <span key={p.id} className="pchip">{p.nombre}</span>)
          : <span className="ph">{vacio}</span>}
        <i>▾</i>
      </button>
      {abierto && (
        <div className="personas-l">
          {opciones.map((o) => (
            <label key={o.id} className="check">
              <input type="checkbox" checked={valor.includes(o.id)} onChange={() => alternar(o.id)} /> {o.nombre}
            </label>
          ))}
          {!opciones.length && <span className="muted">Sin usuarios disponibles</span>}
        </div>
      )}
    </div>
  );
}

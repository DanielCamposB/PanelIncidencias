import { useCallback, useEffect, useRef, useState } from 'react';
import { api, Catalogos, et, guardarTokens, hayTokens, onSesionExpirada, Perfil } from './api';
import Login from './Login';
import IncidenciaForm from './IncidenciaForm';
import Casos from './pages/Casos';
import IncidenciaDetalle from './IncidenciaDetalle';
import Inicio from './pages/Inicio';
import Incidencias from './pages/Incidencias';
import Dashboard from './pages/Dashboard';
import Informes from './pages/Informes';
import Equipo from './pages/Equipo';
import Clientes from './pages/Clientes';
import { Ctx } from './ui';
import { Icon } from './comp';
import { ACENTOS, guardarTema, leerTema, Modo, Tema } from './tema';

type Pagina = 'inicio' | 'incidencias' | 'dashboard' | 'informes' | 'clientes' | 'equipo' | 'casos' | 'releases';
const NAV: { id: Pagina; icono: string; texto: string; solo?: 'admin'; pronto?: boolean }[] = [
  { id: 'inicio', icono: 'home', texto: 'Inicio' },
  { id: 'incidencias', icono: 'list', texto: 'Incidencias' },
  { id: 'dashboard', icono: 'chart', texto: 'KPI y dashboard' },
  { id: 'informes', icono: 'file', texto: 'Informes' },
  { id: 'clientes', icono: 'building', texto: 'Clientes', solo: 'admin' },
  { id: 'equipo', icono: 'users', texto: 'Equipo', solo: 'admin' },
  { id: 'casos', icono: 'flask', texto: 'Casos de prueba', pronto: true },
  { id: 'releases', icono: 'rocket', texto: 'Releases / regresión', pronto: true },
];

export default function App() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(hayTokens());

  const salir = useCallback(() => { guardarTokens(null); setPerfil(null); }, []);
  useEffect(() => { onSesionExpirada(() => setPerfil(null)); }, []);
  useEffect(() => {
    if (!hayTokens()) return;
    api.me().then(setPerfil).catch(() => guardarTokens(null)).finally(() => setCargando(false));
  }, []);

  if (cargando) return <div className="cargando">Cargando…</div>;
  if (!perfil) return <Login onOk={setPerfil} />;
  return <Shell perfil={perfil} onSalir={salir} onPerfil={setPerfil} />;
}

function Shell({ perfil, onSalir, onPerfil }: { perfil: Perfil; onSalir: () => void; onPerfil: (p: Perfil) => void }) {
  const [cat, setCat] = useState<Catalogos | null>(null);
  const [pagina, setPagina] = useState<Pagina>(() => {
    const h = location.hash.slice(1) as Pagina;
    return NAV.some((n) => n.id === h && !n.pronto) ? h : 'inicio'; // los modulos «pronto» no se abren por URL
  });
  const [version, setVersion] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const [miPerfil, setMiPerfil] = useState(false);
  const [menu, setMenu] = useState(false);
  const [colapsado, setColapsado] = useState(() => localStorage.getItem('pi-menu') === 'colapsado');
  const [apariencia, setApariencia] = useState<HTMLElement | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const puedeEditar = perfil.rol === 'admin' || perfil.rol === 'editor';
  const refrescar = () => setVersion((v) => v + 1);
  const aviso = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3000); };
  const alternarMenu = () => setColapsado((c) => { localStorage.setItem('pi-menu', c ? 'expandido' : 'colapsado'); return !c; });
  const ir = (p: Pagina) => { setPagina(p); location.hash = p; setMenu(false); };

  useEffect(() => { api.catalogos().then(setCat).catch((e) => setError(e.message)); }, [version]);

  const ctx: Ctx | null = cat && { cat, perfil, puedeEditar, abrir: setAbierta, version, nueva: () => setNueva(true) };
  const item = NAV.find((n) => n.id === pagina);
  const permitido = !item?.solo || perfil.rol === 'admin';

  return (
    <div className={`shell ${colapsado ? 'colapsado' : ''}`}>
      <header className="mtop">
        <button className="btn" onClick={() => setMenu(true)} aria-label="Abrir menú"><Icon n="menu" /></button>
        <b>Panel de Incidencias</b>
        {puedeEditar && <button className="btn primary" onClick={() => setNueva(true)} disabled={!cat}><Icon n="plus" /> Registrar</button>}
      </header>
      <div className={`backdrop ${menu ? 'on' : ''}`} onClick={() => setMenu(false)} />
      <aside className={`sidebar ${menu ? 'abierto' : ''}`}>
        <div className="brand">
          <span className="logo"><Icon n="bug" /></span><div className="brand-t">Panel de Incidencias<small>Control interno QA</small></div>
          <button className="icon-w colapsar" onClick={alternarMenu} title={colapsado ? 'Expandir menú' : 'Contraer menú'} aria-label={colapsado ? 'Expandir menú' : 'Contraer menú'} aria-expanded={!colapsado}><Icon n="colapsar" /></button>
        </div>

        {puedeEditar ? (
          <button className="cta-side" onClick={() => { setNueva(true); setMenu(false); }} disabled={!cat} title={colapsado ? 'Registrar incidencia' : undefined}>
            <Icon n="plus" /> <span className="txt">Registrar incidencia</span>
          </button>
        ) : <div className="solo-lectura" title={colapsado ? 'Perfil de solo lectura' : undefined}><Icon n="eye" /> <span className="txt">Perfil de solo lectura</span></div>}

        <nav>
          {NAV.filter((n) => !n.solo || perfil.rol === n.solo).map((n) => (
            <button key={n.id} className={`nav ${pagina === n.id ? 'on' : ''}`} disabled={n.pronto} onClick={() => ir(n.id)} title={colapsado ? n.texto + (n.pronto ? ' (pronto)' : '') : undefined}>
              <Icon n={n.icono} /><span className="txt">{n.texto}</span>{n.pronto && <em>pronto</em>}
            </button>
          ))}
        </nav>

        <div className="user">
          <div className="avatar" title={colapsado ? perfil.nombre : undefined}>{perfil.nombre[0]?.toUpperCase()}</div>
          <div className="user-i"><b>{perfil.nombre}</b><span className={`rol rol-${perfil.rol}`}>{et(perfil.rol)}</span></div>
          <div className="user-b">
            <button className={`icon-w ${apariencia ? 'on' : ''}`} onClick={(e) => { const b = e.currentTarget; setApariencia((a) => (a ? null : b)); }} title="Apariencia: colores y modo nocturno" aria-label="Apariencia"><Icon n="palette" /></button>
            <button className="icon-w" onClick={() => setMiPerfil(true)} title="Mi perfil"><Icon n="user" /></button>
            <button className="icon-w" onClick={onSalir} title="Cerrar sesión"><Icon n="logout" /></button>
          </div>
        </div>
      </aside>

      <main className="contenido">
        <div className="contenido-in">
        {error && <div className="error bar">⚠ {error} — verifica que el backend esté corriendo y que <code>backend/.env</code> esté configurado.</div>}
        {!ctx ? <p className="muted">Cargando…</p> : !permitido ? <p className="note bad">No tienes permiso para ver este módulo.</p> : (
          <>
            {pagina === 'inicio' && <Inicio {...ctx} />}
            {pagina === 'incidencias' && <Incidencias {...ctx} />}
            {pagina === 'dashboard' && <Dashboard {...ctx} />}
            {pagina === 'informes' && <Informes {...ctx} />}
            {pagina === 'clientes' && <Clientes {...ctx} onCambio={refrescar} />}
            {pagina === 'equipo' && <Equipo {...ctx} />}
            {pagina === 'casos' && <Casos {...ctx} />}
          </>
        )}
        </div>
      </main>

      {nueva && cat && (
        <IncidenciaForm cat={cat} usuarioId={perfil.id} usuarioNombre={perfil.nombre} onClose={() => setNueva(false)}
          onCreated={(id, msg) => { setNueva(false); refrescar(); setAbierta(id); aviso(msg || 'Incidencia registrada'); }} />
      )}
      {abierta && cat && (
        <IncidenciaDetalle id={abierta} cat={cat} usuarioId={perfil.id} onClose={() => setAbierta(null)} onChanged={refrescar} />
      )}
      {miPerfil && <MiPerfil perfil={perfil} cargos={cat?.cargos} onClose={() => setMiPerfil(false)} onSaved={(p) => { onPerfil(p); setMiPerfil(false); aviso('Perfil actualizado'); }} />}
      {apariencia && <Apariencia ancla={apariencia} onClose={() => setApariencia(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

const MODOS: [Modo, string, string][] = [['claro', 'sun', 'Claro'], ['oscuro', 'moon', 'Oscuro'], ['sistema', 'monitor', 'Sistema']];

/** Panel flotante junto a la barra lateral para elegir modo (claro/oscuro/sistema) y combinacion de colores. */
function Apariencia({ ancla, onClose }: { ancla: HTMLElement; onClose: () => void }) {
  const [t, setT] = useState<Tema>(leerTema);
  const ref = useRef<HTMLDivElement>(null);
  const cambiar = (p: Partial<Tema>) => { const n = { ...t, ...p }; setT(n); guardarTema(n); };
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !ancla.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [ancla, onClose]);
  const r = ancla.getBoundingClientRect();
  const sb = (ancla.closest('.sidebar') || ancla).getBoundingClientRect();
  const pos = { left: Math.max(8, Math.min(sb.right + 10, window.innerWidth - 300)), bottom: Math.max(8, window.innerHeight - r.bottom) };
  return (
    <div className="pop-tema" ref={ref} style={pos} role="dialog" aria-label="Apariencia">
      <h4>Apariencia</h4>
      <span className="pop-l">Modo</span>
      <div className="seg modos">
        {MODOS.map(([m, ic, txt]) => (
          <button key={m} type="button" className={t.modo === m ? 'on' : ''} onClick={() => cambiar({ modo: m })}><Icon n={ic} />{txt}</button>
        ))}
      </div>
      <span className="pop-l">Colores</span>
      <div className="acentos">
        {ACENTOS.map((a) => (
          <button key={a.id} type="button" className={t.acento === a.id ? 'on' : ''} onClick={() => cambiar({ acento: a.id })} aria-pressed={t.acento === a.id}>
            <i style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }}>{t.acento === a.id && <Icon n="check" />}</i>{a.nombre}
          </button>
        ))}
      </div>
      <small className="muted">Se guarda en este navegador.</small>
    </div>
  );
}

function MiPerfil({ perfil, cargos, onClose, onSaved }: { perfil: Perfil; cargos?: string[]; onClose: () => void; onSaved: (p: Perfil) => void }) {
  const [f, setF] = useState({
    nombres: perfil.nombres || '', apellido_paterno: perfil.apellido_paterno || '', apellido_materno: perfil.apellido_materno || '',
    cargo: perfil.cargo || '', vertical: perfil.vertical || '', telefono: perfil.telefono || '',
  });
  const [err, setErr] = useState('');
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={async (e) => { e.preventDefault(); try { onSaved(await api.actualizarMiPerfil(f)); } catch (x: any) { setErr(x.message); } }}>
        <header className="modal-h"><h2>Mi perfil</h2><button type="button" className="icon" onClick={onClose}>✕</button></header>
        <div className="modal-b grid2">
          <label>Nombres<input value={f.nombres} onChange={(e) => set('nombres', e.target.value)} /></label>
          <label>Apellido paterno<input value={f.apellido_paterno} onChange={(e) => set('apellido_paterno', e.target.value)} /></label>
          <label>Apellido materno<input value={f.apellido_materno} onChange={(e) => set('apellido_materno', e.target.value)} /></label>
          <label>Cargo
            <select value={f.cargo} onChange={(e) => set('cargo', e.target.value)}>
              <option value="">— Sin cargo —</option>
              {[...(cargos || []), ...(f.cargo && !(cargos || []).includes(f.cargo) ? [f.cargo] : [])].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Vertical / área<input value={f.vertical} onChange={(e) => set('vertical', e.target.value)} /></label>
          <label>Teléfono<input value={f.telefono} onChange={(e) => set('telefono', e.target.value)} /></label>
          <p className="muted full">Correo: {perfil.email} · Perfil: {et(perfil.rol)}</p>
        </div>
        <footer className="modal-f">{err && <span className="error">{err}</span>}<button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary">Guardar</button></footer>
      </form>
    </div>
  );
}

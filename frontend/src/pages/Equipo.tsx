import { useEffect, useState } from 'react';
import { api, Cargo, et, Miembro, PW_RULES, PW_TXT, pwFaltan } from '../api';
import { Ctx } from '../ui';
import { Campo, Confirmar, IconBtn } from '../comp';

const PERFILES = ['admin', 'editor', 'viewer'] as const;
const PERFIL_TXT: Record<string, string> = {
  admin: 'Todos los permisos, incluida la gestión del equipo y los clientes.',
  editor: 'Registra incidencias; edita y elimina solo las suyas; comenta, cambia estados y genera informes.',
  viewer: 'Ve todo; no puede realizar acciones.',
};

type Conf = { titulo: string; texto: string; si: string; accion: () => void };

/** Estado del integrante con color: verde activo, rojo desactivado, ámbar bloqueado, gris pendiente. */
export function EstadoMiembro({ m }: { m: Miembro }) {
  if (!m.activo) return <span className="estado st-off">Desactivado</span>;
  if (m.locked) return <span className="estado st-lock">Bloqueado</span>;
  if (m.rol === 'pending') return <span className="estado st-pend">Pendiente</span>;
  return <span className="estado st-on">Activo</span>;
}

export default function Equipo({ perfil, version }: Ctx) {
  const [lista, setLista] = useState<Miembro[]>([]);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [sinCargos, setSinCargos] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [editando, setEditando] = useState<Miembro | null>(null);
  const [pwDe, setPwDe] = useState<Miembro | null>(null);
  const [cargoForm, setCargoForm] = useState<Cargo | 'nuevo' | null>(null);
  const [conf, setConf] = useState<Conf | null>(null);
  const [q, setQ] = useState('');

  const cargar = async () => {
    try {
      const [m, c] = await Promise.all([api.equipo(), api.cargos().catch((e) => { setSinCargos(e.message); return null; })]);
      setLista(m); setError('');
      if (c) { setCargos(c); setSinCargos(''); }
    } catch (e: any) { setError(e.message); }
  };
  useEffect(() => { cargar(); }, [version]);

  const ok = (m: string) => { setAviso(m); setTimeout(() => setAviso(''), 3500); };
  const accion = async (fn: () => Promise<unknown>, msg?: string) => {
    setError('');
    try { await fn(); await cargar(); if (msg) ok(msg); } catch (e: any) { setError(e.message); }
  };
  const visibles = lista.filter((m) => (m.nombre + m.email + (m.cargo || '')).toLowerCase().includes(q.toLowerCase()));
  const pendientes = lista.filter((m) => m.rol === 'pending').length;
  const nombresCargo = cargos.map((c) => c.nombre);

  return (
    <>
      <div className="page-h">
        <div><h1>Equipo</h1><p className="muted">Personas que ingresan al panel, su cargo en el equipo y su perfil de acceso.</p></div>
        <div className="page-h-r"><button className="btn primary" onClick={() => setNuevo(true)}>＋ Nuevo integrante</button></div>
      </div>

      {error && <div className="error bar">⚠ {error}</div>}
      {aviso && <div className="note okk">✔ {aviso}</div>}

      {/* ---------- Integrantes ---------- */}
      <section className="seccion">
        <div className="sec-h">
          <div><h2>Integrantes</h2><p className="muted">El perfil de acceso define qué puede hacer cada persona en el panel.</p></div>
          <input className="sec-buscar" placeholder="Buscar integrante…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {pendientes > 0 && <div className="note warn">⏳ Hay {pendientes} solicitud(es) de acceso pendiente(s). Asígnales un perfil para autorizarlas.</div>}
        <div className="tabla-wrap">
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Correo</th><th>Cargo</th><th>Vertical</th><th>Perfil de acceso</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {visibles.map((m) => {
                const yo = m.id === perfil.id;
                return (
                  <tr key={m.id} className="sinclick">
                    <td className="nowrap">{m.nombre}{yo && <span className="tag"> tú</span>}</td>
                    <td>{m.email}</td>
                    <td>{m.cargo || <span className="muted">—</span>}</td>
                    <td>{m.vertical || <span className="muted">—</span>}</td>
                    <td>
                      <select value={m.rol} disabled={yo} aria-label={`Perfil de ${m.nombre}`}
                        onChange={(e) => accion(() => api.editarMiembro(m.id, { rol: e.target.value }), `Perfil de ${m.nombre} actualizado`)}>
                        {m.rol === 'pending' && <option value="pending">Pendiente</option>}
                        {PERFILES.map((r) => <option key={r} value={r}>{et(r)}</option>)}
                      </select>
                    </td>
                    <td><EstadoMiembro m={m} /></td>
                    <td className="acc-col">
                      <div className="acc-iconos">
                        {m.locked && <IconBtn icono="unlock" tono="ok" tip="Desbloquear cuenta" onClick={() => accion(() => api.desbloquear(m.id), 'Cuenta desbloqueada')} />}
                        <IconBtn icono="edit" tip="Editar datos" onClick={() => setEditando(m)} />
                        <IconBtn icono="key" tip="Asignar nueva contraseña (también desbloquea)" onClick={() => setPwDe(m)} />
                        <IconBtn icono="power" tono={m.activo ? undefined : 'ok'} disabled={yo}
                          tip={yo ? 'No puedes desactivar tu propia cuenta' : m.activo ? 'Desactivar (no podrá ingresar; se conserva todo)' : 'Activar'}
                          onClick={() => accion(() => api.editarMiembro(m.id, { activo: !m.activo }), m.activo ? 'Integrante desactivado' : 'Integrante activado')} />
                        <IconBtn icono="trash" tono="danger" disabled={yo}
                          tip={yo ? 'No puedes eliminar tu propia cuenta' : 'Eliminar integrante'}
                          onClick={() => setConf({
                            titulo: 'Eliminar integrante', si: 'Eliminar definitivamente',
                            texto: `¿Eliminar a ${m.nombre} (${m.email})? Se borra su cuenta de acceso y no se puede deshacer. Las incidencias, casos y comentarios que registró se conservan, pero quedan sin autor. Si solo quieres impedir que ingrese, usa «Desactivar».`,
                            accion: () => accion(() => api.eliminarMiembro(m.id), 'Integrante eliminado'),
                          })} />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visibles.length && <tr className="sinclick"><td colSpan={7} className="muted center">Sin integrantes</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- Cargos ---------- */}
      <section className="seccion">
        <div className="sec-h">
          <div><h2>Cargos del equipo</h2><p className="muted">Lista de cargos para asignar a los integrantes (ej. QA, Analista QA, Líder QA).</p></div>
          <button className="btn" onClick={() => setCargoForm('nuevo')} disabled={!!sinCargos}>＋ Nuevo cargo</button>
        </div>
        {sinCargos && <div className="note warn">No se pudieron cargar los cargos: {sinCargos}</div>}
        <div className="tabla-wrap">
          <table className="tabla">
            <thead><tr><th>Cargo</th><th>Descripción</th><th>Integrantes</th><th></th></tr></thead>
            <tbody>
              {cargos.map((c) => (
                <tr key={c.id} className="sinclick">
                  <td className="nowrap"><b>{c.nombre}</b></td>
                  <td>{c.descripcion || <span className="muted">—</span>}</td>
                  <td>{c.n_miembros}</td>
                  <td className="acc-col">
                    <div className="acc-iconos">
                      <IconBtn icono="edit" tip="Editar cargo" onClick={() => setCargoForm(c)} />
                      <IconBtn icono="trash" tono="danger" disabled={c.n_miembros > 0}
                        tip={c.n_miembros ? `No se puede eliminar: lo tienen ${c.n_miembros} integrante(s). Cámbiales el cargo primero.` : 'Eliminar cargo'}
                        onClick={() => setConf({
                          titulo: 'Eliminar cargo', si: 'Eliminar',
                          texto: `¿Eliminar el cargo «${c.nombre}»? No se puede deshacer.`,
                          accion: () => accion(() => api.eliminarCargo(c.id), 'Cargo eliminado'),
                        })} />
                    </div>
                  </td>
                </tr>
              ))}
              {!cargos.length && !sinCargos && <tr className="sinclick"><td colSpan={4} className="muted center">Aún no hay cargos. Crea el primero con «＋ Nuevo cargo».</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {nuevo && <MiembroForm cargos={nombresCargo} onClose={() => setNuevo(false)} onOk={() => { setNuevo(false); cargar(); ok('Integrante creado'); }} />}
      {editando && <MiembroForm m={editando} esYo={editando.id === perfil.id} cargos={nombresCargo}
        onClose={() => setEditando(null)} onOk={() => { setEditando(null); cargar(); ok('Integrante actualizado'); }} />}
      {pwDe && <CambiarPw m={pwDe} onClose={() => setPwDe(null)} />}
      {cargoForm && <CargoForm cargo={cargoForm === 'nuevo' ? undefined : cargoForm} onClose={() => setCargoForm(null)}
        onOk={(msg) => { setCargoForm(null); cargar(); ok(msg); }} />}
      {conf && <Confirmar titulo={conf.titulo} texto={conf.texto} si={conf.si} no="Cancelar" peligro
        onNo={() => setConf(null)} onSi={() => { const a = conf.accion; setConf(null); a(); }} />}
    </>
  );
}

/** Alta o edición de un integrante. */
function MiembroForm({ m, esYo, cargos, onClose, onOk }: {
  m?: Miembro; esYo?: boolean; cargos: string[]; onClose: () => void; onOk: () => void;
}) {
  const [f, setF] = useState({
    nombres: m?.nombres || '', apellido_paterno: m?.apellido_paterno || '', apellido_materno: m?.apellido_materno || '',
    cargo: m?.cargo || '', vertical: m?.vertical || '', telefono: m?.telefono || '',
    email: m?.email || '', password: '', rol: m ? m.rol : 'editor',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  // Si el integrante tiene un cargo que ya no está en la lista, se conserva como opción
  const opcionesCargo = f.cargo && !cargos.includes(f.cargo) ? [...cargos, f.cargo] : cargos;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!f.nombres.trim() || !f.apellido_paterno.trim()) return setErr('Nombres y apellido paterno son obligatorios.');
    if (!m) {
      const falta = pwFaltan(f.password);
      if (falta.length) return setErr('La contraseña debe tener ' + falta.map((k) => PW_TXT[k]).join(', ') + '.');
    }
    const datos: Record<string, string> = {};
    for (const k of ['nombres', 'apellido_paterno', 'apellido_materno', 'cargo', 'vertical', 'telefono']) {
      const v = (f as any)[k].trim();
      if (v || m) datos[k] = v;   // al editar, un campo vacío borra el dato
    }
    if (!esYo && f.rol !== m?.rol) datos.rol = f.rol;
    setBusy(true);
    try {
      if (m) await api.editarMiembro(m.id, datos);
      else await api.crearMiembro({ ...datos, rol: f.rol, email: f.email.trim(), password: f.password });
      onOk();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={enviar}>
        <header className="modal-h"><h2>{m ? `Editar integrante · ${m.nombre}` : 'Nuevo integrante'}</h2><button type="button" className="icon" onClick={onClose}>✕</button></header>
        <div className="modal-b grid2">
          <label>Nombres *<input value={f.nombres} onChange={(e) => set('nombres', e.target.value)} maxLength={80} required /></label>
          <label>Apellido paterno *<input value={f.apellido_paterno} onChange={(e) => set('apellido_paterno', e.target.value)} maxLength={80} required /></label>
          <label>Apellido materno<input value={f.apellido_materno} onChange={(e) => set('apellido_materno', e.target.value)} maxLength={80} /></label>
          <label>Cargo
            <select value={f.cargo} onChange={(e) => set('cargo', e.target.value)}>
              <option value="">— Sin cargo —</option>
              {opcionesCargo.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Vertical / área<input value={f.vertical} onChange={(e) => set('vertical', e.target.value)} maxLength={80} /></label>
          <label>Teléfono<input value={f.telefono} onChange={(e) => set('telefono', e.target.value)} maxLength={30} /></label>
          {m
            ? <label>Correo<input value={f.email} disabled title="El correo es la cuenta de acceso y no se cambia aquí" /></label>
            : <label>Correo *<input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} required autoComplete="off" /></label>}
          <label>Perfil de acceso
            <select value={f.rol} onChange={(e) => set('rol', e.target.value)} disabled={esYo}>
              {f.rol === 'pending' && <option value="pending">Pendiente</option>}
              {PERFILES.map((r) => <option key={r} value={r}>{et(r)}</option>)}
            </select>
          </label>
          {!m && (
            <>
              <label className="full">Contraseña temporal *
                <input type="text" value={f.password} onChange={(e) => set('password', e.target.value)} required autoComplete="new-password" />
              </label>
              <ul className="rules full">{Object.keys(PW_RULES).map((k) => <li key={k} className={PW_RULES[k](f.password) ? 'ok' : ''}>{PW_TXT[k]}</li>)}</ul>
            </>
          )}
          <p className="muted full">
            {esYo ? 'No puedes cambiar tu propio perfil de acceso. ' : PERFIL_TXT[f.rol] ? `${et(f.rol)}: ${PERFIL_TXT[f.rol]} ` : ''}
            {!cargos.length && 'Aún no hay cargos: créalos en «Cargos del equipo». '}
            {!m && 'Entrégale la contraseña por un canal seguro; podrá cambiarla con «Olvidé mi contraseña».'}
          </p>
        </div>
        <footer className="modal-f">
          {err && <span className="error">{err}</span>}
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Guardando…' : m ? 'Guardar cambios' : 'Crear integrante'}</button>
        </footer>
      </form>
    </div>
  );
}

/** Alta o edición de un cargo. */
function CargoForm({ cargo, onClose, onOk }: { cargo?: Cargo; onClose: () => void; onOk: (msg: string) => void }) {
  const [f, setF] = useState({ nombre: cargo?.nombre || '', descripcion: cargo?.descripcion || '' });
  const [intento, setIntento] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const errores: Record<string, string> = {};
  if (!f.nombre.trim()) errores.nombre = 'El nombre es obligatorio';
  else if (f.nombre.trim().length > 80) errores.nombre = 'Máximo 80 caracteres';
  if (f.descripcion.length > 255) errores.descripcion = 'Máximo 255 caracteres';
  const e = (k: string) => (intento ? errores[k] : undefined);
  const renombra = !!cargo && cargo.n_miembros > 0 && f.nombre.trim() !== cargo.nombre;

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault(); setIntento(true); setErr('');
    if (Object.keys(errores).length) return;
    const d = { nombre: f.nombre.trim(), descripcion: f.descripcion.trim() };
    setBusy(true);
    try {
      if (cargo) await api.editarCargo(cargo.id, d); else await api.crearCargo(d);
      onOk(cargo ? 'Cargo actualizado' : 'Cargo creado');
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <div className="overlay" onMouseDown={(x) => x.target === x.currentTarget && onClose()}>
      <form className="modal small" onSubmit={guardar} noValidate>
        <header className="modal-h"><h2>{cargo ? `Editar cargo · ${cargo.nombre}` : 'Nuevo cargo'}</h2><button type="button" className="icon" onClick={onClose}>✕</button></header>
        <div className={`modal-b form-col ${intento ? 'con-errores' : ''}`}>
          <Campo label="Nombre del cargo" req error={e('nombre')} max={80} valor={f.nombre}>
            <input value={f.nombre} onChange={(x) => setF((p) => ({ ...p, nombre: x.target.value }))} placeholder="Ej. Analista QA" autoFocus />
          </Campo>
          <Campo label="Descripción" error={e('descripcion')} max={255} valor={f.descripcion}>
            <textarea rows={3} value={f.descripcion} onChange={(x) => setF((p) => ({ ...p, descripcion: x.target.value }))} placeholder="Funciones del cargo (opcional)" />
          </Campo>
          {renombra && <div className="note warn">Los {cargo!.n_miembros} integrante(s) con este cargo pasarán a mostrar el nombre nuevo.</div>}
        </div>
        <footer className="modal-f">
          {err && <span className="error">{err}</span>}
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Guardando…' : cargo ? 'Guardar cambios' : 'Crear cargo'}</button>
        </footer>
      </form>
    </div>
  );
}

function CambiarPw({ m, onClose }: { m: Miembro; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);
  const guardar = async () => {
    const f = pwFaltan(pw);
    if (f.length) return setErr('Debe tener ' + f.map((k) => PW_TXT[k]).join(', ') + '.');
    try { await api.passwordMiembro(m.id, pw); setOk(true); setErr(''); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal small">
        <header className="modal-h"><h2>Nueva contraseña · {m.nombre}</h2><button className="icon" onClick={onClose}>✕</button></header>
        <div className="modal-b">
          <label>Contraseña<input type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" /></label>
          <ul className="rules">{Object.keys(PW_RULES).map((k) => <li key={k} className={PW_RULES[k](pw) ? 'ok' : ''}>{PW_TXT[k]}</li>)}</ul>
          {err && <p className="error">{err}</p>}
          {ok && <p className="okk-txt">✔ Contraseña actualizada y cuenta desbloqueada.</p>}
        </div>
        <footer className="modal-f"><button className="btn" onClick={onClose}>Cerrar</button><button className="btn primary" onClick={guardar}>Guardar</button></footer>
      </div>
    </div>
  );
}

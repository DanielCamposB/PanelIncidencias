import { useState } from 'react';
import { api, ApiError, guardarTokens, Perfil, PW_RULES, PW_TXT, pwFaltan } from './api';

type Modo = 'login' | 'signup' | 'reset' | 'code' | 'newpw';
const TITULOS: Record<Modo, [string, string]> = {
  login: ['Ingresa a tu cuenta', 'Control interno de incidencias, mejoras y sugerencias de QA.'],
  signup: ['Crea tu cuenta', 'Tu acceso quedará en espera hasta que un administrador lo autorice.'],
  reset: ['Recupera tu contraseña', 'Te enviaremos un código de verificación a tu correo.'],
  code: ['Escribe el código', 'Revisa tu correo (y la carpeta de spam).'],
  newpw: ['Nueva contraseña', 'Elige una contraseña segura.'],
};
const CTA: Record<Modo, string> = {
  login: 'Ingresar', signup: 'Crear cuenta', reset: 'Enviar código', code: 'Verificar código', newpw: 'Guardar contraseña',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Login({ onOk }: { onOk: (p: Perfil) => void }) {
  const [modo, setModo] = useState<Modo>('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [code, setCode] = useState('');
  const [ver, setVer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [estado, setEstado] = useState<'' | 'pending' | 'locked' | 'inactive'>('');

  const ir = (m: Modo) => { setModo(m); setErr(''); setOk(''); setPw(''); setPw2(''); setEstado(''); };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    setErr(''); setOk(''); setEstado('');
    if (['login', 'signup', 'reset', 'code'].includes(modo)) {
      if (!mail) return setErr('Escribe tu correo.');
      if (!EMAIL_RE.test(mail)) return setErr('El correo no tiene un formato válido (ejemplo: nombre@empresa.cl).');
    }
    if (['login', 'signup', 'newpw'].includes(modo) && !pw) return setErr('Escribe tu contraseña.');
    if (modo === 'signup' || modo === 'newpw') {
      const f = pwFaltan(pw);
      if (f.length) return setErr('La contraseña debe tener ' + f.map((k) => PW_TXT[k]).join(', ') + '.');
      if (pw !== pw2) return setErr('Las contraseñas no coinciden.');
    }
    if (modo === 'code' && !/^\d{6,10}$/.test(code.replace(/\s/g, ''))) return setErr('Escribe el código que llegó a tu correo (solo números).');

    setBusy(true);
    try {
      if (modo === 'login') {
        const r = await api.login(mail, pw);
        guardarTokens(r);
        onOk(r.perfil);
      } else if (modo === 'signup') {
        await api.registro(mail, pw);
        ir('login');
        setOk('Cuenta creada. Si se te pide, confirma tu correo con el enlace que te enviamos. Después, un administrador debe autorizar tu acceso.');
      } else if (modo === 'reset') {
        await api.enviarCodigo(mail);
        setModo('code'); setOk('Si el correo existe, te enviamos un código.');
      } else if (modo === 'code') {
        guardarTokens(await api.verificarCodigo(mail, code.replace(/\s/g, '')));
        setModo('newpw'); setOk('Código verificado. Crea tu nueva contraseña.');
      } else {
        await api.cambiarPassword(pw);
        const p = await api.me();
        onOk(p);
      }
    } catch (x) {
      const a = x as ApiError;
      if (a.code === 'pending' || a.code === 'locked' || a.code === 'inactive') setEstado(a.code);
      else setErr(a.message);
      if (modo === 'newpw' && a.status === 403) { guardarTokens(null); ir('login'); setOk('Contraseña actualizada. Ya puedes ingresar.'); }
    } finally { setBusy(false); }
  };

  const necesitaPw = modo === 'login' || modo === 'signup' || modo === 'newpw';
  return (
    <div className="login-wrap">
      <div className="aurora" aria-hidden />
      <form className="login-card" onSubmit={enviar} noValidate>
        <div className="login-logo">🐞</div>
        <h1>{TITULOS[modo][0]}</h1>
        <p className="muted">{TITULOS[modo][1]}</p>

        {estado === 'pending' && <div className="note warn">⏳ Tu cuenta está <b>pendiente</b>: un administrador debe autorizarla.</div>}
        {estado === 'locked' && <div className="note bad">🔒 Tu cuenta está <b>bloqueada</b>. Pide a un administrador que la desbloquee.</div>}
        {estado === 'inactive' && <div className="note bad">⛔ Tu cuenta está <b>desactivada</b>. Contacta a un administrador.</div>}
        {ok && <div className="note okk">✔ {ok}</div>}

        {(modo === 'login' || modo === 'signup' || modo === 'reset' || modo === 'code') && (
          <label>Correo
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="nombre@empresa.cl" />
          </label>
        )}
        {modo === 'code' && (
          <label>Código
            <input className="mono" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" maxLength={10} autoComplete="one-time-code" />
          </label>
        )}
        {necesitaPw && (
          <label>{modo === 'login' ? 'Contraseña' : 'Nueva contraseña'}
            <div className="pwbox">
              <input type={ver ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)}
                autoComplete={modo === 'login' ? 'current-password' : 'new-password'} placeholder="••••••••" />
              <button type="button" className="eye" onClick={() => setVer(!ver)} aria-label="Mostrar u ocultar contraseña">{ver ? '🙈' : '👁'}</button>
            </div>
          </label>
        )}
        {(modo === 'signup' || modo === 'newpw') && (
          <>
            <ul className="rules">
              {Object.keys(PW_RULES).map((k) => <li key={k} className={PW_RULES[k](pw) ? 'ok' : ''}>{PW_TXT[k]}</li>)}
            </ul>
            <label>Repite la contraseña
              <input type={ver ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </label>
          </>
        )}

        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary big" disabled={busy}>{busy ? 'Un momento…' : CTA[modo]}</button>
        {modo === 'code' && (
          <button type="button" className="btn" disabled={busy} onClick={() => api.enviarCodigo(email.trim()).then(() => setOk('Te enviamos un nuevo código.'))}>Reenviar código</button>
        )}
        <div className="login-links">
          {modo === 'login'
            ? <><a href="#" onClick={(e) => { e.preventDefault(); ir('reset'); }}>Olvidé mi contraseña</a>
                <a href="#" onClick={(e) => { e.preventDefault(); ir('signup'); }}>Crear cuenta</a></>
            : <a href="#" onClick={(e) => { e.preventDefault(); ir('login'); }}>← Volver a ingresar</a>}
        </div>
      </form>
    </div>
  );
}

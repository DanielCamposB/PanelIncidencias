export type Ref = { id: string; nombre: string };
export type Rol = 'admin' | 'editor' | 'viewer' | 'pending';
export interface Evidencia { id: string; nombre: string; mime: string; tamano?: number; url: string | null }
export interface Cliente { id: string; nombre: string; activo: boolean; contador: number; n_incidencias: number; n_casos?: number; created_at: string }
export interface Comentario { id: string; texto: string; created_at: string; autor: Ref | null }
export interface Historial {
  id: string; campo: string; valor_anterior: string | null; valor_nuevo: string | null;
  created_at: string; autor: Ref | null;
}
export interface Incidencia {
  id: string; codigo: string; numero_cliente: number; tipo: string; titulo: string; descripcion: string;
  severidad: string; prioridad: string; estado: string;
  pasos: string | null; resultado_esperado: string | null; resultado_actual: string | null;
  entorno: string | null; version: string | null; resolucion: string | null;
  created_at: string; updated_at: string; creado_por: string | null;
  cliente: Ref | null; departamento: string; subdepartamento: string; modulo: string;
  responsables: Ref[]; asignados: Ref[]; creador: Ref | null;
  n_comentarios?: number; n_evidencias?: number; dias_abierta?: number | null;
  evidencias?: Evidencia[]; comentarios?: Comentario[]; historial?: Historial[]; transiciones?: string[];
  permisos?: { editar: boolean; eliminar: boolean; estado: boolean; comentar: boolean; asignar: boolean; adjuntar: boolean };
}
export interface Catalogos {
  clientes: Ref[];
  cargos?: string[];
  sugerencias: { departamentos: string[]; subdepartamentos: string[]; modulos: string[] };
  usuarios: (Ref & { email: string | null; rol: string })[];
  enums: { tipos: string[]; severidades: string[]; prioridades: string[]; estados: string[] };
}
export interface Perfil {
  id: string; email: string; nombre: string; rol: Rol;
  nombres?: string | null; apellido_paterno?: string | null; apellido_materno?: string | null;
  cargo?: string | null; vertical?: string | null; telefono?: string | null;
}
export interface Miembro extends Perfil {
  activo: boolean; locked: boolean; fails: number; created_at: string;
}
export interface Cargo { id: string; nombre: string; descripcion: string | null; n_miembros: number; created_at: string }
export interface Kpis {
  total: number; abiertas: number; resueltas_total: number;
  encontradas_7d: number; encontradas_7d_prev: number; resueltas_7d: number; resueltas_7d_prev: number;
  criticas_abiertas: number; sin_asignar: number; reabiertas: number; tasa_resolucion: number;
  mttr_horas: number; antiguedad_promedio_dias: number;
  por_estado: Record<string, number>; por_severidad: Record<string, number>; por_prioridad: Record<string, number>;
  por_tipo: Record<string, number>; por_modulo: Record<string, number>; por_departamento: Record<string, number>;
  por_cliente: Record<string, number>; carga_asignados: Record<string, number>;
  antiguedad_abiertas: Record<string, number>;
  semanas: { semana: string; creadas: number; resueltas: number }[];
}
export interface Paso { orden?: number; accion: string; esperado?: string | null }
export interface Ejecucion {
  id: string; resultado: string; resultado_actual: string | null; entorno: string | null; version: string | null;
  created_at: string; ejecutor: Ref | null; incidencia: { id: string; codigo: string } | null;
}
export interface Caso {
  id: string; codigo: string; numero_cliente: number; titulo: string; objetivo: string; precondiciones: string | null;
  modulo: string; tipo: string; prioridad: string; estado: string; resultado_esperado: string;
  created_at: string; updated_at: string; creado_por: string | null; cliente: Ref; creador: Ref | null;
  ultimo: string | null; ultima_fecha?: string | null; n_ejecuciones?: number; n_pasos?: number;
  pasos?: Paso[]; ejecuciones?: Ejecucion[]; permisos?: { editar: boolean; eliminar: boolean; ejecutar: boolean };
}
export const CASO_TIPOS = ['funcional', 'regresion', 'smoke', 'integracion', 'usabilidad', 'rendimiento', 'seguridad'];
export const CASO_PRIORIDADES = ['alta', 'media', 'baja'];
export const CASO_ESTADOS = ['borrador', 'listo', 'obsoleto'];
export const RESULTADOS = ['pasado', 'fallido', 'bloqueado', 'omitido'];
export interface TipoInforme { id: string; nombre: string; descripcion: string }
export interface InformeHist {
  id: string; tipo: string; formato: 'docx' | 'pdf'; titulo: string; created_at: string;
  cliente: { nombre: string } | null; autor: { nombre: string } | null;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

// ---------- sesion ----------
interface Tokens { access_token: string; refresh_token: string }
let tokens: Tokens | null = JSON.parse(localStorage.getItem('tokens') || 'null');
export const guardarTokens = (t: Tokens | null) => {
  tokens = t;
  if (t) localStorage.setItem('tokens', JSON.stringify({ access_token: t.access_token, refresh_token: t.refresh_token }));
  else localStorage.removeItem('tokens');
};
export const hayTokens = () => !!tokens;
let alExpirar: () => void = () => {};
export const onSesionExpirada = (fn: () => void) => { alExpirar = fn; };

async function refrescar(): Promise<boolean> {
  if (!tokens?.refresh_token) return false;
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: tokens.refresh_token }),
    });
    if (!res.ok) return false;
    guardarTokens(await res.json());
    return true;
  } catch { return false; }
}

// Estado de carga global: cada peticion al backend lo actualiza y la pantalla muestra el modal de carga.
export const carga = { get: 0, otro: 0, locales: 0, texto: 'Guardando cambios…' };
const suscritos = new Set<() => void>();
export const onCarga = (fn: () => void) => { suscritos.add(fn); return () => { suscritos.delete(fn); }; };
export const avisarCarga = () => suscritos.forEach((f) => f());
const textoDe = (path: string, metodo: string) =>
  path.startsWith('/auth/login') ? 'Iniciando sesión…'
    : path.startsWith('/informes/generar') ? 'Generando informe…'
    : metodo === 'DELETE' ? 'Eliminando…' : 'Guardando cambios…';

async function raw(path: string, init: RequestInit = {}, reintento = true): Promise<Response> {
  const metodo = (init.method || 'GET').toUpperCase();
  if (metodo === 'GET') carga.get++; else { carga.otro++; carga.texto = textoDe(path, metodo); }
  avisarCarga();
  try {
    return await rawInner(path, init, reintento);
  } finally {
    if (metodo === 'GET') carga.get--; else carga.otro--;
    avisarCarga();
  }
}

async function rawInner(path: string, init: RequestInit = {}, reintento = true): Promise<Response> {
  const isForm = init.body instanceof FormData;
  const headers: Record<string, string> = isForm ? {} : { 'Content-Type': 'application/json' };
  if (tokens) headers.Authorization = 'Bearer ' + tokens.access_token;
  const res = await fetch('/api' + path, { ...init, headers });
  if (res.status === 401 && tokens && reintento && !path.startsWith('/auth/login')) {
    if (await refrescar()) return raw(path, init, false);
    guardarTokens(null);
    alExpirar();
  }
  if (!res.ok) {
    let msg = res.statusText, code: string | undefined;
    try {
      const j = await res.json();
      msg = Array.isArray(j.message) ? j.message.join(', ') : j.message || msg;
      code = j.code;
    } catch { /* sin cuerpo */ }
    throw new ApiError(msg, res.status, code);
  }
  return res;
}
const req = async <T>(path: string, init?: RequestInit) => (await raw(path, init)).json() as Promise<T>;
const body = (o: unknown) => JSON.stringify(o);
const post = <T>(path: string, d?: object) => req<T>(path, { method: 'POST', body: body(d ?? {}) });
const patch = <T>(path: string, d: object) => req<T>(path, { method: 'PATCH', body: body(d) });

export async function descargar(path: string, d: object, nombreDefecto: string) {
  const res = await raw(path, { method: 'POST', body: body(d) });
  const cd = res.headers.get('Content-Disposition') || '';
  const nombre = /filename="?([^";]+)"?/.exec(cd)?.[1] || nombreDefecto;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const api = {
  // auth
  login: (email: string, password: string) =>
    post<Tokens & { perfil: Perfil }>('/auth/login', { email, password }),
  registro: (email: string, password: string) => post<{ confirmar_correo: boolean }>('/auth/registro', { email, password }),
  enviarCodigo: (email: string) => post('/auth/recuperar/enviar', { email }),
  verificarCodigo: (email: string, code: string) => post<Tokens>('/auth/recuperar/verificar', { email, code }),
  cambiarPassword: (password: string) => post('/auth/password', { password }),
  me: () => req<Perfil>('/auth/me'),
  actualizarMiPerfil: (d: object) => patch<Perfil>('/auth/me', d),
  // catalogos / dashboard
  catalogos: () => req<Catalogos>('/catalogos'),
  clientes: () => req<Cliente[]>('/clientes'),
  crearCliente: (d: object) => post<Cliente>('/clientes', d),
  editarCliente: (id: string, d: object) => patch<Cliente>('/clientes/' + id, d),
  eliminarCliente: (id: string) => req('/clientes/' + id, { method: 'DELETE' }),
  kpis: (clienteId?: string) => req<Kpis>('/dashboard/kpis' + (clienteId ? `?cliente_id=${clienteId}` : '')),
  // incidencias
  listar: (f: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    return req<Incidencia[]>('/incidencias' + (qs ? '?' + qs : ''));
  },
  obtener: (id: string) => req<Incidencia>('/incidencias/' + id),
  crear: (d: object) => post<Incidencia>('/incidencias', d),
  actualizar: (id: string, d: object) => patch<Incidencia>('/incidencias/' + id, d),
  eliminar: (id: string) => req('/incidencias/' + id, { method: 'DELETE' }),
  estado: (id: string, d: object) => post<Incidencia>(`/incidencias/${id}/estado`, d),
  comentar: (id: string, d: object) => post(`/incidencias/${id}/comentarios`, d),
  subir: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    return req<Incidencia>(`/incidencias/${id}/evidencias`, { method: 'POST', body: fd });
  },
  borrarEvidencia: (id: string) => req('/evidencias/' + id, { method: 'DELETE' }),
  // casos de prueba
  casos: (f: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    return req<Caso[]>('/casos' + (qs ? '?' + qs : ''));
  },
  caso: (id: string) => req<Caso>('/casos/' + id),
  crearCaso: (d: object) => post<Caso>('/casos', d),
  editarCaso: (id: string, d: object) => patch<Caso>('/casos/' + id, d),
  eliminarCaso: (id: string) => req('/casos/' + id, { method: 'DELETE' }),
  ejecutarCaso: (id: string, d: object) => post<{ ejecucion_id: string; caso: Caso }>(`/casos/${id}/ejecuciones`, d),
  vincularEjecucion: (ejecId: string, incidenciaId: string) => patch(`/ejecuciones/${ejecId}/incidencia`, { incidencia_id: incidenciaId }),
  // equipo
  equipo: () => req<Miembro[]>('/equipo'),
  crearMiembro: (d: object) => post<Miembro>('/equipo', d),
  editarMiembro: (id: string, d: object) => patch<Miembro>('/equipo/' + id, d),
  eliminarMiembro: (id: string) => req('/equipo/' + id, { method: 'DELETE' }),
  desbloquear: (id: string) => post(`/equipo/${id}/desbloquear`),
  cargos: () => req<Cargo[]>('/equipo/cargos'),
  crearCargo: (d: object) => post<Cargo>('/equipo/cargos', d),
  editarCargo: (id: string, d: object) => patch<Cargo>('/equipo/cargos/' + id, d),
  eliminarCargo: (id: string) => req('/equipo/cargos/' + id, { method: 'DELETE' }),
  passwordMiembro: (id: string, password: string) => post(`/equipo/${id}/password`, { password }),
  // informes
  tiposInforme: () => req<TipoInforme[]>('/informes/tipos'),
  historialInformes: () => req<InformeHist[]>('/informes'),
  generarInforme: (d: object) => descargar('/informes/generar', d, 'informe'),
  redescargarInforme: (id: string) => descargar(`/informes/${id}/descargar`, {}, 'informe'),
};

// ---------- utilidades ----------
export const ETIQUETA: Record<string, string> = {
  nuevo: 'Nuevo', abierto: 'Abierto', en_progreso: 'En progreso', en_revision: 'En revisión',
  en_pruebas: 'En pruebas', resuelto: 'Resuelto', cerrado: 'Cerrado', reabierto: 'Reabierto', rechazado: 'Rechazado',
  bug: 'Bug', mejora: 'Mejora', sugerencia: 'Sugerencia',
  critica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja', urgente: 'Urgente',
  funcional: 'Funcional', regresion: 'Regresión', smoke: 'Smoke', integracion: 'Integración', usabilidad: 'Usabilidad',
  rendimiento: 'Rendimiento', seguridad: 'Seguridad', borrador: 'Borrador', listo: 'Listo', obsoleto: 'Obsoleto',
  pasado: 'Pasó', fallido: 'Falló', bloqueado: 'Bloqueado', omitido: 'Omitido', sin_ejecutar: 'Sin ejecutar',
  admin: 'Administrador', editor: 'Editor', viewer: 'Solo lectura', pending: 'Pendiente',
};
export const et = (v: string) => ETIQUETA[v] || v;
export const fecha = (s: string) => new Date(s).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });

export const PW_RULES: Record<string, (p: string) => boolean> = {
  len: (p) => p.length >= 8, up: (p) => /\p{Lu}/u.test(p), low: (p) => /\p{Ll}/u.test(p),
  num: (p) => /\d/.test(p), sym: (p) => /[^\p{L}\p{N}\s]/u.test(p),
};
export const PW_TXT: Record<string, string> = {
  len: 'al menos 8 caracteres', up: 'una mayúscula', low: 'una minúscula', num: 'un número', sym: 'un símbolo',
};
export const pwFaltan = (p: string) => Object.keys(PW_RULES).filter((k) => !PW_RULES[k](p));

/** Sube evidencias en lotes de 10 (limite del servidor por solicitud) informando el avance. */
export async function subirLote(id: string, files: File[], avance?: (subidos: number) => void) {
  for (let i = 0; i < files.length; i += 10) {
    await api.subir(id, files.slice(i, i + 10));
    avance?.(Math.min(i + 10, files.length));
  }
}

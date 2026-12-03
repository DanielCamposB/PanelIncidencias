export const TIPOS = ['bug', 'mejora', 'sugerencia'] as const;
export const SEVERIDADES = ['critica', 'alta', 'media', 'baja'] as const;
export const PRIORIDADES = ['urgente', 'alta', 'media', 'baja'] as const;
export const ESTADOS = [
  'nuevo', 'abierto', 'en_progreso', 'en_revision', 'en_pruebas', 'resuelto', 'cerrado', 'reabierto', 'rechazado',
] as const;

export type Estado = (typeof ESTADOS)[number];

// Flujo de trabajo (workflow) permitido, al estilo Jira.
export const TRANSICIONES: Record<Estado, Estado[]> = {
  nuevo: ['abierto', 'rechazado'],
  abierto: ['en_progreso', 'rechazado'],
  en_progreso: ['en_revision', 'abierto'],
  en_revision: ['en_pruebas', 'en_progreso'],
  en_pruebas: ['resuelto', 'reabierto'],
  resuelto: ['cerrado', 'reabierto'],
  reabierto: ['en_progreso', 'abierto'],
  rechazado: ['reabierto'],
  cerrado: ['reabierto'],
};

export const SELECT_INCIDENCIA = `
  *,
  cliente:clientes(id,nombre),
  creador:perfiles!incidencias_creado_por_fkey(id,nombre),
  resp:incidencia_responsables(perfil:perfiles(id,nombre)),
  asig:incidencia_asignados(perfil:perfiles(id,nombre))
`;

/** ID visible: INC001 - IPS (correlativo propio de cada cliente). */
export const codigoDe = (r: any) =>
  'INC' + String(r.numero_cliente ?? 0).padStart(3, '0') + ' - ' + (r.cliente?.nombre ?? '');

/** Aplana responsables/asignados y agrega el codigo. */
export function normalizar(r: any) {
  const { resp, asig, ...rest } = r;
  return {
    ...rest,
    codigo: codigoDe(r),
    responsables: (resp || []).map((x: any) => x.perfil).filter(Boolean),
    asignados: (asig || []).map((x: any) => x.perfil).filter(Boolean),
  };
}

export const CERRADOS = ['resuelto', 'cerrado', 'rechazado'];
export const RANGO_PRIORIDAD: Record<string, number> = { urgente: 0, alta: 1, media: 2, baja: 3 };
export const RANGO_SEVERIDAD: Record<string, number> = { critica: 0, alta: 1, media: 2, baja: 3 };

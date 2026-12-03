// Contenido de los informes como bloques neutrales; luego se dibujan en Word (docx) o PDF.
import { CERRADOS } from '../incidencias/constants';

export type Block =
  | { t: 'title'; text: string; sub?: string }
  | { t: 'h1' | 'h2' | 'p'; text: string; muted?: boolean }
  | { t: 'kv'; rows: [string, string][] }
  | { t: 'table'; head: string[]; rows: string[][]; widths?: number[] }
  | { t: 'bars'; rows: [string, number][] }
  | { t: 'img'; data: Buffer; ext: 'png' | 'jpg'; w: number; h: number; caption: string }
  | { t: 'pagebreak' };

export const TIPOS_INFORME: Record<string, { nombre: string; descripcion: string }> = {
  detalle: {
    nombre: 'Informe de incidencias (detalle para resolución)',
    descripcion: 'Ficha completa de cada incidencia con pasos para reproducir, resultado esperado/actual y evidencias. Es el informe para enviar al cliente y a los responsables de resolver.',
  },
  ejecutivo: {
    nombre: 'Resumen ejecutivo de calidad',
    descripcion: 'Indicadores, distribución por severidad/estado/módulo, incidencias críticas abiertas y listado. Para reuniones de seguimiento y gerencia.',
  },
  pendientes: {
    nombre: 'Incidencias pendientes por responsable',
    descripcion: 'Agrupa lo que sigue abierto por persona asignada, con antigüedad. Para seguimiento y priorización con los equipos.',
  },
};

const ETQ: Record<string, string> = {
  nuevo: 'Nuevo', abierto: 'Abierto', en_progreso: 'En progreso', en_revision: 'En revisión', en_pruebas: 'En pruebas',
  resuelto: 'Resuelto', cerrado: 'Cerrado', reabierto: 'Reabierto', rechazado: 'Rechazado',
  bug: 'Bug', mejora: 'Mejora', sugerencia: 'Sugerencia',
  critica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja', urgente: 'Urgente',
};
const et = (v?: string | null) => (v ? ETQ[v] || v : '—');
const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const dias = (r: any) => (CERRADOS.includes(r.estado) ? '—' : String(Math.floor((Date.now() - +new Date(r.created_at)) / 864e5)));

export interface DatosInforme {
  tipo: string;
  titulo: string;
  cliente?: string;
  destinatario?: string;
  periodo?: string;
  notas?: string;
  generadoPor: string;
  incidencias: any[]; // con .evidencias: {nombre, mime, data?: Buffer}[]
}

/** Dimensiones de PNG / JPEG leyendo la cabecera. */
export function medirImagen(b: Buffer): { ext: 'png' | 'jpg'; w: number; h: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { ext: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { ext: 'jpg', h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

const cuenta = (l: any[], f: (r: any) => string) => {
  const m: Record<string, number> = {};
  for (const r of l) m[f(r)] = (m[f(r)] || 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]) as [string, number][];
};

function portada(d: DatosInforme): Block[] {
  const nombre = TIPOS_INFORME[d.tipo]?.nombre || d.titulo;
  const b: Block[] = [
    { t: 'title', text: d.titulo, sub: nombre },
    {
      t: 'kv',
      rows: [
        ['Cliente', d.cliente || 'Todos'],
        ['Dirigido a', d.destinatario || '—'],
        ['Fecha de emisión', new Date().toLocaleDateString('es-CL', { dateStyle: 'long' })],
        ['Emitido por', d.generadoPor],
        ['Período', d.periodo || 'Sin límite de fechas'],
        ['Incidencias incluidas', String(d.incidencias.length)],
      ],
    },
  ];
  if (d.notas?.trim()) b.push({ t: 'h2', text: 'Comentarios generales' }, { t: 'p', text: d.notas.trim() });
  return b;
}

const filaListado = (r: any) => [r.codigo, r.titulo, et(r.tipo), et(r.severidad), et(r.prioridad), et(r.estado), r.modulo || '—', dias(r)];
const cabListado = ['Código', 'Título', 'Tipo', 'Severidad', 'Prioridad', 'Estado', 'Módulo', 'Días'];
const anchosListado = [9, 31, 8, 10, 10, 11, 14, 7];

function detalle(d: DatosInforme): Block[] {
  const b = portada(d);
  b.push({ t: 'h1', text: 'Resumen de incidencias' });
  b.push({ t: 'table', head: cabListado, rows: d.incidencias.map(filaListado), widths: anchosListado });

  for (const r of d.incidencias) {
    b.push({ t: 'pagebreak' });
    b.push({ t: 'h1', text: `${r.codigo} · ${r.titulo}` });
    b.push({
      t: 'kv',
      rows: [
        ['Tipo', et(r.tipo)], ['Estado', et(r.estado)],
        ['Severidad', et(r.severidad)], ['Prioridad', et(r.prioridad)],
        ['Cliente', r.cliente?.nombre || '—'], ['Módulo', r.modulo || '—'],
        ['Departamento', [r.departamento, r.subdepartamento].filter(Boolean).join(' / ') || '—'],
        ['Entorno / versión', [r.entorno, r.version].filter(Boolean).join(' · ') || '—'],
        ['Detectada por', r.responsables?.map((x: any) => x.nombre).join(', ') || r.creador?.nombre || '—'],
        ['Asignada a', r.asignados?.map((x: any) => x.nombre).join(', ') || 'Sin asignar'],
        ['Fecha de registro', fmt(r.created_at)],
        ['Días abierta', dias(r)],
      ],
    });
    b.push({ t: 'h2', text: 'Descripción' }, { t: 'p', text: r.descripcion });
    if (r.pasos) b.push({ t: 'h2', text: 'Paso a paso para reproducir' }, { t: 'p', text: r.pasos });
    b.push({ t: 'h2', text: 'Resultado esperado' }, { t: 'p', text: r.resultado_esperado || '—' });
    b.push({ t: 'h2', text: 'Resultado obtenido' }, { t: 'p', text: r.resultado_actual || '—' });
    if (r.resolucion) b.push({ t: 'h2', text: 'Resolución aplicada' }, { t: 'p', text: r.resolucion });

    const evid = r.evidencias || [];
    if (evid.length) {
      b.push({ t: 'h2', text: `Evidencias (${evid.length})` });
      for (const e of evid) {
        const m = e.data ? medirImagen(e.data) : null;
        if (m) b.push({ t: 'img', data: e.data, ext: m.ext, w: m.w, h: m.h, caption: e.nombre });
        else b.push({ t: 'p', text: `• ${e.nombre} (archivo adjunto en el sistema; no se incrusta en el informe)`, muted: true });
      }
    }
  }
  return b;
}

function ejecutivo(d: DatosInforme): Block[] {
  const l = d.incidencias;
  const abiertas = l.filter((r) => !CERRADOS.includes(r.estado));
  const resueltas = l.filter((r) => r.resuelta_at);
  const mttr = resueltas.length
    ? resueltas.reduce((s, r) => s + (+new Date(r.resuelta_at) - +new Date(r.created_at)), 0) / resueltas.length / 36e5
    : 0;
  const b = portada(d);
  b.push({ t: 'h1', text: 'Indicadores clave' });
  b.push({
    t: 'kv',
    rows: [
      ['Total de incidencias', String(l.length)], ['Abiertas', String(abiertas.length)],
      ['Resueltas / cerradas', String(l.filter((r) => ['resuelto', 'cerrado'].includes(r.estado)).length)],
      ['Críticas abiertas', String(abiertas.filter((r) => r.severidad === 'critica').length)],
      ['Sin asignar (abiertas)', String(abiertas.filter((r) => !r.asignados?.length).length)],
      ['Tiempo medio de resolución', `${Math.round(mttr * 10) / 10} h`],
    ],
  });
  b.push({ t: 'h1', text: 'Distribución' });
  b.push({ t: 'h2', text: 'Por severidad' }, { t: 'bars', rows: cuenta(l, (r) => et(r.severidad)) });
  b.push({ t: 'h2', text: 'Por estado' }, { t: 'bars', rows: cuenta(l, (r) => et(r.estado)) });
  b.push({ t: 'h2', text: 'Por módulo' }, { t: 'bars', rows: cuenta(l, (r) => r.modulo || 'Sin módulo') });
  b.push({ t: 'h2', text: 'Por tipo' }, { t: 'bars', rows: cuenta(l, (r) => et(r.tipo)) });

  const criticas = abiertas.filter((r) => r.severidad === 'critica' || r.prioridad === 'urgente');
  b.push({ t: 'h1', text: 'Críticas y urgentes abiertas' });
  b.push(criticas.length
    ? { t: 'table', head: cabListado, rows: criticas.map(filaListado), widths: anchosListado }
    : { t: 'p', text: 'No hay incidencias críticas o urgentes abiertas.', muted: true });
  b.push({ t: 'h1', text: 'Listado completo' });
  b.push({ t: 'table', head: cabListado, rows: l.map(filaListado), widths: anchosListado });
  return b;
}

function pendientes(d: DatosInforme): Block[] {
  const abiertas = d.incidencias.filter((r) => !CERRADOS.includes(r.estado));
  const b = portada({ ...d, incidencias: abiertas });
  const grupos = new Map<string, any[]>();
  for (const r of abiertas) {
    const nombres: string[] = r.asignados?.length ? r.asignados.map((x: any) => x.nombre) : ['Sin asignar'];
    for (const k of nombres) grupos.set(k, [...(grupos.get(k) || []), r]);
  }
  if (!abiertas.length) b.push({ t: 'p', text: 'No hay incidencias pendientes en la selección.', muted: true });
  for (const [nombre, lista] of [...grupos.entries()].sort((a, c) => c[1].length - a[1].length)) {
    b.push({ t: 'h1', text: `${nombre} (${lista.length})` });
    b.push({ t: 'table', head: cabListado, rows: lista.map(filaListado), widths: anchosListado });
  }
  return b;
}

export function construirBloques(d: DatosInforme): Block[] {
  if (d.tipo === 'ejecutivo') return ejecutivo(d);
  if (d.tipo === 'pendientes') return pendientes(d);
  return detalle(d);
}

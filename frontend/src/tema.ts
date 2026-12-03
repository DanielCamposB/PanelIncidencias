// Apariencia del sitio: modo claro/oscuro y combinacion de colores. Se guarda en este navegador.
export type Modo = 'claro' | 'oscuro' | 'sistema';
export interface Tema { modo: Modo; acento: string }

/** Combinaciones de color (degradado principal). Los valores deben coincidir con styles.css. */
export const ACENTOS: { id: string; nombre: string; a: string; b: string }[] = [
  { id: 'ips', nombre: 'Azul y rojo', a: '#0b5cab', b: '#e5384f' },
  { id: 'oceano', nombre: 'Océano', a: '#0369a1', b: '#0d9488' },
  { id: 'esmeralda', nombre: 'Esmeralda', a: '#047857', b: '#65a30d' },
  { id: 'violeta', nombre: 'Violeta', a: '#6d28d9', b: '#db2777' },
  { id: 'atardecer', nombre: 'Atardecer', a: '#c2410c', b: '#be123c' },
  { id: 'grafito', nombre: 'Grafito', a: '#334155', b: '#64748b' },
];

const CLAVE = 'pi-tema';
const oscuroSistema = window.matchMedia('(prefers-color-scheme: dark)');

export function leerTema(): Tema {
  try {
    const t = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return {
      modo: ['claro', 'oscuro', 'sistema'].includes(t.modo) ? t.modo : 'claro',
      acento: ACENTOS.some((a) => a.id === t.acento) ? t.acento : 'ips',
    };
  } catch { return { modo: 'claro', acento: 'ips' }; }
}

export function aplicarTema(t: Tema = leerTema()) {
  const r = document.documentElement;
  r.dataset.modo = t.modo === 'oscuro' || (t.modo === 'sistema' && oscuroSistema.matches) ? 'oscuro' : 'claro';
  r.dataset.acento = t.acento;
}

export function guardarTema(t: Tema) {
  localStorage.setItem(CLAVE, JSON.stringify(t));
  aplicarTema(t);
}

// En modo «Sistema» sigue al sistema operativo cuando este cambia
oscuroSistema.addEventListener('change', () => aplicarTema());

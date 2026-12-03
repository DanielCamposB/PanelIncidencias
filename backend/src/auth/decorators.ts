import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export type Rol = 'admin' | 'editor' | 'viewer' | 'pending';
export const NIVEL: Record<Rol, number> = { pending: 0, viewer: 1, editor: 2, admin: 3 };

export interface AuthUser {
  id: string;
  email: string;
  rol: Rol;
  nombre: string;
}

export const IS_PUBLIC = 'isPublic';
export const MIN_ROL = 'minRol';

/** Ruta sin login (login, registro, recuperar contrasena). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Rol minimo requerido: 'editor' (editor o admin) o 'admin'. Sin decorador = cualquier usuario activo (lectura). */
export const MinRol = (rol: Rol) => SetMetadata(MIN_ROL, rol);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser =>
  ctx.switchToHttp().getRequest().user,
);

export const LOCK_ADMIN_MS = 15 * 60e3;
export const MAX_INTENTOS = 5;

export const PW_RULES: Record<string, (p: string) => boolean> = {
  len: (p) => p.length >= 8,
  up: (p) => /\p{Lu}/u.test(p),
  low: (p) => /\p{Ll}/u.test(p),
  num: (p) => /\d/.test(p),
  sym: (p) => /[^\p{L}\p{N}\s]/u.test(p),
};
export const PW_TXT: Record<string, string> = {
  len: 'al menos 8 caracteres', up: 'una mayúscula', low: 'una minúscula', num: 'un número', sym: 'un símbolo',
};
export const pwFaltantes = (p: string) => Object.keys(PW_RULES).filter((k) => !PW_RULES[k](p || ''));

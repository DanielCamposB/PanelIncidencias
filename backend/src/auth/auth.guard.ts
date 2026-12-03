import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthUser, IS_PUBLIC, LOCK_ADMIN_MS, MIN_ROL, NIVEL, Rol } from './decorators';

const TTL = 20_000; // el rol/estado se vuelve a leer de la BD cada 20 s

@Injectable()
export class AuthGuard implements CanActivate {
  private cache = new Map<string, { user: AuthUser; exp: number }>();

  constructor(private reflector: Reflector, private sb: SupabaseService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1];
    if (!token) throw new UnauthorizedException('Inicia sesión para continuar');

    let user = this.cache.get(token);
    if (!user || user.exp < Date.now()) {
      const { data, error } = await this.sb.client.auth.getUser(token);
      if (error || !data.user) throw new UnauthorizedException('Sesión expirada');
      const { data: p } = await this.sb.client.from('perfiles').select('*').eq('id', data.user.id).maybeSingle();
      if (!p) throw new ForbiddenException({ code: 'pending', message: 'Tu cuenta aún no tiene perfil' });
      if (p.rol === 'pending') throw new ForbiddenException({ code: 'pending', message: 'Tu cuenta está pendiente de autorización' });
      if (!p.activo) throw new ForbiddenException({ code: 'inactive', message: 'Tu cuenta está desactivada' });
      if (p.locked && (p.rol !== 'admin' || Date.now() - new Date(p.locked_at || 0).getTime() < LOCK_ADMIN_MS)) {
        throw new ForbiddenException({ code: 'locked', message: 'Tu cuenta está bloqueada' });
      }
      user = { user: { id: p.id, email: p.email, rol: p.rol, nombre: p.nombre }, exp: Date.now() + TTL };
      this.cache.set(token, user);
      if (this.cache.size > 500) this.cache.clear();
    }

    const min = this.reflector.getAllAndOverride<Rol>(MIN_ROL, targets);
    if (min && NIVEL[user.user.rol] < NIVEL[min]) {
      throw new ForbiddenException('Tu perfil no tiene permiso para esta acción');
    }
    req.user = user.user;
    return true;
  }
}

import { BadRequestException, ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { LOCK_ADMIN_MS, MAX_INTENTOS, PW_TXT, pwFaltantes } from './decorators';

export const perfilPublico = (p: any) => ({
  id: p.id, email: p.email, nombre: p.nombre, nombres: p.nombres, apellido_paterno: p.apellido_paterno,
  apellido_materno: p.apellido_materno, cargo: p.cargo, vertical: p.vertical, telefono: p.telefono, rol: p.rol,
});

export function validarPassword(pw: string) {
  const f = pwFaltantes(pw);
  if (f.length) throw new BadRequestException('La contraseña debe tener ' + f.map((k) => PW_TXT[k]).join(', ') + '.');
}

@Injectable()
export class AuthService {
  constructor(private readonly sb: SupabaseService) {}

  private get db() {
    return this.sb.client;
  }

  private sesion(s: any) {
    return { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at };
  }

  private async asegurarPerfil(user: { id: string; email?: string }) {
    const email = (user.email || '').toLowerCase();
    const { data: p } = await this.db.from('perfiles').select('*').eq('id', user.id).maybeSingle();
    if (p) return p;
    const { data, error } = await this.db.from('perfiles').insert({ id: user.id, email, rol: 'pending' }).select('*').single();
    if (error) throw new BadRequestException(error.message);
    return data;
  }

  async login(emailRaw: string, password: string) {
    const email = emailRaw.trim().toLowerCase();
    const { data: p } = await this.db.from('perfiles').select('*').eq('email', email).maybeSingle();

    if (p?.locked) {
      const liberar = p.rol === 'admin' && Date.now() - new Date(p.locked_at || 0).getTime() >= LOCK_ADMIN_MS;
      if (!liberar) throw new ForbiddenException({ code: 'locked', message: 'Cuenta bloqueada. Contacta a un administrador.' });
      await this.db.from('perfiles').update({ locked: false, fails: 0, locked_at: null }).eq('id', p.id);
      p.fails = 0;
    }

    const { data, error } = await this.sb.anonClient().auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      const msg = error?.message || '';
      if (/invalid login credentials/i.test(msg)) {
        if (p) {
          const n = (p.fails || 0) + 1;
          const bloquea = n >= MAX_INTENTOS;
          await this.db.from('perfiles').update({
            fails: n, locked: bloquea, locked_at: bloquea ? new Date().toISOString() : null,
          }).eq('id', p.id);
          if (bloquea) throw new ForbiddenException({ code: 'locked', message: 'Cuenta bloqueada por demasiados intentos. Contacta a un administrador.' });
          const quedan = MAX_INTENTOS - n;
          if (quedan <= 2) {
            throw new UnauthorizedException(`Correo o contraseña incorrectos. ${quedan === 1 ? 'Te queda 1 intento' : `Te quedan ${quedan} intentos`} antes de que la cuenta se bloquee.`);
          }
        }
        throw new UnauthorizedException('Correo o contraseña incorrectos.');
      }
      if (/not confirmed/i.test(msg)) throw new UnauthorizedException('Debes confirmar tu correo antes de ingresar.');
      throw new BadRequestException(msg || 'No se pudo iniciar sesión');
    }

    const perfil = p ?? (await this.asegurarPerfil(data.user));
    if (perfil.rol === 'pending') throw new ForbiddenException({ code: 'pending', message: 'Tu cuenta está pendiente: un administrador debe autorizarla.' });
    if (!perfil.activo) throw new ForbiddenException({ code: 'inactive', message: 'Tu cuenta está desactivada.' });
    if (perfil.fails) await this.db.from('perfiles').update({ fails: 0 }).eq('id', perfil.id);
    return { ...this.sesion(data.session), perfil: perfilPublico(perfil) };
  }

  async refrescar(refreshToken: string) {
    const { data, error } = await this.sb.anonClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw new UnauthorizedException('Sesión expirada');
    return this.sesion(data.session);
  }

  async registrar(emailRaw: string, password: string) {
    const email = emailRaw.trim().toLowerCase();
    validarPassword(password);
    const { data, error } = await this.sb.anonClient().auth.signUp({ email, password });
    if (error) {
      if (/already/i.test(error.message)) throw new ConflictException('Ese correo ya está registrado.');
      throw new BadRequestException(error.message);
    }
    if (!data.user || data.user.identities?.length === 0) throw new ConflictException('Ese correo ya está registrado.');
    await this.asegurarPerfil(data.user);
    return { ok: true, confirmar_correo: !data.session };
  }

  async enviarCodigo(emailRaw: string) {
    // Siempre responde ok: no revela si el correo existe.
    await this.sb.anonClient().auth.resetPasswordForEmail(emailRaw.trim().toLowerCase()).catch(() => null);
    return { ok: true };
  }

  async verificarCodigo(emailRaw: string, token: string) {
    const { data, error } = await this.sb.anonClient().auth.verifyOtp({
      email: emailRaw.trim().toLowerCase(), token, type: 'recovery',
    });
    if (error || !data.session) throw new BadRequestException('Código inválido o vencido.');
    return this.sesion(data.session);
  }

  async cambiarPassword(userId: string, password: string) {
    validarPassword(password);
    const { error } = await this.db.auth.admin.updateUserById(userId, { password });
    if (error) throw new BadRequestException(error.message);
    return { ok: true };
  }

  async perfil(userId: string) {
    const { data } = await this.db.from('perfiles').select('*').eq('id', userId).maybeSingle();
    return data ? perfilPublico(data) : null;
  }
}

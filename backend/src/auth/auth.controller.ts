import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from './auth.service';
import { AuthUser, CurrentUser, Public } from './decorators';

class LoginDto { @IsEmail() email: string; @IsString() @MinLength(1) password: string }
class RefreshDto { @IsString() refresh_token: string }
class EmailDto { @IsEmail() email: string }
class CodigoDto { @IsEmail() email: string; @IsString() @MinLength(4) @MaxLength(12) code: string }
class PasswordDto { @IsString() password: string }
class PerfilDto {
  @IsOptional() @IsString() @MaxLength(80) nombres?: string;
  @IsOptional() @IsString() @MaxLength(80) apellido_paterno?: string;
  @IsOptional() @IsString() @MaxLength(80) apellido_materno?: string;
  @IsOptional() @IsString() @MaxLength(80) cargo?: string;
  @IsOptional() @IsString() @MaxLength(80) vertical?: string;
  @IsOptional() @IsString() @MaxLength(30) telefono?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly sb: SupabaseService) {}

  @Public() @Post('login') login(@Body() d: LoginDto) { return this.auth.login(d.email, d.password); }
  @Public() @Post('refresh') refresh(@Body() d: RefreshDto) { return this.auth.refrescar(d.refresh_token); }
  @Public() @Post('registro') registro(@Body() d: LoginDto) { return this.auth.registrar(d.email, d.password); }
  @Public() @Post('recuperar/enviar') enviar(@Body() d: EmailDto) { return this.auth.enviarCodigo(d.email); }
  @Public() @Post('recuperar/verificar') verificar(@Body() d: CodigoDto) { return this.auth.verificarCodigo(d.email, d.code); }

  @Get('me') me(@CurrentUser() u: AuthUser) { return this.auth.perfil(u.id); }
  @Post('password') password(@CurrentUser() u: AuthUser, @Body() d: PasswordDto) { return this.auth.cambiarPassword(u.id, d.password); }

  @Patch('me')
  async actualizarMiPerfil(@CurrentUser() u: AuthUser, @Body() d: PerfilDto) {
    const limpio = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, (v as string).trim() || null]));
    if (Object.keys(limpio).length) await this.sb.client.from('perfiles').update(limpio).eq('id', u.id);
    return this.auth.perfil(u.id);
  }
}

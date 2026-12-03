import {
  BadRequestException, Body, Controller, Delete, Get, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { SupabaseService } from '../supabase/supabase.service';
import { validarPassword } from '../auth/auth.service';
import { AuthUser, CurrentUser, MinRol } from '../auth/decorators';

const NIVELES = ['admin', 'editor', 'viewer'];
const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

class DatosPerfil {
  @trim() @IsOptional() @IsString() @MaxLength(80) nombres?: string;
  @trim() @IsOptional() @IsString() @MaxLength(80) apellido_paterno?: string;
  @trim() @IsOptional() @IsString() @MaxLength(80) apellido_materno?: string;
  @trim() @IsOptional() @IsString() @MaxLength(80) cargo?: string;
  @trim() @IsOptional() @IsString() @MaxLength(80) vertical?: string;
  @trim() @IsOptional() @IsString() @MaxLength(30) telefono?: string;
}
class CrearMiembroDto extends DatosPerfil {
  @IsEmail() email: string;
  @IsString() password: string;
  @IsIn(NIVELES, { message: 'Selecciona el perfil de acceso' }) rol: string;
}
class EditarMiembroDto extends DatosPerfil {
  @IsOptional() @IsIn([...NIVELES, 'pending']) rol?: string;
  @IsOptional() @IsBoolean() activo?: boolean;
}
class PasswordDto { @IsString() password: string }

class CargoDto {
  @trim() @IsString() @IsNotEmpty({ message: 'El nombre del cargo es obligatorio' }) @MaxLength(80, { message: 'Nombre: máximo 80 caracteres' }) nombre: string;
  @trim() @IsOptional() @IsString() @MaxLength(255, { message: 'Descripción: máximo 255 caracteres' }) descripcion?: string;
}
class EditarCargoDto {
  @trim() @IsOptional() @IsString() @IsNotEmpty({ message: 'El nombre del cargo es obligatorio' }) @MaxLength(80, { message: 'Nombre: máximo 80 caracteres' }) nombre?: string;
  @trim() @IsOptional() @IsString() @MaxLength(255, { message: 'Descripción: máximo 255 caracteres' }) descripcion?: string;
}

const SIN_V6 = 'Falta ejecutar database/migracion_v6.sql en Supabase (cargos).';
const errMsg = (e: any) => {
  if (e?.code === '23505') return 'Ya existe un cargo con ese nombre.';
  if (/relation .*cargos.* does not exist|could not find the table .*cargos/i.test(e?.message || '')) return SIN_V6;
  return e?.message || 'Error';
};

@Controller('equipo')
@MinRol('admin')
class EquipoController {
  constructor(private readonly sb: SupabaseService) {}
  private get db() { return this.sb.client; }

  // ---------------- Cargos ----------------
  @Get('cargos')
  async cargos() {
    const { data, error } = await this.db.from('cargos').select('*').order('nombre');
    if (error) throw new BadRequestException(errMsg(error));
    const { data: p } = await this.db.from('perfiles').select('cargo');
    const n: Record<string, number> = {};
    for (const x of (p || []) as any[]) if (x.cargo) n[x.cargo] = (n[x.cargo] || 0) + 1;
    return (data || []).map((c: any) => ({ ...c, n_miembros: n[c.nombre] || 0 }));
  }

  @Post('cargos')
  async crearCargo(@Body() d: CargoDto) {
    const { data, error } = await this.db.from('cargos').insert({ nombre: d.nombre, descripcion: d.descripcion || null }).select('*').single();
    if (error) throw new BadRequestException(errMsg(error));
    return { ...data, n_miembros: 0 };
  }

  @Patch('cargos/:id')
  async editarCargo(@Param('id', ParseUUIDPipe) id: string, @Body() d: EditarCargoDto) {
    const actual = await this.cargo(id);
    const cambios: Record<string, any> = {};
    if (d.nombre !== undefined) cambios.nombre = d.nombre;
    if (d.descripcion !== undefined) cambios.descripcion = d.descripcion || null;
    if (!Object.keys(cambios).length) return actual;
    const { data, error } = await this.db.from('cargos').update(cambios).eq('id', id).select('*').single();
    if (error) throw new BadRequestException(errMsg(error));
    // Al renombrar, los integrantes con ese cargo muestran el nombre nuevo
    if (cambios.nombre && cambios.nombre !== actual.nombre) await this.db.from('perfiles').update({ cargo: cambios.nombre }).eq('cargo', actual.nombre);
    return data;
  }

  @Delete('cargos/:id')
  async eliminarCargo(@Param('id', ParseUUIDPipe) id: string) {
    const c = await this.cargo(id);
    const { count } = await this.db.from('perfiles').select('id', { count: 'exact', head: true }).eq('cargo', c.nombre);
    if (count) throw new BadRequestException(`El cargo «${c.nombre}» lo tienen ${count} integrante(s). Cámbiales el cargo antes de eliminarlo.`);
    const { error } = await this.db.from('cargos').delete().eq('id', id);
    if (error) throw new BadRequestException(errMsg(error));
    return { ok: true };
  }

  private async cargo(id: string) {
    const { data, error } = await this.db.from('cargos').select('*').eq('id', id).maybeSingle();
    if (error) throw new BadRequestException(errMsg(error));
    if (!data) throw new NotFoundException('Cargo no encontrado');
    return data as { id: string; nombre: string; descripcion: string | null };
  }

  // ---------------- Integrantes ----------------
  @Get()
  async listar() {
    const { data, error } = await this.db.from('perfiles').select('*').order('created_at');
    if (error) throw new BadRequestException(error.message);
    return data;
  }

  @Post()
  async crear(@Body() d: CrearMiembroDto) {
    validarPassword(d.password);
    const email = d.email.trim().toLowerCase();
    const { data, error } = await this.db.auth.admin.createUser({ email, password: d.password, email_confirm: true });
    if (error || !data.user) {
      throw new BadRequestException(/already|registered/i.test(error?.message || '') ? 'Ese correo ya existe.' : error?.message);
    }
    const { password, ...perfil } = d;
    const { data: p, error: e2 } = await this.db.from('perfiles')
      .upsert({ ...perfil, email, id: data.user.id }).select('*').single();
    if (e2) throw new BadRequestException(errMsg(e2));
    return p;
  }

  private async admins() {
    const { data } = await this.db.from('perfiles').select('id').eq('rol', 'admin').eq('activo', true);
    return (data || []).map((x) => x.id);
  }

  /** Impide dejar la aplicación sin administradores o quitarse el acceso a uno mismo. */
  private async protegerAdmin(id: string, yo: AuthUser, accion: string) {
    const { data: actual } = await this.db.from('perfiles').select('rol,activo').eq('id', id).maybeSingle();
    if (!actual) throw new NotFoundException('Integrante no encontrado');
    if (id === yo.id) throw new BadRequestException(`No puedes ${accion} tu propia cuenta de administrador.`);
    if (actual.rol === 'admin' && actual.activo && (await this.admins()).length <= 1) {
      throw new BadRequestException('Debe existir al menos un administrador activo.');
    }
  }

  @Patch(':id')
  async editar(@Param('id', ParseUUIDPipe) id: string, @Body() d: EditarMiembroDto, @CurrentUser() yo: AuthUser) {
    const cambios: Record<string, any> = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));
    for (const k of ['apellido_materno', 'cargo', 'vertical', 'telefono']) if (cambios[k] === '') cambios[k] = null;
    const { data: actual } = await this.db.from('perfiles').select('rol').eq('id', id).maybeSingle();
    if (!actual) throw new NotFoundException('Integrante no encontrado');
    const quitaAdmin = actual.rol === 'admin' && ((cambios.rol && cambios.rol !== 'admin') || cambios.activo === false);
    if (quitaAdmin) await this.protegerAdmin(id, yo, cambios.activo === false ? 'desactivar' : 'quitar el rol de administrador a');
    if (!Object.keys(cambios).length) return actual;
    const { data, error } = await this.db.from('perfiles').update(cambios).eq('id', id).select('*').maybeSingle();
    if (error) throw new BadRequestException(errMsg(error));
    if (!data) throw new NotFoundException('Integrante no encontrado');
    return data;
  }

  @Delete(':id')
  async eliminar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() yo: AuthUser) {
    await this.protegerAdmin(id, yo, 'eliminar');
    // Borra la cuenta de acceso; su perfil se elimina en cascada y lo que registró queda sin autor.
    const { error } = await this.db.auth.admin.deleteUser(id);
    if (error && !/not.?found/i.test(error.message)) throw new BadRequestException(error.message);
    await this.db.from('perfiles').delete().eq('id', id);
    return { ok: true };
  }

  @Post(':id/desbloquear')
  async desbloquear(@Param('id', ParseUUIDPipe) id: string) {
    await this.db.from('perfiles').update({ locked: false, fails: 0, locked_at: null }).eq('id', id);
    return { ok: true };
  }

  @Post(':id/password')
  async password(@Param('id', ParseUUIDPipe) id: string, @Body() d: PasswordDto) {
    validarPassword(d.password);
    const { error } = await this.db.auth.admin.updateUserById(id, { password: d.password });
    if (error) throw new BadRequestException(error.message);
    await this.db.from('perfiles').update({ locked: false, fails: 0, locked_at: null }).eq('id', id);
    return { ok: true };
  }
}

@Module({ controllers: [EquipoController] })
export class EquipoModule {}

import {
  Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFiles, UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AuthUser, CurrentUser, MinRol } from '../auth/decorators';
import { IncidenciasService } from './incidencias.service';
import { CambiarEstadoDto, CreateComentarioDto, CreateIncidenciaDto, UpdateIncidenciaDto } from './dto';

@Controller()
export class IncidenciasController {
  constructor(private readonly svc: IncidenciasService) {}

  // ---- lectura: cualquier perfil activo ----
  @Get('incidencias') listar(@Query() q: Record<string, string>) { return this.svc.listar(q); }
  @Get('incidencias/:id') obtener(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    return this.svc.obtener(id, u);
  }

  // ---- escritura: editor o administrador ----
  @MinRol('editor') @Post('incidencias')
  crear(@Body() dto: CreateIncidenciaDto, @CurrentUser() u: AuthUser) { return this.svc.crear(dto, u); }

  @MinRol('editor') @Patch('incidencias/:id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateIncidenciaDto, @CurrentUser() u: AuthUser) {
    return this.svc.actualizar(id, dto, u);
  }

  @MinRol('editor') @Delete('incidencias/:id')
  eliminar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) { return this.svc.eliminar(id, u); }

  @MinRol('editor') @Post('incidencias/:id/estado')
  estado(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CambiarEstadoDto, @CurrentUser() u: AuthUser) {
    return this.svc.cambiarEstado(id, dto, u);
  }

  @MinRol('editor') @Post('incidencias/:id/comentarios')
  comentar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateComentarioDto, @CurrentUser() u: AuthUser) {
    return this.svc.comentar(id, dto, u);
  }

  @MinRol('editor') @Post('incidencias/:id/evidencias')
  @UseInterceptors(FilesInterceptor('files', 10, { limits: { fileSize: 50 * 1024 * 1024 } }))
  subir(@Param('id', ParseUUIDPipe) id: string, @UploadedFiles() files: Express.Multer.File[], @CurrentUser() u: AuthUser) {
    return this.svc.subirEvidencias(id, files, u);
  }

  @MinRol('editor') @Delete('evidencias/:id')
  borrar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) { return this.svc.borrarEvidencia(id, u); }
}

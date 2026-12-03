import { Transform } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength,
} from 'class-validator';
import { ESTADOS, PRIORIDADES, SEVERIDADES, TIPOS } from './constants';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const req = (campo: string) => ({ message: `${campo} es obligatorio` });
const max = (campo: string, n: number) => ({ message: `${campo}: máximo ${n} caracteres` });

export class CreateIncidenciaDto {
  @IsIn(TIPOS as unknown as string[]) tipo: string;
  @trim() @IsString() @IsNotEmpty(req('Título')) @MaxLength(100, max('Título', 100)) titulo: string;
  @IsUUID('all', { message: 'Selecciona un cliente' }) cliente_id: string;
  @trim() @IsString() @IsNotEmpty(req('Departamento')) @MaxLength(50, max('Departamento', 50)) departamento: string;
  @trim() @IsString() @IsNotEmpty(req('Subdepartamento')) @MaxLength(50, max('Subdepartamento', 50)) subdepartamento: string;
  @trim() @IsString() @IsNotEmpty(req('Módulo')) @MaxLength(50, max('Módulo', 50)) modulo: string;
  @IsArray() @ArrayMinSize(1, { message: 'Indica al menos un responsable de la prueba' }) @ArrayMaxSize(20)
  @IsUUID('all', { each: true }) responsable_ids: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsUUID('all', { each: true }) asignado_ids?: string[];
  @IsIn(SEVERIDADES as unknown as string[]) severidad: string;
  @IsIn(PRIORIDADES as unknown as string[]) prioridad: string;
  @trim() @IsString() @IsNotEmpty(req('Descripción')) @MaxLength(255, max('Descripción', 255)) descripcion: string;
  @trim() @IsString() @IsNotEmpty(req('Paso a paso')) @MaxLength(500, max('Paso a paso', 500)) pasos: string;
  @trim() @IsString() @IsNotEmpty(req('Resultado esperado')) @MaxLength(255, max('Resultado esperado', 255)) resultado_esperado: string;
  @trim() @IsString() @IsNotEmpty(req('Resultado actual')) @MaxLength(255, max('Resultado actual', 255)) resultado_actual: string;
  @trim() @IsString() @IsNotEmpty(req('Entorno')) @MaxLength(50, max('Entorno', 50)) entorno: string;
  @trim() @IsOptional() @IsString() @MaxLength(50, max('Versión', 50)) version?: string;
}

export class UpdateIncidenciaDto {
  @IsOptional() @IsIn(TIPOS as unknown as string[]) tipo?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Título')) @MaxLength(100, max('Título', 100)) titulo?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Descripción')) @MaxLength(255, max('Descripción', 255)) descripcion?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Departamento')) @MaxLength(50, max('Departamento', 50)) departamento?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Subdepartamento')) @MaxLength(50, max('Subdepartamento', 50)) subdepartamento?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Módulo')) @MaxLength(50, max('Módulo', 50)) modulo?: string;
  @IsOptional() @IsArray() @ArrayMinSize(1, { message: 'Indica al menos un responsable de la prueba' }) @ArrayMaxSize(20)
  @IsUUID('all', { each: true }) responsable_ids?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsUUID('all', { each: true }) asignado_ids?: string[];
  @IsOptional() @IsIn(SEVERIDADES as unknown as string[]) severidad?: string;
  @IsOptional() @IsIn(PRIORIDADES as unknown as string[]) prioridad?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Paso a paso')) @MaxLength(500, max('Paso a paso', 500)) pasos?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Resultado esperado')) @MaxLength(255, max('Resultado esperado', 255)) resultado_esperado?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Resultado actual')) @MaxLength(255, max('Resultado actual', 255)) resultado_actual?: string;
  @trim() @IsOptional() @IsString() @IsNotEmpty(req('Entorno')) @MaxLength(50, max('Entorno', 50)) entorno?: string;
  @trim() @IsOptional() @IsString() @MaxLength(50, max('Versión', 50)) version?: string;
}

export class CambiarEstadoDto {
  @IsIn(ESTADOS as unknown as string[]) estado: string;
  @IsOptional() @IsString() @MaxLength(500, max('Resolución', 500)) resolucion?: string;
}

export class CreateComentarioDto {
  @IsString() @IsNotEmpty({ message: 'El comentario no puede estar vacío' }) @MaxLength(500, max('Comentario', 500)) texto: string;
}

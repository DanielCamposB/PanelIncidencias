import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../auth/decorators';
import { SupabaseService } from '../supabase/supabase.service';
import {
  CERRADOS, Estado, normalizar, RANGO_PRIORIDAD, RANGO_SEVERIDAD, SELECT_INCIDENCIA, TRANSICIONES,
} from './constants';
import { CambiarEstadoDto, CreateComentarioDto, CreateIncidenciaDto, UpdateIncidenciaDto } from './dto';

const MAX_IMAGEN = 10 * 1024 * 1024;
const MAX_COMPRIMIDO = 50 * 1024 * 1024;
const MAX_IMAGENES = 50;
const MAX_COMPRIMIDOS = 5;
const EXT_COMPRIMIDO = /\.(zip|rar|7z|gz|tgz|tar)$/i;
const esComprimido = (f: { originalname: string }) => EXT_COMPRIMIDO.test(f.originalname);
const MIME_PERMITIDOS = /^(image\/(png|jpe?g|gif|webp)|video\/mp4|application\/pdf)$/;
const DIA = 864e5;

@Injectable()
export class IncidenciasService {
  constructor(private readonly sb: SupabaseService) {}

  private get db() {
    return this.sb.client;
  }

  private fail<T>(res: { data: T; error: any }): T {
    if (res.error) throw new BadRequestException(res.error.message);
    return res.data;
  }

  /** Admin: todo. Editor: solo lo que el creo. Lectura: nada. */
  private esDuenio(u: AuthUser, inc: { creado_por: string | null }) {
    return u.rol === 'admin' || (u.rol === 'editor' && inc.creado_por === u.id);
  }

  private async cargarBasica(id: string) {
    const { data } = await this.db.from('incidencias').select('id,estado,creado_por').eq('id', id).maybeSingle();
    if (!data) throw new NotFoundException('Incidencia no encontrada');
    return data;
  }

  async listar(f: Record<string, string>) {
    let q = this.db.from('incidencias').select(SELECT_INCIDENCIA).order('created_at', { ascending: false });
    for (const k of ['estado', 'severidad', 'prioridad', 'tipo', 'cliente_id', 'departamento', 'modulo']) {
      if (f[k]) q = q.eq(k, f[k]);
    }
    if (f.abiertas === '1') q = q.not('estado', 'in', `(${CERRADOS.join(',')})`);
    if (f.desde) q = q.gte('created_at', f.desde);
    if (f.hasta) q = q.lte('created_at', f.hasta + 'T23:59:59');
    let rows = (this.fail(await q) as any[]).map(normalizar);
    if (f.sin_asignar === '1') rows = rows.filter((r) => !r.asignados.length);
    if (f.asignado_id) rows = rows.filter((r) => r.asignados.some((a: any) => a.id === f.asignado_id));
    if (f.q) {
      const t = f.q.toLowerCase().trim();
      rows = rows.filter((r) => [r.codigo, r.titulo, r.descripcion].some((x: string) => (x || '').toLowerCase().includes(t)));
    }
    const ahora = Date.now();
    const ids = rows.map((r) => r.id);
    let cc: Record<string, number> = {}, ce: Record<string, number> = {};
    if (ids.length) {
      const [com, evi] = await Promise.all([
        this.db.from('comentarios').select('incidencia_id').in('incidencia_id', ids),
        this.db.from('evidencias').select('incidencia_id').in('incidencia_id', ids),
      ]);
      const count = (l: any[] | null) =>
        (l || []).reduce((m: Record<string, number>, x) => ((m[x.incidencia_id] = (m[x.incidencia_id] || 0) + 1), m), {});
      cc = count(com.data); ce = count(evi.data);
    }
    const out = rows.map((r) => ({
      ...r,
      n_comentarios: cc[r.id] || 0,
      n_evidencias: ce[r.id] || 0,
      dias_abierta: CERRADOS.includes(r.estado) ? null : Math.floor((ahora - +new Date(r.created_at)) / DIA),
    }));
    const t = (r: any) => +new Date(r.created_at);
    switch (f.orden) {
      case 'antigua': out.sort((a, b) => t(a) - t(b)); break;
      case 'prioridad':
        out.sort((a, b) => RANGO_PRIORIDAD[a.prioridad] - RANGO_PRIORIDAD[b.prioridad]
          || RANGO_SEVERIDAD[a.severidad] - RANGO_SEVERIDAD[b.severidad] || t(a) - t(b)); break;
      case 'severidad':
        out.sort((a, b) => RANGO_SEVERIDAD[a.severidad] - RANGO_SEVERIDAD[b.severidad]
          || RANGO_PRIORIDAD[a.prioridad] - RANGO_PRIORIDAD[b.prioridad] || t(a) - t(b)); break;
    }
    return out;
  }

  async obtener(id: string, user?: AuthUser) {
    const { data: crudo, error } = await this.db.from('incidencias').select(SELECT_INCIDENCIA).eq('id', id).maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!crudo) throw new NotFoundException('Incidencia no encontrada');
    const data = normalizar(crudo);

    const [evi, com, his] = await Promise.all([
      this.db.from('evidencias').select('*').eq('incidencia_id', id).order('created_at'),
      this.db.from('comentarios').select('*, autor:perfiles(id,nombre)').eq('incidencia_id', id).order('created_at'),
      this.db.from('historial').select('*, autor:perfiles(id,nombre)').eq('incidencia_id', id).order('created_at', { ascending: false }),
    ]);
    const evidencias = await Promise.all(
      (evi.data || []).map(async (e: any) => {
        const s = await this.db.storage.from(this.sb.bucket).createSignedUrl(e.storage_path, 3600);
        return { ...e, url: s.data?.signedUrl || null };
      }),
    );
    const editor = !!user && (user.rol === 'admin' || user.rol === 'editor');
    const duenio = !!user && this.esDuenio(user, data);
    return {
      ...data,
      evidencias,
      comentarios: com.data || [],
      historial: his.data || [],
      transiciones: editor ? TRANSICIONES[data.estado as Estado] || [] : [],
      permisos: { editar: duenio, eliminar: duenio, estado: editor, comentar: editor, asignar: editor, adjuntar: editor },
    };
  }

  async crear(dto: CreateIncidenciaDto, user: AuthUser) {
    const { responsable_ids, asignado_ids, ...datos } = dto;
    const { data: cli } = await this.db.from('clientes').select('id,activo').eq('id', dto.cliente_id).maybeSingle();
    if (!cli || !cli.activo) throw new BadRequestException('El cliente seleccionado no existe o está inactivo');
    const row = this.fail(
      await this.db.from('incidencias')
        .insert({ ...datos, version: datos.version || null, creado_por: user.id }).select('id').single(),
    ) as any;
    await this.guardarPersonas(row.id, 'incidencia_responsables', responsable_ids);
    await this.guardarPersonas(row.id, 'incidencia_asignados', asignado_ids || []);
    await this.db.from('historial').insert({ incidencia_id: row.id, autor_id: user.id, campo: 'creada', valor_nuevo: dto.titulo });
    return this.obtener(row.id, user);
  }

  /** Reemplaza el conjunto de personas (responsables o asignados) de una incidencia. */
  private async guardarPersonas(incidenciaId: string, tabla: string, ids: string[]) {
    const unicos = [...new Set(ids)];
    this.fail(await this.db.from(tabla).delete().eq('incidencia_id', incidenciaId));
    if (unicos.length) {
      this.fail(await this.db.from(tabla).insert(unicos.map((perfil_id) => ({ incidencia_id: incidenciaId, perfil_id }))));
    }
  }

  private async nombresDe(ids: string[]) {
    if (!ids.length) return '';
    const { data } = await this.db.from('perfiles').select('nombre').in('id', ids);
    return (data || []).map((p: any) => p.nombre).join(', ');
  }

  async actualizar(id: string, dto: UpdateIncidenciaDto, user: AuthUser) {
    const { responsable_ids, asignado_ids, ...resto } = dto;
    const cambios: Record<string, any> = Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined));
    if ('version' in cambios) cambios.version = (cambios.version as string) || null;
    const { data: antes } = await this.db.from('incidencias').select('*').eq('id', id).maybeSingle();
    if (!antes) throw new NotFoundException('Incidencia no encontrada');

    // Un editor puede reasignar cualquier incidencia; el resto de campos solo en las suyas.
    const soloAsignar = !Object.keys(cambios).length && responsable_ids === undefined;
    if (!this.esDuenio(user, antes) && !(user.rol === 'editor' && soloAsignar)) {
      throw new ForbiddenException('Solo puedes editar las incidencias que tú registraste');
    }

    const distintos = Object.entries(cambios).filter(([k, v]) => (antes[k] ?? null) !== (v ?? null));
    const hist: any[] = distintos.map(([campo, nuevo]) => ({
      incidencia_id: id, autor_id: user.id, campo,
      valor_anterior: antes[campo] == null ? null : String(antes[campo]).slice(0, 500),
      valor_nuevo: nuevo == null ? null : String(nuevo).slice(0, 500),
    }));
    if (distintos.length) this.fail(await this.db.from('incidencias').update(Object.fromEntries(distintos)).eq('id', id));

    for (const [ids, tabla, campo] of [
      [responsable_ids, 'incidencia_responsables', 'responsables'],
      [asignado_ids, 'incidencia_asignados', 'asignados'],
    ] as [string[] | undefined, string, string][]) {
      if (ids === undefined) continue;
      const { data: act } = await this.db.from(tabla).select('perfil_id').eq('incidencia_id', id);
      const antesIds = (act || []).map((x: any) => x.perfil_id);
      const nuevos = [...new Set(ids)];
      if (antesIds.length === nuevos.length && antesIds.every((x) => nuevos.includes(x))) continue;
      await this.guardarPersonas(id, tabla, nuevos);
      hist.push({
        incidencia_id: id, autor_id: user.id, campo,
        valor_anterior: await this.nombresDe(antesIds) || null, valor_nuevo: await this.nombresDe(nuevos) || null,
      });
    }
    if (hist.length) await this.db.from('historial').insert(hist);
    return this.obtener(id, user);
  }

  async eliminar(id: string, user: AuthUser) {
    const inc = await this.cargarBasica(id);
    if (!this.esDuenio(user, inc)) throw new ForbiddenException('Solo puedes eliminar las incidencias que tú registraste');
    const { data: evi } = await this.db.from('evidencias').select('storage_path').eq('incidencia_id', id);
    if (evi?.length) await this.db.storage.from(this.sb.bucket).remove(evi.map((e) => e.storage_path));
    this.fail(await this.db.from('incidencias').delete().eq('id', id));
    return { ok: true };
  }

  async cambiarEstado(id: string, dto: CambiarEstadoDto, user: AuthUser) {
    const inc = await this.cargarBasica(id);
    const permitido = TRANSICIONES[inc.estado as Estado] || [];
    if (!permitido.includes(dto.estado as Estado)) {
      throw new BadRequestException(
        `No se puede pasar de "${inc.estado}" a "${dto.estado}". Permitidos: ${permitido.join(', ') || 'ninguno'}`,
      );
    }
    if (dto.estado === 'resuelto' && !dto.resolucion?.trim()) {
      throw new BadRequestException('Indica la resolución al marcar como resuelto');
    }
    const upd: Record<string, any> = { estado: dto.estado };
    if (dto.estado === 'resuelto') { upd.resolucion = dto.resolucion; upd.resuelta_at = new Date().toISOString(); }
    if (dto.estado === 'reabierto') upd.resuelta_at = null;
    this.fail(await this.db.from('incidencias').update(upd).eq('id', id));
    await this.db.from('historial').insert({
      incidencia_id: id, autor_id: user.id, campo: 'estado', valor_anterior: inc.estado, valor_nuevo: dto.estado,
    });
    return this.obtener(id, user);
  }

  async comentar(id: string, dto: CreateComentarioDto, user: AuthUser) {
    await this.cargarBasica(id);
    return this.fail(
      await this.db.from('comentarios')
        .insert({ incidencia_id: id, autor_id: user.id, texto: dto.texto })
        .select('*, autor:perfiles(id,nombre)').single(),
    );
  }

  async subirEvidencias(id: string, files: Express.Multer.File[], user: AuthUser) {
    if (!files?.length) throw new BadRequestException('No se recibieron archivos');
    await this.cargarBasica(id);
    const { data: previas } = await this.db.from('evidencias').select('nombre').eq('incidencia_id', id);
    const yaComp = (previas || []).filter((e: any) => esComprimido({ originalname: e.nombre })).length;
    const yaImg = (previas || []).length - yaComp;
    const nuevasComp = files.filter(esComprimido).length;
    if (yaImg + files.length - nuevasComp > MAX_IMAGENES) throw new BadRequestException(`Máximo ${MAX_IMAGENES} imágenes/archivos por incidencia`);
    if (yaComp + nuevasComp > MAX_COMPRIMIDOS) throw new BadRequestException(`Máximo ${MAX_COMPRIMIDOS} archivos comprimidos por incidencia`);
    for (const f of files) {
      if (esComprimido(f)) {
        if (f.size > MAX_COMPRIMIDO) throw new BadRequestException(`${f.originalname} supera 50 MB`);
      } else {
        if (f.size > MAX_IMAGEN) throw new BadRequestException(`${f.originalname} supera 10 MB`);
        if (!MIME_PERMITIDOS.test(f.mimetype)) throw new BadRequestException(`${f.originalname}: tipo no permitido`);
      }
    }
    for (const f of files) {
      const limpio = f.originalname.normalize('NFD').replace(/[^\w.\-]+/g, '_');
      const path = `${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${limpio}`;
      const up = await this.db.storage.from(this.sb.bucket).upload(path, f.buffer, { contentType: esComprimido(f) ? 'application/octet-stream' : f.mimetype });
      if (up.error) throw new BadRequestException(`Storage: ${up.error.message}`);
      this.fail(await this.db.from('evidencias').insert({
        incidencia_id: id, storage_path: path, nombre: f.originalname, mime: f.mimetype, tamano: f.size,
      }));
    }
    return this.obtener(id, user);
  }

  async borrarEvidencia(evidenciaId: string, user: AuthUser) {
    const { data } = await this.db.from('evidencias').select('*').eq('id', evidenciaId).maybeSingle();
    if (!data) throw new NotFoundException('Evidencia no encontrada');
    const inc = await this.cargarBasica(data.incidencia_id);
    if (!this.esDuenio(user, inc)) throw new ForbiddenException('Solo puedes quitar evidencias de tus incidencias');
    await this.db.storage.from(this.sb.bucket).remove([data.storage_path]);
    this.fail(await this.db.from('evidencias').delete().eq('id', evidenciaId));
    return { ok: true };
  }
}

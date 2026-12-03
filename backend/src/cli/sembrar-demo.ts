// Uso:  npm run sembrar-demo            -> crea 30 incidencias de ejemplo (marcadas con version "DEMO")
//       npm run sembrar-demo -- --borrar -> elimina las incidencias de ejemplo
import { createClient } from '@supabase/supabase-js';

const DIA = 864e5;
const MARCA = 'DEMO';

interface Caso {
  c: 'IPS' | 'Hites' | 'Cámara de Comercio'; t: 'bug' | 'mejora' | 'sugerencia'; titulo: string;
  dep: string; sub: string; mod: string; sev: 'critica' | 'alta' | 'media' | 'baja';
  pri: 'urgente' | 'alta' | 'media' | 'baja'; est: string; dias: number; desc: string; pasos: string; esp: string; act: string;
}

const CASOS: Caso[] = [
  { c: 'IPS', t: 'bug', titulo: 'Error 500 al generar liquidación de pensión', dep: 'Beneficios', sub: 'Pensiones', mod: 'Liquidaciones', sev: 'critica', pri: 'urgente', est: 'en_progreso', dias: 3, desc: 'Al generar la liquidación mensual de un pensionado el sistema responde error 500 y no genera el PDF.', pasos: '1. Ingresar a Liquidaciones\n2. Buscar pensionado por RUT\n3. Clic en Generar liquidación\n4. Se muestra error 500', esp: 'Se genera y descarga la liquidación en PDF.', act: 'Aparece "Error interno del servidor" y no se genera el archivo.' },
  { c: 'IPS', t: 'bug', titulo: 'RUT con dígito verificador K no es aceptado', dep: 'Atención Usuarios', sub: 'Registro', mod: 'Afiliados', sev: 'alta', pri: 'alta', est: 'abierto', dias: 5, desc: 'El formulario de afiliados rechaza RUT válidos cuyo dígito verificador es K en mayúscula.', pasos: '1. Ir a Afiliados > Nuevo\n2. Ingresar RUT 12.345.678-K\n3. Guardar', esp: 'El RUT se acepta y se guarda el afiliado.', act: 'Muestra "RUT inválido" aunque el dígito es correcto.' },
  { c: 'IPS', t: 'bug', titulo: 'Fecha de nacimiento se guarda con un día menos', dep: 'Atención Usuarios', sub: 'Registro', mod: 'Afiliados', sev: 'media', pri: 'media', est: 'resuelto', dias: 18, desc: 'Al guardar la fecha de nacimiento el sistema almacena el día anterior por un problema de zona horaria.', pasos: '1. Editar un afiliado\n2. Cambiar fecha de nacimiento a 15/03/1960\n3. Guardar y reabrir', esp: 'La fecha queda como 15/03/1960.', act: 'La fecha queda como 14/03/1960.' },
  { c: 'IPS', t: 'mejora', titulo: 'Agregar filtro por rango de fechas en Solicitudes', dep: 'Beneficios', sub: 'Solicitudes', mod: 'Solicitudes', sev: 'baja', pri: 'media', est: 'nuevo', dias: 1, desc: 'Se requiere filtrar las solicitudes por rango de fechas de ingreso para facilitar el seguimiento diario.', pasos: '1. Ir a Solicitudes\n2. Revisar la barra de filtros', esp: 'Existe un filtro Desde/Hasta por fecha de ingreso.', act: 'Solo se puede filtrar por estado y RUT.' },
  { c: 'IPS', t: 'bug', titulo: 'Botón Guardar queda deshabilitado tras un error', dep: 'Beneficios', sub: 'Solicitudes', mod: 'Solicitudes', sev: 'media', pri: 'alta', est: 'en_revision', dias: 9, desc: 'Si el guardado falla por validación, el botón Guardar queda deshabilitado y hay que recargar la página.', pasos: '1. Crear solicitud sin adjunto\n2. Guardar (valida y falla)\n3. Completar el adjunto\n4. Intentar guardar', esp: 'El botón se habilita al corregir el error.', act: 'El botón sigue deshabilitado.' },
  { c: 'IPS', t: 'sugerencia', titulo: 'Mostrar resumen de la solicitud antes de enviarla', dep: 'Atención Usuarios', sub: 'Registro', mod: 'Solicitudes', sev: 'baja', pri: 'baja', est: 'abierto', dias: 12, desc: 'Sería útil una pantalla de resumen para confirmar los datos antes del envío definitivo.', pasos: '1. Completar el formulario de solicitud\n2. Presionar Enviar', esp: 'Se muestra un resumen para confirmar.', act: 'Se envía directamente sin confirmación.' },
  { c: 'IPS', t: 'bug', titulo: 'Reporte mensual exporta columnas desalineadas en Excel', dep: 'Finanzas', sub: 'Contabilidad', mod: 'Reportes', sev: 'media', pri: 'media', est: 'en_pruebas', dias: 14, desc: 'Al exportar el reporte mensual a Excel, las columnas de montos aparecen corridas una posición.', pasos: '1. Reportes > Mensual\n2. Seleccionar mes\n3. Exportar a Excel\n4. Abrir el archivo', esp: 'Cada monto queda bajo su encabezado.', act: 'Los montos quedan una columna a la derecha.' },
  { c: 'IPS', t: 'bug', titulo: 'Sesión se cierra a los 2 minutos de inactividad', dep: 'TI', sub: 'Soporte', mod: 'Login / Accesos', sev: 'alta', pri: 'alta', est: 'reabierto', dias: 22, desc: 'La sesión expira en 2 minutos y no en los 30 definidos, perdiendo datos del formulario en curso.', pasos: '1. Iniciar sesión\n2. Dejar la pantalla inactiva 2 minutos\n3. Intentar continuar', esp: 'La sesión dura 30 minutos de inactividad.', act: 'Redirige al login a los 2 minutos.' },
  { c: 'IPS', t: 'mejora', titulo: 'Permitir adjuntar varios archivos a la vez', dep: 'Beneficios', sub: 'Solicitudes', mod: 'Solicitudes', sev: 'baja', pri: 'media', est: 'cerrado', dias: 30, desc: 'Hoy se adjunta un archivo por vez; se solicita selección múltiple para ahorrar tiempo.', pasos: '1. Abrir una solicitud\n2. Clic en Adjuntar', esp: 'Permite seleccionar varios archivos.', act: 'Solo permite uno.' },
  { c: 'IPS', t: 'bug', titulo: 'Listado de afiliados no pagina más allá de la página 5', dep: 'Atención Usuarios', sub: 'Registro', mod: 'Afiliados', sev: 'alta', pri: 'media', est: 'rechazado', dias: 26, desc: 'Al avanzar de la página 5 el listado vuelve a la 1. Se descarta: ocurre solo con caché antiguo del navegador.', pasos: '1. Afiliados\n2. Ir a página 6', esp: 'Muestra la página 6.', act: 'Vuelve a la página 1 (caché antiguo).' },
  { c: 'IPS', t: 'bug', titulo: 'Correo de notificación llega sin el nombre del beneficiario', dep: 'Beneficios', sub: 'Pensiones', mod: 'Notificaciones', sev: 'media', pri: 'media', est: 'nuevo', dias: 0, desc: 'El correo automático de aprobación muestra "Estimado/a ," sin el nombre del beneficiario.', pasos: '1. Aprobar una solicitud\n2. Revisar el correo recibido', esp: 'El saludo incluye el nombre completo.', act: 'El saludo queda vacío.' },
  { c: 'IPS', t: 'bug', titulo: 'Cálculo de monto de pensión ignora el reajuste de enero', dep: 'Beneficios', sub: 'Pensiones', mod: 'Liquidaciones', sev: 'critica', pri: 'urgente', est: 'abierto', dias: 2, desc: 'El monto base no aplica el reajuste anual de enero, generando diferencias en las liquidaciones.', pasos: '1. Liquidaciones\n2. Generar para un pensionado de enero\n3. Comparar con el cálculo manual', esp: 'El monto incluye el reajuste vigente.', act: 'El monto corresponde al valor sin reajuste.' },

  { c: 'Hites', t: 'bug', titulo: 'Carrito pierde productos al iniciar sesión', dep: 'Comercial', sub: 'E-commerce', mod: 'Carrito', sev: 'alta', pri: 'alta', est: 'en_progreso', dias: 4, desc: 'Los productos agregados como invitado desaparecen al iniciar sesión durante la compra.', pasos: '1. Agregar 2 productos sin sesión\n2. Iniciar sesión\n3. Revisar el carrito', esp: 'El carrito conserva los productos.', act: 'El carrito queda vacío.' },
  { c: 'Hites', t: 'bug', titulo: 'Cupón de descuento se aplica dos veces', dep: 'Comercial', sub: 'Promociones', mod: 'Checkout', sev: 'critica', pri: 'urgente', est: 'en_revision', dias: 6, desc: 'Al refrescar la página de pago el cupón se vuelve a aplicar, duplicando el descuento.', pasos: '1. Agregar producto\n2. Aplicar cupón BIENVENIDO10\n3. Refrescar el checkout', esp: 'El descuento se aplica una sola vez.', act: 'El descuento se duplica.' },
  { c: 'Hites', t: 'mejora', titulo: 'Mostrar stock disponible por tienda en la ficha', dep: 'Operaciones', sub: 'Logística', mod: 'Catálogo', sev: 'baja', pri: 'media', est: 'abierto', dias: 10, desc: 'Los clientes piden ver en qué tiendas hay stock para retiro rápido.', pasos: '1. Abrir ficha de producto\n2. Buscar disponibilidad en tienda', esp: 'Se lista el stock por tienda.', act: 'No hay información de stock por tienda.' },
  { c: 'Hites', t: 'bug', titulo: 'Imágenes del catálogo no cargan en Safari', dep: 'Comercial', sub: 'E-commerce', mod: 'Catálogo', sev: 'media', pri: 'media', est: 'resuelto', dias: 20, desc: 'Las imágenes WebP no se visualizan en versiones antiguas de Safari.', pasos: '1. Abrir catálogo en Safari 13\n2. Revisar las imágenes', esp: 'Las imágenes se muestran.', act: 'Se ven cuadros vacíos.' },
  { c: 'Hites', t: 'bug', titulo: 'Error al pagar con tarjeta de débito', dep: 'Finanzas', sub: 'Pagos', mod: 'Checkout', sev: 'critica', pri: 'urgente', est: 'nuevo', dias: 0, desc: 'El pago con débito termina en "Transacción rechazada" aun con fondos suficientes.', pasos: '1. Completar compra\n2. Elegir débito\n3. Confirmar el pago', esp: 'El pago se procesa correctamente.', act: 'Mensaje "Transacción rechazada".' },
  { c: 'Hites', t: 'sugerencia', titulo: 'Agregar botón de lista de deseos en el listado', dep: 'Comercial', sub: 'E-commerce', mod: 'Catálogo', sev: 'baja', pri: 'baja', est: 'abierto', dias: 15, desc: 'Permitir guardar productos en una lista de deseos directamente desde el listado.', pasos: '1. Abrir un listado de productos', esp: 'Cada tarjeta tiene el ícono de favorito.', act: 'Solo existe en la ficha.' },
  { c: 'Hites', t: 'bug', titulo: 'Total del carrito no considera despacho gratis', dep: 'Comercial', sub: 'Promociones', mod: 'Carrito', sev: 'media', pri: 'alta', est: 'en_pruebas', dias: 8, desc: 'Compras sobre $50.000 deben tener despacho gratis y el total sigue sumando el despacho.', pasos: '1. Agregar productos por $60.000\n2. Ver el resumen', esp: 'Despacho $0.', act: 'Se suma $3.990 de despacho.' },
  { c: 'Hites', t: 'bug', titulo: 'Filtro por talla devuelve productos sin stock', dep: 'Operaciones', sub: 'Logística', mod: 'Catálogo', sev: 'baja', pri: 'baja', est: 'cerrado', dias: 28, desc: 'Al filtrar por talla M aparecen productos agotados en esa talla.', pasos: '1. Categoría Ropa\n2. Filtrar talla M', esp: 'Solo productos con stock en talla M.', act: 'Incluye agotados.' },
  { c: 'Hites', t: 'mejora', titulo: 'Seguimiento del pedido con mapa de despacho', dep: 'Operaciones', sub: 'Logística', mod: 'Pedidos', sev: 'media', pri: 'media', est: 'reabierto', dias: 24, desc: 'Mostrar el estado del despacho con línea de tiempo y ubicación aproximada.', pasos: '1. Mis pedidos\n2. Abrir un pedido en camino', esp: 'Línea de tiempo con hitos del despacho.', act: 'Solo muestra el estado en texto.' },
  { c: 'Hites', t: 'bug', titulo: 'Se puede comprar más unidades que el stock', dep: 'Comercial', sub: 'E-commerce', mod: 'Carrito', sev: 'alta', pri: 'alta', est: 'abierto', dias: 7, desc: 'El carrito permite aumentar cantidades sobre el stock disponible, generando quiebres.', pasos: '1. Producto con stock 2\n2. Cambiar cantidad a 5\n3. Pagar', esp: 'Limita la cantidad al stock.', act: 'Permite comprar 5 unidades.' },

  { c: 'Cámara de Comercio', t: 'bug', titulo: 'Certificado de socio se emite con vigencia errónea', dep: 'Membresías', sub: 'Certificados', mod: 'Certificados', sev: 'alta', pri: 'alta', est: 'en_progreso', dias: 5, desc: 'El certificado de socio muestra vigencia de 6 meses en lugar de 12.', pasos: '1. Certificados > Emitir\n2. Elegir Certificado de socio\n3. Revisar fecha de vigencia', esp: 'Vigencia de 12 meses.', act: 'Vigencia de 6 meses.' },
  { c: 'Cámara de Comercio', t: 'bug', titulo: 'Inscripción a evento no envía confirmación', dep: 'Eventos', sub: 'Inscripciones', mod: 'Eventos', sev: 'media', pri: 'media', est: 'abierto', dias: 11, desc: 'Tras inscribirse a un evento no llega el correo de confirmación con el código QR.', pasos: '1. Eventos > Seminario\n2. Inscribirse\n3. Revisar el correo', esp: 'Llega el correo con el QR.', act: 'No llega ningún correo.' },
  { c: 'Cámara de Comercio', t: 'mejora', titulo: 'Exportar nómina de asistentes a Excel', dep: 'Eventos', sub: 'Inscripciones', mod: 'Eventos', sev: 'baja', pri: 'media', est: 'nuevo', dias: 1, desc: 'Los organizadores necesitan descargar la nómina de asistentes de cada evento.', pasos: '1. Abrir un evento\n2. Buscar la opción de exportar', esp: 'Botón Exportar a Excel.', act: 'No existe la opción.' },
  { c: 'Cámara de Comercio', t: 'bug', titulo: 'Cuota anual duplicada para socios con pago mensual', dep: 'Finanzas', sub: 'Cobranza', mod: 'Cuotas', sev: 'critica', pri: 'urgente', est: 'en_revision', dias: 3, desc: 'Socios con plan mensual reciben además el cargo de la cuota anual.', pasos: '1. Seleccionar socio con plan mensual\n2. Generar cobranza del mes', esp: 'Solo la cuota mensual.', act: 'Se agrega la cuota anual.' },
  { c: 'Cámara de Comercio', t: 'sugerencia', titulo: 'Recordatorio automático de cuotas por vencer', dep: 'Finanzas', sub: 'Cobranza', mod: 'Notificaciones', sev: 'baja', pri: 'baja', est: 'abierto', dias: 16, desc: 'Enviar un correo 5 días antes del vencimiento de la cuota.', pasos: '1. Revisar configuración de notificaciones', esp: 'Existe un recordatorio previo.', act: 'Solo se avisa después del vencimiento.' },
  { c: 'Cámara de Comercio', t: 'bug', titulo: 'Buscador de socios distingue mayúsculas y tildes', dep: 'Membresías', sub: 'Socios', mod: 'Socios', sev: 'media', pri: 'media', est: 'resuelto', dias: 19, desc: 'Buscar "camara" no encuentra "Cámara"; la búsqueda debería ignorar tildes y mayúsculas.', pasos: '1. Socios\n2. Buscar "camara"', esp: 'Encuentra Cámara.', act: 'Sin resultados.' },
  { c: 'Cámara de Comercio', t: 'bug', titulo: 'Logo del certificado se ve pixelado al imprimir', dep: 'Membresías', sub: 'Certificados', mod: 'Certificados', sev: 'baja', pri: 'baja', est: 'cerrado', dias: 33, desc: 'El logo institucional del certificado en PDF pierde calidad al imprimirse.', pasos: '1. Emitir certificado\n2. Imprimir en A4', esp: 'Logo nítido.', act: 'Logo pixelado.' },
  { c: 'Cámara de Comercio', t: 'mejora', titulo: 'Panel de socios con indicadores de morosidad', dep: 'Finanzas', sub: 'Cobranza', mod: 'Socios', sev: 'media', pri: 'alta', est: 'en_pruebas', dias: 13, desc: 'Un panel con socios morosos por antigüedad de deuda para priorizar la cobranza.', pasos: '1. Socios > Reportes', esp: 'Existe un panel de morosidad.', act: 'No hay indicadores de morosidad.' },
];

async function main() {
  try { process.loadEnvFile('.env'); } catch { /* usa variables del sistema */ }
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error('Falta SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env'); process.exit(1); }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const chk = <T>(r: { data: T; error: any }, que: string): T => {
    if (r.error) { console.error(`${que}: ${r.error.message}`); process.exit(1); }
    return r.data;
  };

  if (process.argv.includes('--borrar')) {
    const r = chk(await db.from('incidencias').delete().eq('version', MARCA).select('id'), 'Borrar');
    console.log(`Se eliminaron ${(r as any[]).length} incidencias de ejemplo.`);
    return;
  }

  const existentes = chk(await db.from('incidencias').select('id', { count: 'exact', head: false }).eq('version', MARCA), 'Revisar');
  if ((existentes as any[]).length) {
    console.error('Ya hay incidencias de ejemplo. Elimínalas primero con: npm run sembrar-demo -- --borrar');
    process.exit(1);
  }

  const perfiles = chk(await db.from('perfiles').select('id,nombre,rol').eq('activo', true).in('rol', ['admin', 'editor']), 'Perfiles') as any[];
  if (!perfiles.length) { console.error('No hay usuarios admin/editor. Crea el administrador primero.'); process.exit(1); }
  const admin = perfiles.find((p) => p.rol === 'admin') || perfiles[0];
  const clientes = chk(await db.from('clientes').select('id,nombre'), 'Clientes') as any[];
  const idCliente = (n: string) => {
    const c = clientes.find((x) => x.nombre === n);
    if (!c) { console.error(`Falta el cliente "${n}". Ejecuta database/migracion_v3.sql o créalo en el módulo Clientes.`); process.exit(1); }
    return c.id as string;
  };

  const ahora = Date.now();
  // Orden cronologico para que el correlativo de cada cliente siga la fecha de creacion
  const orden = [...CASOS].sort((a, b) => b.dias - a.dias);
  let n = 0;
  for (const [i, k] of orden.entries()) {
    const creada = new Date(ahora - k.dias * DIA - (i % 7) * 36e5).toISOString();
    const resuelto = ['resuelto', 'cerrado'].includes(k.est);
    const creador = perfiles[i % perfiles.length];
    const fila = {
      cliente_id: idCliente(k.c), tipo: k.t, titulo: k.titulo, descripcion: k.desc,
      departamento: k.dep, subdepartamento: k.sub, modulo: k.mod, creado_por: creador.id,
      severidad: k.sev, prioridad: k.pri, pasos: k.pasos, resultado_esperado: k.esp, resultado_actual: k.act,
      entorno: ['QA · Chrome 130', 'UAT · Edge 129', 'QA · Firefox 131'][i % 3], version: MARCA, estado: k.est,
      resolucion: resuelto ? 'Corregido y validado en el ambiente de pruebas.' : null,
      // Algunas resueltas dentro de la ultima semana para que el KPI tenga datos
      resuelta_at: resuelto ? new Date(Math.max(+new Date(creada) + DIA, ahora - (i % 6) * DIA - 36e5)).toISOString() : null,
      created_at: creada,
    };
    const ins = chk(await db.from('incidencias').insert(fila).select('id,numero_cliente').single(), `Insertar "${k.titulo}"`) as any;
    const resp = [creador.id, ...(i % 5 === 0 && perfiles.length > 1 ? [perfiles[(i + 1) % perfiles.length].id] : [])];
    chk(await db.from('incidencia_responsables').insert([...new Set(resp)].map((p) => ({ incidencia_id: ins.id, perfil_id: p }))), 'Responsables');
    if (k.est !== 'nuevo') {
      const asig = [...new Set([perfiles[(i + 2) % perfiles.length].id, ...(i % 4 === 0 ? [admin.id] : [])])];
      chk(await db.from('incidencia_asignados').insert(asig.map((p) => ({ incidencia_id: ins.id, perfil_id: p }))), 'Asignados');
    }
    await db.from('historial').insert({ incidencia_id: ins.id, autor_id: creador.id, campo: 'creada', valor_nuevo: k.titulo, created_at: creada });
    if (k.est !== 'nuevo') {
      await db.from('historial').insert({ incidencia_id: ins.id, autor_id: admin.id, campo: 'estado', valor_anterior: 'nuevo', valor_nuevo: k.est });
    }
    if (i % 3 === 0 && k.est !== 'nuevo') {
      await db.from('comentarios').insert({ incidencia_id: ins.id, autor_id: admin.id, texto: 'Revisado con el equipo; se prioriza según la severidad indicada.' });
    }
    n++;
  }
  console.log(`Listo: ${n} incidencias de ejemplo creadas (versión "${MARCA}").`);
  console.log('Para eliminarlas: npm run sembrar-demo -- --borrar');
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });

// Uso:  npm run crear-admin -- correo@empresa.com "ContraseñaSegura1!" "Nombre" "Apellido"
import { createClient } from '@supabase/supabase-js';
import { pwFaltantes, PW_TXT } from '../auth/decorators';

async function main() {
  try { process.loadEnvFile('.env'); } catch { /* usa variables del sistema */ }
  const [email, password, nombres, apellido] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Uso: npm run crear-admin -- correo contraseña [nombre] [apellido]');
    process.exit(1);
  }
  const falta = pwFaltantes(password);
  if (falta.length) {
    console.error('La contraseña debe tener ' + falta.map((k) => PW_TXT[k]).join(', '));
    process.exit(1);
  }
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error('Falta SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env'); process.exit(1); }
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const mail = email.trim().toLowerCase();
  let id: string | undefined;
  const nuevo = await sb.auth.admin.createUser({ email: mail, password, email_confirm: true });
  if (nuevo.error) {
    if (!/already|registered/i.test(nuevo.error.message)) throw nuevo.error;
    const lista = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    id = (lista.data.users as any[]).find((u) => u.email?.toLowerCase() === mail)?.id;
    if (!id) throw new Error('El usuario existe pero no se pudo localizar');
    await sb.auth.admin.updateUserById(id, { password });
  } else id = nuevo.data.user.id;

  const { error } = await sb.from('perfiles').upsert({
    id, email: mail, rol: 'admin', activo: true, locked: false, fails: 0,
    nombres: nombres || null, apellido_paterno: apellido || null,
  });
  if (error) throw error;
  console.log(`Administrador listo: ${mail}`);
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });

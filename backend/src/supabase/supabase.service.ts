import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  /** Cliente con la secret key: acceso total, SOLO en el backend. */
  readonly client: SupabaseClient;
  readonly bucket: string;
  private readonly url: string;
  private readonly publishable?: string;

  constructor(config: ConfigService) {
    const url = config.get<string>('SUPABASE_URL');
    const key = config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) {
      throw new Error('Falta SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en backend/.env');
    }
    this.url = url;
    this.publishable = config.get<string>('SUPABASE_PUBLISHABLE_KEY') || undefined;
    this.client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    this.bucket = config.get<string>('SUPABASE_BUCKET') || 'evidencias';
  }

  /** Cliente nuevo (sin estado compartido) para iniciar sesion / recuperar contrasena. */
  anonClient(): SupabaseClient {
    if (!this.publishable) {
      throw new InternalServerErrorException('Falta SUPABASE_PUBLISHABLE_KEY en backend/.env');
    }
    return createClient(this.url, this.publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  }
}

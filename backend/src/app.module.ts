import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';
import { IncidenciasModule } from './incidencias/incidencias.module';
import { CatalogosModule } from './catalogos/catalogos.module';
import { EquipoModule } from './equipo/equipo.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { CasosModule } from './casos/casos.module';
import { InformesModule } from './informes/informes.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), SupabaseModule, AuthModule, IncidenciasModule,
    CatalogosModule, EquipoModule, DashboardModule, InformesModule, CasosModule,
  ],
})
export class AppModule {}

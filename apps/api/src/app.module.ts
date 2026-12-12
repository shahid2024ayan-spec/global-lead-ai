import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { MeController } from './me.controller.js';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

@Module({
  controllers: [HealthController, MeController],
  providers: [SupabaseAuthGuard],
})
export class AppModule {}

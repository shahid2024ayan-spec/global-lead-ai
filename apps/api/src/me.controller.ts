import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from './supabase-auth.guard.js';

type AuthenticatedRequest = { user: User };

@Controller('me')
@UseGuards(SupabaseAuthGuard)
export class MeController {
  @Get()
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    const { id, email, created_at, last_sign_in_at, app_metadata, user_metadata } = request.user;
    return {
      id,
      email: email ?? null,
      createdAt: created_at,
      lastSignInAt: last_sign_in_at ?? null,
      provider: typeof app_metadata?.provider === 'string' ? app_metadata.provider : 'email',
      displayName: typeof user_metadata?.display_name === 'string' ? user_metadata.display_name : null,
    };
  }
}

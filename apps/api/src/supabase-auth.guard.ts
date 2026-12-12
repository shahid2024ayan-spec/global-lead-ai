import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createClient, type User } from '@supabase/supabase-js';

type AuthenticatedRequest = { headers: { authorization?: string }; user?: User };

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly supabase: ReturnType<typeof createClient> | null;

  constructor() {
    const url = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    this.supabase = url && publishableKey ? createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }) : null;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.supabase) throw new ServiceUnavailableException('Authentication provider is not configured.');
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('A valid bearer token is required.');
    const token = authorization.slice('Bearer '.length).trim();
    if (!token) throw new UnauthorizedException('A valid bearer token is required.');
    const { data, error } = await this.supabase.auth.getUser(token);
    if (error || !data.user) throw new UnauthorizedException('Your session is invalid or expired.');
    request.user = data.user;
    return true;
  }
}

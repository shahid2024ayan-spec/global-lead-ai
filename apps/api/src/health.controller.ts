import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: 'ok',
      service: 'global-lead-ai-api',
      timestamp: new Date().toISOString(),
      integrations: {
        supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        tavilyConfigured: Boolean(process.env.TAVILY_API_KEY),
        placesConfigured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      },
    };
  }
}

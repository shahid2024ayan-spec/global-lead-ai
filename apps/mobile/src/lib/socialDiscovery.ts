import { supabase } from './supabase';

export type SocialOpportunity = {
  id: string;
  platform: string;
  post_url: string;
  author_name: string | null;
  post_text: string;
  posted_at: string | null;
  country: string | null;
  city: string | null;
  requested_service: string | null;
  budget_text: string | null;
  urgency: string;
  buying_intent: string | null;
  lead_score: number;
  score_reason: string | null;
  verification_status: string;
  created_at: string;
};
type ProviderItem = {
  platform?: string; post_url?: string; author_name?: string | null; post_text?: string;
  posted_at?: string | null; country?: string | null; city?: string | null;
  requested_service?: string; budget_text?: string | null; urgency?: string;
  buying_intent?: string; source_name?: string; score_reason?: string;
  verification_status?: string;
};
type ProviderResponse = {
  status: 'ok'; providerLabel: string; providerNote: string; searchedCount: number;
  results: ProviderItem[]; partial: boolean; partialError: string; queries: string[];
  providerErrors: string[];
};
export type SocialDiscoverySummary = {
  providerLabel: string; providerNote: string; searchedCount: number;
  candidateCount: number; savedCount: number; duplicateCount: number;
  partial: boolean; partialError: string; queries: string[];
};

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try { const parsed = new URL(value); return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null; }
  catch { return null; }
}

export async function loadSocialOpportunities(userId: string): Promise<SocialOpportunity[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from('social_opportunities')
    .select('id,platform,post_url,author_name,post_text,posted_at,country,city,requested_service,budget_text,urgency,buying_intent,lead_score,score_reason,verification_status,created_at')
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as SocialOpportunity[];
}

export async function discoverSocialOpportunities(input: {
  userId: string; skill: string; country: string; city?: string; maxResults: number;
}): Promise<SocialDiscoverySummary> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const skill = input.skill.trim().replace(/\s+/g, ' ');
  const country = input.country.trim();
  const city = (input.city ?? '').trim();
  const maxResults = Math.min(100, Math.max(1, Math.floor(input.maxResults)));
  if (skill.length < 2 || country.length < 2) throw new Error('Enter a valid skill and country.');

  const { data: project, error: projectError } = await supabase.from('search_projects').insert({
    user_id: input.userId, name: (skill + ' social — ' + (city ? city + ', ' : '') + country).slice(0, 120),
    target_scope: city ? 'city' : 'country', target_country: country, target_city: city || null,
    source_mode: 'social', status: 'running',
    preferences: { skill, country, city: city || null, maxResults, engine: 'social-discovery' },
  }).select('id').single();
  if (projectError || !project) throw new Error(projectError?.message ?? 'Could not create social search project.');

  const { data: job, error: jobError } = await supabase.from('search_jobs').insert({
    user_id: input.userId, project_id: project.id, status: 'running', progress: 5, started_at: new Date().toISOString(),
  }).select('id').single();
  if (jobError || !job) {
    await supabase.from('search_projects').update({ status: 'failed' }).eq('id', project.id).eq('user_id', input.userId);
    throw new Error(jobError?.message ?? 'Could not create social search job.');
  }

  try {
    const { data, error } = await supabase.functions.invoke('social-discovery', {
      body: { skill, country, city: city || null, maxResults },
    });
    if (error) throw new Error(error.message || 'Social discovery provider could not be reached.');
    const response = data as ProviderResponse | null;
    if (!response || response.status !== 'ok' || !Array.isArray(response.results)) {
      throw new Error((data as { error?: string } | null)?.error || 'Social discovery returned an invalid response.');
    }

    const valid = response.results.filter(item => safeUrl(item.post_url) && typeof item.post_text === 'string' && item.post_text.trim().length > 10);
    const urls = [...new Set(valid.map(item => safeUrl(item.post_url) as string))];
    let existing = new Set<string>();
    if (urls.length) {
      const { data: found, error: existingError } = await supabase.from('social_opportunities')
        .select('post_url').eq('user_id', input.userId).in('post_url', urls);
      if (existingError) throw new Error(existingError.message);
      existing = new Set((found ?? []).map(row => row.post_url));
    }
    const seen = new Set<string>();
    const fresh = valid.filter(item => {
      const url = safeUrl(item.post_url);
      if (!url || existing.has(url) || seen.has(url)) return false;
      seen.add(url); return true;
    }).slice(0, maxResults);

    const rows = fresh.map(item => ({
      user_id: input.userId, project_id: project.id, search_job_id: job.id,
      platform: String(item.platform || 'Public web').slice(0, 80),
      post_url: safeUrl(item.post_url)!,
      author_name: typeof item.author_name === 'string' ? item.author_name.slice(0, 200) : null,
      post_text: String(item.post_text).slice(0, 4000),
      posted_at: typeof item.posted_at === 'string' && !Number.isNaN(Date.parse(item.posted_at)) ? new Date(item.posted_at).toISOString() : null,
      country: typeof item.country === 'string' ? item.country : null,
      city: typeof item.city === 'string' ? item.city : null,
      requested_service: skill,
      budget_text: typeof item.budget_text === 'string' ? item.budget_text : null,
      urgency: ['low', 'medium', 'high'].includes(String(item.urgency)) ? item.urgency : 'unknown',
      buying_intent: String(item.buying_intent || 'possible_unverified').slice(0, 120),
      lead_score: 0,
      score_reason: String(item.score_reason || 'Review the original public source before qualification.').slice(0, 1000),
      verification_status: 'unverified',
    }));
    if (rows.length) {
      const { error: insertError } = await supabase.from('social_opportunities').insert(rows);
      if (insertError) throw new Error(insertError.message);
    }

    const partial = Boolean(response.partial);
    const partialError = String(response.partialError || '').slice(0, 500);
    const { error: jobUpdateError } = await supabase.from('search_jobs').update({
      status: 'completed', progress: 100, opportunities_found: rows.length,
      error_message: partial ? partialError : null, completed_at: new Date().toISOString(),
    }).eq('id', job.id).eq('user_id', input.userId);
    if (jobUpdateError) throw new Error(jobUpdateError.message);
    const { error: projectUpdateError } = await supabase.from('search_projects').update({ status: 'completed' })
      .eq('id', project.id).eq('user_id', input.userId);
    if (projectUpdateError) throw new Error(projectUpdateError.message);

    return {
      providerLabel: response.providerLabel, providerNote: response.providerNote,
      searchedCount: Number(response.searchedCount || 0), candidateCount: valid.length,
      savedCount: rows.length, duplicateCount: valid.length - rows.length,
      partial, partialError, queries: Array.isArray(response.queries) ? response.queries : [],
    };
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : 'Social discovery failed.';
    await supabase.from('search_jobs').update({ status: 'failed', error_message: message.slice(0, 500), completed_at: new Date().toISOString() })
      .eq('id', job.id).eq('user_id', input.userId);
    await supabase.from('search_projects').update({ status: 'failed' }).eq('id', project.id).eq('user_id', input.userId);
    throw new Error(message);
  }
}

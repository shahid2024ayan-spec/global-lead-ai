import { supabase } from './supabase';

export type BusinessLead = {
  id: string;
  business_name: string;
  website_url: string | null;
  public_email: string | null;
  public_phone: string | null;
  country: string | null;
  city: string | null;
  address: string | null;
  category: string | null;
  source_name: string;
  source_url: string | null;
  lead_score: number;
  verification_status: string;
  created_at: string;
};

type ProviderBusiness = {
  provider_id?: string;
  business_name?: string;
  website_url?: string | null;
  public_email?: string | null;
  public_phone?: string | null;
  country?: string | null;
  city?: string | null;
  address?: string | null;
  category?: string | null;
  source_name?: string;
  source_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

type ProviderResponse = {
  status: 'ok';
  provider: string;
  providerLabel: string;
  note: string;
  resultCount: number;
  target: number;
  queries: string[];
  providerErrors: string[];
  results: ProviderBusiness[];
};

export type DiscoverySummary = {
  provider: string;
  providerLabel: string;
  providerNote: string;
  searchedCount: number;
  savedCount: number;
  duplicateCount: number;
  queries: string[];
  providerErrors: string[];
};

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function loadBusinessLeads(userId: string): Promise<BusinessLead[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('business_leads')
    .select('id,business_name,website_url,public_email,public_phone,country,city,address,category,source_name,source_url,lead_score,verification_status,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as BusinessLead[];
}

export async function discoverBusinessLeads(input: {
  userId: string;
  skill: string;
  country: string;
  city?: string;
  maxResults: number;
}): Promise<DiscoverySummary> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const skill = input.skill.trim();
  const country = input.country.trim();
  const city = (input.city ?? '').trim();
  const maxResults = Math.min(100, Math.max(1, Math.floor(input.maxResults)));

  if (skill.length < 2) throw new Error('Enter a service or skill with at least 2 characters.');
  if (country.length < 2) throw new Error('Enter a target country.');
  if (!Number.isFinite(maxResults)) throw new Error('Choose a valid result target.');

  const { data: project, error: projectError } = await supabase
    .from('search_projects')
    .insert({
      user_id: input.userId,
      name: (skill + ' — ' + (city ? city + ', ' : '') + country).slice(0, 120),
      target_scope: city ? 'city' : 'country',
      target_country: country,
      target_city: city || null,
      source_mode: 'businesses',
      status: 'running',
      preferences: { skill, country, city: city || null, maxResults, engine: 'maps-business-discovery' },
    })
    .select('id')
    .single();
  if (projectError || !project) throw new Error(projectError?.message ?? 'Could not create the discovery project.');

  const { data: job, error: jobError } = await supabase
    .from('search_jobs')
    .insert({ user_id: input.userId, project_id: project.id, status: 'running', progress: 5, started_at: new Date().toISOString() })
    .select('id')
    .single();
  if (jobError || !job) {
    await supabase.from('search_projects').update({ status: 'failed' }).eq('id', project.id).eq('user_id', input.userId);
    throw new Error(jobError?.message ?? 'Could not create the discovery job.');
  }

  try {
    const { data, error } = await supabase.functions.invoke('maps-business-discovery', {
      body: { skill, country, city: city || null, maxResults },
    });
    if (error) throw new Error(error.message || 'Business discovery provider could not be reached.');
    const response = data as ProviderResponse | null;
    if (!response || response.status !== 'ok' || !Array.isArray(response.results)) {
      const message = (data as { error?: string } | null)?.error;
      throw new Error(message || 'Business discovery returned an invalid response.');
    }

    const candidates = response.results.filter((item) =>
      typeof item.business_name === 'string' &&
      item.business_name.trim().length > 1 &&
      safeUrl(item.source_url) !== null
    );
    const sourceUrls = [...new Set(candidates.map((item) => safeUrl(item.source_url) as string))];
    let existingUrls = new Set<string>();
    if (sourceUrls.length) {
      const { data: existing, error: existingError } = await supabase
        .from('business_leads')
        .select('source_url')
        .eq('user_id', input.userId)
        .in('source_url', sourceUrls);
      if (existingError) throw new Error(existingError.message);
      existingUrls = new Set((existing ?? []).map((row) => row.source_url).filter((url): url is string => typeof url === 'string'));
    }

    const uniqueInRun = new Set<string>();
    const fresh = candidates.filter((item) => {
      const source = safeUrl(item.source_url);
      if (!source || existingUrls.has(source) || uniqueInRun.has(source)) return false;
      uniqueInRun.add(source);
      return true;
    });

    const rows = fresh.map((item) => ({
      user_id: input.userId,
      project_id: project.id,
      search_job_id: job.id,
      business_name: (item.business_name ?? '').trim().slice(0, 240),
      website_url: safeUrl(item.website_url),
      public_email: typeof item.public_email === 'string' ? item.public_email.trim().slice(0, 200) : null,
      public_phone: typeof item.public_phone === 'string' ? item.public_phone.trim().slice(0, 80) : null,
      country: typeof item.country === 'string' && item.country.trim() ? item.country.trim().slice(0, 100) : country,
      city: typeof item.city === 'string' && item.city.trim() ? item.city.trim().slice(0, 100) : city || null,
      address: typeof item.address === 'string' ? item.address.slice(0, 500) : null,
      category: typeof item.category === 'string' ? item.category.slice(0, 120) : skill,
      source_name: typeof item.source_name === 'string' ? item.source_name : response.providerLabel,
      source_url: safeUrl(item.source_url),
      lead_score: 0,
      score_reason: 'Discovery candidate only. Verify business identity and inspect public evidence before outreach.',
      verification_status: 'unverified',
      website_audit: item.provider_id ? { providerId: item.provider_id, latitude: item.latitude ?? null, longitude: item.longitude ?? null } : {},
    }));

    if (rows.length) {
      const { error: insertError } = await supabase.from('business_leads').insert(rows);
      if (insertError) throw new Error(insertError.message);
    }

    const completedAt = new Date().toISOString();
    const { error: jobUpdateError } = await supabase.from('search_jobs').update({
      status: 'completed',
      progress: 100,
      businesses_found: rows.length,
      error_message: response.providerErrors?.length ? response.providerErrors.join(' ').slice(0, 500) : null,
      completed_at: completedAt,
    }).eq('id', job.id).eq('user_id', input.userId);
    if (jobUpdateError) throw new Error(jobUpdateError.message);

    const { error: projectUpdateError } = await supabase.from('search_projects')
      .update({ status: 'completed' }).eq('id', project.id).eq('user_id', input.userId);
    if (projectUpdateError) throw new Error(projectUpdateError.message);

    return {
      provider: response.provider,
      providerLabel: response.providerLabel,
      providerNote: response.note,
      searchedCount: Number(response.resultCount ?? candidates.length),
      savedCount: rows.length,
      duplicateCount: candidates.length - rows.length,
      queries: Array.isArray(response.queries) ? response.queries : [],
      providerErrors: Array.isArray(response.providerErrors) ? response.providerErrors : [],
    };
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : 'Business discovery failed.';
    await supabase.from('search_jobs').update({
      status: 'failed', error_message: message.slice(0, 500), completed_at: new Date().toISOString(),
    }).eq('id', job.id).eq('user_id', input.userId);
    await supabase.from('search_projects').update({ status: 'failed' }).eq('id', project.id).eq('user_id', input.userId);
    throw new Error(message);
  }
}

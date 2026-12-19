import { supabase } from './supabase';

export type EnrichmentResult = {
  status: 'ok';
  leadId: string;
  checkedAt: string;
  confidence: number;
  confidenceParts: Record<string, number>;
  website: { status: string; httpStatus?: number | null; pageLoadMs?: number | null; title?: string | null; metaDescription?: string | null; mobileResponsive?: boolean | null; issues?: string[] };
  email: { value: string; source: string; syntaxValid: boolean; deliverability: string; ownership: string } | null;
  phone: { value: string; source: string; status: string } | null;
  socialProfiles: string[];
  contactLinks: string[];
  evidenceCount: number;
  verificationStatus: string;
  note: string;
};

export async function enrichBusinessLead(businessLeadId: string): Promise<EnrichmentResult> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('lead-enrichment', { body: { businessLeadId } });
  if (error) throw new Error(error.message || 'Lead enrichment request failed.');
  if (!data || data.status !== 'ok') throw new Error(data?.error || 'Invalid enrichment response.');
  return data as EnrichmentResult;
}

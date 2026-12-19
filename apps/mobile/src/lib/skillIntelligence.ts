import { supabase } from './supabase';
export type SkillProfile = {
  primarySkill: string; category: string; relatedServices: string[]; synonyms: string[];
  buyerIntentKeywords: string[]; problemKeywords: string[]; longTailQueries: string[];
  excludeKeywords: string[]; tavilyQueries: Record<string, string[]>; engine: string;
};
export type LeadScoreSummary = {
  skill: string; scored: number; businessCount: number; socialCount: number;
  highPotential: number; review: number; lowSignal: number; employmentListings: number;
  results: { id: string; type: 'business' | 'social'; score: number; reason: string; category: string }[];
  note: string;
};
export async function generateSkillProfile(input: { userId: string; skill: string; market: string; niche?: string; language: string }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('skill-intelligence', { body: { skill: input.skill.trim(), market: input.market.trim(), niche: input.niche?.trim() || '', language: input.language.trim() } });
  if (error) throw new Error(error.message || 'Skill intelligence request failed.');
  if (!data || data.status !== 'ok' || !data.profile) throw new Error(data?.error || 'Invalid skill profile response.');
  return { profile: { ...data.profile, engine: data.engine } as SkillProfile, note: String(data.note || '') };
}
export async function scoreMyLeads(input: { userId: string; skill: string }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('score-leads', { body: { skill: input.skill.trim() } });
  if (error) throw new Error(error.message || 'Lead scoring request failed.');
  if (!data || data.status !== 'ok') throw new Error(data?.error || 'Invalid scoring response.');
  return data as LeadScoreSummary;
}

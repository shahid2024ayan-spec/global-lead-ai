import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (v: unknown, max = 120) => typeof v === "string" ? v.trim().slice(0, max) : "";
const words = (v: string) => v.toLowerCase().replace(/[^a-z0-9+#. ]/g, " ").split(/\s+/).filter(x => x.length > 2);
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
function scoreSocial(row: Record<string, any>, profile: Record<string, any>) {
  const text = [row.post_text, row.requested_service, row.buying_intent].filter(Boolean).join(" ").toLowerCase();
  const terms = [...new Set([profile.primarySkill, ...(profile.synonyms || []), ...(profile.relatedServices || [])].flatMap((x: string) => words(String(x))))];
  const matched = terms.filter(term => text.includes(term));
  const skillFit = Math.min(30, matched.length ? 12 + Math.min(18, matched.length * 4) : 0);
  const intents = ["looking for", "need a", "need help", "hiring", "seeking", "recommend", "who can", "project", "request for proposal", "looking to outsource", "freelance"];
  const intentMatches = intents.filter(term => text.includes(term));
  const intentScore = Math.min(25, intentMatches.length * 7 + (row.buying_intent === "possible_unverified" ? 4 : 0));
  const budgetScore = row.budget_text ? 10 : /\$|usd|eur|gbp|pkr|budget|\b\d{2,}\b/i.test(text) ? 7 : 0;
  const date = row.posted_at || row.created_at, ageDays = date ? Math.max(0, (Date.now() - new Date(date).getTime()) / 86400000) : 999;
  const recencyScore = ageDays <= 7 ? 15 : ageDays <= 30 ? 12 : ageDays <= 90 ? 6 : 2;
  const target = String(profile.targetMarket || "Worldwide").toLowerCase();
  const geoText = [row.country, row.city].filter(Boolean).join(" ").toLowerCase();
  const locationScore = target === "worldwide" ? 10 : geoText.includes(target) ? 10 : geoText ? 4 : 3;
  const sourceScore = /^https:\/\//i.test(String(row.post_url || "")) ? 10 : 4;
  const parts = { skillFit, buyingIntent: intentScore, budgetSignal: budgetScore, recency: recencyScore, location: locationScore, publicSource: sourceScore };
  let score = clamp(Object.values(parts).reduce((a, b) => a + b, 0));
  const employment = row.buying_intent === "employment_listing_not_client_request" || String(row.platform).toLowerCase() === "remote jobs";
  if (employment) score = Math.min(score, 15);
  const reasons = Object.entries(parts).map(([key, value]) => key + " " + value).join("; ");
  return { score, parts, reason: (reasons + (employment ? "; employment listing, not a confirmed buyer request" : "; public indexed result; verify original post and buyer intent")).slice(0, 900), category: employment ? "employment_listing" : score >= 70 ? "high_potential" : score >= 40 ? "review" : "low_signal" };
}
function scoreBusiness(row: Record<string, any>, profile: Record<string, any>) {
  const categoryText = [row.category, row.business_name, row.recommended_service, ...(Array.isArray(row.identified_gaps) ? row.identified_gaps : [])].filter(Boolean).join(" ").toLowerCase();
  const terms = [...new Set([profile.primarySkill, ...(profile.synonyms || []), ...(profile.relatedServices || []), ...(profile.problemKeywords || [])].flatMap((x: string) => words(String(x))))];
  const matches = terms.filter(term => categoryText.includes(term));
  const fit = Math.min(30, matches.length ? 10 + Math.min(20, matches.length * 4) : 0);
  const quality = row.website_quality === "missing" ? 25 : row.website_quality === "needs_improvement" ? 20 : row.website_quality === "good" ? 3 : 8;
  const contacts = (row.public_email ? 6 : 0) + (row.public_phone ? 4 : 0);
  const completeness = (row.category ? 3 : 0) + (row.city ? 3 : 0) + (row.country ? 4 : 0);
  const audit = row.website_status === "working" ? 12 : row.website_status === "http_error" || row.website_status === "unreachable" ? 10 : row.website_status === "missing" ? 12 : 5;
  const source = /^https:\/\//i.test(String(row.source_url || "")) ? 5 : 2;
  const parts = { serviceFit: fit, websiteOpportunity: quality, publicContacts: contacts, profileCompleteness: completeness, websiteSignals: audit, sourceEvidence: source };
  const score = clamp(Object.values(parts).reduce((a, b) => a + b, 0));
  const reason = Object.entries(parts).map(([key, value]) => key + " " + value).join("; ") + "; score is a prioritization estimate, not verified buying intent";
  return { score, parts, reason: reason.slice(0, 900), category: score >= 70 ? "high_potential" : score >= 40 ? "review" : "low_signal" };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL"), anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return reply({ error: "Backend auth configuration is incomplete" }, 503);
  const db = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await db.auth.getUser();
  if (authError || !authData.user) return reply({ error: "Invalid or expired session" }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const skill = clean(body.skill, 120);
  if (skill.length < 2) return reply({ error: "Generate a skill profile first, then score your leads." }, 400);
  const { data: savedProfile, error: profileError } = await db.from("skill_profiles").select("profile").eq("user_id", authData.user.id).eq("skill_name", skill).maybeSingle();
  if (profileError) return reply({ error: "Could not load your saved skill profile." }, 500);
  if (!savedProfile?.profile) return reply({ error: "No saved profile for this skill. Generate it first." }, 404);
  const profile = savedProfile.profile as Record<string, any>;
  const [businessResult, socialResult] = await Promise.all([
    db.from("business_leads").select("id,business_name,category,website_quality,website_status,public_email,public_phone,country,city,source_url,recommended_service,identified_gaps,created_at").eq("user_id", authData.user.id).order("created_at", { ascending: false }).limit(100),
    db.from("social_opportunities").select("id,platform,post_url,post_text,posted_at,country,city,requested_service,budget_text,buying_intent,lead_score,created_at").eq("user_id", authData.user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (businessResult.error || socialResult.error) return reply({ error: "Could not load your leads for scoring." }, 500);
  const businessRows = businessResult.data || [], socialRows = socialResult.data || [];
  const updates = [
    ...businessRows.map((row: Record<string, any>) => ({ type: "business" as const, id: row.id, ...scoreBusiness(row, profile) })),
    ...socialRows.map((row: Record<string, any>) => ({ type: "social" as const, id: row.id, ...scoreSocial(row, profile) })),
  ];
  for (let i = 0; i < updates.length; i += 10) {
    const batch = updates.slice(i, i + 10);
    const results = await Promise.all(batch.map(item => item.type === "business"
      ? db.from("business_leads").update({ lead_score: item.score, score_reason: item.reason }).eq("id", item.id).eq("user_id", authData.user.id)
      : db.from("social_opportunities").update({ lead_score: item.score, score_reason: item.reason }).eq("id", item.id).eq("user_id", authData.user.id)));
    if (results.some(result => result.error)) return reply({ error: "Some scores could not be saved. Retry the scoring run." }, 500);
  }
  const all = updates.filter(item => item.category !== "employment_listing");
  return reply({
    status: "ok", skill, engine: "transparent-rules-v1", scored: updates.length,
    businessCount: businessRows.length, socialCount: socialRows.length,
    highPotential: all.filter(item => item.score >= 70).length,
    review: all.filter(item => item.score >= 40 && item.score < 70).length,
    lowSignal: all.filter(item => item.score < 40).length,
    employmentListings: updates.filter(item => item.category === "employment_listing").length,
    results: updates.sort((a, b) => b.score - a.score).slice(0, 20),
    note: "Scores prioritize visible fit, public buyer-intent signals, freshness, profile completeness and source evidence. They are not proof of a real buyer, budget, or guaranteed conversion.",
  });
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

function publicUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  try {
    const u = new URL(raw);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return null;
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") ||
        host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".test") ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") ||
        host === "metadata.google.internal") return null;
    return u;
  } catch { return null; }
}
async function readLimited(response: Response, maxBytes = 350_000): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let out = "", total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const part = value.slice(0, maxBytes - total);
      total += part.length;
      out += decoder.decode(part, { stream: true });
      if (part.length < value.length) break;
    }
  } finally { try { await reader.cancel(); } catch { /* closed */ } }
  return out + decoder.decode();
}
const decode = (s: string) => s.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const uniq = (items: string[], max: number) => [...new Set(items.map(x => x.trim()).filter(Boolean))].slice(0, max);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return reply({ error: "Backend configuration unavailable" }, 503);
  const db = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await db.auth.getUser();
  if (authError || !auth.user) return reply({ error: "Invalid or expired session" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON body" }, 400); }
  const id = typeof body.businessLeadId === "string" ? body.businessLeadId : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "A valid businessLeadId is required" }, 400);

  const { data: lead, error: leadError } = await db.from("business_leads")
    .select("id,business_name,website_url,public_email,public_phone,country,city,address,category,source_name,source_url")
    .eq("id", id).eq("user_id", auth.user.id).maybeSingle();
  if (leadError) return reply({ error: "Could not load lead" }, 500);
  if (!lead) return reply({ error: "Lead not found in your account" }, 404);

  const checkedAt = new Date().toISOString();
  const target = publicUrl(lead.website_url);
  let website: Record<string, unknown> = {
    status: lead.website_url ? "not_checked" : "missing",
    httpStatus: null, finalUrl: null, pageLoadMs: null, title: null,
    metaDescription: null, mobileResponsive: null, htmlChecked: false, issues: [],
  };
  let html = "";
  if (target) {
    const started = Date.now();
    try {
      // Redirects are not followed: this prevents an untrusted redirect from targeting internal hosts.
      const response = await fetch(target.toString(), {
        redirect: "manual", signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "GlobalLeadAI-Enrichment/1.0", "Accept": "text/html,application/xhtml+xml" },
      });
      const elapsed = Date.now() - started;
      if (response.status >= 300 && response.status < 400) {
        website = { ...website, status: "redirected_unchecked", httpStatus: response.status, finalUrl: target.toString(), pageLoadMs: elapsed, issues: ["Redirect detected; destination was not followed for safety."] };
      } else if (!response.ok) {
        website = { ...website, status: "http_error", httpStatus: response.status, finalUrl: target.toString(), pageLoadMs: elapsed, issues: [`Website returned HTTP ${response.status}.`] };
      } else if (!(response.headers.get("content-type") || "").toLowerCase().includes("text/html")) {
        website = { ...website, status: "non_html", httpStatus: response.status, finalUrl: target.toString(), pageLoadMs: elapsed, issues: ["Response is not HTML; page metadata was not assessed."] };
      } else {
        html = await readLimited(response);
        const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
        const desc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1]
          ?? html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i)?.[1];
        const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
        const h1 = (html.match(/<h1\b/gi) || []).length;
        const issues: string[] = [];
        if (!title) issues.push("Missing page title.");
        if (!desc) issues.push("Missing meta description.");
        if (!viewport) issues.push("Missing mobile viewport tag.");
        if (!h1) issues.push("No H1 heading in fetched HTML.");
        website = { status: "working", httpStatus: response.status, finalUrl: target.toString(), pageLoadMs: elapsed,
          title: title ? decode(title).slice(0, 180) : null, metaDescription: desc ? decode(desc).slice(0, 300) : null,
          mobileResponsive: viewport, h1Count: h1, htmlBytesChecked: html.length, htmlChecked: true, issues };
      }
    } catch (e) {
      website = { ...website, status: "unreachable", pageLoadMs: Date.now() - started,
        issues: [e instanceof DOMException && e.name === "TimeoutError" ? "Website request timed out." : "Website could not be reached from the audit service."] };
    }
  } else if (lead.website_url) {
    website = { ...website, status: "invalid_url", issues: ["Website URL was rejected because it is not a public HTTP/HTTPS hostname."] };
  }

  const emailMatches = html.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const pageEmails = uniq(emailMatches.map(x => x.toLowerCase()), 8)
    .filter(x => !/\.(png|jpg|jpeg|gif|webp|svg)$/i.test(x));
  const mailto = [...html.matchAll(/href=["']mailto:([^"'?]+)/gi)].map(m => { try { return decodeURIComponent(m[1]).toLowerCase(); } catch { return m[1].toLowerCase(); } });
  const emails = uniq([...pageEmails, ...mailto], 8);
  const phoneMatches = html.match(/(?:\+?\d[\d\s().-]{7,}\d)/g) || [];
  const phones = uniq(phoneMatches.map(x => x.replace(/\s+/g, " ").trim()), 8);
  const socialHosts = ["linkedin.com", "facebook.com", "instagram.com", "x.com", "twitter.com", "youtube.com", "tiktok.com"];
  const socialProfiles = uniq([...html.matchAll(/href=["'](https?:\/\/[^"'\s<>]+)["']/gi)]
    .map(m => m[1].replace(/&amp;/g, "&"))
    .filter(link => { try { const h = new URL(link).hostname.toLowerCase(); return socialHosts.some(s => h === s || h.endsWith("." + s)); } catch { return false; } }), 12);
  const contactLinks = uniq([...html.matchAll(/href=["']([^"'#]+)["'][^>]*>([\s\S]{0,120})/gi)]
    .filter(m => /contact|about|support|reach us/i.test(decode(m[1] + " " + m[2])))
    .map(m => { try { return new URL(m[1], target || undefined).toString(); } catch { return ""; } }), 8)
    .filter(x => !!publicUrl(x));

  const existingEmail = typeof lead.public_email === "string" ? lead.public_email.trim().toLowerCase() : "";
  const email = existingEmail || emails[0] || null;
  const phone = (typeof lead.public_phone === "string" && lead.public_phone.trim()) || phones[0] || null;
  const emailSyntaxValid = email ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) : false;
  const confidenceParts = {
    businessName: lead.business_name ? 15 : 0,
    sourceUrl: publicUrl(lead.source_url) ? 15 : 0,
    websiteResponded: website.status === "working" ? 20 : 0,
    publicEmail: email ? 15 : 0,
    emailSyntax: emailSyntaxValid ? 5 : 0,
    publicPhone: phone ? 10 : 0,
    location: (lead.city ? 5 : 0) + (lead.country ? 5 : 0),
    category: lead.category ? 5 : 0,
    publicSocialProfile: socialProfiles.length ? 5 : 0,
  };
  const confidence = Math.min(100, Object.values(confidenceParts).reduce((a, b) => a + b, 0));
  const contactVerification = {
    email: email ? { value: email, source: existingEmail ? "business_listing" : "public_website", syntaxValid: emailSyntaxValid, deliverability: "not_tested", ownership: "not_confirmed" } : null,
    phone: phone ? { value: phone, source: lead.public_phone ? "business_listing" : "public_website", status: "publicly_listed_unconfirmed" } : null,
    socialProfiles,
    contactLinks,
    checkedAt,
  };
  const enrichment = {
    checkedAt, website, discoveredEmails: emails, discoveredPhones: phones,
    socialProfiles, contactLinks, confidenceParts,
    limitations: ["Email syntax is checked only; mailbox deliverability and ownership are not confirmed.",
      "Phone numbers and social profiles are public-page observations, not identity verification.",
      "Website checks inspect limited homepage HTML and do not render JavaScript or take screenshots."],
  };
  const evidenceRows: Array<Record<string, unknown>> = [];
  if (website.status === "working" && target) evidenceRows.push({
    user_id: auth.user.id, business_lead_id: id, evidence_type: "website_http_check",
    description: `Public website responded with HTTP ${website.httpStatus}; HTML metadata inspected.`,
    evidence_url: target.toString(), observed_at: checkedAt,
  });
  for (const _address of emails) evidenceRows.push({
    user_id: auth.user.id, business_lead_id: id, evidence_type: "public_contact_email",
    description: "Email address observed in public website HTML; deliverability and ownership not confirmed.",
    evidence_url: target?.toString() || publicUrl(lead.source_url)?.toString() || null, observed_at: checkedAt,
  });
  const { error: evidenceError } = evidenceRows.length ? await db.from("lead_evidence").insert(evidenceRows) : { error: null };
  if (evidenceError) return reply({ error: "Enrichment ran but evidence could not be saved." }, 500);

  const { data: saved, error: saveError } = await db.from("business_leads").update({
    public_email: email, public_phone: phone, website_status: website.status, website_audit: website,
    mobile_responsive: typeof website.mobileResponsive === "boolean" ? website.mobileResponsive : null,
    page_load_ms: typeof website.pageLoadMs === "number" ? website.pageLoadMs : null,
    seo_issues: Array.isArray(website.issues) ? website.issues : [],
    website_audited_at: checkedAt, enrichment_data: enrichment,
    contact_verification: contactVerification, data_confidence: confidence, enriched_at: checkedAt,
    verification_status: confidence >= 75 ? "partially_verified" : "unverified",
    last_verified_at: checkedAt,
  }).eq("id", id).eq("user_id", auth.user.id).select("id").maybeSingle();
  if (saveError || !saved) return reply({ error: "Enrichment could not be saved. Please retry." }, 500);

  return reply({
    status: "ok", leadId: id, checkedAt, confidence, confidenceParts,
    website, email: contactVerification.email, phone: contactVerification.phone,
    socialProfiles, contactLinks, evidenceCount: evidenceRows.length,
    verificationStatus: confidence >= 75 ? "partially_verified" : "unverified",
    note: "Confidence measures available public evidence, not buyer intent, identity proof, email deliverability, or guaranteed contact accuracy.",
  });
});

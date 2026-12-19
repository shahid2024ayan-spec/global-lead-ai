import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}
function tag(block: string, name: string): string {
  const match = block.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? decodeXml(match[1]) : "";
}
function platformFrom(source: string): string {
  const s = source.toLowerCase();
  if (s.includes("linkedin")) return "LinkedIn";
  if (s.includes("facebook")) return "Facebook";
  if (s.includes("instagram")) return "Instagram";
  if (s.includes("reddit")) return "Reddit";
  if (s.includes("twitter") || s.includes("x.com")) return "X";
  if (s.includes("threads")) return "Threads";
  return source || "Public web";
}
function safeHttpUrl(raw: string): string | null {
  try { const u = new URL(raw); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null; }
  catch { return null; }
}
function makeQueries(skill: string, area: string): string[] {
  const patterns = [
    ['"looking for"', "site:linkedin.com/posts"],
    ['"need a"', "site:facebook.com"],
    ['"hiring a"', "site:linkedin.com"],
    ['"seeking"', "site:x.com OR site:twitter.com"],
    ['"looking for"', "site:reddit.com"],
    ['"need help with"', "site:instagram.com OR site:threads.net"],
    ['"freelance project"', "site:facebook.com"],
    ['"request for proposal"', "site:linkedin.com"],
  ];
  return patterns.map(([intent, domain]) => `${domain} ${intent} "${skill}" "${area}"`);
}
async function googleNews(query: string): Promise<Record<string, unknown>[]> {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", query);
  url.searchParams.set("hl", "en");
  url.searchParams.set("gl", "US");
  url.searchParams.set("ceid", "US:en");
  const response = await fetch(url, { headers: { "User-Agent": "GlobalLeadAI/1.0 (public RSS discovery)", "Accept": "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("RSS provider HTTP " + response.status);
  const xml = await response.text();
  const results: Record<string, unknown>[] = [];
  const matcher = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(xml)) !== null) {
    const block = match[1];
    const title = tag(block, "title");
    const rawLink = tag(block, "link");
    const postUrl = safeHttpUrl(rawLink);
    const description = tag(block, "description");
    const source = tag(block, "source") || "Public web index";
    const published = tag(block, "pubDate");
    if (!postUrl || title.length < 8) continue;
    results.push({
      platform: platformFrom(source),
      post_url: postUrl,
      author_name: null,
      post_text: (title + (description ? " — " + description : "")).slice(0, 3500),
      posted_at: published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : null,
      country: null,
      city: null,
      requested_service: "",
      budget_text: null,
      urgency: "unknown",
      buying_intent: "possible_unverified",
      source_name: source,
      score_reason: "Publicly indexed RSS result. Review the original source to confirm the request and its date.",
      verification_status: "unverified",
    });
  }
  return results;
}
async function remoteJobs(skill: string): Promise<Record<string, unknown>[]> {
  const url = new URL("https://remotive.com/api/remote-jobs");
  url.searchParams.set("search", skill);
  url.searchParams.set("limit", "20");
  const response = await fetch(url, { headers: { "Accept": "application/json", "User-Agent": "GlobalLeadAI/1.0" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Remotive provider HTTP " + response.status);
  const body = await response.json();
  return (Array.isArray(body.jobs) ? body.jobs : []).map((job: Record<string, unknown>) => ({
    platform: "Remote jobs",
    post_url: safeHttpUrl(String(job.url ?? "")),
    author_name: typeof job.company_name === "string" ? job.company_name : null,
    post_text: (String(job.title ?? "Remote role") + " — " + String(job.description ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 3500),
    posted_at: typeof job.publication_date === "string" && !Number.isNaN(Date.parse(job.publication_date)) ? new Date(job.publication_date).toISOString() : null,
    country: null,
    city: null,
    requested_service: skill,
    budget_text: null,
    urgency: "unknown",
    buying_intent: "employment_listing_not_client_request",
    source_name: "Remotive public jobs API",
    score_reason: "Employment listing, not necessarily a freelance client opportunity.",
    verification_status: "unverified",
  })).filter((item: Record<string, unknown>) => typeof item.post_url === "string");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return reply({ error: "Backend auth configuration is incomplete" }, 503);
  const client = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) return reply({ error: "Invalid or expired session" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const skill = typeof body.skill === "string" ? body.skill.trim().replace(/\s+/g, " ").slice(0, 100) : "";
  const country = typeof body.country === "string" ? body.country.trim().slice(0, 100) : "";
  const city = typeof body.city === "string" ? body.city.trim().slice(0, 100) : "";
  const maxResults = typeof body.maxResults === "number" ? Math.floor(body.maxResults) : 40;
  if (skill.length < 2 || country.length < 2) return reply({ error: "Enter a skill and country." }, 400);
  if (maxResults < 1 || maxResults > 100) return reply({ error: "Result target must be between 1 and 100." }, 400);

  const area = city ? city + ", " + country : country;
  const queries = makeQueries(skill, area);
  const results = new Map<string, Record<string, unknown>>();
  const errors: string[] = [];
  const batches = await Promise.allSettled(queries.map(query => googleNews(query)));
  for (let i = 0; i < batches.length; i++) {
    const item = batches[i];
    if (item.status === "rejected") errors.push("Public RSS query " + (i + 1) + " unavailable.");
    else for (const row of item.value) {
      const url = String(row.post_url);
      if (!results.has(url)) results.set(url, { ...row, requested_service: skill });
    }
  }
  try {
    for (const row of await remoteJobs(skill)) {
      const url = String(row.post_url);
      if (!results.has(url)) results.set(url, row);
    }
  } catch { errors.push("Remote jobs feed unavailable."); }

  const rows = [...results.values()].slice(0, maxResults);
  return reply({
    status: "ok",
    provider: "google-news-rss+remotive",
    providerLabel: "Public indexed social/web RSS + remote jobs",
    searchedCount: queries.length,
    queryCount: queries.length,
    queries,
    results: rows,
    resultCount: rows.length,
    target: maxResults,
    partial: errors.length > 0 || rows.length < maxResults,
    partialError: errors.join(" ") || (rows.length < maxResults ? "Public indexes returned fewer results than requested." : ""),
    providerErrors: errors,
    providerNote: "Publicly indexed pages only. Social-network coverage depends on search indexing; remote jobs are labelled separately and are not treated as confirmed freelance buyers. No private accounts are accessed.",
    templateLibrarySize: 8,
    generatedAt: new Date().toISOString(),
  });
});

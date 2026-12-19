# GlobalLead AI — Discovery Architecture

## Two independent discovery engines

### 1. Business discovery (Maps-first)

Flow:

`Skill + Country + optional City → Google Places Text Search → dedupe → business candidates → public website discovery → website audit → lead score`

- Supabase Edge Function: `maps-business-discovery`
- Preferred provider: Google Places API (New), Text Search.
- Free fallback: OpenStreetMap Nominatim + Overpass. The fallback requires a city and its coverage/contact fields can be incomplete.
- Each search builds five bounded queries from the user's skill and broad buyer-industry groups. The skill is included in every query; a result is still only a business listing, not proof that the business is actively buying that service.
- The UI target is up to 100 listings. The provider may return fewer; no result count is guaranteed.
- Google Places Text Search is requested with Pro-tier fields only. Website URL and phone are deliberately not requested from the Enterprise tier. Public website candidates are looked up separately during enrichment.

### 2. Social opportunity discovery

Flow:

`Skill + Country + optional City → authenticated social-discovery Edge Function → bounded public RSS queries → source validation → user-level dedupe → saved candidates`

- Live Supabase Edge Function: `social-discovery` (JWT required).
- Public search provider: Google News RSS, queried with bounded site-specific patterns for LinkedIn, Facebook, X/Twitter, Reddit and Threads; Instagram is included in the query coverage plan but may not be indexed in RSS.
- Separate employment source: Remotive public remote-jobs API. Job listings are labelled `Remote jobs` and are not presented as freelance buyer requests.
- The existing `social-query-plan` Edge Function remains a separate query-template planner; it is not the live fetch provider for the native Module 04 screen.
- Each run issues at most eight RSS searches plus one remote-jobs request. Result targets are capped at 100; providers may return fewer.
- This is **not** direct authenticated API access to social networks. Only publicly indexed content can appear; private posts/accounts are never accessed.

## Module 04 — Social discovery delivery

- Supabase Edge Function: `social-discovery` (JWT required).
- Query patterns cover public indexed LinkedIn, Facebook, Instagram, X, Reddit and Threads results.
- Provider: Google News RSS public index; results preserve the RSS source URL and provider/source label.
- Remotive public remote-job listings are included as a separate `Remote jobs` category, never represented as freelance buyer requests.
- Search results are persisted in `social_opportunities` with user ownership, source URLs, and unverified status. Existing RLS policies remain the access boundary.
- Query batch is bounded to eight RSS queries plus one remote-jobs feed request. Result targets are capped at 100; public providers can return fewer.
- This is not direct authenticated access to social platforms. Only publicly indexed results may appear. No private content, guessed contacts, budgets, or automatic outreach.

## Website enrichment and audit

- Supabase Edge Function: `lead-enrich-score`
- Searches public indexed pages for a potential business website, then performs a bounded HTTP/HTML check.
- Saves HTTP availability, response time, viewport-meta detection, page title, meta description, H1/image-alt signals and basic technical SEO issues.
- A website found by public search is labelled a **potential website candidate** until the business identity/ownership is confirmed.
- A viewport meta tag is only a mobile-readiness signal; it does not prove full responsive behavior.
- No browser screenshot or Lighthouse run is performed, so visual design freshness and Core Web Vitals still require a dedicated browser audit/manual review.
- Lead score is transparent and includes website availability, mobile viewport, response time, basic SEO, evidence, public contact completeness, profile completeness, service fit and source corroboration.

## Provider configuration

All keys belong in Supabase Edge Function secrets, never in frontend code or GitHub:

- `GOOGLE_MAPS_API_KEY` — optional. Enables Google Places. Without it, business discovery uses OpenStreetMap and requires a city.
- `TAVILY_API_KEY` — public web/social indexing and website candidate discovery.
- `GEMINI_API_KEY` — AI evidence analysis.

Google Maps Platform requires a key and billing-enabled project and uses pay-as-you-go pricing. Check current pricing before enabling it. Restrict the key to Places API (New). The no-key OpenStreetMap fallback is intended for low/no-cost testing, subject to public service rate limits.

## Trust and safety rules

- Provider results are candidates, not verified clients.
- Never invent companies, posts, budgets, contact details, website ownership or buying intent.
- Keep source URLs and provider labels visible.
- Do not scrape private accounts, bypass logins, or auto-send outreach.
- Re-check the original post and public business evidence before contacting a lead.

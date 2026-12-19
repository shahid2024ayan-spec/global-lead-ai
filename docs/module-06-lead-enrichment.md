# Module 06 — Lead Enrichment & Verification

## Delivered workflow
- Authenticated `lead-enrichment` Supabase Edge Function scopes every lookup and update to the signed-in user's `business_leads` row.
- Checks public HTTP/HTTPS business websites with a bounded HTML read, timeout, response status, title, description, mobile viewport and H1 signals.
- Redirects are detected but deliberately not followed, preventing an untrusted redirect from being used to reach an internal destination.
- Extracts publicly visible email/phone candidates, contact-page links and known social profile links from the fetched homepage HTML.
- Saves an evidence/confidence report to `business_leads.enrichment_data`, `contact_verification`, `data_confidence`, and `enriched_at`; public website/contact evidence is written to `lead_evidence`.
- Adds the native Android Lead Enrichment tab and report UI.

## Confidence and verification semantics
The confidence score is a weighted completeness/evidence score. It is not a buyer-intent score, a verified identity, mailbox deliverability, phone ownership, or guaranteed accuracy. Email checks are syntax-only. Phone and social links are publicly observed and remain unconfirmed. No login bypass, private-page scraping, outreach or messaging is performed.

## Configuration
No additional third-party API key is required for the baseline enrichment flow. Supabase Auth and existing RLS remain the security boundary. The migration is additive and safe to apply to the provisioned project.

## Limitations
The checker inspects limited homepage HTML only; it does not render JavaScript, inspect screenshots, crawl arbitrary internal pages, perform SMTP/phone verification, or guarantee reachability from every region. Public-page HTML may contain false-positive contact strings, so human review remains required.

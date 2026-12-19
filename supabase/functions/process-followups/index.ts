import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return new Response(JSON.stringify({ error: "Server configuration missing" }), { status: 500 });
  // Require the service-role bearer token exactly; regular signed-in users cannot trigger the batch worker.
  if (req.headers.get("authorization") !== "Bearer " + serviceKey) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const now = new Date().toISOString();
  const { data: due, error } = await db.from("saved_leads")
    .select("id,user_id,next_follow_up_at,business_leads(business_name),social_opportunities(author_name,platform)")
    .not("next_follow_up_at", "is", null).lte("next_follow_up_at", now).limit(500);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  let created = 0;
  for (const lead of due ?? []) {
    const { data: pref } = await db.from("user_notification_preferences")
      .select("in_app_enabled").eq("user_id", lead.user_id).maybeSingle();
    if (pref?.in_app_enabled === false) continue;
    const name = lead.business_leads?.business_name || lead.social_opportunities?.author_name || lead.social_opportunities?.platform || "Saved lead";
    const dueAt = lead.next_follow_up_at as string;
    const overdue = Date.parse(dueAt) < Date.now() - 60 * 60 * 1000;
    const dedupeKey = "followup:" + lead.id + ":" + dueAt;
    const { error: insertError } = await db.from("user_notifications").upsert({
      user_id: lead.user_id,
      saved_lead_id: lead.id,
      notification_type: overdue ? "follow_up_overdue" : "follow_up_due",
      title: overdue ? "Follow-up overdue" : "Follow-up due",
      body: "Your planned follow-up with " + name + " is ready.",
      due_at: dueAt,
      dedupe_key: dedupeKey
    }, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
    if (!insertError) created++;
  }
  return new Response(JSON.stringify({ scanned: due?.length ?? 0, created, checked_at: now }), {
    headers: { "Content-Type": "application/json" }
  });
});

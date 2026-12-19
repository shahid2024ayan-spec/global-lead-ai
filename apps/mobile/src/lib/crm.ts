import { supabase } from './supabase';

export const CRM_STAGES = ['new','qualified','contacted','replied','interested','negotiation','won','lost'] as const;
export type CRMStage = typeof CRM_STAGES[number];
export type CRMLead = {
  id: string; user_id: string; crm_status: CRMStage; priority: 'low'|'normal'|'high';
  notes: string|null; deal_value: number|null; currency: string|null;
  next_follow_up_at: string|null; last_contacted_at: string|null; tags: string[];
  created_at: string;
  business_leads: { id:string; business_name:string; website_url:string|null; public_email:string|null; public_phone:string|null; city:string|null; country:string|null; lead_score:number; source_url:string|null }|null;
  social_opportunities: { id:string; platform:string; post_url:string; author_name:string|null; post_text:string; public_contact:string|null; lead_score:number }|null;
};
export type CRMActivity = { id:string; saved_lead_id:string; activity_type:string; body:string; occurred_at:string };

function client() { if(!supabase) throw new Error('Supabase is not configured.'); return supabase; }

export async function loadCRM(userId:string):Promise<CRMLead[]> {
  const {data,error}=await client().from('saved_leads')
    .select('id,user_id,crm_status,priority,notes,deal_value,currency,next_follow_up_at,last_contacted_at,tags,created_at,business_leads(id,business_name,website_url,public_email,public_phone,city,country,lead_score,source_url),social_opportunities(id,platform,post_url,author_name,post_text,public_contact,lead_score)')
    .eq('user_id',userId).order('updated_at',{ascending:false}).limit(500);
  if(error) throw new Error(error.message);
  return (data??[]) as unknown as CRMLead[];
}
export async function loadUnassigned(userId:string) {
  const db=client();
  const [business,social]=await Promise.all([
    db.from('business_leads').select('id,business_name,website_url,public_email,public_phone,city,country,lead_score,source_url').eq('user_id',userId).order('created_at',{ascending:false}).limit(200),
    db.from('social_opportunities').select('id,platform,post_url,author_name,post_text,public_contact,lead_score').eq('user_id',userId).order('created_at',{ascending:false}).limit(200)
  ]);
  if(business.error) throw new Error(business.error.message);
  if(social.error) throw new Error(social.error.message);
  const [savedB,savedS]=await Promise.all([
    db.from('saved_leads').select('business_lead_id').eq('user_id',userId).not('business_lead_id','is',null),
    db.from('saved_leads').select('social_opportunity_id').eq('user_id',userId).not('social_opportunity_id','is',null)
  ]);
  if(savedB.error) throw new Error(savedB.error.message);
  if(savedS.error) throw new Error(savedS.error.message);
  const bset=new Set((savedB.data??[]).map(x=>x.business_lead_id));
  const sset=new Set((savedS.data??[]).map(x=>x.social_opportunity_id));
  return {
    businesses:(business.data??[]).filter(x=>!bset.has(x.id)),
    socials:(social.data??[]).filter(x=>!sset.has(x.id))
  };
}
export async function saveBusiness(userId:string,id:string) {
  const {error}=await client().from('saved_leads').upsert({user_id:userId,business_lead_id:id,crm_status:'new'},{onConflict:'user_id,business_lead_id',ignoreDuplicates:true});
  if(error) throw new Error(error.message);
}
export async function saveSocial(userId:string,id:string) {
  const {error}=await client().from('saved_leads').upsert({user_id:userId,social_opportunity_id:id,crm_status:'new'},{onConflict:'user_id,social_opportunity_id',ignoreDuplicates:true});
  if(error) throw new Error(error.message);
}
export async function updateCRM(userId:string,id:string,updates:Partial<Pick<CRMLead,'crm_status'|'priority'|'notes'|'deal_value'|'currency'|'next_follow_up_at'|'last_contacted_at'|'tags'>>) {
  const payload={...updates};
  if((updates.crm_status==='contacted'||updates.crm_status==='replied')&&!updates.last_contacted_at) payload.last_contacted_at=new Date().toISOString();
  const {data,error}=await client().from('saved_leads').update(payload).eq('id',id).eq('user_id',userId).select('id').maybeSingle();
  if(error) throw new Error(error.message);
  if(!data) throw new Error('CRM record was not found in your account.');
}
export async function removeCRM(userId:string,id:string) {
  const {error}=await client().from('saved_leads').delete().eq('id',id).eq('user_id',userId);
  if(error) throw new Error(error.message);
}
export async function loadActivities(userId:string,ids:string[]):Promise<CRMActivity[]> {
  if(!ids.length) return [];
  const {data,error}=await client().from('crm_activities').select('id,saved_lead_id,activity_type,body,occurred_at')
    .eq('user_id',userId).in('saved_lead_id',ids).order('occurred_at',{ascending:false}).limit(500);
  if(error) throw new Error(error.message);
  return (data??[]) as CRMActivity[];
}
export async function addActivity(userId:string,id:string,body:string) {
  const clean=body.trim();
  if(!clean||clean.length>4000) throw new Error('Activity must contain 1–4,000 characters.');
  const {error}=await client().from('crm_activities').insert({user_id:userId,saved_lead_id:id,activity_type:'note',body:clean});
  if(error) throw new Error(error.message);
}

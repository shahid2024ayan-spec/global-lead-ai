import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { enrichBusinessLead, type EnrichmentResult } from './lib/leadEnrichment';
import { supabase } from './lib/supabase';

type Lead = { id: string; business_name: string; website_url: string | null; public_email: string | null; public_phone: string | null; city: string | null; country: string | null; data_confidence: number; enriched_at: string | null; website_status: string | null };
export default function LeadEnrichmentScreen({ userId }: { userId: string }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<EnrichmentResult | null>(null);
  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError('');
    const { data, error: queryError } = await supabase.from('business_leads')
      .select('id,business_name,website_url,public_email,public_phone,city,country,data_confidence,enriched_at,website_status')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
    if (queryError) setError(queryError.message);
    else setLeads((data || []) as Lead[]);
    setLoading(false);
  }, [userId]);
  useEffect(() => { void load(); }, [load]);
  async function run(lead: Lead) {
    setBusyId(lead.id); setError(''); setNotice(''); setResult(null);
    try {
      const value = await enrichBusinessLead(lead.id);
      setResult(value); setNotice('Enrichment report saved to your lead.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Enrichment failed.'); }
    finally { setBusyId(''); }
  }
  const open = (url: string) => { void Linking.openURL(url).catch(() => setError('Could not open this link.')); };
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>MODULE 06 · PUBLIC EVIDENCE</Text>
      <Text style={styles.title}>Lead Enrichment</Text>
      <Text style={styles.subtitle}>Check business websites, collect publicly listed contact details, inspect social links and save an evidence-based data confidence report.</Text>
    </View>
    <View style={styles.info}><Text style={styles.infoTitle}>How confidence works</Text><Text style={styles.infoText}>The 0–100 score measures completeness of public evidence. It does not confirm buyer intent, email delivery, phone ownership or guaranteed accuracy.</Text></View>
    {!!error && <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View>}
    {!!notice && <Text style={styles.notice}>{notice}</Text>}
    {loading ? <View style={styles.empty}><ActivityIndicator color="#77e0bd"/><Text style={styles.muted}>Loading your saved leads…</Text></View> :
      leads.length === 0 ? <View style={styles.empty}><Text style={styles.cardTitle}>No business leads yet</Text><Text style={styles.muted}>Discover businesses first, then enrich them here.</Text></View> :
      leads.map(lead => <View key={lead.id} style={styles.card}>
        <View style={styles.cardTop}><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{lead.business_name}</Text><Text style={styles.muted}>{[lead.city, lead.country].filter(Boolean).join(', ') || 'Location unavailable'}</Text></View><Text style={styles.score}>{lead.data_confidence || 0}/100</Text></View>
        <Text style={styles.detail}>Website: {lead.website_status || (lead.website_url ? 'Not checked' : 'Missing')}</Text>
        <Text style={styles.detail}>Email: {lead.public_email || 'Not found'}</Text>
        <Text style={styles.detail}>Phone: {lead.public_phone || 'Not found'}</Text>
        <View style={styles.actions}>
          {!!lead.website_url && <Pressable onPress={() => open(lead.website_url!)} style={styles.secondary}><Text style={styles.secondaryText}>Open website ↗</Text></Pressable>}
          <Pressable disabled={!!busyId} onPress={() => void run(lead)} style={[styles.primary, !!busyId && styles.disabled]}>
            {busyId === lead.id ? <ActivityIndicator color="#08111d"/> : <Text style={styles.primaryText}>{lead.enriched_at ? 'Refresh verification' : 'Enrich this lead'}</Text>}
          </Pressable>
        </View>
      </View>)}
    {result && <View style={styles.report}>
      <Text style={styles.reportTitle}>Latest enrichment report</Text>
      <Text style={styles.scoreLarge}>Confidence: {result.confidence}/100</Text>
      <Text style={styles.detail}>Website: {result.website.status} · HTTP {result.website.httpStatus ?? '—'}</Text>
      <Text style={styles.detail}>Response: {result.website.pageLoadMs ?? '—'} ms</Text>
      <Text style={styles.detail}>Mobile viewport: {result.website.mobileResponsive === null || result.website.mobileResponsive === undefined ? 'Not assessed' : result.website.mobileResponsive ? 'Found' : 'Missing'}</Text>
      {!!result.website.title && <Text style={styles.detail}>Title: {result.website.title}</Text>}
      {!!result.email && <Text style={styles.detail}>Email: {result.email.value} · syntax {result.email.syntaxValid ? 'valid' : 'invalid'} · delivery not tested</Text>}
      {!!result.phone && <Text style={styles.detail}>Phone: {result.phone.value} · publicly listed, unconfirmed</Text>}
      {!!result.website.issues?.length && result.website.issues.map((item, i) => <Text key={i} style={styles.warning}>• {item}</Text>)}
      {!!result.contactLinks.length && <Text style={styles.detail}>Contact pages: {result.contactLinks.join(' · ')}</Text>}
      {!!result.socialProfiles.length && result.socialProfiles.map((url, i) => <Pressable key={i} onPress={() => open(url)}><Text style={styles.link}>{url} ↗</Text></Pressable>)}
      <Text style={styles.muted}>Saved evidence records: {result.evidenceCount}</Text>
      <Text style={styles.muted}>{result.note}</Text>
    </View>}
    <Text style={styles.disclaimer}>Only publicly accessible homepage HTML is inspected. The checker does not bypass logins, scrape private pages, send messages, or test mailbox/phone ownership.</Text>
  </ScrollView>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#090d18' }, content: { padding: 17, paddingBottom: 30, gap: 13 },
  hero: { gap: 8, paddingTop: 8 }, eyebrow: { color: '#77e0bd', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  title: { color: '#f7f8fc', fontSize: 28, fontWeight: '900' }, subtitle: { color: '#a8b1c5', fontSize: 12, lineHeight: 19 },
  info: { backgroundColor: '#112c2b', borderColor: '#245a51', borderWidth: 1, borderRadius: 13, padding: 13, gap: 5 },
  infoTitle: { color: '#9debd3', fontSize: 13, fontWeight: '800' }, infoText: { color: '#b7c9c9', fontSize: 11, lineHeight: 17 },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15, padding: 14, gap: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 }, cardTitle: { color: '#f7f8fc', fontSize: 14, fontWeight: '800' },
  score: { color: '#77e0bd', fontWeight: '900', fontSize: 13 }, scoreLarge: { color: '#77e0bd', fontWeight: '900', fontSize: 22 },
  muted: { color: '#8f9bb0', fontSize: 11, lineHeight: 17 }, detail: { color: '#c2cada', fontSize: 11, lineHeight: 17 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  primary: { backgroundColor: '#77e0bd', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 10, minHeight: 38, justifyContent: 'center' },
  primaryText: { color: '#08111d', fontSize: 11, fontWeight: '900' }, disabled: { opacity: 0.55 },
  secondary: { borderWidth: 1, borderColor: '#43536d', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9 },
  secondaryText: { color: '#c8d4e8', fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', padding: 24, gap: 8, backgroundColor: '#111a2b', borderRadius: 14, borderWidth: 1, borderColor: '#28364e' },
  error: { backgroundColor: '#351c27', borderColor: '#70404c', borderWidth: 1, borderRadius: 11, padding: 12 }, errorText: { color: '#ffb1b1', fontSize: 12 },
  notice: { color: '#9debd3', fontSize: 12 }, report: { backgroundColor: '#111a2b', borderColor: '#77e0bd', borderWidth: 1, borderRadius: 15, padding: 14, gap: 9 },
  reportTitle: { color: '#f7f8fc', fontSize: 15, fontWeight: '900' }, warning: { color: '#ffc98d', fontSize: 11, lineHeight: 17 },
  link: { color: '#77e0bd', fontSize: 11 }, disclaimer: { color: '#78869d', fontSize: 10, lineHeight: 16 },
});

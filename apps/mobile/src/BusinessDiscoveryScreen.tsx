import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { discoverBusinessLeads, loadBusinessLeads, type BusinessLead, type DiscoverySummary } from './lib/businessDiscovery';

type Props = { userId: string };

const LIMITS = [20, 40, 60, 100];

export default function BusinessDiscoveryScreen({ userId }: Props) {
  const [skill, setSkill] = useState('Web development');
  const [country, setCountry] = useState('Pakistan');
  const [city, setCity] = useState('');
  const [limit, setLimit] = useState(40);
  const [leads, setLeads] = useState<BusinessLead[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [summary, setSummary] = useState<DiscoverySummary | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setLeads(await loadBusinessLeads(userId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load saved businesses.');
    } finally {
      setRefreshing(false);
    }
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function runSearch() {
    setLoading(true);
    setError('');
    setNotice('');
    setSummary(null);
    try {
      const result = await discoverBusinessLeads({ userId, skill, country, city, maxResults: limit });
      setSummary(result);
      setNotice(result.savedCount
        ? 'Search complete. New business candidates have been saved to your account.'
        : 'Search complete. No new candidates were found; existing matches may already be saved.');
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Business discovery failed.');
    } finally {
      setLoading(false);
    }
  }

  async function openUrl(value: string | null) {
    if (!value) return;
    try { await Linking.openURL(value); }
    catch { setError('This link could not be opened on your device.'); }
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={styles.eyebrow}><View style={styles.dot}/><Text style={styles.eyebrowText}>MODULE 03 · BUSINESS INTELLIGENCE</Text></View>
        <Text style={styles.title}>Find your next clients.</Text>
        <Text style={styles.subtitle}>Discover public business listings by service and location. Every result keeps its original source so you can verify it.</Text>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>New business search</Text>
        <Text style={styles.label}>Your service or skill</Text>
        <TextInput value={skill} onChangeText={setSkill} placeholder="e.g. Web development, SEO, graphic design" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
        <Text style={styles.label}>Target country</Text>
        <TextInput value={country} onChangeText={setCountry} placeholder="e.g. Pakistan, UAE, United States" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
        <Text style={styles.label}>City (recommended for free search)</Text>
        <TextInput value={city} onChangeText={setCity} placeholder="e.g. Sargodha, Lahore, Dubai" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
        <Text style={styles.label}>Result target</Text>
        <View style={styles.limitRow}>
          {LIMITS.map(value => (
            <Pressable key={value} onPress={() => setLimit(value)} style={[styles.limit, limit === value && styles.limitActive]}>
              <Text style={[styles.limitText, limit === value && styles.limitTextActive]}>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => void runSearch()} disabled={loading || refreshing || skill.trim().length < 2 || country.trim().length < 2} style={[styles.primary, (loading || refreshing) && styles.disabled]}>
          {loading ? <ActivityIndicator color="#07131d"/> : <Text style={styles.primaryText}>Discover businesses  →</Text>}
        </Pressable>
        <Text style={styles.helper}>Google Places is used when its server-side key is configured. Otherwise, the free OpenStreetMap search requires a city. Results are candidates, not confirmed buyers.</Text>
      </View>

      {!!error && <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>}
      {!!notice && <View style={styles.noticeBox}><Text style={styles.noticeText}>{notice}</Text></View>}

      {summary && (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Search report</Text>
          <Text style={styles.summaryProvider}>{summary.providerLabel}</Text>
          <View style={styles.stats}>
            <View style={styles.stat}><Text style={styles.statValue}>{summary.searchedCount}</Text><Text style={styles.statLabel}>Found</Text></View>
            <View style={styles.stat}><Text style={styles.statValue}>{summary.savedCount}</Text><Text style={styles.statLabel}>New saved</Text></View>
            <View style={styles.stat}><Text style={styles.statValue}>{summary.duplicateCount}</Text><Text style={styles.statLabel}>Duplicates</Text></View>
          </View>
          <Text style={styles.helper}>{summary.providerNote}</Text>
          {summary.providerErrors.map((item, index) => <Text key={index} style={styles.warningText}>{item}</Text>)}
        </View>
      )}

      <View style={styles.listHeader}>
        <View><Text style={styles.listTitle}>Saved business candidates</Text><Text style={styles.listSubtitle}>{leads.length} saved in your workspace</Text></View>
        <Pressable onPress={() => void refresh()} disabled={refreshing}><Text style={styles.refresh}>{refreshing ? 'Loading…' : 'Refresh'}</Text></Pressable>
      </View>

      {refreshing ? <View style={styles.empty}><ActivityIndicator color="#77e0bd"/><Text style={styles.emptyText}>Loading your businesses…</Text></View> :
        leads.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No businesses saved yet</Text><Text style={styles.emptyText}>Enter a service and location above, then start your first search.</Text></View> :
        leads.map((lead) => <BusinessCard key={lead.id} lead={lead} onOpen={openUrl}/>)}

      <Text style={styles.disclaimer}>Use public information responsibly. Confirm the business, contact details and actual service need before outreach. No automatic messages are sent.</Text>
    </ScrollView>
  );
}

function BusinessCard({ lead, onOpen }: { lead: BusinessLead; onOpen: (url: string | null) => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.businessMark}><Text style={styles.businessMarkText}>{lead.business_name.slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.businessInfo}>
          <Text style={styles.businessName}>{lead.business_name}</Text>
          <Text style={styles.category}>{lead.category || 'Business listing'} · {lead.city || lead.country || 'Location unavailable'}</Text>
        </View>
        <Text style={styles.score}>{lead.lead_score}/100</Text>
      </View>
      {!!lead.address && <Text style={styles.detail}>{lead.address}</Text>}
      {!!lead.public_phone && <Text style={styles.detail}>Phone: {lead.public_phone}</Text>}
      {!!lead.public_email && <Text style={styles.detail}>Email: {lead.public_email}</Text>}
      <View style={styles.sourceRow}><Text style={styles.source}>Source: {lead.source_name}</Text><Text style={styles.status}>{lead.verification_status.replaceAll('_', ' ')}</Text></View>
      <View style={styles.actions}>
        {!!lead.website_url && <Pressable onPress={() => onOpen(lead.website_url)} style={styles.secondary}><Text style={styles.secondaryText}>Website ↗</Text></Pressable>}
        <Pressable onPress={() => onOpen(lead.source_url)} style={styles.secondary}><Text style={styles.secondaryText}>Original listing ↗</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#090d18' },
  content: { padding: 18, paddingBottom: 32, gap: 14 },
  hero: { paddingTop: 8, paddingBottom: 4, gap: 9 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#77e0bd' },
  eyebrowText: { color: '#77e0bd', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#f7f8fc', fontSize: 29, fontWeight: '900' },
  subtitle: { color: '#a8b1c5', fontSize: 13, lineHeight: 20 },
  panel: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  panelTitle: { color: '#f7f8fc', fontSize: 17, fontWeight: '800', marginBottom: 2 },
  label: { color: '#b8c2d6', fontSize: 12, fontWeight: '700', marginTop: 3 },
  input: { backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 11, color: '#f7f8fc', paddingHorizontal: 13, paddingVertical: 12, fontSize: 14 },
  limitRow: { flexDirection: 'row', gap: 8 },
  limit: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: '#33435e', borderRadius: 9, paddingVertical: 10 },
  limitActive: { backgroundColor: '#77e0bd', borderColor: '#77e0bd' },
  limitText: { color: '#c1cada', fontSize: 12, fontWeight: '700' },
  limitTextActive: { color: '#08111d' },
  primary: { backgroundColor: '#77e0bd', borderRadius: 11, padding: 15, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 4 },
  primaryText: { color: '#08111d', fontSize: 14, fontWeight: '900' },
  disabled: { opacity: 0.55 },
  helper: { color: '#8f9bb0', fontSize: 11, lineHeight: 17 },
  errorBox: { backgroundColor: '#351c27', borderColor: '#70404c', borderWidth: 1, borderRadius: 12, padding: 12 },
  errorText: { color: '#ffb1b1', fontSize: 12, lineHeight: 18 },
  noticeBox: { backgroundColor: '#112c2b', borderColor: '#245a51', borderWidth: 1, borderRadius: 12, padding: 12 },
  noticeText: { color: '#9debd3', fontSize: 12, lineHeight: 18 },
  summary: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15, padding: 14, gap: 8 },
  summaryTitle: { color: '#f7f8fc', fontSize: 15, fontWeight: '800' },
  summaryProvider: { color: '#77e0bd', fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#0b1220', borderRadius: 10, padding: 10 },
  statValue: { color: '#f7f8fc', fontSize: 21, fontWeight: '900' },
  statLabel: { color: '#94a1b8', fontSize: 10, marginTop: 3 },
  warningText: { color: '#ffc98d', fontSize: 11 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 },
  listTitle: { color: '#f7f8fc', fontSize: 17, fontWeight: '800' },
  listSubtitle: { color: '#91a0b8', fontSize: 11, marginTop: 3 },
  refresh: { color: '#77e0bd', fontSize: 12, fontWeight: '800' },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 26, gap: 10, backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15 },
  emptyTitle: { color: '#f7f8fc', fontSize: 15, fontWeight: '800' },
  emptyText: { color: '#91a0b8', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15, padding: 14, gap: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  businessMark: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#1c3d3a', alignItems: 'center', justifyContent: 'center' },
  businessMarkText: { color: '#9debd3', fontWeight: '900', fontSize: 16 },
  businessInfo: { flex: 1, gap: 3 },
  businessName: { color: '#f7f8fc', fontSize: 14, fontWeight: '800' },
  category: { color: '#9aa7bc', fontSize: 11 },
  score: { color: '#a8b1c5', fontSize: 11, fontWeight: '800' },
  detail: { color: '#c2cada', fontSize: 12, lineHeight: 18 },
  sourceRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' },
  source: { color: '#8996ac', fontSize: 10, flex: 1 },
  status: { color: '#e8c28b', fontSize: 10, textTransform: 'capitalize' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  secondary: { borderWidth: 1, borderColor: '#43536d', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9 },
  secondaryText: { color: '#c8d4e8', fontSize: 11, fontWeight: '700' },
  disclaimer: { color: '#78869d', fontSize: 10, lineHeight: 16, paddingHorizontal: 2 },
});

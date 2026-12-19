import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { discoverSocialOpportunities, loadSocialOpportunities, type SocialDiscoverySummary, type SocialOpportunity } from './lib/socialDiscovery';

const LIMITS = [20, 40, 60, 100];
export default function SocialDiscoveryScreen({ userId }: { userId: string }) {
  const [skill, setSkill] = useState('Web development');
  const [country, setCountry] = useState('Pakistan');
  const [city, setCity] = useState('');
  const [limit, setLimit] = useState(40);
  const [items, setItems] = useState<SocialOpportunity[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [summary, setSummary] = useState<SocialDiscoverySummary | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { setItems(await loadSocialOpportunities(userId)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load social opportunities.'); }
    finally { setRefreshing(false); }
  }, [userId]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function runSearch() {
    setLoading(true); setError(''); setNotice(''); setSummary(null);
    try {
      const result = await discoverSocialOpportunities({ userId, skill, country, city, maxResults: limit });
      setSummary(result);
      setNotice(result.savedCount ? 'Search complete. New public opportunities have been saved.' : 'Search complete. No new candidates were found; matches may already be saved.');
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Social discovery failed.'); }
    finally { setLoading(false); }
  }
  async function openUrl(url: string) {
    try { await Linking.openURL(url); }
    catch { setError('Could not open the original source on this device.'); }
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.hero}>
      <View style={styles.eyebrow}><View style={styles.dot}/><Text style={styles.eyebrowText}>MODULE 04 · SOCIAL DISCOVERY</Text></View>
      <Text style={styles.title}>Find public requests for your skills.</Text>
      <Text style={styles.subtitle}>Search publicly indexed posts and remote job feeds. Review every original source before treating a result as a potential client.</Text>
    </View>
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>New social search</Text>
      <Text style={styles.label}>Your service or skill</Text>
      <TextInput value={skill} onChangeText={setSkill} placeholder="e.g. Web development, SEO, graphic design" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
      <Text style={styles.label}>Target country</Text>
      <TextInput value={country} onChangeText={setCountry} placeholder="e.g. Pakistan, UAE, United States" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
      <Text style={styles.label}>City (optional)</Text>
      <TextInput value={city} onChangeText={setCity} placeholder="e.g. Sargodha, Lahore, Dubai" placeholderTextColor="#7f8ca4" style={styles.input} maxLength={100}/>
      <Text style={styles.label}>Result target</Text>
      <View style={styles.limitRow}>{LIMITS.map(value => <Pressable key={value} onPress={() => setLimit(value)} style={[styles.limit, limit === value && styles.limitActive]}><Text style={[styles.limitText, limit === value && styles.limitTextActive]}>{value}</Text></Pressable>)}</View>
      <Pressable onPress={() => void runSearch()} disabled={loading || refreshing || skill.trim().length < 2 || country.trim().length < 2} style={[styles.primary, (loading || refreshing) && styles.disabled]}>
        {loading ? <ActivityIndicator color="#07131d"/> : <Text style={styles.primaryText}>Find public opportunities  →</Text>}
      </Pressable>
      <Text style={styles.helper}>Sources: Google News public RSS index and Remotive public jobs API. Social platforms are not directly authenticated; only indexed public results can appear.</Text>
    </View>
    {!!error && <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>}
    {!!notice && <View style={styles.noticeBox}><Text style={styles.noticeText}>{notice}</Text></View>}
    {summary && <View style={styles.summary}>
      <Text style={styles.summaryTitle}>Search report</Text><Text style={styles.summaryProvider}>{summary.providerLabel}</Text>
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{summary.searchedCount}</Text><Text style={styles.statLabel}>Queries</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{summary.candidateCount}</Text><Text style={styles.statLabel}>Candidates</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{summary.savedCount}</Text><Text style={styles.statLabel}>New saved</Text></View>
      </View>
      <Text style={styles.helper}>{summary.providerNote}</Text>
      {!!summary.partialError && <Text style={styles.warningText}>Partial results: {summary.partialError}</Text>}
    </View>}
    <View style={styles.listHeader}><View><Text style={styles.listTitle}>Saved social opportunities</Text><Text style={styles.listSubtitle}>{items.length} saved in your workspace</Text></View><Pressable onPress={() => void refresh()} disabled={refreshing}><Text style={styles.refresh}>{refreshing ? 'Loading…' : 'Refresh'}</Text></Pressable></View>
    {refreshing ? <View style={styles.empty}><ActivityIndicator color="#77e0bd"/><Text style={styles.emptyText}>Loading saved opportunities…</Text></View> :
      items.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No social opportunities saved yet</Text><Text style={styles.emptyText}>Search a skill and location to discover public indexed posts.</Text></View> :
      items.map(item => <SocialCard key={item.id} item={item} onOpen={openUrl}/>)}
    <Text style={styles.disclaimer}>Public search results are unverified candidates. Dates, buying intent, identity, location and budget are not guaranteed. Remote employment listings are shown separately from freelance requests. No private account scraping or automatic outreach.</Text>
  </ScrollView>;
}
function SocialCard({ item, onOpen }: { item: SocialOpportunity; onOpen: (url: string) => void }) {
  const remote = item.platform === 'Remote jobs';
  return <View style={styles.card}>
    <View style={styles.cardTop}>
      <View style={styles.mark}><Text style={styles.markText}>{remote ? 'JOB' : 'SOC'}</Text></View>
      <View style={styles.info}><Text style={styles.name}>{item.platform} · {item.author_name || 'Public author not identified'}</Text><Text style={styles.meta}>{item.posted_at ? new Date(item.posted_at).toLocaleDateString() : 'Date not provided'} · {remote ? 'Employment listing' : 'Public indexed result'}</Text></View>
      <Text style={styles.status}>{item.verification_status.replaceAll('_', ' ')}</Text>
    </View>
    <Text style={styles.postText}>{item.post_text}</Text>
    <View style={styles.cardFoot}><Text style={styles.score}>Score pending · {item.lead_score}/100</Text><Text style={styles.score}>{item.buying_intent || 'Intent unverified'}</Text></View>
    {!!item.score_reason && <Text style={styles.helper}>{item.score_reason}</Text>}
    <Pressable onPress={() => onOpen(item.post_url)} style={styles.sourceButton}><Text style={styles.sourceButtonText}>Open original source  ↗</Text></Pressable>
  </View>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#090d18' }, content: { padding: 18, paddingBottom: 34, gap: 14 },
  hero: { paddingTop: 8, paddingBottom: 4, gap: 9 }, eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#77e0bd' }, eyebrowText: { color: '#77e0bd', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#f7f8fc', fontSize: 27, fontWeight: '900' }, subtitle: { color: '#a8b1c5', fontSize: 13, lineHeight: 20 },
  panel: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  panelTitle: { color: '#f7f8fc', fontSize: 17, fontWeight: '800' }, label: { color: '#b8c2d6', fontSize: 12, fontWeight: '700', marginTop: 3 },
  input: { backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 11, color: '#f7f8fc', paddingHorizontal: 13, paddingVertical: 12, fontSize: 14 },
  limitRow: { flexDirection: 'row', gap: 8 }, limit: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: '#33435e', borderRadius: 9, paddingVertical: 10 },
  limitActive: { backgroundColor: '#77e0bd', borderColor: '#77e0bd' }, limitText: { color: '#c1cada', fontSize: 12, fontWeight: '700' }, limitTextActive: { color: '#08111d' },
  primary: { backgroundColor: '#77e0bd', borderRadius: 11, padding: 15, alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 4 },
  primaryText: { color: '#08111d', fontSize: 14, fontWeight: '900' }, disabled: { opacity: 0.55 },
  helper: { color: '#8f9bb0', fontSize: 11, lineHeight: 17 }, errorBox: { backgroundColor: '#351c27', borderColor: '#70404c', borderWidth: 1, borderRadius: 12, padding: 12 },
  errorText: { color: '#ffb1b1', fontSize: 12, lineHeight: 18 }, noticeBox: { backgroundColor: '#112c2b', borderColor: '#245a51', borderWidth: 1, borderRadius: 12, padding: 12 },
  noticeText: { color: '#9debd3', fontSize: 12, lineHeight: 18 }, summary: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15, padding: 14, gap: 8 },
  summaryTitle: { color: '#f7f8fc', fontSize: 15, fontWeight: '800' }, summaryProvider: { color: '#77e0bd', fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8 }, stat: { flex: 1, backgroundColor: '#0b1220', borderRadius: 10, padding: 10 },
  statValue: { color: '#f7f8fc', fontSize: 21, fontWeight: '900' }, statLabel: { color: '#94a1b8', fontSize: 10, marginTop: 3 },
  warningText: { color: '#ffc98d', fontSize: 11, lineHeight: 17 }, listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 },
  listTitle: { color: '#f7f8fc', fontSize: 17, fontWeight: '800' }, listSubtitle: { color: '#91a0b8', fontSize: 11, marginTop: 3 },
  refresh: { color: '#77e0bd', fontSize: 12, fontWeight: '800' }, empty: { alignItems: 'center', justifyContent: 'center', padding: 26, gap: 10, backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15 },
  emptyTitle: { color: '#f7f8fc', fontSize: 15, fontWeight: '800' }, emptyText: { color: '#91a0b8', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 15, padding: 14, gap: 9 }, cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mark: { minWidth: 36, height: 36, borderRadius: 11, backgroundColor: '#1c3d3a', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  markText: { color: '#9debd3', fontWeight: '900', fontSize: 10 }, info: { flex: 1, gap: 3 }, name: { color: '#f7f8fc', fontSize: 13, fontWeight: '800' },
  meta: { color: '#9aa7bc', fontSize: 10 }, status: { color: '#e8c28b', fontSize: 9, textTransform: 'capitalize' },
  postText: { color: '#cbd5e5', fontSize: 12, lineHeight: 19 }, cardFoot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  score: { color: '#a8b1c5', fontSize: 10, fontWeight: '700' }, sourceButton: { borderWidth: 1, borderColor: '#45536b', borderRadius: 9, padding: 11, alignItems: 'center' },
  sourceButtonText: { color: '#77e0bd', fontSize: 12, fontWeight: '800' }, disclaimer: { color: '#8190a8', fontSize: 10, lineHeight: 16, marginTop: 4 },
});

import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { generateSkillProfile, scoreMyLeads, type SkillProfile, type LeadScoreSummary } from './lib/skillIntelligence';

const ChipList = ({ title, values }: { title: string; values: string[] }) => <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text><View style={styles.chips}>{values.map((value, index) => <View key={index} style={styles.chip}><Text style={styles.chipText}>{value}</Text></View>)}</View></View>;

export default function SkillIntelligenceScreen({ userId }: { userId: string }) {
  const [skill, setSkill] = useState('Web development');
  const [market, setMarket] = useState('Worldwide');
  const [niche, setNiche] = useState('');
  const [language, setLanguage] = useState('English');
  const [profile, setProfile] = useState<SkillProfile | null>(null);
  const [scoring, setScoring] = useState<LeadScoreSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [scoringLoading, setScoringLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function generate() {
    setLoading(true); setError(''); setNotice(''); setScoring(null);
    try { const result = await generateSkillProfile({ userId, skill, market, niche, language }); setProfile(result.profile); setNotice(result.note); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not generate skill profile.'); }
    finally { setLoading(false); }
  }
  async function score() {
    setScoringLoading(true); setError('');
    try { const result = await scoreMyLeads({ userId, skill }); setScoring(result); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Lead scoring failed.'); }
    finally { setScoringLoading(false); }
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>MODULE 05 · AI INTELLIGENCE</Text>
      <Text style={styles.title}>Turn your skill into a client-finding strategy.</Text>
      <Text style={styles.subtitle}>Build buyer-language keywords, then score saved business and social leads using transparent evidence signals.</Text>
    </View>
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>Build skill profile</Text>
      <Text style={styles.label}>Your skill or service</Text>
      <TextInput value={skill} onChangeText={setSkill} maxLength={120} placeholder="e.g. Web development, SEO, graphic design" placeholderTextColor="#77839a" style={styles.input}/>
      <Text style={styles.label}>Target market</Text>
      <TextInput value={market} onChangeText={setMarket} maxLength={100} placeholder="Worldwide, Pakistan, UAE…" placeholderTextColor="#77839a" style={styles.input}/>
      <Text style={styles.label}>Business niche (optional)</Text>
      <TextInput value={niche} onChangeText={setNiche} maxLength={120} placeholder="Restaurants, real estate, clinics…" placeholderTextColor="#77839a" style={styles.input}/>
      <Text style={styles.label}>Language</Text>
      <TextInput value={language} onChangeText={setLanguage} maxLength={60} placeholder="English, Urdu, Arabic…" placeholderTextColor="#77839a" style={styles.input}/>
      <Pressable onPress={() => void generate()} disabled={loading || scoringLoading || skill.trim().length < 2} style={[styles.primary, loading && styles.disabled]}>
        {loading ? <ActivityIndicator color="#07131d"/> : <Text style={styles.primaryText}>Generate skill intelligence</Text>}
      </Pressable>
      <Text style={styles.helper}>Gemini is used when its server key is configured. A starter template is available when it is not.</Text>
    </View>
    {!!error && <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>}
    {!!notice && <Text style={styles.helper}>{notice}</Text>}
    {profile && <View style={styles.panel}>
      <View style={styles.profileHead}><View><Text style={styles.panelTitle}>{profile.primarySkill}</Text><Text style={styles.helper}>{profile.category} · {market}</Text></View><Text style={styles.engine}>{profile.engine === 'gemini-2.5-flash' ? 'GEMINI AI' : 'STARTER'}</Text></View>
      <ChipList title="Related services" values={profile.relatedServices}/>
      <ChipList title="Skill synonyms" values={profile.synonyms}/>
      <ChipList title="Buyer-intent phrases" values={profile.buyerIntentKeywords}/>
      <ChipList title="Business problems" values={profile.problemKeywords}/>
      <ChipList title="Exclude terms" values={profile.excludeKeywords}/>
      <View style={styles.section}><Text style={styles.sectionTitle}>Ready-to-use searches</Text>{profile.longTailQueries.map((query, index) => <Text key={index} style={styles.query}>• {query}</Text>)}</View>
      <Pressable onPress={() => void score()} disabled={scoringLoading || loading} style={[styles.primary, styles.scoreButton, scoringLoading && styles.disabled]}>
        {scoringLoading ? <ActivityIndicator color="#07131d"/> : <Text style={styles.primaryText}>Score my saved leads →</Text>}
      </Pressable>
    </View>}
    {scoring && <View style={styles.panel}>
      <Text style={styles.panelTitle}>Lead scoring report</Text>
      <View style={styles.metrics}>
        <View style={styles.metric}><Text style={styles.metricValue}>{scoring.scored}</Text><Text style={styles.metricLabel}>Scored</Text></View>
        <View style={styles.metric}><Text style={styles.metricValue}>{scoring.highPotential}</Text><Text style={styles.metricLabel}>High potential</Text></View>
        <View style={styles.metric}><Text style={styles.metricValue}>{scoring.review}</Text><Text style={styles.metricLabel}>Review</Text></View>
      </View>
      <Text style={styles.helper}>{scoring.businessCount} businesses · {scoring.socialCount} social posts · {scoring.employmentListings} employment listings separately identified.</Text>
      {scoring.results.map(item => <View key={item.id} style={styles.scoreRow}><View style={styles.scoreBadge}><Text style={styles.scoreValue}>{item.score}</Text></View><View style={styles.scoreBody}><Text style={styles.scoreTitle}>{item.type === 'business' ? 'Business lead' : 'Social opportunity'}</Text><Text style={styles.scoreReason}>{item.reason}</Text></View></View>)}
      <Text style={styles.helper}>{scoring.note}</Text>
    </View>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#090d18' }, content: { padding: 18, paddingBottom: 34, gap: 14 },
  hero: { paddingTop: 10, paddingBottom: 6, gap: 9 }, eyebrow: { color: '#77e0bd', fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  title: { color: '#f7f8fc', fontSize: 25, lineHeight: 31, fontWeight: '900' }, subtitle: { color: '#a8b1c5', fontSize: 12, lineHeight: 19 },
  panel: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 17, padding: 16, gap: 11 },
  panelTitle: { color: '#f7f8fc', fontSize: 16, fontWeight: '900' }, label: { color: '#a8b1c5', fontSize: 12, fontWeight: '700', marginTop: 2 },
  input: { color: '#f7f8fc', backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14 },
  primary: { backgroundColor: '#77e0bd', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 }, primaryText: { color: '#08111d', fontWeight: '900', fontSize: 13 },
  disabled: { opacity: 0.55 }, helper: { color: '#8996ab', fontSize: 11, lineHeight: 17 }, errorBox: { backgroundColor: '#351d2a', borderRadius: 10, padding: 12 }, errorText: { color: '#ffb8c4', fontSize: 12 },
  profileHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, engine: { color: '#77e0bd', fontSize: 9, fontWeight: '900' },
  section: { gap: 7, marginTop: 5 }, sectionTitle: { color: '#e4eaf5', fontSize: 12, fontWeight: '800' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#3a4b65', backgroundColor: '#0c1725', borderRadius: 15, paddingHorizontal: 9, paddingVertical: 6 }, chipText: { color: '#b8c7db', fontSize: 10 },
  query: { color: '#b8c7db', fontSize: 11, lineHeight: 17 }, scoreButton: { marginTop: 10, backgroundColor: '#8db9ff' },
  metrics: { flexDirection: 'row', gap: 8 }, metric: { flex: 1, backgroundColor: '#0b1220', borderRadius: 10, padding: 10, alignItems: 'center' },
  metricValue: { color: '#77e0bd', fontSize: 22, fontWeight: '900' }, metricLabel: { color: '#9aa8bc', fontSize: 10, marginTop: 3 },
  scoreRow: { flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: '#26344a', paddingTop: 10 }, scoreBadge: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#17372f', alignItems: 'center', justifyContent: 'center' },
  scoreValue: { color: '#77e0bd', fontSize: 16, fontWeight: '900' }, scoreBody: { flex: 1, gap: 4 }, scoreTitle: { color: '#f7f8fc', fontSize: 12, fontWeight: '800' }, scoreReason: { color: '#9aa8bc', fontSize: 10, lineHeight: 15 },
});

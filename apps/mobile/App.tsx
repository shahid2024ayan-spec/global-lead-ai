import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import AuthScreen from './src/AuthScreen';
import BusinessDiscoveryScreen from './src/BusinessDiscoveryScreen';
import SocialDiscoveryScreen from './src/SocialDiscoveryScreen';
import SkillIntelligenceScreen from './src/SkillIntelligenceScreen';
import LeadEnrichmentScreen from './src/LeadEnrichmentScreen';
import CRMScreen from './src/CRMScreen';
import FollowUpsScreen from './src/FollowUpsScreen';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'discover' | 'social' | 'intelligence' | 'enrich' | 'crm' | 'followups' | 'profile'>('discover');

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setSession(data.session); setLoading(false); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (event === 'SIGNED_OUT') { setRecoveryMode(false); setActiveTab('discover'); }
      setLoading(false);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const authClient = supabase;
    if (!authClient) return;
    let active = true;
    const handleUrl = async (url: string | null | undefined) => {
      if (!url) return;
      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        const queryType = parsed.searchParams.get('type');
        if (code) {
          const { error } = await authClient.auth.exchangeCodeForSession(code);
          if (error) throw error;
          if (active && queryType === 'recovery') setRecoveryMode(true);
          return;
        }
        const params = new URLSearchParams(url.split('#')[1] ?? '');
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error } = await authClient.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (error) throw error;
          if (active && params.get('type') === 'recovery') setRecoveryMode(true);
        }
      } catch (err) {
        if (active) setNotice(err instanceof Error ? err.message : 'Could not open the account link.');
      }
    };
    Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener('url', event => { void handleUrl(event.url); });
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    let active = true;
    supabase.from('profiles').select('display_name, timezone').eq('id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setNotice(error.message);
        else {
          setDisplayName(data?.display_name ?? (typeof session.user.user_metadata?.display_name === 'string' ? session.user.user_metadata.display_name : ''));
          setTimezone(data?.timezone ?? 'Asia/Karachi');
        }
      });
    return () => { active = false; };
  }, [session?.user?.id]);

  async function saveProfile() {
    if (!supabase || !session?.user) return;
    const name = displayName.trim();
    if (!name) { setNotice('Please enter your display name.'); return; }
    setSaving(true); setNotice('');
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id, display_name: name, timezone: timezone.trim() || 'Asia/Karachi',
    }, { onConflict: 'id' });
    if (!error) {
      const { error: metadataError } = await supabase.auth.updateUser({ data: { display_name: name } });
      setNotice(metadataError ? metadataError.message : 'Profile saved successfully.');
    } else setNotice(error.message);
    setSaving(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setNotice(error.message);
  }

  if (!isSupabaseConfigured) return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content"/><View style={styles.center}>
    <Text style={styles.title}>GlobalLead AI</Text><Text style={styles.copy}>Supabase is not configured. Add the public project URL and publishable key to the mobile environment before testing accounts.</Text>
  </View></SafeAreaView>;
  if (loading) return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator color="#77e0bd"/><Text style={styles.copy}>Restoring your secure session…</Text></View></SafeAreaView>;
  if (recoveryMode || !session) return <AuthScreen recoveryMode={recoveryMode} onAuthenticated={() => {}} onPasswordUpdated={() => setRecoveryMode(false)} />;

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content"/>
    <View style={styles.app}>
      <View style={styles.header}>
        <View><Text style={styles.brand}>GLOBALLEAD <Text style={styles.accent}>AI</Text></Text><Text style={styles.account}>{session.user.email}</Text></View>
        <Pressable onPress={() => setActiveTab('profile')} style={styles.profileButton}><Text style={styles.profileButtonText}>Profile</Text></Pressable>
      </View>
      <View style={styles.main}>
        {activeTab === 'discover' ? <BusinessDiscoveryScreen userId={session.user.id}/> : activeTab === 'social' ? <SocialDiscoveryScreen userId={session.user.id}/> : activeTab === 'intelligence' ? <SkillIntelligenceScreen userId={session.user.id}/> : activeTab === 'enrich' ? <LeadEnrichmentScreen userId={session.user.id}/> : activeTab === 'crm' ? <CRMScreen userId={session.user.id}/> : activeTab === 'followups' ? <FollowUpsScreen userId={session.user.id} onOpenCRM={() => setActiveTab('crm')}/> :
          <ScrollView contentContainerStyle={styles.profileContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.eyebrow}>ACCOUNT & SECURITY</Text>
            <Text style={styles.title}>Your profile</Text>
            <View style={styles.card}>
              <Text style={styles.label}>Display name</Text>
              <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Your name" placeholderTextColor="#77839a" style={styles.input}/>
              <Text style={styles.label}>Timezone</Text>
              <TextInput value={timezone} onChangeText={setTimezone} autoCapitalize="none" placeholder="Asia/Karachi" placeholderTextColor="#77839a" style={styles.input}/>
              <Pressable onPress={saveProfile} disabled={saving} style={styles.primary}><Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save profile'}</Text></Pressable>
              {!!notice && <Text style={styles.notice}>{notice}</Text>}
            </View>
            <View style={styles.card}>
              <Text style={styles.label}>Account security</Text>
              <Text style={styles.copy}>Email confirmation and password recovery are managed securely by Supabase Auth.</Text>
              <Pressable onPress={signOut} style={styles.secondary}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
            </View>
          </ScrollView>}
      </View>
      <View style={styles.bottomNav}>
        <Pressable onPress={() => setActiveTab('discover')} style={[styles.navItem, activeTab === 'discover' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'discover' && styles.navTextActive]}>Businesses</Text></Pressable>
        <Pressable onPress={() => setActiveTab('social')} style={[styles.navItem, activeTab === 'social' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'social' && styles.navTextActive]}>Social</Text></Pressable>
        <Pressable onPress={() => setActiveTab('intelligence')} style={[styles.navItem, activeTab === 'intelligence' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'intelligence' && styles.navTextActive]}>AI Lab</Text></Pressable>
        <Pressable onPress={() => setActiveTab('enrich')} style={[styles.navItem, activeTab === 'enrich' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'enrich' && styles.navTextActive]}>Enrich</Text></Pressable>
        <Pressable onPress={() => setActiveTab('crm')} style={[styles.navItem, activeTab === 'crm' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'crm' && styles.navTextActive]}>CRM</Text></Pressable>
        <Pressable onPress={() => setActiveTab('followups')} style={[styles.navItem, activeTab === 'followups' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'followups' && styles.navTextActive]}>Alerts</Text></Pressable>
        <Pressable onPress={() => setActiveTab('profile')} style={[styles.navItem, activeTab === 'profile' && styles.navItemActive]}><Text style={[styles.navText, activeTab === 'profile' && styles.navTextActive]}>Account</Text></Pressable>
      </View>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090d18' },
  app: { flex: 1, backgroundColor: '#090d18' },
  header: { minHeight: 66, paddingHorizontal: 18, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#202d42', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#f5f7fb', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  accent: { color: '#77e0bd' },
  account: { color: '#8794aa', fontSize: 10, marginTop: 3 },
  profileButton: { borderWidth: 1, borderColor: '#3a4b65', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  profileButtonText: { color: '#c8d4e8', fontSize: 11, fontWeight: '700' },
  main: { flex: 1 },
  bottomNav: { minHeight: 55, borderTopWidth: 1, borderTopColor: '#202d42', flexDirection: 'row', paddingHorizontal: 18, paddingVertical: 7, gap: 10 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  navItemActive: { backgroundColor: '#172a31' },
  navText: { color: '#8996ab', fontSize: 12, fontWeight: '700' },
  navTextActive: { color: '#77e0bd' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  title: { color: '#f7f8fc', fontSize: 30, fontWeight: '800' },
  copy: { color: '#a8b1c5', fontSize: 13, lineHeight: 20 },
  eyebrow: { color: '#77e0bd', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginTop: 18 },
  profileContent: { padding: 22, paddingTop: 30, gap: 14 },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 18, padding: 17, gap: 11 },
  label: { color: '#a8b1c5', fontSize: 12, fontWeight: '700' },
  input: { color: '#f7f8fc', backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 10, padding: 13, fontSize: 14 },
  primary: { backgroundColor: '#77e0bd', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 },
  primaryText: { color: '#08111d', fontWeight: '900' },
  secondary: { borderColor: '#45536b', borderWidth: 1, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 6 },
  secondaryText: { color: '#f7f8fc', fontWeight: '700' },
  notice: { color: '#77e0bd', fontSize: 12, lineHeight: 18 },
});

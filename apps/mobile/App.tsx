import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import AuthScreen from './src/AuthScreen';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';

// Authenticated profile and reset-link entry point for the Expo client.
export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setSession(data.session); setLoading(false); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (event === 'SIGNED_OUT') setRecoveryMode(false);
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
        const fragment = url.split('#')[1] ?? '';
        const params = new URLSearchParams(fragment);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error } = await authClient.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (error) throw error;
          if (active && params.get('type') === 'recovery') setRecoveryMode(true);
        }
      } catch (err) {
        if (active) setNotice(err instanceof Error ? err.message : 'Could not open the reset link.');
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
    <View style={styles.container}>
      <Text style={styles.brand}>GLOBALLEAD <Text style={styles.accent}>AI</Text></Text>
      <Text style={styles.eyebrow}>ACCOUNT & SECURITY</Text>
      <Text style={styles.title}>Your profile</Text><Text style={styles.copy}>{session.user.email}</Text>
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
      <Text style={styles.footer}>Your data is scoped to your signed-in account.</Text>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090d18' },
  container: { flex: 1, padding: 22, paddingTop: 32, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  brand: { color: '#f5f7fb', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  accent: { color: '#77e0bd' },
  eyebrow: { color: '#77e0bd', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginTop: 18 },
  title: { color: '#f7f8fc', fontSize: 30, fontWeight: '800' },
  copy: { color: '#a8b1c5', fontSize: 13, lineHeight: 20 },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 18, padding: 17, gap: 11 },
  label: { color: '#a8b1c5', fontSize: 12, fontWeight: '700' },
  input: { color: '#f7f8fc', backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 10, padding: 13, fontSize: 14 },
  primary: { backgroundColor: '#77e0bd', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 },
  primaryText: { color: '#08111d', fontWeight: '900' },
  secondary: { borderColor: '#45536b', borderWidth: 1, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 6 },
  secondaryText: { color: '#f7f8fc', fontWeight: '700' },
  notice: { color: '#77e0bd', fontSize: 12, lineHeight: 18 },
  footer: { color: '#77839a', fontSize: 11, marginTop: 'auto' },
});

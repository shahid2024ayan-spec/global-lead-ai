import { useEffect, useState, type FormEvent } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from './lib/supabase';

type Props = { onAuthenticated: () => void; recoveryMode?: boolean; onPasswordUpdated?: () => void };

export default function AuthScreen({ onAuthenticated, recoveryMode = false, onPasswordUpdated }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'recovery'>(recoveryMode ? 'recovery' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (recoveryMode) setMode('recovery'); }, [recoveryMode]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!supabase) { setError('Add the Supabase URL and publishable key to the mobile environment.'); return; }
    if (mode === 'signup' && !name.trim()) { setError('Please enter your name.'); return; }
    if ((mode === 'signup' || mode === 'recovery') && password.length < 8) { setError('Password must contain at least 8 characters.'); return; }
    if ((mode === 'signin' || mode === 'signup' || mode === 'forgot') && !email.trim()) { setError('Please enter your email address.'); return; }
    if ((mode === 'signin' || mode === 'signup') && !password) { setError('Please enter your password.'); return; }
    setBusy(true); setMessage(''); setError('');
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(), password,
          options: {
            data: { display_name: name.trim() },
            emailRedirectTo: 'globalleadai://auth/callback',
          },
        });
        if (authError) throw authError;
        if (data.session && data.user) {
          const { error: profileError } = await supabase.from('profiles').upsert({ id: data.user.id, display_name: name.trim() }, { onConflict: 'id' });
          if (profileError) throw profileError;
          onAuthenticated();
        } else {
          setMessage('Account created. Check your email, confirm your address, then sign in.');
          setMode('signin');
        }
      } else if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: 'globalleadai://auth/reset-password',
        });
        if (resetError) throw resetError;
        setMessage('If the email belongs to an account, a password reset link has been sent.');
      } else if (mode === 'recovery') {
        const { error: passwordError } = await supabase.auth.updateUser({ password });
        if (passwordError) throw passwordError;
        setMessage('Password updated. Sign in with your new password.');
        onPasswordUpdated?.();
        setMode('signin');
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (authError) throw authError;
        onAuthenticated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the request.');
    } finally { setBusy(false); }
  }

  const isRecovery = mode === 'recovery';
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.card}>
          <Text style={styles.brand}>GLOBALLEAD <Text style={styles.brandAccent}>AI</Text></Text>
          <Text style={styles.eyebrow}>GLOBAL OPPORTUNITY INTELLIGENCE</Text>
          <Text style={styles.title}>{mode === 'signin' ? 'Welcome back.' : mode === 'signup' ? 'Build your pipeline.' : isRecovery ? 'Choose a new password.' : 'Reset password.'}</Text>
          <Text style={styles.subtitle}>{mode === 'signin' ? 'Sign in to your private workspace.' : mode === 'signup' ? 'Create your account to get started.' : isRecovery ? 'Set a new password for your account.' : 'We will email a secure password reset link.'}</Text>
          {mode !== 'forgot' && !isRecovery && <View style={styles.tabs}>
            <Pressable onPress={() => { setMode('signin'); setError(''); setMessage(''); }}><Text style={[styles.tab, mode === 'signin' && styles.tabActive]}>Sign in</Text></Pressable>
            <Pressable onPress={() => { setMode('signup'); setError(''); setMessage(''); }}><Text style={[styles.tab, mode === 'signup' && styles.tabActive]}>Create account</Text></Pressable>
          </View>}
          {mode === 'signup' && <TextInput value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor="#77839a" autoCapitalize="words" style={styles.input} maxLength={80}/>}
          {mode !== 'recovery' && <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#77839a" autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={styles.input}/>}
          {mode !== 'forgot' && <TextInput value={password} onChangeText={setPassword} placeholder={isRecovery ? 'New password (minimum 8 characters)' : 'Password (minimum 8 characters)'} placeholderTextColor="#77839a" secureTextEntry autoCapitalize="none" style={styles.input}/>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!message && <Text accessibilityRole="text" style={styles.message}>{message}</Text>}
          <Pressable disabled={busy} onPress={() => submit()} style={[styles.submit, busy && styles.disabled]}>
            {busy ? <ActivityIndicator color="#08111d"/> : <Text style={styles.submitText}>{mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password'}</Text>}
          </Pressable>
          {mode === 'signin' && <Pressable onPress={() => { setMode('forgot'); setError(''); setMessage(''); }}><Text style={styles.link}>Forgot password?</Text></Pressable>}
          {(mode === 'forgot' || isRecovery) && <Pressable onPress={() => setMode('signin')}><Text style={styles.link}>Back to sign in</Text></Pressable>}
          <Text style={styles.privacy}>Your leads and workspace are private to your account.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090d18' },
  keyboard: { flex: 1, justifyContent: 'center', padding: 22 },
  card: { backgroundColor: '#111a2b', borderColor: '#28364e', borderWidth: 1, borderRadius: 24, padding: 22, gap: 13 },
  brand: { color: '#f5f7fb', fontSize: 18, fontWeight: '900', letterSpacing: 1.5 },
  brandAccent: { color: '#77e0bd' },
  eyebrow: { color: '#77e0bd', fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginTop: 8 },
  title: { color: '#f7f8fc', fontSize: 30, fontWeight: '800', marginTop: 4 },
  subtitle: { color: '#a8b1c5', fontSize: 14, lineHeight: 20 },
  tabs: { flexDirection: 'row', gap: 24, borderBottomWidth: 1, borderBottomColor: '#28364e', paddingBottom: 10, marginTop: 8 },
  tab: { color: '#8793a8', fontSize: 14, fontWeight: '700' },
  tabActive: { color: '#77e0bd' },
  input: { backgroundColor: '#0b1220', borderColor: '#2a3952', borderWidth: 1, borderRadius: 12, color: '#f7f8fc', paddingHorizontal: 14, paddingVertical: 14, fontSize: 15 },
  submit: { backgroundColor: '#77e0bd', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 6, minHeight: 50, justifyContent: 'center' },
  submitText: { color: '#08111d', fontSize: 15, fontWeight: '900' },
  disabled: { opacity: 0.6 },
  link: { color: '#77e0bd', fontSize: 13, fontWeight: '700', textAlign: 'center', padding: 8 },
  error: { color: '#ff9b9b', fontSize: 13 },
  message: { color: '#77e0bd', fontSize: 13, lineHeight: 19 },
  privacy: { color: '#8995aa', fontSize: 11, textAlign: 'center', marginTop: 10 },
});

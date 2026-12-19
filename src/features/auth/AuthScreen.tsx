import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react'
import { useAuth } from './AuthProvider'

export default function AuthScreen() {
  const { signIn, signUp, resetPassword, updatePassword, recoveryMode } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'recovery'>(recoveryMode ? 'recovery' : 'signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { if (recoveryMode) setMode('recovery') }, [recoveryMode])

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage(''); setError('')
    try {
      if (mode === 'signup') {
        const result = await signUp(email.trim(), password, name.trim())
        setMessage(result.needsEmailConfirmation ? 'Account created. Check your email to confirm it, then sign in.' : 'Your account is ready. Welcome to GlobalLead AI.')
        if (result.needsEmailConfirmation) setMode('signin')
      } else if (mode === 'forgot') {
        await resetPassword(email.trim())
        setMessage('If this email belongs to an account, a password reset link has been sent.')
      } else if (mode === 'recovery') {
        await updatePassword(password)
        setMessage('Password updated. You can now continue to your workspace.')
        setMode('signin')
      } else await signIn(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }

  const title = mode === 'signup' ? 'Build your pipeline.' : mode === 'forgot' ? 'Reset password.' : mode === 'recovery' ? 'Choose a new password.' : 'Welcome back.'
  const description = mode === 'signup' ? 'Create your account and start building a smarter client pipeline.' : mode === 'forgot' ? 'We will send a secure reset link if the email belongs to an account.' : mode === 'recovery' ? 'Set a new password for your GlobalLead AI account.' : 'Sign in to access your private opportunity workspace.'

  return <main className="auth-screen"><section className="auth-card">
    <div className="auth-brand"><span><Sparkles size={20}/></span><strong>GlobalLead<span> AI</span></strong></div>
    <div className="auth-eyebrow">GLOBAL OPPORTUNITY INTELLIGENCE</div><h1>{title}</h1><p className="auth-description">{description}</p>
    {mode !== 'forgot' && mode !== 'recovery' && <div className="auth-tabs">
      <button type="button" className={mode === 'signin' ? 'selected' : ''} onClick={() => { setMode('signin'); setError(''); setMessage('') }}>Sign in</button>
      <button type="button" className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode('signup'); setError(''); setMessage('') }}>Create account</button>
    </div>}
    <form className="auth-form" onSubmit={submit}>
      {mode === 'signup' && <label><span>Your name</span><div className="auth-input"><UserRound size={17}/><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Full name" required maxLength={80}/></div></label>}
      {mode !== 'recovery' && <label><span>Email address</span><div className="auth-input"><Mail size={17}/><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required/></div></label>}
      {(mode === 'signin' || mode === 'signup' || mode === 'recovery') && <label><span>{mode === 'recovery' ? 'New password' : 'Password'}</span><div className="auth-input"><LockKeyhole size={17}/><input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8}/></div></label>}
      {error && <div className="auth-message error" role="alert">{error}</div>}{message && <div className="auth-message success" role="status">{message}</div>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to workspace' : mode === 'signup' ? 'Create my account' : mode === 'forgot' ? 'Send reset link' : 'Update password'} <ArrowRight size={17}/></button>
    </form>
    {mode === 'signin' && <button className="auth-text-button" type="button" onClick={() => { setMode('forgot'); setError(''); setMessage('') }}>Forgot password?</button>}
    {(mode === 'forgot' || mode === 'recovery') && <button className="auth-text-button" type="button" onClick={() => { setMode('signin'); setError(''); setMessage('') }}>Back to sign in</button>}
    <div className="auth-security"><LockKeyhole size={14}/> Your workspace and leads are private to your account.</div>
  </section><p className="auth-foot">GLOBALLEAD AI · EVIDENCE-FIRST CLIENT DISCOVERY</p></main>
}

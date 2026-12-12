import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from './AuthProvider'
import { supabase } from '../../lib/supabase'

// Authenticated users can edit only their own public profile row (enforced by RLS).
export default function ProfileSettings() {
  const { user, updateProfile, signOut } = useAuth()
  const [name, setName] = useState('')
  const [timezone, setTimezone] = useState('Asia/Karachi')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase || !user) return
    let active = true
    supabase.from('profiles').select('display_name, timezone').eq('id', user.id).maybeSingle().then(({ data, error: queryError }) => {
      if (!active) return
      if (queryError) setError(queryError.message)
      setName(data?.display_name ?? (typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : ''))
      setTimezone(data?.timezone ?? 'Asia/Karachi')
    })
    return () => { active = false }
  }, [user?.id])

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('')
    try { await updateProfile({ display_name: name, timezone }); setNotice('Profile updated successfully.') }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update profile.') }
    finally { setBusy(false) }
  }

  return <section className="profile-settings-card">
    <div className="panel-heading"><div><h2>Account & profile</h2><p>Manage your personal details and active session.</p></div></div>
    <div className="profile-account-email"><span>Signed in as</span><strong>{user?.email ?? '—'}</strong></div>
    <form className="profile-settings-form" onSubmit={submit}>
      <label className="field"><span>Display name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={80} required placeholder="Your name" /></label>
      <label className="field"><span>Timezone</span><input value={timezone} onChange={e => setTimezone(e.target.value)} maxLength={80} required placeholder="Asia/Karachi" /></label>
      {error && <div className="auth-message error" role="alert">{error}</div>}
      {notice && <div className="auth-message success" role="status">{notice}</div>}
      <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
    </form>
    <div className="profile-security-row"><div><strong>Session security</strong><p>Your session is stored by Supabase Auth and refreshed automatically.</p></div><button className="secondary-button" type="button" onClick={() => signOut().catch(err => setError(err.message))}>Sign out</button></div>
  </section>
}

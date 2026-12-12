import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type ProfileInput = { display_name: string; timezone: string }
type AuthContextValue = {
  user: User | null
  session: Session | null
  loading: boolean
  recoveryMode: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, displayName: string) => Promise<{ needsEmailConfirmation: boolean }>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  updateProfile: (profile: ProfileInput) => Promise<void>
  signOut: () => Promise<void>
}
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let active = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) console.error('Session restore failed:', error.message)
      setSession(data.session)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      if (event === 'SIGNED_OUT') setRecoveryMode(false)
      setLoading(false)
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!supabase || !session?.user) return
    const user = session.user
    const displayName = typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : undefined
    const profile = displayName ? { id: user.id, display_name: displayName } : { id: user.id }
    supabase.from('profiles').upsert(profile, { onConflict: 'id' })
      .then(({ error }) => { if (error) console.error('Profile sync failed:', error.message) })
  }, [session?.user?.id])

  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null, session, loading, recoveryMode,
    async signIn(email, password) {
      if (!supabase) throw new Error('Supabase is not configured yet.')
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signUp(email, password, displayName) {
      if (!supabase) throw new Error('Supabase is not configured yet.')
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } })
      if (error) throw error
      return { needsEmailConfirmation: !data.session }
    },
    async resetPassword(email) {
      if (!supabase) throw new Error('Supabase is not configured yet.')
      const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
      if (error) throw error
    },
    async updatePassword(password) {
      if (!supabase) throw new Error('Supabase is not configured yet.')
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setRecoveryMode(false)
    },
    async updateProfile(profile) {
      if (!supabase || !session?.user) throw new Error('Please sign in again.')
      const displayName = profile.display_name.trim()
      const { error } = await supabase.from('profiles').upsert({
        id: session.user.id, display_name: displayName, timezone: profile.timezone.trim() || 'Asia/Karachi',
      }, { onConflict: 'id' })
      if (error) throw error
      const { error: metadataError } = await supabase.auth.updateUser({ data: { display_name: displayName } })
      if (metadataError) throw metadataError
    },
    async signOut() {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
  }), [session, loading, recoveryMode])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Profile } from './supabase'

interface AuthState {
  session: Session | null
  profile: Profile | null
  other: Profile | null
  loading: boolean
  refreshProfile: () => Promise<void>
  setProfile: (p: Profile) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [other, setOther] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfiles = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null)
      setOther(null)
      return
    }
    const { data } = await supabase.from('profiles').select('id, role, nickname, avatar_url, theme, notifications_enabled')
    const rows = (data ?? []) as Profile[]
    setProfile(rows.find((p) => p.id === userId) ?? null)
    setOther(rows.find((p) => p.id !== userId) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfiles(data.session?.user.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Fora do callback para não travar o cliente de auth.
        setTimeout(() => loadProfiles(s?.user.id), 0)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfiles])

  const refreshProfile = useCallback(() => loadProfiles(session?.user.id), [loadProfiles, session])

  return (
    <AuthContext.Provider value={{ session, profile, other, loading, refreshProfile, setProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

interface Badges {
  unreadMessages: number
  unreadNotifications: number
  refresh: () => void
}

const BadgeContext = createContext<Badges>({ unreadMessages: 0, unreadNotifications: 0, refresh: () => {} })

export function BadgeProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  const refresh = useCallback(async () => {
    if (!profile) return
    const [m, n] = await Promise.all([
      supabase.from('messages').select('id', { count: 'exact', head: true }).neq('sender_id', profile.id).is('read_at', null),
      supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    ])
    setUnreadMessages(m.count ?? 0)
    setUnreadNotifications(n.count ?? 0)
  }, [profile])

  useEffect(() => {
    if (!profile) return
    refresh()
    const channel = supabase
      .channel('badges')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [profile, refresh])

  return <BadgeContext.Provider value={{ unreadMessages, unreadNotifications, refresh }}>{children}</BadgeContext.Provider>
}

export const useBadges = () => useContext(BadgeContext)

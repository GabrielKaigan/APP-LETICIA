import { useState } from 'react'
import type { Profile } from '../lib/supabase'

export function Avatar({ profile, size = 44 }: { profile: Profile | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  const initial = (profile?.nickname ?? '?').trim().charAt(0).toUpperCase()
  const style = { width: size, height: size, fontSize: size * 0.45 }
  if (profile?.avatar_url && !broken) {
    return <img className="avatar" style={style} src={profile.avatar_url} alt={profile.nickname} onError={() => setBroken(true)} />
  }
  return (
    <span className="avatar avatar-fallback" style={style} aria-label={profile?.nickname}>
      {initial}
    </span>
  )
}

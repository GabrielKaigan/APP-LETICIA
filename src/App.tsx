import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { BadgeProvider } from './lib/badges'
import { isConfigured, isDemo, supabase, type Theme } from './lib/supabase'
import { DemoBar } from './components/DemoBar'
import { applyTheme, markMoodAsked, shouldAskMood, storedTheme } from './lib/theme'
import { BottomNav } from './components/Layout'
import { MoodPicker } from './components/MoodPicker'
import Login from './pages/Login'
import Invite from './pages/Invite'
import Home from './pages/Home'
import Notifications from './pages/Notifications'
import { CourseCategoryPage, CoursesHome } from './pages/Courses'
import { ResumeEditor, ResumeHome } from './pages/Resume'
import Agenda from './pages/Agenda'
import Chat from './pages/Chat'
import { AccountSettings, NotificationSettings, SettingsHome, SystemSettings } from './pages/Settings'

applyTheme(storedTheme())

export default function App() {
  const { session, profile, loading, setProfile } = useAuth()
  const location = useLocation()
  const [askMood, setAskMood] = useState(shouldAskMood())

  useEffect(() => {
    if (profile) applyTheme(profile.theme)
  }, [profile?.theme])

  async function pickMood(t: Theme) {
    markMoodAsked()
    setAskMood(false)
    applyTheme(t)
    if (profile) {
      setProfile({ ...profile, theme: t })
      await supabase.from('profiles').update({ theme: t }).eq('id', profile.id)
    }
  }

  if (!isConfigured)
    return (
      <div className="center-screen">
        <div className="auth-card">
          <h1>Falta configurar o Supabase</h1>
          <p className="muted">Crie o arquivo .env.local com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (veja o README).</p>
        </div>
      </div>
    )

  if (loading) return <div className="center-screen">Carregando…</div>

  if (location.pathname.startsWith('/convite/') && !session)
    return (
      <Routes>
        <Route path="/convite/:token" element={<Invite />} />
      </Routes>
    )

  if (!session)
    return (
      <Routes>
        <Route path="/entrar" element={<Login />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    )

  if (!profile) return <div className="center-screen">Carregando seu perfil…</div>

  return (
    <BadgeProvider>
      <div className="app-shell">
        {isDemo && <DemoBar />}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/notificacoes" element={<Notifications />} />
          <Route path="/cursos" element={<CoursesHome />} />
          <Route path="/cursos/:category" element={<CourseCategoryPage />} />
          <Route path="/curriculo" element={<ResumeHome />} />
          <Route path="/curriculo/:id" element={<ResumeEditor />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/definicoes" element={<SettingsHome />} />
          <Route path="/definicoes/conta" element={<AccountSettings />} />
          <Route path="/definicoes/notificacoes" element={<NotificationSettings />} />
          <Route path="/definicoes/sistema" element={<SystemSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <BottomNav />
      </div>
      {askMood && <MoodPicker name={profile.nickname} current={profile.theme} onPick={pickMood} />}
    </BadgeProvider>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useBadges } from '../lib/badges'
import { supabase, type AppNotification } from '../lib/supabase'
import { Avatar } from '../components/Avatar'
import { THEMES } from '../lib/theme'
import { timeAgo } from '../lib/dates'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

export default function Home() {
  const { profile, other } = useAuth()
  const { unreadMessages, unreadNotifications, refresh } = useBadges()
  const [notes, setNotes] = useState<AppNotification[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => setNotes(data ?? []))
  }, [unreadNotifications])

  async function openNote(n: AppNotification) {
    if (!n.read_at) {
      await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id)
      refresh()
    }
    if (n.link) navigate(n.link)
  }

  if (!profile) return null
  const shortcuts = [
    { to: '/cursos', icon: '📚', label: 'Cursos' },
    { to: '/curriculo', icon: '📄', label: 'Currículo' },
    { to: '/agenda', icon: '🗓️', label: 'Agenda' },
    { to: '/chat', icon: '💬', label: 'Chat', badge: unreadMessages },
  ]

  return (
    <div className="page">
      <header className="home-head">
        <Link to="/definicoes/conta" className="home-avatar">
          <Avatar profile={profile} size={56} />
        </Link>
        <div className="home-hello">
          <span className="muted">{greeting()},</span>
          <strong>{profile.nickname}</strong>
          <span className="mood-chip">
            {THEMES[profile.theme].emoji} {THEMES[profile.theme].label}
          </span>
        </div>
        <Link to="/definicoes" className="icon-btn" aria-label="Definições">
          ⚙️
        </Link>
      </header>
      <main className="content">
        <div className="shortcut-grid">
          {shortcuts.map((s) => (
            <Link key={s.to} to={s.to} className="shortcut">
              <span className="shortcut-icon">{s.icon}</span>
              <span>{s.label}</span>
              {s.badge ? <span className="badge">{s.badge}</span> : null}
            </Link>
          ))}
        </div>

        <Link to="/chat" className="card chat-preview">
          <Avatar profile={other} size={40} />
          <div>
            <strong>{other ? `Chat com ${other.nickname}` : 'Chat'}</strong>
            <p className="muted small">
              {unreadMessages ? `${unreadMessages} mensage${unreadMessages > 1 ? 'ns' : 'm'} não lida${unreadMessages > 1 ? 's' : ''}` : 'Nenhuma mensagem nova'}
            </p>
          </div>
          {unreadMessages ? <span className="badge static">{unreadMessages}</span> : null}
        </Link>

        <section>
          <div className="section-head">
            <h2>Notificações {unreadNotifications ? <span className="badge static">{unreadNotifications}</span> : null}</h2>
            <Link to="/notificacoes" className="small">
              Ver todas
            </Link>
          </div>
          {notes.length === 0 && <p className="empty">Nada por aqui ainda ✨</p>}
          <ul className="list">
            {notes.map((n) => (
              <li key={n.id}>
                <button className={`list-item ${n.read_at ? '' : 'unread'}`} onClick={() => openNote(n)}>
                  <div>
                    <strong>{n.title}</strong>
                    {n.body && <p className="muted small">{n.body}</p>}
                  </div>
                  <span className="muted small">{timeAgo(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Page } from '../components/Layout'
import { useBadges } from '../lib/badges'
import { supabase, type AppNotification } from '../lib/supabase'
import { timeAgo } from '../lib/dates'

export default function Notifications() {
  const [items, setItems] = useState<AppNotification[]>([])
  const { refresh, unreadNotifications } = useBadges()
  const navigate = useNavigate()

  async function load() {
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100)
    setItems(data ?? [])
  }
  useEffect(() => {
    load()
  }, [unreadNotifications])

  async function markAll() {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
    refresh()
    load()
  }
  async function clearAll() {
    if (!confirm('Apagar todas as notificações?')) return
    const ids = items.map((i) => i.id)
    if (ids.length) await supabase.from('notifications').delete().in('id', ids)
    refresh()
    load()
  }
  async function open(n: AppNotification) {
    if (!n.read_at) await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id)
    refresh()
    if (n.link) navigate(n.link)
  }

  return (
    <Page title="Notificações" back="/">
      <div className="row gap">
        <button className="btn small" onClick={markAll}>
          Marcar todas como lidas
        </button>
        <button className="btn small ghost" onClick={clearAll}>
          Limpar
        </button>
      </div>
      {items.length === 0 && <p className="empty">Nenhuma notificação 🎈</p>}
      <ul className="list">
        {items.map((n) => (
          <li key={n.id}>
            <button className={`list-item ${n.read_at ? '' : 'unread'}`} onClick={() => open(n)}>
              <div>
                <strong>{n.title}</strong>
                {n.body && <p className="muted small">{n.body}</p>}
              </div>
              <span className="muted small">{timeAgo(n.created_at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Page>
  )
}

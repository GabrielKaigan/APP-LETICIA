import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Page } from '../components/Layout'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../lib/auth'
import { useBadges } from '../lib/badges'
import { supabase, type Message } from '../lib/supabase'

function dayLabel(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const yest = new Date()
  yest.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hoje'
  if (d.toDateString() === yest.toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-BR')
}

export default function Chat() {
  const { profile, other } = useAuth()
  const { refresh } = useBadges()
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)

  async function markRead() {
    if (!profile) return
    await supabase.from('messages').update({ read_at: new Date().toISOString() }).neq('sender_id', profile.id).is('read_at', null)
    // Notificações de chat também ficam lidas ao abrir a conversa.
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('link', '/chat').is('read_at', null)
    refresh()
  }

  useEffect(() => {
    if (!profile) return
    supabase
      .from('messages')
      .select('*')
      .order('created_at')
      .then(({ data }) => {
        setMessages(data ?? [])
        markRead()
      })

    const channel = supabase
      .channel('chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => {
        const m = p.new as Message
        setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]))
        if (m.sender_id !== profile.id) markRead()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => {
        const m = p.new as Message
        setMessages((list) => list.map((x) => (x.id === m.id ? m : x)))
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (p) => {
        const id = (p.old as { id: string }).id
        setMessages((list) => list.filter((x) => x.id !== id))
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [profile?.id])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  // Esconde na tela o que já passou de 48h mesmo antes da limpeza do servidor.
  const visible = messages.filter((m) => Date.now() - new Date(m.created_at).getTime() < 48 * 3600 * 1000)

  async function send(e: FormEvent) {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    const { data, error } = await supabase.from('messages').insert({ body }).select().single()
    setSending(false)
    if (!error && data) {
      setText('')
      setMessages((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    }
  }

  let lastDay = ''
  return (
    <Page
      title={other ? other.nickname : 'Chat'}
      actions={<Avatar profile={other} size={34} />}
    >
      <p className="chat-note">🕑 As mensagens somem sozinhas depois de 48 horas.</p>
      <div className="chat">
        {visible.length === 0 && <p className="empty">Nenhuma mensagem nas últimas 48h. Diga oi! 👋</p>}
        {visible.map((m) => {
          const mine = m.sender_id === profile?.id
          const day = dayLabel(m.created_at)
          const showDay = day !== lastDay
          lastDay = day
          return (
            <div key={m.id}>
              {showDay && <div className="chat-day">{day}</div>}
              <div className={`bubble-row ${mine ? 'mine' : ''}`}>
                <div className="bubble">
                  <span className="bubble-text">{m.body}</span>
                  <span className="bubble-meta">
                    {new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    {mine && <span className={m.read_at ? 'read' : ''}>{m.read_at ? ' ✓✓' : ' ✓'}</span>}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={bottom} />
      </div>
      <form className="chat-input" onSubmit={send}>
        <textarea
          rows={1}
          placeholder="Escreva uma mensagem…"
          value={text}
          maxLength={4000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send(e)
            }
          }}
        />
        <button className="btn primary round" aria-label="Enviar" disabled={!text.trim() || sending}>
          ➤
        </button>
      </form>
    </Page>
  )
}

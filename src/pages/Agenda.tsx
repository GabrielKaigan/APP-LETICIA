import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal, Page } from '../components/Layout'
import { useAuth } from '../lib/auth'
import { MONTHS, WEEKDAYS, brazilHolidays, formatBR, isoDate } from '../lib/dates'
import { supabase, errorText, type CalendarEvent, type Todo } from '../lib/supabase'

const KINDS: Record<CalendarEvent['kind'], { label: string; icon: string }> = {
  prova: { label: 'Prova', icon: '📝' },
  estudo: { label: 'Estudo', icon: '📖' },
  compromisso: { label: 'Compromisso', icon: '📌' },
  outro: { label: 'Outro', icon: '⭐' },
}

export default function Agenda() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('aba') === 'planner' ? 'planner' : 'mes'
  return (
    <Page title="Agenda">
      <div className="segmented">
        <button className={tab === 'mes' ? 'active' : ''} onClick={() => setParams({})}>
          🗓️ Agenda mensal
        </button>
        <button className={tab === 'planner' ? 'active' : ''} onClick={() => setParams({ aba: 'planner' })}>
          ✅ Planner
        </button>
      </div>
      {tab === 'mes' ? <MonthView /> : <Planner />}
    </Page>
  )
}

type EventDraft = Omit<CalendarEvent, 'id' | 'user_id'>

function MonthView() {
  const { profile, other } = useAuth()
  const today = isoDate(new Date())
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState(today)
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [editing, setEditing] = useState<CalendarEvent | 'new' | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [error, setError] = useState('')

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const holidays = useMemo(() => brazilHolidays(year), [year])

  async function load() {
    const from = isoDate(new Date(year, month, 1))
    const to = isoDate(new Date(year, month + 1, 0))
    const { data } = await supabase.from('events').select('*').gte('date', from).lte('date', to).order('date').order('time', { nullsFirst: true })
    setEvents(data ?? [])
  }
  useEffect(() => {
    load()
  }, [year, month])

  const days = useMemo(() => {
    const first = new Date(year, month, 1).getDay()
    const total = new Date(year, month + 1, 0).getDate()
    const cells: (string | null)[] = Array(first).fill(null)
    for (let d = 1; d <= total; d++) cells.push(isoDate(new Date(year, month, d)))
    return cells
  }, [year, month])

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>()
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e])
    return m
  }, [events])

  function move(delta: number) {
    const d = new Date(year, month + delta, 1)
    setCursor(d)
    setSelected(isoDate(d))
  }

  function openNew() {
    setDraft({ date: selected, time: null, title: '', kind: 'prova', notes: '', shared: false })
    setError('')
    setEditing('new')
  }
  function openEdit(e: CalendarEvent) {
    setDraft({ date: e.date, time: e.time, title: e.title, kind: e.kind, notes: e.notes, shared: e.shared })
    setError('')
    setEditing(e)
  }
  async function save(ev: FormEvent) {
    ev.preventDefault()
    if (!draft) return
    const payload = { ...draft, time: draft.time || null, notes: draft.notes || null }
    const { error } = editing === 'new' ? await supabase.from('events').insert(payload) : await supabase.from('events').update(payload).eq('id', (editing as CalendarEvent).id)
    if (error) return setError(errorText(error))
    setEditing(null)
    load()
  }
  async function remove() {
    if (editing === 'new' || !editing || !confirm('Apagar este evento?')) return
    await supabase.from('events').delete().eq('id', editing.id)
    setEditing(null)
    load()
  }

  const dayEvents = byDay.get(selected) ?? []
  const holiday = holidays.get(selected)

  return (
    <>
      <div className="card calendar">
        <div className="cal-head">
          <button className="icon-btn" aria-label="Mês anterior" onClick={() => move(-1)}>
            ‹
          </button>
          <strong>
            {MONTHS[month]} {year}
          </strong>
          <button className="icon-btn" aria-label="Próximo mês" onClick={() => move(1)}>
            ›
          </button>
        </div>
        <div className="cal-grid">
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-weekday">
              {w}
            </span>
          ))}
          {days.map((d, i) =>
            d ? (
              <button
                key={d}
                className={['cal-day', d === today && 'today', d === selected && 'selected', holidays.has(d) && 'holiday', new Date(d + 'T12:00').getDay() % 6 === 0 && 'weekend'].filter(Boolean).join(' ')}
                onClick={() => setSelected(d)}
              >
                {Number(d.slice(8))}
                <span className="dots">
                  {(byDay.get(d) ?? []).slice(0, 3).map((e) => (
                    <i key={e.id} className={`dot ${e.kind}`} />
                  ))}
                </span>
              </button>
            ) : (
              <span key={'x' + i} />
            ),
          )}
        </div>
        <div className="legend small muted">
          <span><i className="dot holiday" /> Feriado</span>
          <span><i className="dot prova" /> Prova</span>
          <span><i className="dot estudo" /> Estudo</span>
          <span><i className="dot compromisso" /> Compromisso</span>
        </div>
      </div>

      <div className="section-head">
        <h2>{formatBR(selected)}</h2>
        <button className="btn small primary" onClick={openNew}>
          + Agendar
        </button>
      </div>
      {holiday && <p className="holiday-banner">🎉 Feriado: {holiday}</p>}
      {dayEvents.length === 0 && !holiday && <p className="empty">Nada marcado para este dia.</p>}
      <ul className="list">
        {dayEvents.map((e) => (
          <li key={e.id}>
            <button className="list-item" onClick={() => (e.user_id === profile?.id ? openEdit(e) : undefined)}>
              <div>
                <strong>
                  {KINDS[e.kind].icon} {e.title}
                </strong>
                <p className="muted small">
                  {e.time ? e.time.slice(0, 5) + ' · ' : ''}
                  {KINDS[e.kind].label}
                  {e.user_id !== profile?.id ? ` · de ${other?.nickname ?? 'outro'}` : e.shared ? ` · compartilhado` : ''}
                </p>
                {e.notes && <p className="small">{e.notes}</p>}
              </div>
            </button>
          </li>
        ))}
      </ul>

      {editing && draft && (
        <Modal title={editing === 'new' ? 'Agendar' : 'Editar evento'} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={save}>
            <label>
              O quê?
              <input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Ex.: Prova de inglês" />
            </label>
            <div className="grid2">
              <label>
                Dia
                <input type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              </label>
              <label>
                Hora
                <input type="time" value={draft.time ?? ''} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
              </label>
            </div>
            <label>
              Tipo
              <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as CalendarEvent['kind'] })}>
                {Object.entries(KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.icon} {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Observações
              <textarea rows={2} value={draft.notes ?? ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </label>
            <label className="switch-row">
              <span>Mostrar para {other?.nickname ?? 'a outra pessoa'}</span>
              <input type="checkbox" className="switch" checked={draft.shared} onChange={(e) => setDraft({ ...draft, shared: e.target.checked })} />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="btn primary">Salvar</button>
            {editing !== 'new' && (
              <button type="button" className="btn ghost danger" onClick={remove}>
                Apagar evento
              </button>
            )}
          </form>
        </Modal>
      )}
    </>
  )
}

function Planner() {
  const [items, setItems] = useState<Todo[]>([])
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [showDone, setShowDone] = useState(false)

  async function load() {
    const { data } = await supabase.from('todos').select('*').order('done').order('due_date', { nullsFirst: false }).order('position')
    setItems(data ?? [])
  }
  useEffect(() => {
    load()
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await supabase.from('todos').insert({ title: title.trim(), due_date: due || null })
    setTitle('')
    setDue('')
    load()
  }
  async function toggle(t: Todo) {
    setItems((list) => list.map((i) => (i.id === t.id ? { ...i, done: !i.done } : i)))
    await supabase.from('todos').update({ done: !t.done }).eq('id', t.id)
  }
  async function remove(t: Todo) {
    await supabase.from('todos').delete().eq('id', t.id)
    load()
  }

  const today = isoDate(new Date())
  const pending = items.filter((i) => !i.done)
  const done = items.filter((i) => i.done)
  const progress = items.length ? Math.round((done.length / items.length) * 100) : 0

  return (
    <>
      <div className="card progress-card">
        <div className="row between">
          <strong>Progresso dos estudos</strong>
          <span>{progress}%</span>
        </div>
        <div className="progress">
          <div style={{ width: `${progress}%` }} />
        </div>
      </div>
      <form className="card todo-add" onSubmit={add}>
        <input placeholder="O que você vai estudar?" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Prazo" />
        <button className="btn primary">+</button>
      </form>
      {pending.length === 0 && <p className="empty">Tudo em dia! 🎉</p>}
      <ul className="list">
        {pending.map((t) => (
          <TodoItem key={t.id} t={t} late={!!t.due_date && t.due_date < today} onToggle={toggle} onRemove={remove} />
        ))}
      </ul>
      {done.length > 0 && (
        <button className="btn small ghost mt" onClick={() => setShowDone(!showDone)}>
          {showDone ? 'Esconder' : 'Mostrar'} concluídas ({done.length})
        </button>
      )}
      {showDone && (
        <ul className="list">
          {done.map((t) => (
            <TodoItem key={t.id} t={t} late={false} onToggle={toggle} onRemove={remove} />
          ))}
        </ul>
      )}
    </>
  )
}

function TodoItem({ t, late, onToggle, onRemove }: { t: Todo; late: boolean; onToggle: (t: Todo) => void; onRemove: (t: Todo) => void }) {
  return (
    <li className={`card todo ${t.done ? 'done' : ''}`}>
      <input type="checkbox" className="check" checked={t.done} onChange={() => onToggle(t)} aria-label="Concluir" />
      <div className="grow">
        <span className="todo-title">{t.title}</span>
        {t.due_date && <p className={`small ${late ? 'late' : 'muted'}`}>{late ? 'Atrasado · ' : 'Até '}{formatBR(t.due_date)}</p>}
      </div>
      <button className="icon-btn" aria-label="Apagar tarefa" onClick={() => onRemove(t)}>
        🗑️
      </button>
    </li>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Modal, Page } from '../components/Layout'
import { supabase, errorText, type Course, type CourseCategory } from '../lib/supabase'

export const CATEGORIES: Record<CourseCategory, { label: string; icon: string }> = {
  idiomas: { label: 'Idiomas', icon: '🌎' },
  rapidos: { label: 'Cursos Rápidos', icon: '⚡' },
  aprendizagem: { label: 'Cursos de Aprendizagem', icon: '🎓' },
  tecnicos: { label: 'Cursos Técnicos', icon: '🛠️' },
  preparatorios: { label: 'Cursos Preparatórios', icon: '📝' },
}

export function CoursesHome() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  useEffect(() => {
    supabase
      .from('courses')
      .select('category')
      .then(({ data }) => {
        const c: Record<string, number> = {}
        for (const r of data ?? []) c[r.category] = (c[r.category] ?? 0) + 1
        setCounts(c)
      })
  }, [])
  return (
    <Page title="Cursos">
      <p className="muted">Sugestões de cursos separadas por tipo.</p>
      <div className="category-list">
        {(Object.keys(CATEGORIES) as CourseCategory[]).map((k) => (
          <Link key={k} to={`/cursos/${k}`} className="card category">
            <span className="category-icon">{CATEGORIES[k].icon}</span>
            <span className="grow">{CATEGORIES[k].label}</span>
            <span className="pill">{counts[k] ?? 0}</span>
          </Link>
        ))}
      </div>
    </Page>
  )
}

type Draft = Pick<Course, 'name' | 'url' | 'duration' | 'has_certificate'>
const empty: Draft = { name: '', url: '', duration: '', has_certificate: false }

export function CourseCategoryPage() {
  const { category } = useParams() as { category: CourseCategory }
  const info = CATEGORIES[category]
  const [items, setItems] = useState<Course[]>([])
  const [editing, setEditing] = useState<Course | 'new' | null>(null)
  const [draft, setDraft] = useState<Draft>(empty)
  const [error, setError] = useState('')

  async function load() {
    const { data } = await supabase.from('courses').select('*').eq('category', category).order('created_at', { ascending: false })
    setItems(data ?? [])
  }
  useEffect(() => {
    load()
  }, [category])

  function openNew() {
    setDraft(empty)
    setError('')
    setEditing('new')
  }
  function openEdit(c: Course) {
    setDraft({ name: c.name, url: c.url, duration: c.duration ?? '', has_certificate: c.has_certificate })
    setError('')
    setEditing(c)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    let url = draft.url.trim()
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url
    const payload = { ...draft, url, name: draft.name.trim(), duration: draft.duration?.trim() || null }
    const { error } =
      editing === 'new'
        ? await supabase.from('courses').insert({ ...payload, category })
        : await supabase.from('courses').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', (editing as Course).id)
    if (error) return setError(errorText(error))
    setEditing(null)
    load()
  }

  async function remove(c: Course) {
    if (!confirm(`Apagar o curso "${c.name}"?`)) return
    await supabase.from('courses').delete().eq('id', c.id)
    load()
  }

  if (!info) return <Page title="Cursos" back="/cursos">Categoria não encontrada.</Page>

  return (
    <Page title={info.label} back="/cursos">
      <button className="btn primary block" onClick={openNew}>
        + Adicionar novo curso
      </button>
      <h2 className="mt">Cursos já adicionados</h2>
      {items.length === 0 && <p className="empty">Nenhum curso aqui ainda {info.icon}</p>}
      <ul className="list">
        {items.map((c) => (
          <li key={c.id} className="card course">
            <div className="grow">
              <strong>{c.name}</strong>
              <div className="tags">
                {c.duration && <span className="pill">⏱ {c.duration}</span>}
                <span className={`pill ${c.has_certificate ? 'ok' : ''}`}>{c.has_certificate ? '🏅 Com certificado' : 'Sem certificado'}</span>
              </div>
              <a href={c.url} target="_blank" rel="noreferrer" className="btn small mt-s">
                Acessar curso ↗
              </a>
            </div>
            <div className="col-actions">
              <button className="icon-btn" aria-label="Editar curso" onClick={() => openEdit(c)}>
                ✏️
              </button>
              <button className="icon-btn" aria-label="Apagar curso" onClick={() => remove(c)}>
                🗑️
              </button>
            </div>
          </li>
        ))}
      </ul>

      {editing && (
        <Modal title={editing === 'new' ? 'Novo curso' : 'Editar curso'} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={save}>
            <label>
              Nome do curso
              <input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label>
              Link de acesso
              <input required inputMode="url" placeholder="https://" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
            </label>
            <label>
              Tempo de curso
              <input placeholder="Ex.: 40 horas, 3 meses" value={draft.duration ?? ''} onChange={(e) => setDraft({ ...draft, duration: e.target.value })} />
            </label>
            <label className="switch-row">
              <span>Possui certificado?</span>
              <input type="checkbox" className="switch" checked={draft.has_certificate} onChange={(e) => setDraft({ ...draft, has_certificate: e.target.checked })} />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="btn primary">Salvar</button>
          </form>
        </Modal>
      )}
    </Page>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Page } from '../components/Layout'
import { supabase, errorText } from '../lib/supabase'
import {
  TEMPLATE_INFO, buildPdf, downloadBlob, emptyResume, fileName, shareWhatsApp,
  type ResumeData, type Template,
} from '../lib/resume'

interface ResumeRow {
  id: string
  title: string
  template: Template
  data: ResumeData
  created_at: string
  updated_at: string
}

export function ResumeHome() {
  const [items, setItems] = useState<ResumeRow[]>([])
  async function load() {
    const { data } = await supabase.from('resumes').select('*').order('updated_at', { ascending: false })
    setItems((data ?? []) as ResumeRow[])
  }
  useEffect(() => {
    load()
  }, [])

  async function remove(r: ResumeRow) {
    if (!confirm(`Apagar "${r.title}"?`)) return
    await supabase.from('resumes').delete().eq('id', r.id)
    load()
  }
  async function duplicate(r: ResumeRow) {
    await supabase.from('resumes').insert({ title: r.title + ' (cópia)', template: r.template, data: r.data })
    load()
  }

  return (
    <Page title="Currículo">
      <h2>Criar currículo</h2>
      <div className="template-grid">
        {(Object.keys(TEMPLATE_INFO) as Template[]).map((t) => (
          <Link key={t} to={`/curriculo/novo?modelo=${t}`} className={`card template ${t}`}>
            <span className="template-thumb" />
            <strong>{TEMPLATE_INFO[t].label}</strong>
            <span className="muted small">{TEMPLATE_INFO[t].hint}</span>
          </Link>
        ))}
      </div>

      <h2 className="mt">Histórico de currículos</h2>
      {items.length === 0 && <p className="empty">Você ainda não criou nenhum currículo.</p>}
      <ul className="list">
        {items.map((r) => (
          <li key={r.id} className="card resume-row">
            <Link to={`/curriculo/${r.id}`} className="grow">
              <strong>{r.title}</strong>
              <p className="muted small">
                {TEMPLATE_INFO[r.template].label} · {new Date(r.updated_at).toLocaleDateString('pt-BR')}
              </p>
            </Link>
            <button className="icon-btn" aria-label="Duplicar" title="Duplicar" onClick={() => duplicate(r)}>
              📑
            </button>
            <button className="icon-btn" aria-label="Apagar" onClick={() => remove(r)}>
              🗑️
            </button>
          </li>
        ))}
      </ul>
    </Page>
  )
}

function ListEditor<T extends object>({
  label, items, blank, fields, onChange,
}: {
  label: string
  items: T[]
  blank: T
  fields: { key: keyof T; label: string; multiline?: boolean; half?: boolean; placeholder?: string }[]
  onChange: (items: T[]) => void
}) {
  return (
    <fieldset className="card fieldset">
      <legend>{label}</legend>
      {items.map((item, idx) => (
        <div key={idx} className="list-editor-item">
          <div className="grid2">
            {fields.map((f) => (
              <label key={String(f.key)} className={f.half ? '' : 'span2'}>
                {f.label}
                {f.multiline ? (
                  <textarea rows={3} value={String(item[f.key] ?? '')} onChange={(e) => onChange(items.map((it, i) => (i === idx ? { ...it, [f.key]: e.target.value } : it)))} />
                ) : (
                  <input placeholder={f.placeholder} value={String(item[f.key] ?? '')} onChange={(e) => onChange(items.map((it, i) => (i === idx ? { ...it, [f.key]: e.target.value } : it)))} />
                )}
              </label>
            ))}
          </div>
          <button type="button" className="btn small ghost" onClick={() => onChange(items.filter((_, i) => i !== idx))}>
            Remover
          </button>
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => onChange([...items, { ...blank }])}>
        + Adicionar
      </button>
    </fieldset>
  )
}

export function ResumeEditor() {
  const { id = 'novo' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [template, setTemplate] = useState<Template>((params.get('modelo') as Template) || 'linkedin')
  const [title, setTitle] = useState('Meu currículo')
  const [data, setData] = useState<ResumeData>(emptyResume())
  const [rowId, setRowId] = useState<string | null>(id === 'novo' ? null : id)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (id === 'novo') return
    supabase
      .from('resumes')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data: row }) => {
        if (!row) return
        setTemplate(row.template)
        setTitle(row.title)
        setData({ ...emptyResume(), ...row.data })
      })
  }, [id])

  const set = <K extends keyof ResumeData>(k: K, v: ResumeData[K]) => setData((d) => ({ ...d, [k]: v }))

  async function save(): Promise<boolean> {
    setMsg('')
    const payload = { title: title.trim() || 'Meu currículo', template, data, updated_at: new Date().toISOString() }
    if (rowId) {
      const { error } = await supabase.from('resumes').update(payload).eq('id', rowId)
      if (error) return setMsg(errorText(error)), false
    } else {
      const { data: row, error } = await supabase.from('resumes').insert(payload).select('id').single()
      if (error || !row) return setMsg(errorText(error)), false
      setRowId(row.id)
      navigate(`/curriculo/${row.id}`, { replace: true })
    }
    setMsg('Salvo no histórico ✅')
    return true
  }

  async function exportPdf(kind: 'download' | 'whatsapp') {
    if (!(await save())) return
    const blob = await buildPdf(template, data)
    const name = fileName(data, template)
    if (kind === 'download') downloadBlob(blob, name)
    else {
      const r = await shareWhatsApp(blob, name)
      if (r === 'fallback') setMsg('PDF baixado. Anexe o arquivo na conversa do WhatsApp que abriu.')
    }
  }

  async function preview() {
    // Abre a aba antes (senão o navegador bloqueia o pop-up) e depois carrega o PDF nela.
    const win = window.open('', '_blank')
    const url = URL.createObjectURL(await buildPdf(template, data))
    if (win) win.location.href = url
    else window.location.href = url
  }

  const input = (k: keyof ResumeData, label: string, extra: { type?: string; placeholder?: string; half?: boolean } = {}) => (
    <label className={extra.half ? '' : 'span2'}>
      {label}
      <input type={extra.type ?? 'text'} placeholder={extra.placeholder} value={data[k] as string} onChange={(e) => set(k, e.target.value as never)} />
    </label>
  )

  return (
    <Page title={rowId ? 'Editar currículo' : 'Novo currículo'} back="/curriculo">
      <div className="card fieldset">
        <label>
          Nome deste currículo (só para o histórico)
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="segmented mt-s">
          {(Object.keys(TEMPLATE_INFO) as Template[]).map((t) => (
            <button key={t} type="button" className={template === t ? 'active' : ''} onClick={() => setTemplate(t)}>
              {TEMPLATE_INFO[t].label}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="card fieldset">
        <legend>Dados pessoais</legend>
        <div className="grid2">
          {input('name', 'Nome completo')}
          {template === 'linkedin' ? input('headline', 'Título profissional', { placeholder: 'Ex.: Assistente Administrativa' }) : input('birth', 'Data de nascimento', { placeholder: 'dd/mm/aaaa' })}
          {input('email', 'E-mail', { type: 'email', half: true })}
          {input('phone', 'Telefone', { type: 'tel', half: true })}
          {input('city', 'Cidade / Estado', { half: true })}
          {input('linkedin', 'LinkedIn (opcional)', { half: true })}
        </div>
      </fieldset>

      {template === 'brasil' && (
        <fieldset className="card fieldset">
          <legend>Objetivo</legend>
          <textarea rows={2} placeholder="Ex.: Atuar na área administrativa…" value={data.objective} onChange={(e) => set('objective', e.target.value)} />
        </fieldset>
      )}

      <fieldset className="card fieldset">
        <legend>{template === 'linkedin' ? 'Sobre' : 'Resumo profissional (opcional)'}</legend>
        <textarea rows={4} value={data.summary} onChange={(e) => set('summary', e.target.value)} />
      </fieldset>

      <ListEditor
        label="Experiência"
        items={data.experiences}
        blank={{ role: '', company: '', start: '', end: '', description: '' }}
        fields={[
          { key: 'role', label: 'Cargo' },
          { key: 'company', label: 'Empresa' },
          { key: 'start', label: 'Início', half: true, placeholder: 'mm/aaaa' },
          { key: 'end', label: 'Fim (vazio = atual)', half: true, placeholder: 'mm/aaaa' },
          { key: 'description', label: 'Atividades', multiline: true },
        ]}
        onChange={(v) => set('experiences', v)}
      />
      <ListEditor
        label="Formação acadêmica"
        items={data.education}
        blank={{ course: '', school: '', start: '', end: '' }}
        fields={[
          { key: 'course', label: 'Curso' },
          { key: 'school', label: 'Instituição' },
          { key: 'start', label: 'Início', half: true },
          { key: 'end', label: 'Conclusão', half: true },
        ]}
        onChange={(v) => set('education', v)}
      />
      <ListEditor
        label={template === 'linkedin' ? 'Licenças e certificados' : 'Cursos complementares'}
        items={data.courses}
        blank={{ name: '', institution: '', year: '' }}
        fields={[
          { key: 'name', label: 'Curso' },
          { key: 'institution', label: 'Instituição', half: true },
          { key: 'year', label: 'Ano', half: true },
        ]}
        onChange={(v) => set('courses', v)}
      />
      <ListEditor
        label="Idiomas"
        items={data.languages}
        blank={{ language: '', level: '' }}
        fields={[
          { key: 'language', label: 'Idioma', half: true },
          { key: 'level', label: 'Nível', half: true, placeholder: 'Básico, Intermediário…' },
        ]}
        onChange={(v) => set('languages', v)}
      />
      <fieldset className="card fieldset">
        <legend>{template === 'linkedin' ? 'Competências' : 'Habilidades'}</legend>
        <input placeholder="Separe por vírgula: Excel, Atendimento, Organização" value={data.skills} onChange={(e) => set('skills', e.target.value)} />
      </fieldset>

      {msg && <p className="info">{msg}</p>}
      <div className="sticky-actions">
        <button className="btn" onClick={save}>
          💾 Salvar
        </button>
        <button className="btn" onClick={preview}>
          👀 Ver PDF
        </button>
        <button className="btn" onClick={() => exportPdf('download')}>
          ⬇️ Baixar
        </button>
        <button className="btn whatsapp" onClick={() => exportPdf('whatsapp')}>
          WhatsApp
        </button>
      </div>
    </Page>
  )
}

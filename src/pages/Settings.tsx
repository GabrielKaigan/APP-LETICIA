import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '../components/Layout'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../lib/auth'
import { THEMES, applyTheme } from '../lib/theme'
import { supabase, errorText, type Theme } from '../lib/supabase'

export function SettingsHome() {
  const { profile } = useAuth()
  async function logout() {
    await supabase.auth.signOut()
  }
  return (
    <Page title="Definições" back="/">
      <div className="card profile-card">
        <Avatar profile={profile} size={64} />
        <div>
          <strong>{profile?.nickname}</strong>
          <p className="muted small">{profile?.role === 'admin' ? 'Administrador' : 'Usuária'}</p>
        </div>
      </div>
      <ul className="list menu">
        <li><Link className="list-item" to="/definicoes/conta"><span>👤 Conta</span><span>›</span></Link></li>
        <li><Link className="list-item" to="/definicoes/notificacoes"><span>🔔 Notificações</span><span>›</span></Link></li>
        <li><Link className="list-item" to="/definicoes/sistema"><span>🎨 Sistema</span><span>›</span></Link></li>
      </ul>
      <button className="btn ghost block mt" onClick={logout}>
        Sair
      </button>
    </Page>
  )
}

export function AccountSettings() {
  const { session, profile, setProfile } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [nickname, setNickname] = useState(profile?.nickname ?? '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string; where: string } | null>(null)

  const say = (where: string, ok: boolean, text: string) => setMsg({ where, ok, text })

  async function changeEmail(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ email })
    if (error) return say('email', false, errorText(error))
    setEmail('')
    say('email', true, 'Enviamos um link de confirmação para o novo e-mail (e para o atual). A troca vale depois da confirmação.')
  }
  async function changePassword(e: FormEvent) {
    e.preventDefault()
    if (password !== password2) return say('senha', false, 'As senhas não são iguais.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return say('senha', false, errorText(error))
    setPassword('')
    setPassword2('')
    say('senha', true, 'Senha trocada ✅')
  }
  async function changeNickname(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    const { error } = await supabase.from('profiles').update({ nickname: nickname.trim() }).eq('id', profile.id)
    if (error) return say('apelido', false, errorText(error))
    setProfile({ ...profile, nickname: nickname.trim() })
    say('apelido', true, 'Apelido salvo ✅')
  }
  async function deleteAccount() {
    if (!confirm('Tem certeza? Sua conta e tudo o que é seu (currículos, agenda, planner) serão apagados para sempre.')) return
    if (prompt('Para confirmar, digite APAGAR') !== 'APAGAR') return
    const { error } = await supabase.rpc('delete_my_account')
    if (error) return say('apagar', false, errorText(error))
    await supabase.auth.signOut()
    navigate('/entrar', { replace: true })
  }

  const feedback = (where: string) => (msg?.where === where ? <p className={msg.ok ? 'info' : 'error'}>{msg.text}</p> : null)

  return (
    <Page title="Conta" back="/definicoes">
      <section className="card fieldset">
        <h3>Avatar</h3>
        <div className="row gap center-v">
          <Avatar profile={profile} size={88} />
          <p className="muted small">Seu avatar foi feito especialmente para você 💛</p>
        </div>
      </section>

      <form className="card fieldset form" onSubmit={changeNickname}>
        <h3>Apelido</h3>
        <input required maxLength={30} value={nickname} onChange={(e) => setNickname(e.target.value)} />
        {feedback('apelido')}
        <button className="btn">Salvar apelido</button>
      </form>

      <form className="card fieldset form" onSubmit={changeEmail}>
        <h3>E-mail</h3>
        <p className="muted small">Atual: {session?.user.email}</p>
        <input type="email" required placeholder="Novo e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        {feedback('email')}
        <button className="btn">Trocar e-mail</button>
      </form>

      <form className="card fieldset form" onSubmit={changePassword}>
        <h3>Senha</h3>
        <input type="password" autoComplete="new-password" minLength={6} required placeholder="Nova senha" value={password} onChange={(e) => setPassword(e.target.value)} />
        <input type="password" autoComplete="new-password" minLength={6} required placeholder="Repita a nova senha" value={password2} onChange={(e) => setPassword2(e.target.value)} />
        {feedback('senha')}
        <button className="btn">Trocar senha</button>
      </form>

      <section className="card fieldset danger-zone">
        <h3>Apagar conta</h3>
        <p className="muted small">Isso não pode ser desfeito. O link de primeiro acesso não volta a funcionar.</p>
        {feedback('apagar')}
        <button className="btn danger" onClick={deleteAccount}>
          Apagar minha conta
        </button>
      </section>
    </Page>
  )
}

export function NotificationSettings() {
  const { profile, setProfile } = useAuth()
  async function toggle(v: boolean) {
    if (!profile) return
    setProfile({ ...profile, notifications_enabled: v })
    await supabase.from('profiles').update({ notifications_enabled: v }).eq('id', profile.id)
  }
  return (
    <Page title="Notificações" back="/definicoes">
      <label className="card switch-row">
        <span>
          <strong>Notificações no app</strong>
          <p className="muted small">Avisos de novas mensagens, cursos sugeridos e datas na agenda, aqui dentro do app.</p>
        </span>
        <input type="checkbox" className="switch" checked={profile?.notifications_enabled ?? true} onChange={(e) => toggle(e.target.checked)} />
      </label>
    </Page>
  )
}

export function SystemSettings() {
  const { profile, setProfile } = useAuth()
  async function pick(t: Theme) {
    if (!profile) return
    applyTheme(t)
    setProfile({ ...profile, theme: t })
    await supabase.from('profiles').update({ theme: t }).eq('id', profile.id)
  }
  return (
    <Page title="Sistema" back="/definicoes">
      <h2>Tema</h2>
      <p className="muted small">Também perguntamos como você está toda vez que abre o app.</p>
      <div className="theme-list">
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button key={t} data-theme-preview={t} className={`card theme-option ${profile?.theme === t ? 'selected' : ''}`} onClick={() => pick(t)}>
            <span className="mood-emoji">{THEMES[t].emoji}</span>
            <span className="grow">
              <strong>{THEMES[t].label}</strong>
              <span className="muted small block">{THEMES[t].hint}</span>
            </span>
            <span className="swatches">
              <i /><i /><i />
            </span>
          </button>
        ))}
      </div>
    </Page>
  )
}

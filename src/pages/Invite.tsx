import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, errorText } from '../lib/supabase'

export default function Invite() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'checking' | 'valid' | 'invalid' | 'confirm'>('checking')
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.rpc('check_invite', { p_token: token }).then(({ data, error }) => {
      const row = Array.isArray(data) ? data[0] : null
      if (error || !row?.valid) return setStatus('invalid')
      setNickname(row.nickname ?? '')
      setStatus('valid')
    })
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password !== password2) return setError('As senhas não são iguais.')
    setBusy(true)
    setError('')
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { invite_token: token, nickname } },
    })
    setBusy(false)
    if (error) return setError(errorText(error))
    if (!data.session) return setStatus('confirm')
    navigate('/', { replace: true })
  }

  if (status === 'checking') return <div className="center-screen">Verificando convite…</div>

  if (status === 'invalid')
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="logo">🔒</div>
          <h1>Link expirado</h1>
          <p className="muted">Este link de primeiro acesso já foi usado ou não existe.</p>
          <Link className="btn primary" to="/entrar">
            Ir para o login
          </Link>
        </div>
      </div>
    )

  if (status === 'confirm')
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="logo">📬</div>
          <h1>Quase lá!</h1>
          <p className="muted">Enviamos um link de confirmação para {email}. Depois de confirmar, é só entrar.</p>
          <Link className="btn primary" to="/entrar">
            Ir para o login
          </Link>
        </div>
      </div>
    )

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="logo">🎉</div>
        <h1>Oi, {nickname || 'tudo bem'}!</h1>
        <p className="muted">Este é o seu link de primeiro acesso. Crie sua conta para entrar no app.</p>
        <form onSubmit={submit} className="form">
          <label>
            Como quer ser chamada(o)?
            <input required value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={30} />
          </label>
          <label>
            E-mail
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha
            <input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label>
            Repita a senha
            <input type="password" autoComplete="new-password" minLength={6} required value={password2} onChange={(e) => setPassword2(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Criando…' : 'Criar minha conta'}
          </button>
        </form>
      </div>
    </div>
  )
}

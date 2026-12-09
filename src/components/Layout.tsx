import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useBadges } from '../lib/badges'

export function Page({ title, back, actions, children }: { title: string; back?: string | true; actions?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="page">
      <header className="topbar">
        {back ? (
          <button className="icon-btn" aria-label="Voltar" onClick={() => (back === true ? navigate(-1) : navigate(back))}>
            ←
          </button>
        ) : (
          <span className="icon-btn-spacer" />
        )}
        <h1>{title}</h1>
        <div className="topbar-actions">{actions}</div>
      </header>
      <main className="content">{children}</main>
    </div>
  )
}

export function BottomNav() {
  const { unreadMessages, unreadNotifications } = useBadges()
  const items = [
    { to: '/', label: 'Início', icon: '🏠', badge: unreadNotifications },
    { to: '/cursos', label: 'Cursos', icon: '📚' },
    { to: '/curriculo', label: 'Currículo', icon: '📄' },
    { to: '/agenda', label: 'Agenda', icon: '🗓️' },
    { to: '/chat', label: 'Chat', icon: '💬', badge: unreadMessages },
  ]
  return (
    <nav className="bottomnav">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon">
            {i.icon}
            {i.badge ? <span className="badge">{i.badge > 9 ? '9+' : i.badge}</span> : null}
          </span>
          <span>{i.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Fechar" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

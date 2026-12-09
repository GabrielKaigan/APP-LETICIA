import { THEMES } from '../lib/theme'
import type { Theme } from '../lib/supabase'

export function MoodPicker({ name, onPick, current }: { name: string; onPick: (t: Theme) => void; current?: Theme }) {
  return (
    <div className="mood-backdrop">
      <div className="mood-card">
        <p className="mood-hello">Oi, {name}! 👋</p>
        <h2>Como você está se sentindo agora?</h2>
        <div className="mood-grid">
          {(Object.keys(THEMES) as Theme[]).map((t) => (
            <button key={t} data-theme-preview={t} className={`mood-option ${current === t ? 'selected' : ''}`} onClick={() => onPick(t)}>
              <span className="mood-emoji">{THEMES[t].emoji}</span>
              <span className="mood-label">{THEMES[t].label}</span>
            </button>
          ))}
        </div>
        <p className="muted small">O visual do app muda de acordo com o seu humor.</p>
      </div>
    </div>
  )
}

import type { Theme } from './supabase'

export const THEMES: Record<Theme, { label: string; emoji: string; hint: string }> = {
  animada: { label: 'Animada', emoji: '🤩', hint: 'Cores vibrantes para aproveitar a energia' },
  cansada: { label: 'Cansada', emoji: '😴', hint: 'Tons suaves e escuros para descansar a vista' },
  estressada: { label: 'Estressada', emoji: '😤', hint: 'Verdes e azuis calmos para respirar' },
  confusa: { label: 'Confusa', emoji: '🤔', hint: 'Visual limpo e organizado para focar' },
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  const color = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color || '#ff7a59')
  localStorage.setItem('theme', theme)
}

export function storedTheme(): Theme {
  const t = localStorage.getItem('theme') as Theme | null
  return t && t in THEMES ? t : 'animada'
}

/** O seletor de humor aparece uma vez a cada vez que o app é aberto. */
export function shouldAskMood() {
  return sessionStorage.getItem('mood-asked') !== '1'
}
export function markMoodAsked() {
  sessionStorage.setItem('mood-asked', '1')
}

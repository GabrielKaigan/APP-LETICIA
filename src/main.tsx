import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import { isDemo } from './lib/supabase'
import App from './App'
import './styles.css'

if (isDemo) {
  // A prévia roda dentro de um frame que bloqueia confirm(); aceita direto.
  window.confirm = () => true
} else {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}

const Router = isDemo ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Router>
  </StrictMode>,
)

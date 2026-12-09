import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { mockSupabase } from './mockSupabase'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isDemo = import.meta.env.VITE_DEMO === '1'
export const isConfigured = isDemo || Boolean(url && key)

export const supabase: SupabaseClient = isDemo
  ? (mockSupabase as unknown as SupabaseClient)
  : createClient(url ?? 'http://localhost', key ?? 'missing', {
      auth: { persistSession: true, autoRefreshToken: true },
    })

export type Role = 'admin' | 'user'
export type Theme = 'animada' | 'cansada' | 'estressada' | 'confusa'
export type CourseCategory = 'idiomas' | 'rapidos' | 'aprendizagem' | 'tecnicos' | 'preparatorios'

export interface Profile {
  id: string
  role: Role
  nickname: string
  avatar_url: string | null
  theme: Theme
  notifications_enabled: boolean
}

export interface Course {
  id: string
  category: CourseCategory
  name: string
  url: string
  duration: string | null
  has_certificate: boolean
  created_by: string | null
  created_at: string
}

export interface Message {
  id: string
  sender_id: string
  body: string
  read_at: string | null
  created_at: string
}

export interface AppNotification {
  id: string
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

export interface CalendarEvent {
  id: string
  user_id: string
  date: string
  time: string | null
  title: string
  kind: 'prova' | 'estudo' | 'compromisso' | 'outro'
  notes: string | null
  shared: boolean
}

export interface Todo {
  id: string
  title: string
  due_date: string | null
  done: boolean
  position: number
}

/** Traduz erros comuns do Supabase para português. */
export function errorText(err: unknown): string {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: string }).message) : String(err)
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/Database error saving new user/i.test(msg)) return 'Este convite não é válido ou já foi usado.'
  if (/already registered/i.test(msg)) return 'Este e-mail já está cadastrado.'
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/Email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/same.*password|different from the old/i.test(msg)) return 'A nova senha precisa ser diferente da atual.'
  return msg
}

/* Cliente falso do Supabase, só para a prévia (VITE_DEMO=1). Tudo fica na memória. */
type Row = Record<string, any>
type Listener = { table: string; event: string; cb: (p: any) => void }

const LET = 'u-leticia'
const GAB = 'u-gabriel'
const now = Date.now()
const ago = (min: number) => new Date(now - min * 60000).toISOString()
const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
let seq = 1
const id = () => `id-${seq++}`

const db: Record<string, Row[]> = {
  profiles: [
    { id: LET, role: 'user', nickname: 'Leticia', avatar_url: 'avatars/leticia.png', theme: 'animada', notifications_enabled: true },
    { id: GAB, role: 'admin', nickname: 'Gabriel', avatar_url: 'avatars/gabriel.png', theme: 'animada', notifications_enabled: true },
  ],
  courses: [
    { id: id(), category: 'idiomas', name: 'Inglês do zero ao intermediário', url: 'https://www.duolingo.com', duration: '3 meses', has_certificate: false, created_by: GAB, created_at: ago(300) },
    { id: id(), category: 'idiomas', name: 'Espanhol básico', url: 'https://www.ev.org.br', duration: '20 horas', has_certificate: true, created_by: GAB, created_at: ago(900) },
    { id: id(), category: 'rapidos', name: 'Excel essencial', url: 'https://www.ev.org.br', duration: '12 horas', has_certificate: true, created_by: GAB, created_at: ago(200) },
    { id: id(), category: 'rapidos', name: 'Atendimento ao cliente', url: 'https://www.sebrae.com.br', duration: '6 horas', has_certificate: true, created_by: GAB, created_at: ago(2000) },
    { id: id(), category: 'aprendizagem', name: 'Jovem Aprendiz Administrativo', url: 'https://www.senac.br', duration: '1 ano', has_certificate: true, created_by: GAB, created_at: ago(4000) },
    { id: id(), category: 'tecnicos', name: 'Técnico em Administração', url: 'https://www.senac.br', duration: '18 meses', has_certificate: true, created_by: GAB, created_at: ago(30) },
    { id: id(), category: 'preparatorios', name: 'Preparatório ENEM', url: 'https://www.descomplica.com.br', duration: '6 meses', has_certificate: false, created_by: GAB, created_at: ago(5000) },
  ],
  messages: [
    { id: id(), sender_id: GAB, body: 'Oi Leti! Coloquei uns cursos novos pra você no app 😊', read_at: ago(170), created_at: ago(180) },
    { id: id(), sender_id: LET, body: 'Ebaa, vou olhar hoje à noite!', read_at: ago(160), created_at: ago(175) },
    { id: id(), sender_id: GAB, body: 'O de Técnico em Administração é bem legal, tem certificado', read_at: null, created_at: ago(25) },
  ],
  notifications: [
    { id: id(), user_id: LET, title: 'Novo curso sugerido', body: 'Técnico em Administração', link: '/cursos/tecnicos', read_at: null, created_at: ago(30) },
    { id: id(), user_id: LET, title: 'Mensagem de Gabriel', body: 'O de Técnico em Administração é bem legal, tem certificado', link: '/chat', read_at: null, created_at: ago(25) },
    { id: id(), user_id: LET, title: 'Nova data na agenda', body: 'Inscrição do curso técnico', link: '/agenda', read_at: ago(600), created_at: ago(900) },
  ],
  events: [
    { id: id(), user_id: LET, date: day(3), time: '19:00', title: 'Prova de inglês', kind: 'prova', notes: 'Unidades 1 a 4', shared: true },
    { id: id(), user_id: LET, date: day(1), time: null, title: 'Revisar Excel', kind: 'estudo', notes: null, shared: false },
    { id: id(), user_id: GAB, date: day(6), time: '10:00', title: 'Inscrição do curso técnico', kind: 'compromisso', notes: null, shared: true },
  ],
  todos: [
    { id: id(), user_id: LET, title: 'Assistir aula 3 de inglês', due_date: day(1), done: false, position: 1 },
    { id: id(), user_id: LET, title: 'Fazer exercícios de Excel', due_date: day(2), done: false, position: 2 },
    { id: id(), user_id: LET, title: 'Montar o currículo', due_date: day(-1), done: false, position: 3 },
    { id: id(), user_id: LET, title: 'Criar conta no app', due_date: null, done: true, position: 0 },
  ],
  resumes: [
    {
      id: id(), user_id: LET, title: 'Currículo para vaga administrativa', template: 'brasil', created_at: ago(3000), updated_at: ago(3000),
      data: { name: 'Leticia', headline: '', objective: 'Atuar na área administrativa.', email: 'leticia@exemplo.com', phone: '(11) 90000-0000', city: 'São Paulo - SP', linkedin: '', birth: '', summary: '', experiences: [], education: [], courses: [{ name: 'Excel essencial', institution: 'Fundação Bradesco', year: '2026' }], languages: [{ language: 'Inglês', level: 'Básico' }], skills: 'Organização, Atendimento, Pacote Office' },
    },
  ],
}

let me = LET
const listeners: Listener[] = []
const authCbs: ((e: string, s: any) => void)[] = []
const session = () => ({ user: { id: me, email: me === LET ? 'leticia@exemplo.com' : 'gabriel@exemplo.com' } })

function emit(table: string, event: string, row: Row, old?: Row) {
  for (const l of listeners) if (l.table === table && (l.event === '*' || l.event === event)) setTimeout(() => l.cb({ new: row, old: old ?? row }), 0)
}
function notifyOther(from: string, title: string, body: string, link: string) {
  for (const p of db.profiles) if (p.id !== from && p.notifications_enabled) {
    const n = { id: id(), user_id: p.id, title, body, link, read_at: null, created_at: new Date().toISOString() }
    db.notifications.push(n)
    emit('notifications', 'INSERT', n)
  }
}
// Regras de visibilidade parecidas com o RLS de verdade.
function visible(table: string, r: Row) {
  if (table === 'notifications') return r.user_id === me
  if (table === 'resumes' || table === 'todos') return r.user_id === me
  if (table === 'events') return r.user_id === me || r.shared
  return true
}
function afterInsert(table: string, r: Row) {
  if (table === 'courses') notifyOther(r.created_by, 'Novo curso sugerido', r.name, '/cursos/' + r.category)
  if (table === 'messages') {
    const name = db.profiles.find((p) => p.id === r.sender_id)?.nickname
    notifyOther(r.sender_id, 'Mensagem de ' + name, r.body.slice(0, 80), '/chat')
    if (r.sender_id === LET && me === LET) gabrielReplies()
  }
  if (table === 'events' && r.shared) notifyOther(r.user_id, 'Nova data na agenda', r.title, '/agenda')
}
const replies = ['Que bom! 😄', 'Boa, Leti! Qualquer dúvida me chama', 'Vai dar tudo certo 💪', 'Anotado! 📝']
let replyIdx = 0
function gabrielReplies() {
  setTimeout(() => {
    const m = { id: id(), sender_id: GAB, body: replies[replyIdx++ % replies.length], read_at: null, created_at: new Date().toISOString() }
    db.messages.push(m)
    emit('messages', 'INSERT', m)
    // Ele "lê" as mensagens dela.
    for (const x of db.messages) if (x.sender_id === LET && !x.read_at) { const old = { ...x }; x.read_at = m.created_at; emit('messages', 'UPDATE', x, old) }
    notifyOther(GAB, 'Mensagem de Gabriel', m.body, '/chat')
  }, 1800)
}

const defaults: Record<string, () => Row> = {
  courses: () => ({ created_by: me, created_at: new Date().toISOString(), duration: null, has_certificate: false }),
  messages: () => ({ sender_id: me, read_at: null, created_at: new Date().toISOString() }),
  events: () => ({ user_id: me, time: null, notes: null, shared: false }),
  todos: () => ({ user_id: me, done: false, due_date: null, position: Date.now() }),
  resumes: () => ({ user_id: me, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), data: {} }),
}

class Query implements PromiseLike<any> {
  private filters: ((r: Row) => boolean)[] = []
  private orders: { col: string; asc: boolean; nullsFirst: boolean }[] = []
  private lim?: number
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private payload: any
  private countOnly = false
  private wantSingle = false
  constructor(private table: string) {}
  select(_cols?: string, opts?: { count?: string; head?: boolean }) {
    if (opts?.head) this.countOnly = true
    return this
  }
  insert(v: any) { this.op = 'insert'; this.payload = v; return this }
  update(v: any) { this.op = 'update'; this.payload = v; return this }
  delete() { this.op = 'delete'; return this }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this }
  is(c: string, v: any) { this.filters.push((r) => (r[c] ?? null) === v); return this }
  in(c: string, v: any[]) { this.filters.push((r) => v.includes(r[c])); return this }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this }
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { this.orders.push({ col, asc: o?.ascending ?? true, nullsFirst: o?.nullsFirst ?? false }); return this }
  limit(n: number) { this.lim = n; return this }
  single() { this.wantSingle = true; return this }

  private run() {
    const rows = db[this.table]
    const match = (r: Row) => visible(this.table, r) && this.filters.every((f) => f(r))
    let out: Row[] = []
    if (this.op === 'insert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload]
      for (const v of list) {
        const r = { id: id(), ...(defaults[this.table]?.() ?? {}), ...structuredClone(v) }
        rows.push(r)
        out.push(r)
        emit(this.table, 'INSERT', r)
        afterInsert(this.table, r)
      }
    } else if (this.op === 'update') {
      for (const r of rows.filter(match)) { const old = { ...r }; Object.assign(r, structuredClone(this.payload)); out.push(r); emit(this.table, 'UPDATE', r, old) }
    } else if (this.op === 'delete') {
      for (const r of rows.filter(match)) { rows.splice(rows.indexOf(r), 1); out.push(r); emit(this.table, 'DELETE', r) }
    } else {
      out = rows.filter(match)
      for (const o of [...this.orders].reverse()) {
        out = [...out].sort((a, b) => {
          const x = a[o.col] ?? null, y = b[o.col] ?? null
          if (x === y) return 0
          if (x === null) return o.nullsFirst ? -1 : 1
          if (y === null) return o.nullsFirst ? 1 : -1
          return (x < y ? -1 : 1) * (o.asc ? 1 : -1)
        })
      }
      if (this.lim) out = out.slice(0, this.lim)
    }
    if (this.countOnly) return { data: null, count: out.length, error: null }
    const data = structuredClone(out)
    return { data: this.wantSingle ? data[0] ?? null : data, error: this.wantSingle && !data[0] ? { message: 'Não encontrado' } : null }
  }
  then<A = any, B = never>(ok?: ((v: any) => A | PromiseLike<A>) | null, err?: ((e: any) => B | PromiseLike<B>) | null) {
    return new Promise((res) => setTimeout(() => res(this.run()), 60)).then(ok, err)
  }
}

class Channel {
  private mine: Listener[] = []
  on(_t: string, f: { event: string; table: string }, cb: (p: any) => void) {
    const l = { table: f.table, event: f.event, cb }
    this.mine.push(l)
    listeners.push(l)
    return this
  }
  subscribe() { return this }
  unsubscribeAll() { for (const l of this.mine) listeners.splice(listeners.indexOf(l), 1) }
}

export const mockSupabase = {
  from: (t: string) => new Query(t),
  channel: () => new Channel(),
  removeChannel: (c: Channel) => c.unsubscribeAll(),
  rpc: async (fn: string) => {
    if (fn === 'check_invite') return { data: [{ valid: true, nickname: 'Leticia' }], error: null }
    return { data: null, error: { message: 'Na prévia não dá para apagar a conta 🙂' } }
  },
  auth: {
    getSession: async () => ({ data: { session: session() } }),
    onAuthStateChange: (cb: (e: string, s: any) => void) => {
      authCbs.push(cb)
      return { data: { subscription: { unsubscribe: () => authCbs.splice(authCbs.indexOf(cb), 1) } } }
    },
    signInWithPassword: async () => ({ error: null }),
    signUp: async () => ({ data: { session: session() }, error: null }),
    signOut: async () => ({ error: { message: 'Prévia' } }),
    updateUser: async () => ({ error: null }),
  },
}

/** Troca quem está "logado" na prévia. */
export function demoSwitchUser() {
  me = me === LET ? GAB : LET
  for (const cb of authCbs) cb('SIGNED_IN', session())
  return me === LET ? 'Leticia' : 'Gabriel'
}
export const demoCurrent = () => (me === LET ? 'Leticia' : 'Gabriel')

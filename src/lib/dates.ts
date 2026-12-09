export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function isoDate(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function formatBR(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'agora'
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `há ${Math.floor(diff / 3600)} h`
  return new Date(iso).toLocaleDateString('pt-BR')
}

function easter(year: number) {
  // Algoritmo de Meeus/Jones/Butcher
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

function addDays(d: Date, n: number) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Feriados nacionais (e pontos facultativos mais comuns) do Brasil. */
export function brazilHolidays(year: number): Map<string, string> {
  const e = easter(year)
  const list: [Date, string][] = [
    [new Date(year, 0, 1), 'Confraternização Universal'],
    [addDays(e, -48), 'Carnaval'],
    [addDays(e, -47), 'Carnaval'],
    [addDays(e, -2), 'Sexta-feira Santa'],
    [e, 'Páscoa'],
    [new Date(year, 3, 21), 'Tiradentes'],
    [new Date(year, 4, 1), 'Dia do Trabalho'],
    [addDays(e, 60), 'Corpus Christi'],
    [new Date(year, 8, 7), 'Independência do Brasil'],
    [new Date(year, 9, 12), 'Nossa Senhora Aparecida'],
    [new Date(year, 10, 2), 'Finados'],
    [new Date(year, 10, 15), 'Proclamação da República'],
    [new Date(year, 10, 20), 'Dia da Consciência Negra'],
    [new Date(year, 11, 25), 'Natal'],
  ]
  return new Map(list.map(([d, n]) => [isoDate(d), n]))
}

import type { jsPDF as JsPDF } from 'jspdf'

let JsPDFCtor: typeof JsPDF

export type Template = 'linkedin' | 'brasil'

export interface Experience { role: string; company: string; start: string; end: string; description: string }
export interface Education { course: string; school: string; start: string; end: string }
export interface Language { language: string; level: string }
export interface ExtraCourse { name: string; institution: string; year: string }

export interface ResumeData {
  name: string
  headline: string
  objective: string
  email: string
  phone: string
  city: string
  linkedin: string
  birth: string
  summary: string
  experiences: Experience[]
  education: Education[]
  courses: ExtraCourse[]
  languages: Language[]
  skills: string
}

export const emptyResume = (): ResumeData => ({
  name: '', headline: '', objective: '', email: '', phone: '', city: '', linkedin: '', birth: '', summary: '',
  experiences: [], education: [], courses: [], languages: [], skills: '',
})

export const TEMPLATE_INFO: Record<Template, { label: string; hint: string }> = {
  linkedin: { label: 'Padrão LinkedIn', hint: 'Moderno, com título profissional, "Sobre" e competências.' },
  brasil: { label: 'Padrão empresas brasileiras', hint: 'Clássico: dados pessoais, objetivo, formação, experiência e cursos.' },
}

const period = (s: string, e: string) => [s, e || 'Atual'].filter(Boolean).join(' – ')

class Writer {
  doc = new JsPDFCtor({ unit: 'mm', format: 'a4' })
  y = 20
  readonly left = 18
  readonly width = 174
  constructor(private accent: [number, number, number]) {}

  ensure(h: number) {
    if (this.y + h > 280) {
      this.doc.addPage()
      this.y = 20
    }
  }
  text(t: string, opts: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number; align?: 'left' | 'center' } = {}) {
    if (!t.trim()) return
    const { size = 10.5, bold = false, color = [40, 40, 40], gap = 1.5, align = 'left' } = opts
    this.doc.setFont('helvetica', bold ? 'bold' : 'normal')
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
    const lines = this.doc.splitTextToSize(t, this.width) as string[]
    const lh = size * 0.42
    for (const line of lines) {
      this.ensure(lh)
      this.doc.text(line, align === 'center' ? 105 : this.left, this.y, { align })
      this.y += lh
    }
    this.y += gap
  }
  section(title: string) {
    this.ensure(14)
    this.y += 3
    this.text(title.toUpperCase(), { size: 11.5, bold: true, color: this.accent, gap: 0.5 })
    this.doc.setDrawColor(...this.accent)
    this.doc.setLineWidth(0.4)
    this.doc.line(this.left, this.y, this.left + this.width, this.y)
    this.y += 4
  }
}

function linkedinPdf(d: ResumeData) {
  const w = new Writer([10, 102, 194])
  w.doc.setFillColor(10, 102, 194)
  w.doc.rect(0, 0, 210, 38, 'F')
  w.doc.setTextColor(255, 255, 255)
  w.doc.setFont('helvetica', 'bold')
  w.doc.setFontSize(22)
  w.doc.text(d.name || 'Seu nome', w.left, 17)
  w.doc.setFont('helvetica', 'normal')
  w.doc.setFontSize(12)
  if (d.headline) w.doc.text(d.headline, w.left, 25)
  w.doc.setFontSize(9.5)
  w.doc.text([d.city, d.email, d.phone, d.linkedin].filter(Boolean).join('  •  '), w.left, 32)
  w.y = 48

  if (d.summary) { w.section('Sobre'); w.text(d.summary) }
  if (d.experiences.length) {
    w.section('Experiência')
    for (const e of d.experiences) {
      w.text(e.role, { bold: true, size: 11, gap: 0.3 })
      w.text(`${e.company}${e.company ? '  ·  ' : ''}${period(e.start, e.end)}`, { color: [100, 100, 100], gap: 0.8 })
      w.text(e.description, { gap: 3 })
    }
  }
  if (d.education.length) {
    w.section('Formação acadêmica')
    for (const e of d.education) {
      w.text(e.school, { bold: true, size: 11, gap: 0.3 })
      w.text(`${e.course}${e.course ? '  ·  ' : ''}${period(e.start, e.end)}`, { color: [100, 100, 100], gap: 3 })
    }
  }
  if (d.courses.length) {
    w.section('Licenças e certificados')
    for (const c of d.courses) w.text(`${c.name} — ${[c.institution, c.year].filter(Boolean).join(', ')}`, { gap: 1.5 })
  }
  if (d.skills) { w.section('Competências'); w.text(d.skills.split(',').map((s) => s.trim()).filter(Boolean).join('  •  ')) }
  if (d.languages.length) {
    w.section('Idiomas')
    for (const l of d.languages) w.text(`${l.language}${l.level ? ` — ${l.level}` : ''}`, { gap: 1 })
  }
  return w.doc
}

function brasilPdf(d: ResumeData) {
  const w = new Writer([50, 50, 50])
  w.text(d.name || 'Seu nome', { size: 20, bold: true, align: 'center', color: [20, 20, 20], gap: 2 })
  const contact = [d.birth && `Nascimento: ${d.birth}`, d.city, d.phone, d.email, d.linkedin].filter(Boolean).join('  |  ')
  w.text(contact, { size: 9.5, align: 'center', color: [80, 80, 80], gap: 4 })

  if (d.objective) { w.section('Objetivo'); w.text(d.objective) }
  if (d.summary) { w.section('Resumo profissional'); w.text(d.summary) }
  if (d.education.length) {
    w.section('Formação acadêmica')
    for (const e of d.education) w.text(`${e.course} — ${e.school} (${period(e.start, e.end)})`, { gap: 1.5 })
  }
  if (d.experiences.length) {
    w.section('Experiência profissional')
    for (const e of d.experiences) {
      w.text(`${e.company}  (${period(e.start, e.end)})`, { bold: true, gap: 0.3 })
      w.text(`Cargo: ${e.role}`, { gap: 0.5 })
      w.text(e.description, { gap: 3 })
    }
  }
  if (d.courses.length) {
    w.section('Cursos complementares')
    for (const c of d.courses) w.text(`• ${c.name}${c.institution ? ` — ${c.institution}` : ''}${c.year ? ` (${c.year})` : ''}`, { gap: 1 })
  }
  if (d.languages.length) {
    w.section('Idiomas')
    for (const l of d.languages) w.text(`• ${l.language}${l.level ? `: ${l.level}` : ''}`, { gap: 1 })
  }
  if (d.skills) {
    w.section('Habilidades')
    w.text(d.skills.split(',').map((s) => `• ${s.trim()}`).filter((s) => s.length > 2).join('\n'))
  }
  return w.doc
}

export async function buildPdf(template: Template, data: ResumeData): Promise<Blob> {
  // jsPDF é pesado: só carrega quando for gerar o PDF.
  if (!JsPDFCtor) JsPDFCtor = (await import('jspdf')).jsPDF
  const doc = template === 'linkedin' ? linkedinPdf(data) : brasilPdf(data)
  return doc.output('blob')
}

export function fileName(data: ResumeData, template: Template) {
  const base = (data.name || 'curriculo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()
  return `curriculo-${base}-${template}.pdf`
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/**
 * Compartilha o PDF pelo menu do celular (onde aparece o WhatsApp).
 * Se o navegador não suportar enviar arquivos, baixa o PDF e abre o WhatsApp.
 */
export async function shareWhatsApp(blob: Blob, name: string): Promise<'shared' | 'fallback'> {
  const file = new File([blob], name, { type: 'application/pdf' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Currículo' })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared'
    }
  }
  downloadBlob(blob, name)
  window.open('https://wa.me/?text=' + encodeURIComponent('Segue meu currículo em anexo.'), '_blank')
  return 'fallback'
}

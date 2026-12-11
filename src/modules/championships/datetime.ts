const ZONE = 'America/Sao_Paulo'
const OFFSET = '-03:00'

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: ZONE, day: '2-digit', month: '2-digit', year: 'numeric' })
const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function localInputToInstant(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(trimmed)
  if (!match) return null
  const instant = `${match[1]}T${match[2]}:00${OFFSET}`
  return instantToLocalInput(instant) === trimmed ? instant : null
}

export function instantToLocalInput(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function splitLocalInput(value: string | null | undefined): { date: string; time: string } {
  const [date = '', time = ''] = (value ?? '').split('T')
  return { date, time }
}

export function joinLocalInput(date: string, time: string): string {
  return date || time ? `${date}T${time}` : ''
}

export function localInputIssue(value: string | null | undefined, subject: string): string | null {
  const { date, time } = splitLocalInput(value)
  if (!date && !time) return null
  if (!date) return `Informe a data ${subject}.`
  if (!time) return `Informe o horário ${subject}.`
  return localInputToInstant(value) ? null : `Data ${subject} inválida.`
}

export function localDayStart(day: string | null | undefined): string | null {
  return localInputToInstant(`${day ?? ''}T00:00`)
}

export function localDayEnd(day: string | null | undefined): string | null {
  return localInputToInstant(`${day ?? ''}T23:59`) ? `${day}T23:59:59${OFFSET}` : null
}

export function formatChampionshipDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

export function formatChampionshipDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date).replace(',', ' às')
}

export function formatRegistrationOpening(value: string | null | undefined): string {
  return instantToLocalInput(value).endsWith('T00:00') ? formatChampionshipDate(value) : formatChampionshipDateTime(value)
}

export function formatRegistrationClosing(value: string | null | undefined): string {
  return instantToLocalInput(value).endsWith('T23:59') ? formatChampionshipDate(value) : formatChampionshipDateTime(value)
}

export function formatChampionshipPeriod(start: string | null | undefined, end: string | null | undefined): string {
  if (!start && !end) return 'A definir'
  const from = formatChampionshipDate(start)
  const to = formatChampionshipDate(end)
  if (!end || from === to) return from
  if (!start) return `Até ${to}`
  return `${from} a ${to}`
}

export function instantToLocalDate(value: string | null | undefined): string {
  return instantToLocalInput(value).slice(0, 10)
}

export function todayInSaoPaulo(now: Date = new Date()): string {
  return instantToLocalDate(now.toISOString())
}

export function shiftLocalDate(value: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

export function formatLocalDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '—'
}

export function localDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function fromLocalDate(value) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(12, 0, 0, 0)
  return date
}

export function isLocalDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && localDate(fromLocalDate(value)) === value
}

export function shiftDate(value, days) {
  const date = fromLocalDate(value)
  date.setDate(date.getDate() + days)
  return localDate(date)
}

export function weekday(value) {
  return fromLocalDate(value).getDay()
}

export function formatDate(value) {
  return fromLocalDate(value).toLocaleDateString('pt-BR')
}

export function numberInput(value, label, { optional = false, min = 0, decimals } = {}) {
  const input = typeof value === 'number' ? String(value) : value?.trim?.()
  if ((input == null || input === '') && optional) return null

  const normalized = input?.replace(',', '.')
  const number = Number(normalized)
  const places = normalized?.split('.')[1]?.length ?? 0
  if (!normalized || !/^\d+(\.\d+)?$/.test(normalized) || !Number.isFinite(number) || number < min || (decimals != null && places > decimals)) {
    throw new Error(`${label} inválido.`)
  }
  return number
}

export const formatNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format

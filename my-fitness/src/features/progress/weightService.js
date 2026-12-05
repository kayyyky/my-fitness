import { db } from '../../db/database.js'
import { isLocalDate } from '../../utils/date.js'
import { numberInput } from '../../utils/validation.js'

export function listWeightEntries(database = db) {
  return database.weightEntries.orderBy('date').toArray()
}

export function saveWeightEntry(input, database = db) {
  if (!isLocalDate(input.date)) return Promise.reject(new Error('Informe uma data válida.'))
  return database.transaction('rw', database.weightEntries, async () => {
    const weightKg = numberInput(input.weightKg, 'Peso', { min: 0.01, decimals: 2 })
    const previous = input.id ? await database.weightEntries.get(input.id) : null
    if (input.id && !previous) throw new Error('Registro de peso não encontrado.')
    const existing = await database.weightEntries.where('date').equals(input.date).first()
    if (existing && existing.id !== previous?.id && !input.replace) {
      throw Object.assign(new Error('Já existe um peso para esta data.'), { code: 'WEIGHT_DATE_EXISTS' })
    }
    const entry = {
      id: existing?.id ?? previous?.id ?? crypto.randomUUID(),
      date: input.date,
      weightKg,
      notes: input.notes?.trim() ?? '',
    }
    if (previous && previous.id !== entry.id) await database.weightEntries.delete(previous.id)
    await database.weightEntries.put(entry)
    return entry
  })
}

export function deleteWeightEntry(id, database = db) {
  return database.weightEntries.delete(id)
}

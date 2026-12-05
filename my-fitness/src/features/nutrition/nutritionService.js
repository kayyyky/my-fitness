import { db } from '../../db/database.js'
import { isLocalDate } from '../../utils/date.js'
import { numberInput } from '../../utils/validation.js'

export const meals = {
  breakfast: 'Café da manhã',
  lunch: 'Almoço',
  snack: 'Lanche',
  dinner: 'Jantar',
  other: 'Outros',
}

export const units = { g: 'g', ml: 'ml', unit: 'unidade' }

export function listFoodEntries(date, database = db) {
  return database.foodEntries.where('date').equals(date).sortBy('createdAt')
}

export function saveFoodEntry(input, database = db) {
  return database.transaction('rw', database.foodEntries, async () => {
    const previous = input.id ? await database.foodEntries.get(input.id) : null
    if (input.id && !previous) throw new Error('Alimento não encontrado.')
    if (!isLocalDate(input.date)) throw new Error('Data inválida.')
    if (!Object.hasOwn(meals, input.mealType)) throw new Error('Selecione uma refeição.')
    if (!Object.hasOwn(units, input.unit)) throw new Error('Selecione uma unidade.')
    const name = input.name?.trim()
    const quantity = numberInput(input.quantity, 'Quantidade')
    if (!name) throw new Error('Informe o nome do alimento.')
    if (quantity <= 0) throw new Error('A quantidade deve ser maior que zero.')

    const entry = {
      id: previous?.id ?? crypto.randomUUID(),
      date: input.date,
      mealType: input.mealType,
      name,
      quantity,
      unit: input.unit,
      calories: numberInput(input.calories, 'Valor de calorias'),
      proteinG: numberInput(input.proteinG, 'Valor de proteína', { optional: true }),
      carbsG: numberInput(input.carbsG, 'Valor de carboidratos', { optional: true }),
      fatG: numberInput(input.fatG, 'Valor de gorduras', { optional: true }),
      createdAt: previous?.createdAt ?? new Date().toISOString(),
    }
    await database.foodEntries.put(entry)
    return entry
  })
}

export function deleteFoodEntry(id, database = db) {
  return database.foodEntries.delete(id)
}

export async function copyFoodEntry(id, date, database = db) {
  const entry = await database.foodEntries.get(id)
  if (!entry) throw new Error('Alimento não encontrado.')
  return saveFoodEntry({ ...entry, id: undefined, date }, database)
}

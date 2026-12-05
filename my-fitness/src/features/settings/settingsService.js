import { db } from '../../db/database.js'
import { SETTINGS_ID } from '../../db/seed.js'
import { numberInput } from '../../utils/validation.js'

export const goalLabels = {
  calorieGoal: 'Calorias (kcal)',
  proteinGoal: 'Proteínas (g)',
  carbsGoal: 'Carboidratos (g)',
  fatGoal: 'Gorduras (g)',
  weightGoal: 'Peso (kg)',
}

export async function saveSettings(input, database = db) {
  const goals = Object.fromEntries(Object.entries(goalLabels).map(([key, label]) => {
    const goal = numberInput(input[key], label, { optional: true })
    if (goal === 0) throw new Error(`A meta de ${label.toLowerCase()} deve ser maior que zero.`)
    return [key, goal]
  }))
  const value = { id: SETTINGS_ID, ...goals, updatedAt: new Date().toISOString() }
  await database.settings.put(value)
  return value
}

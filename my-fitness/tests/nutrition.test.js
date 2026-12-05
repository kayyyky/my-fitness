import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/database.js'
import { copyFoodEntry, deleteFoodEntry, listFoodEntries, saveFoodEntry } from '../src/features/nutrition/nutritionService.js'
import { localDate, shiftDate } from '../src/utils/date.js'
import { sumNutrition } from '../src/utils/nutrition.js'

const lunch = { date: '2026-12-05', mealType: 'lunch', name: 'Arroz', quantity: '120,5', unit: 'g', calories: '150', proteinG: '', carbsG: '30', fatG: '0' }
let database

beforeEach(() => { database = createDatabase(`nutrition-${crypto.randomUUID()}`) })
afterEach(async () => { await database.delete() })

describe('diário alimentar', () => {
  it('preserva macro desconhecido, zero e decimal com vírgula', async () => {
    const entry = await saveFoodEntry(lunch, database)
    expect(entry).toMatchObject({ quantity: 120.5, proteinG: null, carbsG: 30, fatG: 0, calories: 150 })
    expect(await listFoodEntries(lunch.date, database)).toEqual([entry])
  })

  it.each([{ calories: '' }, { quantity: '-1' }, { proteinG: 'NaN' }, { date: '2026-02-30' }])('rejeita %o sem gravar', async (invalid) => {
    await expect(saveFoodEntry({ ...lunch, ...invalid }, database)).rejects.toThrow()
    expect(await database.foodEntries.count()).toBe(0)
  })

  it('edita, copia para outra data e exclui sem alterar a cópia', async () => {
    const original = await saveFoodEntry(lunch, database)
    const edited = await saveFoodEntry({ ...original, calories: 200 }, database)
    expect(edited.id).toBe(original.id)
    const copy = await copyFoodEntry(original.id, '2026-12-04', database)
    expect(copy.id).not.toBe(original.id)
    expect(copy.calories).toBe(200)
    await deleteFoodEntry(original.id, database)
    expect(await listFoodEntries(lunch.date, database)).toEqual([])
    expect(await listFoodEntries(copy.date, database)).toEqual([copy])
  })

  it('soma calorias e sinaliza totais parciais', () => {
    expect(sumNutrition([])).toMatchObject({ calories: 0, proteinG: 0 })
    expect(sumNutrition([{ calories: 150, proteinG: null }, { calories: 200, proteinG: 15 }])).toMatchObject({ calories: 350, proteinG: 15, incomplete: { proteinG: true } })
  })

  it('usa o dia local próximo da meia-noite e atravessa a virada do mês', () => {
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
  })
})

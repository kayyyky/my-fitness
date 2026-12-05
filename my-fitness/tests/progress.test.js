import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/database.js'
import { saveSettings } from '../src/features/settings/settingsService.js'
import { listWeightEntries, saveWeightEntry } from '../src/features/progress/weightService.js'

let database
beforeEach(() => { database = createDatabase(`progress-${crypto.randomUUID()}`) })
afterEach(async () => { await database.delete() })

describe('evolução e metas', () => {
  it('normaliza decimal com vírgula e mantém o histórico em ordem', async () => {
    await saveWeightEntry({ date: '2026-12-05', weightKg: '100,50' }, database)
    await saveWeightEntry({ date: '2026-12-03', weightKg: '99,3' }, database)
    expect((await listWeightEntries(database)).map(({ weightKg }) => weightKg)).toEqual([99.3, 100.5])
  })

  it('exige confirmação para substituir a entrada do dia', async () => {
    const first = await saveWeightEntry({ date: '2026-12-05', weightKg: '70' }, database)
    await expect(saveWeightEntry({ date: first.date, weightKg: '71' }, database)).rejects.toMatchObject({ code: 'WEIGHT_DATE_EXISTS' })
    await saveWeightEntry({ date: first.date, weightKg: '71', replace: true }, database)
    expect(await listWeightEntries(database)).toMatchObject([{ id: first.id, weightKg: 71 }])
  })

  it('salva metas opcionais e rejeita valores iguais a zero', async () => {
    await expect(saveSettings({ calorieGoal: '0' }, database)).rejects.toThrow()
    const settings = await saveSettings({ calorieGoal: '2300', proteinGoal: '', weightGoal: '72,5' }, database)
    expect(settings).toMatchObject({ calorieGoal: 2300, proteinGoal: null, weightGoal: 72.5 })
    expect(await database.settings.get('default')).toEqual(settings)
  })
})

import 'fake-indexeddb/auto'
import { liveQuery } from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/database.js'
import { readDashboard } from '../src/features/dashboard/dashboardService.js'

const date = '2026-12-05'
let database
beforeEach(() => { database = createDatabase(`dashboard-${crypto.randomUUID()}`) })
afterEach(async () => { await database.delete() })

describe('painel diário', () => {
  it('combina os registros da data e preserva o nome histórico do treino', async () => {
    await database.foodEntries.bulkAdd([{ id: 'a', date, calories: 200 }, { id: 'b', date: '2026-12-04', calories: 70 }])
    await database.routines.add({ id: 'r', name: 'Ficha nova', weekdays: [6], exercises: [{}], archived: false })
    await database.workoutSessions.add({ id: 's', date, status: 'completed', routineName: 'Ficha original', startedAt: '2026-12-05T20:00:00Z' })
    await database.weightEntries.add({ id: 'w', date, weightKg: 76 })
    expect(await readDashboard(date, database)).toMatchObject({ totals: { calories: 200 }, planned: [{ name: 'Ficha nova' }], completed: [{ routineName: 'Ficha original' }], weight: { weightKg: 76 } })
  })

  it('reatualiza os totais da data após a gravação', async () => {
    let subscription
    try {
      await new Promise((resolve, reject) => {
        subscription = liveQuery(() => readDashboard(date, database)).subscribe({
          async next({ totals }) {
            if (totals.calories === 0) {
              await database.foodEntries.add({ id: 'entry', date, calories: 230 }).catch(reject)
            } else {
              expect(totals.calories).toBe(230)
              resolve()
            }
          },
          error: reject,
        })
      })
    } finally {
      subscription?.unsubscribe()
    }
  })
})

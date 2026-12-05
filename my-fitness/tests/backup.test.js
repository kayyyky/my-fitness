import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/database.js'
import { createExercise, createRoutine, finishWorkoutSession, saveWorkoutSet, startWorkoutSession } from '../src/features/workouts/workoutService.js'
import { buildBackup, parseBackup, restoreBackup } from '../src/services/backupService.js'

const food = { id: 'rice', date: '2026-12-05', mealType: 'lunch', name: 'Arroz', quantity: 100, unit: 'g', calories: 130, proteinG: null, carbsG: 28, fatG: 0, createdAt: '2026-12-05T12:00:00.000Z' }
let database
beforeEach(() => { database = createDatabase(`backup-${crypto.randomUUID()}`) })
afterEach(async () => { await database.delete() })

describe('backup local', () => {
  it('exporta e restaura por substituição, sem mesclar', async () => {
    await database.foodEntries.add(food)
    const backup = parseBackup(JSON.stringify(await buildBackup(database)))
    await database.foodEntries.add({ ...food, id: 'later' })
    await restoreBackup(backup, database)
    expect(await database.foodEntries.toArray()).toEqual([food])
    expect(await database.settings.get('default')).toMatchObject({ calorieGoal: null })
  })

  it('rejeita versão, duplicidades e referências quebradas antes de tocar no banco', async () => {
    await database.foodEntries.add(food)
    const backup = await buildBackup(database)
    expect(() => parseBackup(JSON.stringify({ ...backup, schemaVersion: 2 }))).toThrow()
    expect(() => parseBackup(JSON.stringify({ ...backup, data: { ...backup.data, foodEntries: [food, food] } }))).toThrow()
    backup.data.routines.push({ id: 'r', name: 'Treino', weekdays: [1], exercises: [{ id: 'a', exerciseId: 'inexistente', targetSets: 3, targetReps: 10 }], archived: false })
    await expect(restoreBackup(backup, database)).rejects.toThrow()
    expect(await database.foodEntries.toArray()).toEqual([food])
  })

  it('desfaz a restauração inteira se uma gravação falhar', async () => {
    await database.foodEntries.add(food)
    const backup = await buildBackup(database)
    backup.data.foodEntries = [{ ...food, id: 'other' }]
    database.foodEntries.hook('creating', () => { throw new Error('Falha simulada de gravação') })
    await expect(restoreBackup(backup, database)).rejects.toThrow('Falha simulada')
    expect(await database.foodEntries.toArray()).toEqual([food])
  })

  it('restaura uma sessão real com snapshot e série concluída', async () => {
    const exercise = await createExercise({ name: 'Flexão' }, database)
    const routine = await createRoutine({ name: 'Treino', weekdays: [6], exercises: [{ exerciseId: exercise.id, targetSets: 3, targetReps: '10' }] }, database)
    const session = await startWorkoutSession(routine.id, database)
    const set = await saveWorkoutSet({ sessionId: session.id, sessionExerciseId: session.exercises[0].sessionExerciseId, exerciseId: exercise.id, setNumber: 1, weightKg: 0, reps: 10 }, database)
    await finishWorkoutSession(session.id, database)

    const backup = parseBackup(JSON.stringify(await buildBackup(database)))
    await restoreBackup(backup, database)
    expect(await database.workoutSessions.get(session.id)).toMatchObject({ status: 'completed' })
    expect(await database.workoutSets.get(set.id)).toEqual(set)
  })
})

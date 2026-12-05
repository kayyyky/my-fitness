import { db } from '../db/database.js'
import { initializeSettings, SETTINGS_ID } from '../db/seed.js'
import { meals, units } from '../features/nutrition/nutritionService.js'
import { goalLabels } from '../features/settings/settingsService.js'
import { isLocalDate } from '../utils/date.js'

export const APP_VERSION = '1.0.0'
export const MAX_BACKUP_SIZE = 10 * 1024 * 1024
const format = 'my-fitness-backup'
const schemaVersion = 1

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const string = (value) => typeof value === 'string'
const nonempty = (value) => string(value) && value.trim().length > 0
const nonnegative = (value) => Number.isFinite(value) && value >= 0
const positive = (value) => Number.isFinite(value) && value > 0
const positiveInt = (value) => Number.isSafeInteger(value) && value > 0
const optional = (check) => (value) => value == null || check(value)
const timestamp = (value) => string(value) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value) && Number.isFinite(Date.parse(value))

const validate = {
  exercises: (row) => nonempty(row.name) && string(row.muscleGroup) && string(row.equipment) && typeof row.archived === 'boolean',
  routines: (row) => nonempty(row.name) && typeof row.archived === 'boolean' && Array.isArray(row.exercises) && Array.isArray(row.weekdays)
    && row.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
  workoutSessions: (row) => nonempty(row.routineId) && nonempty(row.routineName) && isLocalDate(row.date) && timestamp(row.startedAt)
    && ['active', 'completed', 'cancelled'].includes(row.status) && Array.isArray(row.exercises)
    && (row.status === 'active' ? row.endedAt === null : timestamp(row.endedAt) && row.endedAt >= row.startedAt),
  workoutSets: (row) => nonempty(row.sessionId) && nonempty(row.sessionExerciseId) && nonempty(row.exerciseId) && positiveInt(row.setNumber)
    && nonnegative(row.weightKg) && typeof row.completed === 'boolean' && (row.completed ? positiveInt(row.reps) : optional(positiveInt)(row.reps)),
  foodEntries: (row) => isLocalDate(row.date) && Object.hasOwn(meals, row.mealType) && Object.hasOwn(units, row.unit)
    && nonempty(row.name) && positive(row.quantity) && nonnegative(row.calories) && timestamp(row.createdAt)
    && ['proteinG', 'carbsG', 'fatG'].every((key) => optional(nonnegative)(row[key])),
  weightEntries: (row) => isLocalDate(row.date) && positive(row.weightKg) && optional(string)(row.notes),
  settings: (row) => row.id === SETTINGS_ID && timestamp(row.updatedAt) && Object.keys(goalLabels).every((key) => row[key] === null || positive(row[key])),
}

const tableNames = Object.keys(validate)

function indexBy(rows, key, label) {
  const index = new Map()
  for (const row of rows) {
    const value = key(row)
    if (index.has(value)) throw new Error(`O backup contém registros repetidos em ${label}.`)
    index.set(value, row)
  }
  return index
}

function checkTargets(item) {
  return object(item) && nonempty(item.exerciseId) && positiveInt(item.targetSets)
    && (nonempty(item.targetReps) || positiveInt(item.targetReps))
    && optional(nonnegative)(item.referenceWeightKg) && optional(nonnegative)(item.restSeconds)
}

export function validateBackup(backup) {
  if (!object(backup) || backup.format !== format || backup.schemaVersion !== schemaVersion) {
    throw new Error('Formato ou versão de backup incompatível.')
  }
  if (!nonempty(backup.appVersion) || !timestamp(backup.exportedAt) || !object(backup.data)) {
    throw new Error('O backup está incompleto.')
  }
  const { data } = backup
  if (Object.keys(data).length !== tableNames.length) throw new Error('As tabelas do backup são incompatíveis.')
  const indexes = {}
  for (const name of tableNames) {
    if (!Array.isArray(data[name]) || !data[name].every((row) => object(row) && nonempty(row.id) && validate[name](row))) {
      throw new Error(`O backup contém registros inválidos em ${name}.`)
    }
    indexes[name] = indexBy(data[name], (row) => row.id, name)
  }
  indexBy(data.weightEntries, (row) => row.date, 'datas de peso')
  indexBy(data.workoutSets, (row) => JSON.stringify([row.sessionId, row.sessionExerciseId, row.setNumber]), 'séries')

  for (const routine of data.routines) {
    if (!routine.exercises.every((item) => checkTargets(item) && nonempty(item.id) && indexes.exercises.has(item.exerciseId))) {
      throw new Error('Uma ficha contém exercícios inválidos.')
    }
    indexBy(routine.exercises, (item) => item.id, 'exercícios da ficha')
  }

  const snapshots = new Map()
  for (const session of data.workoutSessions) {
    if (!indexes.routines.has(session.routineId) || !session.exercises.every((item) => checkTargets(item)
      && nonempty(item.sessionExerciseId) && nonempty(item.name) && indexes.exercises.has(item.exerciseId))) {
      throw new Error('Uma sessão contém referências inválidas.')
    }
    snapshots.set(session.id, indexBy(session.exercises, (item) => item.sessionExerciseId, 'exercícios da sessão'))
  }
  if (data.workoutSessions.filter((session) => session.status === 'active').length > 1) {
    throw new Error('O backup contém mais de uma sessão ativa.')
  }
  if (data.workoutSets.some((set) => snapshots.get(set.sessionId)?.get(set.sessionExerciseId)?.exerciseId !== set.exerciseId)) {
    throw new Error('Uma série não pertence ao exercício indicado na sessão.')
  }
  return backup
}

export function parseBackup(text) {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_SIZE) throw new Error('O backup ultrapassa 10 MB.')
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error('O arquivo não contém JSON válido.')
  }
  return validateBackup(backup)
}

export function buildBackup(database = db) {
  const tables = tableNames.map((name) => database.table(name))
  return database.transaction('r', tables, async () => {
    const entries = await Promise.all(tables.map(async (table) => [table.name, await table.toArray()]))
    return { format, schemaVersion, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), data: Object.fromEntries(entries) }
  })
}

export async function restoreBackup(backup, database = db) {
  const { data } = validateBackup(backup)
  const tables = tableNames.map((name) => database.table(name))
  await database.transaction('rw', tables, async () => {
    for (const table of tables) {
      await table.clear()
      await table.bulkAdd(data[table.name])
    }
    await initializeSettings(database)
  })
}

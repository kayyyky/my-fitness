import Dexie from 'dexie';

const DEFAULT_DB_NAME = 'myFitness';

export function createDatabase(name = DEFAULT_DB_NAME) {
  const database = new Dexie(name);

  database.version(1).stores({
    exercises: 'id, name, muscleGroup',
    routines: 'id, name',
    workoutSessions: 'id, date, status, routineId, startedAt',
    workoutSets: 'id, sessionId, exerciseId, [sessionId+sessionExerciseId+setNumber]',
    foodEntries: 'id, date, mealType, [date+mealType]',
    weightEntries: 'id, &date',
    settings: 'id',
  });

  return database;
}

export const db = createDatabase();

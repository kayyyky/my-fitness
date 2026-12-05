import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/db/database.js';
import {
  calculateRemainingSeconds,
  cancelWorkoutSession,
  createExercise,
  createRoutine,
  deleteExercise,
  deleteRoutine,
  deleteWorkoutSession,
  deleteWorkoutSet,
  finishWorkoutSession,
  getActiveSession,
  getLocalDate,
  getSessionWithSets,
  listSessionHistory,
  saveWorkoutSet,
  setExerciseArchived,
  setRoutineArchived,
  startWorkoutSession,
  updateExercise,
  updateRoutine,
} from '../src/features/workouts/workoutService.js';

const createdDbs = [];

function createIsolatedDb(label) {
  const name = `myFitness-workouts-${label}-${crypto.randomUUID()}`;
  const instance = createDatabase(name);
  createdDbs.push({ name, instance });
  return { name, instance };
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const { name, instance } = createdDbs.pop();
    instance.close();
    await Dexie.delete(name);
  }
});

describe('getLocalDate & rest timer math', () => {
  it('formats local date as YYYY-MM-DD without UTC drift', () => {
    const date = new Date(2026, 11, 5, 23, 45, 0);
    expect(getLocalDate(date)).toBe('2026-12-05');
  });

  it('calculates remaining rest seconds from clock end time', () => {
    const endTimeMs = 100_000;
    expect(calculateRemainingSeconds(endTimeMs, 10_000)).toBe(90);
    expect(calculateRemainingSeconds(endTimeMs, 99_200)).toBe(1);
    expect(calculateRemainingSeconds(endTimeMs, 100_000)).toBe(0);
    expect(calculateRemainingSeconds(endTimeMs, 120_000)).toBe(0);
  });
});

describe('F2-01: exercises CRUD and archiving', () => {
  it('creates, updates, archives and restores exercises', async () => {
    const { instance } = createIsolatedDb('exercises');

    const created = await createExercise(
      { name: '  Supino reto  ', muscleGroup: 'Peito', equipment: 'Barra' },
      instance,
    );
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('Supino reto');
    expect(created.archived).toBe(false);

    const updated = await updateExercise(
      created.id,
      { name: 'Supino reto com barra', equipment: 'Barra olímpica' },
      instance,
    );
    expect(updated.name).toBe('Supino reto com barra');
    expect(updated.equipment).toBe('Barra olímpica');

    const archived = await setExerciseArchived(created.id, true, instance);
    expect(archived.archived).toBe(true);

    const restored = await setExerciseArchived(created.id, false, instance);
    expect(restored.archived).toBe(false);
  });

  it('rejects empty exercise name', async () => {
    const { instance } = createIsolatedDb('exercise-invalid');
    await expect(createExercise({ name: '   ' }, instance)).rejects.toThrow();
  });

  it('allows deleting unused exercise but blocks deleting referenced exercise', async () => {
    const { instance } = createIsolatedDb('exercise-refs');
    const unused = await createExercise({ name: 'Rosca direta', muscleGroup: 'Bíceps' }, instance);
    await deleteExercise(unused.id, instance);
    expect(await instance.exercises.get(unused.id)).toBeUndefined();

    const used = await createExercise({ name: 'Agachamento', muscleGroup: 'Pernas' }, instance);
    await createRoutine(
      {
        name: 'Legs',
        weekdays: [3],
        exercises: [{ exerciseId: used.id, targetSets: 4, targetReps: '8', referenceWeightKg: 60 }],
      },
      instance,
    );

    await expect(deleteExercise(used.id, instance)).rejects.toThrow(/arquiv/i);
    expect(await instance.exercises.get(used.id)).toBeDefined();
  });
});

describe('F2-02: routines CRUD and archiving', () => {
  it('creates, updates and archives routines with weekdays and exercise targets', async () => {
    const { instance } = createIsolatedDb('routines');
    const bench = await createExercise({ name: 'Supino reto', muscleGroup: 'Peito' }, instance);

    const routine = await createRoutine(
      {
        name: 'Push',
        weekdays: [4, 1, 1],
        exercises: [
          {
            exerciseId: bench.id,
            targetSets: 4,
            targetReps: '8-10',
            referenceWeightKg: 20.5,
            restSeconds: 90,
          },
        ],
      },
      instance,
    );

    expect(routine.weekdays).toEqual([1, 4]);
    expect(routine.archived).toBe(false);
    expect(routine.exercises).toHaveLength(1);
    expect(routine.exercises[0].referenceWeightKg).toBe(20.5);

    const updated = await updateRoutine(
      routine.id,
      {
        name: 'Push A',
        weekdays: [1],
        exercises: [
          {
            ...routine.exercises[0],
            targetSets: 3,
            referenceWeightKg: 0,
          },
        ],
      },
      instance,
    );

    expect(updated.name).toBe('Push A');
    expect(updated.exercises[0].targetSets).toBe(3);
    expect(updated.exercises[0].referenceWeightKg).toBe(0);

    const archived = await setRoutineArchived(routine.id, true, instance);
    expect(archived.archived).toBe(true);
  });
});

describe('F2-03, F2-04, F2-05, F2-06: sessions, concurrency, snapshots, sets and recovery', () => {
  it('keeps only one active session when started simultaneously', async () => {
    const { instance } = createIsolatedDb('concurrent-start');
    const ex = await createExercise({ name: 'Flexão', muscleGroup: 'Peito' }, instance);
    const routine = await createRoutine(
      {
        name: 'Push',
        weekdays: [1],
        exercises: [{ exerciseId: ex.id, targetSets: 3, targetReps: '12', referenceWeightKg: 0 }],
      },
      instance,
    );

    const attempts = await Promise.allSettled([
      startWorkoutSession(routine.id, instance),
      startWorkoutSession(routine.id, instance),
      startWorkoutSession(routine.id, instance),
    ]);

    const fulfilled = attempts.filter((r) => r.status === 'fulfilled');
    const rejected = attempts.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);

    const activeSessions = await instance.workoutSessions.where('status').equals('active').toArray();
    expect(activeSessions).toHaveLength(1);
    expect(activeSessions[0].id).toBe(fulfilled[0].value.id);
  });

  it('rejects starting a session from an archived routine or a routine without exercises', async () => {
    const { instance } = createIsolatedDb('start-guards');
    const ex = await createExercise({ name: 'Flexão', muscleGroup: 'Peito' }, instance);

    const emptyRoutine = await createRoutine(
      { name: 'Vazia', weekdays: [1], exercises: [] },
      instance,
    );
    await expect(startWorkoutSession(emptyRoutine.id, instance)).rejects.toThrow(/exercício/i);

    const archivedRoutine = await createRoutine(
      {
        name: 'Arquivada',
        weekdays: [2],
        exercises: [{ exerciseId: ex.id, targetSets: 3, targetReps: '10', referenceWeightKg: 0 }],
      },
      instance,
    );
    await setRoutineArchived(archivedRoutine.id, true, instance);
    await expect(startWorkoutSession(archivedRoutine.id, instance)).rejects.toThrow(/arquivad/i);

    expect(await instance.workoutSessions.count()).toBe(0);
  });

  it('rejects invalid saveWorkoutSet mutations without altering the database', async () => {
    const { instance } = createIsolatedDb('set-guards');
    const ex1 = await createExercise({ name: 'Supino reto', muscleGroup: 'Peito' }, instance);
    const ex2 = await createExercise({ name: 'Crucifixo', muscleGroup: 'Peito' }, instance);

    const routine = await createRoutine(
      {
        name: 'Push',
        weekdays: [1],
        exercises: [
          { exerciseId: ex1.id, targetSets: 3, targetReps: '10', referenceWeightKg: 20 },
          { exerciseId: ex2.id, targetSets: 3, targetReps: '12', referenceWeightKg: 10 },
        ],
      },
      instance,
    );

    const session1 = await startWorkoutSession(routine.id, instance);
    const [snapEx1, snapEx2] = session1.exercises;

    const validSet = await saveWorkoutSet(
      {
        sessionId: session1.id,
        sessionExerciseId: snapEx1.sessionExerciseId,
        exerciseId: ex1.id,
        setNumber: 1,
        weightKg: 20,
        reps: 10,
        completed: true,
      },
      instance,
    );

    await finishWorkoutSession(session1.id, instance);
    const session2 = await startWorkoutSession(routine.id, instance);

    const snapshotBefore = await instance.workoutSets.toArray();

    // 1. sessionExerciseId not in session snapshot
    await expect(
      saveWorkoutSet(
        {
          sessionId: session1.id,
          sessionExerciseId: 'inexistente',
          exerciseId: ex1.id,
          setNumber: 2,
          weightKg: 20,
          reps: 10,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // 2. exerciseId does not match snapshot item
    await expect(
      saveWorkoutSet(
        {
          sessionId: session1.id,
          sessionExerciseId: snapEx1.sessionExerciseId,
          exerciseId: ex2.id,
          setNumber: 2,
          weightKg: 20,
          reps: 10,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // 3. Existing id cannot migrate sessionId
    await expect(
      saveWorkoutSet(
        {
          id: validSet.id,
          sessionId: session2.id,
          sessionExerciseId: session2.exercises[0].sessionExerciseId,
          exerciseId: ex1.id,
          setNumber: 1,
          weightKg: 22,
          reps: 10,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // 4. Existing id cannot migrate sessionExerciseId
    await expect(
      saveWorkoutSet(
        {
          id: validSet.id,
          sessionId: session1.id,
          sessionExerciseId: snapEx2.sessionExerciseId,
          exerciseId: ex2.id,
          setNumber: 1,
          weightKg: 12,
          reps: 12,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // 5. Existing id cannot migrate setNumber
    await expect(
      saveWorkoutSet(
        {
          id: validSet.id,
          sessionId: session1.id,
          sessionExerciseId: snapEx1.sessionExerciseId,
          exerciseId: ex1.id,
          setNumber: 2,
          weightKg: 20,
          reps: 10,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // 6. Different id on occupied slot must not duplicate or overwrite
    await expect(
      saveWorkoutSet(
        {
          id: 'outro-id-duplicado',
          sessionId: session1.id,
          sessionExerciseId: snapEx1.sessionExerciseId,
          exerciseId: ex1.id,
          setNumber: 1,
          weightKg: 99,
          reps: 1,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    const snapshotAfter = await instance.workoutSets.toArray();
    expect(snapshotAfter).toEqual(snapshotBefore);
  });

  it('preserves routine and exercise snapshot in history even after editing or archiving them', async () => {
    const { instance } = createIsolatedDb('snapshot');
    const ex = await createExercise(
      { name: 'Supino inclinado', muscleGroup: 'Peito', equipment: 'Halteres' },
      instance,
    );
    const routine = await createRoutine(
      {
        name: 'Push Original',
        weekdays: [1],
        exercises: [{ exerciseId: ex.id, targetSets: 4, targetReps: '10', referenceWeightKg: 16 }],
      },
      instance,
    );

    const session = await startWorkoutSession(routine.id, instance, new Date(2026, 11, 5, 18, 0));
    expect(session.date).toBe('2026-12-05');
    expect(session.endedAt).toBeNull();
    expect(session.routineName).toBe('Push Original');
    expect(session.exercises[0].name).toBe('Supino inclinado');

    await saveWorkoutSet(
      {
        sessionId: session.id,
        sessionExerciseId: session.exercises[0].sessionExerciseId,
        exerciseId: ex.id,
        setNumber: 1,
        weightKg: 16,
        reps: 10,
        completed: true,
      },
      instance,
    );

    await updateExercise(ex.id, { name: 'Supino alterado' }, instance);
    await setExerciseArchived(ex.id, true, instance);
    await updateRoutine(
      routine.id,
      { name: 'Push Alterada', weekdays: [2], exercises: [] },
      instance,
    );
    await setRoutineArchived(routine.id, true, instance);

    await finishWorkoutSession(session.id, instance);

    const history = await listSessionHistory(instance);
    expect(history).toHaveLength(1);
    expect(history[0].routineName).toBe('Push Original');
    expect(history[0].status).toBe('completed');
    expect(history[0].endedAt).toBeTruthy();
    expect(history[0].exercises[0].name).toBe('Supino inclinado');

    const details = await getSessionWithSets(session.id, instance);
    expect(details.sets).toHaveLength(1);
    expect(details.sets[0]).toMatchObject({ exerciseId: ex.id, weightKg: 16, reps: 10 });

    // Routine with session history cannot be hard-deleted
    await expect(deleteRoutine(routine.id, instance)).rejects.toThrow(/arquiv/i);
  });

  it('persists individual sets including bodyweight 0kg, edits sets, validates inputs and recovers active session after reopen', async () => {
    const { name, instance } = createIsolatedDb('sets-recovery');
    const ex = await createExercise({ name: 'Barra fixa', muscleGroup: 'Costas' }, instance);
    const routine = await createRoutine(
      {
        name: 'Pull',
        weekdays: [2],
        exercises: [{ exerciseId: ex.id, targetSets: 3, targetReps: '8', referenceWeightKg: 0 }],
      },
      instance,
    );

    const session = await startWorkoutSession(routine.id, instance);
    const sessionEx = session.exercises[0];

    // Bodyweight (0 kg) must be allowed
    const set1 = await saveWorkoutSet(
      {
        sessionId: session.id,
        sessionExerciseId: sessionEx.sessionExerciseId,
        exerciseId: ex.id,
        setNumber: 1,
        weightKg: 0,
        reps: 10,
        completed: true,
      },
      instance,
    );
    expect(set1.weightKg).toBe(0);
    expect(set1.reps).toBe(10);

    // Edit existing set
    const editedSet1 = await saveWorkoutSet(
      {
        ...set1,
        weightKg: 2.5,
        reps: 9,
      },
      instance,
    );
    expect(editedSet1.id).toBe(set1.id);
    expect(editedSet1.weightKg).toBe(2.5);

    // Invalid weight / reps must fail
    await expect(
      saveWorkoutSet(
        {
          sessionId: session.id,
          sessionExerciseId: sessionEx.sessionExerciseId,
          exerciseId: ex.id,
          setNumber: 2,
          weightKg: -5,
          reps: 8,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    await expect(
      saveWorkoutSet(
        {
          sessionId: session.id,
          sessionExerciseId: sessionEx.sessionExerciseId,
          exerciseId: ex.id,
          setNumber: 2,
          weightKg: 10.123,
          reps: 8,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    await expect(
      saveWorkoutSet(
        {
          sessionId: session.id,
          sessionExerciseId: sessionEx.sessionExerciseId,
          exerciseId: ex.id,
          setNumber: 2,
          weightKg: 10,
          reps: 0,
          completed: true,
        },
        instance,
      ),
    ).rejects.toThrow();

    // Close and reopen DB to verify recovery
    instance.close();
    const reopened = createDatabase(name);
    createdDbs.push({ name, instance: reopened });

    const recovered = await getActiveSession(reopened);
    expect(recovered?.id).toBe(session.id);

    const details = await getSessionWithSets(session.id, reopened);
    expect(details.sets).toHaveLength(1);
    expect(details.sets[0].weightKg).toBe(2.5);
    expect(details.sets[0].reps).toBe(9);

    await deleteWorkoutSet(set1.id, reopened);
    const afterDelete = await getSessionWithSets(session.id, reopened);
    expect(afterDelete.sets).toHaveLength(0);

    // Cancel session
    const cancelled = await cancelWorkoutSession(session.id, reopened);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.endedAt).toBeTruthy();
    expect(await getActiveSession(reopened)).toBeNull();
  });
});

describe('F2-08: transactional session deletion', () => {
  it('deletes session and all its sets atomically in a single transaction', async () => {
    const { instance } = createIsolatedDb('tx-delete');
    const ex = await createExercise({ name: 'Remada curvada', muscleGroup: 'Costas' }, instance);
    const routine = await createRoutine(
      {
        name: 'Pull',
        weekdays: [2],
        exercises: [{ exerciseId: ex.id, targetSets: 2, targetReps: '10', referenceWeightKg: 40 }],
      },
      instance,
    );

    const session = await startWorkoutSession(routine.id, instance);
    const sessionEx = session.exercises[0];

    await saveWorkoutSet(
      {
        sessionId: session.id,
        sessionExerciseId: sessionEx.sessionExerciseId,
        exerciseId: ex.id,
        setNumber: 1,
        weightKg: 40,
        reps: 10,
        completed: true,
      },
      instance,
    );
    await saveWorkoutSet(
      {
        sessionId: session.id,
        sessionExerciseId: sessionEx.sessionExerciseId,
        exerciseId: ex.id,
        setNumber: 2,
        weightKg: 42.5,
        reps: 8,
        completed: true,
      },
      instance,
    );

    await finishWorkoutSession(session.id, instance);
    await deleteWorkoutSession(session.id, instance);

    expect(await instance.workoutSessions.get(session.id)).toBeUndefined();
    const remainingSets = await instance.workoutSets.where('sessionId').equals(session.id).toArray();
    expect(remainingSets).toHaveLength(0);
  });
});

import { db } from '../../db/database.js';
import { localDate } from '../../utils/date.js';

export const WEEKDAY_OPTIONS = [
  { value: 0, short: 'D', label: 'Dom' },
  { value: 1, short: 'S', label: 'Seg' },
  { value: 2, short: 'T', label: 'Ter' },
  { value: 3, short: 'Q', label: 'Qua' },
  { value: 4, short: 'Q', label: 'Qui' },
  { value: 5, short: 'S', label: 'Sex' },
  { value: 6, short: 'S', label: 'Sáb' },
];

export const getLocalDate = localDate;

export function formatLocalDatePtBr(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '--';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatTimePtBr(isoString) {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function formatWeekdays(weekdays = []) {
  if (!Array.isArray(weekdays) || weekdays.length === 0) return 'Sem dias fixos';
  return [...new Set(weekdays)]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_OPTIONS[d].label)
    .join(', ');
}

export function calculateRemainingSeconds(endTimeMs, nowMs = Date.now()) {
  if (!Number.isFinite(endTimeMs)) return 0;
  return Math.max(0, Math.ceil((endTimeMs - nowMs) / 1000));
}

function hasAtMostTwoDecimals(value) {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

export function parseDecimalInput(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const normalized = String(raw).trim().replace(',', '.');
  if (normalized === '') return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : Number.NaN;
}

function normalizeWeight(weightKg, { allowNull = false } = {}) {
  if (weightKg === null || weightKg === undefined || weightKg === '') {
    if (allowNull) return null;
    throw new Error('Informe a carga em kg (use 0 para peso corporal).');
  }
  const num = typeof weightKg === 'number' ? weightKg : parseDecimalInput(weightKg);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('A carga deve ser um número maior ou igual a zero.');
  }
  if (!hasAtMostTwoDecimals(num)) {
    throw new Error('A carga deve ter no máximo duas casas decimais.');
  }
  return Math.round(num * 100) / 100;
}

function normalizePositiveInt(value, fieldLabel, { allowNull = false, allowZero = false } = {}) {
  if (value === null || value === undefined || value === '') {
    if (allowNull) return null;
    throw new Error(`Informe ${fieldLabel}.`);
  }
  const num = Number(value);
  const min = allowZero ? 0 : 1;
  if (!Number.isInteger(num) || num < min) {
    throw new Error(
      allowZero
        ? `${fieldLabel} deve ser um número inteiro maior ou igual a zero.`
        : `${fieldLabel} deve ser um número inteiro positivo.`,
    );
  }
  return num;
}

function normalizeWeekdays(weekdays = []) {
  if (!Array.isArray(weekdays)) return [];
  return [...new Set(weekdays.map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
}

function normalizeRoutineExercises(exercises = []) {
  if (!Array.isArray(exercises)) {
    throw new Error('Lista de exercícios inválida.');
  }
  return exercises.map((item) => {
    if (!item?.exerciseId) {
      throw new Error('Cada item da ficha precisa referenciar um exercício.');
    }
    const targetSets = normalizePositiveInt(item.targetSets ?? 3, 'o número de séries');
    const targetReps = String(item.targetReps ?? '').trim();
    if (!targetReps) {
      throw new Error('Informe a meta de repetições.');
    }
    const referenceWeightKg = normalizeWeight(item.referenceWeightKg, { allowNull: true });
    const restSeconds = normalizePositiveInt(item.restSeconds, 'o tempo de descanso', {
      allowNull: true,
      allowZero: true,
    });

    return {
      id: item.id || crypto.randomUUID(),
      exerciseId: item.exerciseId,
      targetSets,
      targetReps,
      referenceWeightKg,
      restSeconds,
    };
  });
}

// --- F2-01: Exercises ---

export async function createExercise(
  { name, muscleGroup = '', equipment = '' },
  database = db,
) {
  const trimmedName = String(name ?? '').trim();
  if (!trimmedName) {
    throw new Error('Informe o nome do exercício.');
  }

  const exercise = {
    id: crypto.randomUUID(),
    name: trimmedName,
    muscleGroup: String(muscleGroup ?? '').trim(),
    equipment: String(equipment ?? '').trim(),
    archived: false,
  };

  await database.exercises.add(exercise);
  return exercise;
}

export async function updateExercise(id, patch, database = db) {
  return database.transaction('rw', database.exercises, async () => {
    const existing = await database.exercises.get(id);
    if (!existing) {
      throw new Error('Exercício não encontrado.');
    }

    const nextName =
      patch.name !== undefined ? String(patch.name).trim() : existing.name;
    if (!nextName) {
      throw new Error('Informe o nome do exercício.');
    }

    const updated = {
      ...existing,
      name: nextName,
      muscleGroup:
        patch.muscleGroup !== undefined
          ? String(patch.muscleGroup).trim()
          : existing.muscleGroup,
      equipment:
        patch.equipment !== undefined
          ? String(patch.equipment).trim()
          : existing.equipment,
    };

    await database.exercises.put(updated);
    return updated;
  });
}

export async function setExerciseArchived(id, archived, database = db) {
  return database.transaction('rw', database.exercises, async () => {
    const existing = await database.exercises.get(id);
    if (!existing) {
      throw new Error('Exercício não encontrado.');
    }
    const updated = { ...existing, archived: Boolean(archived) };
    await database.exercises.put(updated);
    return updated;
  });
}

export async function deleteExercise(id, database = db) {
  return database.transaction(
    'rw',
    [database.exercises, database.routines, database.workoutSessions, database.workoutSets],
    async () => {
      const existing = await database.exercises.get(id);
      if (!existing) return;

      const setCount = await database.workoutSets.where('exerciseId').equals(id).count();
      if (setCount > 0) {
        throw new Error(
          'Este exercício possui histórico de séries. Arquive o exercício para preservar o histórico.',
        );
      }

      const routines = await database.routines.toArray();
      const usedInRoutine = routines.some((r) =>
        (r.exercises || []).some((item) => item.exerciseId === id),
      );
      if (usedInRoutine) {
        throw new Error(
          'Este exercício está vinculado a uma ficha. Arquive o exercício ou remova-o da ficha antes.',
        );
      }

      const sessions = await database.workoutSessions.toArray();
      const usedInSession = sessions.some((s) =>
        (s.exercises || []).some((item) => item.exerciseId === id),
      );
      if (usedInSession) {
        throw new Error(
          'Este exercício faz parte de uma sessão registrada. Arquive o exercício para preservar o histórico.',
        );
      }

      await database.exercises.delete(id);
    },
  );
}

// --- F2-02: Routines ---

export async function createRoutine(
  { name, weekdays = [], exercises = [] },
  database = db,
) {
  const trimmedName = String(name ?? '').trim();
  if (!trimmedName) {
    throw new Error('Informe o nome da ficha.');
  }

  const routine = {
    id: crypto.randomUUID(),
    name: trimmedName,
    weekdays: normalizeWeekdays(weekdays),
    archived: false,
    exercises: normalizeRoutineExercises(exercises),
  };

  await database.routines.add(routine);
  return routine;
}

export async function updateRoutine(id, patch, database = db) {
  return database.transaction('rw', database.routines, async () => {
    const existing = await database.routines.get(id);
    if (!existing) {
      throw new Error('Ficha não encontrada.');
    }

    const nextName =
      patch.name !== undefined ? String(patch.name).trim() : existing.name;
    if (!nextName) {
      throw new Error('Informe o nome da ficha.');
    }

    const updated = {
      ...existing,
      name: nextName,
      weekdays:
        patch.weekdays !== undefined
          ? normalizeWeekdays(patch.weekdays)
          : existing.weekdays,
      exercises:
        patch.exercises !== undefined
          ? normalizeRoutineExercises(patch.exercises)
          : existing.exercises,
    };

    await database.routines.put(updated);
    return updated;
  });
}

export async function setRoutineArchived(id, archived, database = db) {
  return database.transaction('rw', database.routines, async () => {
    const existing = await database.routines.get(id);
    if (!existing) {
      throw new Error('Ficha não encontrada.');
    }
    const updated = { ...existing, archived: Boolean(archived) };
    await database.routines.put(updated);
    return updated;
  });
}

export async function deleteRoutine(id, database = db) {
  return database.transaction(
    'rw',
    [database.routines, database.workoutSessions],
    async () => {
      const existing = await database.routines.get(id);
      if (!existing) return;

      const sessionCount = await database.workoutSessions
        .where('routineId')
        .equals(id)
        .count();
      if (sessionCount > 0) {
        throw new Error(
          'Esta ficha possui sessões no histórico. Arquive a ficha para preservar as referências históricas.',
        );
      }

      await database.routines.delete(id);
    },
  );
}

// --- F2-03, F2-05, F2-06, F2-07, F2-08: Sessions ---

export async function startWorkoutSession(
  routineId,
  database = db,
  now = new Date(),
) {
  return database.transaction(
    'rw',
    [database.routines, database.exercises, database.workoutSessions],
    async () => {
      const activeSessions = await database.workoutSessions
        .where('status')
        .equals('active')
        .toArray();

      if (activeSessions.length > 0) {
        const error = new Error(
          'Já existe uma sessão de treino em andamento. Retome ou finalize-a antes de iniciar outra.',
        );
        error.code = 'ACTIVE_SESSION_EXISTS';
        error.existingSession = activeSessions[0];
        throw error;
      }

      const routine = await database.routines.get(routineId);
      if (!routine) {
        throw new Error('Ficha não encontrada.');
      }
      if (routine.archived) {
        throw new Error('Não é possível iniciar uma sessão com uma ficha arquivada.');
      }
      if (!Array.isArray(routine.exercises) || routine.exercises.length === 0) {
        throw new Error('Adicione pelo menos um exercício à ficha antes de iniciar o treino.');
      }

      const exerciseIds = [...new Set((routine.exercises || []).map((e) => e.exerciseId))];
      const exerciseRecords = await database.exercises.bulkGet(exerciseIds);
      const exerciseMap = new Map();
      for (const rec of exerciseRecords) {
        if (rec) exerciseMap.set(rec.id, rec);
      }

      const snapshotExercises = (routine.exercises || []).map((item, index) => {
        const catalogEx = exerciseMap.get(item.exerciseId);
        return {
          sessionExerciseId: crypto.randomUUID(),
          exerciseId: item.exerciseId,
          name: catalogEx?.name || 'Exercício sem nome',
          muscleGroup: catalogEx?.muscleGroup || '',
          equipment: catalogEx?.equipment || '',
          targetSets: item.targetSets,
          targetReps: item.targetReps,
          referenceWeightKg: item.referenceWeightKg ?? null,
          restSeconds: item.restSeconds ?? null,
          order: index + 1,
        };
      });

      const session = {
        id: crypto.randomUUID(),
        routineId: routine.id,
        routineName: routine.name,
        date: getLocalDate(now),
        startedAt: now.toISOString(),
        endedAt: null,
        status: 'active',
        exercises: snapshotExercises,
      };

      await database.workoutSessions.add(session);
      return session;
    },
  );
}

export async function getActiveSession(database = db) {
  const active = await database.workoutSessions
    .where('status')
    .equals('active')
    .first();
  return active ?? null;
}

export async function finishWorkoutSession(
  sessionId,
  database = db,
  now = new Date(),
) {
  return database.transaction('rw', database.workoutSessions, async () => {
    const session = await database.workoutSessions.get(sessionId);
    if (!session) {
      throw new Error('Sessão não encontrada.');
    }
    if (session.status !== 'active') {
      throw new Error('Apenas sessões em andamento podem ser finalizadas.');
    }

    const updated = {
      ...session,
      status: 'completed',
      endedAt: now.toISOString(),
    };
    await database.workoutSessions.put(updated);
    return updated;
  });
}

export async function cancelWorkoutSession(
  sessionId,
  database = db,
  now = new Date(),
) {
  return database.transaction('rw', database.workoutSessions, async () => {
    const session = await database.workoutSessions.get(sessionId);
    if (!session) {
      throw new Error('Sessão não encontrada.');
    }
    if (session.status !== 'active') {
      throw new Error('Apenas sessões em andamento podem ser canceladas.');
    }

    const updated = {
      ...session,
      status: 'cancelled',
      endedAt: now.toISOString(),
    };
    await database.workoutSessions.put(updated);
    return updated;
  });
}

export async function deleteWorkoutSession(sessionId, database = db) {
  return database.transaction(
    'rw',
    [database.workoutSessions, database.workoutSets],
    async () => {
      await database.workoutSets.where('sessionId').equals(sessionId).delete();
      await database.workoutSessions.delete(sessionId);
    },
  );
}

export async function getSessionWithSets(sessionId, database = db) {
  const session = await database.workoutSessions.get(sessionId);
  if (!session) return null;

  const sets = await database.workoutSets
    .where('sessionId')
    .equals(sessionId)
    .toArray();
  sets.sort((a, b) => a.setNumber - b.setNumber);

  return { session, sets };
}

export async function listSessionHistory(database = db) {
  const sessions = await database.workoutSessions
    .where('status')
    .anyOf(['completed', 'cancelled'])
    .toArray();

  sessions.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  return sessions;
}

// --- F2-04: Sets ---

export async function saveWorkoutSet(
  {
    id,
    sessionId,
    sessionExerciseId,
    exerciseId,
    setNumber,
    weightKg,
    reps,
    completed = true,
  },
  database = db,
) {
  if (!sessionId || !sessionExerciseId || !exerciseId) {
    throw new Error('Dados da série incompletos.');
  }

  const normalizedSetNumber = normalizePositiveInt(setNumber, 'o número da série');
  const normalizedWeight = normalizeWeight(weightKg);
  const isCompleted = Boolean(completed);
  const normalizedReps = normalizePositiveInt(reps, 'as repetições', {
    allowNull: !isCompleted,
  });

  return database.transaction(
    'rw',
    [database.workoutSessions, database.workoutSets],
    async () => {
      const session = await database.workoutSessions.get(sessionId);
      if (!session) {
        throw new Error('Sessão não encontrada.');
      }

      const snapshotExercise = (session.exercises || []).find(
        (item) => item.sessionExerciseId === sessionExerciseId,
      );
      if (!snapshotExercise) {
        throw new Error('Exercício não pertence ao snapshot desta sessão.');
      }
      if (snapshotExercise.exerciseId !== exerciseId) {
        throw new Error('O exercício informado não corresponde ao item da sessão.');
      }

      const existingById = id ? await database.workoutSets.get(id) : null;
      if (existingById) {
        if (
          existingById.sessionId !== sessionId ||
          existingById.sessionExerciseId !== sessionExerciseId ||
          existingById.exerciseId !== exerciseId ||
          existingById.setNumber !== normalizedSetNumber
        ) {
          throw new Error(
            'Não é permitido alterar sessão, exercício ou número de uma série existente.',
          );
        }
      }

      const existingBySlot = await database.workoutSets
        .where('[sessionId+sessionExerciseId+setNumber]')
        .equals([sessionId, sessionExerciseId, normalizedSetNumber])
        .toArray();

      if (id) {
        const conflicting = existingBySlot.find((item) => item.id !== id);
        if (conflicting) {
          throw new Error('Já existe uma série registrada para este número neste exercício.');
        }
      } else if (existingBySlot.length > 1) {
        throw new Error('Duplicidade detectada para esta série.');
      }

      const record = {
        id: existingById?.id || existingBySlot[0]?.id || id || crypto.randomUUID(),
        sessionId,
        sessionExerciseId,
        exerciseId,
        setNumber: normalizedSetNumber,
        weightKg: normalizedWeight,
        reps: normalizedReps,
        completed: isCompleted,
      };

      await database.workoutSets.put(record);
      return record;
    },
  );
}

export async function deleteWorkoutSet(setId, database = db) {
  await database.workoutSets.delete(setId);
}

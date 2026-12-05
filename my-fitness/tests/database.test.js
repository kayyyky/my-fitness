import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase, db } from '../src/db/database.js';
import { initializeSettings, SETTINGS_ID } from '../src/db/seed.js';

const EXPECTED_TABLES = [
  'exercises',
  'routines',
  'workoutSessions',
  'workoutSets',
  'foodEntries',
  'weightEntries',
  'settings',
];

const createdDbs = [];

function createIsolatedDb(label) {
  const name = `myFitness-test-${label}-${crypto.randomUUID()}`;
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

describe('database (Dexie v1)', () => {
  it('exports default db named myFitness with all v1 tables', () => {
    expect(db.name).toBe('myFitness');
    expect(db.verno).toBe(1);
    const tableNames = db.tables.map((table) => table.name).sort();
    expect(tableNames).toEqual([...EXPECTED_TABLES].sort());
  });

  it('persists written records across closing and reopening the database', async () => {
    const { name, instance } = createIsolatedDb('persistence');

    const exercise = {
      id: 'ex-bench-press',
      name: 'Supino reto',
      muscleGroup: 'Peito',
      equipment: 'Barra',
      archived: false,
    };

    await instance.exercises.add(exercise);
    instance.close();

    const reopened = createDatabase(name);
    createdDbs.push({ name, instance: reopened });

    const saved = await reopened.exercises.get(exercise.id);
    expect(saved).toEqual(exercise);
  });

  it('enforces uniqueness of weightEntries per day', async () => {
    const { instance } = createIsolatedDb('weight-unique');

    await instance.weightEntries.add({
      id: 'w-1',
      date: '2026-12-05',
      weightKg: 75.5,
      notes: 'Jejum',
    });

    await expect(
      instance.weightEntries.add({
        id: 'w-2',
        date: '2026-12-05',
        weightKg: 75.8,
        notes: 'Duplicado no mesmo dia',
      }),
    ).rejects.toMatchObject({ name: 'ConstraintError' });

    await instance.weightEntries.add({
      id: 'w-3',
      date: '2026-12-06',
      weightKg: 75.4,
      notes: 'Dia seguinte',
    });

    const entries = await instance.weightEntries.toArray();
    expect(entries).toHaveLength(2);
  });
});

describe('seed (initializeSettings)', () => {
  it('creates default settings with null goals and ISO updatedAt', async () => {
    expect(SETTINGS_ID).toBe('default');
    const { instance } = createIsolatedDb('seed-default');

    const settings = await initializeSettings(instance);

    expect(settings).toMatchObject({
      id: 'default',
      calorieGoal: null,
      proteinGoal: null,
      carbsGoal: null,
      fatGoal: null,
      weightGoal: null,
    });
    expect(typeof settings.updatedAt).toBe('string');
    expect(Number.isNaN(Date.parse(settings.updatedAt))).toBe(false);

    const allSettings = await instance.settings.toArray();
    expect(allSettings).toHaveLength(1);
    expect(allSettings[0]).toEqual(settings);
  });

  it('is idempotent on repeated calls and preserves existing preferences', async () => {
    const { instance } = createIsolatedDb('seed-idempotent');

    await initializeSettings(instance);

    const customized = {
      id: SETTINGS_ID,
      calorieGoal: 2300,
      proteinGoal: 160,
      carbsGoal: 240,
      fatGoal: 70,
      weightGoal: 74,
      updatedAt: '2026-12-05T12:00:00.000Z',
    };
    await instance.settings.put(customized);

    const result = await initializeSettings(instance);

    expect(result).toEqual(customized);
    const allSettings = await instance.settings.toArray();
    expect(allSettings).toHaveLength(1);
    expect(allSettings[0]).toEqual(customized);
  });

  it('handles concurrent initializations safely without duplicating or overwriting', async () => {
    const { name, instance } = createIsolatedDb('seed-concurrent');

    const initialResults = await Promise.all([
      initializeSettings(instance),
      initializeSettings(instance),
      initializeSettings(instance),
    ]);

    const afterInitial = await instance.settings.toArray();
    expect(afterInitial).toHaveLength(1);
    for (const result of initialResults) {
      expect(result).toEqual(afterInitial[0]);
    }

    const updated = {
      ...afterInitial[0],
      calorieGoal: 2500,
      proteinGoal: 175,
    };
    await instance.settings.put(updated);
    instance.close();

    const reopened = createDatabase(name);
    createdDbs.push({ name, instance: reopened });

    const reopenedResults = await Promise.all([
      initializeSettings(reopened),
      initializeSettings(reopened),
    ]);

    const afterReopen = await reopened.settings.toArray();
    expect(afterReopen).toHaveLength(1);
    expect(afterReopen[0]).toEqual(updated);
    for (const result of reopenedResults) {
      expect(result).toEqual(updated);
    }
  });
});

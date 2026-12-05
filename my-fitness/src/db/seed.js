import { db } from './database.js';

export const SETTINGS_ID = 'default';

export async function initializeSettings(database = db) {
  return database.transaction('rw', database.settings, async () => {
    const existing = await database.settings.get(SETTINGS_ID);
    if (existing) {
      return existing;
    }

    const defaultSettings = {
      id: SETTINGS_ID,
      calorieGoal: null,
      proteinGoal: null,
      carbsGoal: null,
      fatGoal: null,
      weightGoal: null,
      updatedAt: new Date().toISOString(),
    };

    await database.settings.add(defaultSettings);
    return defaultSettings;
  });
}

import { normalizeCheckinDates } from './habits.ts';
import {
  asPositiveNumber,
  createDefaultSettings,
  isRecord,
  normalizeBlock,
  normalizeFocusSession,
  normalizeHabit,
  normalizeSettings,
  normalizeTask,
} from './normalizers.ts';
import type {
  AppState,
  FocusSession,
  HabitItem,
  TaskItem,
  TimeBlock,
} from './types.ts';

export { createDefaultSettings };

export function createDefaultAppState(now: number = Date.now()): AppState {
  return {
    schemaVersion: 1,
    updatedAt: now,
    tasks: [],
    habits: [],
    checkins: {},
    blocks: [],
    focusSessions: [],
    settings: createDefaultSettings(),
  };
}

export function normalizeAppState(raw: unknown, now: number = Date.now()): AppState {
  if (!isRecord(raw)) {
    return createDefaultAppState(now);
  }

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .map((item) => normalizeTask(item, now))
        .filter((item): item is TaskItem => item !== null)
    : [];

  const habits = Array.isArray(raw.habits)
    ? raw.habits
        .map((item) => normalizeHabit(item, now))
        .filter((item): item is HabitItem => item !== null)
    : [];

  const checkins: Record<string, string[]> = {};
  if (isRecord(raw.checkins)) {
    for (const [habitId, dates] of Object.entries(raw.checkins)) {
      if (!habitId.trim() || !Array.isArray(dates)) continue;
      const clean = normalizeCheckinDates(
        dates.filter((d): d is string => typeof d === 'string'),
      );
      if (clean.length > 0) {
        checkins[habitId] = clean;
      }
    }
  }

  const blocks = Array.isArray(raw.blocks)
    ? raw.blocks
        .map((item) => normalizeBlock(item, now))
        .filter((item): item is TimeBlock => item !== null)
    : [];

  const focusSessions = Array.isArray(raw.focusSessions)
    ? raw.focusSessions
        .map((item) => normalizeFocusSession(item, now))
        .filter((item): item is FocusSession => item !== null)
    : [];

  return {
    schemaVersion: 1,
    updatedAt: asPositiveNumber(raw.updatedAt, now),
    tasks,
    habits,
    checkins,
    blocks,
    focusSessions,
    settings: normalizeSettings(raw.settings),
  };
}

export function serializeAppState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedState(
  jsonText: string,
  now: number = Date.now(),
): { ok: true; state: AppState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'El archivo no contiene JSON válido.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Formato inválido: se esperaba un objeto JSON.' };
  }

  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      error: 'Versión de esquema no compatible (se esperaba schemaVersion: 1).',
    };
  }

  const hasRecognizedCollection =
    Array.isArray(parsed.tasks) ||
    Array.isArray(parsed.habits) ||
    Array.isArray(parsed.blocks) ||
    isRecord(parsed.checkins);

  if (!hasRecognizedCollection) {
    return {
      ok: false,
      error: 'El archivo no contiene colecciones válidas de la aplicación.',
    };
  }

  return { ok: true, state: normalizeAppState(parsed, now) };
}

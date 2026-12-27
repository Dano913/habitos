import { isValidDateKey, isValidTime } from './dates.ts';
import type {
  ContextId,
  ExternalWorkoutSession,
  HabitFrequency,
  HabitItem,
} from './types.ts';

export {
  computeDailyStreak,
  computeWeeklyStreak,
  getHabitStats,
  type HabitStats,
} from './streaks.ts';

export interface CreateHabitInput {
  name: string;
  context?: ContextId;
  frequency?: HabitFrequency;
  reminderTime?: string;
  autoSource?: 'kova_session' | null;
}

export interface UpdateHabitPatch {
  name?: string;
  context?: ContextId;
  frequency?: HabitFrequency;
  reminderTime?: string | undefined;
  autoSource?: 'kova_session' | null;
  archived?: boolean;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeFrequency(freq?: HabitFrequency): HabitFrequency {
  if (!freq || freq.type === 'daily') return { type: 'daily' };
  const clamped = Math.max(1, Math.min(7, Math.round(freq.targetDays)));
  return { type: 'weekly', targetDays: clamped };
}

export function createHabit(
  input: CreateHabitInput,
  now: number = Date.now(),
  id: string = generateId('habit'),
): HabitItem {
  const name = input.name.trim();
  if (!name) {
    throw new Error('El nombre del hábito es obligatorio');
  }

  const reminderTime =
    input.reminderTime && isValidTime(input.reminderTime)
      ? input.reminderTime
      : undefined;

  return {
    id,
    name,
    context: input.context ?? 'personal',
    frequency: normalizeFrequency(input.frequency),
    reminderTime,
    autoSource: input.autoSource ?? null,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateHabit(
  habit: HabitItem,
  patch: UpdateHabitPatch,
  now: number = Date.now(),
): HabitItem {
  const nextName = patch.name !== undefined ? patch.name.trim() : habit.name;
  if (!nextName) {
    throw new Error('El nombre del hábito no puede estar vacío');
  }

  const nextReminder =
    'reminderTime' in patch
      ? patch.reminderTime && isValidTime(patch.reminderTime)
        ? patch.reminderTime
        : undefined
      : habit.reminderTime;

  return {
    ...habit,
    name: nextName,
    context: patch.context ?? habit.context,
    frequency:
      patch.frequency !== undefined
        ? normalizeFrequency(patch.frequency)
        : habit.frequency,
    reminderTime: nextReminder,
    autoSource:
      patch.autoSource !== undefined ? patch.autoSource : habit.autoSource,
    archived: patch.archived !== undefined ? patch.archived : habit.archived,
    updatedAt: now,
  };
}

export function archiveHabit(
  habit: HabitItem,
  archived: boolean = true,
  now: number = Date.now(),
): HabitItem {
  return {
    ...habit,
    archived,
    updatedAt: now,
  };
}

export function softDeleteHabit(
  habit: HabitItem,
  now: number = Date.now(),
): HabitItem {
  return {
    ...habit,
    deletedAt: now,
    updatedAt: now,
  };
}

export function getLiveHabits(habits: HabitItem[]): HabitItem[] {
  return habits.filter((h) => !h.deletedAt);
}

export function getActiveHabits(habits: HabitItem[]): HabitItem[] {
  return getLiveHabits(habits).filter((h) => !h.archived);
}

export function normalizeCheckinDates(dates: string[]): string[] {
  const unique = new Set<string>();
  for (const d of dates) {
    if (isValidDateKey(d)) unique.add(d);
  }
  return Array.from(unique).sort();
}

export function toggleHabitCheckin(
  checkins: Record<string, string[]>,
  habitId: string,
  dateKey: string,
): Record<string, string[]> {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Fecha inválida: ${dateKey}`);
  }
  const existing = normalizeCheckinDates(checkins[habitId] ?? []);
  const exists = existing.includes(dateKey);
  const nextList = exists
    ? existing.filter((d) => d !== dateKey)
    : [...existing, dateKey].sort();

  return {
    ...checkins,
    [habitId]: nextList,
  };
}

export function ensureAutoCheckinsFromKova(
  habits: HabitItem[],
  checkins: Record<string, string[]>,
  workouts: ExternalWorkoutSession[],
): { checkins: Record<string, string[]>; addedCount: number } {
  const linkedHabits = getActiveHabits(habits).filter(
    (h) => h.autoSource === 'kova_session',
  );
  if (linkedHabits.length === 0 || workouts.length === 0) {
    return { checkins, addedCount: 0 };
  }

  const workoutDates = normalizeCheckinDates(workouts.map((w) => w.date));
  if (workoutDates.length === 0) {
    return { checkins, addedCount: 0 };
  }

  let addedCount = 0;
  let nextCheckins = checkins;

  for (const habit of linkedHabits) {
    const currentSet = new Set(normalizeCheckinDates(nextCheckins[habit.id] ?? []));
    let changed = false;
    for (const date of workoutDates) {
      if (!currentSet.has(date)) {
        currentSet.add(date);
        addedCount += 1;
        changed = true;
      }
    }
    if (changed) {
      if (nextCheckins === checkins) {
        nextCheckins = { ...checkins };
      }
      nextCheckins[habit.id] = Array.from(currentSet).sort();
    }
  }

  return { checkins: nextCheckins, addedCount };
}

import { addDays, getWeekStartMonday } from './dates.ts';
import type { HabitItem } from './types.ts';

export interface HabitStats {
  completedToday: boolean;
  currentStreak: number;
  bestStreak: number;
  streakUnit: 'días' | 'sem';
  thisWeekCount: number;
  weeklyTarget: number;
}

export function normalizeSortedDates(dates: string[]): string[] {
  return Array.from(new Set(dates)).sort();
}

export function computeDailyStreak(
  dates: string[],
  referenceDateKey: string,
): { current: number; best: number } {
  const sorted = normalizeSortedDates(dates);
  if (sorted.length === 0) return { current: 0, best: 0 };

  const set = new Set(sorted);

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (prev && curr && addDays(prev, 1) === curr) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  let cursor: string | null = null;
  if (set.has(referenceDateKey)) {
    cursor = referenceDateKey;
  } else {
    const yesterday = addDays(referenceDateKey, -1);
    if (set.has(yesterday)) {
      cursor = yesterday;
    }
  }

  let current = 0;
  while (cursor && set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, best };
}

export function computeWeeklyStreak(
  dates: string[],
  targetDays: number,
  referenceDateKey: string,
): { current: number; best: number; thisWeekCount: number } {
  const safeTarget = Math.max(1, Math.min(7, Math.round(targetDays)));
  const sorted = normalizeSortedDates(dates);
  const currentWeekStart = getWeekStartMonday(referenceDateKey);

  const countsByWeek = new Map<string, number>();
  for (const d of sorted) {
    const wk = getWeekStartMonday(d);
    countsByWeek.set(wk, (countsByWeek.get(wk) ?? 0) + 1);
  }

  const thisWeekCount = countsByWeek.get(currentWeekStart) ?? 0;

  const qualifyingWeeks = Array.from(countsByWeek.entries())
    .filter(([, count]) => count >= safeTarget)
    .map(([wk]) => wk)
    .sort();

  if (qualifyingWeeks.length === 0) {
    return { current: 0, best: 0, thisWeekCount };
  }

  const qualifyingSet = new Set(qualifyingWeeks);

  let best = 1;
  let run = 1;
  for (let i = 1; i < qualifyingWeeks.length; i += 1) {
    const prev = qualifyingWeeks[i - 1];
    const curr = qualifyingWeeks[i];
    if (prev && curr && addDays(prev, 7) === curr) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  let cursor: string | null = null;
  if (qualifyingSet.has(currentWeekStart)) {
    cursor = currentWeekStart;
  } else {
    const prevWeekStart = addDays(currentWeekStart, -7);
    if (qualifyingSet.has(prevWeekStart)) {
      cursor = prevWeekStart;
    }
  }

  let current = 0;
  while (cursor && qualifyingSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -7);
  }

  return { current, best, thisWeekCount };
}

export function getHabitStats(
  habit: HabitItem,
  dates: string[],
  referenceDateKey: string,
): HabitStats {
  const normalized = normalizeSortedDates(dates);
  const completedToday = normalized.includes(referenceDateKey);
  const currentWeekStart = getWeekStartMonday(referenceDateKey);
  const thisWeekCount = normalized.filter(
    (d) => getWeekStartMonday(d) === currentWeekStart,
  ).length;

  if (habit.frequency.type === 'daily') {
    const { current, best } = computeDailyStreak(normalized, referenceDateKey);
    return {
      completedToday,
      currentStreak: current,
      bestStreak: best,
      streakUnit: 'días',
      thisWeekCount,
      weeklyTarget: 7,
    };
  }

  const { current, best } = computeWeeklyStreak(
    normalized,
    habit.frequency.targetDays,
    referenceDateKey,
  );
  return {
    completedToday,
    currentStreak: current,
    bestStreak: best,
    streakUnit: 'sem',
    thisWeekCount,
    weeklyTarget: habit.frequency.targetDays,
  };
}

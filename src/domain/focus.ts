import { toDateKey } from './dates.ts';
import type {
  AppSettings,
  ContextId,
  FocusMode,
  FocusSession,
} from './types.ts';

export type TimerPhase = 'work' | 'break';

export interface ActiveTimerState {
  running: boolean;
  startedAt: number | null; // epoch ms when current running interval began
  elapsedBeforeStartSec: number;
  targetDurationSec: number;
  mode: FocusMode;
  phase: TimerPhase;
  taskId?: string;
  habitId?: string;
  context: ContextId;
  label: string;
}

export interface FocusTarget {
  taskId?: string;
  habitId?: string;
  context: ContextId;
  label: string;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getPresetDurationsSec(
  mode: FocusMode,
  settings: Pick<AppSettings, 'pomodoroWorkMin' | 'pomodoroBreakMin'>,
  customMinutes: number = 15,
): { workSec: number; breakSec: number; label: string } {
  if (mode === 'pomodoro') {
    const work = Math.max(5, Math.min(90, settings.pomodoroWorkMin || 25));
    const brk = Math.max(1, Math.min(30, settings.pomodoroBreakMin || 5));
    return { workSec: work * 60, breakSec: brk * 60, label: `${work}/${brk}` };
  }
  if (mode === 'deep') {
    return { workSec: 50 * 60, breakSec: 10 * 60, label: '50/10' };
  }
  const mins = Math.max(1, Math.min(180, Math.round(customMinutes)));
  return { workSec: mins * 60, breakSec: 5 * 60, label: `${mins} min` };
}

export function createIdleTimerState(
  settings: Pick<AppSettings, 'pomodoroWorkMin' | 'pomodoroBreakMin'>,
  mode: FocusMode = 'pomodoro',
  customMinutes?: number,
): ActiveTimerState {
  const { workSec } = getPresetDurationsSec(mode, settings, customMinutes);
  return {
    running: false,
    startedAt: null,
    elapsedBeforeStartSec: 0,
    targetDurationSec: workSec,
    mode,
    phase: 'work',
    context: 'estudio',
    label: 'Sesión de foco libre',
  };
}

export function computeElapsedSec(
  timer: ActiveTimerState,
  nowMs: number = Date.now(),
): number {
  const activeDelta =
    timer.running && timer.startedAt !== null
      ? Math.max(0, Math.floor((nowMs - timer.startedAt) / 1000))
      : 0;
  return timer.elapsedBeforeStartSec + activeDelta;
}

export function computeRemainingSec(
  timer: ActiveTimerState,
  nowMs: number = Date.now(),
): number {
  return Math.max(0, timer.targetDurationSec - computeElapsedSec(timer, nowMs));
}

export function startTimer(
  timer: ActiveTimerState,
  nowMs: number = Date.now(),
): ActiveTimerState {
  if (timer.running) return timer;
  return {
    ...timer,
    running: true,
    startedAt: nowMs,
  };
}

export function pauseTimer(
  timer: ActiveTimerState,
  nowMs: number = Date.now(),
): ActiveTimerState {
  if (!timer.running) return timer;
  const elapsed = computeElapsedSec(timer, nowMs);
  return {
    ...timer,
    running: false,
    startedAt: null,
    elapsedBeforeStartSec: Math.min(timer.targetDurationSec, elapsed),
  };
}

export function resetTimer(
  timer: ActiveTimerState,
  newDurationSec?: number,
): ActiveTimerState {
  return {
    ...timer,
    running: false,
    startedAt: null,
    elapsedBeforeStartSec: 0,
    targetDurationSec: newDurationSec ?? timer.targetDurationSec,
  };
}

export function setTimerTarget(
  timer: ActiveTimerState,
  target: FocusTarget,
): ActiveTimerState {
  return {
    ...timer,
    taskId: target.taskId,
    habitId: target.habitId,
    context: target.context,
    label: target.label.trim() || 'Sesión de foco libre',
  };
}

export function buildFocusSessionFromTimer(
  timer: ActiveTimerState,
  nowMs: number = Date.now(),
  completed: boolean = true,
  id: string = generateId('focus'),
): FocusSession | null {
  if (timer.phase !== 'work') return null;
  const elapsed = Math.min(timer.targetDurationSec, computeElapsedSec(timer, nowMs));
  const recordedSec = completed ? Math.max(elapsed, timer.targetDurationSec) : elapsed;
  if (recordedSec < 60 && !completed) return null;

  const startedAt = nowMs - recordedSec * 1000;
  return {
    id,
    date: toDateKey(new Date(nowMs)),
    startedAt,
    durationSec: recordedSec,
    mode: timer.mode,
    taskId: timer.taskId,
    habitId: timer.habitId,
    context: timer.context,
    completed,
  };
}

export function getFocusMinutesForDate(
  sessions: FocusSession[],
  dateKey: string,
): number {
  const totalSec = sessions
    .filter((s) => s.date === dateKey)
    .reduce((acc, s) => acc + Math.max(0, s.durationSec), 0);
  return Math.round(totalSec / 60);
}

export function getFocusMinutesForDates(
  sessions: FocusSession[],
  dateKeys: string[],
): number {
  const set = new Set(dateKeys);
  const totalSec = sessions
    .filter((s) => set.has(s.date))
    .reduce((acc, s) => acc + Math.max(0, s.durationSec), 0);
  return Math.round(totalSec / 60);
}

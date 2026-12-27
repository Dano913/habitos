import { createEmptyExternalData, normalizeExternalData } from '../domain/externalAdapters.ts';
import { createIdleTimerState, type ActiveTimerState } from '../domain/focus.ts';
import { createDefaultAppState, normalizeAppState } from '../domain/storage.ts';
import type { AppSettings, AppState, ExternalData } from '../domain/types.ts';

const STATE_KEY = 'pos_habitos_v2_state';
const EXTERNAL_KEY = 'pos_habitos_v2_external';
const TIMER_KEY = 'pos_habitos_v2_timer';
const NOTIFIED_KEY = 'pos_habitos_v2_notified';

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable or full; keep working in memory
  }
}

export function loadAppState(): AppState {
  const raw = safeGetItem(STATE_KEY);
  if (!raw) return createDefaultAppState();
  try {
    return normalizeAppState(JSON.parse(raw));
  } catch {
    return createDefaultAppState();
  }
}

export function saveAppState(state: AppState): void {
  safeSetItem(STATE_KEY, JSON.stringify(state));
}

export function loadExternalData(): ExternalData {
  const raw = safeGetItem(EXTERNAL_KEY);
  if (!raw) return createEmptyExternalData();
  try {
    return normalizeExternalData(JSON.parse(raw));
  } catch {
    return createEmptyExternalData();
  }
}

export function saveExternalData(data: ExternalData): void {
  safeSetItem(EXTERNAL_KEY, JSON.stringify(data));
}

export function loadActiveTimer(
  settings: Pick<AppSettings, 'pomodoroWorkMin' | 'pomodoroBreakMin'>,
): ActiveTimerState {
  const fallback = createIdleTimerState(settings, 'pomodoro');
  const raw = safeGetItem(TIMER_KEY);
  if (!raw) return fallback;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return fallback;
    const obj = parsed as Record<string, unknown>;
    const mode =
      obj.mode === 'deep' || obj.mode === 'custom' || obj.mode === 'pomodoro'
        ? obj.mode
        : 'pomodoro';
    const phase = obj.phase === 'break' ? 'break' : 'work';
    const targetDurationSec =
      typeof obj.targetDurationSec === 'number' &&
      Number.isFinite(obj.targetDurationSec) &&
      obj.targetDurationSec > 0
        ? Math.round(obj.targetDurationSec)
        : fallback.targetDurationSec;
    const elapsedBeforeStartSec =
      typeof obj.elapsedBeforeStartSec === 'number' &&
      Number.isFinite(obj.elapsedBeforeStartSec) &&
      obj.elapsedBeforeStartSec >= 0
        ? Math.round(obj.elapsedBeforeStartSec)
        : 0;
    const running = Boolean(obj.running);
    const startedAt =
      running && typeof obj.startedAt === 'number' && Number.isFinite(obj.startedAt)
        ? obj.startedAt
        : null;

    return {
      running: running && startedAt !== null,
      startedAt,
      elapsedBeforeStartSec,
      targetDurationSec,
      mode,
      phase,
      taskId: typeof obj.taskId === 'string' ? obj.taskId : undefined,
      habitId: typeof obj.habitId === 'string' ? obj.habitId : undefined,
      context:
        obj.context === 'estudio' ||
        obj.context === 'deporte' ||
        obj.context === 'casa' ||
        obj.context === 'trabajo' ||
        obj.context === 'personal'
          ? obj.context
          : 'estudio',
      label:
        typeof obj.label === 'string' && obj.label.trim()
          ? obj.label.trim()
          : fallback.label,
    };
  } catch {
    return fallback;
  }
}

export function saveActiveTimer(timer: ActiveTimerState): void {
  safeSetItem(TIMER_KEY, JSON.stringify(timer));
}

export function hasNotifiedToday(habitId: string, dateKey: string): boolean {
  const raw = safeGetItem(NOTIFIED_KEY);
  if (!raw) return false;
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    return map[habitId] === dateKey;
  } catch {
    return false;
  }
}

export function markNotifiedToday(habitId: string, dateKey: string): void {
  let map: Record<string, string> = {};
  const raw = safeGetItem(NOTIFIED_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === 'object') map = parsed;
    } catch {
      map = {};
    }
  }
  map[habitId] = dateKey;
  safeSetItem(NOTIFIED_KEY, JSON.stringify(map));
}

import { validateTimeRange } from './blocks.ts';
import { isValidDateKey, isValidTime } from './dates.ts';
import {
  CONTEXT_IDS,
  type AppSettings,
  type ContextId,
  type FocusMode,
  type FocusSession,
  type HabitFrequency,
  type HabitItem,
  type Priority,
  type Subtask,
  type TaskItem,
  type TaskStatus,
  type TimeBlock,
  type TodayViewMode,
} from './types.ts';

const VALID_CONTEXTS = new Set<string>(CONTEXT_IDS);
const VALID_PRIORITIES = new Set<string>(['high', 'medium', 'low']);
const VALID_STATUSES = new Set<string>(['inbox', 'active', 'done']);
const VALID_FOCUS_MODES = new Set<string>(['pomodoro', 'deep', 'custom']);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asPositiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function asContext(value: unknown): ContextId {
  return typeof value === 'string' && VALID_CONTEXTS.has(value)
    ? (value as ContextId)
    : 'personal';
}

function asPriority(value: unknown): Priority {
  return typeof value === 'string' && VALID_PRIORITIES.has(value)
    ? (value as Priority)
    : 'medium';
}

function asFocusMode(value: unknown): FocusMode {
  return typeof value === 'string' && VALID_FOCUS_MODES.has(value)
    ? (value as FocusMode)
    : 'pomodoro';
}

export function createDefaultSettings(): AppSettings {
  return {
    theme: 'dark',
    todayViewMode: 'command',
    pomodoroWorkMin: 25,
    pomodoroBreakMin: 5,
    soundEnabled: true,
  };
}

function normalizeSubtasks(raw: unknown): Subtask[] {
  if (!Array.isArray(raw)) return [];
  const list: Subtask[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!id || !title) continue;
    list.push({ id, title, done: Boolean(item.done) });
  }
  return list;
}

export function normalizeTask(raw: unknown, now: number): TaskItem | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!id || !title) return null;

  const dueDate =
    typeof raw.dueDate === 'string' && isValidDateKey(raw.dueDate)
      ? raw.dueDate
      : undefined;

  let status: TaskStatus =
    typeof raw.status === 'string' && VALID_STATUSES.has(raw.status)
      ? (raw.status as TaskStatus)
      : dueDate
        ? 'active'
        : 'inbox';

  if (status !== 'done') {
    status = dueDate ? 'active' : 'inbox';
  }

  const createdAt = asPositiveNumber(raw.createdAt, now);
  const updatedAt = asPositiveNumber(raw.updatedAt, createdAt);
  const deletedAt =
    typeof raw.deletedAt === 'number' && Number.isFinite(raw.deletedAt) && raw.deletedAt > 0
      ? raw.deletedAt
      : undefined;
  const completedAt =
    status === 'done' &&
    typeof raw.completedAt === 'number' &&
    Number.isFinite(raw.completedAt)
      ? raw.completedAt
      : undefined;
  const estimateMin =
    typeof raw.estimateMin === 'number' &&
    Number.isFinite(raw.estimateMin) &&
    raw.estimateMin > 0
      ? Math.round(raw.estimateMin)
      : undefined;

  return {
    id,
    title,
    notes: typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined,
    context: asContext(raw.context),
    priority: asPriority(raw.priority),
    dueDate,
    estimateMin,
    subtasks: normalizeSubtasks(raw.subtasks),
    status,
    completedAt,
    createdAt,
    updatedAt,
    deletedAt,
  };
}

function normalizeFrequency(raw: unknown): HabitFrequency {
  if (isRecord(raw) && raw.type === 'weekly') {
    const target =
      typeof raw.targetDays === 'number' && Number.isFinite(raw.targetDays)
        ? Math.max(1, Math.min(7, Math.round(raw.targetDays)))
        : 3;
    return { type: 'weekly', targetDays: target };
  }
  return { type: 'daily' };
}

export function normalizeHabit(raw: unknown, now: number): HabitItem | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!id || !name) return null;

  const createdAt = asPositiveNumber(raw.createdAt, now);
  const updatedAt = asPositiveNumber(raw.updatedAt, createdAt);
  const deletedAt =
    typeof raw.deletedAt === 'number' && Number.isFinite(raw.deletedAt) && raw.deletedAt > 0
      ? raw.deletedAt
      : undefined;

  return {
    id,
    name,
    context: asContext(raw.context),
    frequency: normalizeFrequency(raw.frequency),
    reminderTime:
      typeof raw.reminderTime === 'string' && isValidTime(raw.reminderTime)
        ? raw.reminderTime
        : undefined,
    autoSource: raw.autoSource === 'kova_session' ? 'kova_session' : null,
    archived: Boolean(raw.archived),
    createdAt,
    updatedAt,
    deletedAt,
  };
}

export function normalizeBlock(raw: unknown, now: number): TimeBlock | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date : '';
  const startTime = typeof raw.startTime === 'string' ? raw.startTime : '';
  const endTime = typeof raw.endTime === 'string' ? raw.endTime : '';
  if (!id || !title || !isValidDateKey(date)) return null;
  if (!validateTimeRange(startTime, endTime).valid) return null;

  return {
    id,
    date,
    startTime,
    endTime,
    title,
    context: asContext(raw.context),
    taskId: typeof raw.taskId === 'string' && raw.taskId.trim() ? raw.taskId.trim() : undefined,
    habitId: typeof raw.habitId === 'string' && raw.habitId.trim() ? raw.habitId.trim() : undefined,
    done: Boolean(raw.done),
    updatedAt: asPositiveNumber(raw.updatedAt, now),
    deletedAt:
      typeof raw.deletedAt === 'number' && Number.isFinite(raw.deletedAt) && raw.deletedAt > 0
        ? raw.deletedAt
        : undefined,
  };
}

export function normalizeFocusSession(raw: unknown, now: number): FocusSession | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date : '';
  if (!id || !isValidDateKey(date)) return null;

  const durationSec =
    typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec) && raw.durationSec > 0
      ? Math.round(raw.durationSec)
      : 0;
  if (durationSec <= 0) return null;

  return {
    id,
    date,
    startedAt: asPositiveNumber(raw.startedAt, now),
    durationSec,
    mode: asFocusMode(raw.mode),
    taskId: typeof raw.taskId === 'string' && raw.taskId.trim() ? raw.taskId.trim() : undefined,
    habitId: typeof raw.habitId === 'string' && raw.habitId.trim() ? raw.habitId.trim() : undefined,
    context: asContext(raw.context),
    completed: Boolean(raw.completed),
  };
}

export function normalizeSettings(raw: unknown): AppSettings {
  const defaults = createDefaultSettings();
  if (!isRecord(raw)) return defaults;

  const theme = raw.theme === 'light' ? 'light' : 'dark';
  const todayViewMode: TodayViewMode =
    raw.todayViewMode === 'timeline' ? 'timeline' : 'command';
  const pomodoroWorkMin =
    typeof raw.pomodoroWorkMin === 'number' && Number.isFinite(raw.pomodoroWorkMin)
      ? Math.max(5, Math.min(90, Math.round(raw.pomodoroWorkMin)))
      : defaults.pomodoroWorkMin;
  const pomodoroBreakMin =
    typeof raw.pomodoroBreakMin === 'number' && Number.isFinite(raw.pomodoroBreakMin)
      ? Math.max(1, Math.min(30, Math.round(raw.pomodoroBreakMin)))
      : defaults.pomodoroBreakMin;
  const soundEnabled =
    typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : defaults.soundEnabled;

  return {
    theme,
    todayViewMode,
    pomodoroWorkMin,
    pomodoroBreakMin,
    soundEnabled,
  };
}

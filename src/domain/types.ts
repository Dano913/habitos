export type ContextId = 'estudio' | 'deporte' | 'casa' | 'trabajo' | 'personal';

export type Priority = 'high' | 'medium' | 'low';

export type TaskStatus = 'inbox' | 'active' | 'done';

export type TodayViewMode = 'command' | 'timeline';

export type FocusMode = 'pomodoro' | 'deep' | 'custom';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  context: ContextId;
  priority: Priority;
  dueDate?: string; // YYYY-MM-DD (absent = Inbox)
  estimateMin?: number;
  subtasks: Subtask[];
  status: TaskStatus;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export type HabitFrequency =
  | { type: 'daily' }
  | { type: 'weekly'; targetDays: number };

export interface HabitItem {
  id: string;
  name: string;
  context: ContextId;
  frequency: HabitFrequency;
  reminderTime?: string; // HH:MM
  autoSource?: 'kova_session' | null;
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface TimeBlock {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  context: ContextId;
  taskId?: string;
  habitId?: string;
  done: boolean;
  updatedAt: number;
  deletedAt?: number;
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  startedAt: number;
  durationSec: number;
  mode: FocusMode;
  taskId?: string;
  habitId?: string;
  context: ContextId;
  completed: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  todayViewMode: TodayViewMode;
  pomodoroWorkMin: number;
  pomodoroBreakMin: number;
  soundEnabled: boolean;
}

export interface AppState {
  schemaVersion: 1;
  updatedAt: number;
  tasks: TaskItem[];
  habits: HabitItem[];
  checkins: Record<string, string[]>; // habitId -> sorted unique YYYY-MM-DD[]
  blocks: TimeBlock[];
  focusSessions: FocusSession[];
  settings: AppSettings;
}

export interface ExternalShift {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  type: string;
  location?: string;
}

export interface ExternalWorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  routineName: string;
  elapsedSec?: number;
}

export interface ExternalData {
  shifts: ExternalShift[];
  workouts: ExternalWorkoutSession[];
  scheduledRoutineByWeekday: Record<number, string>; // 0=Mon..6=Sun
  updatedAt?: number;
}

export const CONTEXT_IDS: readonly ContextId[] = [
  'estudio',
  'deporte',
  'casa',
  'trabajo',
  'personal',
] as const;

export const CONTEXT_META: Record<ContextId, { label: string; badgeTone: 'info' | 'success' | 'warning' | 'violet' }> = {
  estudio: { label: 'Estudio', badgeTone: 'info' },
  deporte: { label: 'Deporte', badgeTone: 'success' },
  casa: { label: 'Casa', badgeTone: 'warning' },
  trabajo: { label: 'Trabajo', badgeTone: 'info' },
  personal: { label: 'Personal', badgeTone: 'violet' },
};

export const PRIORITY_META: Record<Priority, { label: string; rank: number; badgeTone: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'Alta', rank: 0, badgeTone: 'danger' },
  medium: { label: 'Media', rank: 1, badgeTone: 'warning' },
  low: { label: 'Baja', rank: 2, badgeTone: 'neutral' },
};

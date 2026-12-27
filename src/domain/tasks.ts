import { isValidDateKey } from './dates.ts';
import {
  PRIORITY_META,
  type ContextId,
  type Priority,
  type Subtask,
  type TaskItem,
} from './types.ts';

export interface CreateTaskInput {
  title: string;
  notes?: string;
  context?: ContextId;
  priority?: Priority;
  dueDate?: string;
  estimateMin?: number;
  subtasks?: Subtask[];
}

export interface UpdateTaskPatch {
  title?: string;
  notes?: string | undefined;
  context?: ContextId;
  priority?: Priority;
  dueDate?: string | undefined;
  estimateMin?: number | undefined;
  subtasks?: Subtask[];
}

export interface TaskFilterOptions {
  query?: string;
  context?: ContextId | 'all';
  view?: 'open' | 'inbox' | 'today' | 'done' | 'all';
  todayKey?: string;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTask(
  input: CreateTaskInput,
  now: number = Date.now(),
  id: string = generateId('task'),
): TaskItem {
  const title = input.title.trim();
  if (!title) {
    throw new Error('El título de la tarea es obligatorio');
  }

  const dueDate =
    input.dueDate && isValidDateKey(input.dueDate) ? input.dueDate : undefined;

  const estimateMin =
    typeof input.estimateMin === 'number' &&
    Number.isFinite(input.estimateMin) &&
    input.estimateMin > 0
      ? Math.round(input.estimateMin)
      : undefined;

  const notes = input.notes?.trim() ? input.notes.trim() : undefined;

  return {
    id,
    title,
    notes,
    context: input.context ?? 'personal',
    priority: input.priority ?? 'medium',
    dueDate,
    estimateMin,
    subtasks: (input.subtasks ?? []).map((st) => ({
      id: st.id || generateId('sub'),
      title: st.title.trim(),
      done: Boolean(st.done),
    })).filter((st) => st.title.length > 0),
    status: dueDate ? 'active' : 'inbox',
    createdAt: now,
    updatedAt: now,
  };
}

export function updateTask(
  task: TaskItem,
  patch: UpdateTaskPatch,
  now: number = Date.now(),
): TaskItem {
  const nextTitle = patch.title !== undefined ? patch.title.trim() : task.title;
  if (!nextTitle) {
    throw new Error('El título de la tarea no puede estar vacío');
  }

  const hasDuePatch = 'dueDate' in patch;
  const nextDueDate = hasDuePatch
    ? patch.dueDate && isValidDateKey(patch.dueDate)
      ? patch.dueDate
      : undefined
    : task.dueDate;

  const nextStatus =
    task.status === 'done'
      ? 'done'
      : nextDueDate
        ? 'active'
        : 'inbox';

  const nextEstimate =
    'estimateMin' in patch
      ? typeof patch.estimateMin === 'number' &&
        Number.isFinite(patch.estimateMin) &&
        patch.estimateMin > 0
        ? Math.round(patch.estimateMin)
        : undefined
      : task.estimateMin;

  const nextNotes =
    'notes' in patch
      ? patch.notes?.trim() || undefined
      : task.notes;

  return {
    ...task,
    title: nextTitle,
    notes: nextNotes,
    context: patch.context ?? task.context,
    priority: patch.priority ?? task.priority,
    dueDate: nextDueDate,
    estimateMin: nextEstimate,
    subtasks: patch.subtasks ?? task.subtasks,
    status: nextStatus,
    updatedAt: now,
  };
}

export function toggleTaskDone(task: TaskItem, now: number = Date.now()): TaskItem {
  if (task.status === 'done') {
    return {
      ...task,
      status: task.dueDate ? 'active' : 'inbox',
      completedAt: undefined,
      updatedAt: now,
    };
  }
  return {
    ...task,
    status: 'done',
    completedAt: now,
    updatedAt: now,
  };
}

export function assignTaskToDate(
  task: TaskItem,
  dateKey: string,
  now: number = Date.now(),
): TaskItem {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Fecha inválida: ${dateKey}`);
  }
  return {
    ...task,
    dueDate: dateKey,
    status: task.status === 'done' ? 'done' : 'active',
    updatedAt: now,
  };
}

export function moveTaskToInbox(task: TaskItem, now: number = Date.now()): TaskItem {
  return {
    ...task,
    dueDate: undefined,
    status: task.status === 'done' ? 'done' : 'inbox',
    updatedAt: now,
  };
}

export function softDeleteTask(task: TaskItem, now: number = Date.now()): TaskItem {
  return {
    ...task,
    deletedAt: now,
    updatedAt: now,
  };
}

export function addSubtask(
  task: TaskItem,
  title: string,
  now: number = Date.now(),
  subtaskId: string = generateId('sub'),
): TaskItem {
  const clean = title.trim();
  if (!clean) return task;
  return {
    ...task,
    subtasks: [...task.subtasks, { id: subtaskId, title: clean, done: false }],
    updatedAt: now,
  };
}

export function toggleSubtask(
  task: TaskItem,
  subtaskId: string,
  now: number = Date.now(),
): TaskItem {
  return {
    ...task,
    subtasks: task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, done: !st.done } : st,
    ),
    updatedAt: now,
  };
}

export function removeSubtask(
  task: TaskItem,
  subtaskId: string,
  now: number = Date.now(),
): TaskItem {
  return {
    ...task,
    subtasks: task.subtasks.filter((st) => st.id !== subtaskId),
    updatedAt: now,
  };
}

export function getLiveTasks(tasks: TaskItem[]): TaskItem[] {
  return tasks.filter((t) => !t.deletedAt);
}

export function sortTasks(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === 'done' ? 1 : 0;
    const bDone = b.status === 'done' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const prioDiff = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
    if (prioDiff !== 0) return prioDiff;

    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;

    return b.updatedAt - a.updatedAt;
  });
}

export function getTasksForDate(tasks: TaskItem[], dateKey: string): TaskItem[] {
  return sortTasks(getLiveTasks(tasks).filter((t) => t.dueDate === dateKey));
}

export function getInboxTasks(tasks: TaskItem[]): TaskItem[] {
  return sortTasks(
    getLiveTasks(tasks).filter((t) => !t.dueDate && t.status !== 'done'),
  );
}

export function filterTasks(
  tasks: TaskItem[],
  options: TaskFilterOptions = {},
): TaskItem[] {
  const query = options.query?.trim().toLowerCase() ?? '';
  const context = options.context ?? 'all';
  const view = options.view ?? 'open';
  const todayKey = options.todayKey;

  const filtered = getLiveTasks(tasks).filter((task) => {
    if (context !== 'all' && task.context !== context) return false;

    if (view === 'open' && task.status === 'done') return false;
    if (view === 'inbox' && (task.status === 'done' || Boolean(task.dueDate))) return false;
    if (view === 'today' && todayKey && task.dueDate !== todayKey) return false;
    if (view === 'done' && task.status !== 'done') return false;

    if (query) {
      const hay = [
        task.title,
        task.notes ?? '',
        ...task.subtasks.map((s) => s.title),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });

  return sortTasks(filtered);
}

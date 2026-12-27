import { describe, expect, it } from 'vitest';
import {
  addSubtask,
  assignTaskToDate,
  createTask,
  filterTasks,
  getInboxTasks,
  getTasksForDate,
  moveTaskToInbox,
  removeSubtask,
  softDeleteTask,
  toggleSubtask,
  toggleTaskDone,
  updateTask,
} from '../tasks.ts';

describe('tasks domain', () => {
  it('creates inbox and scheduled tasks with defaults and rejects empty title', () => {
    const inbox = createTask({ title: '  Comprar café  ' }, 1000, 't1');
    expect(inbox.title).toBe('Comprar café');
    expect(inbox.status).toBe('inbox');
    expect(inbox.dueDate).toBeUndefined();
    expect(inbox.priority).toBe('medium');

    const scheduled = createTask(
      {
        title: 'Estudiar DAW',
        context: 'estudio',
        priority: 'high',
        dueDate: '2026-12-27',
        estimateMin: 50,
      },
      2000,
      't2',
    );
    expect(scheduled.status).toBe('active');
    expect(scheduled.dueDate).toBe('2026-12-27');
    expect(scheduled.estimateMin).toBe(50);

    expect(() => createTask({ title: '   ' })).toThrow();
  });

  it('toggles completion, assigns to today, moves back to inbox, and soft-deletes with deletedAt', () => {
    const t = createTask({ title: 'Tarea' }, 1000, 't1');
    const scheduled = assignTaskToDate(t, '2026-12-27', 2000);
    expect(scheduled.status).toBe('active');
    expect(scheduled.dueDate).toBe('2026-12-27');

    const done = toggleTaskDone(scheduled, 3000);
    expect(done.status).toBe('done');
    expect(done.completedAt).toBe(3000);

    const reopened = toggleTaskDone(done, 4000);
    expect(reopened.status).toBe('active');
    expect(reopened.completedAt).toBeUndefined();

    const backInbox = moveTaskToInbox(reopened, 5000);
    expect(backInbox.status).toBe('inbox');
    expect(backInbox.dueDate).toBeUndefined();

    const deleted = softDeleteTask(backInbox, 6000);
    expect(deleted.deletedAt).toBe(6000);
    expect(deleted.updatedAt).toBe(6000);
  });

  it('handles subtasks CRUD and updates task properties', () => {
    let t = createTask({ title: 'APIs REST', context: 'estudio' }, 1000, 't1');
    t = addSubtask(t, 'Leer apuntes', 2000, 's1');
    t = addSubtask(t, 'Hacer ejercicios', 2100, 's2');
    expect(t.subtasks).toHaveLength(2);

    t = toggleSubtask(t, 's1', 2200);
    expect(t.subtasks[0]?.done).toBe(true);
    expect(t.subtasks[1]?.done).toBe(false);

    t = removeSubtask(t, 's2', 2300);
    expect(t.subtasks).toHaveLength(1);

    t = updateTask(t, { priority: 'high', dueDate: '2026-12-28' }, 2400);
    expect(t.priority).toBe('high');
    expect(t.status).toBe('active');
  });

  it('filters and sorts tasks excluding tombstoned items', () => {
    const t1 = createTask({ title: 'Baja prioridad', priority: 'low', dueDate: '2026-12-27' }, 100, 't1');
    const t2 = createTask({ title: 'Alta prioridad', priority: 'high', context: 'estudio', dueDate: '2026-12-27' }, 200, 't2');
    const t3 = createTask({ title: 'En bandeja SQL', context: 'estudio' }, 300, 't3');
    const t4 = toggleTaskDone(createTask({ title: 'Hecha', dueDate: '2026-12-27' }, 400, 't4'), 500);
    const t5 = softDeleteTask(createTask({ title: 'Borrada', dueDate: '2026-12-27' }, 600, 't5'), 700);

    const all = [t1, t2, t3, t4, t5];
    expect(getTasksForDate(all, '2026-12-27').map((t) => t.id)).toEqual(['t2', 't1', 't4']);
    expect(getInboxTasks(all).map((t) => t.id)).toEqual(['t3']);

    expect(filterTasks(all, { view: 'open', context: 'estudio' }).map((t) => t.id)).toEqual(['t2', 't3']);
    expect(filterTasks(all, { view: 'open', query: 'sql' }).map((t) => t.id)).toEqual(['t3']);
    expect(filterTasks(all, { view: 'done' }).map((t) => t.id)).toEqual(['t4']);
  });
});

import { describe, expect, it } from 'vitest';
import {
  createDefaultAppState,
  normalizeAppState,
  parseImportedState,
  serializeAppState,
} from '../storage.ts';
import { createTask } from '../tasks.ts';

describe('storage normalization and JSON export/import validation', () => {
  it('recovers safely from corrupted or partial localStorage values', () => {
    expect(normalizeAppState(null, 5000).schemaVersion).toBe(1);
    expect(normalizeAppState('corrupt', 5000).tasks).toEqual([]);

    const partial = normalizeAppState(
      {
        schemaVersion: 1,
        tasks: [
          { id: 't1', title: 'Válida', context: 'invalid_ctx', priority: 'weird', dueDate: '2026-12-27' },
          { id: '', title: 'Sin id' },
          null,
        ],
        checkins: {
          h1: ['2026-12-27', '2026-12-27', 'bad-date'],
        },
        blocks: [
          { id: 'b1', date: '2026-12-27', startTime: '15:00', endTime: '14:00', title: 'Hora mal' },
          { id: 'b2', date: '2026-12-27', startTime: '10:00', endTime: '11:00', title: 'Bien' },
        ],
        settings: {
          theme: 'light',
          todayViewMode: 'timeline',
          pomodoroWorkMin: 999,
        },
      },
      5000,
    );

    expect(partial.tasks).toHaveLength(1);
    expect(partial.tasks[0]?.context).toBe('personal');
    expect(partial.tasks[0]?.priority).toBe('medium');
    expect(partial.checkins.h1).toEqual(['2026-12-27']);
    expect(partial.blocks.map((b) => b.id)).toEqual(['b2']);
    expect(partial.settings.theme).toBe('light');
    expect(partial.settings.todayViewMode).toBe('timeline');
    expect(partial.settings.pomodoroWorkMin).toBe(90); // clamped
  });

  it('validates exported/imported JSON and rejects invalid schemas', () => {
    const state = createDefaultAppState(1234);
    state.tasks.push(createTask({ title: 'Exportable', context: 'estudio' }, 1234, 't1'));

    const serialized = serializeAppState(state);
    const imported = parseImportedState(serialized, 5000);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.tasks[0]?.title).toBe('Exportable');
    }

    expect(parseImportedState('{bad json').ok).toBe(false);
    expect(parseImportedState('{"schemaVersion": 99, "tasks": []}').ok).toBe(false);
    expect(parseImportedState('{"schemaVersion": 1}').ok).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { createHabit, softDeleteHabit } from '../habits.ts';
import { mergeAppState, mergeCheckins, mergeEntityList } from '../merge.ts';
import { createDefaultAppState } from '../storage.ts';
import { createTask, softDeleteTask, updateTask } from '../tasks.ts';

describe('deterministic merge with deletedAt tombstones', () => {
  it('picks newest updatedAt and lets tombstones win on delete', () => {
    const tLocal = createTask({ title: 'Versión local' }, 1000, 't1');
    const tRemoteUpdated = updateTask(tLocal, { title: 'Versión remota más nueva' }, 2000);

    const merged = mergeEntityList([tLocal], [tRemoteUpdated]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.title).toBe('Versión remota más nueva');

    // Delete in local at t=3000 beats remote update at t=2000
    const tLocalDeleted = softDeleteTask(tLocal, 3000);
    const mergedDeleted = mergeEntityList([tLocalDeleted], [tRemoteUpdated]);
    expect(mergedDeleted[0]?.deletedAt).toBe(3000);

    // Commutativity: merge(A, B) === merge(B, A)
    const mergedReverse = mergeEntityList([tRemoteUpdated], [tLocalDeleted]);
    expect(mergedReverse).toEqual(mergedDeleted);
  });

  it('resolves equal-timestamp ties deterministically (tombstone wins)', () => {
    const live = createHabit({ name: 'Correr' }, 5000, 'h1');
    const deleted = softDeleteHabit(live, 5000);

    expect(mergeEntityList([live], [deleted])[0]?.deletedAt).toBe(5000);
    expect(mergeEntityList([deleted], [live])[0]?.deletedAt).toBe(5000);
  });

  it('merges check-ins as sorted deduplicated union and merges full AppState commutatively', () => {
    expect(
      mergeCheckins(
        { h1: ['2026-12-25', '2026-12-27'] },
        { h1: ['2026-12-26', '2026-12-27'], h2: ['2026-12-27'] },
      ),
    ).toEqual({
      h1: ['2026-12-25', '2026-12-26', '2026-12-27'],
      h2: ['2026-12-27'],
    });

    const s1 = createDefaultAppState(1000);
    s1.tasks = [createTask({ title: 'A' }, 1000, 't1')];
    s1.checkins = { h1: ['2026-12-25'] };
    s1.focusSessions = [
      {
        id: 'f1',
        date: '2026-12-27',
        startedAt: 1000,
        durationSec: 1500,
        mode: 'pomodoro',
        context: 'estudio',
        completed: true,
      },
    ];

    const s2 = createDefaultAppState(2000);
    s2.settings.theme = 'light';
    s2.tasks = [createTask({ title: 'B' }, 2000, 't2')];
    s2.checkins = { h1: ['2026-12-26'] };

    const ab = mergeAppState(s1, s2);
    const ba = mergeAppState(s2, s1);
    expect(ab).toEqual(ba);
    expect(ab.tasks.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(ab.checkins.h1).toEqual(['2026-12-25', '2026-12-26']);
    expect(ab.settings.theme).toBe('light');
  });
});

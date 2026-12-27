import { describe, expect, it } from 'vitest';
import {
  archiveHabit,
  computeDailyStreak,
  computeWeeklyStreak,
  createHabit,
  ensureAutoCheckinsFromKova,
  getActiveHabits,
  getHabitStats,
  softDeleteHabit,
  toggleHabitCheckin,
} from '../habits.ts';

describe('habits domain and streak calculation', () => {
  it('toggles check-ins idempotently without duplicates and keeps sorted order', () => {
    let checkins: Record<string, string[]> = {};
    checkins = toggleHabitCheckin(checkins, 'h1', '2026-12-27');
    checkins = toggleHabitCheckin(checkins, 'h1', '2026-12-25');
    expect(checkins.h1).toEqual(['2026-12-25', '2026-12-27']);

    // Toggle off
    checkins = toggleHabitCheckin(checkins, 'h1', '2026-12-25');
    expect(checkins.h1).toEqual(['2026-12-27']);
  });

  it('computes daily streak with active today, alive yesterday, and historical gaps', () => {
    // Active through today
    expect(
      computeDailyStreak(
        ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-25', '2026-12-26', '2026-12-27'],
        '2026-12-27',
      ),
    ).toEqual({ current: 3, best: 3 });

    // Today not checked yet, but yesterday was checked -> streak stays alive
    expect(
      computeDailyStreak(
        ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-25', '2026-12-26'],
        '2026-12-27',
      ),
    ).toEqual({ current: 2, best: 4 });

    // Broken streak (last checkin 2 days ago)
    expect(
      computeDailyStreak(['2026-12-24', '2026-12-25'], '2026-12-27'),
    ).toEqual({ current: 0, best: 2 });
  });

  it('computes weekly streaks across week and year boundaries with gaps', () => {
    // Weeks (Mon-Sun):
    // W1: 2026-12-07..13 (3 hits -> qualifies for 3/week)
    // W2: 2026-12-14..20 (3 hits -> qualifies)
    // W3: 2026-12-21..27 (2 hits -> below target on Sunday)
    const dates = [
      '2026-12-07', '2026-12-09', '2026-12-11',
      '2026-12-14', '2026-12-16', '2026-12-18',
      '2026-12-21', '2026-12-23',
    ];
    // On W3, current week has 2/3, previous week qualified -> current streak is still 2 weeks
    expect(computeWeeklyStreak(dates, 3, '2026-12-27')).toEqual({
      current: 2,
      best: 2,
      thisWeekCount: 2,
    });

    // Adding 3rd hit in W3 boosts current and best to 3
    expect(computeWeeklyStreak([...dates, '2026-12-27'], 3, '2026-12-27')).toEqual({
      current: 3,
      best: 3,
      thisWeekCount: 3,
    });

    // Crossing year boundary: W4 = 2026-12-28..2027-01-03 (Mon Dec 28 to Sun Jan 3)
    const crossYearDates = [
      ...dates,
      '2026-12-27',
      '2026-12-29', '2026-12-31', '2027-01-02',
    ];
    expect(computeWeeklyStreak(crossYearDates, 3, '2027-01-03')).toEqual({
      current: 4,
      best: 4,
      thisWeekCount: 3,
    });

    // Skipping a full week breaks current streak
    expect(computeWeeklyStreak(dates, 3, '2027-01-03')).toEqual({
      current: 0,
      best: 2,
      thisWeekCount: 0,
    });
  });

  it('auto-marks Kova linked habits without duplicating existing check-ins', () => {
    const gym = createHabit(
      {
        name: 'Entrenar fuerza',
        context: 'deporte',
        frequency: { type: 'weekly', targetDays: 4 },
        autoSource: 'kova_session',
      },
      1000,
      'h_gym',
    );
    const read = createHabit({ name: 'Leer', context: 'personal' }, 1000, 'h_read');

    const initial = { h_gym: ['2026-12-25'] };
    const res1 = ensureAutoCheckinsFromKova(
      [gym, read],
      initial,
      [
        { id: 'w1', date: '2026-12-25', routineName: 'Pierna' },
        { id: 'w2', date: '2026-12-27', routineName: 'Torso A', elapsedSec: 3120 },
      ],
    );
    expect(res1.addedCount).toBe(1);
    expect(res1.checkins.h_gym).toEqual(['2026-12-25', '2026-12-27']);
    expect(res1.checkins.h_read).toBeUndefined();

    // Idempotent second call
    const res2 = ensureAutoCheckinsFromKova(
      [gym, read],
      res1.checkins,
      [{ id: 'w2', date: '2026-12-27', routineName: 'Torso A' }],
    );
    expect(res2.addedCount).toBe(0);

    const stats = getHabitStats(gym, res1.checkins.h_gym ?? [], '2026-12-27');
    expect(stats.completedToday).toBe(true);
    expect(stats.weeklyTarget).toBe(4);
    expect(stats.thisWeekCount).toBe(2);
  });

  it('filters archived and deleted habits from active list', () => {
    const h1 = createHabit({ name: 'Activo' }, 100, 'h1');
    const h2 = archiveHabit(createHabit({ name: 'Archivado' }, 100, 'h2'), true, 200);
    const h3 = softDeleteHabit(createHabit({ name: 'Borrado' }, 100, 'h3'), 300);

    expect(getActiveHabits([h1, h2, h3]).map((h) => h.id)).toEqual(['h1']);
  });
});
